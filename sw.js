/* Întâi de pe net, ca să ai mereu ultima variantă; fără net, din ce s-a păstrat (merge jocul cu boți). */
const CUTIE = 'capac-2';
self.addEventListener('install', e => { e.waitUntil(caches.open(CUTIE).then(c => c.addAll(['./', 'fonts/gabarito.woff2', 'fonts/gabarito-ro.woff2', 'icons/icon.svg'])).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== CUTIE).map(x => caches.delete(x)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(r, r.mode === 'navigate' ? { cache: 'no-cache' } : undefined).then(x => { if (x.ok) { const y = x.clone(); caches.open(CUTIE).then(c => c.put(r, y)); } return x; }).catch(async () => (await caches.match(r)) || (await caches.match(r, { ignoreSearch: true })) || (r.mode === 'navigate' ? caches.match('./') : Response.error())));
});
