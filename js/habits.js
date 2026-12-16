// 習慣追蹤：打勾型 / 數值型（如喝水 8 杯）、連續天數、統計圖表
import { $, $$, esc, uid, today, addDays, parseYmd, ymd, prettyDate, toast, openForm, bounce } from './utils.js?v=10';
import * as S from './store.js?v=10';
import { illus } from './illus.js?v=10';

let date = today();
let range = 30;
let chart = null;

const target = h => (h.type === 'count' ? Number(h.target) || 1 : 1);
export const isDone = (h, d) => S.getLog(d, h.id) >= target(h);
const startOf = h => h.startDate || ymd(new Date(h.createdAt || Date.now()));

function setDate(d) {
  if (d > today()) { toast('還不能記錄未來的日子'); $('#habitDate').value = date; return; }
  const changed = d !== date;
  date = d;
  $('#habitDate').value = date;
  bounce($('#habitDate'), ...(changed ? [$('#habitSummary'), $('#habitList')] : []));
  if (changed) render();
}

export function init() {
  $('#habitDate').value = date;
  $('#habitDate').onchange = e => setDate(e.target.value || today());
  $$('[data-habit-shift]').forEach(b => b.onclick = () => setDate(addDays(date, Number(b.dataset.habitShift))));
  $('#habitToday').onclick = () => setDate(today());
  $('#addHabitBtn').onclick = () => edit(null);
  $$('#statRange button').forEach(b => b.onclick = () => {
    range = Number(b.dataset.range);
    $$('#statRange button').forEach(x => x.classList.toggle('active', x === b));
    renderStats();
  });
}

// ---------- 連續天數 ----------
export function currentStreak(h, upTo = today()) {
  let d = upTo, n = 0;
  if (!isDone(h, d)) d = addDays(d, -1); // 今天還沒做不會中斷連續
  while (n < 3650 && isDone(h, d)) { n++; d = addDays(d, -1); }
  return n;
}
function bestStreak(h) {
  const dates = Object.keys(S.allLogs()).filter(k => k.endsWith(`|${h.id}`)).map(k => k.split('|')[0]).sort();
  if (!dates.length) return 0;
  let best = 0, cur = 0, prev = null;
  for (const d of dates) {
    if (!isDone(h, d)) { cur = 0; prev = null; continue; }
    cur = prev && addDays(prev, 1) === d ? cur + 1 : 1;
    best = Math.max(best, cur); prev = d;
  }
  return best;
}

// ---------- 今日清單 ----------
export function render() {
  const hs = S.habits();
  const box = $('#habitList');
  const doneN = hs.filter(h => isDone(h, date)).length;
  renderSummary(doneN, hs.length);

  if (!hs.length) {
    box.innerHTML = `<div class="empty">${illus('emptyHabits', 'ill-empty')}還沒有習慣項目，種下第一顆種子吧<br/>試試「11 點前睡覺」「閱讀 20 分鐘」「喝水 8 杯」</div>`;
    renderStats();
    return;
  }
  box.innerHTML = hs.map(h => {
    const v = S.getLog(date, h.id), t = target(h), done = v >= t;
    const streak = currentStreak(h, date);
    const sub = [
      h.type === 'count' ? `目標 ${t} ${esc(h.unit || '次')}` : '每日打卡',
      streak ? `<span class="fire">🔥 連續 ${streak} 天</span>` : '',
    ].filter(Boolean).join(' · ');
    const ctrl = h.type === 'count'
      ? `<div class="habit-ctrl">
          <button class="icon-btn" data-act="dec" aria-label="減少">−</button>
          <span class="val">${fmt(v)}/${fmt(t)}</span>
          <button class="icon-btn" data-act="inc" aria-label="增加">＋</button></div>`
      : `<div class="habit-ctrl"><button class="tick" data-act="toggle" aria-label="完成">✓</button></div>`;
    return `<div class="habit ${done ? 'done' : ''}" data-id="${h.id}">
      <div class="habit-icon">${esc(h.icon || '⭐')}</div>
      <div class="habit-body">
        <div class="habit-name">${esc(h.name)}</div>
        <div class="habit-sub">${sub}</div>
        ${h.type === 'count' ? `<div class="habit-progress"><div style="width:${Math.min(100, v / t * 100)}%"></div></div>` : ''}
      </div>${ctrl}</div>`;
  }).join('');

  $$('.habit', box).forEach(el => {
    const h = hs.find(x => x.id === el.dataset.id);
    el.querySelector('.habit-body').onclick = () => edit(h);
    el.querySelectorAll('[data-act]').forEach(b => b.onclick = () => {
      const v = S.getLog(date, h.id), step = Number(h.step) || 1;
      const wasDone = isDone(h, date);
      if (b.dataset.act === 'toggle') S.setLog(date, h.id, v ? 0 : 1);
      if (b.dataset.act === 'inc') S.setLog(date, h.id, round(v + step));
      if (b.dataset.act === 'dec') S.setLog(date, h.id, round(v - step));
      if (!wasDone && isDone(h, date)) {
        const s = currentStreak(h, date);
        toast(s > 1 ? `${h.icon || '⭐'} 完成！已連續 ${s} 天` : `${h.icon || '⭐'} 完成「${h.name}」`);
      }
    });
  });
  renderStats();
}

