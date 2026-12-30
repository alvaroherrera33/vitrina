// Pradera, bosque, pantano y montaña.
import { IcosahedronGeometry } from './vendor/three.js';
import { V, mix, noise, rnd, span, ss } from './kit.js';

/* ---------- Geometría compartida ---------- */
const TAU = Math.PI * 2, UPISH = V(0, .9, .45).normalize();
const lerp = (a, b, t) => a.map((v, i) => mix(v, b[i], t)), dim = (c, f) => c.map(v => v * f), vary = (c, a = .2) => dim(c, span(1 - a, 1 + a));
const fbm = (x, y) => noise(x, y) * .57 + noise(x * 2.3 + 7, y * 2.3 + 3) * .29 + noise(x * 5.1 + 1, y * 5.1 + 9) * .14;

function tri(k, a, b, c, color, glow = -.01, n = UPISH) { for (const p of [a, b, c]) { k.p.push(p.x, p.y, p.z); k.n.push(n.x, n.y, n.z); k.c.push(...color, glow); } }
const quad = (k, a, b, c, d, ...rest) => { tri(k, a, b, c, ...rest); tri(k, a, c, d, ...rest); };

/* Superficie continua de nu × nv: normales suaves y color por vértice. */
function sheet(k, nu, nv, pos, color, glow = -.01, closed = false) {
  const P = [], N = [], C = [], w = nu + 1, clamp = (i, n) => Math.min(Math.max(i, 0), n);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(pos(i / nu, j / nv));
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const a = P[j * w + (closed ? (i + nu - 1) % nu : clamp(i - 1, nu))], b = P[j * w + (closed ? (i + 1) % nu : clamp(i + 1, nu))];
    const n = b.clone().sub(a).cross(P[clamp(j + 1, nv) * w + i].clone().sub(P[clamp(j - 1, nv) * w + i])).normalize();
    N.push(n); C.push(typeof color === 'function' ? color(P[j * w + i], n, i / nu, j / nv) : color);
  }
  const put = i => { k.p.push(P[i].x, P[i].y, P[i].z); k.n.push(N[i].x, N[i].y, N[i].z); k.c.push(...C[i], glow); };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i; [a, a + 1, a + w + 1, a, a + w + 1, a + w].forEach(put); }
}
const around = (u, r, y, c) => V(c.x + Math.cos(-u * TAU) * r, y, c.z + Math.sin(-u * TAU) * r);

function rock(k, x, y, z, [rx, ry, rz], color, { nu = 20, nv = 14, rough = .7, cap, from = .55 } = {}) {
  const s = rnd() * 40;
  sheet(k, nu, nv, (u, v) => { const a = -u * TAU, f = (v - .5) * Math.PI, d = V(Math.cos(f) * Math.cos(a), Math.sin(f), Math.cos(f) * Math.sin(a)), m = 1 + rough * (fbm(d.x * 2 + d.y + s, d.z * 2 - d.y + s) - .5); return V(x + d.x * rx * m, y + d.y * ry * m, z + d.z * rz * m); },
    (p, n) => { const c = dim(color, .65 + .7 * fbm(p.x * 2.6 + s, (p.y + p.z) * 2.6)); return cap ? lerp(c, cap, ss(from - .15, from + .2, n.y + (noise(p.x * 3, p.z * 3) - .5) * .5)) : c; }, -.01, true);
}
const pebble = (k, x, y, z, r, color, cap) => rock(k, x, y, z, [r * span(1, 1.35), r * .72, r], vary(color), { nu: 6, nv: 4, rough: .45, cap });
const stones = (k, list, color, cap) => { for (const [x, z, r] of list) rock(k, x, k.at(x, z) + r * .25, z, [r, r * .75, r * .9], color, { nu: 16, nv: 11, cap }); };

/* Muro de piedra seca entre dos puntos. */
function wall(k, [x0, z0], [x1, z1], rows, color, cap, r = .14) {
  const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / (r * 1.8));
  for (let i = 0; i <= n; i++) for (let row = 0; row < rows; row++) { const t = (i + (row % 2) * .5) / n, x = mix(x0, x1, t) + span(-.04, .04), z = mix(z0, z1, t) + span(-.04, .04); pebble(k, x, k.at(x, z) + r * .4 + row * r * 1.15, z, r * span(.85, 1.15), color, row === rows - 1 ? cap : null); }
}

function tube(k, a, b, r0, r1, color, sides = 7, glow = -.01) {
  const axis = b.clone().sub(a).normalize(), s = V(1, 0, 0).cross(axis).lengthSq() < .1 ? V(0, 0, 1).cross(axis).normalize() : V(1, 0, 0).cross(axis).normalize(), t = axis.clone().cross(s);
  const ring = i => s.clone().multiplyScalar(Math.cos(i / sides * TAU)).addScaledVector(t, Math.sin(i / sides * TAU));
  for (let i = 0; i < sides; i++) {
    const p = ring(i), q = ring(i + 1), A = a.clone().addScaledVector(p, r0), B = a.clone().addScaledVector(q, r0), C = b.clone().addScaledVector(q, r1), D = b.clone().addScaledVector(p, r1);
    for (const [v, n] of [[A, p], [B, q], [C, q], [A, p], [C, q], [D, p]]) { k.p.push(v.x, v.y, v.z); k.n.push(n.x, n.y, n.z); k.c.push(...color, glow); }
  }
}

/* Mata de hojas largas: hierba alta, juncos, brezo, arroz. */
function tuft(k, x, z, h, blades, base, tip, { spread = .14, wide = .022, bend = .35, y = k.at(x, z) } = {}) {
  for (let i = 0; i < blades; i++) {
    const a = rnd() * TAU, r = spread * Math.sqrt(rnd()), o = V(x + Math.cos(a) * r, y - .03, z + Math.sin(a) * r), tall = h * span(.6, 1.1), lean = bend * tall * span(.2, 1);
    const m = o.clone().add(V(Math.cos(a) * lean * .35, tall * .62, Math.sin(a) * lean * .35)), e = o.clone().add(V(Math.cos(a) * lean, tall * span(.9, 1), Math.sin(a) * lean)), s = V(wide, 0, wide * span(-.6, .6)), c = vary(tip);
    quad(k, o.clone().sub(s), o.clone().add(s), m.clone().addScaledVector(s, .7), m.clone().addScaledVector(s, -.7), lerp(base, c, .3)); tri(k, m.clone().addScaledVector(s, -.7), m.clone().addScaledVector(s, .7), e, c);
  }
}
const scatter = (n, [x0, x1], [z0, z1], fn) => { for (let i = 0; i < n; i++) { const x = span(x0, x1), z = span(z0, z1); if (Math.abs(x) > 1.15 || Math.abs(z) > 1.3) fn(x, z); } };

function fern(k, x, z, s, color) {
  const y = k.at(x, z);
  for (let f = 0; f < 9; f++) {
    const a = f / 9 * TAU + span(-.3, .3), len = s * span(.7, 1.1), up = s * span(.45, .85), d = V(Math.cos(a), 0, Math.sin(a)), side = V(-d.z, 0, d.x), c = vary(color, .3);
    const on = t => V(x, y + up * Math.sin(t * 2.3), z).addScaledVector(d, len * t);
    for (let i = 1; i < 11; i++) { const t = i / 11, p = on(t), q = on(t + .085), w = len * .2 * (1 - t * .85);
      for (const g of [-1, 1]) tri(k, p, on(t + .11), q.clone().addScaledVector(side, g * w).add(V(0, -w * .25, 0)), dim(c, g > 0 ? 1 : .82)); }
  }
}

function fir(k, x, z, h, color, { snow, w = h * .24, wood = [.09, .055, .035], bare = .16 } = {}) {
  const y = k.at(x, z) - .1; tube(k, V(x, y, z), V(x, y + h * .9, z), h * .028, h * .006, wood);
  for (let t = 0; t < 17; t++) { const f = t / 17, yy = y + h * (bare + (1 - bare) * f), r = w * (1 - f) ** .75 + .05, c = vary(color, .25);
    for (let i = 0; i < 13; i++) { const a = (i + span(-.3, .3)) / 13 * TAU + t * 2.4, d = V(Math.cos(a), 0, Math.sin(a)), s = V(-d.z, 0, d.x).multiplyScalar(r * .3), len = r * span(.75, 1.15), root = V(x, yy + h * .075, z), mid = V(x, yy, z).addScaledVector(d, len * .65), end = V(x, yy - r * .12, z).addScaledVector(d, len);
      const n = d.clone().multiplyScalar(.7).add(V(0, .7, 0)).normalize(), tip = snow ? lerp(c, snow, .75) : dim(c, 1.35);
      tri(k, root, mid.clone().add(s), mid.clone().sub(s), dim(c, .6), -.01, n); tri(k, mid.clone().add(s), end, mid.clone().sub(s), tip, -.01, n); } }
  tri(k, V(x - h * .02, y + h * .94, z), V(x + h * .02, y + h * .94, z), V(x, y + h * 1.04, z), color);
}

/* Tronco con corteza acanalada, raíces y musgo. */
function trunk(k, x, z, r, h, { color = [.13, .085, .055], moss = [.07, .14, .025], lean = 0, roots = 1, nu = 40, nv = 26 } = {}) {
  const y = k.at(x, z) - .25, s = rnd() * 30, ridge = (a, yy) => fbm(Math.cos(a) * 5 + s + noise(yy * .9, a) * 1.2, Math.sin(a) * 5 + yy * .35);
  sheet(k, nu, nv, (u, v) => { const a = -u * TAU, yy = v ** 1.5 * h, flare = 1 + roots * Math.exp(-yy * 3 / Math.max(r, .3) * .7) * (.25 + 1.5 * Math.max(0, Math.cos(a * 5 + s)) ** 4), rr = r * flare * (1 - .3 * v) * (.8 + .4 * ridge(a, yy));
    return around(u, rr, y + yy, { x: x + lean * v * v + (noise(yy * .5 + s, 1) - .5) * r, z }); },
    (p, n, u, v) => { const e = ridge(-u * TAU, v ** 1.5 * h), c = dim(color, .25 + 2.2 * e * e); return lerp(c, dim(moss, .6 + e), ss(.42, .68, fbm(p.x * 1.7 + s, p.y * 1.3) + .22 * (1 - ss(0, 2.2, p.y)))); }, -.01, true);
}

