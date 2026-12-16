// 簡單離線快取：App 本體快取優先，API 一律走網路
const CACHE = 'daily-v10';
const ASSETS = ['./', 'index.html', 'css/style.css', 'css/ehon.css', 'js/illus.js', 'js/app.js', 'js/utils.js', 'js/store.js', 'js/google.js',
  'js/calendar.js', 'js/todos.js', 'js/habits.js', 'js/ai.js', 'icon.svg', 'manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // 網路優先，而且跳過瀏覽器的 HTTP 快取，確保每次都拿到最新檔案；離線時才用快取
  const fresh = new Request(e.request.url, { cache: 'no-cache', credentials: 'same-origin' });
  e.respondWith(fetch(fresh).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
