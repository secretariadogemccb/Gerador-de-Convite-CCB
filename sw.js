'use strict';
// Cache isolado por projeto e versão. A rede tem prioridade para evitar versões antigas.
const PREFIX = 'ccb-convites-';
const CACHE = PREFIX + '20261130-v1';
const CORE = [
  './', './index.html', './styles.css?v=20261130', './app.js?v=20261027',
  './install.js?v=20261130', './manifest.webmanifest',
  './assets/favicon.png?v=20261017', './assets/apple-touch-icon.png?v=20261017',
  './assets/pwa-192.png', './assets/pwa-512.png', './assets/logo-cabecalho.webp',
  './assets/icons/maos.png', './assets/icons/sistema.png', './assets/icons/ebi.png',
  './assets/icons/autismo.png'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(PREFIX) && key !== CACHE).map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const response = await fetch(req);
      if (response.ok && response.type === 'basic') {
        try { await cache.put(req, response.clone()); } catch { /* cache opcional */ }
      }
      return response;
    } catch {
      const cached = await cache.match(req);
      if (cached) return cached;
      if (req.mode === 'navigate') {
        const index = await cache.match('./index.html');
        if (index) return index;
      }
      return Response.error();
    }
  })());
});