const canopy = (k, n, [x0, x1], [y0, y1], [z0, z1], r, leaves, size, hole = .07) => {
  for (let i = 0; i < n; i++) { const x = span(x0, x1), y = span(y0, y1), z = span(z0, z1), d = 6.1 - z;
    if (Math.hypot(x / d + .13, (y - .86) / d - .165) > hole) k.foliage(V(x, y, z), r * span(.7, 1.2), leaves, size * span(.8, 1.2), .6); }
};

function mushroom(k, x, z, h, r, cap, gill, { stem = [.55, .5, .55], glow = 3, lean = 0, y = k.at(x, z) - .1 } = {}) {
  const top = V(x + lean, y + h, z), c = { x: top.x, z }, [sides, rings] = z > -5 ? [28, 8] : [16, 5];
  sheet(k, sides * .4 | 0, rings - 1, (u, v) => around(u, r * (.2 - .08 * v + .14 * (1 - v) ** 5), y + h * v, { x: x + lean * v * v, z }), p => dim(stem, .7 + .6 * noise(p.x * 9, p.y * 2)), glow * .06, true);
  sheet(k, sides, rings, (u, v) => { const t = 1 - v; return around(u, r * Math.sin(t * Math.PI / 2) * (1 + .06 * noise(u * 14, 3)), top.y + r * (.62 * Math.cos(t * Math.PI / 2) - .1 * t ** 6), c); },
    (p, n) => lerp(cap, gill, ss(.62, .72, noise(p.x * 7 / r + p.y * 3, p.z * 7 / r))), glow * .22, true);
  sheet(k, sides * 2, 2, (u, v) => around(u, r * mix(.12, 1, 1 - v) * (1 + .06 * noise(u * 14, 3)) * .99, top.y - r * .1 + r * .2 * Math.sin(v * Math.PI / 2), c), (p, n, u, v) => dim(gill, (Math.round(u * sides * 2) % 2 ? 1 : .25) * (.35 + .65 * (1 - v))), glow, true);
}

function fence(k, at, z0, z1, color, { h = .55, gap = 1, rails = [.62, .92], thick = .032 } = {}) {
  const post = z => V(at(z), k.at(at(z), z), z);
  for (let z = z0; z > z1; z -= gap) { const a = post(z), b = post(z - gap); tube(k, a.clone().add(V(0, -.15, 0)), a.clone().add(V(0, h, 0)), thick * 1.5, thick * 1.3, color, 8, 0); tri(k, a.clone().add(V(-thick * 1.5, h, 0)), a.clone().add(V(thick * 1.5, h, 0)), a.clone().add(V(0, h + thick * 2, 0)), color, 0);
    for (const f of rails) tube(k, a.clone().add(V(0, h * f, 0)), b.clone().add(V(0, h * f, 0)), thick, thick, color, 6, 0); }
}

const bush = (k, x, z, r, leaves, size = .08) => k.foliage(V(x, k.at(x, z) + r * .55, z), r, leaves, size, .7);

function olive(k, x, z, s, leaves) {
  const y = k.at(x, z) - .1, wood = [.2, .16, .12], fork = V(x + span(-.15, .15) * s, y + .65 * s, z);
  for (const dx of [-.09, .08]) tube(k, V(x + dx * s * 2, y, z + dx * s), fork, .13 * s, .09 * s, vary(wood), 9);
  for (let i = 0; i < 6; i++) { const a = i * 2.4 + rnd(), end = fork.clone().add(V(Math.cos(a) * .7 * s, span(.35, .95) * s, Math.sin(a) * .5 * s)); tube(k, fork, end, .065 * s, .02 * s, wood); k.foliage(end, .42 * s, leaves / 6 | 0, .075 * s + .02); }
}

/* ---------- Campo ---------- */
const grassPatch = (k, cx, cz, w, d, h, base, tip) => { for (let x = -w / 2; x <= w / 2; x += .24) for (let z = -d / 2; z <= d / 2; z += .26) tuft(k, cx + x + span(-.07, .07), cz + z + span(-.07, .07), h, 11, base, tip, { spread: .09, bend: .22 }); };
const roundTree = (k, x, z, s, leaves = 1500, size = .14) => k.tree(x, z, s, { trunk: 1.2, reach: .7, rise: 1.2, leaves, size, round: 1 });
const hills = (k, list, color, snow, snowline = 99) => { for (const [x, z, w, h] of list) { const s = rnd() * 20;
  sheet(k, 56, 30, (u, v) => { const dx = (u - .5) * 2, dz = (v - .5) * 2, d = Math.hypot(dx, dz), ridge = 1 - Math.abs(fbm(dx * 2.6 + s, dz * 2.6) * 2 - 1);
    return V(x + dx * w, -1 + Math.max(0, 1 - d) ** 1.35 * h * (.62 + .55 * ridge * ridge) + (fbm(dx * 9 + s, dz * 9) - .5) * h * .07 * ss(1, .7, d), z - dz * w * .55); },
    (p, n) => { const c = dim(typeof color === 'function' ? color(p) : color, .6 + .8 * fbm(p.x * .7 + p.y * .2, p.y * 1.6)); return snow ? lerp(c, snow, ss(.35, .6, n.y * .7 + (p.y - snowline) * .16 + (fbm(p.x * .9, p.y * .5) - .5) * 1.4)) : c; }); } };

const patchwork = p => { const x = p.x * .34 + noise(p.z * .2, 4) * 2, z = p.z * .3 + noise(p.x * .15, 9) * 2, h = noise(Math.floor(x) * 7.3, Math.floor(z) * 3.1), edge = Math.min(x - Math.floor(x), z - Math.floor(z));
  return edge < .13 ? [.008, .02, .012] : h < .36 ? [.07, .22, .03] : h < .55 ? [.34, .4, .06] : h < .72 ? [.12, .3, .1] : [.025, .1, .03]; };

