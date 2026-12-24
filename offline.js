import { mirrors, modelPaths } from './viewer.js';

const WORKERS = 8;
const wait = ms => new Promise(done => setTimeout(done, ms));

async function save(urls, signal) {
  for (const url of urls) {
    for (let tries = 0; tries < 20; tries++) {
      const { status } = await fetch(url, { signal, headers: { 'x-save': '1' } }).catch(() => ({}));
      if (signal.aborted) return false;
      if (status === 204) return true;
      if (status === 507) throw new Error('No queda espacio en el móvil');
      if (status !== 429) break;
      await wait(30000);
    }
  }
  return false;
}

/** Guarda lo que falte. `models` son pares [generación, clave]. */
export async function download(images, models, signal, onProgress) {
  const paths = new Set((await Promise.all(models.map(m => modelPaths(...m)))).flat());
  const wanted = [...images.map(url => [url]), ...[...paths].map(mirrors)].map(urls => urls.map(url => new URL(url).href));
  const stored = new Set((await (await caches.open('vitrina-media')).keys()).map(r => r.url));
  let queue = wanted.filter(urls => !urls.some(url => stored.has(url)));
  let done = wanted.length - queue.length;
  const report = () => onProgress(done, wanted.length);
  report();
  for (let round = 0; round < 3 && queue.length && !signal.aborted; round++) {
    const failed = [], pending = queue.values();
    await Promise.all(Array.from({ length: WORKERS }, async () => {
      for (const urls of pending) {
        if (signal.aborted) return;
        if (await save(urls, signal)) { done++; report(); } else failed.push(urls);
      }
    }));
    queue = failed;
  }
  return queue.length;
}
