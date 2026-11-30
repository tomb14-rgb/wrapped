// Home-screen app worker. Pages and data: network first, the last copy when offline.
// Artwork shown by <img> (no-cors): cache first, since cover URLs never change. CORS image loads
// (the backdrop colour sampler) are left to the network so they never receive an opaque cached copy.
const PAGES = 'wrapped-pages-v1', ART = 'wrapped-art-v1', MAX_ART = 400;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== PAGES && k !== ART) await caches.delete(k);
  await self.clients.claim();
})()));

async function trim(cache) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - MAX_ART; i++) await cache.delete(keys[i]);
}

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  if (r.destination === 'image' && r.mode === 'no-cors') {
    e.respondWith(caches.open(ART).then(async c => {
      const hit = await c.match(r);
      if (hit) return hit;
      const res = await fetch(r);
      if (res.ok || res.type === 'opaque') { c.put(r, res.clone()); trim(c); }
      return res;
    }));
    return;
  }
  if (new URL(r.url).origin !== self.location.origin) return;
  e.respondWith(fetch(r).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(PAGES).then(c => c.put(r, copy)); }
    return res;
  }).catch(() => caches.match(r, {ignoreSearch: true}).then(hit => hit || caches.match('./'))));
});