const FIELDS = {
  kanto(k) {
    const white = [.62, .6, .52], dark = [.02, .08, .01], lit = [.22, .5, .05];
    fence(k, z => k.bend(z) - 1.36, -1.4, -24, white, { h: .68 }); fence(k, z => k.bend(z) + 1.5, -4.2, -24, white, { h: .68 });
    grassPatch(k, -1.95, -3, .7, 1.6, .72, dark, lit); grassPatch(k, 2.2, -2.8, .8, 1.6, .7, dark, lit); grassPatch(k, 2.9, -8, 1.6, 2.4, .8, dark, lit); grassPatch(k, -3.4, -10.5, 1.4, 3, .8, dark, lit);
    for (const [x, z, w, c] of [[-3.3, -7, 1.7, 1300], [3.9, -13.5, 2.4, 1300], [-4.2, -17, 3, 1000]]) k.hedge(x, z, w, .75, .6, c);
    k.tree(-3, -7.2, 1.45, { trunk: 1.7, reach: 1, rise: 1.5, leaves: 3600, size: .13 }); k.tree(4.1, -16, 1.5, { leaves: 1500, size: .2 });
    roundTree(k, -5.4, -23, 1.8, 900, .24); roundTree(k, 7, -30, 1.7, 700, .28); roundTree(k, -1.8, -31, 1.3, 600, .24);
    hills(k, [[-7, -44, 13, 7.5], [10, -52, 15, 8]], [.055, .16, .05]); hills(k, [[1, -57, 20, 11]], [.06, .12, .16]);
    stones(k, [[1.3, -1.5, .2], [-1.25, -.6, .14]], [.3, .29, .27]);
  },
  galar(k) {
    const grey = [.23, .23, .21], moss = [.09, .17, .035];
    wall(k, [-1.55, .2], [-1.75, -8], 4, grey, moss, .15); wall(k, [-1.75, -8], [-1.4, -20], 3, grey, moss, .17);
    wall(k, [1.9, -5.5], [6.5, -7], 3, grey, moss, .2); wall(k, [1.9, -5.5], [2.1, -1], 3, grey, moss, .15); wall(k, [-1.4, -20], [-8, -18], 3, grey, moss, .25); wall(k, [1.6, -17], [8, -21], 3, grey, moss, .28);
    k.tree(-3.1, -9, 1.5, { trunk: 1.5, reach: 1.1, rise: 1.4, leaves: 3200, size: .14 });
    for (const [x, z, s] of [[3.9, -22, 1.3], [-6, -28, 1.6]]) roundTree(k, x, z, s, 1200, .2);
    hills(k, [[-6, -37, 12, 7], [10, -45, 13, 7.5]], patchwork); hills(k, [[3, -57, 20, 11.5]], [.05, .1, .13]);
    grassPatch(k, -2.4, -4, .8, 2, .35, [.02, .08, .02], [.12, .3, .07]);
    for (const [x, z] of [[2.3, -2.6], [2.8, -4], [-2.5, -6.5]]) bush(k, x, z, .42, 700);
    stones(k, [[1.45, -1.3, .24], [1.8, -1, .15], [2.7, -8, .7]], grey, moss);
  },
  hisui(k) {
    const straw = [.2, .13, .035], pale = [.78, .6, .27];
    scatter(210, [-6, 6], [-18, 1], (x, z) => Math.abs(x) > 1.25 + span(0, .6) + .4 * ss(-2, 0, z) && tuft(k, x, z, span(.4, .8) * (1 - .45 * ss(-3, 0, z)), 13, straw, pale, { bend: .55, spread: .18, wide: .016 }));
    for (const [x, z] of [[-2.2, -3.2], [-2.6, -5.8], [2.2, -3.6], [3, -8], [-4, -11]]) { tuft(k, x, z, 1.25, 40, straw, pale, { spread: .2, bend: .45 }); tuft(k, x, z, 1.55, 14, pale, [.95, .86, .62], { spread: .1, wide: .035, bend: .3 }); }
    stones(k, [[2.5, -5.2, .75], [3.1, -5, .45], [-3.2, -8, .9], [-1.5, -1.4, .2], [4.4, -15, 1.3], [-5, -19, 1.6]], [.24, .22, .19], [.19, .18, .05]);
    for (const [x, z, h] of [[-2.7, -8.5, 4.6], [-4, -13, 3.6], [-3.1, -17, 2.8], [6.2, -24, 3.2]]) fir(k, x, z, h, [.06, .1, .045], { w: h * .2, bare: .3 });
    hills(k, [[-14, -46, 15, 11], [1.5, -54, 17, 17]], [.2, .19, .2], [.85, .86, .9], 7); hills(k, [[-4, -40, 10, 3.5], [9, -44, 12, 4]], [.3, .22, .08]);
  },
  sinnoh(k) {
    const green = [.018, .085, .05], wood = [.2, .13, .08];
    for (const [x, z, h] of [[-2.5, -6, 4.8], [-4, -10, 4.8], [-3, -15, 4], [-5, -19, 4.5], [-4.2, -25, 4], [3.1, -10.5, 3], [4.4, -15, 3.8], [5.4, -23, 3.4], [-7, -31, 5], [-2, -34, 3.2], [-9, -36, 5.5], [7.5, -32, 3.5]]) fir(k, x, z, h, green);
    fence(k, z => k.bend(z) + 1.5, -3, -17, wood, { rails: [.55, .85], gap: 1.3, thick: .04 });
    for (const [x, z] of [[-1.9, -2.4], [2.2, -5.5], [-2.3, -4.6]]) bush(k, x, z, .38, 500);
    stones(k, [[1.4, -1.5, .28], [-1.45, -1, .2], [2.4, -3, .4]], [.22, .25, .28], [.1, .2, .06]);
    hills(k, [[-6, -50, 17, 13], [9, -54, 13, 7]], [.1, .13, .2], [.82, .87, .98], 3);
  },
  paldea(k) {
    const straw = [.22, .12, .03], tip = [.7, .45, .14], stone = [.48, .33, .2];
    olive(k, -2.35, -5, 1.75, 3000); olive(k, 3, -9.5, 1.7, 2000); olive(k, -4, -14, 1.3, 1000); olive(k, 5.3, -21, 1.3, 700); olive(k, -3, -24, 1.2, 600);
    wall(k, [1.75, -1.5], [2.3, -8], 3, stone, null, .15); wall(k, [-2, -9], [-7, -12], 3, stone, null, .18);
    scatter(110, [-5, 5], [-14, 1], (x, z) => Math.abs(x - k.bend(z)) > 1.2 && tuft(k, x, z, span(.2, .42), 12, straw, tip, { bend: .6, wide: .012 }));
    stones(k, [[-1.6, -1.6, .34], [-2.1, -1.2, .2], [3.4, -15, 1.1], [-5.5, -18, 1.4]], stone);
    for (const [x, z, h] of [[-5.2, -27, 4], [-5.9, -28.5, 3.2], [6.6, -30, 3.6]]) sheet(k, 18, 20, (u, v) => around(u, h * .1 * Math.sin((v * .92 + .08) * Math.PI) ** .7 * (.8 + .4 * noise(u * 18, v * 14 + x)), k.at(x, z) + v * h, { x, z }), p => dim([.035, .075, .03], .5 + noise(p.x * 9, p.y * 5)), -.01, true);
  },
  noroteo(k) {
    const earth = [.16, .1, .045], blade = [.03, .1, .015], tip = [.28, .48, .08];
    for (const z of [-4.2, -7.6, -12, -17.5]) { tube(k, V(-9, -.3, z - .8), V(-1.25, -.28, z), .2, .2, earth, 9); tube(k, V(1.3, -.28, z), V(9, -.3, z - .6), .2, .2, earth, 9); }
    for (const x of [-1.3, 1.35, -3.6, 3.9]) tube(k, V(x, -.3, -3.2), V(x * 1.15, -.3, -20), .18, .18, earth, 9);
    for (let z = -4.8; z > -16.5; z -= .5) for (let x = -5.2; x < 5.5; x += .36) if (Math.abs(x) > 1.65 && ![-7.6, -12].some(r => Math.abs(z - r) < .5)) tuft(k, x + span(-.04, .04), z + span(-.04, .04), .26, z > -10 ? 7 : 4, blade, tip, { spread: .05, wide: .012, y: -.44 });
    for (let z = -.6; z > -4; z -= .42) for (const x of [-2.5, -2.05, -1.6, 1.65, 2.1, 2.55]) tuft(k, x + span(-.05, .05), z, .28, 9, blade, tip, { spread: .05, wide: .012, y: -.42 });
    for (const [x, z] of [[-1.3, -1.6], [1.35, -2.7], [-1.4, -5.2], [1.4, -6.4]]) tuft(k, x, z, .42, 45, blade, tip, { spread: .22 });
    const terrace = (x0, x1, z0, levels, step) => { for (let l = 0; l < levels; l++) { const top = .1 + l * step, front = (x, i) => z0 - i * 2.2 + (fbm(x * .2 + i * .3, i * .15) - .5) * 4, ends = u => ss(0, .1, u) * ss(1, .8, u), y = u => -.7 + (top + .7 + (noise(mix(x0, x1, u) * .45 + l * 7, l) - .5) * step * 1.3) * ends(u);
      sheet(k, 48, 3, (u, v) => { const x = mix(x0, x1, u); return V(x, mix(-.7, y(u), v), front(x, l)); }, (p, n, u, v) => dim(lerp([.11, .06, .028], [.045, .12, .02], ss(.4, .9, v)), .6 + .8 * fbm(p.x * 3, p.y * 5)), .08);
      sheet(k, 48, 1, (u, v) => { const x = mix(x0, x1, u); return V(x, y(u) - (1 - v) * .09, front(x, l) + .03); }, [.55, .68, .16], .3);
      sheet(k, 48, 5, (u, v) => { const x = mix(x0, x1, u); return V(x, y(u), mix(front(x, l), front(x, l + 1), v)); }, (p, n, u, v) => v < .2 ? [.2, .38, .06] : noise(p.x * .45 + l * 3, l) > .55 ? dim([.14, .3, .04], .5 + fbm(p.x * 7, p.z * 7)) : lerp([.75, .42, .26], [.1, .22, .42], ss(.25, .9, v)), .9); } };
    terrace(-14, 1.4, -16, 6, .7); terrace(1.6, 14, -25, 4, .6);
    const [hx, hz] = [-2, -13.5], hy = k.at(hx, hz), wood = [.07, .045, .03];
    k.box(hx, hy - .2, hz, 2.2, 1.35, 1.4, [.55, .46, .32], 0, .25); for (const dx of [-1.05, -.35, .35, 1.05]) k.box(hx + dx * .97, hy - .2, hz + .72 - dx * .25, .09, 1.35, .06, wood, 0, .25); for (const dx of [-.6, .45]) k.box(hx + dx, hy + .25, hz + .76 - dx * .25, .5, .55, .04, [1, .55, .2], 1.2, .25);
    sheet(k, 60, 14, (u, v) => { const x = (u - .5) * 3.1 * (1 - .42 * v), side = 1.12 * (1 - v); return V(hx + x * Math.cos(.25) + side * Math.sin(.25), hy + 1.05 + v ** .85 * 1.25 + noise(u * 40, v * 3) * .05, hz - x * Math.sin(.25) + side * Math.cos(.25)); }, (p, n, u, v) => dim([.24, .16, .07], .45 + noise(u * 90, v * 7) + .3 * noise(u * 9, v * 9)));
    tube(k, V(hx - .92, hy + 2.32, hz + .22), V(hx + .92, hy + 2.3, hz - .23), .11, .11, wood);
    k.tree(-4.2, -9, 1.2, { leaves: 2200, size: .12, round: 1 }); hills(k, [[-12, -50, 16, 14], [9, -54, 14, 10]], [.035, .08, .08]);
  },
  arandano(k) {
    const straw = [.2, .1, .02], tip = [.85, .55, .1];
    scatter(150, [-5.5, 5.5], [-16, 1.4], (x, z) => Math.abs(x) > 1.25 + span(0, .5) && tuft(k, x, z, span(.35, .75), 14, straw, tip, { bend: .4, wide: .015 }));
    const acacia = (x, z, s, n) => { const y = k.at(x, z) - .1, wood = [.14, .09, .06], fork = V(x + .1 * s, y + 1.1 * s, z); tube(k, V(x, y, z), fork, .14 * s, .1 * s, wood, 10);
      for (let i = 0; i < 6; i++) { const a = i * 1.05 + rnd(), end = fork.clone().add(V(Math.cos(a) * s * span(.5, 1.2), s * span(.8, 1.15), Math.sin(a) * s * .7)); tube(k, fork, end, .06 * s, .025 * s, wood); k.foliage(end, .62 * s, n / 6 | 0, .08 * s, .22); } };
    acacia(-2.9, -8, 1.45, 3000); acacia(3.5, -15, 1.3, 2000); acacia(-5, -22, 1.6, 1200); acacia(2.2, -30, 1.3, 800);
    stones(k, [[2.3, -4, .55], [2.8, -3.7, .3], [-1.6, -1.5, .22], [-4.5, -13, 1]], [.4, .17, .09]);
    const dome = new IcosahedronGeometry(1, 9).attributes.position.array, seen = new Set();
    for (let i = 0; i < dome.length; i += 9) { const c = [0, 3, 6].map(j => V(dome[i + j], dome[i + j + 1], dome[i + j + 2]).multiplyScalar(46).add(V(0, -12, -3)));
      c.forEach((a, j) => { const b = c[(j + 1) % 3], m = a.clone().add(b).multiplyScalar(.5), id = m.toArray().map(Math.round).join();
        if (m.z < -36 && m.y > -1 && m.y < 30 && Math.abs(m.x) < 18 && !seen.has(id)) { seen.add(id); tube(k, a, b, .055, .055, [.5, .72, .85], 3, 2.2); } }); }
  },
  kalos(k) {
    const stem = [.07, .14, .08], violet = [.25, .08, .5], lilac = [.5, .26, .75];
    for (const side of [-1, 1]) for (let row = 0; row < 5; row++) { const x0 = side * (1.45 + row * .95);
      for (let z = row ? -row * .8 : .4; z > -8.5 - row; z -= .42) { const x = x0 + span(-.05, .05), y = k.at(x, z);
        for (let i = 0; i < 30; i++) { const a = rnd() * TAU, r = Math.sqrt(rnd()), o = V(x + Math.cos(a) * r * .12, y, z + Math.sin(a) * r * .12), e = V(x + Math.cos(a) * r * .36, y + span(.36, .52) - r * r * .16, z + Math.sin(a) * r * .3), m = o.clone().lerp(e, .68), s = V(.022, 0, 0), c = vary(rnd() < .65 ? violet : lilac);
          tri(k, o.clone().sub(V(.007, 0, 0)), o.clone().add(V(.007, 0, 0)), m, stem); tri(k, m.clone().sub(s), m.clone().add(s), e, c); tri(k, m.clone().sub(s), o.clone().lerp(e, .55), m.clone().add(s), dim(c, .6)); } }
      sheet(k, 8, 60, (u, v) => { const z = mix(-8.3 - row, -40, v), a = u * Math.PI, m = .7 + .6 * noise(z * 2.4, row + u * 5); return V(x0 - Math.cos(a) * .36 * m, k.at(x0, z) - .08 + Math.sin(a) * .42 * m, z); }, p => lerp([.05, .08, .06], vary(noise(p.x * 9, p.z * 9) > .5 ? violet : lilac), ss(.02, .28, p.y - k.at(p.x, p.z)))); }
    for (const [x, z, s] of [[-6.6, -13, 1], [7, -17, 1.1], [-7.6, -22, 1.2]]) k.hedge(x, z, 2 * s, .8, .6, 800);
    for (const [x, z, h] of [[-3.4, -16, 3.6], [-4, -20, 4.2], [4.1, -20, 3.2], [-5, -27, 4.5], [5.4, -27, 3.4]]) sheet(k, 18, 24, (u, v) => around(u, h * .095 * Math.sin((v * .93 + .07) * Math.PI) ** .7 * (.82 + .36 * noise(u * 18, v * 18 + z)), k.at(x, z) + v * h, { x, z }), p => dim([.025, .065, .035], .4 + 1.3 * noise(p.x * 11, p.y * 6)), -.01, true);
    roundTree(k, -2.9, -7, .95, 1600, .1);
  },
};


