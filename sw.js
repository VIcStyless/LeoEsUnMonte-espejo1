// Service worker de "Leo es un Monte": guarda todo lo que se usa y lo sirve sin conexión.
const CACHE = 'leo-monte-5bf97242b9';
self.addEventListener('install', e => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const url = req.url.split('#')[0].split('?')[0];
    const hit = await cache.match(url);
    if (hit) return hit;
    try {
      const res = await fetch(req);
      if (res.ok && !req.headers.has('range')) cache.put(url, res.clone());
      return res;
    } catch (err) {
      return new Response('Sin conexión y este archivo no está descargado.', { status: 503 });
    }
  })());
});
// Descarga completa para jugar sin conexión (la pide la página)
self.addEventListener('message', e => {
  if (!e.data || e.data.type !== 'descargar') return;
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const list = await (await fetch('offline-files.json', { cache: 'no-store' })).json();
    let done = 0, bytes = 0;
    const total = list.files.length;
    const say = m => self.clients.matchAll().then(cs => cs.forEach(c => c.postMessage(m)));
    const queue = list.files.slice();
    async function worker() {
      while (queue.length) {
        const f = queue.shift();
        const url = new URL(f, self.registration.scope).href;
        if (!(await cache.match(url))) {
          for (let t = 0; t < 3; t++) {
            try { const r = await fetch(url, { cache: 'no-store' }); if (r.ok) { await cache.put(url, r); break; } } catch (_) {}
          }
        }
        done++; say({ type: 'progreso', done, total });
      }
    }
    await Promise.all([worker(), worker(), worker(), worker()]);
    say({ type: 'listo', total });
  })());
});
