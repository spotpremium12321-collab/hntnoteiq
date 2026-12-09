const cacheName = 'noteiq-shell-v19';
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(async cache => {
    await cache.addAll(['/', '/noteiq.svg', '/study-desk.webp', '/sample.jpg', '/forms/focus.webp', '/forms/focus-page-2.webp', '/forms/trf1.png', '/forms/trf2.png', ...Array.from({ length: 11 }, (_, i) => '/forms/icon-' + i + '.png')]);
    const html = await (await cache.match('/')).text();
    const urls = [...html.matchAll(/(?:src|href)="(\/_next\/static\/[^"\s]+)"/g)].map(match => match[1].replaceAll('&amp;', '&'));
    await cache.addAll([...new Set(urls)]);
    await self.skipWaiting();
  }));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith('noteiq-shell-') && name !== cacheName).map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api') || url.searchParams.has('_rsc')) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    // The migrated export retains its original chunk names after edits.
    // Never treat those scripts as immutable when upgrading the app.
    if (event.request.mode === 'navigate' || url.pathname.startsWith('/_next/static/')) {
      const key = event.request.mode === 'navigate' ? '/' : event.request;
      try {
        const response = await fetch(event.request);
        if (response.ok) {
          await cache.put(key, response.clone());
          return response;
        }
        return await cache.match(key) || response;
      } catch {
        return await cache.match(key) || Response.error();
      }
    }
    const hit = await cache.match(event.request);
    if (hit) return hit;
    const response = await fetch(event.request);
    if (response.ok) await cache.put(event.request, response.clone());
    return response;
  })());
});
