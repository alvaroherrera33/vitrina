import {
  AnimationClip, AnimationMixer, AddEquation, Box3, ClampToEdgeWrapping, CustomBlending, DoubleSide, Euler, FrontSide, BackSide,
  Group, LinearFilter, LinearMipmapLinearFilter, LoopOnce, MathUtils, MirroredRepeatWrapping, NoColorSpace, OneFactor, OneMinusSrcAlphaFactor,
  PerspectiveCamera, Quaternion, QuaternionKeyframeTrack, RepeatWrapping, Scene, ShaderMaterial, SrcAlphaFactor, TextureLoader,
  Vector3, VectorKeyframeTrack, WebGLRenderer, EqualStencilFunc, AlwaysStencilFunc, ReplaceStencilOp, KeepStencilOp,
  CapsuleGeometry, Mesh, SphereGeometry, GLTFLoader, OrbitControls,
} from './vendor/three.js';
import { CLIP, MESH, readClip, readMesh } from './pack.js';

const GLB = 'Lilothestitch16/Pokemon-HOME-GLB-Models@27703273836f38f0e185976d955b1fbfb15448af/';
const UNITY = 'Lilothestitch16/Pokemon-HOME-Unity-Models@7b18d1a3e22df48329220ea99c4d2a6617d72345/';
const CLIPS = { w: 'ba10_waitA01', r: 'ba02_roar01', b: 'ba20_buturi01', t: 'ba21_tokusyu01', l: 'loop01' };
const WRAP = [RepeatWrapping, ClampToEdgeWrapping, MirroredRepeatWrapping];
const LIGHT = new Vector3(-.55, .45, 1).normalize();

const encodePath = p => p.split('/').map(encodeURIComponent).join('/');
const mirrors = path => [
  'https://cdn.jsdelivr.net/gh/' + encodePath(path).replace('%40', '@'),
  'https://raw.githubusercontent.com/' + encodePath(path).replace('%40', '/'),
];

async function fetchFile(path, signal) {
  let error;
  for (const url of mirrors(path)) {
    try {
      const res = await fetch(url, { signal });
      if (res.ok) return res;
      error = new Error(`${res.status} ${url}`);
    } catch (e) {
      if (signal?.aborted) throw e;
      error = e;
    }
  }
  throw error;
}

/* ---------- Materiales ---------- */

