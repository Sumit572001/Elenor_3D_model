// Nyati Elenor tour · service worker: the tour's media (assets/v11) and the hashed code (app/) are cache-first (they never change
// under the same name); the page is network-first with an offline fallback; the API is never answered from a cache.
const V = 'elenor-react-v11', CORE = ['/', '/poster_land.webp', '/poster_port.webp', '/assets/v11/tex512.bin', '/assets/v11/core/logo.png',
  '/assets/v11/sky/dusk_2k.webp', '/assets/v11/sky/night_2k.webp', '/assets/v11/sky/day_2k.webp'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).catch(err => console.warn('offline cache: core files not stored', err))); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/') || u.pathname.startsWith('/admin')) return;
  if (u.pathname.startsWith('/assets/') || u.pathname.startsWith('/app/'))
    e.respondWith(caches.open(V).then(async c => (await c.match(r)) || fetch(r).then(res => { if (res.ok) c.put(r, res.clone()); return res; })));
  else e.respondWith(fetch(r).then(res => { if (res.ok) caches.open(V).then(c => c.put(r, res.clone())); return res; })
    .catch(() => caches.match(r).then(m => m || caches.match('/'))));
});
