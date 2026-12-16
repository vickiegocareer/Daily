// 繪本主題的手繪風 SVG 插圖（墨灰粗線 + 平塗色塊）
// 只在「繪本」主題顯示；經典主題由 CSS 隱藏 .illus

const INK = '#3E3A39', PAPER = '#FFFCF6';
const CORAL = '#F2A497', YELLOW = '#F6D27A', MIZU = '#A8D3E6', TAKE = '#B9DAA5';
const S = `stroke="${INK}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"`;
const S2 = `stroke="${INK}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"`;

const face = (x1, x2, y, blush = true) => `
  <g class="blink"><circle cx="${x1}" cy="${y}" r="2.4" fill="${INK}"/><circle cx="${x2}" cy="${y}" r="2.4" fill="${INK}"/></g>
  <path d="M${(x1 + x2) / 2 - 3.5} ${y + 5} q3.5 3.5 7 0" fill="none" ${S2}/>
  ${blush ? `<ellipse cx="${x1 - 5}" cy="${y + 5}" rx="3.2" ry="2" fill="${CORAL}"/><ellipse cx="${x2 + 5}" cy="${y + 5}" rx="3.2" ry="2" fill="${CORAL}"/>` : ''}`;

// 小日曆精靈（Logo）
const mascot = `<svg viewBox="0 0 64 64" class="ill" aria-hidden="true"><g class="float">
  <rect x="10" y="14" width="44" height="40" rx="10" fill="${PAPER}" ${S}/>
  <path d="M10 28 V24 A10 10 0 0 1 20 14 H44 A10 10 0 0 1 54 24 V28 Z" fill="${CORAL}" ${S}/>
  <line x1="22" y1="9" x2="22" y2="19" ${S}/><line x1="42" y1="9" x2="42" y2="19" ${S}/>
  ${face(25, 39, 38)}
</g></svg>`;

// 鬧鐘（行事曆）
const clock = `<svg viewBox="0 0 64 64" class="ill" aria-hidden="true"><g class="wiggle">
  <line x1="19" y1="52" x2="14" y2="58" ${S}/><line x1="45" y1="52" x2="50" y2="58" ${S}/>
  <path d="M7 22 A10 10 0 0 1 22 10 Z" fill="${YELLOW}" ${S}/>
  <path d="M57 22 A10 10 0 0 0 42 10 Z" fill="${YELLOW}" ${S}/>
  <circle cx="32" cy="35" r="21" fill="${MIZU}" ${S}/>
  <circle cx="32" cy="35" r="15" fill="${PAPER}" ${S2}/>
  <path d="M32 26 V35 L39 39" fill="none" ${S}/>
  <circle cx="32" cy="35" r="2" fill="${INK}"/>
</g></svg>`;

// 便條紙與鉛筆（待辦）
const notepad = `<svg viewBox="2 2 68 64" class="ill" aria-hidden="true">
  <rect x="8" y="10" width="36" height="46" rx="7" fill="${YELLOW}" ${S}/>
  <rect x="18" y="5" width="16" height="9" rx="3" fill="${PAPER}" ${S}/>
  <line x1="16" y1="25" x2="36" y2="25" ${S2}/><line x1="16" y1="34" x2="36" y2="34" ${S2}/><line x1="16" y1="43" x2="28" y2="43" ${S2}/>
  <g class="scribble"><g transform="rotate(32 48 36)">
    <rect x="43" y="14" width="10" height="30" rx="2.5" fill="${CORAL}" ${S}/>
    <path d="M43 44 L48 54 L53 44 Z" fill="${PAPER}" ${S}/>
  </g></g>
</svg>`;

