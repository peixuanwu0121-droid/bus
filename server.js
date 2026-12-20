const express = require('express');
const path = require('path');
const routes = require('./src/data/routes');
const stops = require('./src/data/stops');
const { schedules, sources } = require('./src/data/schedules');

const app = express();
const port = Number(process.env.PORT) || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: '聯大智能班車查詢系統' });
});

app.get('/api/routes', (_req, res) => {
  res.json({
    routes,
    schedules,
    sources,
    notice: '班次依使用者提供的 115 學年度第 1 學期校方時刻表與 5815 乘車資料整理。'
  });
});

app.get('/api/stops', (_req, res) => res.json({ stops, coordinatesVerified: false }));

app.get('/api/assistant/status', (_req, res) => {
  const configured = Boolean(process.env.OPENAI_API_KEY?.trim());
  res.json({
    configured,
    model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
    mode: configured ? 'AI 服務已設定' : '目前使用校園交通知識備援',
    hint: configured ? '送出問題時會連線 AI 服務。' : '請在 Render Environment 設定 OPENAI_API_KEY，儲存後重新部署以啟用 AI。'
  });
});

function findScheduleCandidates(from, to, dayType) {
  const aliases = { '八甲校區': '八甲校區圓環', '二坪山校區': '二坪山校區大門對面' };
  const origin = aliases[from] || from;
  return routes.map((route) => {
    const departures = schedules.filter((trip) => {
      const via = [...(trip.via || []), ...route.via];
      return trip.routeId === route.id && trip.from === origin && trip.serviceDays.includes(dayType) &&
        (trip.to === to || via.some((stop) => stop.includes(to) || to.includes(stop)));
    }).sort((a, b) => a.time.localeCompare(b.time));
    return departures.length ? { ...route, departures } : null;
  }).filter(Boolean);
}

function answerFromKnowledge(message) {
  const text = message.toLowerCase();
  let from = '八甲校區圓環';
  if (/二坪山.*(出發|前往|去|到|往)|在二坪山|從二坪山/.test(message)) from = '二坪山校區大門對面';
  else if (/火車站.*(出發|前往|去|到|往)|在苗栗火車站|從苗栗火車站|苗栗站.*出發/.test(message)) from = '苗栗火車站';
  else if (/高鐵.*(出發|前往|去|到|往)|在高鐵|從高鐵/.test(message)) from = '高鐵苗栗站';
  else if (/彎瓦.*(出發|前往|去|到|往)|在彎瓦|從彎瓦/.test(message)) from = '彎瓦';

  let destinationText = message;
  if (from === '二坪山校區大門對面') destinationText = destinationText.replace(/二坪山|二坪/g, '');
  if (from === '苗栗火車站') destinationText = destinationText.replace(/苗栗火車站|火車站|苗栗站/g, '');
  if (from === '高鐵苗栗站') destinationText = destinationText.replace(/高鐵苗栗站|高鐵站|高鐵/g, '');
  if (from === '彎瓦') destinationText = destinationText.replace(/彎瓦|灣瓦/g, '');
  if (from === '八甲校區圓環') destinationText = destinationText.replace(/八甲校區圓環|八甲校區|八甲/g, '');
  const to = /二坪山|二坪/.test(destinationText) ? '二坪山校區'
    : /火車站|苗栗站/.test(destinationText) ? '苗栗火車站'
    : /高鐵/.test(destinationText) ? '高鐵苗栗站'
    : /南苗/.test(destinationText) ? '南苗'
    : /彎瓦|灣瓦/.test(destinationText) ? '彎瓦'
    : /八甲/.test(destinationText) ? '八甲校區'
    : null;
  const dayType = /收休日|收假|連假最後|假期結束/.test(message) ? 'return_day'
    : /假日|週末|星期六|星期日|國定假日/.test(message) ? 'holiday' : 'class_day';

  if (to) {
    const matches = findScheduleCandidates(from, to, dayType);
    if (matches.length) {
      const listing = matches.map((route) => `${route.name}：${route.departures.map((trip) => trip.time).join('、')}`).join('\n');
      return `${from}前往${to}（${dayType === 'holiday' ? '假日' : dayType === 'return_day' ? '收休日' : '上課日'}）可參考：\n${listing}\n請確認搭乘方向與站牌。5815 及校車臨時異動仍以最新公告為準。`;
    }
  }
  if (/宿舍|招呼站|圓環/.test(text)) return '時刻表以八甲校區圓環發車時間為基準。八甲校內站間不提供短程上下車；理工一館與電資學院在路線圖上標示為只能下車的站點。請用站點導引確認位置。';
  if (/假日|週末|星期六|星期日|國定/.test(text)) return '校方時刻表註明專車與延長專車限上課日行駛；假日及國定假日請利用 5815。5815 班次依乘車資訊為每日行駛，仍請核對客運公告。';
  return '我可以依 115 學年度第 1 學期時刻表查詢八甲、二坪山、苗栗火車站及 5815 班次。請告訴我出發站、目的地和日期情境。';
}

