// 每日行事曆（Google Calendar 讀寫）
import { $, esc, today, addDays, parseYmd, hhmm, toast, openForm, ymd, bounce, prettyDate } from './utils.js?v=10';
import * as G from './google.js?v=10';
import { illus } from './illus.js?v=10';

const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
const WEEK = ['日', '一', '二', '三', '四', '五', '六'];
let date = today();          // 選取的日期
let month = date.slice(0, 7); // 顯示的月份 YYYY-MM
let events = [];             // 整個月曆格子範圍內的行程
let loadedKey = '';
let loading = false;
let reqId = 0;

// 月曆格子：從該月 1 日所在那週的星期日開始，固定 6 週
const gridStart = m => { const d = parseYmd(`${m}-01`); return addDays(`${m}-01`, -d.getDay()); };
const shiftMonth = (m, n) => { const d = parseYmd(`${m}-01`); d.setMonth(d.getMonth() + n); return ymd(d).slice(0, 7); };

function setDate(d) {
  const sameMonth = d.slice(0, 7) === month;
  date = d;
  if (!sameMonth) { month = d.slice(0, 7); bounce($('#calGrid')); refresh(); }
  else render();
  bounce($('#calDayHead'), $('#eventList'));
}
// 手機上點了日期後，把下方展開的當天行程捲進畫面
function revealDay() {
  if (!matchMedia('(max-width: 760px)').matches) return;
  const head = $('#calDayHead');
  if (head.getBoundingClientRect().top < innerHeight * 0.6) return;
  const smooth = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  const y = head.getBoundingClientRect().top + scrollY - 70;
  scrollTo({ top: y, behavior: smooth ? 'smooth' : 'auto' });
}
function setMonth(m) {
  month = m;
  // 切月份時選取：今天（若在該月）或該月 1 日
  date = today().slice(0, 7) === m ? today() : `${m}-01`;
  bounce($('#calGrid'), $('#calMonth'));
  refresh();
}

export function init() {
  document.querySelectorAll('[data-cal-shift]').forEach(b =>
    b.onclick = () => setMonth(shiftMonth(month, Number(b.dataset.calShift))));
  $('#calToday').onclick = () => setDate(today());
  $('#addEventBtn').onclick = () => editEvent(null);
  $('#calGrid').onclick = e => {
    const cell = e.target.closest('[data-day]');
    if (!cell) return;
    if (cell.dataset.day.slice(0, 7) !== month) { setDate(cell.dataset.day); return; }
    if (cell.dataset.day === date) bounce($('#calDayHead'), $('#eventList'));
    else setDate(cell.dataset.day);
    revealDay();
  };
  // 手機左右滑動切換月份
  let sx = null, sy = 0;
  const grid = $('#calGrid');
  grid.addEventListener('touchstart', e => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  grid.addEventListener('touchend', e => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy;
    sx = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) setMonth(shiftMonth(month, dx < 0 ? 1 : -1));
  }, { passive: true });
  G.onAuth(() => refresh(true));
  // 每分鐘更新「進行中 / 已結束」狀態
  setInterval(render, 60_000);
}

export async function refresh(force = true) {
  if (!G.isSignedIn()) { events = []; loadedKey = ''; render(); return; }
  const key = month;
  if (!force && key === loadedKey) { render(); return; }
  const my = ++reqId;
  if (key !== loadedKey) events = [];
  loading = true; render();
  try {
    const cals = (await G.listCalendars()).filter(c => c.selected !== false);
    const from = gridStart(month);
    const start = parseYmd(from);
    const end = parseYmd(addDays(from, 42));
    const results = await Promise.allSettled(cals.map(async c =>
      (await G.listEvents(c.id, start, end)).map(ev => ({ ...ev, _cal: c }))));
    if (my !== reqId) return; // 已經切到別的月份
    events = results.flatMap(r => r.status === 'fulfilled' ? r.value : [])
      .filter(ev => ev.status !== 'cancelled')
      .sort((a, b) => sortKey(a) - sortKey(b));
    loadedKey = key;
  } catch (e) {
    if (my !== reqId) return;
    toast(e.message);
    events = [];
  } finally {
    if (my === reqId) { loading = false; render(); }
  }
}

const isAllDay = ev => !!ev.start?.date;
const sortKey = ev => isAllDay(ev) ? 0 : new Date(ev.start.dateTime).getTime();
const evStart = ev => isAllDay(ev) ? parseYmd(ev.start.date) : new Date(ev.start.dateTime);
const evEnd = ev => isAllDay(ev) ? parseYmd(ev.end.date) : new Date(ev.end.dateTime);
const calColor = ev => ev._cal?.backgroundColor || 'var(--primary)';

