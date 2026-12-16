// 每日行事曆（Google Calendar 讀寫）
import { $, esc, today, addDays, parseYmd, hhmm, toast, openForm, ymd, bounce } from './utils.js';
import * as G from './google.js';
import { illus } from './illus.js';

const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
let date = today();
let events = [];
let loading = false;

function setDate(d) {
  if (d === date) { bounce($('#calDate')); return; }
  date = d;
  $('#calDate').value = date;
  bounce($('#calDate'), $('#eventList'));
  refresh();
}

export function init() {
  $('#calDate').value = date;
  $('#calDate').onchange = e => setDate(e.target.value || today());
  document.querySelectorAll('[data-cal-shift]').forEach(b =>
    b.onclick = () => setDate(addDays(date, Number(b.dataset.calShift))));
  $('#calToday').onclick = () => setDate(today());
  $('#addEventBtn').onclick = () => editEvent(null);
  G.onAuth(() => refresh());
  // 每分鐘更新「進行中 / 已結束」狀態
  setInterval(render, 60_000);
}

export async function refresh() {
  if (!G.isSignedIn()) { events = []; render(); return; }
  loading = true; render();
  try {
    const cals = (await G.listCalendars()).filter(c => c.selected !== false);
    const start = parseYmd(date);
    const end = parseYmd(addDays(date, 1));
    const results = await Promise.allSettled(cals.map(async c =>
      (await G.listEvents(c.id, start, end)).map(ev => ({ ...ev, _cal: c }))));
    events = results.flatMap(r => r.status === 'fulfilled' ? r.value : [])
      .filter(ev => ev.status !== 'cancelled')
      .sort((a, b) => sortKey(a) - sortKey(b));
  } catch (e) {
    toast(e.message);
    events = [];
  } finally {
    loading = false; render();
  }
}

const isAllDay = ev => !!ev.start?.date;
const sortKey = ev => isAllDay(ev) ? 0 : new Date(ev.start.dateTime).getTime();

function render() {
  const box = $('#eventList');
  $('#addEventBtn').disabled = !G.isSignedIn();
  if (!G.isSignedIn()) {
    box.innerHTML = `<div class="connect-card">${illus('connect', 'ill-empty')}
      <p>${G.hasClientId() ? '登入 Google 後即可看到並編輯你的行事曆' : '先到 ⚙ 設定填入 Google Client ID，再登入 Google'}</p>
      <button class="btn btn-primary btn-sm" data-action="${G.hasClientId() ? 'signin' : 'settings'}">
        ${G.hasClientId() ? '登入 Google' : '開啟設定'}</button></div>`;
    box.querySelector('button').onclick = e =>
      document.dispatchEvent(new CustomEvent(e.target.dataset.action === 'signin' ? 'app:signin' : 'app:settings'));
    return;
  }
  if (loading && !events.length) { box.innerHTML = `<div class="empty">載入中…</div>`; return; }
  if (!events.length) { box.innerHTML = `<div class="empty">${illus('emptyCalendar', 'ill-empty')}這天沒有行程，自由自在 ☁️<br/>點「＋ 行程」新增</div>`; return; }

  const now = Date.now();
  box.innerHTML = events.map((ev, i) => {
    let time = '整天', cls = '';
    if (!isAllDay(ev)) {
      const s = new Date(ev.start.dateTime), e = new Date(ev.end.dateTime);
      time = `${hhmm(s)}<br/>${hhmm(e)}`;
      if (e.getTime() < now) cls = 'past';
      else if (s.getTime() <= now) cls = 'now';
    }
    const color = ev._cal?.backgroundColor || 'var(--primary)';
    const meta = [ev.location, ev._cal && !ev._cal.primary ? ev._cal.summaryOverride || ev._cal.summary : '']
      .filter(Boolean).map(esc).join(' · ');
    return `<div class="event ${cls}" data-i="${i}" style="border-left-color:${esc(color)}">
      <div class="event-time">${time}</div>
      <div><div class="event-title">${esc(ev.summary || '（無標題）')}</div>
      ${meta ? `<div class="event-meta">${meta}</div>` : ''}</div></div>`;
  }).join('');
  box.querySelectorAll('.event').forEach(el => el.onclick = () => editEvent(events[Number(el.dataset.i)]));
}

