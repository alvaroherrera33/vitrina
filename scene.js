// El lugar de la captura en 3D: paisaje, el Pokémon con la luz del sitio y una cámara de cine.
import { loadModel } from './viewer.js';
import { Kit, reseed, rnd, span } from './kit.js';
import { placeOf } from './places.js';
import {
  AnimationMixer, Box3, Group, LoopOnce, Matrix4, BufferAttribute, BufferGeometry, Color, DepthStencilFormat, DepthTexture, DoubleSide, HalfFloatType, InstancedBufferAttribute, InstancedBufferGeometry,
  AdditiveBlending, LinearFilter, Mesh, OrthographicCamera, PerspectiveCamera, PlaneGeometry, Points, Scene, ShaderMaterial, UnsignedInt248Type, Vector2, Vector3, Vector4, WebGLRenderer, WebGLRenderTarget,
} from './vendor/three.js';

/* ---------- Un lugar en números ---------- */
// Lo que viaja de un lugar a otro: la luz.
const COLORS = ['light', 'zenith', 'horizon', 'fog', 'ambient', 'grass', 'tip', 'ground', 'leaf', 'leafTip'], NUMBERS = ['power', 'stars', 'mist', 'lampPower'];
// Lo que cambia de golpe, con la pantalla en negro.
const FAR = ['none', 'fields', 'mesas', 'hills', 'peaks', 'volcano'], NOWHERE = [0, -99, 0];
const BASE = {
  stars: 0, mist: 0, lampPower: 0, relief: [1, 0], path: null, basin: null, turf: [.8, 1, 0], crops: 0, bloom: 0, pave: -999, haze: 1, roof: 0, far: 'hills', rough: 0,
  bare: [.36, .2, .11], moss: null, floor: [.34, .3, .26], petals: [[1, .93, .82], [.95, .55, .62]], rocks: [[.05, .1, .12], [.09, .15, .14]], snow: [.8, .87, .98],
  water: null, lava: 0, drift: [0, 0, 1], mote: null, crowd: 230, lamps: [],
};
const tone = c => Array.isArray(c) ? new Color().setRGB(...c) : new Color('#' + c);
function read(raw) {
  const p = { ...BASE, ...raw };
  return {
    kit: p, build: p.build,
    light: { sun: new Vector3(...p.sun).normalize(), ...Object.fromEntries(COLORS.map(k => [k, tone(p[k])])), ...Object.fromEntries(NUMBERS.map(k => [k, p[k]])) },
    fixed: {
      relief: new Vector2(...p.relief), path: new Vector3(...(p.path ?? [0, 0]), p.path ? 1 : 0), basin: new Vector4(...(p.basin ?? [0, 1, 0, 0])), turf: new Vector3(...p.turf), drift: new Vector3(...p.drift),
      crops: p.crops, bloom: p.bloom, pave: p.pave, haze: p.haze, roof: p.roof, far: FAR.indexOf(p.far), rough: p.rough, lava: p.lava, level: p.water?.level ?? -99, mossy: p.moss ? .6 : 0,
      bare: tone(p.bare), moss: tone(p.moss ?? p.ground), tiles: tone(p.floor), petal1: tone(p.petals[0]), petal2: tone(p.petals[1]), rock1: tone(p.rocks[0]), rock2: tone(p.rocks[1]), snow: tone(p.snow),
      water: tone(p.water?.color ?? [0, 0, 0]), mote: tone(p.mote ?? [0, 0, 0]), moted: p.mote ? 1 : 0, posts: [0, 1, 2].map(i => new Vector3(...(p.lamps[i] ?? NOWHERE))),
    },
    crowd: p.crowd,
  };
}
const start = read(placeOf('campo', 'kanto'));
const U = { time: { value: 0 }, lamp: { value: new Vector3(0, .8, 0) }, px: { value: 1 }, shade: { value: null }, sunView: { value: new Matrix4() },
  ...Object.fromEntries(Object.entries({ ...start.light, ...start.fixed }).map(([k, value]) => [k, { value: value.clone?.() ?? value }])) };

const COMMON = `
uniform float time, power, stars, mist, lampPower, crops, bloom, pave, haze, roof, far, rough, lava, level, mossy, moted; uniform vec2 relief; uniform vec3 path, turf, drift; uniform vec4 basin; uniform sampler2D shade; uniform mat4 sunView;
uniform vec3 sun, lamp, light, zenith, horizon, fog, ambient, grass, tip, ground, leaf, leafTip, bare, moss, tiles, petal1, petal2, rock1, rock2, snow, water, mote, posts[3];
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 5; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
float way(vec2 p){ return path.z < .5 ? 9. : abs(p.x - path.x * sin(p.y * path.y) * smoothstep(-1., -8., p.y)); }
float wheat(vec2 p){ return crops * smoothstep(1.9, 2.1, way(p)) * smoothstep(-3.2, -4., p.y); }
float height(vec2 p){ float r = length(p); return (noise(p * .22 + 4.) - .5) * 1.5 * smoothstep(1.6, 9., r) * relief.x * mix(.35, 1., smoothstep(.8, 2.6, way(p))) + (noise(p * .9) - .5) * .16 * smoothstep(.6, 2.5, r) * relief.x + smoothstep(9., 34., -p.y) * relief.y - basin.z * smoothstep(basin.x, basin.y, basin.w * p.x - p.y); }
vec3 lampLight(vec3 p){ float d = distance(p, lamp), l = 1.1 / (1. + d * d * 3.2); for (int i = 0; i < 3; i++) { float e = distance(p, posts[i]); l += 4.5 / (1. + e * e) * step(-50., posts[i].y); } return vec3(1., .8, .5) * lampPower * l; }
float contact(vec3 p){ return mix(.3, 1., smoothstep(.12, .62, length(p.xz * vec2(1., .75)))); }
vec3 air(vec3 c, vec3 w){ vec3 v = w - cameraPosition; float d = length(v), s = pow(max(dot(v / d, sun), 0.), 6.);
  float k = 1. - exp(-d * mix(.0075, .016, stars) * haze - max(d - 4., 0.) * .035 * mist * exp(-max(w.y, 0.) * .8)); return mix(c, fog * .7 + light * s * power * .16 * (1. - roof), k); }
vec3 heaven(vec3 d){ float up = max(d.y, 0.); return mix(horizon, zenith, 1. - exp(-up * mix(8., 5.5, stars))); }`;
const SHADOW = `float shadow(vec3 p){ vec4 s = sunView * vec4(p, 1.); vec3 q = s.xyz * .5 + .5; if (any(greaterThan(abs(q - .5), vec3(.5)))) return 1.;
  float a = hash(gl_FragCoord.xy) * 6.283, l = 0.; for (int i = 0; i < 10; i++) { float r = sqrt((float(i) + .5) / 10.) * .012; a += 2.4; l += step(q.z - .004, texture2D(shade, q.xy + vec2(cos(a), sin(a)) * r).r); } return l / 10.; }
`;
const material = (vertexShader, fragmentShader, extra = {}) => new ShaderMaterial({ uniforms: { ...U, ...extra.uniforms }, vertexShader: COMMON + vertexShader, fragmentShader: COMMON + SHADOW + fragmentShader, ...Object.fromEntries(Object.entries(extra).filter(([k]) => k !== 'uniforms')) });