/* ---------- Bosque ---------- */
const giants = (k, list, look) => { for (const [x, z, r, h, lean = 0] of list) trunk(k, x, z, r, h, { lean, ...look }); };
const backwood = (k, n, look, [z0, z1] = [-18, -42], thick = .3) => { for (let i = 0; i < n; i++) { const z = span(z1, z0), x = span(-.3, .3) * (6.1 - z); if (Math.abs(x / (6.1 - z) + .13) > .035) trunk(k, x, z, thick * span(.6, 1.3), span(9, 14), { ...look, roots: .4, nu: 10, nv: 7 }); } };
const undergrowth = (k, n, color) => scatter(n, [-4.5, 4.5], [-16, .5], (x, z) => Math.abs(x - k.bend(z)) > 1.15 && fern(k, x, z, span(.45, .9), color));
function log(k, a, b, r, moss) { const axis = b.clone().sub(a), s = V(-axis.z, 0, axis.x).normalize(), t = axis.clone().normalize().cross(s);
  sheet(k, 24, 30, (u, v) => { const q = -u * TAU, m = r * (.85 + .3 * fbm(u * 14, v * 9)); return a.clone().addScaledVector(axis, v).addScaledVector(s, Math.cos(q) * m).addScaledVector(t, -Math.sin(q) * m); }, p => lerp(dim([.13, .085, .05], .4 + 1.4 * noise(p.x * 9, p.z * 9)), moss, ss(.4, .62, fbm(p.x * 2.4, p.z * 2.4) + (p.y - a.y - r * .3))), -.01, true); }
const toadstools = (k, list, cap, gill, glow) => { for (const [x, z, h, r] of list) mushroom(k, x, z, h, r, cap, gill, { glow, lean: span(-.08, .08) }); };

