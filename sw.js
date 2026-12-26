// The app, vocabulary, illustrations and recordings are all in index.html.
const BASE = new URL('./', self.location.href);
const INDEX = new URL('index.html', BASE).href;
const PREFIX = 'fukuoka-eiken-words-' + encodeURIComponent(BASE.pathname) + '-';
const CACHE = PREFIX + 'vocabulary-groups-a10e17c0f68e';
const OFFLINE_PROTOCOL = 'vocabulary-groups-v1';
const EXTRAS = ['manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/maskable-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const response = await fetch(new Request(INDEX, {cache: 'reload'}));
    if (!response.ok) throw new Error('Could not save the app for offline use');
    await cache.put(INDEX, response);
    // Icons and the manifest are useful, but the app can start without them.
    await Promise.allSettled(EXTRAS.map(async file => {
      const request = new Request(new URL(file, BASE), {cache: 'reload'});
      const result = await fetch(request);
      if (result.ok) await cache.put(new URL(file, BASE).href, result);
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  if (event.data !== 'CHECK_OFFLINE_READY' || !event.ports[0]) return;
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const saved = !!(await cache.match(INDEX));
    event.ports[0].postMessage({protocol: OFFLINE_PROTOCOL, saved});
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== BASE.origin || !url.href.startsWith(BASE.href)) return;
  if (request.mode === 'navigate' && (url.pathname === BASE.pathname || url.pathname === new URL(INDEX).pathname)) {
    // Launch directly from the saved page, including on a cold start.
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      return (await cache.match(INDEX)) || fetch(request);
    })());
    return;
  }
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    return (await cache.match(request)) || fetch(request);
  })());
});
