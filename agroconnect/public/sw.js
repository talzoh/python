// Agro'Connect — cache hors connexion.
// Seuls les fichiers publics sont mis en cache. Aucune page personnelle, aucun message,
// aucune réponse d'API : un téléphone est souvent partagé.
const V = 'v1';
const SHELL = `shell-${V}`, STATIC = `static-${V}`, MEDIA = `media-${V}`;
const MEDIA_MAX = 200;

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(['/hors-ligne'])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => !k.endsWith(V)).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

async function cacheFirst(request, name, max) {
  const cache = await caches.open(name);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  // une réponse opaque ou partielle (vidéo) n'est pas conservée
  if (res.status === 200) {
    await cache.put(request, res.clone());
    if (max) { const keys = await cache.keys(); if (keys.length > max) await cache.delete(keys[0]); }
  }
  return res;
}

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin === location.origin && url.pathname.startsWith('/_next/static/')) e.respondWith(cacheFirst(request, STATIC));
  else if (url.pathname.startsWith('/storage/v1/object/public/media/') && url.pathname.endsWith('.webp')) {
    e.respondWith(cacheFirst(new Request(url, { mode: 'cors', credentials: 'omit' }), MEDIA, MEDIA_MAX));
  } else if (request.mode === 'navigate') {
    e.respondWith(fetch(request).catch(async () => (await caches.match('/hors-ligne')) ?? Response.error()));
  }
});
