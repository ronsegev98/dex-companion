// Service worker: a small background script the browser keeps installed for this site.
// It lets the app open with no signal, and keeps Pokémon images saved on the phone.
// (PokéAPI data is cached separately by src/api.ts.)

const SHELL = 'dex-shell-v1';
const SPRITES = 'dex-sprites-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(['./', './index.html'])));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('dex-') && k !== SHELL && k !== SPRITES).map((k) => caches.delete(k))),
    ),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Pokémon images: saved forever once seen.
  if (url.hostname === 'raw.githubusercontent.com' && url.pathname.startsWith('/PokeAPI/sprites/')) {
    event.respondWith(cacheFirst(SPRITES, new Request(req.url, { mode: 'cors' })));
    return;
  }

  if (url.origin !== self.location.origin) return; // PokéAPI etc. handled by the app itself

  // Guide data keeps its file name between updates, so check the network first (saved copy when offline).
  if (url.pathname.includes('/recs/') || url.pathname.includes('/areas/')) {
    event.respondWith(
      fetch(req)
        .then((res) => { const copy = res.clone(); caches.open(SHELL).then((c) => c.put(req, copy)); return res; })
        .catch(() => caches.match(req)),
    );
    return;
  }

  // The page itself: try the network first so updates show up, fall back to the saved copy offline.
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(SHELL).then((c) => c.put('./index.html', copy));
          return res;
        })
        .catch(() => caches.match('./index.html')),
    );
    return;
  }

  // JS/CSS/icons have unique names per build, so a saved copy is always correct.
  event.respondWith(cacheFirst(SHELL, req));
});

async function cacheFirst(cacheName, req) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) cache.put(req, res.clone());
  return res;
}
