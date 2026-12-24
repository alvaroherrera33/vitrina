import {
  AnimationClip, AnimationMixer, AddEquation, Box3, ClampToEdgeWrapping, CustomBlending, DoubleSide, Euler, FrontSide, BackSide,
  Group, LinearFilter, LinearMipmapLinearFilter, LoopOnce, MathUtils, MirroredRepeatWrapping, NoColorSpace, OneFactor, OneMinusSrcAlphaFactor,
  PerspectiveCamera, Quaternion, QuaternionKeyframeTrack, RepeatWrapping, Scene, ShaderMaterial, SrcAlphaFactor, TextureLoader,
  Vector2, Vector3, VectorKeyframeTrack, WebGLRenderer, EqualStencilFunc, AlwaysStencilFunc, ReplaceStencilOp, KeepStencilOp,
  CapsuleGeometry, Mesh, SphereGeometry, GLTFLoader, OrbitControls,
} from './vendor/three.js';

const GLB = 'Lilothestitch16/Pokemon-HOME-GLB-Models@27703273836f38f0e185976d955b1fbfb15448af/';
const UNITY = 'Lilothestitch16/Pokemon-HOME-Unity-Models@7b18d1a3e22df48329220ea99c4d2a6617d72345/';
const CLIPS = { w: 'ba10_waitA01', r: 'ba02_roar01', b: 'ba20_buturi01', t: 'ba21_tokusyu01', l: 'loop01' };
const WRAP = [RepeatWrapping, ClampToEdgeWrapping, MirroredRepeatWrapping];
const LIGHT = new Vector3(-0.35, 0.75, 0.6).normalize();