const FORESTS = {
  kanto(k) {
    const moss = [.11, .24, .02], fronds = [.1, .3, .035];
    giants(k, [[-1.8, -4.6, .48, 9, .35], [2.05, -6.6, .55, 10, -.3], [-2.55, -10.5, .72, 11], [2.6, -13, .66, 11], [-1.5, -17, .42, 10], [1.7, -21, .4, 11]], { moss });
    backwood(k, 26, { moss });
    undergrowth(k, 75, fronds); log(k, V(1.45, .2, -4.2), V(4.6, .45, -6.6), .3, moss);
    for (const [x, z] of [[-1.5, -1.1], [1.55, -1.6], [-1.9, -2.3]]) fern(k, x, z, .8, fronds);
    toadstools(k, [[1.35, -1.2, .3, .17], [1.55, -.9, .2, .11], [-1.45, -2.9, .24, .14]], [.6, .09, .03], [.75, .65, .45], .15);
    stones(k, [[-1.4, -.6, .2], [2, -3, .35], [-3.3, -6, .7]], [.17, .18, .14], moss);
    canopy(k, 60, [-7, 7], [4.3, 8.5], [-18, -3], 1.25, 120, .15); canopy(k, 38, [-13, 13], [3.5, 13], [-40, -22], 2.6, 110, .4);
  },
  galar(k) {
    const bark = { color: [.05, .035, .09], moss: [.02, .1, .1] };
    giants(k, [[-3.2, -8, .45, 9, 1], [3.4, -13, .5, 10, -1.2], [-3.6, -20, .6, 11]], bark); backwood(k, 20, bark);
    const caps = [[[.3, .05, .55], [.8, .35, 1]], [[.02, .3, .38], [.25, 1, .85]], [[.5, .06, .35], [1, .45, .75]]];
    [[-2.05, -5.6, 2.9, 1.05, 0], [2.55, -8.6, 4.1, 1.6, 1], [-1.9, -14, 5.2, 2, 2], [2, -21, 3.2, 1.2, 0], [-4.6, -24, 6.5, 2.6, 1], [4.8, -30, 6, 2.4, 2], [.4, -36, 4, 1.8, 1]]
      .forEach(([x, z, h, r, c]) => mushroom(k, x, z, h, r, ...caps[c], { glow: 2.4, lean: span(-.4, .4), stem: [.3, .26, .45] }));
    for (const [x, z, c] of [[-1.45, -1.4, 1], [1.5, -2.2, 0], [-1.7, -3.6, 2], [1.7, -4.6, 1], [-2.3, -9, 0], [1.6, -11, 2]])
      for (let i = 0; i < 4; i++) { const h = span(.14, .42); mushroom(k, x + span(-.35, .35), z + span(-.3, .3), h, h * .42, ...caps[c], { glow: 3.2, lean: span(-.08, .08), stem: [.35, .3, .5] }); }
    undergrowth(k, 45, [.015, .11, .12]);
    canopy(k, 55, [-8, 8], [5, 9], [-22, -4], 1.3, 110, .1); canopy(k, 40, [-14, 14], [3, 14], [-42, -28], 2.8, 100, .1);
  },
  sinnoh(k) {
    const bark = { color: [.1, .095, .085], moss: [.09, .17, .06] };
    giants(k, [[-1.85, -4.8, .5, 8, .6], [2.15, -7, .66, 9, -.6], [-2.6, -11, .78, 10, .5], [2, -15, .5, 10, -.3], [-1.6, -21, .5, 11, -.3]], bark);
    backwood(k, 34, bark, [-19, -40], .36);
    for (const [x, y, z, n] of [[-1.1, 2.9, -4.8, 30], [1.25, 3.5, -7, 34], [-1.7, 4.4, -11, 36], [1.3, 3.8, -15, 28]]) { tube(k, V(x - Math.sign(x) * .25, y, z), V(x + Math.sign(x) * 1.2, y + .6, z), .04, .14, bark.color);
      for (let i = 0; i < n; i++) tuft(k, x + Math.sign(x) * span(-.2, .7), z, -span(.3, 1.2), 3, [.11, .17, .08], [.3, .42, .24], { spread: .06, wide: .02, bend: .1, y: y + span(0, .4) }); }
    log(k, V(-4.6, .35, -8.6), V(-1.35, .2, -6.8), .34, bark.moss); log(k, V(1.2, 1.5, -18), V(6, .2, -16), .4, bark.moss);
    undergrowth(k, 55, [.075, .2, .07]);
    stones(k, [[1.5, -1.5, .34], [-1.55, -1.9, .42], [2.1, -3.6, .6], [-2.6, -3, .3]], [.16, .18, .17], bark.moss);
    toadstools(k, [[-1.3, -.9, .18, .11], [-1.1, -1.2, .12, .07]], [.45, .3, .16], [.7, .6, .45], .1);
    canopy(k, 55, [-7, 7], [4.6, 8.5], [-18, -4], 1.2, 120, .1); canopy(k, 38, [-13, 13], [3.5, 13], [-40, -22], 2.6, 110, .25);
  },
  kalos(k) {
    const birch = (x, z, r, h) => { const y = k.at(x, z) - .2, lean = span(-.3, .3), s = rnd() * 30;
      sheet(k, z > -20 ? 14 : 8, z > -20 ? 36 : 22, (u, v) => around(u, r * (1.15 - .45 * v), y + v * h, { x: x + lean * v * v, z }), (p, n, u) => noise(u * 9 + s, p.y * 9) > .7 || noise(u * 4, p.y * 3 + s) > .76 ? [.045, .035, .03] : dim([.62, .58, .48], .8 + .35 * noise(u * 20, p.y * 2)), -.01, true); };
    for (const [x, z, r] of [[-1.8, -3.6, .16], [2.05, -5, .19], [-2.5, -7.5, .2], [2.7, -9.5, .17], [-1.6, -11.5, .15], [-3.4, -13, .22], [2, -15, .18], [3.6, -18, .2]]) birch(x, z, r, span(7, 9));
    for (let i = 0; i < 26; i++) { const z = span(-40, -20), x = span(-.3, .3) * (6.1 - z); birch(x, z, span(.14, .24), span(8, 11)); }
    undergrowth(k, 30, [.14, .34, .05]); for (const [x, z] of [[-1.7, -2.4], [1.75, -3.2], [-2.3, -5.5]]) bush(k, x, z, .35, 350);
    stones(k, [[1.4, -1.2, .2], [-2, -4.2, .45]], [.34, .32, .27], [.14, .28, .03]);
    canopy(k, 55, [-7, 7], [4.2, 8], [-19, -3], 1.1, 120, .16); canopy(k, 40, [-12, 12], [3, 12], [-42, -24], 2.4, 110, .35);
  },
  noroteo(k) {
    const green = [.2, .36, .05], node = [.5, .55, .25], leaf = [.18, .4, .04];
    const culm = (x, z, r, h) => { let p = V(x, k.at(x, z) - .1, z); const dx = span(-.03, .03), c = vary(green, .35), far = z < -16, step = far ? 1.2 : .62;
      for (let y = 0; y < Math.min(h, 1.3 + .42 * (6.1 - z)); y += step) { const q = p.clone().add(V(dx * (1 + y * .4), step, 0)); tube(k, p, q, r, r * .96, c, far ? 5 : 8, 0); tube(k, q.clone().add(V(0, -.035, 0)), q.clone().add(V(0, .012, 0)), r * 1.14, r * 1.14, node, far ? 5 : 8, 0); p = q;
        if (y > 2.4 && !far && rnd() < .45) { const a = rnd() * TAU, end = q.clone().add(V(Math.cos(a) * .55, .18, Math.sin(a) * .4)); tube(k, q, end, .012, .004, c, 4);
          for (let i = 0; i < 9; i++) { const o = q.clone().lerp(end, span(.3, 1.05)), tip = o.clone().add(V(span(-.28, .28), -span(.05, .26), span(-.2, .2))), m = o.clone().lerp(tip, .45).add(V(0, .045, 0)); tri(k, o, m, tip, vary(leaf, .3)); tri(k, o, tip, m.clone().add(V(0, -.085, 0)), vary(leaf, .3)); } } } };
    for (const side of [-1, 1]) { for (let z = -2.6; z > -17; z -= 1.15) culm(side * span(1.55, 2.3) + k.bend(z), z + span(-.4, .4), span(.075, .11), span(7, 9)); for (let i = 0; i < 16; i++) { const z = span(-20, -5); culm(side * span(2.6, .24 * (6.1 - z) + 1) + k.bend(z), z, span(.07, .1), span(7, 9)); } }
    for (let i = 0; i < 45; i++) { const z = span(-40, -20); culm(span(-.28, .28) * (6.1 - z), z, span(.09, .13), 11); }
    fence(k, z => k.bend(z) - 1.25, -1, -16, [.3, .24, .1], { h: .42, gap: .8, rails: [.6, .95], thick: .022 }); fence(k, z => k.bend(z) + 1.25, -2, -16, [.3, .24, .1], { h: .42, gap: .8, rails: [.6, .95], thick: .022 });
    lantern(k, 1.55, -3.2); lantern(k, -1.5, -8.5);
    undergrowth(k, 18, [.16, .32, .05]);
    canopy(k, 40, [-8, 8], [5, 9], [-20, -6], 1.2, 90, .15); canopy(k, 40, [-13, 13], [4, 13], [-42, -28], 2.6, 110, .25);
  },
  paldea(k) {
    const pine = [.035, .11, .05], wood = [.26, .11, .055];
    const scots = (x, z, h, r, leaves) => { trunk(k, x, z, r, h, { color: wood, moss: [.2, .1, .05], roots: .5, nu: 16, nv: 14 }); const y = k.at(x, z);
      for (let i = 0; i < 7; i++) { const a = i * 2.4, q = h * (.55 + .065 * i), end = V(x + Math.cos(a) * h * .14 * (1 - i * .09), y + q + .25, z + Math.sin(a) * h * .12); tube(k, V(x, y + q, z), end, r * .25, r * .08, wood); k.foliage(end, h * .11 * (1 - i * .06), leaves / 7 | 0, leaves > 900 ? .11 : .2, .42); } };
    scots(-1.75, -4.8, 4.6, .2, 1900); scots(2.2, -8, 5.4, .22, 1800); scots(-2.6, -10.5, 6, .24, 1400); scots(3, -13.5, 6, .2, 1100);
    for (const [x, z, h] of [[-6, -19, 5], [6, -20, 5.5], [-7.5, -24, 6], [7.8, -26, 6]]) fir(k, x, z, h, pine);
    for (let i = 0; i < 34; i++) { const x = span(-15, 15), z = span(-44, -33); fir(k, x, z, span(1.5, 3.2), dim(pine, 1.3)); }
    hills(k, [[-8, -54, 16, 11], [11, -56, 14, 13]], [.08, .12, .16], [.8, .85, .92], 7);
    undergrowth(k, 20, [.16, .26, .05]); log(k, V(1.3, .14, -3), V(4, .3, -4.6), .22, [.1, .16, .03]);
    stones(k, [[-1.45, -1.5, .34], [-1.9, -1, .2], [1.6, -1.7, .24], [-2.6, -8, .7], [2.4, -15, .8]], [.33, .27, .21], [.1, .17, .04]);
  },
};
FORESTS.hisui = FORESTS.sinnoh;

function lantern(k, x, z, s = 1) {
  const y = k.at(x, z) - .05, stone = [.3, .3, .27];
  k.spin(x, y, z, [[.22 * s, 0], [.2 * s, .08 * s], [.09 * s, .14 * s], [.075 * s, .72 * s], [.2 * s, .8 * s], [.2 * s, .86 * s], [0, .86 * s]], stone, -.01, 1, 1, 8);
  k.spin(x, y, z, [[.1 * s, .86 * s], [.1 * s, 1.08 * s]], [1, .55, .18], 3, 1, 1, 6);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .52; tube(k, V(x + Math.cos(a) * .12 * s, y + .86 * s, z + Math.sin(a) * .12 * s), V(x + Math.cos(a) * .12 * s, y + 1.09 * s, z + Math.sin(a) * .12 * s), .022 * s, .022 * s, stone, 5); }
  k.spin(x, y, z, [[.15 * s, 1.07 * s], [.31 * s, 1.1 * s], [.1 * s, 1.24 * s], [.05 * s, 1.26 * s], [.07 * s, 1.33 * s], [0, 1.4 * s]], stone, -.01, 1, 1, 8);
}


