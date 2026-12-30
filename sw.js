const VERSION = 'edfd821b60';
const SHELL = `vitrina-${VERSION}`;
const MEDIA = 'vitrina-media';
const FILES = [
  './', 'index.html', 'style.css', 'app.js', 'viewer.js', 'pack.js', 'download.js', 'vendor/three.js', 'fonts/nunito.woff2', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png',
  'data/dex.json', 'data/text.json', 'data/facts.json', ...Array.from({ length: 9 }, (_, i) => `data/m${i + 1}.json`),
  'catch.js', 'scene.js', 'kit.js', 'places.js', 'places-land.js', 'places-wild.js', 'places-water.js', 'places-built.js', 'data/catch.json',
  ...['ruta4', 'area2', 'luminalia', 'campo', 'bosque', 'pantano', 'montana', 'nieve', 'desierto', 'costa', 'lago', 'cueva', 'volcan', 'ciudad', 'ruinas', 'interior', 'dimension']
    .map(scene => `img/lugares/${scene}.webp`),
];
const HOSTS = ['wsrv.nl', 'cdn.jsdelivr.net', 'raw.githubusercontent.com'];

addEventListener('install', e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
addEventListener('activate', e => e.waitUntil((async () => {
  for (const key of await caches.keys()) if (key.startsWith('vitrina-') && key !== SHELL && key !== MEDIA) await caches.delete(key);
  await clients.claim();
})()));
addEventListener('message', e => { if (e.data === 'update') skipWaiting(); });

const load = (url, signal) => fetch(url, { mode: 'cors', credentials: 'omit', signal });

// Reduce aquí la imagen que pide una dirección de wsrv.nl, sin pasar por ese servicio.
async function shrink(url, signal) {
  const { url: source, w, q, default: original } = Object.fromEntries(new URL(url).searchParams);
  let response = await load(source.startsWith('http') ? source : `https://${source}`, signal);
  if (!response.ok) response = await load(original, signal);
  if (!response.ok) return response;
  const full = await createImageBitmap(await response.blob()), scale = Math.min(1, w / full.width);
  const canvas = new OffscreenCanvas(Math.round(full.width * scale), Math.round(full.height * scale)), context = canvas.getContext('2d');
  context.imageSmoothingQuality = 'high';
  context.drawImage(full, 0, 0, canvas.width, canvas.height);
  full.close();
  const blob = await canvas.convertToBlob({ type: 'image/webp', quality: q / 100 });
  return new Response(blob, { headers: { 'content-type': blob.type } });
}

// wsrv.nl ahorra datos, pero corta a quien pide mucho: tras un fallo se deja descansar.
let restUntil = 0;
async function picture(url, signal) {
  const remote = async () => {
    const response = await load(url, AbortSignal.any([signal, AbortSignal.timeout(8000)]));
    if (!response.ok) throw new Error(response.status);
    return response;
  };
  if (Date.now() > restUntil) {
    try { return await remote(); } catch { if (!signal.aborted) restUntil = Date.now() + 600000; }
  }
  return shrink(url, signal);
}

// Los modelos y animaciones ocupan una séptima parte comprimidos.
async function store(cache, url, response) {
  const zip = new URL(url).hostname !== 'wsrv.nl';
  await cache.put(url, zip ? new Response(response.body.pipeThrough(new CompressionStream('gzip')), {
    headers: { 'content-type': response.headers.get('content-type') ?? '', 'x-gzip': '1' },
  }) : response);
}
const unpack = hit => hit.headers.has('x-gzip')
  ? new Response(hit.body.pipeThrough(new DecompressionStream('gzip')), { headers: { 'content-type': hit.headers.get('content-type') } }) : hit;

// El paquete que instala pack.js: un índice y todos los archivos seguidos. Se lee por trozos, sin cargarlo entero.
let pack;
async function openPack() {
  const file = await (await (await navigator.storage.getDirectory()).getFileHandle('vitrina.pack')).getFile();
  const length = new DataView(await file.slice(8, 12).arrayBuffer()).getUint32(0, true);
  const { files } = await new Response(file.slice(12, 12 + length).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  return { file, files, start: 12 + length };
}
addEventListener('message', e => { if (e.data === 'pack') { pack = null; e.ports[0].postMessage('ok'); } });

// Clave de una dirección en el paquete. Tiene que coincidir con wanted() en tools/pack.py.
function packKey(url) {
  const { hostname, pathname, searchParams } = new URL(url);
  if (hostname === 'wsrv.nl') {
    const source = searchParams.get('url'), image = source.split('/pokemon/other/home/')[1];
    return image ? `${image}@${searchParams.get('w')}` : source;
  }
  const path = decodeURIComponent(pathname).split('/').slice(4).join('/');
  return /\.(ogg|glb)$/.test(path) ? path.split('/').pop() : path;
}
async function packed(url) {
  pack ??= openPack().catch(() => ({ files: {} }));
  const { file, files, start } = await pack, entry = files[packKey(url)];
  if (!entry) return;
  const [offset, length, kind] = entry;
  return new Response(file.slice(start + offset, start + offset + length), { headers: { 'x-kind': kind } });
}

async function media({ url, signal }) {
  const local = await packed(url);
  if (local) return local;
  const cache = await caches.open(MEDIA), hit = await cache.match(url);
  if (hit) return unpack(hit);
  // Siempre con CORS: una respuesta opaca ocuparía varios MB de cuota cada una.
  const response = await (new URL(url).hostname === 'wsrv.nl' ? picture(url, signal) : load(url, signal));
  if (response.ok) store(cache, url, response.clone()).catch(() => {});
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