const VERTEX = `
#include <common>
#include <skinning_pars_vertex>
attribute vec2 uv1;
#ifdef PUFF
attribute vec3 color;
#endif
varying vec2 vUv0; varying vec2 vUv1; varying vec3 vN; varying vec3 vV;
void main() {
  vUv0 = vec2(uv.x, 1.0 - uv.y);
  vUv1 = vec2(uv1.x, 1.0 - uv1.y);
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 mv = modelViewMatrix * vec4(transformed, 1.0);
  #ifdef PUFF
  // Voluta: sus cuatro vértices están juntos y el color (en sRGB) da la esquina y el tamaño.
  vec3 puff = pow(color, vec3(1.0 / 2.2));
  mv.xy += (puff.xy - 0.5) * puff.z * PUFF * length(modelViewMatrix[0].xyz);
  #endif
  vN = normalize(normalMatrix * objectNormal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;

const FRAGMENT = `
varying vec2 vUv0; varying vec2 vUv1; varying vec3 vN; varying vec3 vV;
uniform sampler2D tC, tL, tM, tS, tE;
uniform vec4 stC, stL;
uniform vec3 k, sd, kc, lk, ls, sc, spc, la, ek, light;
uniform float al, kv, ol, sp, ss, sv, ev, av, ec;
vec2 st(vec2 uv, vec4 t) { return uv * t.xy + t.zw; }
void main() {
  vec3 n = normalize(vN) * (gl_FrontFacing ? 1.0 : -1.0);
  vec3 v = normalize(vV);
  vec4 col = vec4(1.0);
  #ifdef HAS_C
  col = texture2D(tC, st(UVC, stC));
  #endif
  col.rgb *= k;
  float opacity = col.a;
  vec3 shadow = sd;
  #ifdef HAS_L
  vec4 lay = texture2D(tL, st(UVL, stL));
  lay.rgb = lay.rgb * lk + la * av;
  #ifdef MULTIPLY
  col.rgb = mix(col.rgb, col.rgb * lay.rgb, lay.a);
  #elif defined(LAYER_ON_TOP)
  float w = clamp(lay.a * ol, 0.0, 1.0);
  col.rgb = mix(col.rgb, lay.rgb, w);
  opacity = max(opacity, w);
  shadow = mix(sd, ls, w);
  #elif defined(LAYER_INSIDE)
  #ifdef ADDITIVE
  float under = 0.0;
  #else
  float under = lay.a * (1.0 - col.a) * (1.0 - min(ol, 1.0));
  #endif
  opacity = col.a + under;
  float w = clamp(max(lay.a * ol, under / max(opacity, 0.001)), 0.0, 1.0);
  col.rgb = mix(col.rgb, lay.rgb, w);
  shadow = mix(sd, ls, w);
  #else
  float under = lay.a * (1.0 - col.a);
  opacity = col.a + under;
  float w = under / max(opacity, 0.001);
  col.rgb = mix(col.rgb, lay.rgb, w);
  shadow = mix(sd, ls, w);
  #endif
  #endif
  vec4 mask = vec4(0.0, 1.0, 1.0, 1.0);
  #ifdef HAS_M
  mask = texture2D(tM, UVM);
  #endif
  float lit = clamp(dot(n, light) / 0.75, 0.0, 1.0);
  vec3 color = col.rgb * mix(shadow, vec3(1.0), lit);
  #ifdef SPEC_MASK
  float gloss = mask.g;
  #else
  float gloss = 1.0;
  #endif
  color += TINT * sc * ss * gloss * 0.7 * pow(max(dot(n, normalize(light + v)), 0.0), sp * 2.0);
  #ifdef HAS_S
  vec3 r = normalize(cross(v, vec3(0.0, 1.0, 0.0)));
  vec2 ball = vec2(dot(n, -r), dot(n, cross(v, -r))) * 0.49 + 0.5;
  #ifdef SPHERE_MASK
  float shine = mask.b;
  #else
  float shine = 1.0;
  #endif
  vec3 mirrored = texture2D(tS, ball).rgb * spc;
  #ifdef SPHERE_REPLACES
  color = mix(color, mirrored, min(sv * shine, 1.0));
  #else
  // Se suma en luz lineal, como el juego: sumado en sRGB quemaría lo claro.
  color = pow(pow(color, vec3(2.2)) + pow(mirrored * sv * shine, vec3(2.2)), vec3(1.0 / 2.2));
  #endif
  #endif
  #ifdef EMISSION
  color = mix(color, col.rgb, clamp(mask.r * ev, 0.0, 1.0));
  #endif
  #ifdef HAS_E
  color += texture2D(tE, st(UVC, stC)).rgb * ek * ec;
  #endif
  color *= mix(vec3(1.0), kc, kv);
  #ifdef ADDITIVE
  // Lo negro no suma luz ni debe tapar la página: el brillo pasa al alfa.
  float glow = clamp(max(color.r, max(color.g, color.b)), 0.001, 1.0);
  color /= glow;
  opacity *= glow;
  #endif
  #ifdef BLEND
  gl_FragColor = vec4(color, opacity * al);
  #else
  gl_FragColor = vec4(color, 1.0);
  #endif
}`;

const FIRE = `
varying vec2 vUv0; varying vec2 vUv1; varying vec3 vN; varying vec3 vV;
uniform sampler2D f0, f1, fl;
uniform vec4 stF0, stF1; uniform vec3 fb, fc;
void main() {
  float a = texture2D(f0, vUv0 * stF0.xy + stF0.zw).r;
  float b = texture2D(f1, vUv0 * stF1.xy + stF1.zw).r;
  gl_FragColor = vec4(mix(fb, fc, min(texture2D(fl, vUv0).r + (a + b) * 0.7, 1.0)), 1.0);
}`;

const FIRE_MASK = `
varying vec2 vUv0; varying vec2 vUv1; varying vec3 vN; varying vec3 vV;
uniform sampler2D k0, k1; uniform vec4 stK0, stK1; uniform float dv;
void main() {
  #ifdef PUFF
  float a = textureLod(k0, UV0 * stK0.xy + stK0.zw, 0.0).r;
  #else
  float a = texture2D(k0, UV0 * stK0.xy + stK0.zw).r;
  #endif
  #ifdef HAS_K1
  float b = texture2D(k1, UV1 * stK1.xy + stK1.zw).r;
  a = JOIN;
  #endif
  if (a < dv) discard;
  gl_FragColor = vec4(1.0);
}`;

const OFFSETS = { ColorUV: 'stC', Layer1UV: 'stL', Blend0UV: 'stF0', Blend1UV: 'stF1', Mask0UV: 'stK0', Mask1UV: 'stK1' };
// El juego encoge las llamas de Cyndaquil, Quilava y Typhlosion; el render oficial las enseña.
const ALWAYS_SHOWN = new Set(['CusAnimVis_pm0156_00_00_BodyBSkin']);
const FLAME_BONES = { '0155_00_00': /Feeler/, '0156_00_00': /Hair|Tail/, '0157_00_00': /Feeler/ };
const SCALARS = {
  Layer1OverLerpValue: 'ol', EmissionMaskVal: 'ev', ConstantColorValue: 'kv', ConstantAlpha: 'al', L1AddColor0Val: 'av', SphereMapColorVal: 'sv', EmissionColorValue: 'ec',
};

const color = (hex, fallback) => {
  if (Array.isArray(hex)) return new Vector3(...hex);
  const n = parseInt(hex ?? fallback, 16);
  return new Vector3(n >> 16 & 255, n >> 8 & 255, n & 255).divideScalar(255);
};
const scaleOffset = ([, , sx = 1, sy = 1, ox = 0, oy = 0], u = 0, v = 0) => ({ value: { x: sx, y: sy, z: ox + u, w: oy + v, isVector4: true } });

function buildMaterial(m, texture) {
  const common = { vertexShader: VERTEX };
  const flags = m.x ?? '';
  if (m.fb) {
    return new ShaderMaterial({
      ...common, fragmentShader: FIRE,
      uniforms: {
        f0: texture(m.f0), f1: texture(m.f1), fl: texture(m.fl),
        stF0: scaleOffset([, , m.f0u, m.f0v]), stF1: scaleOffset([, , m.f1u, m.f1v]), fb: { value: color(m.fb, 'ffffff') }, fc: { value: color(m.fc, 'ffffff') },
      },
      stencilWrite: true, stencilRef: 1, stencilFunc: EqualStencilFunc, stencilZPass: KeepStencilOp,
    });
  }
  if (m.k0) {
    return new ShaderMaterial({
      ...common, fragmentShader: FIRE_MASK,
      defines: {
        ...(flags.includes('V') && { PUFF: '1.5' }),
        UV0: flags.includes('1') ? 'vUv1' : 'vUv0', UV1: flags.includes('2') ? 'vUv1' : 'vUv0',
        ...(m.k1 && { HAS_K1: '', JOIN: flags.includes('*') ? 'a * b' : 'a + b - 0.5' }),
      },
      uniforms: { k0: texture(m.k0), k1: texture(m.k1), stK0: scaleOffset([, , 1, m.k0v]), stK1: scaleOffset([, , 1, m.k1v]), dv: { value: m.dv ?? .5 } },
      side: DoubleSide, colorWrite: false, depthWrite: false,
      stencilWrite: true, stencilRef: 1, stencilFunc: AlwaysStencilFunc, stencilZPass: ReplaceStencilOp,
    });
  }
  const layered = m.l && flags.includes('L');
  const blended = m.bm > 0;
  const defines = {
    UVC: m.ci ? 'vUv1' : 'vUv0', UVL: m.li ? 'vUv1' : 'vUv0', UVM: flags.includes('U') ? 'vUv1' : 'st(UVC, stC)',
    TINT: flags.includes('W') ? 'vec3(1.0)' : 'col.rgb',
  };
  const define = (name, on) => { if (on) defines[name] = ''; };
  define('HAS_C', m.c); define('HAS_L', layered); define('HAS_M', m.m); define('HAS_S', m.s);
  define('MULTIPLY', m.mu); define('LAYER_ON_TOP', flags.includes('P')); define('SPHERE_REPLACES', flags.includes('M')); define('LAYER_INSIDE', m.bm > 0); define('ADDITIVE', m.bm === 2); define('BLEND', blended);
  define('SPEC_MASK', m.m && flags.includes('S')); define('SPHERE_MASK', m.m && flags.includes('B')); define('EMISSION', m.m && flags.includes('E')); define('HAS_E', m.e && flags.includes('C'));
  return new ShaderMaterial({
    ...common, fragmentShader: FRAGMENT, defines,
    uniforms: {
      tC: texture(m.c), tL: texture(m.l), tM: texture(m.m), tS: texture(m.s), tE: texture(m.e), light: { value: LIGHT },
      stC: scaleOffset(m.c ?? [], m.bu, m.bv), stL: scaleOffset(m.l ?? [], m.lu, m.lv),
      k: { value: color(m.k, 'ffffff') }, sd: { value: color(m.sd, 'cccccc') }, kc: { value: color(m.kc, 'ffffff') },
      lk: { value: color(m.lk, 'ffffff') }, ls: { value: color(m.ls, 'ffffff') },
      sc: { value: color(m.sc, 'ffffff') }, spc: { value: color(m.spc, 'ffffff') }, la: { value: color(m.la, 'ffffff') }, ek: { value: color(m.ek, '000000') },
      al: { value: m.al ?? 1 }, kv: { value: m.kv ?? 1 }, ol: { value: m.ol ?? 1 }, sp: { value: m.sp ?? 6 },
      ss: { value: m.ss ?? .25 }, sv: { value: m.sv ?? 1 }, ev: { value: m.ev ?? 1 }, av: { value: m.av ?? 0 }, ec: { value: m.ec ?? 0 },
    },
    side: [DoubleSide, BackSide, FrontSide][m.cu ?? 2],
    transparent: blended, depthWrite: !blended && m.zw !== 0,
    ...(blended && {
      blending: CustomBlending, blendEquation: AddEquation, blendSrc: SrcAlphaFactor,
      blendDst: m.bm === 2 ? OneFactor : OneMinusSrcAlphaFactor,
      // El lienzo es transparente: el alfa se acumula aparte o lo translúcido se aclara contra el fondo.
      blendSrcAlpha: OneFactor, blendDstAlpha: OneMinusSrcAlphaFactor,
    }),
  });
}

/* ---------- Animación de Unity ---------- */

const FPS = 60, BLEND = 6;
const numbers = line => line.match(/-?(?:Infinity|\d[\d.eE+-]*)/g).map(Number);

function eulerToQuaternions(degrees) {
  const out = new Float32Array(degrees.length / 3 * 4), e = new Euler(), q = new Quaternion();
  for (let i = 0; i < degrees.length / 3; i++) {
    const [x, y, z] = degrees.subarray(i * 3, i * 3 + 3).map(MathUtils.degToRad);
    q.setFromEuler(e.set(x, y, z, 'ZYX'));
    out.set([q.x, -q.y, -q.z, q.w], i * 4);
  }
  return out;
}

const CURVES = {
  Rotation: [4, [1, -1, -1, 1], QuaternionKeyframeTrack, 'quaternion'],
  Euler: [3, [1, 1, 1], QuaternionKeyframeTrack, 'quaternion'],
  Position: [3, [-1, 1, 1], VectorKeyframeTrack, 'position'],
  Scale: [3, [1, 1, 1], VectorKeyframeTrack, 'scale'],
};

function parseClip(text) {
  const curves = [];
  for (const kind in CURVES) {
    const start = text.indexOf(`\n  m_${kind}Curves:\n`);
    if (start < 0) continue;
    const next = text.slice(start + 5).search(/\n  m_\w+:/);
    for (const block of text.slice(start, start + 5 + next).split('\n  - curve:').slice(1)) {
      const bone = /\n    path: (.*)/.exec(block)?.[1].split('/').pop();
      const keys = block.split('- serializedVersion: 3').slice(1).map(k => {
        const field = f => numbers(new RegExp(`${f}: \\{(.*)\\}`).exec(k)[1].replace(/[xyzw]:/g, ''));
        return { t: +/time: (\S+)/.exec(k)[1], v: field('value'), i: field('inSlope'), o: field('outSlope') };
      });
      curves.push({ kind, bone, keys });
    }
  }
  return { duration: +/m_StopTime: (\S+)/.exec(text)[1], curves };
}

// InterpolateDiscrete de three.js: mantiene cada valor hasta el siguiente.
const STEP = 2300;

// «body» mueve los huesos y se puede fundir con otra animación; «face» elige dibujo de ojos y boca y piezas visibles, que solo saltan.
/** Reparte en BLEND fotogramas un cambio de postura que el original hace de golpe: tras el corte o, si es negativo, antes. */
function soften(values, size, cut) {
  const back = cut < 0, edge = back ? -cut : cut - 1, from = values.slice(edge * size, (edge + 1) * size);
  for (let k = 0; k < BLEND; k++) {
    const at = (back ? edge - 1 - k : cut + k) * size, u = (k + 1) / (BLEND + 1), s = u * u * (3 - 2 * u);
    if (at < 0 || at + size > values.length) return;
    if (size === 4) Quaternion.slerpFlat(values, at, from, 0, values, at, s);
    else for (let c = 0; c < size; c++) values[at + c] = from[c] + (values[at + c] - from[c]) * s;
  }
}

function buildClip({ duration, curves }, bones, name, cuts = []) {
  const body = [], face = [];
  for (const { kind, bone, keys } of curves) {
    const node = bones.get(bone), [size, sign, Track, property] = CURVES[kind];
    if (!node) continue;
    const count = keys.length > 1 ? Math.max(2, Math.round(duration * FPS) + 1) : 1;
    const times = new Float32Array(count), values = new Float32Array(count * size);
    for (let f = 0, seg = 0; f < count; f++) {
      const t = times[f] = count > 1 ? f / (count - 1) * duration : 0;
      while (seg < keys.length - 2 && t > keys[seg + 1].t) seg++;
      const a = keys[seg], b = keys[seg + 1];
      const d = b ? b.t - a.t : 0, s = d ? Math.min(1, Math.max(0, (t - a.t) / d)) : 0, s2 = s * s, s3 = s2 * s;
      let norm = 0;
      for (let c = 0; c < size; c++) {
        // Una pendiente infinita es un salto, y solo de esa componente.
        const x = !b || !isFinite(a.o[c]) || !isFinite(b.i[c]) ? a.v[c]
          : (2 * s3 - 3 * s2 + 1) * a.v[c] + (s3 - 2 * s2 + s) * d * a.o[c] + (3 * s2 - 2 * s3) * b.v[c] + (s3 - s2) * d * b.i[c];
        values[f * size + c] = x * sign[c];
        norm += x * x;
      }
      if (size === 4) for (let c = 0; c < 4; c++) values[f * 4 + c] /= Math.sqrt(norm) || 1;
    }
    const drawn = bone.startsWith('CusAnim'), poses = kind === 'Euler' ? eulerToQuaternions(values) : values;
    if (!drawn && count > 1) for (const cut of cuts) soften(poses, poses.length / count, cut);
    (drawn ? face : body).push(new Track(`${node.uuid}.${property}`, times, poses, drawn ? STEP : undefined));
  }
  return { duration, body: new AnimationClip(name, duration, body), face: new AnimationClip(`${name}-face`, duration, face) };
}

/* ---------- Carga ---------- */

const manifests = {};
const manifest = gen => manifests[gen] ??= fetch(`data/m${gen}.json`).then(r => r.json()).catch(e => { delete manifests[gen]; throw e; });

function unityFolder(folders, model) {
  const [bundle, inner = bundle] = folders[model].split('/');
  return `${UNITY}Mitake${bundle}/Assets/sandbox/models/${inner}/pm${model}/fbx/`;
}

const glbPath = (gen, key) => `${GLB}Pokemon (Generation ${gen})/pm${key}.glb`;
const texturePath = (folders, name) => name.includes('/') ? `${UNITY}${name}.png` : `${unityFolder(folders, name.slice(2, 12))}textures/${name}.png`;
const clipPath = (folders, key, code) => `${unityFolder(folders, key)}ac/pm${key}_${CLIPS[code]}.anim`;

const isPacked = (response, kind) => +response.headers.get('x-kind') === kind;
const loader = new GLTFLoader();

async function loadModel(gen, key, rare, renderer, signal) {
  const { f: folders, v } = await manifest(gen);
  const info = v[key];
  if (!info) throw new Error(`Sin modelo: ${key}`);
  const file = await fetchFile(glbPath(gen, key), signal);
  const data = await (isPacked(file, MESH) ? readMesh(file) : file.arrayBuffer());
  const gltf = await loader.parseAsync(data, '');
  const time = { value: 0 }, textures = new Map(), pending = [];

  const texture = ref => {
    if (!ref) return { value: null };
    const [name, wrap] = ref, id = name + wrap;
    if (!textures.has(id)) {
      const uniform = { value: null };
      textures.set(id, uniform);
      pending.push(fetchFile(texturePath(folders, name), signal).then(r => r.blob()).then(async blob => {
        const url = URL.createObjectURL(blob);
        const t = await new TextureLoader().loadAsync(url).finally(() => URL.revokeObjectURL(url));
        t.colorSpace = NoColorSpace;
        [t.wrapS, t.wrapT] = [WRAP[+wrap[0]] ?? RepeatWrapping, WRAP[+wrap[1]] ?? RepeatWrapping];
        t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter;
        t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
        uniform.value = t;
      }));
    }
    return textures.get(id);
  };

  const bones = new Map(), materials = new Map(), meshes = [];
  gltf.scene.traverse(o => {
    bones.set(o.userData.name ?? o.name, o);
    if (o.isMesh) meshes.push(o);
  });
  const starry = Object.values(info.m).some(m => m.fb && !m.f0);
  for (const mesh of meshes) {
    const name = mesh.material.name.replace(`pm${key}-`, '');
    if (!materials.has(name)) {
      const m = { ...info.m[name], ...(rare && info.r?.[name]) };
      for (const p in m) if (m[p] === null) delete m[p];
      materials.set(name, [buildMaterial(m, texture), m]);
    }
    const [material, m] = materials.get(name);
    mesh.material = material;
    mesh.frustumCulled = false;
    // Las estrellas de Cosmog están dentro de la nube: su máscara va antes que el cuerpo.
    mesh.renderOrder = m.k0 ? (starry ? -1 : 1) : m.fb ? 2 : material.transparent ? 3 : 0;
    if (!mesh.geometry.attributes.uv1) mesh.geometry.setAttribute('uv1', mesh.geometry.attributes.uv);
  }

  // Nodos especiales del modelo: su posición no mueve nada, indica fotograma de ojos/boca o si una pieza se ve.
  const drivers = [], moved = new Set();
  bones.forEach((node, name) => {
    const [, material, axes, uv, axis, scalar] = /^CusAnimMat_(.+)_(UV|U|V|F)_(?:(\w+UV)Translate([UV]?)|(\w+))$/.exec(name.replace(/_Trans([UV]?)$/, '_Mask0UVTranslate$1')) ?? [];
    if (material) {
      const uniform = OFFSETS[uv] ?? SCALARS[scalar];
      for (const [id, [{ uniforms, defines }]] of materials) {
        const target = (id === material || id.replace(/\d+$/, '') === material) && uniforms[uniform];
        if (!target) continue;
        moved.add(target);
        if (scalar) {
          node.position.x = target.value / 100;
          drivers.push(() => { target.value = node.position.x * 100; });
          continue;
        }
        const { value } = target, { z, w } = value, along = axis || axes;
        // Color y capa se desplazan antes de escalar: medio paso en una hoja a escala 2 es una columna entera. El vertical cuenta hacia abajo.
        const [su, sv] = uniform === 'stC' || uniform === 'stL' ? [value.x, value.y] : [1, 1];
        // Las volutas son una hoja de 8 dibujos: se salta de uno a otro, sin pasar por medio.
        const cell = defines?.PUFF ? u => Math.round(u * 8) / 8 : u => u;
        if (along !== 'V') drivers.push(() => { value.z = z + cell(node.position.x * 100) * su; });
        if (along !== 'U') drivers.push(() => { value.w = w - node.position[along === 'V' ? 'x' : 'y'] * 100 * sv; });
      }
    } else if (name.startsWith('CusAnimVis_') && !node.parent.name.startsWith('CusAnimVis_')) drivers.push(() => { node.visible = ALWAYS_SHOWN.has(name) || Math.abs(node.position.x) > .005; });
  });

  for (const [{ uniforms }] of materials.values()) {
    for (const [name, speed] of [['stF0', .45], ['stF1', .7], ['stK0', .5]]) {
      const target = uniforms[name];
      if (target && !moved.has(target)) drivers.push(() => { target.value.w = -time.value * speed; });
    }
  }

  const clip = async code => {
    const file = await fetchFile(clipPath(folders, info.d ?? key, code), signal);
    const parsed = await (isPacked(file, CLIP) ? readClip(file) : file.text().then(parseClip));
    parsed.curves = parsed.curves.filter(c => c.kind !== 'Scale' || !FLAME_BONES[key]?.test(c.bone));
    return buildClip(parsed, bones, code, info.j?.[code]);
  };
  const actions = info.a ?? '';
  const idleCode = actions.includes('w') ? 'w' : actions.includes('l') ? 'l' : null;
  const [idle, loop] = await Promise.all([idleCode, idleCode === 'w' && actions.includes('l') && 'l'].map(code => code ? clip(code).catch(() => null) : null).concat(pending));
  // El bucle (fuego, humo, alas) suena siempre por encima: los demás clips no tocan sus nodos.
  const parts = c => c ? [c.body, c.face] : [];
  const looped = new Set(parts(loop).flatMap(c => c.tracks.map(t => t.name)));
  const underLoop = clip => { for (const c of parts(clip)) c.tracks = c.tracks.filter(t => !looped.has(t.name)); return clip; };
  return {
    root: gltf.scene, time, idle: underLoop(idle), loop, clip: code => clip(code).then(underLoop), drive: () => drivers.forEach(d => d()), moves: [...actions].filter(c => 'rbt'.includes(c)),
    dispose() {
      for (const mesh of meshes) { mesh.geometry.dispose(); mesh.skeleton?.dispose(); }
      for (const [material] of materials.values()) material.dispose();
      for (const t of textures.values()) t.value?.dispose();
    },
  };
}

/* ---------- Visor ---------- */

const YAW = .42, FILL = .94, FADE = .3, UP = new Vector3(0, 1, 0);

// Persona de 1,70 m hecha con cápsulas, en metros y con los pies en el suelo.
function buildPerson() {
  const material = new ShaderMaterial({
    vertexShader: 'varying vec3 n; void main() { n = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 n; void main() { gl_FragColor = vec4(mix(vec3(.25, .42, .47), vec3(.62, .78, .8), .5 + .5 * dot(normalize(n), vec3(${LIGHT.toArray()}))), 1.); }`,
  });
  const person = new Group(), up = new Vector3(0, 1, 0);
  const limb = (from, to, radius) => {
    const a = new Vector3(...from), b = new Vector3(...to), axis = b.clone().sub(a);
    const mesh = new Mesh(new CapsuleGeometry(radius, axis.length(), 8, 20), material);
    mesh.position.copy(a).add(b).multiplyScalar(.5);
    mesh.quaternion.setFromUnitVectors(up, axis.normalize());
    person.add(mesh);
    return mesh;
  };
  const head = new Mesh(new SphereGeometry(.115, 24, 18), material);
  head.position.y = 1.585;
  person.add(head);
  limb([0, 1.38, 0], [0, 1.5, 0], .05);
  limb([0, .98, 0], [0, 1.27, 0], .165).scale.z = .72;
  for (const side of [-1, 1]) {
    limb([side * .19, 1.36, 0], [side * .27, .82, .04], .048);
    limb([side * .09, .88, 0], [side * .1, .08, 0], .08);
    limb([side * .1, .05, 0], [side * .115, .05, .13], .05);
  }
  return person;
}
const PERSON = { width: .66, height: 1.7 };

