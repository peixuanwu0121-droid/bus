const form = document.querySelector('#search-form');
const results = document.querySelector('#results');
const fromSelect = document.querySelector('#from');
const toSelect = document.querySelector('#to');
const dayTypeSelect = document.querySelector('#day-type');

const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[char]));

function routeCard(route) {
  const times = route.departures.map((trip) => `<span class="rounded-lg border border-blue-100 bg-blue-50 px-2.5 py-1.5 font-semibold tabular-nums text-blue-950">${escapeHtml(trip.time)}${trip.tripNo ? ` <span class="text-xs font-medium text-slate-500">#${trip.tripNo}</span>` : ''}</span>`).join('');
  const note = route.departures.find((trip) => trip.note)?.note;
  const source = route.departures[0]?.source;
  return `<article class="premium-route rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <div class="flex flex-wrap items-start justify-between gap-2">
      <div><p class="text-xs font-bold uppercase tracking-wide text-blue-700">${escapeHtml(route.kind)}</p><h3 class="mt-1 text-xl font-bold">${escapeHtml(route.name)}</h3></div>
      <span class="rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-800">${route.recommendationScore >= 100 ? '優先推薦' : '可搭路線'}</span>
    </div>
    <p class="mt-3 text-sm leading-6 text-slate-700">${escapeHtml(route.summary)}</p>
    <div class="mt-4 rounded-xl bg-slate-50 p-3 text-sm"><span class="font-semibold">行經：</span>${route.via.map(escapeHtml).join(' → ')}</div>
    ${route.warnings.length ? `<ul class="mt-3 space-y-2 text-sm leading-5 text-slate-800">${route.warnings.map((warning) => `<li class="rounded-lg bg-blue-50 p-3">⚠ ${escapeHtml(warning)}</li>`).join('')}</ul>` : ''}
    ${note ? `<p class="mt-3 text-sm text-slate-700">${escapeHtml(note)}</p>` : ''}
    <div class="mt-4"><p class="mb-2 text-xs font-bold uppercase tracking-wide text-slate-500">發車時間</p><div class="flex flex-wrap gap-2">${times}</div></div>
    <p class="mt-3 text-xs text-slate-500">資料來源：${escapeHtml(source)}。臨時異動請以公告為準。</p>
  </article>`;
}

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const params = new URLSearchParams({ from: fromSelect.value, to: toSelect.value, dayType: dayTypeSelect.value });
  results.innerHTML = '<div class="rounded-2xl bg-white p-6 text-slate-600">正在查詢路線…</div>';
  try {
    const response = await fetch(`/api/search?${params}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || '查詢失敗');
    results.innerHTML = data.results.length
      ? data.results.map(routeCard).join('')
      : `<div class="rounded-2xl border border-slate-200 bg-white p-6 md:col-span-2"><h3 class="font-bold">目前沒有符合路線</h3><p class="mt-2 text-sm leading-6 text-slate-600">${escapeHtml(data.note)}</p></div>`;
    if (data.results.length) results.insertAdjacentHTML('beforeend', `<p class="rounded-xl bg-blue-50 p-4 text-sm leading-6 text-blue-950 md:col-span-2">${escapeHtml(data.note)}</p>`);
    document.querySelector('#results-section').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (error) {
    results.innerHTML = `<div role="alert" class="rounded-2xl bg-slate-100 p-5 text-slate-900">${escapeHtml(error.message)}，請稍後再試。</div>`;
  }
});

const stopSelect = document.querySelector('#stop-select');
const stopDetail = document.querySelector('#stop-detail');
const stopList = document.querySelector('#stop-list');
let campusStops = [];

function renderStop(stop) {
  if (!stop) return;
  const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(stop.mapQuery)}`;
  stopDetail.innerHTML = `<p class="text-xs font-bold text-blue-800">${escapeHtml(stop.area)}</p><h3 class="mt-1 text-lg font-bold">${escapeHtml(stop.name)}</h3><p class="mt-2 text-sm leading-6 text-slate-700">${escapeHtml(stop.note)}</p><a class="mt-3 inline-flex font-semibold text-blue-800 underline" href="${mapUrl}" target="_blank" rel="noopener noreferrer">在地圖中搜尋此地點 ↗</a>`;
}

fetch('/api/stops').then((response) => response.json()).then(({ stops }) => {
  campusStops = stops;
  stopSelect.innerHTML = stops.map((stop) => `<option value="${escapeHtml(stop.id)}">${escapeHtml(stop.name)}</option>`).join('');
  stopList.innerHTML = stops.map((stop) => `<button type="button" data-stop="${escapeHtml(stop.id)}" class="rounded-xl border border-slate-200 px-3 py-2 text-left text-sm hover:border-blue-500 hover:bg-blue-50">${escapeHtml(stop.name)}</button>`).join('');
  renderStop(stops[0]);
}).catch(() => { stopDetail.textContent = '站點資料暫時無法載入，請稍後再試。'; });

stopSelect.addEventListener('change', () => renderStop(campusStops.find((stop) => stop.id === stopSelect.value)));
stopList.addEventListener('click', (event) => {
  const button = event.target.closest('[data-stop]');
  if (!button) return;
  stopSelect.value = button.dataset.stop;
  renderStop(campusStops.find((stop) => stop.id === button.dataset.stop));
});

document.querySelector('#notify-button').addEventListener('click', async (event) => {
  const status = document.querySelector('#reminder-status');
  if (!('Notification' in window)) { status.textContent = '此瀏覽器不支援通知，請直接在頁面設定提醒。'; return; }
  const permission = await Notification.requestPermission();
  status.textContent = permission === 'granted' ? '通知已開啟。設定提醒後，請保持此頁面開啟。' : '通知未獲授權；你仍可設定頁面內提醒。';
  event.currentTarget.textContent = permission === 'granted' ? '通知已開啟' : '重新開啟提醒';
});

document.querySelector('#set-reminder').addEventListener('click', () => {
  const minutes = Number(document.querySelector('#reminder-minutes').value);
  const status = document.querySelector('#reminder-status');
  status.textContent = `已設定 ${minutes} 分鐘後提醒，請保持頁面開啟。`;
  window.setTimeout(() => {
    status.textContent = '提醒時間到了，請確認你的班次和站牌資訊。';
    if ('Notification' in window && Notification.permission === 'granted') new Notification('聯大班車提醒', { body: '請確認班次、搭乘方向與站牌位置。' });
  }, minutes * 60 * 1000);
});

const chatForm = document.querySelector('#chat-form');
const chatMessages = document.querySelector('#chat-messages');
const chatInput = document.querySelector('#chat-input');
const assistantStatus = document.querySelector('#assistant-status');
const assistantStatusDot = document.querySelector('#assistant-status-dot');

fetch('/api/assistant/status').then((response) => response.json()).then((status) => {
  assistantStatus.textContent = status.mode;
  assistantStatus.title = status.hint;
  assistantStatusDot.className = `ml-auto h-2 w-2 rounded-full ${status.configured ? 'bg-emerald-400' : 'bg-amber-400'}`;
}).catch(() => {
  assistantStatus.textContent = '問答服務狀態無法讀取';
  assistantStatusDot.className = 'ml-auto h-2 w-2 rounded-full bg-rose-400';
});

function addChatBubble(text, who) {
  const bubble = document.createElement('div');
  bubble.className = who === 'user' ? 'ml-auto max-w-3xl rounded-2xl rounded-tr-sm bg-blue-700 p-4 text-sm leading-6 text-white' : 'max-w-3xl rounded-2xl rounded-tl-sm bg-white p-4 text-sm leading-6 shadow-sm';
  bubble.textContent = text;
  chatMessages.appendChild(bubble);
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

chatForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const message = chatInput.value.trim();
  if (!message) return;
  addChatBubble(message, 'user');
  chatInput.value = '';
  const pending = document.createElement('div');
  pending.className = 'max-w-3xl rounded-2xl rounded-tl-sm bg-white p-4 text-sm text-slate-500 shadow-sm';
  pending.textContent = '小幫手整理中…';
  chatMessages.appendChild(pending);
  try {
    const response = await fetch('/api/assistant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message }) });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || '問答服務暫時無法使用');
    pending.textContent = data.answer;
    pending.insertAdjacentHTML('beforeend', `<div class="mt-2 border-t border-slate-100 pt-2 text-xs text-slate-500">${escapeHtml(data.mode)}${data.notice ? `<br>${escapeHtml(data.notice)}` : ''}</div>`);
  } catch (error) { pending.textContent = `${error.message}，請稍後再試。`; }
  chatMessages.scrollTop = chatMessages.scrollHeight;
});



