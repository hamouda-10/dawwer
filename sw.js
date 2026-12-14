/* DAWWER service worker — offline shell for the static site, API always live */
const CACHE = 'dawwer-v3';
const SHELL = [
  './',
  './index.html',
  './assets/css/app.css',
  './assets/js/i18n.js',
  './assets/js/strings.js',
  './assets/js/api.js',
  './assets/js/app.js',
  './assets/js/app2.js',
  './assets/js/app3.js',
  './assets/img/logo.svg',
  './assets/img/favicon.svg',
  './assets/img/hero.jpg'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()).catch(() => {}));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function networkFirst(event) {
  return fetch(event.request).then(res => {
    if (res && res.status === 200) {
      const copy = res.clone();
      caches.open(CACHE).then(cache => cache.put(event.request, copy)).catch(() => {});
    }
    return res;
  }).catch(() => caches.match(event.request).then(c => c || caches.match('./index.html')));
}

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.startsWith('/api/')) return; // never cache API traffic

  const isDoc = event.request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html');
  if (isDoc || url.pathname.endsWith('.js') || url.pathname.endsWith('.css')) {
    // network-first: a new deploy is picked up immediately; cache is the offline fallback
    event.respondWith(networkFirst(event));
    return;
  }
  event.respondWith(
    caches.match(event.request).then(cached => cached || networkFirst(event))
  );
});