// 某天有哪些行程（跨日行程每天都算）
function eventsOn(d) {
  const s = parseYmd(d), e = parseYmd(addDays(d, 1));
  return events.filter(ev => {
    const a = evStart(ev), b = evEnd(ev);
    return a < e && (b > s || (+a === +b && a >= s));
  });
}

function render() {
  renderMonth();
  renderDay();
}

function renderMonth() {
  const [y, m] = month.split('-').map(Number);
  $('#calMonth').textContent = `${y} 年 ${m} 月`;
  const from = gridStart(month), t = today();
  let html = WEEK.map((w, i) => `<div class="dow${i === 0 || i === 6 ? ' we' : ''}" role="columnheader">${w}</div>`).join('');
  for (let i = 0; i < 42; i++) {
    const d = addDays(from, i);
    const list = G.isSignedIn() ? eventsOn(d) : [];
    const cls = ['day'];
    if (d.slice(0, 7) !== month) cls.push('out');
    if (d === t) cls.push('today');
    if (d === date) cls.push('sel');
    if (i % 7 === 0 || i % 7 === 6) cls.push('we');
    const dots = list.slice(0, 3).map(ev => `<i style="background:${esc(calColor(ev))}"></i>`).join('');
    const chips = list.slice(0, 2).map(ev =>
      `<span class="chip" style="--c:${esc(calColor(ev))}">${esc(ev.summary || '（無標題）')}</span>`).join('');
    const more = list.length > 2 ? `<span class="more">+${list.length - 2}</span>` : '';
    const label = `${prettyDate(d)}${list.length ? `，${list.length} 個行程` : ''}`;
    html += `<button class="${cls.join(' ')}" data-day="${d}" role="gridcell" aria-label="${label}" aria-selected="${d === date}">
      <span class="num">${Number(d.slice(8))}</span>
      ${list.length ? `<span class="dots">${dots}</span><span class="chips">${chips}${more}</span>` : ''}
    </button>`;
  }
  $('#calGrid').innerHTML = html;
}

function renderDay() {
  const box = $('#eventList');
  $('#addEventBtn').disabled = !G.isSignedIn();
  const rel = date === today() ? ' · 今天' : '';
  $('#calDayHead').innerHTML = `<span>${prettyDate(date)}${rel}</span>`;
  if (!G.isSignedIn()) {
    box.innerHTML = `<div class="connect-card">${illus('connect', 'ill-empty')}
      <p>登入 Google 後即可看到並編輯你的行事曆</p>
      <button class="btn btn-primary btn-sm">登入 Google</button></div>`;
    box.querySelector('button').onclick = () => document.dispatchEvent(new CustomEvent('app:signin'));
    return;
  }
  const dayEvents = eventsOn(date);
  if (loading && !dayEvents.length) { box.innerHTML = `<div class="empty">載入中…</div>`; return; }
  if (!dayEvents.length) { box.innerHTML = `<div class="empty">${illus('emptyCalendar', 'ill-empty')}這天沒有行程，自由自在 ☁️<br/>點「＋ 行程」新增</div>`; return; }

  const now = Date.now();
  const ds = parseYmd(date), de = parseYmd(addDays(date, 1));
  box.innerHTML = dayEvents.map((ev, i) => {
    let time = '整天', cls = '';
    if (!isAllDay(ev)) {
      const s = new Date(ev.start.dateTime), e = new Date(ev.end.dateTime);
      // 跨日行程：不是當天開始/結束的那端顯示「…」
      time = `${s < ds ? '…' : hhmm(s)}<br/>${e > de ? '…' : hhmm(e)}`;
      if (e.getTime() < now) cls = 'past';
      else if (s.getTime() <= now) cls = 'now';
    }
    const meta = [ev.location, ev._cal && !ev._cal.primary ? ev._cal.summaryOverride || ev._cal.summary : '']
      .filter(Boolean).map(esc).join(' · ');
    return `<div class="event ${cls}" data-i="${i}" style="border-left-color:${esc(calColor(ev))}">
      <div class="event-time">${time}</div>
      <div><div class="event-title">${esc(ev.summary || '（無標題）')}</div>
      ${meta ? `<div class="event-meta">${meta}</div>` : ''}</div></div>`;
  }).join('');
  box.querySelectorAll('.event').forEach(el => el.onclick = () => editEvent(dayEvents[Number(el.dataset.i)]));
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
      if (v.date !== date) { date = v.date; month = v.date.slice(0, 7); }
    }
    refresh();
  } catch (err) { toast(err.message); }
}
