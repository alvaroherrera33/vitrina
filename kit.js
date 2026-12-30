// Taller de los escenarios: relieve y piezas de geometría propia.
import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, Euler, IcosahedronGeometry, LatheGeometry, Matrix4, Quaternion, Vector2, Vector3 } from './vendor/three.js';

let seed = 11;
export const reseed = n => { seed = n; }, rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, span = (a, b) => a + (b - a) * rnd();
export const V = (x, y, z) => new Vector3(x, y, z), UP = V(0, 1, 0);
export const ss = (a, b, x) => { const t = Math.min(Math.max((x - a) / (b - a), 0), 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;

/* El mismo relieve que calcula el sombreador, para posar cada cosa en el suelo. */
const fract = x => x - Math.floor(x);
const hash = (x, y) => { let a = fract(x * .1031), b = fract(y * .1031), c = a; const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33); a += d; b += d; c += d; return fract((a + b) * c); };
export const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return mix(mix(hash(i, j), hash(i + 1, j), f), mix(hash(i, j + 1), hash(i + 1, j + 1), f), g); };

export class Kit {
  p = []; n = []; c = []; leaf = []; out = [];
  constructor({ relief = [1, 0], path, basin }) { Object.assign(this, { relief, path, basin }); }
  bend(z) { return this.path ? this.path[0] * Math.sin(z * this.path[1]) * ss(-1, -8, z) : 0; }
  way(x, z) { return this.path ? Math.abs(x - this.bend(z)) : 9; }
  at(x, z) {
    const r = Math.hypot(x, z), [bumps, rise] = this.relief, [from, to, depth, skew] = this.basin ?? [0, 1, 0, 0];
    return (noise(x * .22 + 4, z * .22 + 4) - .5) * 1.5 * ss(1.6, 9, r) * bumps * mix(.35, 1, ss(.8, 2.6, this.way(x, z))) + (noise(x * .9, z * .9) - .5) * .16 * ss(.6, 2.5, r) * bumps + ss(9, 34, -z) * rise - depth * ss(from, to, skew * x - z);
  }
  put(g, color, glow = 0) { g = g.index ? g.toNonIndexed() : g; const { position, normal } = g.attributes; for (const v of position.array) this.p.push(v); for (const v of normal.array) this.n.push(v); for (let i = 0; i < position.count; i++) this.c.push(...color, glow); }
  box(x, y, z, w, h, d, color, glow, ry = 0) { this.put(new BoxGeometry(w, h, d).applyMatrix4(new Matrix4().makeRotationY(ry).setPosition(x, y + h / 2, z)), color, glow); }
  bar(a, b, r0, r1, color, glow, sides = 8) { this.put(new CylinderGeometry(r1, r0, a.distanceTo(b), sides, 1).applyMatrix4(new Matrix4().compose(a.clone().lerp(b, .5), new Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize()), V(1, 1, 1))), color, glow); }
  spin(x, y, z, profile, color, glow, sx = 1, sz = 1, sides = 48) { this.put(new LatheGeometry(profile.map(q => new Vector2(...q)), sides).scale(sx, 1, sz).translate(x, y, z), color, glow); }
  stone(x, y, z, r, color, flat = .7) { const g = new IcosahedronGeometry(r, 1), p = g.attributes.position, k = rnd() * 50; for (let i = 0; i < p.count; i++) { const s = .78 + .44 * noise(p.getX(i) / r * 1.3 + k, (p.getY(i) + p.getZ(i)) / r * 1.3 + k); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * flat, p.getZ(i) * s); }
    g.computeVertexNormals(); this.put(g.applyMatrix4(new Matrix4().makeRotationFromEuler(new Euler(0, rnd() * 6, 0)).setPosition(x, y, z)), color, -.01); }
  foliage(c, r, count, size, flat = .72) { for (let i = 0; i < count; i++) { const v = V(span(-1, 1), span(-1, 1), span(-1, 1)).normalize(), d = r * rnd() ** .33; this.leaf.push(c.x + v.x * d, c.y + v.y * d * flat, c.z + v.z * d, size * span(.6, 1.2)); this.out.push(v.x, v.y, v.z, d / r); } }
  hedge(x, z, w, h, d, count) { const y = this.at(x, z); for (let i = 0; i < count; i++) { const f = rnd(), a = span(-.5, .5), b = rnd(); const [px, py, pz, n] = f < .6 ? [a * w, b * h, d / 2, [0, .25, 1]] : f < .85 ? [a * w, h, (b - .5) * d, [0, 1, .2]] : [Math.sign(a) * w / 2, b * h, (rnd() - .5) * d, [Math.sign(a), .2, 0]];
    this.leaf.push(x + px + span(-.04, .04), y + py + span(-.05, .05), z + pz + span(-.06, .06), span(.07, .13)); this.out.push(...V(...n).normalize().toArray(), mix(.45, 1, py / h) * span(.8, 1)); } this.box(x, y - .3, z, w * .95, h + .22, d * .9, [.02, .04, .02], 0); }
  tree(x, z, s, { trunk = 1.55, reach = 1.05, rise = 1.75, leaves = 2300, size = .12, wood = [.24, .17, .12], round = 0 } = {}) {
    const y = this.at(x, z), fork = V(x + span(-.2, .2) * s, y + trunk * s, z); this.bar(V(x, y - .25, z), fork, .15 * s, .1 * s, wood, -.01, 9);
    for (let i = 0; i < 8; i++) { const a = i * 2.4 + rnd(), r = span(.35, 1) * reach * s, end = V(fork.x + Math.cos(a) * r, fork.y + span(.2, 1) * rise * s, fork.z + Math.sin(a) * r); this.bar(fork, end, .06 * s, .02 * s, wood, -.01, 6); this.foliage(end, span(.5, .8) * s * (round ? .8 : 1), leaves / 8 | 0, size * s); }
  }
  geometry() { const g = new BufferGeometry(); for (const [k, v, n] of [['position', this.p, 3], ['normal', this.n, 3], ['tint', this.c, 4]]) g.setAttribute(k, new BufferAttribute(new Float32Array(v), n)); return g; }
}