export function createViewer(canvas) {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, stencil: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2.5));
  const scene = new Scene(), camera = new PerspectiveCamera(24, 1, .01, 100), stage = new Group();
  scene.add(stage);
  const controls = new OrbitControls(camera, canvas);
  Object.assign(controls, { enablePan: false, enableDamping: true, dampingFactor: .08, rotateSpeed: .9, minPolarAngle: .5, maxPolarAngle: 1.9 });

  let model = null, mixer = null, abort = null, last = 0, frame = 0, move = 0;
  // «cast» guarda las acciones del cuerpo que aún pesan y con cuánto entraron en el fundido hacia «lead».
  let lead = null, face = null, cast = new Map(), blend = 1, resting = null, goal = null;
  let person = null, comparing = false, height = 0;

  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  /** Puntos del modelo en varios momentos de una animación, sin alterar la que está en marcha. */
  function trace(clip, samples, detail) {
    const probe = new AnimationMixer(model.root), points = [], point = new Vector3();
    const position = stage.position.clone(), scale = stage.scale.x, real = model.root.scale.x;
    stage.position.set(0, 0, 0);
    stage.scale.setScalar(1);
    model.root.scale.setScalar(1);
    for (const c of [clip, model.loop]) if (c) for (const part of [c.body, c.face]) probe.clipAction(part).play();
    for (let i = 0; i < samples; i++) {
      probe.setTime(clip ? clip.duration * i / samples : 0);
      model.drive();
      stage.updateMatrixWorld(true);
      model.root.traverseVisible(o => {
        if (!o.isMesh || o.renderOrder === 2) return;
        const { count } = o.geometry.attributes.position, step = Math.ceil(count / detail);
        for (let v = 0; v < count; v += step) points.push(o.getVertexPosition(v, point).applyMatrix4(o.matrixWorld).clone());
      });
    }
    probe.stopAllAction();
    model.drive();
    stage.position.copy(position);
    stage.scale.setScalar(scale);
    model.root.scale.setScalar(real);
    return points;
  }

  const lens = () => {
    const slope = Math.tan(camera.fov * Math.PI / 360);
    return { slope, distance: .56 / slope };
  };

  /** Escala y centro con los que esos puntos llenan la pantalla vistos desde ese giro. */
  function fit(points, yaw) {
    const turned = points.map(p => p.clone().applyAxisAngle(UP, -yaw)), box = new Box3().setFromPoints(turned);
    const center = box.getCenter(new Vector3()), size = box.getSize(new Vector3());
    const { slope, distance } = lens(), pitch = Math.atan(.16);
    const across = slope * camera.aspect, [sin, cos] = [Math.sin(pitch), Math.cos(pitch)];
    let scale = 1 / (Math.max(size.y, size.x / camera.aspect) || 1);
    // Con perspectiva lo cercano se ve mayor: se ajusta sobre los puntos ya proyectados.
    for (let pass = 0; pass < 5; pass++) {
      let left = Infinity, right = -Infinity, low = Infinity, high = -Infinity;
      for (const p of turned) {
        const x = p.x - center.x, y = p.y - center.y, z = p.z - center.z, depth = distance / scale - y * sin - z * cos;
        const h = x / depth / across, k = (y * cos - z * sin) / depth / slope;
        left = Math.min(left, h); right = Math.max(right, h); low = Math.min(low, k); high = Math.max(high, k);
      }
      center.x += (left + right) / 2 * across * distance / scale;
      center.y += (low + high) / 2 * slope * distance / scale / cos;
      scale *= FILL / Math.max((right - left) / 2, (high - low) / 2, .001);
    }
    return { scale, center: center.applyAxisAngle(UP, yaw) };
  }

  function frameModel() {
    const points = trace(model.idle, model.idle ? 12 : 1, 600), silhouette = new Box3();
    if (person) person.visible = false;
    model.root.scale.setScalar(1);
    if (comparing) {
      const turned = points.map(p => p.clone().applyAxisAngle(UP, -YAW));
      silhouette.setFromPoints(turned);
      // Los modelos vienen en metros, menos los Gigamax, que vienen encogidos.
      const { x, y, z } = silhouette.getSize(new Vector3()), longest = Math.max(x, y, z), real = longest < height / 2 ? height / longest : 1;
      model.root.scale.setScalar(real);
      silhouette.min.multiplyScalar(real);
      silhouette.max.multiplyScalar(real);
      for (const p of points) p.multiplyScalar(real);
      if (!person) stage.add(person = buildPerson());
      person.visible = true;
      const left = silhouette.min.x - PERSON.width * .5 - (silhouette.max.x - silhouette.min.x) * .08 - .1, depth = (silhouette.min.z + silhouette.max.z) / 2;
      person.position.set(left, 0, depth).applyAxisAngle(UP, YAW);
      person.rotation.y = YAW;
      points.push(...[new Vector3(left - PERSON.width / 2, 0, depth), new Vector3(left, PERSON.height, depth)].map(p => p.applyAxisAngle(UP, YAW)));
    }
    goal = resting = { points, ...fit(points, YAW) };
    stage.scale.setScalar(goal.scale);
    stage.position.copy(goal.center).multiplyScalar(-goal.scale);
    const { distance } = lens();
    camera.position.set(Math.sin(YAW), .16, Math.cos(YAW)).normalize().multiplyScalar(distance);
    controls.target.set(0, 0, 0);
    Object.assign(controls, { minDistance: distance * .45, maxDistance: distance * 1.5 });
    controls.update();
  }

  /** Encuadre de una acción: se aleja lo justo para que quepa, sin perseguir lo que lanza lejos. */
  function frameAction(clip) {
    const yaw = controls.getAzimuthalAngle(), points = trace(clip, 16, 150).map(p => p.multiplyScalar(model.root.scale.x));
    const turned = points.map(p => p.clone().applyAxisAngle(UP, -yaw));
    const [x, y] = ['x', 'y'].map(axis => {
      const sorted = Float32Array.from(turned, p => p[axis]).sort(), edge = Math.floor(sorted.length * .002);
      return [sorted[edge], sorted[sorted.length - 1 - edge]];
    });
    const near = points.filter((_, i) => turned[i].x >= x[0] && turned[i].x <= x[1] && turned[i].y >= y[0] && turned[i].y <= y[1]);
    const { scale, center } = fit(resting.points.concat(near), yaw);
    return { center, scale: Math.max(scale, resting.scale * .4) };
  }

  function release(action) {
    action.stop();
    if (action.loop === LoopOnce) mixer.uncacheClip(action.getClip());
  }

  /** Pasa a otra animación desde la postura que haya, aunque la anterior siga a medias. */
  function perform(clip, once) {
    if (face) release(face);
    const [body, drawn] = [clip.body, clip.face].map(part => {
      const action = mixer.clipAction(part);
      if (once) { action.setLoop(LoopOnce); action.clampWhenFinished = true; }
      return action;
    });
    cast = new Map([...cast.keys()].map(a => [a, a.getEffectiveWeight()]));
    if (!cast.has(body)) { cast.set(body, 0); body.reset().setEffectiveWeight(cast.size > 1 ? 0 : 1).play(); }
    blend = cast.size > 1 ? 0 : 1;
    lead = body;
    face = drawn.reset().play();
  }

  function mix(dt) {
    if (blend === 1) return;
    blend = Math.min(1, blend + dt / FADE);
    const share = MathUtils.smoothstep(blend, 0, 1);
    for (const [action, start] of cast) {
      action.setEffectiveWeight(start * (1 - share) + (action === lead ? share : 0));
      if (blend === 1 && action !== lead) { release(action); cast.delete(action); }
    }
  }

  function clear() {
    abort?.abort();
    mixer?.stopAllAction();
    if (model) { stage.remove(model.root); model.dispose(); }
    model = mixer = lead = face = null;
    cast.clear();
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    const dt = Math.min(.1, (now - last) / 1000);
    last = now;
    if (model) {
      mix(dt);
      mixer.update(dt);
      if (lead?.paused) { perform(model.idle); goal = resting; }
      model.time.value += dt;
      model.drive();
      const ease = 1 - Math.exp(-7 * dt), scale = MathUtils.lerp(stage.scale.x, goal.scale, ease);
      stage.scale.setScalar(scale);
      stage.position.lerp(goal.center.clone().multiplyScalar(-goal.scale), ease);
    }
    controls.update();
    renderer.render(scene, camera);
  }

  return {
    async show(gen, key, rare, metres) {
      clear();
      const { signal } = abort = new AbortController();
      const loaded = await loadModel(gen, key, rare, renderer, signal);
      if (signal.aborted) { loaded.dispose(); return false; }
      model = loaded;
      height = metres;
      stage.add(model.root);
      mixer = new AnimationMixer(model.root);
      if (model.idle) perform(model.idle);
      if (model.loop) for (const part of [model.loop.body, model.loop.face]) mixer.clipAction(part).play();
      resize();
      frameModel();
      if (!frame) frame = requestAnimationFrame(tick);
      return true;
    },
    get comparing() { return comparing; },
    compare(on) { comparing = on; if (model) frameModel(); },
    get animated() { return Boolean(model?.idle && model.moves.length); },
    async play() {
      const current = model;
      if (!this.animated) return;
      const code = current.moves[move++ % current.moves.length];
      const clip = await current.clip(code).catch(() => null);
      if (!clip || model !== current) return;
      goal = frameAction(clip);
      perform(clip, true);
    },
    clear() { clear(); cancelAnimationFrame(frame); frame = 0; renderer.clear(); },
    dispose() { this.clear(); observer.disconnect(); controls.dispose(); renderer.dispose(); },
  };
}
