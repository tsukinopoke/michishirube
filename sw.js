// オフラインでも開けるようにする仕組み（ネット優先。つながらないときは保存しておいた画面を使う）
// 更新のたびに michi-vN を1つ上げる（上げないと、利用者の画面が古いまま残る）
const CACHE = 'michi-v16';
const SHELL = ['./', './index.html', './config.js', './app.css', './main.js', './util.js', './db.js', './model.js', './store.js', './drive.js', './ui.js', './photos.js', './muses.js', './scenarios.js', './log.js', './conflicts.js', './export.js', './zip.js', './ai.js', './partner.js', './my100.js',
  './nav.js', './home.js', './ideal.js', './forms.js', './settings.js', './soon.js', './welcome.js', './plan.js', './analysis.js', './relations.js', './money.js', './skills.js', './check.js',
  './manifest.webmanifest', './icon-192.png', './logo-mark.png', './icon-512.png', './privacy.html'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => { })); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return res; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});