// 盆栽嫩芽（習慣）
const sprout = `<svg viewBox="0 0 64 64" class="ill" aria-hidden="true">
  <g class="sway">
    <path d="M32 40 V22" fill="none" ${S}/>
    <path d="M32 30 C22 30 15 24 15 15 C26 15 32 21 32 30 Z" fill="${TAKE}" ${S}/>
    <path d="M32 25 C41 25 49 19 49 10 C38 10 32 16 32 25 Z" fill="${TAKE}" ${S}/>
  </g>
  <path d="M18 42 H46 L42 58 H22 Z" fill="${CORAL}" ${S}/>
  <rect x="14" y="36" width="36" height="8" rx="3" fill="${CORAL}" ${S}/>
  <g class="blink"><circle cx="27.5" cy="50" r="1.8" fill="${INK}"/><circle cx="36.5" cy="50" r="1.8" fill="${INK}"/></g>
</svg>`;

// 小長條圖（統計）
const chart = `<svg viewBox="0 0 64 64" class="ill" aria-hidden="true">
  <rect x="10" y="30" width="12" height="24" rx="3" fill="${CORAL}" ${S} class="grow g1"/>
  <rect x="26" y="18" width="12" height="36" rx="3" fill="${YELLOW}" ${S} class="grow g2"/>
  <rect x="42" y="10" width="12" height="44" rx="3" fill="${TAKE}" ${S} class="grow g3"/>
  <line x1="6" y1="56" x2="58" y2="56" ${S}/>
</svg>`;

// 空狀態：紙飛機與雲（沒有行程）
const emptyCalendar = `<svg viewBox="0 0 160 110" class="ill ill-lg" aria-hidden="true">
  <g class="float-slow"><path d="M28 86 A14 14 0 0 1 30 58 A19 19 0 0 1 66 50 A15 15 0 0 1 90 64 A12 12 0 0 1 88 86 Z" fill="${PAPER}" ${S}/>
    <g class="blink"><circle cx="50" cy="72" r="2.2" fill="${INK}"/><circle cx="66" cy="72" r="2.2" fill="${INK}"/></g>
    <path d="M55 78 q3 3 6 0" fill="none" ${S2}/></g>
  <path d="M84 52 Q104 24 128 30" fill="none" stroke="${INK}" stroke-width="2.5" stroke-linecap="round" stroke-dasharray="3 8"/>
  <g class="fly">
    <path d="M118 30 L154 14 L138 50 L130 38 Z" fill="${MIZU}" ${S}/>
    <path d="M154 14 L130 38 L128 48" fill="none" ${S}/>
  </g>
</svg>`;

// 空狀態：打勾板夾與閃亮星（沒有待辦）
const sparkle = (x, y, s, cls) => `<path class="twinkle ${cls}" transform="translate(${x} ${y}) scale(${s})"
  d="M0 -10 L3 -3 L10 0 L3 3 L0 10 L-3 3 L-10 0 L-3 -3 Z" fill="${YELLOW}" ${S2}/>`;
const emptyTodos = `<svg viewBox="0 0 160 110" class="ill ill-lg" aria-hidden="true">
  <g class="float-slow">
    <rect x="52" y="14" width="56" height="80" rx="11" fill="${PAPER}" ${S}/>
    <rect x="66" y="7" width="28" height="14" rx="5" fill="${CORAL}" ${S}/>
    <circle cx="80" cy="54" r="18" fill="${TAKE}" ${S}/>
    <path d="M71 54 L77 60 L89 47" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
    <line x1="66" y1="82" x2="94" y2="82" ${S2}/>
  </g>
  ${sparkle(30, 34, 1.2, 't1')}${sparkle(130, 72, 0.9, 't2')}${sparkle(128, 22, 0.6, 't3')}
</svg>`;