const QUALITY = [{ ratio: 2, blades: 62000 }, { ratio: 1.4, blades: 26000 }, { ratio: 1, blades: 16000 }];
const CUT = .48, TRAVEL = 2.2;

// `manual` deja el reloj en manos de quien llama, para las fotos y las pruebas.
export async function createScene(canvas, { manual = false } = {}) {
const renderer = new WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
const scene = new Scene(), lot = new Group(), camera = new PerspectiveCamera(40, 1, .1, 400); scene.add(lot);
const add = (geometry, mat, order = 0, Kind = Mesh, home = scene) => { const m = new Kind(geometry, mat); m.frustumCulled = false; m.renderOrder = order; home.add(m); return m; };

/* ---------- Cielo ---------- */
add(new PlaneGeometry(2, 2), material(`
varying vec3 ray; void main(){ vec4 p = inverse(projectionMatrix) * vec4(position.xy, 1., 1.); ray = mat3(inverse(viewMatrix)) * (p.xyz / p.w); gl_Position = vec4(position.xy, 1., 1.); }`, `
varying vec3 ray;
void main(){
  vec3 d = normalize(ray); float s = max(dot(d, sun), 0.);
  vec3 c = heaven(d);
  if (roof > .5) { gl_FragColor = vec4(mix(fog * .7, zenith, smoothstep(0., .5, abs(d.y))), 1.); return; }
  c += light * power * (pow(s, 9.) * .1 + pow(s, 90.) * .3) + light * power * 11. * smoothstep(.99972, .99984, s);
  vec2 uv = d.xz / (d.y + .16);
  float n = fbm(uv * vec2(.55, 1.3) + time * .006) - .05 * (1. - stars), m = fbm(uv * vec2(.55, 1.3) + sun.xz * .22 + time * .006);
  float cover = smoothstep(.47, .78, n) * smoothstep(.015, .16, d.y);
  vec3 cloud = mix(mix(zenith, fog, .55), horizon + light * power * .28, clamp(.5 + (n - m) * 3.4, 0., 1.)) + light * power * pow(s, 14.) * .45 * (1. - cover * .6);
  c = mix(c, cloud, cover * .82);
  vec2 g = d.xy / abs(d.z) * 95., id = floor(g); float h = hash(id);
  c += stars * (1. - cover) * smoothstep(.05, .4, d.y) * step(.965, h) * smoothstep(.22, 0., length(fract(g) - .5 - (vec2(hash(id + 3.), hash(id + 9.)) - .5) * .5)) * (.5 + .5 * sin(time * 1.5 + h * 900.)) * 1.8;
  gl_FragColor = vec4(c, 1.);
}`, { depthWrite: false, depthTest: false }), -10);

/* ---------- Montañas: relieve real, no siluetas ---------- */
const RISE = `float rise(vec2 p){ float back = smoothstep(-52., -105., p.y);
  if (far < .5) return -40.;
  if (far < 1.5) return noise(p * .035 + 3.) * 13. * back + noise(p * .09) * 2.2 - .6;
  if (far > 4.5) { float r = length((p - vec2(9., -98.)) * vec2(1., 1.25)); return max(noise(p * .05) * 5. * back - 1., 27. * exp(-r * .062) - 5. * smoothstep(5., 1., r)) + noise(p * .35) * .7; }
  if (far > 3.5) { float ridge = 1. - abs(noise(p * .045 + 2.) * 2. - 1.); return (ridge * ridge * 20. + (1. - abs(noise(p * .13) * 2. - 1.)) * 5. + noise(p * .5) * 1.1) * smoothstep(-50., -92., p.y) - 1.; }
  if (far > 2.5) return noise(p * .04 + 1.) * 9. * back - 1.;
  float n = fbm(p * .03 + 5.2) + .16 * smoothstep(6., 34., abs(p.x + 3.)) - .16 * smoothstep(20., 4., abs(p.x + 3.)) - .6 * smoothstep(-64., -54., p.y), e = noise(p * .5) * .02;
  return -1.6 + 6.5 * smoothstep(.5, .53, n + e) + 5. * smoothstep(.62, .645, n + e) + noise(p * .2) * .8 * step(.5, n); }`;
const mountains = new PlaneGeometry(260, 90, 340, 130); mountains.rotateX(-Math.PI / 2); mountains.translate(0, 0, -95);
add(mountains, material(`
varying vec3 w;
${RISE}
void main(){ w = vec3(position.x, rise(position.xz), position.z); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`, `
varying vec3 w;
${RISE}
void main(){
  vec3 n = normalize(cross(dFdx(w), dFdy(w))); if (far > 3.5) { float h = rise(w.xz); n = normalize(vec3(h - rise(w.xz + vec2(.45, 0.)), .45, h - rise(w.xz + vec2(0., .45)))); }
  float lit = max(dot(n, normalize(sun + vec3(0., .25, .35))), 0.); vec3 base;
  if (far < 1.5) { vec2 q = mat2(.8, .6, -.6, .8) * w.xz * vec2(.13, .1) + (noise(w.xz * .06) - .5) * 2.; vec2 id = floor(q), g = abs(fract(q) - .5); float h = hash(id + 7.);
    base = h < .3 ? vec3(.62, .36, .08) : h < .52 ? vec3(.66, .5, .14) : h < .78 ? vec3(.2, .36, .08) : vec3(.12, .26, .07); base = mix(base, vec3(.04, .1, .04), smoothstep(.44, .47, max(g.x, g.y))) * (.8 + .4 * fbm(w.xz * .8)); }
  else if (far > 2.5) { base = mix(rock1, rock2, fbm(w.xz * .35)); if (far > 3.5 && far < 4.5) base = mix(base, snow, smoothstep(.38, .62, n.y + noise(w.xz * .4) * .25) * smoothstep(3., 7., w.y + noise(w.xz * .2) * 4.)); if (far > 4.5) base += vec3(2.6, .5, .06) * smoothstep(.62, .78, noise(vec2(atan(w.x - 9., w.z + 98.) * 5., w.y * .05))) * smoothstep(6., 21., w.y); }
  else base = mix(mix(vec3(.5, .24, .11), vec3(.68, .38, .2), noise(vec2(w.y * 2.4, w.x * .06))) * (.7 + .5 * fbm(w.xy * .6)), mix(vec3(.3, .34, .12), vec3(.6, .46, .24), noise(w.xz * .3)), smoothstep(.55, .85, n.y));
  vec3 c = base * (ambient * .75 + fog * .25 + light * lit * power * .55);
  if (far > 1.5 && far < 2.5 && w.y < -1.) { vec3 e = normalize(w - cameraPosition); c = mix(vec3(.03, .16, .3), horizon * .7, .35) + light * power * pow(max(dot(normalize(vec3(e.x, .04, e.z)), normalize(vec3(sun.x, .04, sun.z))), 0.), 60.) * step(.62, noise(vec2(w.x * 3., w.z * 1.2 + time * .5))) * .8; }
  gl_FragColor = vec4(air(c, w), 1.);
}`));

/* ---------- Suelo ---------- */
const land = new PlaneGeometry(90, 62, 220, 160); land.rotateX(-Math.PI / 2); land.translate(0, 0, -24);
add(land, material(`
varying vec3 w; void main(){ w = position; w.y = height(w.xz); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`, `
varying vec3 w;
void main(){
  float clear = smoothstep(1.25, .55, length(w.xz * vec2(.85, 1.)) + (noise(w.xz * 4.) - .5) * .5);
  float n = fbm(w.xz * 9.), road = smoothstep(.95, .6, way(w.xz) + (noise(w.xz * 3.) - .5) * .35);
  vec3 wild = mix(mix(ground, moss, smoothstep(.45, .7, noise(w.xz * .5 + 9.)) * mossy), vec3(.3, .2, .06), wheat(w.xz));
  vec3 soil = mix(wild, bare, max(clear * .8, road)) * mix(.45 + n, .78 + .4 * n, road); soil = mix(soil, tiles * (.7 + .3 * step(.06, min(fract(w.x * 1.6), fract(w.z * 1.6)))), smoothstep(pave, pave - .1, w.z));
  soil *= mix(1., .42, smoothstep(level + .16, level + .02, w.y)); float bump = mix(1., 3.5, rough);
  vec3 nn = normalize(vec3((noise(w.xz * 14.) - noise(w.xz * 14. + vec2(.4, 0.))) * mix(1.2, .15, road) * bump, 1., (noise(w.xz * 14.) - noise(w.xz * 14. + vec2(0., .4))) * mix(1.2, .15, road) * bump));
  gl_FragColor = vec4(air(soil * (ambient * .7 + light * power * max(dot(nn, sun), 0.) * .9 * shadow(w) + lampLight(w) * 1.4) * contact(w), w), 1.);
}`));

/* ---------- Agua, o lava ---------- */
const sea = new PlaneGeometry(260, 150, 1, 1); sea.rotateX(-Math.PI / 2); sea.translate(0, 0, -69);
const pool = add(sea, material(`varying vec3 w; void main(){ w = position; w.y = level; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`, `
varying vec3 w;
float swell(vec2 p){ return fbm(p * vec2(.55, 1.1) + vec2(time * .12, time * .3)) + .35 * noise(p * vec2(1.6, 4.) - vec2(time * .5, -time * .7)); }
void main(){
  float depth = level - height(w.xz) + step(55., -w.z) * 9.; if (depth < 0.) discard;
  vec3 e = normalize(w - cameraPosition); float d = length(w - cameraPosition), calm = 1. / (1. + d * .05);
  if (lava > .5) { float n = fbm(w.xz * .8 + vec2(time * .05, time * .12)), crust = smoothstep(.42, .6, n + .12 * noise(w.xz * 5.)); gl_FragColor = vec4(air(mix(vec3(3.4, .75, .07), vec3(.05, .018, .015), crust) + vec3(1.6, .3, .02) * smoothstep(.12, 0., depth), w), 1.); return; }
  vec2 g = vec2(swell(w.xz + vec2(.06, 0.)) - swell(w.xz - vec2(.06, 0.)), swell(w.xz + vec2(0., .06)) - swell(w.xz - vec2(0., .06))) * 1.5 * calm;
  vec3 n = normalize(vec3(-g.x, 1., -g.y)), r = reflect(e, n); r.y = abs(r.y);
  float fresnel = .03 + .97 * pow(1. - max(dot(-e, n), 0.), 5.); vec3 below = water * (ambient * .8 + light * power * .35) * mix(1.7, .8, smoothstep(0., 1.2, depth));
  vec3 c = mix(below, mix(heaven(r), fog * .5, roof), clamp(fresnel, 0., .82)) + light * power * pow(max(dot(r, sun), 0.), 240.) * 5. * (1. - roof) * shadow(w) + lampLight(w) * .25;
  float lap = smoothstep(.2, .0, abs(depth - .1 - .07 * sin(time * .9 + noise(w.xz * .7) * 5.)) * 2.2) * smoothstep(.35, .7, noise(w.xz * 5. + time * .3)) * smoothstep(60., 20., d);
  c = mix(c, (ambient + light * power * .4) * .8, lap * .8);
  gl_FragColor = vec4(air(c, w), smoothstep(0., .22, depth) * .55 + smoothstep(.1, .7, depth) * .45);
}`, { transparent: true }), 1);

/* ---------- Hierba: cada brizna se curva, se mece y deja pasar la luz ---------- */
function blades(count, place) {
  const steps = 5, pos = [], idx = [];
  for (let i = 0; i <= steps; i++) { pos.push(-1, i / steps, 0, 1, i / steps, 0); if (i < steps) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  const g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setIndex(idx);
  const root = new Float32Array(count * 4), form = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) { const [x, z, tall] = place(); root.set([x, z, rnd() * 6.283, tall], i * 4); form.set([span(.15, .75), span(.6, 1.35), rnd(), rnd()], i * 4); }
  g.setAttribute('root', new InstancedBufferAttribute(root, 4)); g.setAttribute('form', new InstancedBufferAttribute(form, 4)); g.instanceCount = count; return g;
}
const meadow = () => { for (;;) { const near = rnd() < .62, z = near ? span(-7, 3.5) : -7 - 24 * rnd() ** 1.5, x = span(-1, 1) * (2.2 + (5.6 - z) * .42), r = Math.hypot(x * .85, z); if (r < 1.1 && rnd() > (r - .55) * .7) continue; return [x, z, span(.2, .42) * (r < 1.6 ? .55 : 1) * (z < -7 ? 1.7 : 1) * (z > 2.4 ? 1.1 : 1)]; } };
const lawn = blades(QUALITY[0].blades, meadow);
const field = add(lawn, material(`
attribute vec4 root, form; varying vec3 w, n; varying vec4 f; varying float v, crop;
void main(){
  float t = position.y; vec2 at = root.xy, dir = vec2(cos(root.z), sin(root.z));
  float gust = fbm(at * .3 - vec2(time * .42, time * .16)), tall = root.w * form.y; crop = wheat(at);
  tall *= mix(smoothstep(.55, 1., way(at) + noise(at * 3.) * .3) * turf.x * mix(turf.y, 1., smoothstep(turf.z, turf.z + .12, noise(at * .65 + 9.))), 1.3, crop) * step(at.y, 90.) * step(pave, at.y) * step(level + .05, height(at));
  float bend = form.x * .75 + (gust - .35) * 1.15 + sin(time * 2.2 + root.z * 5. + at.x) * .05; bend *= 1. - .6 * crop;
  vec2 lean = normalize(dir + vec2(1.1, .35) * gust * 1.5);
  float wide = step(.03, tall) * (.0085 + .0035 * form.z) * mix(1. - pow(t, 1.8), .55 + 1.5 * smoothstep(.62, .8, t) * smoothstep(1.02, .88, t), crop) * (1. + max(-at.y - 5., 0.) * .13);
  w = vec3(at.x, height(at), at.y) + vec3(lean.x * bend * t * t, t * (1. - .28 * bend * bend * t), lean.y * bend * t * t) * tall;
  vec3 side = vec3(-dir.y, 0., dir.x); w += side * position.x * wide;
  n = normalize(cross(side, vec3(lean.x * bend * t * 2., 1., lean.y * bend * t * 2.)) + side * position.x * .55); f = form; v = t;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
}`, `
varying vec3 w, n; varying vec4 f; varying float v, crop;
void main(){
  vec3 e = normalize(cameraPosition - w), nn = normalize(n) * (gl_FrontFacing ? 1. : -1.);
  vec3 base = mix(ground * .55, mix(mix(grass, vec3(.5, .33, .07), crop), mix(tip, vec3(.95, .68, .2), crop), clamp(pow(v, 2.2) * .7 + (f.w - .5) * .45, 0., 1.)), smoothstep(0., .55, v)) * (.75 + .5 * f.z);
  float ao = mix(.16, 1., v * v * .55 + v * .45);
  float through = pow(max(dot(-e, sun), 0.), 3.) * .95 + max(dot(-nn, sun), 0.) * .35, wrap = max(dot(nn, sun) * .6 + .4, 0.);
  float sh = shadow(w); vec3 c = base * ao * mix(contact(w), 1., v) * (ambient * .85 + light * power * sh * (wrap * .3 + through * .62) + lampLight(w) * 2.2);
  c += sh * light * power * pow(max(dot(nn, normalize(sun + e)), 0.), 42.) * .32 * v;
  gl_FragColor = vec4(air(c, w), 1.);
}`, { side: DoubleSide }));

/* ---------- Flores ---------- */
const petals = new InstancedBufferGeometry(); { const g = new PlaneGeometry(1, 1), n = 420, a = new Float32Array(n * 4); petals.index = g.index; petals.attributes.position = g.attributes.position;
  for (let i = 0; i < n; i++) { const [x, z, t] = meadow(); a.set([x, z, t * 1.18, rnd()], i * 4); } petals.setAttribute('root', new InstancedBufferAttribute(a, 4)); petals.instanceCount = n; }
add(petals, material(`
attribute vec4 root; varying vec2 u; varying vec3 w; varying float k;
void main(){ u = position.xy * 2.; k = root.w; float gust = fbm(root.xy * .3 - vec2(time * .42, time * .16));
  float open = step(1. - bloom, k) * step(.9, way(root.xy)) * (1. - wheat(root.xy)) * step(pave + .6, root.y) * step(level + .05, height(root.xy)) * step(.01, bloom); w = vec3(root.x, height(root.xy) + root.z * min(turf.x, 1.), root.y) + vec3(1.1, 0., .35) * (gust - .2) * .16;
  float s = (.034 + .022 * k) * open; vec3 a = normalize(vec3(1., .15, k - .5)), b = normalize(vec3(k * .4 - .2, .62, -.8)); w += (a * position.x + b * position.y) * s;
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`, `
varying vec2 u; varying vec3 w; varying float k;
void main(){ float r = length(u), a = atan(u.y, u.x), edge = .62 + .3 * abs(cos(a * 2.5 + k * 6.)); if (r > edge) discard;
  vec3 c = mix(mix(petal1, petal2, step(.6, k)), vec3(1., .66, .12), smoothstep(.27, .2, r)) * (.6 + .5 * r);
  gl_FragColor = vec4(air(c * (ambient * .9 + light * power * .5 + lampLight(w) * 1.5), w), 1.); }`, { side: DoubleSide }));

/* ---------- Lo construido y lo plantado en cada lugar ---------- */
const solid = material(`attribute vec4 tint; varying vec3 w, n; varying vec4 c; void main(){ w = position; n = normal; c = tint; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`, `
varying vec3 w, n; varying vec4 c;
void main(){ vec3 e = normalize(cameraPosition - w), nn = normalize(n); float rough = step(c.a, -.001), t = fbm(vec2(w.x + w.z, w.y * .8 + w.z * .3) * (rough > .5 ? 7. : 2.5));
  vec3 base = c.rgb * mix(.88 + .24 * t, .5 + t, rough);
  if (c.a < -.5) { vec2 b = vec2(atan(n.x, n.z) * 3.4, w.y * 3.6); b.x += .5 * mod(floor(b.y), 2.); vec2 g = fract(b); base *= (.7 + .6 * hash(floor(b))) * mix(.45, 1., smoothstep(0., .1, min(g.x, g.y))); }
  vec3 lum = ambient * (.55 + .35 * nn.y) + fog * .3 * max(nn.z, 0.) + light * power * (max(dot(nn, sun), 0.) * .85 + pow(1. - abs(dot(nn, e)), 3.) * .3) + lampLight(w);
  gl_FragColor = vec4(air(base * lum + c.rgb * max(c.a, 0.) * mix(.12, 1., max(stars, roof)), w), 1.); }`, { side: DoubleSide });
const foliage = material(`
attribute vec4 leaf4, out4; varying vec2 u; varying vec3 w, n; varying float deep, k;
void main(){ u = position.xy * 2.; n = out4.xyz; deep = out4.w; k = fract(leaf4.x * 71.3 + leaf4.y * 37.);
  float g = fbm(leaf4.xz * .3 - vec2(time * .42, time * .16)); vec3 a = normalize(cross(n + vec3(k, .3, .2), vec3(k - .5, 1., .4))), b = normalize(cross(a, n + .3 * vec3(k)));
  w = leaf4.xyz + vec3(.12, .03, .04) * (g - .4 + .12 * sin(time * 3. + k * 40.)) + (a * (position.x * .72 * cos(k * 40.) - position.y * sin(k * 40.)) + (b + n * (k - .5)) * (position.x * .72 * sin(k * 40.) + position.y * cos(k * 40.))) * leaf4.w; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`, `
varying vec2 u; varying vec3 w, n; varying float deep, k;
void main(){ float y = u.y * .5 + .5; if (abs(u.x) > sin(3.1416 * pow(y, .75)) * .78) discard;
  vec3 e = normalize(cameraPosition - w); float vein = 1. - .22 * smoothstep(.07, 0., abs(u.x)); vec3 base = mix(leaf * .8, leafTip * .85, k * .6) * vein;
  float shade = mix(.14, 1., deep * deep * smoothstep(-.9, .7, n.y + dot(n, sun) * .7));
  float through = pow(max(dot(-e, sun), 0.), 4.) * 1.5 + max(dot(n, sun), 0.) * .7;
  gl_FragColor = vec4(air(base * shade * (ambient * .75 + light * power * (through * .7 + .1) + lampLight(w)), w), 1.); }`, { side: DoubleSide });
function furnish(place) {
  for (const old of lot.children) old.geometry.dispose();
  lot.clear(); reseed(11);
  const kit = new Kit(place.kit); place.build(kit);
  if (kit.p.length) add(kit.geometry(), solid, 0, Mesh, lot);
  if (!kit.leaf.length) return;
  const crown = new InstancedBufferGeometry(), g = new PlaneGeometry(1, 1); crown.index = g.index; crown.attributes.position = g.attributes.position;
  crown.setAttribute('leaf4', new InstancedBufferAttribute(new Float32Array(kit.leaf), 4)); crown.setAttribute('out4', new InstancedBufferAttribute(new Float32Array(kit.out), 4)); crown.instanceCount = kit.leaf.length / 4;
  add(crown, foliage, 0, Mesh, lot);
}

/* ---------- El Pokémon: el modelo de la app, con la luz del lugar ---------- */
const RELIGHT = `
  vec3 base = pow(max(color, 0.), vec3(2.2)), at = sunEye; float edge = 1. - max(dot(n, v), 0.);
  float back = smoothstep(-.25, .9, dot(n, at)), soft = .5 + .5 * n.y;
  vec3 lum = ambient * mix(.55, 1.25, soft) + light * power * (.1 + .3 * back) + vec3(1., .8, .5) * lampPower * (.5 + .5 * dot(n, normalize(vec3(-.6, .2, .8)))) * .55;
  color = base * lum + mix(base, vec3(1.), .25) * light * power * pow(edge, 2.6) * smoothstep(-.45, .5, dot(n, at)) * 3.;`;
const hero = new Group(), sunEye = { value: new Vector3() }; scene.add(hero);
let mon = null;
const isLit = m => m.fragmentShader.includes('#ifdef ADDITIVE');
function relight(m) {
  for (const k of ['ambient', 'power', 'lampPower']) m.uniforms[k] = U[k];
  Object.assign(m.uniforms, { sunEye, sunTint: U.light });
  m.fragmentShader = isLit(m) ? 'uniform vec3 ambient, sunEye, sunTint; uniform float power, lampPower;' + m.fragmentShader.replace('#ifdef ADDITIVE\n  // Lo negro', RELIGHT.replaceAll('light * power', 'sunTint * power') + '\n  #ifdef ADDITIVE\n  // Lo negro')
    : m.fragmentShader.replace('gl_FragColor = vec4(mix(fb, fc', 'gl_FragColor = vec4(1.7 * pow(mix(fb, fc').replace('* 0.7, 1.0)), 1.0);', '* 0.7, 1.0)), vec3(2.2)), 1.0);');
  m.needsUpdate = true;
}
// Un Joltik no se pierde en el prado ni un Wailord tapa el sitio: el tamaño real se nota, comprimido.
const LOOKS = { rest: 1.22, metres: .3, least: .9, most: 2.05, wide: 1.95 };
const shownHeight = metres => Math.min(Math.max(LOOKS.rest + .3 * Math.log2(metres / LOOKS.metres), LOOKS.least), LOOKS.most);
async function welcome({ gen, model: key, height, shiny }, signal) {
  const model = await loadModel(gen, key, shiny, renderer, signal);
  if (signal.aborted) { model.dispose(); return false; }
  const seen = new Set(); model.root.traverse(({ material: m }) => { if (m && !seen.has(m)) { seen.add(m); relight(m); } });
  const mixer = new AnimationMixer(model.root), play = c => c && [c.body, c.face].map(p => mixer.clipAction(p).play());
  const idle = play(model.idle); play(model.loop); mixer.update(.01); model.drive(); model.root.updateMatrixWorld(true);
  const box = new Box3().setFromObject(model.root, true), size = box.getSize(new Vector3()), scale = Math.min(shownHeight(height) / size.y, LOOKS.wide / Math.hypot(size.x, size.z * .5));
  model.root.scale.multiplyScalar(scale); model.root.position.set(-(box.min.x + box.max.x) / 2 * scale, -Math.min(box.min.y, 0) * scale - Math.max(box.min.y * scale - .35, 0), -(box.min.z + box.max.z) / 2 * scale);
  farewell(); hero.add(model.root); hero.rotation.y = .38; hero.traverse(o => o.layers.enable(1));
  mon = { model, mixer, idle, roar: null };
  model.clip('r').then(clip => { if (mon?.model === model) mon.roar = clip; }).catch(() => {});
  return true;
}
function farewell() { if (!mon) return; hero.clear(); mon.mixer.stopAllAction(); mon.model.dispose(); mon = null; }
function cry() {
  if (!mon?.roar || !mon.idle) return;
  const { mixer, idle, roar } = mon, now = [roar.body, roar.face].map(p => { const a = mixer.clipAction(p); a.setLoop(LoopOnce); a.clampWhenFinished = true; return a.reset().play(); });
  idle.forEach((a, i) => a.crossFadeTo(now[i], .3));
  mixer.addEventListener('finished', function back({ action }) { if (action !== now[0]) return; mixer.removeEventListener('finished', back); idle.forEach((a, i) => { a.reset().play(); now[i].crossFadeTo(a, .4); }); });
}

const eye = new OrthographicCamera(-1.5, 1.5, 1.5, -1.5, .1, 12); eye.layers.set(1);
const shade = new WebGLRenderTarget(1024, 1024, { depthTexture: new DepthTexture(1024, 1024) }); U.shade.value = shade.depthTexture;

/* ---------- Polen y luciérnagas ---------- */
const motes = new BufferGeometry(); { const n = 900, p = new Float32Array(n * 3), q = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const orbit = i < 40; p.set(orbit ? [span(.8, 2.1), span(0, 6.283), span(-.4, 1.3)] : [span(-4, 4), span(0, 3.6), span(-9, 4.4)], i * 3); q.set([rnd(), +orbit], i * 2); } motes.setAttribute('position', new BufferAttribute(p, 3)); motes.setAttribute('q', new BufferAttribute(q, 2)); }
const swarm = add(motes, material(`
uniform float px; attribute vec2 q; varying float a, o;
void main(){ vec3 p; o = q.y; float t = time * (.25 + q.x * .3);
  if (o > .5) { float s = position.y + t * 1.7, r = position.x * (1. + .12 * sin(t * 2.)); p = lamp + vec3(cos(s) * r, position.z * .8 + .12 * sin(t * 3. + q.x * 20.), sin(s) * r); }
  else p = position + vec3(sin(t + q.x * 40.) * .5, sin(t * 1.4 + q.x * 90.) * .25, cos(t + q.x * 17.) * .4);
  p.y = drift.x == 0. || o > .5 ? p.y : mod(p.y - time * drift.x * (.6 + .8 * q.x), 3.9) - .2; p.x += o > .5 ? 0. : drift.y * (mod(time * (.6 + .8 * q.x) + q.x * 40., 8.) - 4.);
  vec4 v = viewMatrix * vec4(p, 1.); float blur = abs(-v.z - 6.2) * .016; a = (.35 + .65 * pow(.5 + .5 * sin(time * 1.7 + q.x * 60.), 2.)) / (1. + blur * blur * 900.) * smoothstep(.5, 1.5, -v.z);
  gl_PointSize = min((.017 + .02 * q.x * q.x + blur) * px * drift.z / -v.z, 90.); gl_Position = projectionMatrix * v; }`, `
varying float a, o; void main(){ float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; gl_FragColor = vec4(mix(mix(light * power * .55, vec3(1., .72, .3) * 2.2, max(o * stars, stars * .7)), mote, moted) * a * mix(.45, 1., stars) * smoothstep(1., .55, r), 1.); }`, { transparent: true, depthWrite: false, blending: AdditiveBlending }), 5, Points);

