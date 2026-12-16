// 簡單離線快取：App 本體快取優先，API 一律走網路
const CACHE = 'daily-v5';
const ASSETS = ['./', 'index.html', 'css/style.css', 'css/ehon.css', 'js/illus.js', 'js/app.js', 'js/utils.js', 'js/store.js', 'js/google.js',
  'js/calendar.js', 'js/todos.js', 'js/habits.js', 'js/ai.js', 'icon.svg', 'manifest.webmanifest'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // 網路優先，失敗才用快取（確保更新後馬上看到新版）
  e.respondWith(fetch(e.request).then(r => {
    const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r;
  }).catch(() => caches.match(e.request)));
});
