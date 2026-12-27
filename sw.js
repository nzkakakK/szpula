// Po każdej zmianie plików aplikacji podbij numer wersji (tu i VERSION w app.js).
const CACHE = 'szpula-v20';
// Duże, niezmienne biblioteki pobierane przy pierwszym użyciu. Zmień numer po ich podmianie.
const LIBS = 'szpula-biblioteki-1';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'store.js', 'media.js', 'sps.js', 'faces.js', 'names.js', 'file-worker.js', 'manifest.webmanifest', 'fonts/archivo-latin-wdth-normal.woff2', 'fonts/archivo-latin-ext-wdth-normal.woff2', 'ikona-180.png', 'ikona-192.png', 'ikona-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('szpula-') && n !== CACHE && n !== LIBS).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const lib = url.pathname.includes('/vendor/'), cache = await caches.open(lib ? LIBS : CACHE), hit = await cache.match(e.request, { ignoreSearch: true });
    if (hit) return hit;
    const res = await fetch(e.request);
    if (lib && res.ok) e.waitUntil(cache.put(e.request, res.clone()));
    return res;
  })());
});