const round = n => Math.round(n * 100) / 100;
const fmt = n => (Number.isInteger(n) ? n : n.toFixed(1));

function renderSummary(doneN, total) {
  const pct = total ? doneN / total : 0;
  const R = 32, C = 2 * Math.PI * R;
  const label = date === today() ? '今天' : prettyDate(date);
  // 全部完成的連續天數
  let perfect = 0, d = today();
  const hs = S.habits();
  if (hs.length) {
    if (!hs.every(h => isDone(h, d))) d = addDays(d, -1);
    while (perfect < 3650 && hs.every(h => isDone(h, d) || startOf(h) > d) && hs.some(h => startOf(h) <= d)) {
      perfect++; d = addDays(d, -1);
    }
  }
  $('#habitSummary').innerHTML = `
    <div class="ring">
      <svg width="74" height="74" viewBox="0 0 74 74">
        <circle cx="37" cy="37" r="${R}" fill="none" stroke="var(--border)" stroke-width="8"/>
        <circle cx="37" cy="37" r="${R}" fill="none" stroke="var(--success)" stroke-width="8" stroke-linecap="round"
          stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - pct)}" style="transition:stroke-dashoffset .4s"/>
      </svg>
      <div class="ring-label">${doneN}/${total}<small>完成</small></div>
    </div>
    <div class="summary-text">
      <div><strong>${label}</strong> 完成 ${doneN} 項${total && doneN === total ? `，全部達成 ${illus('celebrate', 'ill-mini')}` : total ? `，還差 ${total - doneN} 項` : ''}</div>
      <div>全勤連續 <strong>${perfect}</strong> 天</div>
    </div>`;
}

// ---------- 統計 ----------
export function renderStats() {
  const hs = S.habits();
  $('#habitStats').classList.toggle('hidden', !hs.length);
  if (!hs.length) return;

  const t0 = today();
  const days = Array.from({ length: range }, (_, i) => addDays(t0, i - range + 1));
  const counts = days.map(d => hs.filter(h => isDone(h, d)).length);
  const totals = days.map(d => hs.filter(h => startOf(h) <= d || S.getLog(d, h.id) > 0).length);
  drawChart(days, counts, totals);

  // 每個習慣的卡片
  const heatDays = 12 * 7;
  const end = parseYmd(t0);
  const padEnd = 6 - end.getDay(); // 讓最後一欄補滿到週六
  const heatStart = addDays(t0, -(heatDays - 1 - padEnd));
  $('#habitCards').innerHTML = hs.map(h => {
    const doneDays = days.filter(d => isDone(h, d)).length;
    const eligible = days.filter(d => d >= startOf(h)).length || range;
    const rate = Math.round(doneDays / Math.max(eligible, 1) * 100);
    const sum = h.type === 'count' ? days.reduce((a, d) => a + S.getLog(d, h.id), 0) : 0;
    const cells = Array.from({ length: heatDays }, (_, i) => {
      const d = addDays(heatStart, i);
      if (d > t0) return '<i class="future"></i>';
      const v = S.getLog(d, h.id), r = v / target(h);
      const lv = r >= 1 ? 3 : r >= 0.5 ? 2 : r > 0 ? 1 : 0;
      return `<i class="l${lv}" title="${d}：${fmt(v)}"></i>`;
    }).join('');
    return `<div class="hcard">
      <div class="hcard-head"><span class="hcard-name">${esc(h.icon || '⭐')} ${esc(h.name)}</span>
        <span class="hcard-rate">${rate}%</span></div>
      <div class="hcard-nums">
        <span>目前連續<br/><b>${currentStreak(h)}</b> 天</span>
        <span>最長連續<br/><b>${bestStreak(h)}</b> 天</span>
        <span>${range} 天內完成<br/><b>${doneDays}</b> 天</span>
        ${h.type === 'count' ? `<span>日均<br/><b>${fmt(round(sum / range))}</b> ${esc(h.unit || '')}</span>` : ''}
      </div>
      <div class="heat">${cells}</div></div>`;
  }).join('');
}

