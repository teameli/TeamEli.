/* Team Eli – Service Worker
   Subí un número a VERSION cada vez que cambies archivos del "shell". */
const VERSION = 'v1';
const SHELL = `teameli-shell-${VERSION}`;
const EXTRA = `teameli-extra-${VERSION}`;

const PRECACHE = [
  './',
  './index.html',
  './manifest.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/apple-touch-icon.png'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(SHELL).then(c => c.addAll(PRECACHE)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => ![SHELL, EXTRA].includes(k)).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Datos y sesión (Supabase): siempre a la red, nunca desde caché.
  if (url.hostname.endsWith('supabase.co')) return;

  // Páginas: red primero (así siempre ves la última versión), caché si no hay internet.
  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(res => {
          const copy = res.clone();
          caches.open(SHELL).then(c => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html').then(r => r || caches.match('./')))
    );
    return;
  }

  // Resto (íconos, fuentes de Google, librería de jsDelivr): caché y se actualiza en segundo plano.
  const sameOrigin = url.origin === location.origin;
  const cdn = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdn.jsdelivr.net'].includes(url.hostname);
  if (!sameOrigin && !cdn) return;

  e.respondWith(
    caches.open(sameOrigin ? SHELL : EXTRA).then(cache =>
      cache.match(req).then(hit => {
        const net = fetch(req)
          .then(res => { if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone()); return res; })
          .catch(() => hit);
        return hit || net;
      })
    )
  );
});