/* ---------- Pantano ---------- */
function reeds(k, x, z, h, base, tip, heads = 4) {
  const y = Math.max(k.at(x, z), -.14); tuft(k, x, z, h, 26, base, tip, { spread: .22, bend: .3, wide: .018, y });
  for (let i = 0; i < heads; i++) { const a = V(x + span(-.16, .16), y, z + span(-.16, .16)), b = a.clone().add(V(span(-.12, .12), h * span(.8, 1.15), span(-.06, .06))), c = b.clone().add(b.clone().sub(a).multiplyScalar(.14));
    tube(k, a, b, .009, .007, base, 4); tube(k, b, c, .028, .028, [.13, .055, .02], 8); tube(k, c, c.clone().add(V(0, h * .08, 0)), .006, .002, tip, 4); }
}
function pad(k, x, z, r, color, level, flower) {
  const a0 = rnd() * TAU, o = V(x, level + .012, z), rim = i => V(x + Math.cos(a0 + i / 14 * 5.7) * r, level + .012 + (i % 2) * .006, z + Math.sin(a0 + i / 14 * 5.7) * r), c = vary(color, .25), up = V(0, 1, .1).normalize();
  for (let i = 0; i < 14; i++) tri(k, o, rim(i), rim(i + 1), i % 2 ? c : dim(c, 1.15), -.01, up);
  if (flower) for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, d = V(Math.cos(a), 0, Math.sin(a)), side = V(-d.z, 0, d.x).multiplyScalar(r * .14), m = o.clone().addScaledVector(d, r * .24).add(V(0, r * .16, 0)); tri(k, o, m.clone().add(side), o.clone().addScaledVector(d, r * .46).add(V(0, r * .4, 0)), flower, .5); tri(k, o, o.clone().addScaledVector(d, r * .46).add(V(0, r * .4, 0)), m.clone().sub(side), dim(flower, .8), .5); }
}
function snag(k, x, z, s, wood, forks = 4) {
  const grow = (a, dir, len, r, depth) => { const b = a.clone().addScaledVector(dir, len); tube(k, a, b, r, r * .62, vary(wood), depth > 2 ? 10 : 6);
    if (depth) for (let i = 0; i < 2 + (rnd() < .4); i++) grow(a.clone().lerp(b, i ? span(.55, 1) : 1), dir.clone().add(V(span(-.9, .9), span(-.2, .7), span(-.6, .6))).normalize(), len * span(.55, .75), r * .55, depth - 1); };
  grow(V(x, Math.min(k.at(x, z), 0) - .2, z), V(span(-.2, .2), 1, span(-.1, .1)).normalize(), 1.25 * s, .13 * s, forks);
}
function marsh(k, { base, tip, wood, lily, flower, moss, pads = 110 }) {
  for (const [x, z, h] of [[-1.55, -1.5, 1.05], [1.65, -2.6, 1.25], [-2.1, -4.2, 1.35], [2.3, -5.5, 1.1], [-2.7, -8, 1.3], [1.9, -9.5, 1], [3.3, -10, 1.4], [-1.8, -12.5, 1], [-4, -13, 1.4], [3, -16, 1.2], [-3, -18, 1.2], [5, -21, 1.5], [-5.5, -23, 1.5], [1.2, -24, .9]]) reeds(k, x, z, h * 1.15, base, tip, z > -12 ? 7 : 3);
  scatter(70, [-6, 6], [-20, .5], (x, z) => Math.abs(x) > 1.5 && k.at(x, z) > -.16 && tuft(k, x, z, span(.18, .42), 14, base, tip, { spread: .16 }));
  for (const side of [-1, 1]) for (let i = 0; i < 14; i++) tuft(k, side * span(1.05, 1.9), span(-2.2, 2), span(.14, .34), 16, base, tip, { spread: .12 });
  for (let i = 0; i < 60; i++) { const x = span(-1.8, 1.8), z = span(-2.5, 2.5); if (Math.hypot(x, z) > 1.05) pebble(k, x, k.at(x, z), z, span(.025, .075), [.14, .12, .09], moss); }
  const level = -.085; for (let i = 0; i < pads; i++) { const x = span(-5, 5), z = span(-17, -1.8); if (k.at(x, z) < level - .05) pad(k, x, z, span(.11, .24), lily, level, flower && rnd() < .14 && flower); }
  snag(k, -2.35, -7.5, 1.35, wood); snag(k, 2.6, -12.5, 1.25, wood); snag(k, -3.6, -19, 1.6, wood); snag(k, 5.5, -26, 1.7, wood); snag(k, -.9, -30, 1.3, wood);
  stones(k, [[1.35, -1.1, .2], [-1.4, -2.7, .3], [2.2, -3.8, .34]], [.12, .11, .09], moss);
  for (let i = 0; i < 26; i++) { const x = span(-17, 17), z = span(-46, -34); snag(k, x, z, span(.5, 1.1), dim(wood, .7), 3); if (i % 2) k.foliage(V(x + 1, span(.6, 1.6), z), span(1, 1.8), 150, .28, .65); }
}
const MARSHES = {
  kanto: k => marsh(k, { base: [.03, .085, .015], tip: [.3, .42, .09], wood: [.12, .09, .065], lily: [.07, .2, .04], flower: [.9, .55, .62], moss: [.09, .18, .03] }),
  hisui(k) {
    marsh(k, { base: [.14, .018, .008], tip: [.72, .14, .05], wood: [.09, .045, .04], lily: [.3, .05, .025], moss: [.3, .05, .02], pads: 60 });
    for (const [x, z] of [[-2, -3], [2.5, -7], [-3, -11], [3.6, -14], [-1.9, -16]]) bush(k, x, z, .45, 650);
    scatter(90, [-6, 6], [-18, .8], (x, z) => Math.abs(x) > 1.35 && tuft(k, x, z, span(.25, .55), 14, [.16, .025, .01], [.8, .2, .06], { bend: .5 }));
    hills(k, [[-7, -52, 17, 16]], [.14, .1, .13], [.85, .82, .88], 6); hills(k, [[-12, -42, 12, 4.5], [10, -46, 14, 5]], [.2, .06, .045]);
  },
  sinnoh(k) {
    const wood = [.2, .14, .085], post = (x, z, y0, y1, r = .055) => tube(k, V(x, y0, z), V(x, y1, z), r, r * .85, wood, 8);
    marsh(k, { base: [.018, .09, .035], tip: [.22, .46, .14], wood: [.11, .095, .075], lily: [.05, .22, .07], flower: [.95, .92, .7], moss: [.08, .19, .05], pads: 150 });
    for (let i = 0; i < 40; i++) { const z = -2.2 - i * .28, x = -1.75 - .9 * ss(-4, -12, -z) - Math.max(0, i - 14) * .035; k.box(x, .13, z, .85, .05, .23, vary(wood, .3), -.01, span(-.04, .04)); if (i % 5 === 0) { post(x - .46, z, -.5, .62); post(x + .46, z, -.5, .2); if (i) tube(k, V(x - .46, .56, z), V(x - .46 + (i > 14 ? .175 : 0), .56, z + 1.4), .025, .025, wood, 6); } }
    const [x, z] = [-3.1, -15]; for (const dx of [-.9, .9]) for (const dz of [-.6, .6]) post(x + dx, z + dz, -.6, 2.5, .075);
    k.box(x, 1.15, z, 2.3, .12, 1.7, wood, -.01); k.box(x, 1.27, z, 1.9, .5, 1.3, dim(wood, 1.3), -.01); for (let dx = -1.1; dx <= 1.15; dx += .22) post(x + dx, z + .84, 1.25, 1.62, .022); tube(k, V(x - 1.14, 1.62, z + .84), V(x + 1.14, 1.62, z + .84), .035, .035, wood);
    sheet(k, 40, 8, (u, v) => V(x + (u - .5) * 2.7 * (1 - .55 * v), 2.35 + v * .75, z + 1.05 * (1 - v)), (p, n, u, v) => dim([.17, .12, .06], .5 + noise(u * 70, v * 6)));
    for (let i = 0; i < 9; i++) post(x + .7 + i * .02, z + .9 + i * .09, -.3, 1.2 - i * .15, .03);
    hills(k, [[8, -55, 16, 9], [-10, -56, 14, 11]], [.08, .14, .17], [.8, .86, .95], 7);
  },
};

/* ---------- Montaña ---------- */
/* Pared de roca escalonada: devuelve su superficie para plantar encima. */
function cliff(k, side, x0, [z0, z1], h, { rock: [a, b], cap, from = .7 }, [nu, nv] = [120, 64]) {
  const s = rnd() * 30, pos = (u, v) => {
    const z = side < 0 ? mix(z0, z1, u) : mix(z1, z0, u), top = h * (.7 + .6 * fbm(z * .23 + s, 2)) * ss(z1, z1 + 3, z) * mix(.45, 1, ss(z0, z0 - 2.5, z)), f = Math.min(v / .84, 1), y = f * top - .5;
    const q = y * 1.25 + noise(z * .5 + s, y * .4) * 1.6, step = Math.floor(q) + ss(.72, 1, q - Math.floor(q));
    const back = step * .2 + (v > .84 ? (v - .84) * 14 : 0) - (fbm(z * .9 + s, y * .8) - .5) * 1.1 - (fbm(z * 3.1, y * 2.6 + s) - .5) * .28 - Math.max(0, 1 - y * 1.6) * .25;
    return V(x0 + side * back, y + (v > .84 ? (noise(z * 2, v * 9) - .5) * .3 - (v - .84) * 1.5 : 0), z);
  };
  sheet(k, nu, nv, pos, (p, n) => { const band = noise(p.y * 3.3 + noise(p.z * .3, s) * 1.2, s), c = dim(lerp(a, b, ss(.35, .68, band)), .5 + fbm(p.z * 2.2, p.y * 3 + p.x) * .95);
    return cap ? lerp(c, dim(cap, .8 + .4 * noise(p.x * 5, p.z * 5)), ss(from - .15, from + .12, n.y + (noise(p.x * 2.5, p.z * 2.5) - .5) * .5)) : c; });
  return pos;
}
const gorge = (k, look, decorate) => {
  const left = cliff(k, -1, -1.6, [-.5, -23], 5.6, look, [80, 40]), right = cliff(k, 1, 1.75, [-3, -18], 2.7, look, [56, 30]);
  for (const [x, z, r] of [[-1.55, -2.6, .34], [-1.75, -1.6, .2], [1.6, -3, .42], [1.95, -2.2, .2], [-1.75, -6.4, .5], [2, -9, .6], [-1.95, -13, .55], [2.6, -19, .9], [-2.7, -24, 1.1]]) rock(k, x + k.bend(z) * .4, k.at(x, z) + r * .25, z, [r, r * .75, r * .9], look.rock[0], { cap: look.cap });
  for (let i = 0; i < 90; i++) { const x = k.bend(-i / 6) + span(-1.6, 1.8), z = span(-16, .5); if (Math.abs(x) > .9) pebble(k, x, k.at(x, z), z, span(.04, .1), look.rock[1]); }
  decorate?.(left, right);
};
const ledges = (pos, n, fn) => { for (let i = 0; i < n; i++) { const p = pos(span(.05, .9), rnd() < .5 ? span(.83, .9) : span(.15, .75)); fn(p); } };
const sprout = (k, p, h, blades, base, tip) => tuft(k, p.x, p.z, h, blades, base, tip, { y: p.y, spread: .1, wide: .014, bend: .5 });