async function editEvent(ev) {
  let cals;
  try { cals = (await G.listCalendars()).filter(c => ['owner', 'writer'].includes(c.accessRole)); }
  catch (e) { toast(e.message); return; }
  const readOnly = ev && !['owner', 'writer'].includes(ev._cal?.accessRole);

  const allDay = ev ? isAllDay(ev) : false;
  const s = ev && !allDay ? new Date(ev.start.dateTime) : null;
  const e = ev && !allDay ? new Date(ev.end.dateTime) : null;
  // 新行程預設下一個整點
  const nextHour = new Date(); nextHour.setMinutes(0, 0, 0); nextHour.setHours(nextHour.getHours() + 1);
  const defStart = hhmm(nextHour);
  const defEnd = hhmm(new Date(nextHour.getTime() + 3600_000));
  const primary = cals.find(c => c.primary) || cals[0];

  const res = await openForm({
    title: ev ? (readOnly ? '行程（唯讀）' : '編輯行程') : '新增行程',
    canDelete: !!ev && !readOnly,
    okText: readOnly ? '關閉' : '儲存',
    fields: [
      { name: 'summary', label: '標題', value: ev?.summary || '', required: true, placeholder: '例如：和客戶開會' },
      { name: 'date', label: '日期', type: 'date', value: ev ? (allDay ? ev.start.date : ymd(s)) : date },
      { name: 'allDay', label: '整天', type: 'checkbox', value: allDay },
      { name: 'start', label: '開始', type: 'time', value: s ? hhmm(s) : defStart, row: 't' },
      { name: 'end', label: '結束', type: 'time', value: e ? hhmm(e) : defEnd, row: 't' },
      ...(!ev && cals.length > 1 ? [{
        name: 'calendarId', label: '日曆', type: 'select', value: primary?.id,
        options: cals.map(c => ({ value: c.id, label: c.summaryOverride || c.summary })),
      }] : []),
      { name: 'location', label: '地點', value: ev?.location || '' },
      { name: 'description', label: '備註', type: 'textarea', value: ev?.description || '' },
    ],
    onRender: root => {
      const sync = () => root.querySelector('.field-row').style.display = root.querySelector('#f_allDay').checked ? 'none' : '';
      root.querySelector('#f_allDay').onchange = sync; sync();
      if (readOnly) root.querySelectorAll('input,select,textarea').forEach(x => x.disabled = true);
    },
  });
  if (!res || readOnly) return;

  const calId = ev ? ev._cal.id : (res.values.calendarId || primary?.id || 'primary');
  try {
    if (res.action === 'delete') {
      await G.deleteEvent(calId, ev.id);
      toast('已刪除行程');
    } else {
      const v = res.values;
      if (!v.allDay && v.end <= v.start) { toast('結束時間要晚於開始時間'); return; }
      const body = { summary: v.summary, location: v.location, description: v.description };
      if (v.allDay) {
        body.start = { date: v.date, dateTime: null };
        body.end = { date: addDays(v.date, 1), dateTime: null };
      } else {
        body.start = { dateTime: `${v.date}T${v.start}:00`, timeZone: TZ, date: null };
        body.end = { dateTime: `${v.date}T${v.end}:00`, timeZone: TZ, date: null };
      }
      if (ev) await G.patchEvent(calId, ev.id, body);
      else {
        // 新增時不送 null 欄位
        for (const k of ['start', 'end']) {
          for (const f of Object.keys(body[k])) if (body[k][f] === null) delete body[k][f];
        }
        await G.insertEvent(calId, body);
      }
      toast(ev ? '已更新，已寫回 Google 日曆' : '已新增到 Google 日曆');
      if (v.date !== date) { setDate(v.date); return; }
    }
    refresh();
  } catch (err) { toast(err.message); }
}