/* ---------- Cámara de cine: resplandor, rayos, desenfoque y color ---------- */
const target = (w, h, extra) => new WebGLRenderTarget(w, h, { type: HalfFloatType, minFilter: LinearFilter, magFilter: LinearFilter, ...extra });
const raw = target(4, 4, { samples: 4, stencilBuffer: true, resolveStencilBuffer: false, depthTexture: new DepthTexture(4, 4, UnsignedInt248Type) }), chain = Array.from({ length: 5 }, () => [target(4, 4), target(4, 4)]), rays = [target(4, 4), target(4, 4)], lens = target(4, 4);
raw.depthTexture.format = DepthStencilFormat;
const flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1), sheet = new Mesh(new PlaneGeometry(2, 2)), stage = new Scene(); sheet.frustumCulled = false; stage.add(sheet);
const pass = (fragmentShader, names) => new ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: 'varying vec2 u;' + fragmentShader, uniforms: Object.fromEntries(names.map(n => [n, { value: null }])) });
const draw = (mat, to, values) => { for (const k in values) mat.uniforms[k].value = values[k]; sheet.material = mat; renderer.setRenderTarget(to); renderer.render(stage, flat); };
const DIST = 'float dist(float z){ return .1 * 400. / (400. - z * 399.9); }';
const bright = pass('uniform sampler2D src; void main(){ vec3 c = min(texture2D(src, u).rgb, vec3(14.)); float l = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(c * smoothstep(.85, 2.2, l), 1.); }', ['src']);
const blur = pass('uniform sampler2D src; uniform vec2 dir; void main(){ vec3 c = texture2D(src, u).rgb * .227; c += (texture2D(src, u + dir * 1.385).rgb + texture2D(src, u - dir * 1.385).rgb) * .316; c += (texture2D(src, u + dir * 3.231).rgb + texture2D(src, u - dir * 3.231).rgb) * .0703; gl_FragColor = vec4(c, 1.); }', ['src', 'dir']);
const shafts = pass('uniform sampler2D src, depth; uniform vec2 at; uniform float first; void main(){ vec2 d = (at - u) * (first > .5 ? .055 : .009); vec2 p = u; vec3 c = vec3(0.); float w = 1., s = 0.; for (int i = 0; i < 16; i++) { vec3 t = texture2D(src, p).rgb; if (first > .5) t = clamp(t - 1.1, 0., 2.) * step(.99999, texture2D(depth, p).r) * smoothstep(.75, 0., distance(p, at)); c += t * w; s += w; w *= .955; p += d; } gl_FragColor = vec4(c / s, 1.); }', ['src', 'depth', 'at', 'first']);
const focus = pass(DIST + 'uniform sampler2D src, depth; uniform vec2 res; uniform float at; float coc(float d){ return clamp(abs(d - at) - .9, 0., 60.) / d * (d < at ? 1.25 : .42); } void main(){ float d = dist(texture2D(depth, u).r), r0 = min(coc(d), .8); vec3 sum = clamp(texture2D(src, u).rgb, 0., 14.); float n = 1.; float turn = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.283; for (int i = 1; i < 44; i++) { float r = sqrt(float(i) / 44.), a = float(i) * 2.39996 + turn; vec2 q = u + vec2(cos(a), sin(a)) * r * .0115 * vec2(1., res.x / res.y); float e = dist(texture2D(depth, q).r), s = min(coc(e), .8); if (e > d) s = min(s, r0); float w = smoothstep(r * .8 - .1, r * .8 + .04, s); vec3 c = clamp(texture2D(src, q).rgb, 0., 4.); w *= 1. + dot(c, vec3(.16)); sum += c * w; n += w; } gl_FragColor = vec4(sum / n, 1.); }', ['src', 'depth', 'res', 'at']);
const grade = pass(`uniform sampler2D src, b0, b1, b2, b3, b4, ray; uniform float time, dip, tinge; uniform vec2 res; uniform vec3 veil;
vec3 aces(vec3 x){ return clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0., 1.); }
void main(){ vec2 q = u - .5; float e = dot(q, q); vec3 c = vec3(texture2D(src, u - q * e * .007).r, texture2D(src, u).g, texture2D(src, u + q * e * .007).b);
  c += (texture2D(b0, u).rgb * .3 + texture2D(b1, u).rgb * .28 + texture2D(b2, u).rgb * .26 + texture2D(b3, u).rgb * .24 + texture2D(b4, u).rgb * .22) * .62 + texture2D(ray, u).rgb * .34;
  c = aces(c * .8 * (1. - .58 * smoothstep(.55, .95, u.y))); float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, 1.1); c = pow(c, vec3(1. / 2.2));
  c = mix(c, c * c * (3. - 2. * c), .38);
  c *= 1. - .42 * smoothstep(.42, 0., u.y) - e * .4;
  c = max(c, 0.);
  float lum = dot(pow(c, vec3(2.2)), vec3(.2126, .7152, .0722)), cap = mix(.115, .06, step(u.y, .5)), k = lum / cap, low = smoothstep(.27, .19, u.y), text = max(smoothstep(.71, .83, u.y), low);
  c *= mix(1., pow(1. + k * k * k, -1. / 8.), text);
  c = mix(c, veil * dot(c, vec3(.2126, .7152, .0722)) / dot(veil, vec3(.2126, .7152, .0722)), max(tinge * smoothstep(.66, .83, u.y), .6 * low * smoothstep(.4, 2.5, k) * smoothstep(-.12, 0., (c.b - c.r) / max(c.g, .01))));
  c += (fract(sin(dot(gl_FragCoord.xy + fract(time) * 61., vec2(12.9898, 78.233))) * 43758.5453) - .5) * .022; gl_FragColor = vec4(c * dip, 1.); }`, ['src', 'b0', 'b1', 'b2', 'b3', 'b4', 'ray', 'time', 'dip', 'res', 'veil', 'tinge']);