const PEAKS = {
  kanto(k) {
    const look = { rock: [[.2, .125, .07], [.34, .24, .14]], cap: [.09, .2, .025] };
    gorge(k, look, (l, r) => { for (const pos of [l, r]) ledges(pos, 90, p => sprout(k, p, span(.12, .3), 10, [.03, .09, .01], [.3, .48, .08])); });
    const X = -1.2, Z = -13, y = k.at(X, Z) - .2, wood = [.17, .09, .045];
    rock(k, X - 1.2, y + 1.8, Z - 2.4, [3.6, 3.8, 2], look.rock[0], { nu: 48, nv: 30, rough: .55, cap: look.cap });
    sheet(k, 28, 6, (u, v) => { const a = u * Math.PI; return V(X - Math.cos(a) * 1.3 * v, y + Math.sin(a) * 2.5 * v, Z + .05); }, [.006, .004, .003], 0);
    for (let i = 0; i <= 20; i++) { const a = i / 20 * Math.PI; const r = span(.2, .34); rock(k, X - Math.cos(a) * 1.5, y + Math.sin(a) * 2.72, Z + span(0, .25), [r, r * .8, .3], vary([.24, .17, .1], .4), { nu: 10, nv: 8, rough: .8 }); }
    for (const dx of [-1.12, 1.12]) tube(k, V(X + dx, y, Z + .2), V(X + dx, y + 1.85, Z + .2), .1, .09, wood); tube(k, V(X - 1.35, y + 1.85, Z + .22), V(X + 1.35, y + 1.9, Z + .22), .11, .11, wood);
    for (const dx of [-.28, .28]) tube(k, V(X + dx, y + .22, Z + .2), V(k.bend(-8) * .5 + dx, k.at(0, -9) + .02, -9), .018, .018, [.2, .18, .17], 5);
    for (const [x, z, h] of [[-4.5, -26, 3.5], [3.6, -22, 2.2]]) fir(k, x, z, h, [.03, .1, .035]);
    hills(k, [[5, -55, 17, 10], [-11, -52, 14, 13]], [.14, .13, .14]);
  },
  galar(k) {
    const granite = [[.13, .125, .14], [.3, .26, .27]], heather = (x, z, y, h = span(.14, .3)) => { tuft(k, x, z, h, 9, [.035, .075, .03], [.1, .17, .07], { y, spread: .13, bend: .4 }); tuft(k, x, z, h * 1.2, 7, [.08, .06, .05], vary([.5, .12, .5], .3), { y, spread: .12, wide: .013 }); };
    gorge(k, { rock: granite, cap: [.11, .14, .04] }, (l, r) => { for (const pos of [l, r]) ledges(pos, 55, p => heather(p.x, p.z, p.y)); });
    scatter(100, [-3, 3], [-18, .5], (x, z) => Math.abs(x - k.bend(z)) > 1.05 && Math.abs(x) < 2.6 && heather(x, z, k.at(x, z)));
    wall(k, [-1.6, -17], [1.2, -21], 3, [.22, .21, .22], null, .2);
    hills(k, [[-6, -45, 15, 8], [11, -52, 14, 8]], p => noise(p.x * .5, p.y + p.z * .4) > .52 ? [.19, .07, .17] : [.08, .13, .06]); hills(k, [[1, -58, 19, 14]], [.09, .11, .17]);
  },
  sinnoh(k) {
    const snow = [.8, .85, .95];
    gorge(k, { rock: [[.07, .08, .11], [.19, .2, .25]], cap: snow, from: .55 }, (l, r) => { for (const pos of [l, r]) ledges(pos, 40, p => sprout(k, p, span(.1, .24), 8, [.1, .08, .04], [.5, .4, .2])); });
    hills(k, [[-2.5, -46, 18, 20]], [.05, .06, .12], snow, 8); hills(k, [[11, -44, 11, 6], [-15, -42, 10, 8]], [.07, .09, .14], snow, 4);
    for (const [x, z, h] of [[-2.1, -23, 3], [-3.6, -27, 4], [2.3, -24, 2.2], [-.9, -30, 2.4]]) fir(k, x, z, h, [.025, .07, .055], { snow });
  },
  paldea(k) {
    gorge(k, { rock: [[.36, .09, .03], [.72, .34, .12]], cap: [.6, .28, .1] }, (l, r) => { for (const pos of [l, r]) ledges(pos, 45, p => sprout(k, p, span(.12, .28), 12, [.14, .12, .04], [.52, .44, .2])); });
    for (const [x, z, h, r] of [[-1.2, -27, 6.5, .9], [-4, -34, 8.5, 1.3], [1.4, -44, 5, 1.6]]) { const y = k.at(x, z) - .5;
      sheet(k, 44, 60, (u, v) => { const yy = v * h, q = r * (1.25 - .55 * v + .3 * noise(yy * 1.7, x) + .25 * (fbm(u * 16, yy) - .5)) * (v > .97 ? 1 - (v - .97) * 30 : 1); return around(u, q * (.7 + .6 * noise(u * 9 + x, yy * .6)), y + yy, { x: x + noise(yy * .5, z) * .5 - .25, z }); }, p => dim(lerp([.34, .08, .028], [.75, .38, .14], ss(.35, .65, noise(p.y * 2.6, x))), .6 + .8 * fbm(p.x * 3, p.y * 4)), -.01, true); }
  },
  noroteo(k) {
    const look = { rock: [[.09, .085, .08], [.2, .18, .15]], cap: [.06, .14, .025] };
    gorge(k, look, (l, r) => { for (const pos of [l, r]) { ledges(pos, 50, p => sprout(k, p, span(.12, .3), 11, [.02, .07, .01], [.2, .36, .07])); for (let i = 0; i < 9; i++) { const p = pos(span(.1, .8), .86); k.foliage(p.add(V(0, .45, 0)), span(.45, .7), 420, .08, .7); } } });
    for (const [x, z] of [[-1.3, -3.4], [1.4, -5.6], [-1.35, -9], [1.3, -13]]) lantern(k, x + k.bend(z) * .7, z);
    for (let i = 0; i < 14; i++) { const z = -13 - i * .45; k.box(k.bend(z), k.at(k.bend(z), z) - .08, z, 1.7, .14, .4, vary([.25, .23, .2]), -.01); }
    const Z = -20, X = k.bend(Z), y = k.at(X, Z) - .1, red = [.55, .045, .02];
    for (const dx of [-1.15, 1.15]) tube(k, V(X + dx, y, Z), V(X + dx * .9, y + 2.75, Z), .14, .12, red, 14);
    tube(k, V(X - 1.3, y + 2.15, Z), V(X + 1.3, y + 2.15, Z), .08, .08, red); sheet(k, 24, 2, (u, v) => V(X + (u - .5) * 3.3, y + 2.68 + v * .22 + Math.abs(u - .5) ** 2 * 1.3, Z + .15), red, 0); tube(k, V(X - 1.7, y + 3.25, Z), V(X, y + 2.93, Z), .08, .07, [.04, .03, .03]); tube(k, V(X, y + 2.93, Z), V(X + 1.7, y + 3.25, Z), .07, .08, [.04, .03, .03]);
    hills(k, [[-8, -48, 14, 12], [9, -55, 15, 9]], [.07, .08, .14]);
  },
};
PEAKS.hisui = PEAKS.sinnoh;

const DAY = { sun: [-.13, .165, -1], light: 'ffd39a', power: 2, zenith: '1a5cb0', horizon: '86aed2', fog: '8fa9bd', ambient: '93b0d8', grass: '3c7424', tip: 'a3b646', ground: '33401a', leaf: '2f5e24', leafTip: '86a640' };
export const campo = {
  ...DAY, relief: [1, .6], path: [1.1, .2], bare: [.38, .22, .11], turf: [.62, .5, .45], bloom: .72, far: 'hills', rocks: [[.04, .13, .05], [.11, .24, .07]], landmark: true,
  build(k, region) { (FIELDS[region] ?? FIELDS.kanto)(k); },
  regions: {
    galar: { light: 'e6e2d2', power: 1.55, zenith: '41618a', horizon: 'a9bcc4', fog: '8ca0a6', ambient: '9bb4c4', grass: '1f6a2c', tip: '6fa445', ground: '1c3418', bare: [.14, .09, .055], turf: [.55, .6, .4], bloom: .4, far: 'fields', mist: .22, relief: [1.2, 1.3] },
    hisui: { light: 'ffd9a0', zenith: '4a76a8', horizon: 'dccfb4', fog: 'bdb59f', ambient: 'a8b0bc', grass: '9a8438', tip: 'e8d08a', ground: '6e5a2c', leaf: '45552a', leafTip: '9a9a50', path: null, turf: [.72, .4, .4], bloom: .2, petals: [[.95, .9, .75], [.8, .6, .9]], far: 'none' },
    sinnoh: { sun: [-.13, .2, -1], light: 'fff0d0', power: 1.8, zenith: '1466c0', horizon: 'a8d4ee', fog: '9cc0d8', ambient: '94bcf0', grass: '2a7a48', tip: '8cc86a', ground: '1e4028', leaf: '1c5038', leafTip: '5a9a6a', bloom: .85, petals: [[.95, .97, 1], [.5, .62, 1]], far: 'none' },
    paldea: { light: 'ffc484', zenith: '2668ae', horizon: 'e0b890', fog: 'c4a084', ambient: '98949c', grass: '8a7434', tip: 'dcb86a', ground: '7a4c26', bare: [.58, .36, .18], leaf: '50664a', leafTip: 'a8b890', turf: [.7, .15, .5], bloom: .45, petals: [[.85, .08, .03], [.95, .35, .02]], far: 'mesas' },
    noroteo: { sun: [-.1, .14, -1], light: 'ffb47a', zenith: '34508e', horizon: 'e8a890', fog: 'a894a4', ambient: '949cd0', grass: '2c6a24', tip: '9cc050', ground: '2a3a18', path: [0, .1], bare: [.26, .16, .08], relief: [.08, 0], basin: [2.4, 4, .65, 0], water: { level: -.34, color: [.07, .1, .07] }, turf: [.55, .5, .45], bloom: .2, far: 'none', mist: .18 },
    arandano: { sun: [-.16, .22, -1], light: 'ffdcb4', power: 1.9, zenith: '0e7a96', horizon: 'f0bcc4', fog: 'c4a8b8', ambient: '8cc4d0', grass: 'a48424', tip: 'f0c850', ground: '8a4a20', bare: [.55, .24, .1], leaf: '3a6420', leafTip: 'a4b838', relief: [.7, .1], turf: [.75, .25, .45], bloom: 0, far: 'none', drift: [-.12, 0, 1.2], mote: [.5, .9, 1] },
    kalos: { sun: [-.11, .13, -1], light: 'ffc090', zenith: '35589c', horizon: 'e8b4b0', fog: 'b098b4', ambient: '98a0e0', grass: '2e6428', tip: '8cae4a', ground: '4a3420', leaf: '1e4a28', leafTip: '6a9a48', path: [0, .1], bare: [.55, .4, .26], relief: [.35, .5], turf: [.3, .3, .55], bloom: .15, far: 'hills', rocks: [[.1, .08, .18], [.16, .2, .14]] },
  },
};

