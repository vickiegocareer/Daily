// 資料層：localStorage 為主，可選擇同步到 Google Drive（appDataFolder，只有本 App 看得到）
// 每筆資料帶 updatedAt；刪除用 deleted 標記（墓碑），方便多裝置合併。

const DATA_KEY = 'daily.data.v1';
const SETTINGS_KEY = 'daily.settings.v1';

const empty = () => ({ todos: [], habits: [], logs: {}, ai: null });

function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}

let data = { ...empty(), ...load(DATA_KEY, {}) };
let settings = load(SETTINGS_KEY, {});
const listeners = new Set();

export const getSettings = () => settings;
export function saveSettings(patch) {
  settings = { ...settings, ...patch };
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export const onChange = fn => listeners.add(fn);
function emit(source = 'local') {
  localStorage.setItem(DATA_KEY, JSON.stringify(data));
  listeners.forEach(fn => fn(source));
}

// ---------- 讀取 ----------
export const todos = () => data.todos.filter(t => !t.deleted);
export const habits = () => data.habits.filter(h => !h.deleted).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
export const getLog = (date, habitId) => data.logs[`${date}|${habitId}`]?.v ?? 0;
export const allLogs = () => data.logs;
export const aiMeta = () => data.ai;
export const rawData = () => data;

// ---------- 寫入 ----------
function upsert(list, item) {
  const i = list.findIndex(x => x.id === item.id);
  const next = { ...(i >= 0 ? list[i] : {}), ...item, updatedAt: Date.now() };
  if (i >= 0) list[i] = next; else list.push(next);
  return next;
}
export function saveTodo(t) { const r = upsert(data.todos, t); emit(); return r; }
export function deleteTodo(id) { upsert(data.todos, { id, deleted: true }); emit(); }
export function saveTodos(list) { list.forEach(t => upsert(data.todos, t)); emit(); }
export function saveHabit(h) { const r = upsert(data.habits, h); emit(); return r; }
export function deleteHabit(id) { upsert(data.habits, { id, deleted: true }); emit(); }
export function setLog(date, habitId, v) {
  data.logs[`${date}|${habitId}`] = { v: Math.max(0, v), t: Date.now() };
  emit();
}
export function setAiMeta(meta) { data.ai = { ...meta, t: Date.now() }; emit(); }

// ---------- 合併（同步用） ----------
function mergeList(a = [], b = []) {
  const map = new Map();
  for (const x of [...a, ...b]) {
    const cur = map.get(x.id);
    if (!cur || (x.updatedAt ?? 0) > (cur.updatedAt ?? 0)) map.set(x.id, x);
  }
  return [...map.values()];
}
export function mergeRemote(remote) {
  if (!remote) return false;
  const before = JSON.stringify(data);
  const logs = { ...data.logs };
  for (const [k, v] of Object.entries(remote.logs || {})) {
    if (!logs[k] || (v.t ?? 0) > (logs[k].t ?? 0)) logs[k] = v;
  }
  data = {
    todos: mergeList(data.todos, remote.todos),
    habits: mergeList(data.habits, remote.habits),
    logs,
    ai: (remote.ai?.t ?? 0) > (data.ai?.t ?? 0) ? remote.ai : data.ai,
  };
  const changed = JSON.stringify(data) !== before;
  if (changed) emit('remote');
  return changed;
}

// 匯出 / 匯入備份
export function exportJson() { return JSON.stringify(data, null, 2); }
export function importJson(text) { mergeRemote(JSON.parse(text)); emit(); }
