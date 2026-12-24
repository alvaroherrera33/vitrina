const VERSION = '8d766dcd91';
const SHELL = `vitrina-${VERSION}`;
const MEDIA = 'vitrina-media';
const MAX_MEDIA = 9000;
const FILES = [
  './', 'index.html', 'style.css', 'app.js', 'viewer.js', 'vendor/three.js', 'fonts/nunito.woff2', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png',
  'data/dex.json', 'data/text.json', ...Array.from({ length: 9 }, (_, i) => `data/m${i + 1}.json`),
];
const HOSTS = ['wsrv.nl', 'cdn.jsdelivr.net', 'raw.githubusercontent.com'];

addEventListener('install', e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
addEventListener('activate', e => e.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith('vitrina-') && key !== SHELL && key !== MEDIA) await caches.delete(key);
  await clients.claim();
})()));
addEventListener('message', e => { if (e.data === 'update') skipWaiting(); });

let writes = 0;
async function trim(cache) {
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_MEDIA)).map(k => cache.delete(k)));
}

async function media(request) {
  const cache = await caches.open(MEDIA), hit = await cache.match(request.url);
  if (hit) return hit;
  // Siempre con CORS: una respuesta opaca ocuparía varios MB de cuota cada una.
  const response = await fetch(request.url, { mode: 'cors', credentials: 'omit', signal: request.signal });
  if (response.ok) {
    cache.put(request.url, response.clone()).then(() => ++writes % 200 === 0 && trim(cache)).catch(() => {});
  }
  return response;
}

addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (HOSTS.includes(url.hostname)) e.respondWith(media(e.request));
  else if (url.origin === location.origin) {
    e.respondWith(caches.open(SHELL).then(c => c.match(e.request, { ignoreSearch: true })).then(hit => hit ?? fetch(e.request)));
  }
});
