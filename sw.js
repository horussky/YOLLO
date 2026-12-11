const CACHE_VERSION = 'yollo-pwa-v1';
const CORE_CACHE = `${CACHE_VERSION}-core`;
const PAGE_CACHE = `${CACHE_VERSION}-pages`;
const ASSET_CACHE = `${CACHE_VERSION}-assets`;

const CORE_ASSETS = [
  '/offline.html',
  '/favicon-192.png',
  '/favicon-180.png',
  '/favicon-512.png',
  '/images/yollo-app-icon.svg',
  '/images/yollo-logo.svg',
  '/css/global.css',
  '/css/splash.css',
  '/js/scripts-min.js'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CORE_CACHE)
      .then(cache => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(key => key.startsWith('yollo-pwa-') && key !== CORE_CACHE && key !== PAGE_CACHE && key !== ASSET_CACHE)
        .map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

function isNavigationRequest(request) {
  return request.mode === 'navigate';
}

function isSameOrigin(request) {
  return new URL(request.url).origin === self.location.origin;
}

function isAssetRequest(request) {
  const url = new URL(request.url);
  return isSameOrigin(request) && /\.(?:css|js|png|jpe?g|webp|gif|svg|woff2?|ttf|eot)(?:$|\?)/i.test(url.pathname + url.search);
}

self.addEventListener('fetch', event => {
  const request = event.request;

  if (request.method !== 'GET' || !isSameOrigin(request)) return;

  if (isNavigationRequest(request)) {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(PAGE_CACHE).then(cache => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          return caches.match('/offline.html');
        })
    );
    return;
  }

  if (isAssetRequest(request)) {
    event.respondWith(
      caches.match(request).then(cached => {
        const network = fetch(request).then(response => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(ASSET_CACHE).then(cache => cache.put(request, copy));
          }
          return response;
        }).catch(() => cached);
        return cached || network;
      })
    );
  }
});