/* ---------- Tamaño y calidad ---------- */
const size = new Vector2();
let quality = 0;
function resize() {
  const { clientWidth: w, clientHeight: h } = canvas; if (!w || !h) return;
  renderer.setPixelRatio(Math.min(devicePixelRatio, QUALITY[quality].ratio)); renderer.setSize(w, h, false); renderer.getDrawingBufferSize(size); lawn.instanceCount = QUALITY[quality].blades;
  raw.setSize(size.x, size.y); lens.setSize(size.x, size.y); chain.forEach((c, i) => c.forEach(t => t.setSize(Math.max(size.x >> i + 1, 2), Math.max(size.y >> i + 1, 2)))); rays.forEach(t => t.setSize(size.x >> 1, size.y >> 1));
  camera.aspect = w / h; camera.updateProjectionMatrix(); U.px.value = size.y / (2 * Math.tan(camera.fov * Math.PI / 360));
}
new ResizeObserver(resize).observe(canvas); resize();

/* ---------- Cambiar de lugar: la luz viaja, no hay corte ---------- */
let from = start.light, to = start.light, next = null, began = -9, clock = 0, before = 0, still = false, slow = 0;
const smooth = t => { t = Math.min(t, 1); return t * t * (3 - 2 * t); };
const ease = t => t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2;
function settle(place) {
  for (const [k, value] of Object.entries(place.fixed)) U[k].value = value;
  motes.setDrawRange(0, place.crowd); pool.visible = place.fixed.level > -50; field.visible = place.fixed.turf.x > 0; furnish(place);
}
function travel(place, jump) {
  from = Object.fromEntries(Object.keys(start.light).map(k => [k, U[k].value.clone?.() ?? U[k].value])); to = place.light; began = jump ? clock - 9 : clock;
  if (jump) { next = null; settle(place); } else { next = place; cry(); }
}