const encodePath = p => p.split('/').map(encodeURIComponent).join('/');
export const mirrors = path => [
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
  vN = normalize(normalMatrix * objectNormal);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;

const FRAGMENT = `
varying vec2 vUv0; varying vec2 vUv1; varying vec3 vN; varying vec3 vV;
uniform sampler2D tC, tL, tM, tS;
uniform vec4 stC, stL, stM;
uniform vec3 k, sd, kc, lk, ls, sc, spc, light;
uniform float al, kv, ol, sp, ss, sv, ev;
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
  lay.rgb *= lk;
  #ifdef MULTIPLY
  col.rgb = mix(col.rgb, col.rgb * lay.rgb, lay.a);
  #elif defined(LAYER_ON_TOP)
  float w = clamp(lay.a * ol, 0.0, 1.0);
  col.rgb = mix(col.rgb, lay.rgb, w);
  shadow = mix(sd, ls, w);
  opacity = max(opacity, w);
  #else
  float w = col.a;
  col.rgb = mix(lay.rgb, col.rgb, w);
  shadow = mix(ls, sd, w);
  opacity = 1.0;
  #endif
  #endif
  vec4 mask = vec4(0.0, 1.0, 1.0, 1.0);
  #ifdef HAS_M
  mask = texture2D(tM, st(vUv0, stM));
  #endif
  float lit = smoothstep(0.28, 0.72, dot(n, light) * 0.5 + 0.5);
  vec3 color = col.rgb * mix(shadow, vec3(1.0), lit);
  #ifdef SPEC_MASK
  float gloss = mask.g;
  #else
  float gloss = 0.0;
  #endif
  color += sc * ss * gloss * pow(max(dot(n, normalize(light + v)), 0.0), sp * 4.0);
  #ifdef HAS_S
  vec3 r = normalize(cross(v, vec3(0.0, 1.0, 0.0)));
  vec2 ball = vec2(dot(n, -r), dot(n, cross(-r, v))) * vec2(1.0, -1.0) * 0.49 + 0.5;
  #ifdef SPHERE_MASK
  float shine = mask.b;
  #else
  float shine = 1.0;
  #endif
  color += texture2D(tS, vec2(ball.x, 1.0 - ball.y)).rgb * spc * sv * shine;
  #endif
  #ifdef EMISSION
  color = mix(color, col.rgb, clamp(mask.r * ev, 0.0, 1.0));
  #endif
  #ifndef BLEND
  opacity = 1.0;
  #endif
  color *= kc * kv;
  gl_FragColor = vec4(color, opacity * al);
}`;

const FIRE = `
varying vec2 vUv0; varying vec2 vUv1; varying vec3 vN; varying vec3 vV;
uniform sampler2D f0, f1, fl;
uniform vec4 stF; uniform vec3 fb, fc; uniform float time;
void main() {
  float a = texture2D(f0, vUv0 * stF.xy + vec2(0.0, -time * 0.45)).r;
  float b = texture2D(f1, vUv0 * stF.zw + vec2(0.0, -time * 0.7)).r;
  float t = clamp(texture2D(fl, vUv0).r + (a + b - 1.0) * 0.5, 0.0, 1.0);
  gl_FragColor = vec4(mix(fb, fc, smoothstep(0.25, 0.75, t)), 1.0);
}`;

const FIRE_MASK = `
varying vec2 vUv0; varying vec2 vUv1; varying vec3 vN; varying vec3 vV;
uniform sampler2D k0, k1; uniform vec2 stK; uniform float time, dv;
void main() {
  float a = texture2D(k0, UV0 * vec2(1.0, stK.x) + vec2(0.0, -time * 0.5)).r;
  #ifdef HAS_K1
  float b = texture2D(k1, UV1 * vec2(1.0, stK.y)).r;
  a = JOIN;
  #endif
  if (a < dv) discard;
  gl_FragColor = vec4(1.0);
}`;

const color = (hex, fallback) => {
  if (Array.isArray(hex)) return new Vector3(...hex);
  const n = parseInt(hex ?? fallback, 16);
  return new Vector3(n >> 16 & 255, n >> 8 & 255, n & 255).divideScalar(255);
};
const scaleOffset = ([, , sx = 1, sy = 1, ox = 0, oy = 0], u = 0, v = 0) => ({ value: { x: sx, y: sy, z: ox + u, w: oy + v, isVector4: true } });

function buildMaterial(m, texture, time) {
  const common = { vertexShader: VERTEX };
  const flags = m.x ?? '';
  if (m.fb) {
    return new ShaderMaterial({
      ...common, fragmentShader: FIRE,
      uniforms: {
        f0: texture(m.f0), f1: texture(m.f1), fl: texture(m.fl), time,
        stF: { value: [m.f0u ?? 1, m.f0v ?? 1, m.f1u ?? 1, m.f1v ?? 1] }, fb: { value: color(m.fb, 'ffffff') }, fc: { value: color(m.fc, 'ffffff') },
      },
      stencilWrite: true, stencilRef: 1, stencilFunc: EqualStencilFunc, stencilZPass: KeepStencilOp,
    });
  }
  if (m.k0) {
    return new ShaderMaterial({
      ...common, fragmentShader: FIRE_MASK,
      defines: {
        UV0: flags.includes('1') ? 'vUv1' : 'vUv0', UV1: flags.includes('2') ? 'vUv1' : 'vUv0',
        ...(m.k1 && { HAS_K1: '', JOIN: flags.includes('*') ? 'a * b' : 'a + b - 0.5' }),
      },
      uniforms: { k0: texture(m.k0), k1: texture(m.k1), stK: { value: new Vector2(m.k0v ?? 1, m.k1v ?? 1) }, dv: { value: m.dv ?? .5 }, time },
      side: DoubleSide, colorWrite: false, depthWrite: false,
      stencilWrite: true, stencilRef: 1, stencilFunc: AlwaysStencilFunc, stencilZPass: ReplaceStencilOp,
    });
  }
  const layered = m.l && flags.includes('L');
  const blended = m.bm > 0 || flags.includes('A');
  const defines = { UVC: m.ci ? 'vUv1' : 'vUv0', UVL: m.li ? 'vUv1' : 'vUv0' };
  const define = (name, on) => { if (on) defines[name] = ''; };
  define('HAS_C', m.c); define('HAS_L', layered); define('HAS_M', m.m); define('HAS_S', m.s);
  define('MULTIPLY', m.mu); define('LAYER_ON_TOP', flags.includes('P')); define('BLEND', blended);
  define('SPEC_MASK', m.m && flags.includes('S')); define('SPHERE_MASK', m.m && flags.includes('B')); define('EMISSION', m.m && flags.includes('E'));
  return new ShaderMaterial({
    ...common, fragmentShader: FRAGMENT, defines,
    uniforms: {
      tC: texture(m.c), tL: texture(m.l), tM: texture(m.m), tS: texture(m.s), light: { value: LIGHT },
      stC: scaleOffset(m.c ?? [], m.bu, m.bv), stL: scaleOffset(m.l ?? [], m.lu, m.lv), stM: scaleOffset(m.m ?? []),
      k: { value: color(m.k, 'ffffff') }, sd: { value: color(m.sd, 'cccccc') }, kc: { value: color(m.kc, 'ffffff') },
      lk: { value: color(m.lk, 'ffffff') }, ls: { value: color(m.ls, 'ffffff') },
      sc: { value: color(m.sc, 'ffffff') }, spc: { value: color(m.spc, 'ffffff') },
      al: { value: m.al ?? 1 }, kv: { value: m.kv ?? 1 }, ol: { value: m.ol ?? 1 }, sp: { value: m.sp ?? 6 },
      ss: { value: m.ss ?? .25 }, sv: { value: m.sv ?? 1 }, ev: { value: m.ev ?? 1 },
    },
    side: [DoubleSide, BackSide, FrontSide][m.cu ?? 2],
    transparent: blended, depthWrite: !blended && m.zw !== 0,
    ...(blended && {
      blending: CustomBlending, blendEquation: AddEquation, blendSrc: SrcAlphaFactor,
      blendDst: m.bm === 2 ? OneFactor : OneMinusSrcAlphaFactor,
    }),
  });
}

/* ---------- Animación de Unity ---------- */

const FPS = 30;
const numbers = line => line.match(/-?\d[\d.eE+-]*/g).map(Number);

function eulerToQuaternions(degrees) {
  const out = new Float32Array(degrees.length / 3 * 4), e = new Euler(), q = new Quaternion();
  for (let i = 0; i < degrees.length / 3; i++) {
    const [x, y, z] = degrees.subarray(i * 3, i * 3 + 3).map(MathUtils.degToRad);
    q.setFromEuler(e.set(x, y, z, 'ZYX'));
    out.set([q.x, -q.y, -q.z, q.w], i * 4);
  }
  return out;
}

function parseClip(text, bones, name) {
  const duration = +/m_StopTime: (\S+)/.exec(text)[1];
  const tracks = [];
  for (const [kind, size, sign, Track, property] of [
    ['Rotation', 4, [1, -1, -1, 1], QuaternionKeyframeTrack, 'quaternion'],
    ['Euler', 3, [1, 1, 1], QuaternionKeyframeTrack, 'quaternion'],
    ['Position', 3, [-1, 1, 1], VectorKeyframeTrack, 'position'],
    ['Scale', 3, [1, 1, 1], VectorKeyframeTrack, 'scale'],
  ]) {
    const start = text.indexOf(`\n  m_${kind}Curves:\n`);
    if (start < 0) continue;
    const next = text.slice(start + 5).search(/\n  m_\w+:/);
    for (const block of text.slice(start, start + 5 + next).split('\n  - curve:').slice(1)) {
      const bone = bones.get(/\n    path: (.*)/.exec(block)?.[1].split('/').pop());
      if (!bone) continue;
      const keys = block.split('- serializedVersion: 3').slice(1).map(k => {
        const field = f => numbers(new RegExp(`${f}: \\{(.*)\\}`).exec(k)[1].replace(/[xyzw]:/g, ''));
        const slope = f => (/Infinity/.test(new RegExp(`${f}: \\{(.*)\\}`).exec(k)[1]) ? null : field(f));
        return { t: +/time: (\S+)/.exec(k)[1], v: field('value'), i: slope('inSlope'), o: slope('outSlope') };
      });
      const count = keys.length > 1 ? Math.max(2, Math.round(duration * FPS) + 1) : 1;
      const times = new Float32Array(count), values = new Float32Array(count * size);
      for (let f = 0, seg = 0; f < count; f++) {
        const t = times[f] = count > 1 ? f / (count - 1) * duration : 0;
        while (seg < keys.length - 2 && t > keys[seg + 1].t) seg++;
        const a = keys[seg], b = keys[seg + 1];
        const d = b ? b.t - a.t : 0, s = d ? Math.min(1, Math.max(0, (t - a.t) / d)) : 0, s2 = s * s, s3 = s2 * s;
        let norm = 0;
        for (let c = 0; c < size; c++) {
          const x = !b || !a.o || !b.i ? a.v[c]
            : (2 * s3 - 3 * s2 + 1) * a.v[c] + (s3 - 2 * s2 + s) * d * a.o[c] + (3 * s2 - 2 * s3) * b.v[c] + (s3 - s2) * d * b.i[c];
          values[f * size + c] = x * sign[c];
          norm += x * x;
        }
        if (size === 4) for (let c = 0; c < 4; c++) values[f * 4 + c] /= Math.sqrt(norm) || 1;
      }
      tracks.push(new Track(`${bone.uuid}.${property}`, times, kind === 'Euler' ? eulerToQuaternions(values) : values));
    }
  }
  return new AnimationClip(name, duration, tracks);
}

/* ---------- Carga ---------- */

const manifests = {};
export const manifest = gen => manifests[gen] ??= fetch(`data/m${gen}.json`).then(r => r.json()).catch(e => { delete manifests[gen]; throw e; });

function unityFolder(folders, model) {
  const [bundle, inner = bundle] = folders[model].split('/');
  return `${UNITY}Mitake${bundle}/Assets/sandbox/models/${inner}/pm${model}/fbx/`;
}

const glbPath = (gen, key, suffix = '') => `${GLB}Pokemon (Generation ${gen})/pm${key}${suffix}.glb`;
const texturePath = (folders, name) => name.includes('/') ? `${UNITY}${name}.png` : `${unityFolder(folders, name.slice(2, 12))}textures/${name}.png`;
const clipPath = (folders, key, code) => `${unityFolder(folders, key)}ac/pm${key}_${CLIPS[code]}.anim`;

/** Todos los archivos que puede pedir la ficha de un modelo. */
export async function modelPaths(gen, key) {
  const { f: folders, v } = await manifest(gen), info = v[key];
  if (!info) return [];
  const values = [info.m, info.r ?? {}].flatMap(Object.values).flatMap(m => Object.values(m ?? {}));
  return [
    glbPath(gen, key), ...(info.r ? [glbPath(gen, key, '_rare')] : []),
    ...values.filter(x => typeof x?.[0] === 'string' && Array.isArray(x)).map(([name]) => texturePath(folders, name)),
    ...[...info.a ?? ''].map(code => clipPath(folders, key, code)),
  ];
}

const loader = new GLTFLoader();

async function loadModel(gen, key, rare, renderer, signal) {
  const { f: folders, v } = await manifest(gen);
  const info = v[key];
  if (!info) throw new Error(`Sin modelo: ${key}`);
  const suffix = rare && info.r ? '_rare' : '';
  const data = await (await fetchFile(glbPath(gen, key, suffix), signal)).arrayBuffer();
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
  for (const mesh of meshes) {
    const name = mesh.material.name.replace(/_rare$/, '').replace(`pm${key}-`, '');
    if (!materials.has(name)) {
      const m = { ...info.m[name], ...(rare && info.r?.[name]) };
      for (const p in m) if (m[p] === null) delete m[p];
      materials.set(name, [buildMaterial(m, texture, time), m]);
    }
    const [material, m] = materials.get(name);
    mesh.material = material;
    mesh.frustumCulled = false;
    mesh.renderOrder = m.k0 ? 1 : m.f0 ? 2 : material.transparent ? 3 : 0;
    if (!mesh.geometry.attributes.uv1) mesh.geometry.setAttribute('uv1', mesh.geometry.attributes.uv);
  }

  // Nodos especiales del modelo: su posición no mueve nada, indica fotograma de ojos/boca o si una pieza se ve.
  const drivers = [];
  bones.forEach((node, name) => {
    const uv = /^CusAnimMat_(.+)_UV_(\w+)Translate$/.exec(name);
    if (uv) {
      const uniform = { ColorUV: 'stC', Layer1UV: 'stL' }[uv[2]];
      for (const [id, [material]] of materials) {
        const target = (id === uv[1] || id.replace(/\d+$/, '') === uv[1]) && material.uniforms[uniform]?.value;
        if (!target) continue;
        const { z, w } = target;
        drivers.push(() => { target.z = z + node.position.x * 100; target.w = w + node.position.y * 100; });
      }
    } else if (name.startsWith('CusAnimVis_') && !node.parent.name.startsWith('CusAnimVis_')) drivers.push(() => { node.visible = Math.abs(node.position.x) > .005; });
  });

  const clip = async code => {
    const text = await (await fetchFile(clipPath(folders, key, code), signal)).text();
    return parseClip(text, bones, code);
  };
  const actions = info.a ?? '';
  const idleCode = actions.includes('w') ? 'w' : actions.includes('l') ? 'l' : null;
  const [idle] = await Promise.all([idleCode ? clip(idleCode).catch(() => null) : null, ...pending]);
  return {
    root: gltf.scene, time, idle, clip, drive: () => drivers.forEach(d => d()), moves: [...actions].filter(c => 'rbt'.includes(c)),
    dispose() {
      for (const mesh of meshes) { mesh.geometry.dispose(); mesh.skeleton?.dispose(); }
      for (const [material] of materials.values()) material.dispose();
      for (const t of textures.values()) t.value?.dispose();
    },
  };
}

/* ---------- Visor ---------- */

const YAW = .42;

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

  let model = null, mixer = null, idleAction = null, abort = null, last = 0, frame = 0, move = 0;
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

  // Mide la silueta vista desde la cámara inicial en varios momentos del reposo: así nada se sale al aletear.
  function frameModel() {
    const silhouette = new Box3(), point = new Vector3(), up = new Vector3(0, 1, 0);
    stage.scale.setScalar(1);
    stage.position.set(0, 0, 0);
    model.root.scale.setScalar(1);
    if (person) person.visible = false;
    const samples = model.idle ? 6 : 1;
    for (let i = 0; i < samples; i++) {
      mixer.setTime(model.idle ? model.idle.duration * i / samples : 0);
      model.drive();
      stage.updateMatrixWorld(true);
      model.root.traverseVisible(o => {
        if (!o.isMesh) return;
        const { count } = o.geometry.attributes.position, step = Math.ceil(count / 1500);
        for (let v = 0; v < count; v += step) {
          silhouette.expandByPoint(o.getVertexPosition(v, point).applyMatrix4(o.matrixWorld).applyAxisAngle(up, -YAW));
        }
      });
    }
    mixer.setTime(0);
    if (comparing) {
      // Los modelos vienen en metros, menos los Gigamax, que vienen encogidos.
      const { x, y, z } = silhouette.getSize(new Vector3()), longest = Math.max(x, y, z), real = longest < height / 2 ? height / longest : 1;
      model.root.scale.setScalar(real);
      silhouette.min.multiplyScalar(real);
      silhouette.max.multiplyScalar(real);
      if (!person) stage.add(person = buildPerson());
      person.visible = true;
      const left = silhouette.min.x - PERSON.width * .5 - (silhouette.max.x - silhouette.min.x) * .08 - .1, depth = (silhouette.min.z + silhouette.max.z) / 2;
      person.position.set(left, 0, depth).applyAxisAngle(up, YAW);
      person.rotation.y = YAW;
      silhouette.expandByPoint(point.set(left - PERSON.width / 2, 0, depth)).expandByPoint(point.set(left, PERSON.height, depth));
    }
    const size = silhouette.getSize(new Vector3()), center = silhouette.getCenter(new Vector3()).applyAxisAngle(up, YAW);
    const span = Math.max(size.y, size.x / camera.aspect) * 1.04 || 1;
    stage.scale.setScalar(1 / span);
    stage.position.copy(center).multiplyScalar(-1 / span);
    const distance = .62 / Math.tan(camera.fov * Math.PI / 360);
    camera.position.set(Math.sin(YAW), .16, Math.cos(YAW)).normalize().multiplyScalar(distance);
    controls.target.set(0, 0, 0);
    Object.assign(controls, { minDistance: distance * .45, maxDistance: distance * 1.5 });
    controls.update();
  }

  function clear() {
    abort?.abort();
    mixer?.stopAllAction();
    if (model) { stage.remove(model.root); model.dispose(); }
    model = mixer = idleAction = null;
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    const dt = Math.min(.1, (now - last) / 1000);
    last = now;
    mixer?.update(dt);
    if (model) { model.time.value += dt; model.drive(); }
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
      if (model.idle) idleAction = mixer.clipAction(model.idle).play();
      resize();
      frameModel();
      if (!frame) frame = requestAnimationFrame(tick);
      return true;
    },
    get comparing() { return comparing; },
    compare(on) { comparing = on; if (model) frameModel(); },
    get animated() { return Boolean(idleAction && model?.moves.length); },
    async play() {
      const current = model;
      if (!current?.moves.length || !idleAction) return;
      const code = current.moves[move++ % current.moves.length];
      const clip = await current.clip(code).catch(() => null);
      if (!clip || model !== current) return;
      const action = mixer.clipAction(clip);
      action.setLoop(LoopOnce);
      action.clampWhenFinished = true;
      action.reset().crossFadeFrom(idleAction, .2).play();
      const done = ({ action: finished }) => {
        if (finished !== action) return;
        mixer.removeEventListener('finished', done);
        idleAction.reset().crossFadeFrom(action, .25).play();
      };
      mixer.addEventListener('finished', done);
    },
    clear() { clear(); cancelAnimationFrame(frame); frame = 0; renderer.clear(); },
    dispose() { this.clear(); observer.disconnect(); controls.dispose(); renderer.dispose(); },
  };
}
