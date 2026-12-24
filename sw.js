const VERSION = '1643081a3d';
const SHELL = `vitrina-${VERSION}`;
const MEDIA = 'vitrina-media';
const FILES = [
  './', 'index.html', 'style.css', 'app.js', 'viewer.js', 'offline.js', 'vendor/three.js', 'fonts/nunito.woff2', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png',
  'data/dex.json', 'data/text.json', ...Array.from({ length: 9 }, (_, i) => `data/m${i + 1}.json`),
];
const HOSTS = ['wsrv.nl', 'cdn.jsdelivr.net', 'raw.githubusercontent.com'];

addEventListener('install', e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
addEventListener('activate', e => e.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith('vitrina-') && key !== SHELL && key !== MEDIA) await caches.delete(key);
  await clients.claim();
})()));
addEventListener('message', e => { if (e.data === 'update') skipWaiting(); });

// Los modelos y animaciones ocupan una séptima parte comprimidos.
async function store(cache, url, response) {
  const zip = new URL(url).hostname !== 'wsrv.nl';
  await cache.put(url, zip ? new Response(response.body.pipeThrough(new CompressionStream('gzip')), {
    headers: { 'content-type': response.headers.get('content-type') ?? '', 'x-gzip': '1' },
  }) : response);
}
const unpack = hit => hit.headers.has('x-gzip')
  ? new Response(hit.body.pipeThrough(new DecompressionStream('gzip')), { headers: { 'content-type': hit.headers.get('content-type') } }) : hit;

// Con la cabecera x-save solo se guarda: la descarga completa espera a que esté escrito y no recibe el contenido.
async function media(request) {
  const saving = request.headers.has('x-save'), cache = await caches.open(MEDIA), hit = await cache.match(request.url);
  if (hit) return saving ? new Response(null, { status: 204 }) : unpack(hit);
  // Siempre con CORS: una respuesta opaca ocuparía varios MB de cuota cada una.
  const response = await fetch(request.url, { mode: 'cors', credentials: 'omit', signal: request.signal });
  if (!response.ok) return response;
  if (saving) return store(cache, request.url, response).then(() => new Response(null, { status: 204 }), e => new Response(null, { status: e.name === 'QuotaExceededError' ? 507 : 502 }));
  store(cache, request.url, response.clone()).catch(() => {});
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
