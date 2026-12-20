const express = require('express');
const path = require('path');
const routes = require('./src/data/routes');
const stops = require('./src/data/stops');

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
    notice: '路線規則依訪談整理，正式班次與站點資料仍須以校方及客運業者公告核對。'
  });
});

app.get('/api/stops', (_req, res) => res.json({ stops, coordinatesVerified: false }));

function answerFromKnowledge(message) {
  const text = message.toLowerCase();
  if (/二坪山|二坪|彎瓦|灣瓦/.test(text)) return '從八甲前往二坪山，訪談資訊指出 5815 要搭「往彎瓦」方向，並在二坪山校區大門對面站牌下車。5815「往高鐵站」方向不經二坪山。請再確認當日客運班次與站牌。';
  if (/火車|火車站|苗栗站/.test(text)) return '從八甲前往苗栗火車站，請查「延長專車」；普通校園接駁專車只往返八甲與二坪山。延長專車沿線部分站點可能只能下車，請看官方路線圖。';
  if (/高鐵|高鐵站/.test(text)) return '從八甲前往高鐵苗栗站，可查 5815「往高鐵站」方向。訪談指出此方向不經二坪山，請勿搭它前往二坪山。班次以客運公告為準。';
  if (/假日|週末|星期六|星期日|國定/.test(text)) return '訪談資料指出校園專車與延長專車假日及國定假日停駛，5815 為假日替代選項。請依當日客運公告確認班次。';
  if (/宿舍|站牌|招呼站|圓環/.test(text)) return '八甲校車時刻以圓環站為基準。宿舍及校內招呼站可能有時間差；校內站點不提供短程上下車服務。請用站點導引確認位置，並預留步行時間。';
  if (/收假|收休日|連假|補班/.test(text)) return '訪談提到收休日可能增開苗栗火車站返校延長專車，但日期及班次會依公告調整，補班日也可能停駛。請不要只依固定時刻推定。';
  return '我可以協助查八甲到二坪山、南苗、苗栗火車站或高鐵苗栗站的方向，也能說明假日班車、站牌位置與乘車限制。你想去哪裡、從哪裡出發？';
}

app.post('/api/assistant', async (req, res) => {
  const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 1200) : '';
  if (!message) return res.status(400).json({ error: '請輸入想詢問的班車問題。' });

  // 未設定 AI 金鑰時使用本地校園交通知識回覆；金鑰只保留在伺服器環境變數。
  if (!process.env.OPENAI_API_KEY) {
    return res.json({ answer: answerFromKnowledge(message), mode: '校園交通知識助手' });
  }

  try {
    const response = await fetch(process.env.OPENAI_API_URL || 'https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        temperature: 0.2,
        messages: [
          { role: 'system', content: `你是聯大智能班車問答助手，以繁體中文簡潔回答。只可根據以下訪談整理規則回答；沒有資料就明說需查官方公告，不可捏造班次時間、即時到站或站點座標。規則：普通專車往返八甲與二坪山；延長專車連接八甲、二坪山、地方法院、南苗、苗栗火車站；八甲往二坪山搭 5815 往彎瓦；八甲往高鐵方向不經二坪山；二坪山相關方向注意大門對面站牌；假日專車停駛、5815 為替代方向；校內招呼站間不提供短程上下車。完整班次尚未核對。` },
          { role: 'user', content: message }
        ]
      }),
      signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) throw new Error(`AI provider returned ${response.status}`);
    const payload = await response.json();
    const answer = payload.choices?.[0]?.message?.content?.trim();
    if (!answer) throw new Error('Empty AI response');
    return res.json({ answer, mode: 'AI 校園公車問答助手' });
  } catch (error) {
    console.error('Assistant provider unavailable:', error.message);
    return res.json({ answer: answerFromKnowledge(message), mode: '校園交通知識助手（備援）' });
  }
});

app.get('/api/search', (req, res) => {
  const { from = '八甲校區', to = '', dayType = 'class_day' } = req.query;
  if (!to) return res.status(400).json({ error: '請選擇目的地。' });

  const matches = routes.filter((route) => {
    const hasFrom = route.origins.includes(from);
    const hasDestination = route.destinations.includes(to);
    const servesDay = route.serviceDays.includes(dayType);
    return hasFrom && hasDestination && servesDay;
  }).map((route) => {
    // 導向正確班種，並優先呈現少繞行、方向清楚的候選路線。
    let score = 50;
    if (route.destinations.includes(to)) score += 25;
    if (route.id === 'campus-shuttle' && to === '二坪山校區') score += 20;
    if (route.id === 'extended-shuttle' && to === '苗栗火車站') score += 25;
    if (route.id === 'bus-5815-wanwa' && to === '二坪山校區') score += 25;
    if (route.id === 'bus-5815-hsr' && to === '高鐵苗栗站') score += 25;
    return { ...route, recommendationScore: score };
  }).sort((a, b) => b.recommendationScore - a.recommendationScore);

  res.json({
    query: { from, to, dayType },
    results: matches,
    note: matches.length
      ? '推薦依目的地、路線方向與日期情境排序；目前沒有完整核實時刻，排序不代表最快或即將到站。請出發前查看官方公告。'
      : '依目前設定沒有符合的班車路線。假日可優先查看 5815；請再核對當日官方公告。'
  });
});

app.use((req, res) => {
  if (req.path.startsWith('/api/')) return res.status(404).json({ error: '找不到此 API。' });
  res.status(404).sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(port, '0.0.0.0', () => {
  console.log(`聯大智能班車查詢系統已啟動：http://0.0.0.0:${port}`);
});