const aim = new Vector2(), look = new Vector2(), sunAt = new Vector3();
canvas.addEventListener('pointermove', e => aim.set(e.offsetX / canvas.clientWidth - .5, e.offsetY / canvas.clientHeight - .5));

function frame(time) {
  clock = time; U.time.value = time;
  if (next && time - began > CUT) { settle(next); next = null; }
  const k = ease(Math.min((time - began) / TRAVEL, 1)), mid = Math.sin(k * Math.PI);
  for (const n of COLORS) U[n].value.lerpColors(from[n], to[n], k);
  for (const n of NUMBERS) U[n].value = from[n] + (to[n] - from[n]) * k;
  U.sun.value.lerpVectors(from.sun, to.sun, k).normalize();
  U.lamp.value.set(-.9 + Math.sin(time * .5) * .1, .8 + Math.sin(time * .9) * .06, .9);
  const step = Math.max(0, time - before); before = time;
  if (mon) { mon.mixer.update(Math.min(step, .1)); mon.model.time.value = time; mon.model.drive(); }
  look.lerp(aim, .05); const sway = still ? 0 : 1;
  camera.position.set(Math.sin(time * .16) * .3 * sway + look.x * .9 + mid * .7, .86 + Math.sin(time * .21) * .07 * sway - look.y * .25, 6.1 - mid * .7); camera.lookAt(look.x * .15, 1.06, 0); camera.updateMatrixWorld();
  sunEye.value.copy(U.sun.value).transformDirection(camera.matrixWorldInverse);
  eye.position.copy(U.sun.value).multiplyScalar(6).setY(U.sun.value.y * 6 + .6); eye.lookAt(0, .6, 0); eye.updateMatrixWorld(); U.sunView.value.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse);
  U.shade.value = null; renderer.setRenderTarget(shade); renderer.clear(); renderer.render(scene, eye); U.shade.value = shade.depthTexture;
  renderer.setRenderTarget(raw); renderer.render(scene, camera);
  sunAt.copy(camera.position).addScaledVector(U.sun.value, 100).project(camera); const at = new Vector2(sunAt.x * .5 + .5, sunAt.y * .5 + .5);
  draw(focus, lens, { src: raw.texture, depth: raw.depthTexture, res: size, at: camera.position.length() });
  draw(bright, chain[0][0], { src: lens.texture });
  chain.forEach(([a, b], i) => { if (i) draw(blur, a, { src: chain[i - 1][0].texture, dir: new Vector2(1 / chain[i - 1][0].width, 0) }); draw(blur, b, { src: a.texture, dir: new Vector2(1 / a.width, 0) }); draw(blur, a, { src: b.texture, dir: new Vector2(0, 1 / a.height) }); });
  draw(shafts, rays[0], { src: raw.texture, depth: raw.depthTexture, at, first: 1 }); draw(shafts, rays[1], { src: rays[0].texture, at, first: 0 });
  draw(grade, null, { src: lens.texture, ray: rays[1].texture, time, dip: time - began < 1.4 ? smooth(Math.abs(time - began - CUT) / .45) : 1, res: size, tinge: .7 - .6 * U.stars.value, veil: U.zenith.value.clone().convertLinearToSRGB(), ...Object.fromEntries(chain.map((c, i) => ['b' + i, c[0].texture])) });
}

