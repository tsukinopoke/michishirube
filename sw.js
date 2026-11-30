// オフラインでも開けるようにする仕組み（ネット優先。つながらないときは保存しておいた画面を使う）
// 更新のたびに michi-vN を1つ上げる（上げないと、利用者の画面が古いまま残る）
const CACHE = 'michi-v1';
const SHELL = ['./', './index.html', './config.js', './css/app.css', './js/main.js', './js/util.js', './js/db.js', './js/model.js', './js/store.js', './js/drive.js', './js/ui.js', './js/photos.js',
  './js/views/nav.js', './js/views/home.js', './js/views/ideal.js', './js/views/forms.js', './js/views/settings.js', './js/views/soon.js', './js/views/welcome.js',
  './manifest.webmanifest', './icon-192.png', './icon-512.png', './privacy.html'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).catch(() => { })); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))); self.clients.claim(); });
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(res => { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return res; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});
