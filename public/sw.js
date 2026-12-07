// Service worker del panel admin (PWA).
// Registrado con scope /admin. No guarda en caché páginas del admin ni respuestas
// de la API: tienen datos privados y deben verse siempre frescos. Solo guarda la
// página "sin conexión" y los íconos, para mostrar algo útil cuando no hay red.

const CACHE = 'lr-admin-v1';
const OFFLINE_URL = '/offline.html';
const PRECACHE = [OFFLINE_URL, '/icons/icon-192.png', '/favicon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  // Solo navegaciones (cargar una página). Formularios POST, subidas a R2, etc. pasan directo.
  if (request.mode !== 'navigate' || request.method !== 'GET') return;

  event.respondWith(
    fetch(request).catch(async () => (await caches.match(OFFLINE_URL)) ?? Response.error()),
  );
});
