// 待辦事項：新增 / 編輯 / 刪除 / 勾選劃掉 / 拖曳排序 / AI 排序
import { $, $$, esc, uid, today, relDay, ymd, toast, openForm } from './utils.js?v=10';
import * as S from './store.js?v=10';
import { aiSort } from './ai.js?v=10';
import { illus } from './illus.js?v=10';

const Q_LABEL = { 1: '重要緊急', 2: '重要', 3: '緊急', 4: '其他' };
let filter = 'today';

export function init() {
  $('#todoQuickAdd').onsubmit = e => {
    e.preventDefault();
    const input = $('#todoQuickInput');
    const title = input.value.trim();
    if (!title) return;
    S.saveTodo({ id: uid(), title, done: false, createdAt: Date.now(), order: nextOrder(),
      due: filter === 'today' ? today() : '', priority: 2 });
    input.value = '';
  };
  $$('#todoFilter button').forEach(b => b.onclick = () => {
    filter = b.dataset.filter;
    $$('#todoFilter button').forEach(x => x.classList.toggle('active', x === b));
    render();
  });
  $('#aiSortBtn').onclick = runAiSort;
}

const nextOrder = () => Math.max(0, ...S.todos().map(t => t.order ?? 0)) + 1;
const doneToday = t => t.done && t.doneAt && ymd(new Date(t.doneAt)) === today();

function visible() {
  const all = S.todos();
  const byOrder = (a, b) => (a.order ?? 0) - (b.order ?? 0) || a.createdAt - b.createdAt;
  if (filter === 'done') return all.filter(t => t.done).sort((a, b) => (b.doneAt ?? 0) - (a.doneAt ?? 0));
  const open = all.filter(t => !t.done && (filter === 'all' || !t.due || t.due <= today())).sort(byOrder);
  const finished = all.filter(t => doneToday(t) && (filter === 'all' || !t.due || t.due <= today())).sort(byOrder);
  return [...open, ...finished];
}

export function render() {
  const list = visible();
  const box = $('#todoList');
  const meta = S.aiMeta();
  const note = $('#aiNote');
  if (meta?.summary && filter !== 'done' && meta.date === today()) {
    note.textContent = `${meta.source === 'ai' ? '✨ AI 建議：' : '📋 '}${meta.summary}`;
    note.classList.remove('hidden');
  } else note.classList.add('hidden');

  if (!list.length) {
    box.innerHTML = `<div class="empty">${illus('emptyTodos', 'ill-empty')}${filter === 'done' ? '還沒有完成的項目，一起加油' : '今天的待辦都清空了！'}</div>`;
    return;
  }
  box.innerHTML = list.map(t => {
    const overdue = !t.done && t.due && t.due < today();
    const showQ = !t.done && t.quadrant;
    return `<div class="todo ${t.done ? 'done' : ''}" data-id="${t.id}">
      ${!t.done && filter !== 'done' ? '<span class="drag-handle" title="拖曳排序">⋮⋮</span>' : ''}
      <input type="checkbox" class="check" ${t.done ? 'checked' : ''} aria-label="完成"/>
      <div class="todo-body">
        <div class="todo-title">${esc(t.title)}</div>
        <div class="todo-meta">
          ${showQ ? `<span class="badge q${t.quadrant}">${Q_LABEL[t.quadrant]}</span>` : ''}
          ${t.due ? `<span class="due ${overdue ? 'overdue' : ''}">📆 ${relDay(t.due)}</span>` : ''}
          ${t.priority === 1 ? '<span>🔥 高</span>' : t.priority === 3 ? '<span>· 低</span>' : ''}
          ${t.notes ? '<span>📝</span>' : ''}
        </div>
        ${showQ && t.reason ? `<div class="ai-reason">${esc(t.reason)}</div>` : ''}
      </div></div>`;
  }).join('');

  $$('.todo', box).forEach(el => {
    const id = el.dataset.id;
    el.querySelector('.check').onchange = e => {
      S.saveTodo({ id, done: e.target.checked, doneAt: e.target.checked ? Date.now() : null });
    };
    el.querySelector('.todo-body').onclick = () => edit(S.todos().find(t => t.id === id));
    const h = el.querySelector('.drag-handle');
    if (h) enableDrag(h, el, box);
  });
}

async function edit(t) {
  const res = await openForm({
    title: '編輯待辦',
    canDelete: true,
    fields: [
      { name: 'title', label: '內容', value: t.title, required: true },
      { name: 'due', label: '截止日', type: 'date', value: t.due || '', row: 'a' },
      { name: 'priority', label: '優先級', type: 'select', value: t.priority || 2, row: 'a',
        options: [{ value: 1, label: '🔥 高' }, { value: 2, label: '中' }, { value: 3, label: '低' }] },
      { name: 'notes', label: '備註', type: 'textarea', value: t.notes || '' },
      { name: 'done', label: '已完成', type: 'checkbox', value: t.done },
    ],
  });
  if (!res) return;
  if (res.action === 'delete') { S.deleteTodo(t.id); toast('已刪除'); return; }
  const v = res.values;
  S.saveTodo({ id: t.id, title: v.title.trim() || t.title, due: v.due, priority: Number(v.priority),
    notes: v.notes, done: v.done, doneAt: v.done ? (t.doneAt || Date.now()) : null });
}

async function runAiSort() {
  const open = S.todos().filter(t => !t.done);
  if (!open.length) { toast('沒有未完成的待辦'); return; }
  const btn = $('#aiSortBtn');
  btn.disabled = true; btn.textContent = '✨ 排序中…';
  try {
    const r = await aiSort(open);
    S.saveTodos(r.items.map((x, i) => ({ id: x.id, order: i + 1, quadrant: x.quadrant, reason: x.reason })));
    S.setAiMeta({ summary: r.summary, source: r.source, date: today() });
    toast(r.source === 'ai' ? 'AI 已依重要性與急迫性排序' : '已用本地規則排序');
  } catch (e) {
    toast(e.message, 4000);
  } finally {
    btn.disabled = false; btn.textContent = '✨ AI 排序';
  }
}

// ---------- 拖曳排序（滑鼠與觸控都可用） ----------
function enableDrag(handle, el, box) {
  handle.onpointerdown = e => {
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    el.classList.add('dragging');
    const move = ev => {
      const siblings = $$('.todo:not(.done)', box).filter(x => x !== el);
      const after = siblings.find(x => {
        const r = x.getBoundingClientRect();
        return ev.clientY < r.top + r.height / 2;
      });
      if (after) box.insertBefore(el, after);
      else if (siblings.length) siblings[siblings.length - 1].after(el);
    };
    const up = () => {
      handle.onpointermove = handle.onpointerup = handle.onpointercancel = null;
      el.classList.remove('dragging');
      const ids = $$('.todo:not(.done)', box).map(x => x.dataset.id);
      // 只重新排列畫面上的項目，保留其他項目的相對位置
      const orders = ids.map(id => S.todos().find(t => t.id === id).order ?? 0).sort((a, b) => a - b);
      S.saveTodos(ids.map((id, i) => ({ id, order: orders[i] + i * 0.0001 })));
    };
    handle.onpointermove = move;
    handle.onpointerup = handle.onpointercancel = up;
  };
}
