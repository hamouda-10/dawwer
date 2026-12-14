/* DAWWER service worker — offline shell for the static site, API always live */
const CACHE = 'dawwer-v1';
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

self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.startsWith('/api/')) return; // never cache API traffic

  event.respondWith(
    caches.match(event.request).then(cached => {
      const network = fetch(event.request).then(res => {
        if (res && res.status === 200) {
          const copy = res.clone();
          caches.open(CACHE).then(cache => cache.put(event.request, copy)).catch(() => {});
        }
        return res;
      }).catch(() => cached || caches.match('./index.html'));
      return cached || network;
    })
  );
});
