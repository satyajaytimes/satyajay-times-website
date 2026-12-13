importScripts("https://cdn.onesignal.com/sdks/web/v16/OneSignalSDK.sw.js");

// The site is online-only: this worker saves just one page, shown when a page
// cannot load because there is no internet. No news is stored on the phone.
const OFFLINE_CACHE = 'sjt-offline-v1';
const OFFLINE_URL = '/offline.html';

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const response = await fetch(OFFLINE_URL, { cache: 'reload' });
    if (!response.ok) throw new Error(`Offline page returned ${response.status}`);
    // Store a fresh copy so a host redirect (/offline.html -> /offline) is never replayed.
    const page = new Response(await response.blob(), { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
    const cache = await caches.open(OFFLINE_CACHE);
    await cache.put(OFFLINE_URL, page);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith('sjt-offline-') && name !== OFFLINE_CACHE).map((name) => caches.delete(name)));
    if (self.registration.navigationPreload) await self.registration.navigationPreload.enable();
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  if (event.request.mode !== 'navigate') return;
  event.respondWith((async () => {
    try {
      return (await event.preloadResponse) || await fetch(event.request);
    } catch {
      return (await caches.match(OFFLINE_URL, { cacheName: OFFLINE_CACHE })) || Response.error();
    }
  })());
});
