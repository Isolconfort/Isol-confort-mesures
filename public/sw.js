// Permet d'ouvrir l'appli sans réseau. Les données, elles, ne passent pas par ici.
const CACHE = 'isol-confort-v1';

const precache = async () => {
  const cache = await caches.open(CACHE);
  const manifest = await (await fetch('/asset-manifest.json', { cache: 'no-store' })).json();
  await cache.addAll(['/', '/manifest.json', '/icon-192.png', ...manifest.entrypoints.map((p) => `/${p}`)]);
};

self.addEventListener('install', (e) => e.waitUntil(precache().then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (e.request.mode === 'navigate') {
    // Réseau d'abord (4 s max sur mauvaise connexion), sinon la dernière version connue.
    e.respondWith((async () => {
      const cached = await caches.match('/');
      const network = fetch(e.request);
      e.waitUntil(network.then(precache).catch(() => {}));
      if (!cached) return network;
      const late = new Promise((r) => setTimeout(() => r(cached), 4000));
      return Promise.race([network.catch(() => cached), late]);
    })());
    return;
  }
  e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request)));
});