function drawChart(days, counts, totals) {
  if (!window.Chart) { setTimeout(() => drawChart(days, counts, totals), 300); return; }
  const css = getComputedStyle(document.documentElement);
  const c = n => css.getPropertyValue(n).trim();
  const labels = days.map(d => { const x = parseYmd(d); return `${x.getMonth() + 1}/${x.getDate()}`; });
  const data = {
    labels,
    datasets: [
      { type: 'bar', label: '完成項目', data: counts, backgroundColor: c('--success'), borderRadius: 4, maxBarThickness: 22,
        borderColor: c('--chart-stroke') || 'transparent', borderWidth: Number(c('--chart-stroke-w')) || 0, borderSkipped: false },
      { type: 'line', label: '習慣總數', data: totals, borderColor: c('--muted'), borderDash: [4, 4], pointRadius: 0, borderWidth: 1.5, stepped: true },
    ],
  };
  if (chart) { chart.data = data; chart.update(); return; }
  Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
  Chart.defaults.font.weight = 600;
  chart = new Chart($('#dailyChart'), {
    data,
    options: {
      responsive: true, maintainAspectRatio: false, animation: { duration: 300 },
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: { labels: { color: c('--muted'), boxWidth: 12 } } },
      scales: {
        x: { ticks: { color: c('--muted'), maxRotation: 0, autoSkip: true, maxTicksLimit: 8 }, grid: { display: false } },
        y: { beginAtZero: true, ticks: { color: c('--muted'), precision: 0 }, grid: { color: c('--border') } },
      },
    },
  });
}

// ---------- 新增 / 編輯 ----------
const ICONS = ['⭐', '😌', '📓', '😴', '🌅', '💧', '📖', '🏃', '🚶', '🧘', '🥗', '🍎', '💊', '🦷', '✍️',
  '🗣️', '💻', '🎸', '🎨', '💰', '🧹', '🌱', '📵', '🚭', '🙏', '❤️', '😊'];

async function edit(h) {
  const res = await openForm({
    title: h ? '編輯習慣' : '新增習慣',
    canDelete: !!h,
    fields: [
      { name: 'name', label: '名稱', value: h?.name || '', required: true, placeholder: '例如：11 點前睡覺' },
      { name: 'icon', label: '圖示', type: 'select', value: h?.icon || '⭐', row: 'a',
        options: [...ICONS.map(i => ({ value: i, label: i })),
          // 舊習慣用了清單外的圖示時保留
          ...(h?.icon && !ICONS.includes(h.icon) ? [{ value: h.icon, label: h.icon }] : [])] },
      { name: 'type', label: '類型', type: 'select', value: h?.type || 'check', row: 'a',
        options: [{ value: 'check', label: '打勾（做到/沒做到）' }, { value: 'count', label: '次數 / 數值' }] },
      { name: 'target', label: '每日目標', type: 'number', value: h?.target ?? 8, min: 0.1, step: 'any', row: 'b' },
      { name: 'unit', label: '單位', value: h?.unit || '', placeholder: '杯 / 分鐘 / 頁', row: 'b' },
      { name: 'step', label: '每次＋/− 的量', type: 'number', value: h?.step ?? 1, min: 0.1, step: 'any',
        hint: '例如閱讀用分鐘計，可設每按一次 +5' },
    ],
    onRender: root => {
      const sync = () => {
        const count = root.querySelector('#f_type').value === 'count';
        root.querySelectorAll('.field-row')[1].style.display = count ? '' : 'none';
        root.querySelector('[data-field=step]').style.display = count ? '' : 'none';
      };
      root.querySelector('#f_type').onchange = sync; sync();
    },
  });
  if (!res) return;
  if (res.action === 'delete') { S.deleteHabit(h.id); toast('已刪除習慣（紀錄保留）'); return; }
  const v = res.values;
  const item = {
    id: h?.id || uid(), name: v.name.trim(), icon: v.icon, type: v.type,
    target: v.type === 'count' ? Math.max(0.1, Number(v.target) || 1) : 1,
    unit: v.unit.trim(), step: Math.max(0.1, Number(v.step) || 1),
  };
  if (!h) Object.assign(item, { createdAt: Date.now(), startDate: today(), order: S.habits().length });
  S.saveHabit(item);
}
