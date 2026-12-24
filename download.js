// Descarga vitrina.pack del repositorio privado de datos, por trozos (los crea tools/split.py). Es un worker: solo ahí se puede escribir en el archivo sin rehacerlo.
const REPO = 'https://api.github.com/repos/alvaroherrera33/vitrina-datos/contents/';
const wait = ms => new Promise(done => setTimeout(done, ms));
const fail = message => { throw Object.assign(new Error(message), { final: true }); };

async function get(name, key, onChunk) {
  const response = await fetch(REPO + name, { cache: 'no-store', headers: { accept: 'application/vnd.github.raw+json', authorization: `Bearer ${key}` } });
  if (response.status === 401) fail('GitHub no reconoce esa clave: puede estar mal copiada o caducada');
  if (response.status === 403) fail('GitHub ha denegado el acceso: revisa el permiso de la clave o espera un rato y prueba otra vez');
  if (response.status === 404) fail('Esa clave no da acceso al repositorio vitrina-datos');
  if (!response.ok) throw new Error(`GitHub ha respondido ${response.status}`);
  const chunks = [];
  let length = 0;
  for (const reader = response.body.getReader(); ;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    onChunk?.(length += value.length);
  }
  return new Uint8Array(await new Blob(chunks).arrayBuffer());
}
async function persist(task) {
  for (let attempt = 1; ; attempt++) {
    try { return await task(); } catch (e) {
      if (e.final) throw e;
      if (attempt === 4) fail('Se ha cortado la conexión. Lo descargado se conserva: puedes seguir cuando quieras');
      await wait(2000 * attempt);
    }
  }
}
const digest = async bytes => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join('');

async function download(key) {
  const { size, part, hashes } = JSON.parse(new TextDecoder().decode(await persist(() => get('index.json', key))));
  const folder = await navigator.storage.getDirectory(), name = `${hashes[0].slice(0, 8)}${hashes.at(-1).slice(0, 8)}.part`;
  // Lo que quedara a medias de un paquete anterior ya no sirve.
  for await (const other of folder.keys()) if (other.endsWith('.part') && other !== name) await folder.removeEntry(other);
  const handle = await folder.getFileHandle(name, { create: true }), file = await handle.createSyncAccessHandle();
  try {
    const { quota = Infinity, usage = 0 } = await navigator.storage.estimate();
    if (quota - usage < size - file.getSize()) fail('No queda espacio en el móvil');
    for (let i = file.getSize() === size ? hashes.length : Math.floor(file.getSize() / part); i < hashes.length; i++) {
      const bytes = await persist(async () => {
        const data = await get(`${String(i).padStart(3, '0')}.bin`, key, length => postMessage({ done: i * part + length, total: size }));
        if (await digest(data) !== hashes[i]) throw new Error('Trozo dañado');
        return data;
      });
      file.write(bytes, { at: i * part });
      file.flush();
    }
  } finally { file.close(); }
  await handle.move('vitrina.pack');
}
onmessage = ({ data: key }) => download(key).then(() => postMessage({ ready: true }), e => postMessage({ error: e.name === 'QuotaExceededError' ? 'No queda espacio en el móvil' : e.message }));