// Tres fotogramas lentos de cada cuatro durante un segundo: se baja un escalón de calidad.
let last = 0;
function tick(t) {
  const lag = t - last; last = t;
  if (lag < 200 && t / 1000 - began > TRAVEL) slow = Math.max(0, slow + (lag > 30 ? 1 : -3));
  if (slow > 40 && quality < QUALITY.length - 1) { quality++; slow = 0; resize(); }
  frame(t / 1000); if (still && !next) renderer.setAnimationLoop(null);
}

let shown = '', loading = null;
return {
  async show(place, { gen, model, height = 1, shiny = false, still: quiet = false } = {}) {
    const spot = read(placeOf(place.scene, place.region)), id = model ? `${gen}/${model}/${shiny}` : '', jump = quiet || !shown;
    still = quiet; loading?.abort(); loading = new AbortController(); const { signal } = loading;
    if (id !== shown || !shown) { if (id) { if (!await welcome({ gen, model, height, shiny }, signal)) return false; } else farewell(); }
    shown = id || 'nadie'; clock = manual ? clock : performance.now() / 1000; resize(); travel(spot, jump);
    if (!manual) { last = performance.now(); renderer.setAnimationLoop(tick); }
    return true;
  },
  stop() { loading?.abort(); renderer.setAnimationLoop(null); farewell(); shown = ''; next = null; },
  ...(manual && { frame, canvas, sync: () => renderer.getContext().finish() }),
};
}
