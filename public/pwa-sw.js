/* CK My Apps PWA — static files only, scoped to this app. */
const PREFIX = "ckmyapps-pwa-barrier-web-";
const CACHE = PREFIX + "20c2ec81df-1";
const BASE = self.registration.scope;
const INDEX = new URL('index.html', BASE).href;
const REQUIRED = [
  "index.html",
  "manifest.webmanifest",
  "style.css",
  "barrier.js",
  "rules.js",
  "ckmyapps.png",
  "favicon.ico",
  "icon-32.png",
  "apple-touch-icon-152.png",
  "apple-touch-icon-167.png",
  "apple-touch-icon.png",
  "icon-192.png",
  "icon-512.png",
  "icon-maskable-512.png"
].map(path => new URL(path, BASE).href);
const STATIC = new Set([...REQUIRED, ...[].map(path => new URL(path, BASE).href)]);
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(REQUIRED.map(url => new Request(url, {cache:'reload'})));
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.headers.has('range') || request.headers.has('authorization')) return;
  const url = new URL(request.url);
  const base = new URL(BASE);
  if (url.origin !== base.origin || !url.pathname.startsWith(base.pathname)) return;
  const navigation = request.mode === 'navigate' &&
    (url.pathname === base.pathname || url.pathname === new URL(INDEX).pathname);
  if (!navigation && !STATIC.has(url.href)) return;
  // The generated game shell may use ?room or other client-side state. Never store parameterized navigations.
  const key = navigation ? INDEX : url.href;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(request, {cache:'no-cache'});
      const control = response.headers.get('cache-control') || '';
      if (response.ok && response.type === 'basic' && !response.redirected &&
          !/(?:no-store|private)/i.test(control) && (!navigation || !url.search)) {
        try { await cache.put(key, response.clone()); } catch (_) { /* cache quota must never block online use */ }
      }
      return response;
    } catch (error) {
      const saved = await cache.match(key);
      if (saved) return saved;
      throw error;
    }
  })());
});