app.post('/api/assistant', async (req, res) => {
  const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 1200) : '';
  if (!message) return res.status(400).json({ error: '請輸入想詢問的班車問題。' });

  // 未設定 AI 金鑰時使用本地校園交通知識回覆；金鑰只保留在伺服器環境變數。
  if (!process.env.OPENAI_API_KEY?.trim()) {
    return res.json({
      answer: answerFromKnowledge(message),
      mode: '校園交通知識助手（未設定 AI 金鑰）',
      notice: '目前未連線 AI 服務，這是內建備援回答。請在 Render Environment 設定 OPENAI_API_KEY 後重新部署。'
    });
  }

  try {
    const response = await fetch(process.env.OPENAI_API_URL || 'https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        temperature: 0.2,
        messages: [
          { role: 'system', content: `你是聯大智能班車問答助手，以繁體中文簡潔回答。根據下列官方 115 學年度第 1 學期班車時刻表及 5815 乘車資訊回答。不要推測未列出的班次或即時到站。八甲往二坪山可搭校園專車或 5815 往彎瓦；八甲往高鐵方向的 5815 不經二坪山，但二坪山往高鐵方向經八甲。二坪山往彎瓦方向不經八甲，請至二坪山大門對面站牌。校園專車和延長專車限上課日，假日／國定假日請利用每日行駛的 5815。收休日加班須在假期最後一日且不逢補班、補課或單一休假日。校內招呼站間不提供短程上下車；理工一館、電資學院在路線圖標示只能下車。資料：${schedules.map((trip) => `${trip.from} ${trip.time} ${routes.find((r) => r.id === trip.routeId)?.name} 至 ${trip.to}${trip.serviceDays.includes('return_day') && !trip.serviceDays.includes('class_day') ? '（收休日）' : trip.serviceDays.includes('holiday') ? '（每日）' : '（上課日）'}`).join('；')}` },
          { role: 'user', content: message }
        ]
      }),
      signal: AbortSignal.timeout(45000)
    });
    if (!response.ok) {
      const providerBody = (await response.text()).slice(0, 500);
      console.error(`AI provider HTTP ${response.status}: ${providerBody}`);
      throw new Error(`AI API 回傳 HTTP ${response.status}`);
    }
    const payload = await response.json();
    const answer = payload.choices?.[0]?.message?.content?.trim();
    if (!answer) throw new Error('Empty AI response');
    return res.json({ answer, mode: 'AI 校園公車問答助手' });
  } catch (error) {
    console.error('Assistant provider unavailable:', error.message);
    const timeout = error.name === 'TimeoutError' || error.name === 'AbortError';
    return res.json({
      answer: answerFromKnowledge(message),
      mode: '校園交通知識助手（AI 服務備援）',
      notice: timeout
        ? 'AI 服務等待逾時，以下為內建備援回答。請稍後再試。'
        : 'AI 服務目前無法回覆，以下為內建備援回答。請確認 Render 的 OPENAI_API_KEY、模型名稱、API 額度及服務日誌。'
    });
  }
});

app.get('/api/search', (req, res) => {
  const { from = '八甲校區圓環', to = '', dayType = 'class_day' } = req.query;
  if (!to) return res.status(400).json({ error: '請選擇目的地。' });

  const aliases = { '八甲校區': '八甲校區圓環', '二坪山校區': '二坪山校區大門對面' };
  const origin = aliases[from] || from;
  const candidateTrips = schedules.filter((trip) => {
    const route = routes.find((item) => item.id === trip.routeId);
    const routeVia = [...(trip.via || []), ...(route?.via || [])];
    return trip.from === origin && trip.serviceDays.includes(dayType) &&
      (trip.to === to || routeVia.some((stop) => stop.includes(to) || to.includes(stop)));
  });
  const matches = routes.map((route) => {
    const departures = candidateTrips.filter((trip) => trip.routeId === route.id)
      .sort((a, b) => a.time.localeCompare(b.time));
    if (!departures.length) return null;
    let score = 50;
    if (departures.some((trip) => trip.to === to)) score += 30;
    if (route.id === 'campus-shuttle' && to === '二坪山校區') score += 25;
    if (route.id === 'extended-shuttle' && to === '苗栗火車站') score += 25;
    if (route.id === 'bus-5815-wanwa' && to === '二坪山校區') score += 25;
    if (route.id === 'bus-5815-hsr' && to === '高鐵苗栗站') score += 25;
    return { ...route, departures, recommendationScore: score };
  }).filter(Boolean).sort((a, b) => b.recommendationScore - a.recommendationScore);

  res.json({
    query: { from, to, dayType },
    results: matches,
    note: matches.length
      ? '已依官方時刻表列出發車時間並依目的地排序。5815 班次可能調整，出發前仍請核對客運公告。'
      : '這個日期情境／方向沒有符合班次。校園專車假日停駛；5815 請依每日公告查詢。'
  });
});

app.use((req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: '找不到此 API。' });
  res.status(404).sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(port, '0.0.0.0', () => {
  console.log(`聯大智能班車查詢系統已啟動：http://0.0.0.0:${port}`);
});