// 空狀態：澆水壺與種子（沒有習慣）
const emptyHabits = `<svg viewBox="0 0 160 110" class="ill ill-lg" aria-hidden="true">
  <g class="tilt">
    <path d="M78 28 H116 V60 A7 7 0 0 1 109 67 H85 A7 7 0 0 1 78 60 Z" fill="${MIZU}" ${S}/>
    <path d="M78 38 L52 24 L48 31 L78 50" fill="${MIZU}" ${S}/>
    <path d="M116 34 Q132 34 132 48 Q132 62 116 62" fill="none" ${S}/>
    <rect x="84" y="22" width="26" height="7" rx="3" fill="${YELLOW}" ${S}/>
  </g>
  <path class="drop d1" d="M44 40 q-4 6 0 8 q4 -2 0 -8 Z" fill="${MIZU}" ${S2}/>
  <path class="drop d2" d="M52 46 q-4 6 0 8 q4 -2 0 -8 Z" fill="${MIZU}" ${S2}/>
  <path class="drop d3" d="M38 50 q-4 6 0 8 q4 -2 0 -8 Z" fill="${MIZU}" ${S2}/>
  <path d="M14 98 H84" ${S}/>
  <g class="sway">
    <path d="M44 98 V84" fill="none" ${S}/>
    <path d="M44 88 C37 88 33 84 33 78 C40 78 44 82 44 88 Z" fill="${TAKE}" ${S2}/>
    <path d="M44 86 C51 86 55 82 55 76 C48 76 44 80 44 86 Z" fill="${TAKE}" ${S2}/>
  </g>
</svg>`;

// 未登入：精靈拿著鑰匙
const connect = `<svg viewBox="0 0 160 110" class="ill ill-lg" aria-hidden="true">
  <g class="float">
    <rect x="52" y="22" width="56" height="52" rx="12" fill="${PAPER}" ${S}/>
    <path d="M52 40 V35 A12 12 0 0 1 64 22 H96 A12 12 0 0 1 108 35 V40 Z" fill="${CORAL}" ${S}/>
    <line x1="68" y1="16" x2="68" y2="28" ${S}/><line x1="92" y1="16" x2="92" y2="28" ${S}/>
    ${face(72, 88, 55)}
  </g>
  <g class="wiggle">
    <circle cx="128" cy="60" r="9" fill="${YELLOW}" ${S}/>
    <path d="M128 69 V92 M128 80 H134 M128 87 H134" fill="none" ${S}/>
  </g>
  ${sparkle(30, 40, 0.9, 't1')}
</svg>`;

// 全部完成的慶祝
const celebrate = `<svg viewBox="0 0 64 64" class="ill" aria-hidden="true">
  <g class="float"><path d="M14 54 L26 18 L48 40 Z" fill="${YELLOW}" ${S}/>
  <path d="M20 36 L34 44" fill="none" ${S2}/></g>
  <circle class="twinkle t1" cx="44" cy="14" r="3.5" fill="${CORAL}" ${S2}/>
  <circle class="twinkle t2" cx="54" cy="28" r="3" fill="${MIZU}" ${S2}/>
  <circle class="twinkle t3" cx="34" cy="8" r="2.5" fill="${TAKE}" ${S2}/>
</svg>`;

export const ILLUS = { mascot, clock, notepad, sprout, chart, emptyCalendar, emptyTodos, emptyHabits, connect, celebrate };

// 產生插圖標記；經典主題中會被 CSS 隱藏
export const illus = (name, cls = '') => `<span class="illus ${cls}">${ILLUS[name] || ''}</span>`;

// 各位置的插圖尺寸（直接寫在 SVG 上，iPhone 的 Safari / Chrome 才不會把百分比尺寸算成 0）
const SIZE = { 'tab-ill': 26, 'head-ill': 40, 'logo-ill': 40 };

export function hydrateIllus(root = document) {
  root.querySelectorAll('[data-illus]').forEach(el => {
    if (el.dataset.done) return;
    el.innerHTML = ILLUS[el.dataset.illus] || '';
    el.dataset.done = '1';
    let px = el.classList.contains('sm') ? 30 : null;
    for (const [cls, size] of Object.entries(SIZE)) if (!px && el.classList.contains(cls)) px = size;
    const svg = el.querySelector('svg');
    if (svg && px) { svg.setAttribute('width', px); svg.setAttribute('height', px); }
  });
}
