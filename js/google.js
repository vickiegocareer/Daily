// Google 登入（Google Identity Services token client）+ Calendar / Drive REST 呼叫
// Client ID 不是機密（每次登入都會出現在網址裡），直接內建，任何裝置打開都不用再設定
const CLIENT_ID = '540940072936-p704u950aluqsck8cgs6heasggi3em7g.apps.googleusercontent.com';

const SCOPES = [
  'https://www.googleapis.com/auth/calendar.events',        // 讀寫行程
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly', // 讀取日曆清單（顏色/名稱）
  'https://www.googleapis.com/auth/drive.appdata',          // 同步 App 自己的資料檔
].join(' ');
const TOKEN_KEY = 'daily.gtoken';

let tokenClient = null;
let token = null; // {access_token, expires_at}
const authListeners = new Set();
export const onAuth = fn => authListeners.add(fn);
const emitAuth = () => authListeners.forEach(fn => fn(isSignedIn()));

try {
  const t = JSON.parse(localStorage.getItem(TOKEN_KEY));
  if (t && t.expires_at > Date.now() + 60_000) token = t;
} catch { /* ignore */ }

export const isSignedIn = () => !!token && token.expires_at > Date.now();
export const hasClientId = () => true;

function waitForGis() {
  return new Promise((resolve, reject) => {
    let n = 0;
    const tick = () => {
      if (window.google?.accounts?.oauth2) return resolve();
      if (++n > 100) return reject(new Error('Google 登入元件載入失敗，請檢查網路'));
      setTimeout(tick, 100);
    };
    tick();
  });
}

async function ensureClient() {
  const clientId = CLIENT_ID;
  await waitForGis();
  if (!tokenClient || tokenClient._cid !== clientId) {
    tokenClient = google.accounts.oauth2.initTokenClient({ client_id: clientId, scope: SCOPES, callback: () => {} });
    tokenClient._cid = clientId;
  }
  return tokenClient;
}

// 必須由使用者點擊觸發（避免彈窗被擋）
export async function signIn() {
  const client = await ensureClient();
  return new Promise((resolve, reject) => {
    client.callback = resp => {
      if (resp.error) return reject(new Error(resp.error_description || resp.error));
      if (!google.accounts.oauth2.hasGrantedAllScopes(resp, ...SCOPES.split(' '))) {
        // 使用者可能沒勾選全部權限，仍可用但功能受限
        console.warn('部分權限未授予');
      }
      token = { access_token: resp.access_token, expires_at: Date.now() + (resp.expires_in - 60) * 1000 };
      localStorage.setItem(TOKEN_KEY, JSON.stringify(token));
      emitAuth();
      resolve();
    };
    client.error_callback = err => reject(new Error(err?.message || '登入視窗被關閉'));
    client.requestAccessToken({ prompt: isSignedIn() ? '' : undefined });
  });
}

export function signOut() {
  if (token && window.google?.accounts?.oauth2) google.accounts.oauth2.revoke(token.access_token, () => {});
  token = null;
  localStorage.removeItem(TOKEN_KEY);
  emitAuth();
}

export class AuthError extends Error {}

async function gfetch(url, opts = {}) {
  if (!isSignedIn()) { emitAuth(); throw new AuthError('Google 登入已過期，請重新登入'); }
  const res = await fetch(url, {
    ...opts,
    headers: { Authorization: `Bearer ${token.access_token}`, ...(opts.headers || {}) },
  });
  if (res.status === 401) {
    token = null; localStorage.removeItem(TOKEN_KEY); emitAuth();
    throw new AuthError('Google 登入已過期，請重新登入');
  }
  if (!res.ok) {
    let msg = `${res.status}`;
    try { msg = (await res.json()).error?.message || msg; } catch { /* ignore */ }
    throw new Error(`Google API 錯誤：${msg}`);
  }
  if (res.status === 204) return null;
  const ct = res.headers.get('content-type') || '';
  return ct.includes('json') ? res.json() : res.text();
}

// ---------------- Calendar ----------------
const CAL = 'https://www.googleapis.com/calendar/v3';

let calListCache = null;
export async function listCalendars(force = false) {
  if (calListCache && !force) return calListCache;
  try {
    const r = await gfetch(`${CAL}/users/me/calendarList?minAccessRole=reader`);
    calListCache = r.items || [];
  } catch (e) {
    if (e instanceof AuthError) throw e;
    calListCache = [{ id: 'primary', summary: '我的日曆', primary: true, accessRole: 'owner', selected: true }];
  }
  return calListCache;
}

export async function listEvents(calendarId, timeMin, timeMax) {
  const p = new URLSearchParams({
    timeMin: timeMin.toISOString(), timeMax: timeMax.toISOString(),
    singleEvents: 'true', orderBy: 'startTime', maxResults: '250',
  });
  const r = await gfetch(`${CAL}/calendars/${encodeURIComponent(calendarId)}/events?${p}`);
  return r.items || [];
}

export function insertEvent(calendarId, body) {
  return gfetch(`${CAL}/calendars/${encodeURIComponent(calendarId)}/events`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
}
export function patchEvent(calendarId, eventId, body) {
  return gfetch(`${CAL}/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`, {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
}
export function deleteEvent(calendarId, eventId) {
  return gfetch(`${CAL}/calendars/${encodeURIComponent(calendarId)}/events/${encodeURIComponent(eventId)}`, { method: 'DELETE' });
}

// ---------------- Drive appDataFolder（同步） ----------------
const FILE_NAME = 'daily-data.json';
let fileId = null;

async function findFile() {
  if (fileId) return fileId;
  const p = new URLSearchParams({ spaces: 'appDataFolder', q: `name='${FILE_NAME}'`, fields: 'files(id,modifiedTime)' });
  const r = await gfetch(`https://www.googleapis.com/drive/v3/files?${p}`);
  fileId = r.files?.[0]?.id || null;
  return fileId;
}

export async function downloadData() {
  const id = await findFile();
  if (!id) return null;
  const text = await gfetch(`https://www.googleapis.com/drive/v3/files/${id}?alt=media`);
  return typeof text === 'string' ? JSON.parse(text) : text;
}

export async function uploadData(json) {
  const id = await findFile();
  if (id) {
    await gfetch(`https://www.googleapis.com/upload/drive/v3/files/${id}?uploadType=media`, {
      method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: json,
    });
    return;
  }
  const boundary = 'daily' + Math.random().toString(36).slice(2);
  const meta = JSON.stringify({ name: FILE_NAME, parents: ['appDataFolder'], mimeType: 'application/json' });
  const body = `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n` +
    `--${boundary}\r\nContent-Type: application/json\r\n\r\n${json}\r\n--${boundary}--`;
  const r = await gfetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', {
    method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` }, body,
  });
  fileId = r.id;
}
