const CACHE_NAME = 'q3-fast-v95';
const CORE_ASSETS = [
  '/',
  '/index.html',
  '/app.bundle.js?v=95',
  '/app.bundle.css?v=95',
  '/q3-logo-transparent.png?v=3',
  '/q3.webmanifest?v=9',
  '/q3-icon-192.png?v=9',
  '/q3-icon-512.png?v=9',
  '/q3-icon.jpeg',
  '/logo-associazione-qu3.png?v=15',
];

const CORE_PATHS = new Set([
  '/',
  '/index.html',
  '/app.bundle.js',
  '/app.bundle.css',
  '/q3-logo-transparent.png',
  '/q3.webmanifest',
  '/q3-icon-192.png',
  '/q3-icon-512.png',
  '/q3-icon.jpeg',
  '/logo-associazione-qu3.png',
]);

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  if (event.data && (event.data.type === 'SKIP_WAITING' || event.data === 'skipWaiting')) {
    self.skipWaiting();
  }
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  // Non intercettare mai domini esterni (es. Google Drive lh3.googleusercontent.com), API, upload o pagine Monitor TV
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/uploads/')) return;
  const cleanPath = url.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  if (['/monitor', '/sala', '/coda', '/eliminacode'].includes(cleanPath)) return;

  // Gestisci in cache esclusivamente gli asset core leggeri dell'app
  if (!CORE_PATHS.has(cleanPath)) return;

  event.respondWith(
    fetch(event.request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const clone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
        }
        return networkResponse;
      })
      .catch(() => caches.match(event.request))
  );
});