const WOOD = { sun: [-.13, .2, -1], light: 'ffe2a0', power: 2, zenith: '12301c', horizon: 'b4d88a', fog: '5a7c4c', ambient: '78a488', grass: '24561a', tip: '82b436', ground: '17240c', leaf: '1c4614', leafTip: '8cc636' };
export const bosque = {
  ...WOOD, relief: [.9, .5], path: [.7, .22], bare: [.2, .12, .06], moss: [.05, .12, .015], turf: [.5, .35, .45], bloom: .12, far: 'hills', rocks: [[.015, .06, .025], [.04, .12, .04]], haze: 1.7, mist: .12, mote: [1, .92, .55], crowd: 330,
  build(k, region) { (FORESTS[region] ?? FORESTS.kanto)(k); },
  regions: {
    galar: { sun: [-.13, .3, -1], light: '8c7cff', power: .7, zenith: '0a0620', horizon: '1c5066', fog: '162a44', ambient: '6a62c0', grass: '0c3438', tip: '2a9c90', ground: '080e1c', leaf: '0c2030', leafTip: '1c6470', bare: [.06, .045, .1], moss: [.02, .12, .12], bloom: .45, petals: [[.3, 1, .9], [.8, .4, 1]], far: 'none', stars: .55, mist: .45, mote: [.45, 1, .9], drift: [-.08, 0, 1.3], crowd: 500 },
    sinnoh: { light: 'dce8d8', power: 1.5, zenith: '1c3438', horizon: 'b4ccc0', fog: '6c8a84', ambient: '8cacb4', grass: '2c5034', tip: '7ca46c', ground: '1c2618', leaf: '1e3a26', leafTip: '6c9458', bare: [.15, .12, .08], mist: .75, bloom: 0, mote: [.8, .9, .85] },
    hisui: { light: 'f0dcb0', power: 1.6, zenith: '283828', horizon: 'c8c49c', fog: '7c846a', ambient: '98a494', grass: '50582a', tip: 'b4a860', ground: '2c2614', leaf: '34401c', leafTip: '9c9c48', bare: [.2, .14, .07], mist: .65, bloom: 0 },
    kalos: { light: 'fff0c0', power: 2, zenith: '3c7890', horizon: 'e4f0b8', fog: 'a0bc8c', ambient: 'a4c4bc', grass: '447e1e', tip: 'bcdc50', ground: '3c4a16', leaf: '447a14', leafTip: 'd0e848', bare: [.4, .27, .13], turf: [.5, .5, .4], bloom: .7, haze: 1.3, mist: .08, petals: [[1, .97, .85], [.6, .5, 1]] },
    noroteo: { light: 'ffe4a8', zenith: '2c5034', horizon: 'd8e8a0', fog: '7c9c58', ambient: '94b890', grass: '386820', tip: 'a4c448', ground: '2c3010', leaf: '386414', leafTip: 'b8d840', bare: [.38, .27, .13], turf: [.35, .3, .5], bloom: 0, far: 'none', lampPower: .25, lamps: [[1.55, .9, -3.2], [-1.5, .9, -8.5]] },
    paldea: { sun: [-.12, .15, -1], light: 'ffd090', zenith: '2464a4', horizon: 'd8d4c0', fog: '8ca4a0', ambient: '90acc0', grass: '41641e', tip: 'b4b450', ground: '332a14', bare: [.34, .2, .1], basin: [7, 12, 1.8, 0], water: { level: -.45, color: [.015, .14, .22] }, haze: 1, mist: .08, bloom: .25, far: 'none', relief: [.9, 0] },
  },
};

export const pantano = {
  ...DAY, sun: [-.13, .15, -1], light: 'f0d8a0', power: 1.7, zenith: '33526a', horizon: 'b8bc94', fog: '7c8c74', ambient: '88a4a4', grass: '38601c', tip: 'a8b448', ground: '3c3218', leaf: '24401c', leafTip: '78903c',
  relief: [1.1, 0], basin: [.2, 4.5, .45, 0], water: { level: -.085, color: [.035, .065, .03] }, bare: [.17, .12, .06], moss: [.08, .15, .03], turf: [.34, .12, .58], far: 'hills', rocks: [[.03, .06, .035], [.07, .11, .06]], mist: .45, haze: 1.4, mote: [.85, .95, .6], crowd: 260,
  build(k, region) { (MARSHES[region] ?? MARSHES.kanto)(k); },
  regions: {
    hisui: { light: 'ffc090', zenith: '4c4470', horizon: 'e8a894', fog: 'ac7c78', ambient: 'b094ac', grass: '7c2414', tip: 'd8602c', ground: '5c2010', bare: [.3, .08, .035], moss: [.34, .055, .02], water: { level: -.085, color: [.14, .03, .02] }, leaf: '7a2414', leafTip: 'd4642c', far: 'none', mist: .3, haze: 1, mote: [1, .65, .4] },
    sinnoh: { sun: [-.13, .2, -1], light: 'f4f0d4', power: 1.7, zenith: '2466a0', horizon: 'bcd8d8', fog: '8cacac', ambient: '94bcd8', grass: '24603a', tip: '84b458', water: { level: -.085, color: [.02, .085, .075] }, far: 'none', mist: .3, haze: 1 },
    galar: { light: 'dce0d8', power: 1.3, zenith: '34465c', horizon: 'a4b0ac', fog: '748680', mist: .8 },
  },
};

export const montana = {
  ...DAY, sun: [-.13, .19, -1], light: 'ffd8a0', fog: '93a8bc', grass: '4a6a22', tip: 'b8b058', ground: '4a3820', relief: [.8, 1.6], path: [.6, .2], bare: [.34, .23, .13], moss: [.2, .17, .09], turf: [.4, .15, .55], rough: .8, bloom: .2, far: 'none', landmark: true,
  build(k, region) { (PEAKS[region] ?? PEAKS.kanto)(k); },
  regions: {
    galar: { light: 'e8e0d4', power: 1.5, zenith: '39547a', horizon: 'b4b8c8', fog: '8c94a8', ambient: '9cacc8', grass: '3a5424', tip: '948c5c', ground: '2a2618', bare: [.16, .12, .09], mist: .15, petals: [[.6, .25, .7], [.85, .5, .85]], bloom: .5 },
    sinnoh: { haze: .5, sun: [-.14, .2, -1], light: 'fff0d8', power: 1.8, zenith: '0e4c9c', horizon: '9cc4e8', fog: '92b0d0', ambient: '90b4f0', grass: '6c6438', tip: 'c4b47c', ground: 'b4c0d4', bare: [.42, .45, .52], moss: [.75, .8, .9], turf: [.3, .1, .7], bloom: 0, drift: [.55, .35, 1.3], mote: [.9, .95, 1], crowd: 650 },
    hisui: { haze: .5, sun: [-.14, .17, -1], light: 'ffdcc0', zenith: '38548c', horizon: 'd4b8c0', fog: 'a8a0b4', ambient: '98a4d0', grass: '7c6430', tip: 'd0b470', ground: 'a8acc0', bare: [.4, .38, .42], moss: [.72, .74, .84], turf: [.35, .1, .65], bloom: 0, drift: [.55, .7, 1.3], mote: [.9, .93, 1], crowd: 800 },
    paldea: { light: 'ffc080', zenith: '1c5ca8', horizon: 'e4b894', fog: 'c49478', ambient: '9c94ac', grass: '8c7030', tip: 'd4b060', ground: '7c3818', bare: [.6, .26, .1], moss: [.4, .14, .05], far: 'mesas', bloom: 0, mote: [1, .7, .45] },
    noroteo: { sun: [-.12, .15, -1], light: 'ff9c6c', power: 1.5, zenith: '141c4c', horizon: 'd87c80', fog: '625478', ambient: '6c74bc', grass: '26481c', tip: '80903c', ground: '1c2010', leaf: '6c1808', leafTip: 'ec6420', stars: .45, lampPower: .28, lamps: [[-1.74, .9, -3.4], [1.02, .9, -5.6], [-1.96, .9, -9]], bare: [.25, .17, .11], bloom: 0 },
  },
};
