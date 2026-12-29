/* Service worker de Tere (web) : l'app s'ouvre et marche en entier sans réseau.
 * - Au premier passage, tous les fichiers de l'app sont mis en réserve, même les écrans jamais ouverts.
 * - Pages : réseau d'abord (pour recevoir les mises à jour), réserve si hors ligne.
 * - Fichiers de l'app (noms avec empreinte) : réserve d'abord.
 * - Cartes détaillées (/carte/) : réserve à part, gardée d'une version à l'autre.
 * - Supabase, photos et météo (autres domaines) : jamais interceptés.
 * VERSION et FICHIERS sont remplis à la construction par scripts/precache.mjs. */
const VERSION = 'dev';
const FICHIERS = [];
const CACHE = 'tere-' + VERSION;
const SHELL = ['/', '/manifest.webmanifest', '/suivre.webmanifest', '/sqljs/sql-wasm.js', '/sqljs/sql-wasm.wasm', '/icons/icon-192.png'];

/* Pas de skipWaiting : une page ouverte garde les fichiers de sa version jusqu'à sa fermeture. */
self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.addAll([...SHELL, ...FICHIERS])));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('tere-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

function timeout(ms) {
  return new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms));
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  // Cartes détaillées : l'app gère elle-même leur réserve (src/lib/carteDetail.web.ts).
  if (url.pathname.startsWith('/carte/')) return;

  if (req.mode === 'navigate') {
    event.respondWith(
      Promise.race([fetch(req), timeout(4000)]).catch(() => caches.open(CACHE).then((c) => c.match('/')).then((hit) => hit || caches.match('/'))),
    );
    return;
  }

  event.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          // Un fichier disparu est remplacé par la page d'accueil : ne jamais la ranger sous son nom.
          if (res.ok && !(res.headers.get('content-type') || '').includes('text/html')) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
