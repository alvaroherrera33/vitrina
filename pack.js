// Lee e instala vitrina.pack, el archivo con todo el contenido que crea tools/pack.py.
export const MESH = 1, CLIP = 2;
const MAGIC = 'VITRINA1', FILE = 'vitrina.pack';
const WORDS = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Uint32Array };
const SIZES = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

async function open(response) {
  const bytes = new Uint8Array(await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const length = new DataView(bytes.buffer).getUint32(0, true);
  return [JSON.parse(new TextDecoder().decode(bytes.subarray(4, 4 + length))), bytes.subarray(4 + length)];
}

/** Devuelve el .glb con las posiciones, normales, texturas y pesos en coma flotante. */
export async function readMesh(response) {
  const [{ gltf, ranges, size }, body] = await open(response);
  const text = new TextEncoder().encode(JSON.stringify(gltf)), room = Math.ceil(text.length / 4) * 4;
  const glb = new Uint8Array(28 + room + size), head = new DataView(glb.buffer);
  [0x46546c67, 2, glb.length, room, 0x4e4f534a].forEach((v, i) => head.setUint32(i * 4, v, true));
  glb.fill(32, 20, 20 + room);
  glb.set(text, 20);
  [size, 0x004e4942].forEach((v, i) => head.setUint32(20 + room + i * 4, v, true));
  let at = 0;
  gltf.accessors.forEach(({ bufferView, byteOffset = 0, componentType, count, type }, i) => {
    const range = ranges[i], n = SIZES[type], Word = range ? Uint16Array : WORDS[componentType], width = Word.BYTES_PER_ELEMENT;
    const start = 28 + room + (gltf.bufferViews[bufferView].byteOffset ?? 0) + byteOffset;
    const out = range ? new Float32Array(count * n) : new Word(count * n), value = new Word(1);
    for (let c = 0; c < n; c++, at += count * width) {
      value[0] = 0;
      for (let k = 0; k < count; k++) {
        let delta = 0;
        for (let b = 0; b < width; b++) delta |= body[at + b * count + k] << 8 * b;
        value[0] += delta;
        out[k * n + c] = range ? range[0][c] + value[0] * range[1][c] : value[0];
      }
    }
    glb.set(new Uint8Array(out.buffer), start);
  });
  return glb.buffer;
}

/** Devuelve lo mismo que readClip en viewer.js: duración y curvas con sus fotogramas clave. */
export async function readClip(response) {
  const [{ duration, tracks }, body] = await open(response);
  const total = body.length / 4, bytes = new Uint8Array(body.length);
  for (let i = 0; i < total; i++) for (let b = 0; b < 4; b++) bytes[i * 4 + b] = body[b * total + i];
  const floats = new Float32Array(bytes.buffer);
  const curves = tracks.map(([kind, bone, count]) => ({ kind, bone, keys: Array.from({ length: count }, () => ({})) }));
  let at = 0;
  for (const field of 'tvio') {
    for (const { kind, keys } of curves) {
      const size = field === 't' ? 1 : kind === 'Rotation' ? 4 : 3;
      keys.forEach((key, k) => {
        const values = Array.from({ length: size }, (_, c) => floats[at + c * keys.length + k]);
        key[field] = field === 't' ? values[0] : values.every(isFinite) ? values : null;
      });
      at += size * keys.length;
    }
  }
  return { duration, curves };
}

/** Copia el paquete dentro de la app. No sustituye al anterior hasta tenerlo entero. */
export async function install(file, onProgress) {
  const head = await file.slice(0, 12).arrayBuffer();
  if (new TextDecoder().decode(head.slice(0, 8)) !== MAGIC) throw new Error('Ese archivo no es un paquete de Vitrina');
  const length = new DataView(head).getUint32(8, true);
  const { size } = await new Response(file.slice(12, 12 + length).stream().pipeThrough(new DecompressionStream('gzip'))).json();
  if (file.size !== 12 + length + size) throw new Error('El paquete está incompleto: vuelve a copiarlo');
  const { quota = Infinity, usage = 0 } = await navigator.storage.estimate();
  if (quota - usage < file.size) throw new Error('No queda espacio en el móvil');
  const folder = await navigator.storage.getDirectory(), writable = await (await folder.getFileHandle(FILE, { create: true })).createWritable();
  let done = 0;
  const count = new TransformStream({ transform(chunk, out) { onProgress(done += chunk.length, file.size); out.enqueue(chunk); } });
  await file.stream().pipeThrough(count).pipeTo(writable);
  // Con el paquete entero, una descarga a medias solo ocupa espacio.
  for await (const name of folder.keys()) if (name.endsWith('.part')) await folder.removeEntry(name);
}

/** Tamaño del paquete instalado, o 0. */
export const installed = () => navigator.storage.getDirectory().then(d => d.getFileHandle(FILE)).then(h => h.getFile()).then(f => f.size).catch(() => 0);
/** Bytes ya guardados de una descarga sin terminar, o 0. */
export async function partial() {
  for await (const [name, handle] of (await navigator.storage.getDirectory()).entries()) if (name.endsWith('.part')) return (await handle.getFile()).size;
  return 0;
}
