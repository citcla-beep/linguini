// Fa funzionare l'app senza rete.
// Online usa subito la copia salvata e la aggiorna in background: le novità
// compaiono all'apertura successiva. Su localhost usa prima la rete, per lo sviluppo.
const CACHE = 'linguini-v3';
const AUDIO_CACHE = 'linguini-audio'; // la gestisce src/audio.js
const FILES = [
  './', 'index.html', 'styles.css', 'manifest.webmanifest',
  'src/app.js', 'src/art.js', 'src/audio.js', 'src/content.js', 'src/engine.js', 'src/langs.js',
  'src/session.js', 'src/store.js', 'src/ui.js',
  'icons/icon-192.png', 'icons/icon-512.png', 'audio/index.json',
];
const DEV = ['localhost', '127.0.0.1'].includes(self.location.hostname);

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const old = (await caches.keys()).filter((k) => k.startsWith('linguini-') && k !== CACHE && k !== AUDIO_CACHE);
    await Promise.all(old.map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (new URL(request.url).pathname.endsWith('.mp3')) return;
  const fresh = (async () => {
    const response = await fetch(request, { cache: 'no-cache' });
    if (response.ok) await (await caches.open(CACHE)).put(request, response.clone());
    return response;
  })();
  const saved = () => caches.match(request, { ignoreSearch: true });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(DEV
    ? fresh.catch(async () => (await saved()) ?? Response.error())
    : saved().then((hit) => hit ?? fresh));
});
