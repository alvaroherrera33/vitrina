// Cueva, volcán, ruinas, interior y dimensión.
import { Color, Euler, Matrix4 } from './vendor/three.js';
import { V, UP, mix, noise, rnd, span, ss } from './kit.js';

/* ---------- Taller: superficies con color por vértice ---------- */
const TAU = Math.PI * 2;
const rgb = hex => new Color('#' + hex).toArray();
const tint = (c, s) => c.map(v => v * s), blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
const n3 = (p, f) => (noise(p.x * f + p.z * f * .71 + 3, p.y * f) + noise(p.y * f + 31, p.z * f - p.x * f * .43)) / 2;
const fbm = (p, f) => (n3(p, f) + .5 * n3(p, f * 2.3) + .25 * n3(p, f * 5.1)) / 1.75;
const flat = (color, a = -.01) => () => [...color, a];

function tri(k, pts, cols, inside) {
  const n = pts[1].clone().sub(pts[0]).cross(pts[2].clone().sub(pts[0])).normalize();
  if (inside && n.dot(pts[0].clone().sub(inside)) < 0) n.negate();
  pts.forEach((p, i) => { k.p.push(p.x, p.y, p.z); k.n.push(n.x, n.y, n.z); k.c.push(...cols[i]); });
}
const quad = (k, [a, b, c, d], paint, inside) => { const n = b.clone().sub(a).cross(d.clone().sub(a)).normalize(), col = [a, b, c, d].map(p => paint(p, n)); tri(k, [a, b, c], [col[0], col[1], col[2]], inside); tri(k, [a, c, d], [col[0], col[2], col[3]], inside); };

// Malla paramétrica; facet mezcla la normal suave con la de la cara (roca tallada sin verse poligonal).
function surface(k, nu, nv, at, paint, { flip = false, facet = 0 } = {}) {
  const P = [], N = [], faces = [], row = nu + 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(at(i / nu, j / nv)); N.push(V(0, 0, 0)); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * row + i; for (const t of [[a, a + 1, a + row], [a + 1, a + row + 1, a + row]]) { const n = P[t[1]].clone().sub(P[t[0]]).cross(P[t[2]].clone().sub(P[t[0]])); if (flip) n.negate(); for (const q of t) N[q].add(n); faces.push([t, n.normalize()]); } }
  for (let j = 0; j <= nv; j++) { const a = j * row, b = a + nu; if (P[a].distanceToSquared(P[b]) < 1e-6) { N[a].add(N[b]); N[b].copy(N[a]); } }
  const C = N.map((n, i) => paint(P[i], n.normalize(), (i % row) / nu, (i / row | 0) / nv));
  for (const [t, f] of faces) for (const q of t) { const p = P[q], n = facet ? N[q].clone().lerp(f, facet) : N[q]; k.p.push(p.x, p.y, p.z); k.n.push(n.x, n.y, n.z); k.c.push(...C[q]); }
}

function rock(k, c, [rx, ry, rz], paint, { rough = .45, nu = 20, nv = 13, facet = .55 } = {}) {
  const off = V(span(0, 40), span(0, 40), span(0, 40));
  surface(k, nu, nv, (u, v) => { const a = u * TAU, b = (v - .5) * Math.PI, d = V(Math.cos(a) * Math.cos(b), Math.sin(b), -Math.sin(a) * Math.cos(b)), q = d.clone().add(off);
    const s = 1 + rough * ((fbm(q, 1.6) - .5) * 2.4 - Math.abs(n3(q, 3.7) - .5) * .7); return V(c.x + d.x * rx * s, c.y + d.y * ry * s, c.z + d.z * rz * s); }, paint, { facet });
}

// Sólido de revolución entre dos puntos: estalactitas, columnas, tubos, troncos.
function tube(k, a, b, radius, paint, { nu = 14, nv = 8, facet = 0 } = {}) {
  const axis = b.clone().sub(a), e1 = axis.clone().cross(Math.abs(axis.y) < .9 * axis.length() ? UP : V(1, 0, 0)).normalize(), e2 = axis.clone().cross(e1).normalize();
  surface(k, nu, nv, (u, v) => { const t = u * TAU, r = radius(v, t); return a.clone().addScaledVector(axis, v).addScaledVector(e1, Math.cos(t) * r).addScaledVector(e2, Math.sin(t) * r); }, paint, { facet });
}
const spike = (k, a, b, r, paint, o = {}) => { const s = span(0, 9); tube(k, a, b, (v, t) => v > .99 ? 0 : r * ((1 - v) ** 1.35 + .03) * (.75 + .5 * noise(Math.cos(t) * 2 + s, v * 7 + Math.sin(t) * 2)), paint, { nu: 12, nv: 10, facet: .35, ...o }); };
const cylinder = (k, a, b, r, paint, o = {}) => tube(k, a, b, v => v === 0 || v === 1 ? 0 : r, paint, { nu: 20, nv: 6, ...o });
const line = (k, pts, r, color, a = 0, sides = 6) => pts.slice(1).forEach((p, i) => k.bar(pts[i], p, r, r, color, a, sides));

// Sillar achaflanado.
function block(k, [x, y, z], [w, h, d], paint, { ry = 0, rx = 0, rz = 0, bevel = .05, wear = 0 } = {}) {
  const m = new Matrix4().makeRotationFromEuler(new Euler(rx, ry, rz)).setPosition(x, y + h / 2, z), half = [w / 2, h / 2, d / 2], b = Math.min(bevel, w / 3, h / 3, d / 3), inside = V(x, y + h / 2, z), corner = new Map();
  for (let i = 0; i < 8; i++) { const s = [0, 1, 2].map(q => i >> q & 1 ? 1 : -1), j = s.map(() => span(-wear, wear)); corner.set(i, [0, 1, 2].map(keep => V(...[0, 1, 2].map(q => s[q] * (half[q] - (q === keep ? 0 : b)) + j[q])).applyMatrix4(m))); }
  const P = (i, face) => corner.get(i)[face];
  for (let q = 0; q < 3; q++) for (const side of [0, 1]) { const [u, v] = [0, 1, 2].filter(a => a !== q), id = (a, c) => side << q | a << u | c << v; quad(k, [P(id(0, 0), q), P(id(1, 0), q), P(id(1, 1), q), P(id(0, 1), q)], paint, inside); }
  for (let q = 0; q < 3; q++) { const [u, v] = [0, 1, 2].filter(a => a !== q); for (const a of [0, 1]) for (const c of [0, 1]) { const i = a << u | c << v, j = i | 1 << q; quad(k, [P(i, u), P(j, u), P(j, v), P(i, v)], paint, inside); } }
  for (let i = 0; i < 8; i++) { const pts = corner.get(i); tri(k, pts, pts.map(p => paint(p, p.clone().sub(inside).normalize())), inside); }
}

function crystal(k, base, dir, len, r, color, glow = 1.2) {
  const axis = dir.clone().normalize(), e1 = axis.clone().cross(Math.abs(axis.y) < .9 ? UP : V(1, 0, 0)).normalize(), e2 = axis.clone().cross(e1), twist = span(0, 6);
  const ring = (h, w) => Array.from({ length: 6 }, (_, i) => base.clone().addScaledVector(axis, h * len).addScaledVector(e1, Math.cos(twist + i / 6 * TAU) * r * w).addScaledVector(e2, Math.sin(twist + i / 6 * TAU) * r * w));
  const low = ring(0, .7), high = ring(span(.68, .8), 1), tip = base.clone().addScaledVector(axis, len), mid = base.clone().addScaledVector(axis, len * .5);
  for (let i = 0; i < 6; i++) { const j = (i + 1) % 6, s = [1.25, .3, .75, .18, 1, .5][i], c = g => [...blend(tint(color, s), [1, 1, 1], g > 1.4 ? .2 : 0), glow * g];
    tri(k, [low[i], low[j], high[j]], [c(.08), c(.08), c(.8)], mid); tri(k, [low[i], high[j], high[i]], [c(.08), c(.8), c(.8)], mid); tri(k, [high[i], high[j], tip], [c(.8), c(.8), c(1.8)], mid); }
}
function cluster(k, base, dir, size, color, glow, count = 7) {
  for (let i = 0; i < count; i++) { const lean = V(span(-.8, .8), span(-.5, .8), span(-.8, .8)).multiplyScalar(i ? 1 : .2), big = i ? span(.28, .7) : 1; crystal(k, base.clone().add(V(span(-.2, .2), span(-.05, .05), span(-.2, .2)).multiplyScalar(size)), dir.clone().normalize().add(lean), size * big, size * big * .13, color, glow); }
}

// Malla suave con musgo o nieve en lo que mira arriba.
const weathered = (stone, moss, amount = .5, a = -.01) => (p, n) => [...blend(tint(stone, .72 + .56 * fbm(p, 1.3)), moss, ss(.62, .25, fbm(p, 2.1) * 1.2 - n.y * amount)), a];
const ribbon = (k, path, width, paint, steps = 60) => surface(k, 2, steps, (u, v) => { const p = path(v), t = path(Math.min(v + .01, 1)).sub(path(Math.max(v - .01, 0))), side = t.cross(V(0, 0, 1)).normalize(); return p.addScaledVector(side, (u - .5) * width(v)); }, paint);
const disc = (k, c, rx, ry, paint, nu = 48, nv = 6) => surface(k, nu, nv, (u, v) => V(c.x + Math.cos(u * TAU) * rx * v, c.y + Math.sin(u * TAU) * ry * v, c.z), paint);

/* ---------- Cueva ---------- */
const CAVES = {
  kanto: { rock: '6d6a78', band: '453f52', gems: ['2f8cff', '58c8ff'], exit: 'a8d8ff' },
  galar: { rock: '5d5148', band: '392f2c', gems: ['ff3f9a', '30e0ff', 'ffc63a', '6dff62', 'a65cff'], exit: 'ffe0b0', columns: 0, extra: mine },
  sinnoh: { rock: '5b5f80', band: '34365a', gems: ['4a66ff', '9b5cff'], exit: 'c4ccff', columns: 7 },
  hisui: { rock: '57606e', band: '30364a', gems: ['5468ff', 'a060ff'], exit: 'd6e4ff', columns: 6 },
  paldea: { rock: 'a8743f', band: '6b4128', gems: ['8ff4ff', 'ff9ae8', 'fff0a0', 'b4a0ff', 'a0ffc8'], exit: 'ffffff', big: 1.5 },
  noroteo: { rock: '7c5440', band: '472c24', gems: ['66f0a0', '2fd0a8'], exit: 'ffc890', extra: ogre },
  arandano: { rock: '40607a', band: '223a52', gems: ['18e8e0', '40a8ff'], exit: 'b0fff4', big: 1.4 },
  kalos: { rock: '7a8298', band: '454c68', gems: ['c8f4ff', 'ffd0ee', 'b8c4ff'], exit: 'eaf6ff', big: 1.3, extra: mirrors },
};
const vaultWidth = z => mix(mix(2.7, 4.3, ss(-6, -17, z)), 3.6, ss(-20, -28, z)), vaultHeight = z => mix(4.3, 6.4, ss(-6, -22, z)), vaultMid = z => .5 * Math.sin(z * .23) * ss(-3, -12, z);
const roofAt = (x, z) => vaultHeight(z) * Math.sqrt(Math.max(1 - ((x - vaultMid(z)) / vaultWidth(z)) ** 2, .08));

function buildCave(k, region) {
  const style = CAVES[region] ?? CAVES.kanto, stone = rgb(style.rock), band = rgb(style.band), gems = style.gems.map(rgb), exit = rgb(style.exit), big = style.big ?? 1;
  const gem = i => gems[i % gems.length];
  const floor = (x, z, up = 0) => V(x, k.at(x, z) + up, z);
  const spots = [[floor(-1.55, -2.6), V(.25, 1, .2), .95], [floor(1.75, -5), V(-.3, 1, .25), 1.25], [V(-2.55, 2.1, -7.2), V(1, .55, .3), 1.1], [V(2.75, 2.9, -10), V(-1, .2, .4), 1.25], [floor(-2.5, -11.5), V(.3, 1, .2), 1.8], [floor(3.1, -16), V(-.45, 1, .2), 2.2],
    [V(-1.5, roofAt(-1.5, -9.5) + .1, -9.5), V(.2, -1, .2), 1], [V(1.1, roofAt(1.1, -15) + .2, -15), V(-.15, -1, .1), 1.3], [V(-3.9, 3, -19), V(1, .1, .3), 1.8], [floor(-2.8, -23), V(.2, 1, 0), 2.4]];
  const glows = [...spots.map(([p, d, s], i) => [p.clone().addScaledVector(d.clone().normalize(), s * .4), gem(i), 1.1 + s * 1.1 * big]), [V(1.6, 3.6, -29), tint(exit, .7), 15], [V(-1.2, 4.6, -7), tint(gem(0), .5), 3.6], [V(1.4, 4.8, -12), tint(gem(1), .6), 4.2], [V(-1.8, 5, -18), tint(gem(2), .7), 5]];
  const lit = (p, albedo) => { const c = [...albedo]; for (const [q, color, reach] of glows) { const f = 1 - p.distanceTo(q) / reach; if (f > 0) for (let i = 0; i < 3; i++) c[i] += color[i] * f * f * 1.1; } return c; };
  const paint = p => [...lit(p, tint(blend(stone, band, ss(.42, .58, noise(p.y * 2.3 + noise(p.x * .7, p.z * .7) * 2, p.z * .08))), (.7 + .9 * fbm(p, 1.1)) * (1 + .5 * ss(1.5, 5, p.y)))), -.01];

  surface(k, 64, 70, (u, v) => { const z = mix(7, -29, v), a = mix(-.25, Math.PI + .25, u), x = -Math.cos(a) * vaultWidth(z), y = Math.sin(a) * vaultHeight(z), q = V(x, y, z);
    const s = 1 + (fbm(q, .65) - .5) * .75 - Math.abs(n3(q, 1.5) - .5) * .3; return V(vaultMid(z) + x * s, y * s, z); }, paint, { flip: true, facet: .5 });
  const hole = a => 2.1 * (.75 + .6 * noise(Math.cos(a) * 1.8 + 5, Math.sin(a) * 1.8));
  surface(k, 56, 8, (u, v) => { const a = u * TAU, r = mix(hole(a), 11, v * v); return V(1.6 + Math.cos(a) * r, 3.5 + Math.sin(a) * r, -28.6 - (1 - v) * 1.6 + (noise(a * 3, v * 8) - .5) * 1.4 * v); }, paint, { facet: .7 });
  disc(k, V(1.6, 3.5, -31), 3.6, 3.6, p => { const d = Math.hypot(p.x - 1.6, p.y - 3.5) / 3.6; return [...tint(exit, mix(.85, .2, d) * (.6 + .8 * fbm(p, .9))), 1.15]; }, 40, 10);

  for (const [x, z, len, r] of [[-1.25, -3.6, 1.15, .24], [-.75, -4.4, .6, .14], [1.5, -3.2, .85, .2], [1.95, -4.2, 1.4, .3], [-1.9, -6, 1.7, .36], [.35, -7.5, .8, .2], [.9, -8.2, 1.3, .26], [-.6, -11, 1.2, .3], [2, -12.5, 2, .45], [-2.4, -14, 2.3, .5], [.2, -17, 1.5, .34], [-1.4, -20, 2, .45], [3, -21, 2.6, .6]]) {
    const y = roofAt(x, z) + .35; spike(k, V(x, y, z), V(x + span(-.1, .1), y - len - .35, z), r, paint);
    for (let i = 0; i < 2; i++) { const dx = span(-.5, .5), dz = span(-.5, .5), yy = roofAt(x + dx, z + dz) + .3; spike(k, V(x + dx, yy, z + dz), V(x + dx, yy - len * span(.3, .6), z + dz), r * .5, paint, { nu: 7, nv: 5 }); }
  }
  for (const [x, z, len, r] of [[-2, -4.6, 1.5, .38], [2.2, -7, 1.2, .34], [-1.55, -8.5, .7, .24], [2.5, -12, 2.3, .55], [-3, -16, 2.8, .6], [1.9, -20, 1.6, .5], [-1.7, -25, 2.2, .55], [3.4, -25, 3, .7]]) spike(k, floor(x, z, -.25), floor(x + span(-.12, .12), z, len), r, paint);
  for (const [x, z, r] of [[-1.95, -7, .3], [2.25, -9.6, .36], [-2.5, -13, .45], [2.7, -17, .5], [-2.2, -21, .55], [1.3, -24, .45], [-.7, -26, .5]].slice(0, style.columns ?? 3)) {
    const y = k.at(x, z) - .3, h = roofAt(x, z) + .6 - y; tube(k, V(x, y, z), V(x, y + h, z), (v, t) => r * (.55 + 1.3 * Math.abs(v - .52) ** 2.2 * 2.2) * (.82 + .36 * noise(t * 2.5 + z, v * 9)) * (region === 'sinnoh' || region === 'hisui' ? 1 + .09 * Math.cos(t * 7) : 1), paint, { nu: 18, nv: 16, facet: .5 });
  }
  for (const [x, z, r] of [[-1.3, -.7, .2], [-1.65, 0, .32], [1.45, -1.4, .26], [1.3, .6, .13], [-1.15, -2, .14], [1.9, -2.6, .45], [-2.3, -3.4, .55], [-.8, 2.7, .24], [.85, 2.2, .17], [-2.6, -8.6, .7], [2.9, -12, .8], [-1.9, -13.5, .5], [1.6, -18, .7], [-.6, -23, .8], [2.2, -26, 1]])
    rock(k, floor(x, z, r * .12), [r, r * .7, r], paint, r < .3 ? { nu: 12, nv: 8 } : { nu: 18, nv: 12 });
  for (let i = 0; i < 90; i++) { const x = (rnd() < .5 ? -1 : 1) * span(.85, 3.2), z = span(-12, 3); k.stone(x, k.at(x, z), z, span(.02, .1), lit(V(x, .1, z), tint(stone, span(.6, 1.5)))); }
  for (let i = 0; i < 26; i++) { const x = (i % 2 ? -1 : 1) * span(.95, 2.3), z = span(-3.5, 2.2); crystal(k, floor(x, z, -.02), V(span(-.6, .6), 1, span(-.6, .6)), span(.07, .24), span(.018, .035), gem(i), .9); }
  spots.forEach(([p, d, s], i) => cluster(k, p, d, s * big, gem(i), 1.05, s > 1.4 ? 11 : 7));
  for (let i = 0; i < 22; i++) { const z = span(-27, -7), side = rnd() < .5 ? -1 : 1, a = span(.25, 1.25), x = vaultMid(z) + side * Math.cos(a) * vaultWidth(z) * .9, y = Math.sin(a) * vaultHeight(z) * .92; cluster(k, V(x, y, z), V(-side, span(-.2, .6), .4), span(.3, .7), gem(i), 1.3, 4); }
  style.extra?.(k, { floor, paint, gem });
}
function mine(k, { floor, gem }) {
  const wood = rgb('6b4630'), iron = rgb('8b8f9c'), at = z => mix(1.4, 2.7, ss(-4, -20, z));
  for (let z = 2.4; z > -24; z -= .42) block(k, [at(z), k.at(at(z), z) - .02, z], [1.05, .07, .17], flat(tint(wood, span(.6, 1.1))), { ry: span(-.08, .08), bevel: .015 });
  for (const s of [-.33, .33]) line(k, Array.from({ length: 34 }, (_, i) => { const z = 2.4 - i * .8; return floor(at(z) + s, z, .1); }), .032, iron, .12);
  const z = -6.8, x = at(z) + .2, y = k.at(x, z) + .42, shell = (p, n) => [...tint(rgb('8a4a32'), .75 + .5 * fbm(p, 4)), -.01];
  const ring = (w, d, h) => [V(x - w, y + h, z + d), V(x + w, y + h, z + d), V(x + w, y + h, z - d), V(x - w, y + h, z - d)], lo = ring(.4, .55, 0), hi = ring(.6, .8, .8);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(k, [lo[i], lo[j], hi[j], hi[i]], shell, V(x, y + .3, z)); k.bar(hi[i], hi[j], .045, .045, iron, .1, 8); k.bar(lo[i], hi[i], .03, .03, iron, .05, 6); }
  quad(k, lo, shell);
  for (const sx of [-.46, .46]) for (const sz of [-.36, .36]) { cylinder(k, V(x + sx - .06, y - .12, z + sz), V(x + sx + .06, y - .12, z + sz), .24, flat(rgb('3a3c46'), .03)); cylinder(k, V(x + sx - .08, y - .12, z + sz), V(x + sx + .08, y - .12, z + sz), .07, flat(iron, .15)); }
  for (let i = 0; i < 16; i++) crystal(k, V(x + span(-.35, .35), y + span(.55, .75), z + span(-.55, .55)), V(span(-.4, .4), 1, span(-.4, .4)), span(.2, .45), span(.05, .09), gem(i), 1);
  for (const [bx, bz] of [[-2.1, -9], [2.95, -13.5]]) { const h = roofAt(bx, bz); for (const s of [0, 1]) k.bar(floor(bx, bz - s * 1.4, -.1), V(bx, h * .93, bz - s * 1.4), .1, .08, wood, -.01, 8); k.bar(V(bx, h * .9, bz + .2), V(bx, h * .9, bz - 1.6), .09, .09, wood, -.01, 8); }
}
function ogre(k, { floor }) {
  for (const [x, z] of [[-1.75, -4], [1.95, -8.5], [-2, -13]]) { const p = floor(x, z); k.bar(p.clone().add(V(0, -.2, 0)), p.clone().add(V(0, 1.25, 0)), .07, .05, rgb('4a2e1e'), -.01, 8); spike(k, p.clone().add(V(0, 1.2, 0)), p.clone().add(V(.04, 1.75, 0)), .13, flat(rgb('ff8a24'), 2.6)); k.spin(x, p.y + 1.1, z, [[.06, 0], [.15, .14], [.11, .16]], rgb('2a2420'), 0, 1, 1, 10); }
}
function mirrors(k, { floor, gem }) {
  for (const [x, z, h, lean] of [[-1.9, -5.4, 2.4, .2], [2.3, -6.6, 2.9, -.25], [-3, -10, 3.4, .35], [2.9, -13.5, 3.8, -.2], [-1.6, -17, 2.6, -.1], [1.2, -22, 3, .15]]) crystal(k, floor(x, z, -.3), V(lean, 1, .08), h, h * .14, tint(gem(Math.abs(x * 3) | 0), .5), .7);
}

/* ---------- Volcán ---------- */
const lavaGlow = (stone, level, reach = 1.1, power = 9) => (p, n) => { const f = ss(level + reach, level, p.y) ** 2 + ss(.66, .76, n3(p, 1.7)) * ss(.05, -.4, n.y) * .5;
  return [...blend(tint(stone, .55 + .9 * fbm(p, 1.4)), [1, .16, .012], Math.min(f, 1)), f > .03 ? f * power : -.01]; };
const lavaFall = (k, paint, x, y, z, width) => {
  spike(k, V(x + Math.sign(x) * .25, -1, z - .9), V(x + Math.sign(x) * .1, y + 1, z - .9), 1.1, paint, { nu: 18, nv: 18, facet: .75 });
  ribbon(k, t => V(x - Math.sign(x) * .7 * t * t, y * (1 - t ** 1.5) - .45, z + 1.6 * t), t => width * (.35 + .9 * t * t), (p, n, u, t) => [...blend(rgb('d81800'), rgb('ffc830'), ss(.38, .72, noise(u * 7 + x, t * 4)) * Math.sin(u * Math.PI)), 6.5], 40);
};
const arch = (k, paint) => surface(k, 14, 40, (u, v) => { const a = v * Math.PI, t = u * TAU, r = .55 * (.6 + .9 * noise(t * 1.6, v * 11)) * (1 + .5 * Math.abs(Math.cos(a))); return V((2.5 + Math.cos(t) * r) * Math.cos(a), (3.9 + Math.cos(t) * r) * Math.sin(a) - .5, -11 + Math.sin(t) * r); }, paint, { facet: .75 });
const monoliths = (k) => { for (const [x, z, h] of [[-1.75, -6, 3], [2.15, -7.6, 3.7], [-2.6, -12, 4.3], [2.9, -14, 3.6]]) { tube(k, V(x, k.at(x, z) - .5, z), V(x, h, z), (v, t) => v === 1 ? 0 : (.29 - v * .09) * (v > .86 ? 1.5 : 1) * (.9 + .2 * noise(t * 3 + x, v * 8)), lavaGlow(rgb('8a807c'), -.3, .9), { nu: 16, nv: 22, facet: .4 }); for (const q of [.55, .68]) k.spin(x, h * q, z, [[.29 - q * .09, 0], [.34 - q * .09, .05], [.29 - q * .09, .1]], rgb('ff9a20'), 6, 1, 1, 16); } };
const geodes = (k, color) => { for (const [x, z, s] of [[-1.7, -5.6, 1.35], [2.05, -7, 1.9], [-2.6, -11, 2.6], [2.8, -14, 2.8]]) cluster(k, V(x, k.at(x, z) + .25, z), V(-x * .08, 1, .1), s * 1.5, rgb(color), 6, 7); };
const MAGMA = {
  kanto: (k, paint) => lavaFall(k, paint, 2.3, 3.2, -9.6, .7),
  arandano: (k, paint) => { lavaFall(k, paint, 2.3, 3.2, -9.6, .6); lavaFall(k, paint, -2.2, 2.6, -7, .4); },
  sinnoh: arch,
  paldea: (k, paint) => { arch(k, paint); lavaFall(k, paint, -2.2, 2.6, -7, .4); },
  hisui: monoliths,
  noroteo: monoliths,
  galar: k => geodes(k, 'ff1c58'),
  kalos: k => geodes(k, '9a5cff'),
};

function buildVolcano(k, region) {
  const basalt = rgb(region === 'paldea' ? '6a4a3c' : region === 'hisui' ? '4c4652' : '463c3a'), paint = lavaGlow(basalt, -.42, .85, 8), column = (x, z, r, top) => {
    const y = -1.2; tube(k, V(x, y, z), V(x + span(-.04, .04), top, z), v => v === 1 ? 0 : v > .9 ? r * .93 : r, paint, { nu: 6, nv: 12, facet: 1 });
  };
  const colonnade = (cx, cz, count, spread, high) => { for (let i = 0; i < count; i++) { const a = i * 2.4, d = Math.sqrt(i / count) * spread; column(cx + Math.cos(a) * d, cz + Math.sin(a) * d, span(.2, .3), high * (1 - d / spread * .7) * span(.75, 1.1)); } };
  colonnade(-2.7, -8, 16, 1.2, 2.9); colonnade(3, -12, 18, 1.5, 3.6); colonnade(-4.6, -19, 16, 1.8, 4.8); colonnade(1.9, -4.6, 7, .55, 1.1);
  for (const [x, z, h, r] of [[-2.1, -4.4, 2.2, .55], [3.7, -20, 6, 1.3], [-6.5, -27, 7.5, 1.7], [6.5, -30, 8, 2], [-2.4, -33, 3.5, 1]]) { spike(k, V(x, -1, z), V(x + span(-.5, .5), h, z), r, paint, { nu: 22, nv: 22, facet: .7 }); for (let i = 0; i < 3; i++) spike(k, V(x + span(-r, r), -1, z + span(-r, r)), V(x + span(-r, r) * 1.3, h * span(.3, .6), z + span(-r, r)), r * .5, paint, { facet: .7 }); }
  for (const [x, z, r] of [[-1.55, -.8, .38], [-1.9, .5, .3], [1.6, -1.6, .34], [1.35, .9, .16], [-1.3, -2.4, .22], [2.4, -3, .6], [-.85, 2.6, .26], [.9, 2.4, .2], [-3.2, -5, .7], [-.7, -13, .7], [1.2, -17, .9], [-1.8, -23, 1.1], [3, -7.5, .5]]) rock(k, V(x, k.at(x, z) + r * .2, z), [r, r * .75, r], paint, { rough: .6, facet: .75, nu: r < .4 ? 16 : 26, nv: r < .4 ? 10 : 16 });
  for (let i = 0; i < 100; i++) { const x = (rnd() < .5 ? -1 : 1) * span(.9, 4), z = span(-10, 3); k.stone(x, k.at(x, z) + .01, z, span(.025, .09), tint(basalt, span(.6, 1.6))); }
  cracks(k, rgb('ff4a08'), 13);
  MAGMA[region](k, paint);
}

/* ---------- Ruinas ---------- */
function pillar(k, x, z, h, r, paint, { broken = false, flutes = 14, base = k.at(x, z) - .1 } = {}) {
  const foot = base + r * .5, seed = x * 7 + z;
  block(k, [x, base - .2, z], [r * 2.9, r * .75 + .2, r * 2.9], paint, { bevel: .04, wear: .015 });
  k.spin(x, foot, z, [[r * 1.3, 0], [r * 1.36, r * .18], [r * 1.12, r * .3], [r * 1.2, r * .42], [r, r * .55]], paint(V(x, foot, z), UP).slice(0, 3), -.01, 1, 1, 28);
  tube(k, V(x, foot + r * .5, z), V(x, foot + h, z), (v, t) => v === 1 ? 0 : v > .93 && broken ? r * .7 * (.5 + noise(t * 2 + seed, 3)) : r * (1 - .14 * v) * (1 - .075 * Math.abs(Math.sin(t * flutes / 2)) ** .6), paint, { nu: 56, nv: 12, facet: .15 });
  if (broken) for (let i = 0; i < 5; i++) { const a = i * 1.3 + seed; spike(k, V(x + Math.cos(a) * r * .45, foot + h - .15, z + Math.sin(a) * r * .45), V(x + Math.cos(a) * r * .55, foot + h + span(.05, .45), z + Math.sin(a) * r * .55), r * .5, paint, { nu: 7, nv: 4, facet: 1 }); }
  else { k.spin(x, foot + h - r * .1, z, [[r * .86, 0], [r * .95, r * .12], [r * .9, r * .2], [r * 1.3, r * .5]], paint(V(x, foot + h, z), UP).slice(0, 3), -.01, 1, 1, 28); block(k, [x, foot + h + r * .38, z], [r * 2.8, r * .5, r * 2.8], paint, { bevel: .05, wear: .01 }); }
}
const drum = (k, x, z, r, len, ry, paint) => { const c = V(x, k.at(x, z) + r * .75, z), d = V(Math.cos(ry), span(-.06, .06), Math.sin(ry)).multiplyScalar(len / 2); tube(k, c.clone().sub(d), c.clone().add(d), (v, t) => v === 0 || v === 1 ? 0 : r * (1 - .07 * Math.abs(Math.sin(t * 7)) ** .6), paint, { nu: 42, nv: 8 }); };
function stairs(k, x, z, w, steps, paint, rise = .2, deep = .55) { for (let i = 0; i < steps; i++) { const n = Math.max(Math.round((w - i * .5) / 1.1), 1), sw = (w - i * .5) / n; for (let j = 0; j < n; j++) block(k, [x - (w - i * .5) / 2 + (j + .5) * sw, i * rise - .25, z - i * deep], [sw - .02, rise + .25, deep * 1.6], paint, { wear: .015, bevel: .035 }); } }
function rubble(k, paint, count = 26) { for (let i = 0; i < count; i++) { const x = (rnd() < .5 ? -1 : 1) * span(1.25, 3.4), z = span(-14, 1.6), s = span(.08, .3); block(k, [x, k.at(x, z) - s * .25, z], [s * span(1, 2), s, s * span(.8, 1.4)], paint, { ry: span(0, 3), rz: span(-.3, .3), rx: span(-.25, .25), wear: s * .12, bevel: s * .12 }); } }
function orb(k, p, r, color, a = 3) { const n = r < .07 ? 7 : r < .2 ? 12 : 24; rock(k, p, [r, r, r], flat(color, a), { rough: .04, nu: n, nv: n * .6 | 0, facet: 0 }); }

const doorway = (k, y, z, w, h, color, glow) => surface(k, 12, 14, (u, v) => V((u - .5) * w * (v > .8 ? 1 - (v - .8) ** 2 * 6 : 1), y + v * h, z),
  (p, n, u, v) => [...tint(color, .15 + .85 * (1 - v) ** 1.5 * Math.sin(u * Math.PI) + .2 * fbm(p, 3)), glow]);

const RUINS = {
  sinnoh(k, paint) {
    for (const [x, z, h, broken] of [[-1.75, -3.4, 2.2, true], [1.95, -4.6, 3.9, false], [-2.3, -8, 4.2, false], [2.35, -9.5, 2.4, true], [-2.7, -13, 4.4, false], [2.9, -14.5, 4.6, false], [-3.2, -19, 3, true], [3.5, -21, 5, false], [-4.6, -26, 5.4, false], [5.2, -27, 4, true]]) pillar(k, x, z, h, .36, paint, { broken });
    stairs(k, 0, -15, 6.5, 6, paint, .22, .6); for (const x of [-1.6, 1.6]) pillar(k, x, -19.5, 3.4, .3, paint, { base: 1.1 });
    block(k, [0, 4.85, -19.5], [4.6, .45, .9], paint, { wear: .03 }); block(k, [0, 1, -19.2], [1.3, 1, 1], paint); orb(k, V(0, 3.25, -19.2), .42, rgb('a8c8ff'), 4);
    for (let i = 0; i < 40; i++) { const a = i / 40 * TAU; k.bar(V(Math.cos(a) * 1.05, 3.25 + Math.sin(a) * 1.05, -19.2), V(Math.cos(a + .11) * 1.05, 3.25 + Math.sin(a + .11) * 1.05, -19.2), .05, .05, rgb('ffd880'), 3, 6); }
    drum(k, -2.05, -1.9, .3, 1.1, 1.1, paint); drum(k, 2.3, -7, .34, .8, .2, paint); rubble(k, paint);
  },
  hisui(k, paint) {
    stairs(k, 0, -10, 8, 7, paint, .2, .6);
    for (const x of [-3.3, -2, -.75, .75, 2, 3.3]) pillar(k, x, -15, x === 2 ? 2 : 3.7, .32, paint, { broken: x === 2, base: 1.15 });
    block(k, [-1.6, 5.3, -15], [4.2, .55, 1], paint, { wear: .04 }); block(k, [2.9, 5.3, -15], [1.4, .5, 1], paint, { rz: -.06, wear: .05 });
    for (let i = 0; i < 6; i++) block(k, [-1.6, 5.85 + i * .24, -15.05], [3.9 - i * .66, .25, .8], paint, { bevel: .03 });
    block(k, [0, 1.1, -17.5], [7.6, 4.5, .8], (p, n) => paint(p, n), { wear: .05 }); doorway(k, 1.2, -17.05, 1.7, 2.9, rgb('ffb45a'), 2.4); for (const x of [-1.05, 1.05]) block(k, [x, 1.1, -16.9], [.4, 3, .4], paint, { wear: .02 }); block(k, [0, 4.05, -16.9], [2.9, .5, .5], paint, { wear: .02 });
    for (const [x, z, h] of [[-2, -3.8, 1.7], [2.15, -5.6, 2.6], [-2.6, -7.8, 3]]) pillar(k, x, z, h, .34, paint, { broken: true });
    drum(k, 2.1, -2.2, .3, 1, -.7, paint); rubble(k, paint);
  },
  galar(k, paint) {
    const face = -13; for (let i = 0; i < 9; i++) for (let j = 0; j < 6; j++) { const x = (i - 4) * 1.06 + (j % 2) * .5, y = j * .82; if (Math.abs(x) < 1.55 && j < 4) continue; if (j > 3 && Math.abs(x) > 4.6 - (j - 3) * .9) continue; block(k, [x, y - .1, face + span(-.1, .1)], [1.02, .8, 1.3], paint, { wear: .05, bevel: .07 }); }
    for (const s of [-1, 1]) { block(k, [s * 1.75, -.2, face + .75], [.6, 3.4, .7], paint, { wear: .04, bevel: .1 }); }
    block(k, [0, 3.15, face + .7], [4.6, .6, .9], paint, { wear: .04, bevel: .1 }); block(k, [0, -.1, face - .5], [3, 3.4, .4], flat(rgb('181a24'))); doorway(k, -.1, face - .25, 2.4, 3.1, rgb('ff8a30'), 1.4);
    const seal = V(0, 4.6, face + .9), dots = [[0, .68], [-.62, .34], [.62, .34], [0, 0], [-.62, -.34], [.62, -.34], [0, -.68]].map(([x, y]) => V(x, seal.y + y, seal.z + .05)), ring = a => V(Math.cos(a) * 1.12, seal.y + Math.sin(a) * 1.12, seal.z);
    disc(k, seal, 1.12, 1.12, p => [...tint(rgb('3c4054'), .7 + .6 * fbm(p, 3)), -.01]); line(k, Array.from({ length: 41 }, (_, i) => ring(i / 40 * TAU)), .1, rgb('5a5e70'), -.01, 8);
    for (const p of dots) { if (p.x || p.y !== seal.y) line(k, [dots[3], p], .025, rgb('ff9a30'), 2); orb(k, p, .12, rgb('ff9a30'), 6); }
    for (const [x, z, h] of [[-1.8, -3.6, 1.5], [2.1, -5.2, 2.2], [-2.7, -8, 2.8], [3.1, -9.4, 1.9]]) { block(k, [x, k.at(x, z) - .3, z], [.62, h, .5], paint, { ry: span(-.5, .5), rz: span(-.09, .09), wear: .09, bevel: .15 }); for (let i = 0; i < 3; i++) orb(k, V(x + (i - 1) * .16, k.at(x, z) + h * .62 - (i === 1 ? .16 : 0), z + .3), .045, rgb('ff9a30'), 5); }
    rubble(k, paint, 30);
  },
  kanto(k, paint) {
    const grave = (x, z, s) => { const y = k.at(x, z); block(k, [x, y - .1, z], [.66 * s, .22 * s, .34 * s], paint, { wear: .01, bevel: .03 }); block(k, [x, y + .1 * s, z], [.46 * s, .72 * s, .16 * s], paint, { rz: span(-.07, .07), wear: .015, bevel: .12 * s }); };
    for (const x of [-4.6, -3.35, -2.1, 2.1, 3.35, 4.6]) for (let z = -2.6; z > -16; z -= 2.1) grave(x + span(-.15, .15), z + span(-.2, .2), span(.9, 1.2));
    for (const [x, z] of [[-1.7, -3.1], [1.75, -5.3], [-1.55, -9.4]]) { const y = k.at(x, z); for (const [dx, h] of [[0, .5], [.17, .3], [-.14, .22]]) { k.bar(V(x + dx, y, z), V(x + dx, y + h, z), .045, .04, rgb('d8c8a8'), .05, 10); spike(k, V(x + dx, y + h, z), V(x + dx, y + h + .16, z), .04, flat(rgb('ffa040'), 5), { nu: 8, nv: 5 }); } }
    let y = -.3; const wall = rgb('6a5a86');
    for (let i = 0; i < 6; i++) { const w = 3.4 - i * .4, h = 1.7 - i * .1; block(k, [1.6, y, -27], [w, h, w * .7], flat(tint(wall, .8 + .2 * (i % 2))), { bevel: .06 }); for (let j = -2; j <= 2; j++) block(k, [1.6 + j * w * .18, y + h * .3, -27 + w * .36], [w * .08, h * .4, .05], flat(rgb('c9a0ff'), rnd() < .6 ? 1.8 : .15), { bevel: .02 });
      k.spin(1.6, y + h, -27, [[w * .82, 0], [w * .7, .12], [w * .42, .42], [0, .5]], rgb('3a2a55'), .03, 1, .75, 4); y += h + .3; }
    spike(k, V(1.6, y, -27), V(1.6, y + 1.6, -27), .2, flat(rgb('d0b8ff'), .8));
    for (const x of [-1.95, 2.2]) { pillar(k, x, -7.2, 3.4, .25, paint, { broken: x > 0 }); }
    rubble(k, paint, 12);
  },
  paldea(k, paint) {
    const bark = rgb('6a4a34'), seals = ['ff4a3c', '3ce0ff', 'ffd23c', '8cff5a'].map(rgb);
    for (const [x, z, s, c] of [[-1.5, -2.6, .95, 0], [1.7, -3.8, 1.1, 1], [-2.3, -6.6, 1.4, 2], [2.4, -7.8, 1.3, 3], [-2.6, -11, 1.7, 1], [2.9, -12, 1.8, 0], [-1.6, -13.5, 1.5, 3], [1.4, -14, 1.4, 2]]) {
      const y = k.at(x, z) - .2, top = V(x - Math.sign(x) * .14 * s, y + 1.5 * s, z); tube(k, V(x, y, z), top, (v, t) => v === 1 ? 0 : v > .8 ? .15 * s * (1 - v) * 5 : .15 * s * (.92 + .16 * noise(t * 4, v * 6)), (p, n) => [...tint(bark, .6 + .8 * fbm(p, 5)), -.01], { nu: 10, nv: 10, facet: .6 });
      const mid = V(x, y, z).lerp(top, .62); for (const h of [-.2, .08]) k.spin(mid.x, mid.y + h * s, mid.z, [[.155 * s, 0], [.17 * s, .03], [.155 * s, .06]], seals[c], 1.4, 1, 1, 16);
      for (let i = 0; i < 3; i++) block(k, [mid.x, mid.y - (.13 - i * .065) * s, mid.z + .155 * s], [(i === 1 ? .1 : .05) * s, .032 * s, .02], flat(seals[c], 6), { bevel: .004 });
    }
    for (const side of [-1, 1]) {
      const posts = [V(side * 1.36, 1.2, -2.6), V(side * 2.1, 1.85, -6.6), V(side * 2.5, 2.2, -12)];
      posts.slice(1).forEach((b, i) => { const at = t => posts[i].clone().lerp(b, t).add(V(0, -Math.sin(t * Math.PI) * .3, 0));
        line(k, Array.from({ length: 13 }, (_, j) => at(j / 12)), .022, rgb('c8b070'), .3, 5);
        for (let j = 1; j < 6; j++) block(k, at(j / 6).add(V(0, -.26, 0)).toArray(), [.09, .25, .012], flat(rgb('e8dcc0'), .5), { rz: span(-.2, .2), bevel: .003 }); });
    }
    stairs(k, 0, -15.5, 5, 3, paint, .22, .5);
    for (let i = 0; i < 11; i++) { const a = i / 10 * Math.PI; block(k, [Math.cos(a) * 1.9, .5 + Math.sin(a) * 2.4, -18], [.75, .7, 1], paint, { rz: a - Math.PI / 2, wear: .05, bevel: .1 }); }
    for (const s of [-1, 1]) pillar(k, s * 2.9, -18, 3, .36, paint, { broken: s > 0 });
    disc(k, V(0, 1.2, -18.4), 1.7, 2, p => [...tint(rgb('a040ff'), .2 + ss(.55, .75, fbm(p, 2.4)) * 1.2), 1.6]);
    for (let i = 0; i < 12; i++) { const t = i / 12, p = q => V(mix(-1.9, 1.9, q), 2.3 - Math.sin(q * Math.PI) * .7, -17.3); k.bar(p(t), p(t + 1 / 12), .06, .06, rgb('c8b070'), .15, 8); }
    rubble(k, paint);
  },
  noroteo(k, paint) {
    const red = rgb('b8241c'), black = rgb('1c1816'), stone = rgb('8c8a84');
    const torii = (z, s, x = 0) => { const y = k.at(x, z) - .2; for (const side of [-1, 1]) { cylinder(k, V(x + side * 1.75 * s, y, z), V(x + side * 1.6 * s, y + 3.5 * s, z), .17 * s, flat(red)); cylinder(k, V(x + side * 1.75 * s, y, z), V(x + side * 1.73 * s, y + .5 * s, z), .2 * s, flat(black)); }
      block(k, [x, y + 2.75 * s, z], [4 * s, .22 * s, .18 * s], flat(red), { bevel: .03 }); surface(k, 24, 1, (u, v) => V(x + (u - .5) * 4.7 * s, y + (3.38 + .28 * (2 * u - 1) ** 4 + v * .24) * s, z + .15 * s), flat(red)); surface(k, 24, 1, (u, v) => V(x + (u - .5) * 4.9 * s, y + (3.62 + .32 * (2 * u - 1) ** 4 + v * .17) * s, z + .18 * s), flat(black));
      block(k, [x, y + 2.95 * s, z], [.28 * s, .45 * s, .2 * s], flat(black), { bevel: .02 }); };
    torii(-6.5, 1.15); torii(-11.5, 1.05); torii(-16, 1);
    const lantern = (x, z) => { const y = k.at(x, z); block(k, [x, y - .15, z], [.44, .3, .44], paint); cylinder(k, V(x, y + .1, z), V(x, y + .8, z), .1, paint); block(k, [x, y + .78, z], [.42, .1, .42], paint, { bevel: .03 }); block(k, [x, y + .88, z], [.26, .26, .26], flat(rgb('ffb45a'), 3), { bevel: .02 }); for (const a of [-1, 1]) for (const b of [-1, 1]) block(k, [x + a * .14, y + .86, z + b * .14], [.05, .3, .05], paint, { bevel: .01 }); k.spin(x, y + 1.14, z, [[.36, 0], [.3, .08], [.08, .24], [0, .3]], stone, -.01, 1, 1, 8); };
    for (const [x, z] of [[-1.5, -2.8], [1.55, -2.8], [-2.1, -8.8], [2.1, -8.8], [-2.3, -14], [2.3, -14]]) lantern(x, z);
    stairs(k, 0, -18, 6, 5, paint, .2, .6); block(k, [0, .9, -22], [3.2, 1.8, 1.6], flat(rgb('5a3a28'))); for (const x of [-1.5, -.5, .5, 1.5]) cylinder(k, V(x, .9, -21.1), V(x, 2.7, -21.1), .11, flat(red)); block(k, [0, 1.1, -21.15], [.8, 1.2, .05], flat(rgb('ffc070'), 1.4), { bevel: .02 });
    for (const [w, y] of [[5, 2.65], [3.4, 3.5]]) k.spin(0, y, -22, [[w * .72, 0], [w * .5, .18], [w * .28, .6], [0, .85]], rgb('33463e'), .02, 1, .6, 4);
    for (const [x, z, s] of [[-3.6, -9, 1.3], [3.8, -13, 1.4], [-5, -20, 1.9], [5, -22, 1.8], [-3.4, -26, 1.6]]) k.tree(x, z, s, { leaves: 1600, size: .17 });
    rubble(k, paint, 14);
  },
  kalos(k, paint) {
    const vein = rgb('6ae8ff');
    for (const [x, z, h] of [[-1.5, -4.2, 1.9], [1.75, -5.6, 2.7], [-2, -8.5, 3.4], [2.15, -10, 2.4], [-2.7, -13, 2.8], [2.9, -14, 4], [-1.7, -17, 3.2], [1.6, -19, 2.6], [-4.4, -22, 4.6], [4.6, -23, 4.4]]) {
      const y = k.at(x, z) - .3, top = V(x + span(-.2, .2), y + h, z); tube(k, V(x, y, z), top, (v, t) => v === 1 ? 0 : .18 * h ** .7 * (1 - v * .45) * (v > .9 ? .6 : 1) * (.8 + .4 * noise(t * 2 + x, v * 4)), paint, { nu: 14, nv: 12, facet: .7 });
      line(k, Array.from({ length: 6 }, (_, i) => V(x + span(-.05, .05), y + h * (.2 + i * .12), z + .2 * h ** .7 * (1 - i * .08))), .034, vein, 7);
    }
    const bloom = V(0, 2.4, -24); crystal(k, bloom, UP, 4.2, .7, rgb('ff9ad8'), 3); crystal(k, bloom, V(0, -1, 0), 1.6, .7, rgb('ff9ad8'), 3);
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, out = V(Math.cos(a), 0, Math.sin(a) * .5); crystal(k, bloom, out.clone().setY(.75), 3, .42, rgb(i % 2 ? 'ff70c0' : 'c890ff'), 3); }
    stairs(k, 0, -23, 6, 4, paint, .2, .5); rubble(k, paint, 16);
  },
};
RUINS.arandano = RUINS.sinnoh;
const MASONRY = { sinnoh: ['c4c0b8', '4e6a40', .25], hisui: ['a8a49c', 'e8eef6', .75], galar: ['8b8e9c', 'e4ecf8', .8], kanto: ['8a7e9c', '3e5844', .35], paldea: ['b09a78', '6a7a34', .45], noroteo: ['8e8e84', '4a6c34', .6], kalos: ['9a9488', '5a7a40', .55], arandano: ['b8c4cc', '3a7a68', .4] };
function buildRuins(k, region) {
  const [stone, moss, amount] = MASONRY[region] ?? MASONRY.sinnoh, paint = weathered(rgb(stone), rgb(moss), amount);
  (RUINS[region] ?? RUINS.sinnoh)(k, paint);
  for (const [x, z, s] of [[-.85, 2.5, .22], [1, 2, .15]]) rock(k, V(x, k.at(x, z), z), [s, s * .7, s], paint);
}

/* ---------- Interior ---------- */
const wall = (k, a, b, height, paint, nu = 36, nv = 22) => surface(k, nu, nv, (u, v) => V(mix(a[0], b[0], u), v * height, mix(a[1], b[1], u)), paint);
// El suelo pulido devuelve cada luz como una columna que se apaga hacia quien mira.
function gleam(k, x, z, length, width, color, strength = 1) {
  surface(k, 8, 18, (u, v) => V(x + (u - .5) * width * (1 + v * .8), .004, z + v * length), (p, n, u, v) => { const f = Math.sin(u * Math.PI) ** 2 * (1 - v) ** 1.6 * (.55 + .9 * noise(p.x * 9, p.z * 2.5)); return [...color, f * strength]; });
}
function lampshade(k, x, y, z, color, top = 5.4) {
  k.bar(V(x, y + .25, z), V(x, top, z), .012, .012, rgb('2a2a30'), 0, 5); k.spin(x, y, z, [[.3, 0], [.22, .16], [.07, .27], [.03, .34]], rgb('2c2a30'), .05, 1, 1, 24); k.spin(x, y - .02, z, [[0, 0], [.2, .01], [.24, .04]], color, 3.2, 1, 1, 24);
}
function room(k, { plaster, trim, floor, ceil = 5.2, half = 3.9, back = -17, panel = 1.1 }) {
  const paint = (p, n) => [...tint(p.y < panel ? trim : plaster, (.75 + .25 * ss(0, .7, p.y)) * (1 - .55 * ss(ceil * .55, ceil, p.y)) * (.9 + .2 * fbm(p, .8))), 0];
  wall(k, [-half, back], [half, back], ceil, paint); wall(k, [-half, 6], [-half, back], ceil, paint); wall(k, [half, back], [half, 6], ceil, paint);
  surface(k, 16, 30, (u, v) => V(mix(-half, half, u), ceil, mix(6, back, v)), (p) => [...tint(trim, .35 + .3 * ss(2, -12, p.z)), 0]);
  for (const s of [-1, 1]) for (const y of [0, panel]) k.box(s * (half - .03), y, (6 + back) / 2, .09, .09, 6 - back, tint(trim, 1.5), 0);
  for (const y of [0, panel]) k.box(0, y, back + .05, half * 2, .09, .09, tint(trim, 1.5), 0);
  if (floor) for (let x = -half; x < half; x += .9) for (let z = back; z < -1.8; z += .9) if (((x + half) / .9 + (z - back) / .9 & 1) === 0) surface(k, 1, 1, (u, v) => V(x + u * .9, .002, z + v * .9), flat(floor, 0), { flip: true });
}
function windowPane(k, x, y, z, w, h, frame, glow, sky, arch = true) {
  surface(k, 24, 12, (u, v) => { const px = (u - .5) * w, top = h + (arch ? Math.sqrt(Math.max(.25 * w * w - px * px, 0)) : 0); return V(x + px, y + v * top, z); }, p => [...blend(sky[0], sky[1], ss(y, y + h + w / 2, p.y)), glow]);
  for (let i = 0; i <= 3; i++) block(k, [x - w / 2 + i * w / 3, y, z + .05], [i % 3 ? .04 : .12, h + (i % 3 ? w * .47 : 0), .08], flat(frame, 0), { bevel: .01 });
  for (const q of [0, .5, 1]) block(k, [x, y + h * q - .03, z + .05], [w + .1, .06, .08], flat(frame, 0), { bevel: .01 });
  if (arch) line(k, Array.from({ length: 25 }, (_, i) => V(x - Math.cos(i / 24 * Math.PI) * w / 2, y + h + Math.sin(i / 24 * Math.PI) * w / 2, z + .06)), .065, frame, 0, 8);
}
const screen = (k, x, y, z, w, h, color, ry = 0) => { block(k, [x, y - .06, z], [w + .12, h + .12, .08], flat(rgb('1a1e28'), 0), { ry, bevel: .02 }); for (let i = 0; i < 4; i++) block(k, [x + Math.sin(ry) * .05, y + i * h / 4 + .02, z + Math.cos(ry) * .05], [w * (i ? span(.5, .95) : .9), h / 6, .02], flat(tint(color, span(.6, 1.1)), 1.5), { ry, bevel: .005 }); };

const ROOMS = {
  kanto(k) {
    room(k, { plaster: rgb('8a98a8'), trim: rgb('3c4658'), floor: rgb('39465c') });
    const steel = rgb('a9b4c6'), pipe = [rgb('c8702c'), rgb('3f8f86'), steel];
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) { const y = 3.3 + i * .34; cylinder(k, V(s * (3.55 - i * .15), y, 6), V(s * (3.55 - i * .15), y, -17), .11 - i * .015, flat(pipe[i], .03), { nu: 14 }); for (let z = -1; z > -16; z -= 2.6) cylinder(k, V(s * (3.55 - i * .15), y, z), V(s * (3.55 - i * .15), y, z - .14), .15 - i * .015, flat(steel, .03), { nu: 14, nv: 3 }); }
      for (const [z, h] of [[-5.2, 1.4], [-8, 1.9], [-10.8, 1.5]]) { const x = s * 2.75; block(k, [x, 0, z], [1.1, h, 1.8], flat(rgb('566278')), { bevel: .09 }); for (let j = 0; j < 3; j++) screen(k, x - s * .57, h * .5, z - .5 + j * .5, .36, .34, rgb(j % 2 ? '46ffb0' : '40c8ff'), -s * Math.PI / 2); for (let j = 0; j < 8; j++) orb(k, V(x - s * .57, h * .3, z - .6 + j * .17), .026, rgb(['ff5040', 'ffd040', '50ff70'][j % 3]), 3); line(k, [V(x, h, z), V(x, h + .5, z), V(s * 3.5, 3.2, z - .6)], .07, pipe[(z | 0) & 1], .03, 10); }
    }
    for (const x of [-2.3, 2.3]) { cylinder(k, V(x, 0, -13.5), V(x, .5, -13.5), .75, flat(rgb('444e62'))); tube(k, V(x, .5, -13.5), V(x, 3, -13.5), v => .52 * (v === 0 || v === 1 ? .8 : 1), (p) => [...tint(rgb('30e8ff'), .25 + .9 * ss(.55, .72, fbm(p, 2.6))), 1.5], { nu: 24, nv: 26 }); cylinder(k, V(x, 3, -13.5), V(x, 3.45, -13.5), .72, flat(steel, .03));
      for (let i = 0; i < 4; i++) { const a = i * 1.57 + .78; cylinder(k, V(x + Math.cos(a) * .6, .5, -13.5 + Math.sin(a) * .6), V(x + Math.cos(a) * .6, 3, -13.5 + Math.sin(a) * .6), .055, flat(steel, .05)); } line(k, [V(x, 3.45, -13.5), V(x, 4.3, -13.5), V(x * .2, 4.6, -16.8)], .14, pipe[0], .03, 12); gleam(k, x, -12.6, 8, 1, rgb('30e8ff'), .5); }
    block(k, [0, .0, -16.4], [3, 3.9, .6], flat(rgb('2e3646')), { bevel: .1 }); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) screen(k, (i - 1) * .9, 1.4 + j * .75, -16.05, .72, .55, rgb((i + j) % 2 ? '40b0ff' : '40ffc0'));
    for (const [x, z] of [[-1.5, -4], [1.6, -7.5], [-.3, -11]]) lampshade(k, x, 3.3, z, rgb('ffe2b0'));
    for (let z = -3; z > -16; z -= 3.2) k.box(0, 4.85, z, 7.8, .35, .3, rgb('2c3444'), 0);
  },
  galar(k) {
    const pitch = rgb('2f7a3c'), white = rgb('dfe8e4');
    for (let z = -2; z > -18; z -= 1.6) surface(k, 1, 1, (u, v) => V(mix(-9, 9, u), .003, z - v * 1.6), flat(tint(pitch, (z / 1.6 & 1) ? .75 : 1), 0), { flip: true });
    const mark = pts => surface(k, pts, 1, () => V(0, 0, 0), flat(white, 0));
    for (const r of [3.2, .35]) surface(k, 72, 1, (u, v) => V(Math.cos(u * TAU) * (r + v * .1), .012, -9 + Math.sin(u * TAU) * (r + v * .1)), flat(white, .05));
    k.box(0, 0, -9, 14, .015, .09, white, .05);
    const stands = (u, v) => { const a = mix(.12, Math.PI - .12, u), r = 9.5 + v * 7; return V(-Math.cos(a) * r, 1 + v * 6.2, -14 - Math.sin(a) * r * .75); };
    surface(k, 60, 14, stands, (p, n, u, v) => [...tint(rgb('2a3050'), v * 14 % 1 < .5 ? 1.3 : .6), 0]);
    const fans = ['ffd060', 'ff5a6a', '50b0ff', 'ffffff', '8aff7a'].map(rgb);
    for (let i = 0; i < 950; i++) { const u = rnd(), v = (rnd() * 9 | 0) / 9 + span(.02, .05), p = stands(u, v), c = tint(fans[rnd() * fans.length | 0], span(.25, .8)), lit = rnd() < .12 ? 2 : .25, h = span(.14, .24);
      k.box(p.x, p.y, p.z + .1, .13, h, .06, c, lit); k.box(p.x, p.y + h + .02, p.z + .1, .075, .08, .06, blend(c, white, .35), lit * .6); }
    for (const v of [.33, .66, 1]) line(k, Array.from({ length: 41 }, (_, i) => stands(i / 40, v).add(V(0, -.04, .2))), .05, rgb('8088b0'), .4, 4);
    surface(k, 60, 1, (u, v) => stands(u, 0).setY(v * 1.15), (p, n, u) => [...rgb(u * 12 % 1 < .5 ? 'e0306a' : '3040c0'), .5]);
    line(k, Array.from({ length: 41 }, (_, i) => stands(i / 40, 1).add(V(0, .3, 0))), .12, rgb('ff3a88'), 3, 8);
    for (const [x, y, z] of [[-4.2, 7.8, -20], [4.2, 7.8, -20], [-1.6, 9.6, -25], [1.8, 9.6, -25]]) { block(k, [x, y, z], [1.7, .9, .3], flat(rgb('252a3a'), 0)); for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) orb(k, V(x - .55 + i * .37, y + .25 + j * .4, z + .2), .13, rgb('dcebff'), 2.6); k.bar(V(x, y, z), V(x * 1.25, 4, z - 3), .09, .12, rgb('5a6078'), 0, 8); gleam(k, x * .55, -12, 9, .7, rgb('a8c8ff'), .22); }
    for (const s of [-1, 1]) for (const [z, x] of [[-6, 2.5], [-12, 3.9]]) { cylinder(k, V(s * x, 0, z), V(s * x, 3.4, z), .06, flat(white, .05)); surface(k, 10, 14, (u, v) => V(s * x - s * u * .75, 3.35 - v * 1.7 - (v === 1 ? Math.abs(u - .5) * .5 : 0), z + Math.sin(u * 5 + v * 3) * .08), (p, n, u, v) => [...tint(rgb(s < 0 ? 'e0246a' : '2858d8'), v > .28 && v < .36 ? 2 : 1), .25]); }
    for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; k.bar(V(Math.cos(a) * 9, 11 + Math.sin(a) * .2, -20 + Math.sin(a) * 7), V(Math.cos(a + .25) * 9, 11 + Math.sin(a + .25) * .2, -20 + Math.sin(a + .25) * 7), .16, .16, rgb('ff70b0'), 1.6, 6); }
  },
  kalos(k) {
    const cream = rgb('d8c4a0'), gold = rgb('e0a84c'), night = [rgb('2a4a80'), rgb('081430')];
    room(k, { plaster: cream, trim: rgb('5a3a30'), ceil: 5.8, floor: rgb('453236') });
    for (const x of [-2.5, 0, 2.5]) windowPane(k, x, .9, -16.9, 1.6, 2.7, gold, .8, night);
    for (let i = 0; i < 60; i++) k.box(span(-3.2, 3.2), span(1, 2), -16.88, .05, .09, .02, rgb('ffcc70'), 2.2);
    for (const s of [-1, 1]) for (const z of [-4.8, -8.6, -12.4, -15.8]) { pillar(k, s * 2.55, z, 3.7, .24, flat(tint(cream, 1.1), 0), { flutes: 16, base: 0 }); k.spin(s * 2.55, 3.55, z, [[.22, 0], [.3, .1], [.24, .16]], gold, .3, 1, 1, 24);
      if (z > -13) line(k, Array.from({ length: 17 }, (_, i) => V(s * 2.55, 4.25 + Math.sin(i / 16 * Math.PI) * .75, z - i / 16 * 3.8)), .1, cream, .05, 10); }
    surface(k, 2, 30, (u, v) => V(mix(-1.05, 1.05, u), .008, mix(-1.9, -16.9, v)), flat(rgb('9a1c30'), 0), { flip: true }); for (const s of [-1, 1]) k.box(s * 1.05, 0, -9.4, .07, .012, 15, gold, .2);
    for (const [y, r, n] of [[3.75, .9, 14], [4.2, .55, 9], [3.35, .3, 6]]) { const z = -8; for (let i = 0; i < n; i++) { const a = i / n * TAU, p = V(Math.cos(a) * r, y, z + Math.sin(a) * r * .6); line(k, [V(0, y + .35, z), V(p.x * .6, y - .1, mix(z, p.z, .6)), p], .022, gold, .35); orb(k, p.clone().add(V(0, .12, 0)), .05, rgb('ffe0a0'), 5); crystal(k, p.clone().add(V(0, -.02, 0)), V(0, -1, 0), .2, .035, rgb('cfe8ff'), .7); } }
    k.bar(V(0, 3.4, -8), V(0, 5.8, -8), .03, .03, gold, .3, 8);
    for (const x of [-2.5, 0, 2.5]) gleam(k, x, -16.8, 12, 1.2, rgb('6a90d8'), .45); gleam(k, 0, -9, 6, 1.6, rgb('ffc878'), .25);
    for (const s of [-1, 1]) { const x = s * 1.8, z = -5.6; cylinder(k, V(x, 0, z), V(x, .55, z), .24, flat(gold, .15)); k.foliage(V(x, .95, z), .45, 500, .12, 1); }
  },
  paldea(k) {
    const oak = rgb('8a5530'), dark = rgb('4a2a18'), books = ['b03a32', '2f6a8a', 'c89a3a', '3f7a48', '6a3a78', 'd8c8a8'].map(rgb);
    room(k, { plaster: rgb('e0c89c'), trim: dark, ceil: 6, half: 4, floor: rgb('7a4a2c') });
    const shelf = (x, z, len, ry, high) => { const c = Math.cos(ry), s = Math.sin(ry), on = (u, y, v, size, color, a = 0) => k.box(x + u * c + v * s, y, z - u * s + v * c, ...size, color, a, ry);
      on(0, 0, -.2, [len, high, .06], tint(dark, .5)); for (const u of [-len / 2, len / 2]) on(u, 0, 0, [.12, high + .1, .48], oak); on(0, high, 0, [len + .2, .16, .56], oak);
      for (let y = .08; y < high - .4; y += .52) { on(0, y, 0, [len, .06, .44], oak); for (let u = -len / 2 + .09; u < len / 2 - .12;) { const w = span(.05, .11), h = span(.26, .42); if (rnd() < .93) on(u + w / 2, y + .06, .08, [w * .86, h, .2], books[rnd() * books.length | 0], .06); u += w; } } };
    for (const s of [-1, 1]) { for (const z of [-5.4, -8.4]) shelf(s * 2.9, z, 2.7, -s * Math.PI / 2, 2.9); shelf(s * 2.6, -12.5, 2.3, -s * .3, 3.6); }
    windowPane(k, 0, 1.6, -16.9, 2.6, 2.4, dark, .9, [rgb('ffd090'), rgb('3a78c8')]);
    for (const x of [-2.7, 2.7]) windowPane(k, x, 1.6, -16.9, 1.1, 2.3, dark, .8, [rgb('ffd090'), rgb('3a78c8')]);
    stairs(k, 0, -13.5, 3.6, 4, flat(oak, 0), .2, .55);
    for (const s of [-1, 1]) for (const z of [-4, -10]) { const x = s * 2.05; cylinder(k, V(x, 0, z), V(x, .05, z), .2, flat(dark)); k.bar(V(x, 0, z), V(x, 1.7, z), .03, .025, rgb('c89a50'), .2, 8); orb(k, V(x, 1.82, z), .14, rgb('ffdc98'), 3); }
    for (const s of [-1, 1]) { block(k, [s * 1.9, .62, -7], [.95, .08, 1.6], flat(oak, 0), { bevel: .02 }); for (const a of [-.4, .4]) for (const b of [-.7, .7]) k.bar(V(s * 1.9 + a, 0, -7 + b), V(s * 1.9 + a, .65, -7 + b), .035, .035, dark, 0, 8); for (let i = 0; i < 4; i++) block(k, [s * 1.9 + span(-.2, .2), .7 + i * .065, -6.7], [.34, .06, .26], flat(books[i], .1), { ry: span(-.5, .5) }); orb(k, V(s * 1.8, 1, -7.5), .15, rgb('70b8e8'), .5); k.bar(V(s * 1.8, .7, -7.5), V(s * 1.8, .88, -7.5), .06, .02, rgb('c89a50'), .2, 10); }
    for (let z = -3; z > -16; z -= 3) { line(k, Array.from({ length: 21 }, (_, i) => V(-4 + i * .4, 4.3 + Math.sin(i / 20 * Math.PI) * 1.5, z)), .11, oak, 0, 8); }
    gleam(k, 0, -13, 9, 2.4, rgb('ffc880'), .3);
  },
  sinnoh(k) {
    const wood = rgb('4a2c1e'), red = rgb('6a1624'), gold = rgb('c89a48');
    room(k, { plaster: rgb('94809c'), trim: wood, panel: 1.5, ceil: 5.4 });
    for (let x = -3.9; x <= 3.9; x += .65) k.box(x, 0, -16.9, .06, 5.4, .05, rgb('4c3a52'), 0);
    stairs(k, 0, -12, 3.2, 8, flat(wood, 0), .2, .45); surface(k, 2, 24, (u, v) => V(mix(-.8, .8, u), Math.max(0, Math.ceil(v * 8) * .2 - .25), mix(-2, -16, v)), flat(red, 0), { flip: true });
    for (const s of [-1, 1]) { line(k, [V(s * 1.75, .9, -11.6), V(s * .9, 2.5, -15.4), V(s * .9, 2.5, -16.6)], .07, wood, 0, 10); for (let i = 0; i < 9; i++) cylinder(k, V(s * (1.7 - i * .1), i * .19, -11.8 - i * .45), V(s * (1.7 - i * .1), .9 + i * .2, -11.8 - i * .45), .04, flat(wood, 0), { nu: 10 });
      for (const [z, h] of [[-5, 1.3], [-8.2, 1.5], [-11.4, 1.2]]) { block(k, [s * 3.83, 2, z], [.1, h + .24, 1.04], flat(gold, .12), { bevel: .04 }); block(k, [s * 3.77, 2.12, z], [.04, h, .8], flat(rgb('26303a'), .2), { bevel: .01 }); }
      for (const z of [-6.6, -9.8]) pillar(k, s * 2.75, z, 4.4, .2, flat(wood, 0), { flutes: 10, base: 0 }); }
    windowPane(k, 0, 2.4, -16.9, 2.1, 1.7, wood, 1.3, [rgb('90b0f0'), rgb('283878')]);
    for (const x of [-2.55, 2.55]) { block(k, [x, 2.2, -16.85], [1.25, 1.75, .1], flat(gold, .35), { bevel: .05 }); block(k, [x, 2.34, -16.78], [.97, 1.47, .05], flat(rgb('1c222c'), .1), { bevel: .01 }); disc(k, V(x, 3.25, -16.74), .22, .29, flat(rgb('b89a88'), .35)); disc(k, V(x, 2.62, -16.73), .4, .36, flat(rgb('3a2440'), .25)); for (const e of [-.08, .08]) orb(k, V(x + e, 3.3, -16.72), .028, rgb('ff3040'), 6); }
    for (const [x, z] of [[-1.9, -4.2], [1.95, -7], [-2.1, -10.5], [2.1, -12.8]]) { cylinder(k, V(x, 0, z), V(x, .06, z), .22, flat(gold, .15)); k.bar(V(x, 0, z), V(x, 1.45, z), .035, .025, gold, .2, 8); for (const d of [-.2, 0, .2]) { line(k, [V(x, 1.25, z), V(x + d, 1.3, z), V(x + d, 1.5 + (d ? 0 : .1), z)], .016, gold, .2); spike(k, V(x + d, 1.52 + (d ? 0 : .1), z), V(x + d, 1.72 + (d ? 0 : .1), z), .04, flat(rgb('ffa848'), 5), { nu: 8, nv: 5 }); } gleam(k, x, z + .2, 3, .4, rgb('ffa848'), .25); }
  },
  hisui(k) {
    const wood = rgb('7a4e2c'), paper = rgb('e8d4a8'), dark = rgb('402818');
    room(k, { plaster: rgb('c0a478'), trim: dark, ceil: 5 });
    const shoji = (x, z, ry, w = 1.5, h = 2.6) => { const c = Math.cos(ry), s = Math.sin(ry), on = (u, y, v, size, paint) => block(k, [x + u * c + v * s, y, z - u * s + v * c], size, paint, { ry, bevel: .008 }); on(0, .12, 0, [w, h, .04], p => [...tint(paper, .55 + .45 * ss(3, .4, p.y)), .6]); for (let i = 0; i <= 4; i++) on(-w / 2 + i * w / 4, .1, .04, [i % 4 ? .025 : .09, h, .04], flat(dark, 0)); for (let j = 0; j <= 6; j++) on(0, .1 + j * h / 6, .04, [w, j % 6 ? .025 : .09, .04], flat(dark, 0)); };
    for (const s of [-1, 1]) for (const z of [-5, -8.6, -12.2]) { shoji(s * 3.82, z, -s * Math.PI / 2, 2.8); cylinder(k, V(s * 3.7, 0, z - 1.8), V(s * 3.7, 5, z - 1.8), .15, flat(wood, 0)); }
    for (const x of [-2.55, -.95, .95, 2.55]) shoji(x, -16.9, 0);
    for (let z = -3; z > -17; z -= 2.8) { block(k, [0, 4.3, z], [7.9, .3, .28], flat(wood, 0), { bevel: .05 }); for (const s of [-1, 1]) k.bar(V(s * 3.7, 3.4, z), V(s * 2.6, 4.35, z), .08, .08, wood, 0, 8); }
    for (const x of [-2, 2]) cylinder(k, V(x, 0, -15), V(x, 4.4, -15), .18, flat(wood, 0));
    for (let x = -3.6; x < 3.7; x += .6) k.box(x, 3, -16.85, .05, 1.3, .04, dark, 0);
    block(k, [0, 0, -13.8], [3, .95, .8], flat(wood, 0), { bevel: .04 }); for (let i = -4; i <= 4; i++) block(k, [i * .32, .12, -13.38], [.27, .68, .03], flat(tint(wood, 1.35), 0));
    const lantern = (x, y, z) => { k.bar(V(x, y + .3, z), V(x, 4.4, z), .008, .008, dark, 0, 5); tube(k, V(x, y - .28, z), V(x, y + .28, z), v => .14 + .1 * Math.sin(v * Math.PI), (p, n, u, v) => [...rgb('ffb060'), v * 9 % 1 < .15 ? .5 : 1.9], { nu: 24, nv: 18 }); for (const d of [-.3, .28]) cylinder(k, V(x, y + d - .025, z), V(x, y + d + .025, z), .14, flat(dark, 0), { nu: 16, nv: 3 }); gleam(k, x, z, 4, .5, rgb('ffb060'), .2); };
    for (const [x, z] of [[-1.55, -3.8], [1.65, -6.6], [-1.8, -10]]) lantern(x, 2.75, z);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) block(k, [s * 2.7 + span(-.1, .1), i * .52, -6.2 + span(-.1, .1)], [.62, .5, .62], flat(tint(wood, span(.8, 1.3)), -.01), { ry: span(-.3, .3), bevel: .05 });
  },
  arandano(k) {
    const white = rgb('b8c8dc'), cyan = rgb('30e0ff'), navy = rgb('1c2c48');
    room(k, { plaster: rgb('5a7090'), trim: navy, ceil: 5.6, floor: rgb('2a4468') });
    for (let i = -3; i <= 3; i++) windowPane(k, i * 1.1, .4, -16.9, .9, 3.3, white, .75, [rgb('1aa0c0'), rgb('062044')], false);
    for (let i = 0; i < 70; i++) orb(k, V(span(-3.6, 3.6), span(.6, 3.6), -16.82), span(.012, .04), rgb('a0fff0'), 3);
    for (const [x, z] of [[-2.4, -5.6], [2.45, -7.4], [-2.5, -10.4], [2.5, -12.6]]) { cylinder(k, V(x, 0, z), V(x, .5, z), .55, flat(white, .03)); k.spin(x, .5, z, [[.56, 0], [.6, .04], [.5, .1]], cyan, 2, 1, 1, 32); for (let i = 0; i < 4; i++) crystal(k, V(x + span(-.2, .2), .55, z + span(-.2, .2)), V(span(-.3, .3), 1, span(-.3, .3)), span(.5, 1.3), .09, i % 2 ? cyan : rgb('c080ff'), 1); cylinder(k, V(x, 2.3, z), V(x, 2.55, z), .55, flat(white, .03)); for (let i = 0; i < 4; i++) { const a = i * 1.57 + .78; k.bar(V(x + Math.cos(a) * .52, .5, z + Math.sin(a) * .52), V(x + Math.cos(a) * .52, 2.3, z + Math.sin(a) * .52), .018, .018, white, .3, 6); } gleam(k, x, z + .5, 4, .8, cyan, .35); }
    for (const [y, r] of [[4.2, 1.7], [4.55, 1.1]]) line(k, Array.from({ length: 49 }, (_, i) => V(Math.cos(i / 48 * TAU) * r, y, -9 + Math.sin(i / 48 * TAU) * r)), .06, cyan, 2.4, 8);
    for (const x of [-1.5, 1.5]) line(k, [V(x, 5.5, 5), V(x, 5.5, -16.5)], .05, rgb('c8f4ff'), 2);
    for (const s of [-1, 1]) line(k, [V(s * 3.8, 3.5, 5), V(s * 3.8, 3.5, -16.8), V(0, 3.9, -16.8)], .045, cyan, 2);
    for (const s of [-1, 1]) for (const z of [-4.6, -8.8]) { block(k, [s * 1.85, .68, z], [.9, .08, 1.3], flat(white, 0), { bevel: .03 }); k.bar(V(s * 1.85, 0, z), V(s * 1.85, .7, z), .12, .09, navy, 0, 12); screen(k, s * 1.95, 1.05, z - .2, .55, .38, cyan, -s * .5); }
    for (let i = 0; i < 3; i++) line(k, Array.from({ length: 33 }, (_, j) => V(Math.cos(j / 32 * TAU) * .75, 3 + Math.sin(j / 32 * TAU) * .75 * Math.cos(i * 1.05), -15 + Math.sin(j / 32 * TAU) * .75 * Math.sin(i * 1.05))), .025, cyan, 3); orb(k, V(0, 3, -15), .28, cyan, 2);
  },
};
ROOMS.noroteo = ROOMS.hisui;
const buildHall = (k, region) => (ROOMS[region] ?? ROOMS.galar)(k);

/* ---------- Dimensión ---------- */
function vortex(k, c, colors, { arms = 7, radius = 17, turn = 4.2, width = 1.5, glow = 1.6 } = {}) {
  for (let a = 0; a < arms * 3; a++) { const color = colors[a % colors.length], start = a / (arms * 3) * TAU + span(-.15, .15), main = a % 3 === 0, reach = radius * span(.6, 1.1), lift = span(0, 2);
    ribbon(k, t => { const r = .5 + reach * t ** 1.35, q = start + turn * (1 - t) ** 1.2; return V(c.x + Math.cos(q) * r, c.y + Math.sin(q) * r * .8, c.z - 7 * (1 - t) + lift); }, t => (main ? width : width * .16) * Math.sin(Math.PI * Math.min(t * .9 + .05, 1)), (p, n, u, t) => [...tint(color, (1 - Math.abs(u - .5) * 1.7) * (.35 + .9 * noise(t * 14 + a, u * 3))), glow * (main ? .65 : 1.5) * (1.15 - t)]); }
  disc(k, V(c.x, c.y, c.z - 7), 2.4, 2, p => { const d = Math.min(Math.hypot(p.x - c.x, (p.y - c.y) * 1.2) / 2.4, 1); return [...blend([1, 1, 1], colors[0], Math.min(d * 2.2, 1)), 2.4 * (1 - d) + .25]; }, 40, 12);
}
const veined = (stone, vein, a = 4) => p => { const f = ss(.055, 0, Math.abs(n3(p, 1.5) - .5)); return [...blend(tint(stone, .5 + 1.1 * fbm(p, 1.7)), vein, f), f > .1 ? f * a : -.01]; };
function island(k, c, r, paint, under = 2.2) {
  const o = span(0, 30);
  surface(k, 30, 14, (u, v) => { const a = u * TAU, t = 1 - v, edge = r * (.7 + .65 * noise(Math.cos(a) * 1.7 + o, Math.sin(a) * 1.7)), radius = t < .25 ? edge * t * 4 : edge * (1 - ((t - .25) / .75) ** .8 * .97), y = t < .25 ? (noise(a * 3 + o, t * 9) - .5) * .18 : -((t - .25) / .75) * r * under * (.6 + .7 * noise(a * 2.6 + o, t * 4));
    return V(c.x + Math.cos(a) * radius, c.y + y, c.z + Math.sin(a) * radius); }, paint, { facet: .75 });
}
function cracks(k, color, count = 11) {
  const run = (x, z, a, width, steps) => {
    for (let j = 0; j < steps; j++) {
      const b = a + span(-.9, .9), nx = x + Math.cos(b) * .17, nz = z + Math.sin(b) * .17, left = 1 - j / steps;
      if (nz < -4.6 || nz > 1.5 || Math.hypot(nx, nz) < 1) return;
      k.bar(V(x, k.at(x, z) - .002, z), V(nx, k.at(nx, nz) - .002, nz), width * left, width * (left - 1 / steps), color, 3.5 * left + 1, 4);
      if (width > .011 && rnd() < .2) run(nx, nz, b + (rnd() < .5 ? -1 : 1) * span(.8, 1.4), width * .6, steps - j >> 1);
      x = nx; z = nz;
    }
  };
  for (let i = 0; i < count; i++) { const a = i / count * TAU + span(-.2, .2), d = span(1.15, 1.7); run(Math.cos(a) * d, Math.sin(a) * d, a, .018, 15); }
}
const RIFTS = {
  galar(k) {
    const pink = rgb('ff2a78'), paint = veined(rgb('5a2a48'), pink);
    vortex(k, V(0, 10, -38), ['ff1f6a', 'ff58b0', 'c0143c', 'ff90d0', '8a1ac0'].map(rgb), { radius: 19, width: 2.1 });
    for (const [x, y, z, r] of [[-2.2, 2.6, -8, .5], [2.5, 4, -11, .65], [-3.4, 5.6, -16, .9], [3.6, 1.6, -15, .8], [-1.6, 6.8, -20, .7], [5, 6.4, -24, 1.2], [-5.5, 2, -22, 1.3], [1.5, 5.2, -9, .25]]) rock(k, V(x, y, z), [r, r * .8, r], paint, { rough: .65, facet: .85 });
    for (const [x, z, h, r] of [[-2.2, -4.4, 2.3, .4], [2.3, -4.6, 1.6, .34], [-3, -5, 1.2, .5], [3.1, -3.4, 2.8, .45], [-1.7, -4.9, .8, .25]]) spike(k, V(x, k.at(x, z) - .5, z), V(x - Math.sign(x) * .25, h, z), r, paint, { nu: 16, nv: 16, facet: .85 });
    for (const [x, z, r] of [[-1.5, -.6, .25], [1.6, -1.8, .34], [-.9, 2.6, .2]]) rock(k, V(x, k.at(x, z), z), [r, r * .7, r], paint, { facet: .85 });
    cracks(k, pink);
    for (const [x, z] of [[-6, -30], [6.5, -34], [-9, -40]]) line(k, Array.from({ length: 14 }, (_, i) => V(x + span(-.6, .6), 14 - i * 1.3, z)), .09, rgb('ff70c0'), 3);
  },
  hisui(k) {
    const violet = rgb('b060ff'), paint = veined(rgb('3c3460'), violet), c = V(0, 6.8, -26);
    vortex(k, V(0, 6.8, -36), ['5a20c0', 'a060ff', '3040c0'].map(rgb), { arms: 4, radius: 13, width: 1.6, glow: .8 });
    for (const [s, w, a, color] of [[1, .42, 3, 'e8c8ff'], [1.16, .16, 4, '8a50ff'], [1.34, .06, 4, '60d0ff']]) ribbon(k, t => { const q = t * TAU, j = 1 + (noise(Math.cos(q) * 4 + s * 9, Math.sin(q) * 4) - .5) * .55; return V(c.x + Math.cos(q) * 3.4 * s * j, c.y + Math.sin(q) * 4.1 * s * j, c.z); }, () => w, flat(rgb(color), a), 130);
    for (const [x, y, z, r, color] of [[-1.9, 3.3, -6, .3, 'c890ff'], [2.1, 2.4, -7, .4, '70d8ff'], [-2.7, 1.2, -9, .55, 'ff80d0'], [2.7, 5, -12, .6, 'c890ff'], [-3, 5.8, -14, .7, '70d8ff'], [3.8, 1, -16, .9, 'c890ff'], [1.4, 4.4, -8, .16, 'ff80d0']]) { const p = V(x, y, z), at = Array.from({ length: 7 }, (_, i) => p.clone().add(V(Math.cos(i / 6 * TAU + x) * r, Math.sin(i / 6 * TAU + x) * r, Math.sin(i / 6 * TAU) * r * .6))); line(k, at, r * .055, rgb(color), 3.5); crystal(k, p, V(span(-1, 1), span(-1, 1), .4), r * 1.1, r * .2, rgb(color), .8); }
    for (const [x, y, z, r] of [[-2.4, .8, -6.5, .9], [2.8, 1.4, -9.5, 1.2], [-3.6, 3.4, -18, 1.6], [4.4, 7, -22, 1.5], [-5, 9, -28, 2]]) island(k, V(x, y, z), r, paint);
    cracks(k, violet, 9);
  },
  kalos(k) {
    const cyan = rgb('20e8ff'), magenta = rgb('ff30b0'), dark = rgb('141c3c');
    const building = (x, y, z, w, h, rz, ry = 0) => { const m = new Matrix4().makeRotationFromEuler(new Euler(0, ry, rz)).setPosition(x, y, z), P = (a, b, c) => V(a, b, c).applyMatrix4(m), paint = flat(dark, .12);
      for (let i = 0; i < 4; i++) { const at = (q, b) => { const a = q * Math.PI / 2 + Math.PI / 4; return P(Math.cos(a) * w * .7, b, Math.sin(a) * w * .7); }; quad(k, [at(i, 0), at(i + 1, 0), at(i + 1, h), at(i, h)], paint, P(0, h / 2, 0)); k.bar(at(i, 0), at(i, h), .035, .035, cyan, 2.6, 5); k.bar(at(i, h), at(i + 1, h), .035, .035, cyan, 2.6, 5); }
      for (let b = .25; b < h - .25; b += .42) for (let a = -w * .34; a < w * .4; a += .24) if (rnd() < .55) quad(k, [P(a, b, w * .52), P(a + .11, b, w * .52), P(a + .11, b + .22, w * .52), P(a, b + .22, w * .52)], flat(rnd() < .8 ? rgb('ffc468') : magenta, 2));
      for (let i = 0; i < 4; i++) { const at = q => { const a = q * Math.PI / 2 + Math.PI / 4; return P(Math.cos(a) * w * .76, h, Math.sin(a) * w * .76); }; tri(k, [at(i), at(i + 1), P(0, h + w * .55, 0)], Array(3).fill([...rgb('26345c'), .2]), P(0, h, 0)); } };
    building(-3, -1, -12, 1.4, 4.2, -.12, .2); building(3.4, 1.2, -15, 1.3, 3.6, .3, -.2); building(-4.4, 9.5, -22, 1.8, 4, 2.85); building(2.4, 11, -24, 1.6, 4.6, 3.3); building(-1.4, -3, -28, 2.2, 6, .06); building(6, -2, -30, 2.4, 8, .18); building(-7, 1, -34, 2.4, 7, -.3);
    for (let ring = 0; ring < 5; ring++) { const r = 4 + ring * 2.1, z = -30 - ring * 1.5; line(k, Array.from({ length: 7 }, (_, i) => V(Math.cos(i / 6 * TAU + ring * .2) * r, 7 + Math.sin(i / 6 * TAU + ring * .2) * r, z)), .09 + ring * .02, ring % 2 ? magenta : cyan, 3 - ring * .3); }
    orb(k, V(0, 7, -40), 1.4, rgb('b0f4ff'), 2);
    for (const [x, y, z, s] of [[-1.7, 3.2, -6, .26], [2, 4.2, -8, .34], [1.7, 1.6, -5, .18], [-2.6, 5, -11, .42], [2.6, 6.4, -13, .5]]) { const g = i => V(x + (i & 1 ? s : -s), y + (i & 2 ? s : -s), z + (i & 4 ? s : -s)).sub(V(x, y, z)).applyEuler(new Euler(.6, x, .4)).add(V(x, y, z)); for (let i = 0; i < 8; i++) for (const bit of [1, 2, 4]) if (!(i & bit)) k.bar(g(i), g(i | bit), .018, .018, x < 0 ? cyan : magenta, 3, 5); }
    for (let i = -5; i <= 5; i++) line(k, [V(i * .9, k.at(i * .9, -1.5) + .005, -1.5), V(i * .9, .005, -4.6)], .012, cyan, 1.6);
    for (const z of [-1.5, -2.5, -3.5, -4.6]) line(k, [V(-4.5, .006, z), V(4.5, .006, z)], .012, cyan, 1.6);
  },
  paldea(k) {
    const gems = ['b8f8ff', 'ff9ee4', 'fff0a8', 'a8b0ff', 'a8ffd0'].map(rgb), paint = veined(rgb('4a5a78'), rgb('c0f8ff'), 3);
    for (const [x, z, h, lean] of [[-2.3, -5.6, 3, .28], [2.5, -6.8, 3.6, -.3], [-3.3, -11, 5, .22], [3.4, -13, 4.4, -.18], [-4.6, -19, 8, .35], [4.8, -21, 9, -.3], [-2, -26, 6, .1], [1.8, -30, 7, -.1]]) { const base = V(x, -2.5, z), dir = V(lean, 1, .05); crystal(k, base, dir, h + 2.5, h * .11 + .1, gems[Math.abs(x * 2 | 0) % 5], .55); for (let i = 0; i < 4; i++) crystal(k, base.clone().add(V(span(-.6, .6), 0, span(-.4, .4))), dir.clone().add(V(span(-.5, .5), 0, 0)), h * span(.4, .7) + 2, h * .06 + .05, gems[(i + (z & 3)) % 5], .55); }
    for (const [x, y, z, s] of [[-1.6, 3.6, -7, .5], [1.9, 4.4, -9, .65], [.3, 6.2, -14, .9], [-3.4, 7, -18, 1.1], [3.6, 8, -20, 1.2]]) { const c = V(x, y, z), color = gems[(x * 3 & 7) % 5]; crystal(k, c, V(.15, 1, 0), s, s * .28, color, 1.2); crystal(k, c, V(-.15, -1, 0), s * .8, s * .28, color, 1.2); }
    disc(k, V(0, 12, -48), 9, 9, p => { const d = Math.hypot(p.x, p.y - 12) / 9; return [...blend(rgb('f0ffff'), rgb('285078'), Math.min(d * 1.6, 1)), 1.8 * (1 - d) + .2]; }, 48, 14);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; ribbon(k, t => V(Math.cos(a) * (2 + t * 14), 12 + Math.sin(a) * (2 + t * 14), -47), t => .1 + t * .8, (p, n, u, t) => [...gems[i % 5], (1 - t) * 1.1 * (1 - Math.abs(u - .5) * 2)], 20); }
    for (const [x, z, r] of [[-1.6, -1.4, .28], [1.7, -.8, .22], [-2.4, -3.6, .6], [2.6, -3.8, .7], [-.9, 2.5, .2]]) rock(k, V(x, k.at(x, z), z), [r, r * .65, r], paint);
    for (let i = 0; i < 26; i++) { const s = i % 2 ? -1 : 1, x = s * span(1.3, 3), z = span(-4.6, 1); crystal(k, V(x, k.at(x, z) - .05, z), V(span(-.5, .5), 1, span(-.5, .5)), span(.15, .6), span(.03, .08), gems[i % 5], .8); }
  },
  sinnoh(k) {
    const stone = rgb('686c90'), grass = rgb('3c8c70'), teal = rgb('50f0d8'), paint = (p, n) => { const c = blend(tint(stone, .3 + 1.2 * fbm(p, 1.7)), grass, ss(.55, .85, n.y)), vein = ss(.6, .7, fbm(p, 2.6)); return [...blend(c, teal, vein), .12 + vein * .9]; };
    vortex(k, V(0, 11, -40), ['0a3a48', '2a1458', '10584c', '501440'].map(rgb), { arms: 5, radius: 22, width: 2.8, glow: .4, turn: 2.6 });
    const tree = (x, y, z, s, up) => { const fork = V(x, y + up * s, z); k.bar(V(x, y, z), fork, .1 * s, .06 * s, rgb('2c2438'), -.01, 8); for (let i = 0; i < 6; i++) { const a = i * 2.4, end = fork.clone().add(V(Math.cos(a) * .55 * s, up * span(.1, .7) * s, Math.sin(a) * .55 * s)); k.bar(fork, end, .045 * s, .015 * s, rgb('2c2438'), -.01, 6); k.foliage(end, .36 * s, 120, .12 * s); } };
    for (const [x, y, z, r, flip] of [[-2, 1.2, -7, 1, 1], [2.1, 3.4, -9, 1.1, -1], [-2.4, 5.4, -13, 1.4, -1], [3, .8, -14, 1.5, 1], [-1.1, 3.6, -20, 1.4, 1], [1.4, 7.6, -18, 1.4, -1], [-6, 1.5, -27, 2.6, 1], [6.2, 6, -28, 2.4, 1], [0, 13, -30, 2, -1]]) {
      const c = V(x, y, z), mirrored = flip < 0;
      if (mirrored) { const from = k.p.length; island(k, c, r, paint); for (let i = from + 1; i < k.p.length; i += 3) { k.p[i] = 2 * y - k.p[i]; k.n[i] = -k.n[i]; } } else island(k, c, r, paint);
      tree(x - r * .2, y, z, r * .85, flip); tree(x + r * .45, y, z + r * .2, r * .5, flip);
      if (r > 1.1) ribbon(k, t => V(x + r * .6, y - t * flip * 4, z + r * .55), t => .28 * (1 - t * .6), (p, n, u, t) => [...tint(teal, .4 + noise(t * 22, u * 4)), 1.7 * (1 - t)], 24);
    }
    for (let i = 0; i < 14; i++) rock(k, V(span(-4, 4), span(3.4, 9), span(-24, -8)), [.16, .2, .16], paint, { nu: 10, nv: 7, facet: .9 });
    for (const [x, z, r] of [[-1.7, -1, .3], [1.8, -2.2, .4], [-2.5, -4, .7], [2.7, -4.3, .55]]) rock(k, V(x, k.at(x, z), z), [r, r * .7, r], paint, { facet: .85 });
    cracks(k, teal, 7);
  },
  kanto(k) {
    const paint = veined(rgb('2c3a66'), rgb('70d0ff'), 3), tones = ['40a0ff', '9050ff', '30f0e0', 'e0f0ff', 'ff60c0'].map(rgb);
    for (let i = 0; i < 15; i++) { const z = -9 - i * 2.4, r = 5.4 - i * .12, cx = Math.sin(i * .5) * 1.3 * ss(0, 6, i), cy = 3.4 + i * .42, color = tones[i % 5], o = i * 3.1;
      for (const [d, w, a] of [[0, .26, 1.5], [.5, .06, 3]]) ribbon(k, t => { const q = t * TAU + i * .4, j = 1 + (noise(Math.cos(q) * 2.2 + o, Math.sin(q) * 2.2) - .5) * .6 + d * .12; return V(cx + Math.cos(q) * r * j, cy + Math.sin(q) * r * j, z - d); }, t => w * (.3 + 1.4 * noise(t * 17 + o, d)), (p, n, u, t) => [...tint(color, .35 + .9 * noise(t * 30 + o, u * 2)), a], 90); }
    vortex(k, V(.8, 9, -40), tones.slice(0, 3), { arms: 5, radius: 11, width: 1.1, glow: 1.1 });
    for (const [x, y, z, r] of [[-2, 2.8, -7, .34], [2.2, 3.8, -9, .5], [-2.8, 4.8, -13, .6], [2.8, 1.2, -12, .7], [1.6, 6, -17, .5]]) rock(k, V(x, y, z), [r, r * 1.2, r], paint, { rough: .6, facet: .85 });
    for (const [x, z, r] of [[-1.6, -1.2, .26], [1.75, -2, .36], [-2.6, -4, .6], [2.7, -4, .5]]) rock(k, V(x, k.at(x, z), z), [r, r * .7, r], paint, { facet: .85 });
    cracks(k, rgb('50c8ff'));
  },
};
RIFTS.noroteo = RIFTS.arandano = RIFTS.hisui;
const buildRift = (k, region) => (RIFTS[region] ?? RIFTS.kalos)(k);

/* ---------- Los lugares en números ---------- */
const CAVE = { sun: [.25, .45, -1], light: 'b4ccff', power: 1.25, zenith: '05070f', horizon: '18243c', fog: '1c2a48', ambient: '98a8e0', grass: '223040', tip: '405060', ground: '4a4658', leaf: '203020', leafTip: '405040',
  relief: [.7, 0], path: [.6, .25], basin: [2.4, 4.2, .75, -1], water: { level: -.3, color: [.012, .12, .2] }, turf: [0, 0, 0], bare: [.2, .18, .23], rough: .15, far: 'none', roof: 1, haze: 1.5, mist: .3, drift: [0, 0, .7], mote: [.25, .5, 1], crowd: 170 };
const VOLCANO = { sun: [-.55, .3, -1], light: 'ff9a60', power: 1.8, zenith: '1a0a10', horizon: 'b8381c', fog: '54180f', ambient: 'd09098', grass: '201512', tip: '301c14', ground: '3a2a26', leaf: '201810', leafTip: '302018',
  relief: [1, 0], basin: [2.6, 6, 1, .12], water: { level: -.42, color: [1, .2, 0] }, lava: 1, turf: [0, 0, 0], bare: [.085, .05, .04], rough: .5, path: [.5, .3], far: 'volcano', rocks: [[.028, .016, .016], [.07, .032, .026]], haze: 1.3, mist: .25, drift: [-.35, .12, 1], mote: [2.6, .7, .12], crowd: 320 };
const RUIN = { sun: [-.12, .24, -1], light: 'ffd9a0', power: 1.9, zenith: '22366e', horizon: 'e0a878', fog: '8a7890', ambient: '8c9ccc', grass: '56683a', tip: 'b0b068', ground: '3c3a2c', leaf: '2c4a28', leafTip: '7c9448',
  relief: [.5, 0], turf: [.55, .25, .55], bare: [.2, .17, .13], pave: -1.5, floor: [.22, .2, .18], far: 'peaks', rocks: [[.08, .09, .14], [.16, .15, .2]], haze: 1.2, mist: .4, drift: [.05, .15, .8], crowd: 200 };
const HALL = { sun: [-.25, .7, -.7], light: 'ffe4c0', power: 1.1, zenith: '0a0c14', horizon: '202430', fog: '282838', ambient: 'b0aec4', grass: '303030', tip: '404040', ground: '30303a', leaf: '27502c', leafTip: '6a9a4a',
  relief: [0, 0], turf: [0, 0, 0], pave: 9, floor: [.16, .15, .17], bare: [.1, .1, .1], far: 'none', roof: 1, haze: .6, lampPower: .3, drift: [.03, 0, .5], mote: [.5, .4, .25], crowd: 90 };
const RIFT = { sun: [.5, .55, -1], light: 'd8b0ff', power: 1.2, zenith: '07031a', horizon: '40146a', fog: '2a1050', ambient: '9a80d0', grass: '201830', tip: '403060', ground: '140c28', leaf: '14404a', leafTip: '40b0a0',
  stars: .9, relief: [.35, 0], basin: [4.6, 5.4, 16, 0], turf: [0, 0, 0], bare: [.04, .025, .08], rough: .7, far: 'none', haze: .45, drift: [-.18, .1, 1.1], mote: [1.2, .7, 2], crowd: 420 };

export const cueva = { ...CAVE, build: buildCave, regions: {
  galar: { ambient: 'c8b8cc', fog: '2c2438', light: 'ffd8b0', mote: [1, .7, .4] }, sinnoh: { ambient: '9c98ec', fog: '221e4c' }, hisui: { ambient: '90a4dc', fog: '1c2444' },
  paldea: { ambient: 'f0d8c0', fog: '6c4c30', ground: '7a5a40', bare: [.34, .22, .12], light: 'fff4e0', power: 1.5, mote: [1, 1, 1.2] }, noroteo: { ambient: 'ccaca4', fog: '34201c', ground: '4c3028', bare: [.22, .12, .08], light: 'ffb880', lampPower: .4, lamps: [[-1.75, 1.6, -4], [1.95, 1.6, -8.5], [-2, 1.6, -13]], mote: [1, .5, .15] },
  arandano: { ambient: '88c4e4', fog: '0c3448', mote: [.3, 1, .9] }, kalos: { ambient: 'c0c8f4', fog: '303c60', mote: [.8, .9, 1.2] } } };
export const volcan = { ...VOLCANO, build: buildVolcano, regions: {
  kanto: { zenith: '2a1c38', horizon: 'e8642c', fog: '6a2818' }, hisui: { zenith: '140c18', fog: '40141a', crowd: 500 }, galar: { zenith: '1c0818', horizon: 'c0204c', fog: '50101e', light: 'ff7090', mote: [2.6, .4, .5] },
  sinnoh: { zenith: '1a1020' }, paldea: { zenith: '3a2430', horizon: 'f08838', fog: '7a3418' }, noroteo: { horizon: 'c85030' } } };
export const ruinas = { ...RUIN, build: buildRuins, regions: {
  sinnoh: { zenith: '141040', horizon: '9a68a8', fog: '584874', light: 'e8d0ff', stars: .5, ambient: '98a0d8' },
  hisui: { zenith: '2a4a86', horizon: 'f0c8a0', fog: '98a4c0', ground: 'b8c4d8', bare: [.55, .62, .76], turf: [0, 0, 0], floor: [.36, .38, .44], snow: [.85, .9, 1], mote: [.9, .95, 1], drift: [.3, .2, 1], crowd: 500 },
  galar: { zenith: '10244c', horizon: '8098c0', fog: '5a6c90', light: 'cfe0ff', power: 1.5, ground: 'a8b8d0', bare: [.5, .58, .74], turf: [0, 0, 0], floor: [.26, .3, .4], mote: [.9, .95, 1], drift: [.35, .25, 1], crowd: 600 },
  kanto: { sun: [-.2, .34, -1], zenith: '0c0820', horizon: '4a2c6c', fog: '33244e', light: 'b8a0ff', power: 1, ambient: '8c80bc', stars: .8, mist: 1, lampPower: .45, lamps: [[-1.7, .7, -3.1], [1.75, .7, -5.3], [-1.55, .7, -9.4]], far: 'hills', rocks: [[.02, .01, .04], [.04, .03, .08]], turf: [.5, .2, .55], grass: '3c4858', tip: '8088a8', ground: '221c30', pave: -999, mote: [.8, .6, 1.6] },
  paldea: { turf: [.45, .15, .5], zenith: '1a0c30', horizon: 'c05c50', fog: '5c3450', light: 'ffa880', far: 'mesas', pave: -12, grass: '6a5c38', tip: 'c0a060', ground: '4c3424', bare: [.24, .15, .09], mote: [1.3, .5, 1.8] },
  noroteo: { zenith: '1c3058', horizon: 'f0a060', fog: '7c6070', far: 'hills', rocks: [[.03, .07, .05], [.07, .12, .08]], pave: -999, path: [0, .1], bare: [.3, .26, .2], turf: [.8, .25, .5], lampPower: .4, lamps: [[-1.5, 1, -2.8], [1.55, 1, -2.8], [0, 2, -20]] },
  kalos: { zenith: '0e1c48', horizon: '7c80c0', fog: '485080', light: 'c8d0ff', stars: .7, far: 'hills', pave: -999, turf: [.8, .3, .5], rocks: [[.03, .05, .08], [.06, .09, .13]] },
  arandano: { zenith: '0c3454', horizon: '80c8c0', fog: '40707c' } } };
export const interior = { ...HALL, build: buildHall, regions: {
  kanto: { light: 'd0e0ff', ambient: 'a0b0cc', fog: '1c2838', lamps: [[-1.5, 3.15, -4], [1.6, 3.15, -7.5], [-.3, 3.15, -11]] },
  galar: { sun: [.1, .8, -.6], light: 'e0e8ff', power: 1.4, ambient: 'a8a4d0', zenith: '040616', fog: '2c2054', horizon: '402868', pave: -999, ground: '24602e', bare: [.02, .12, .04], lampPower: 0, haze: .8, mote: [1, .6, 1], crowd: 250 },
  kalos: { ambient: 'b0a4b8', lamps: [[0, 3.6, -8], [0, 4, -12], [-1.8, 1.4, -5.6]], floor: [.2, .14, .15], mote: [.9, .7, .35] },
  paldea: { light: 'ffd8a0', power: 1.4, ambient: 'bca490', fog: '3c2818', floor: [.16, .08, .04], lamps: [[-2.05, 1.8, -4], [2.05, 1.8, -4], [0, 3, -13]] },
  sinnoh: { light: 'b8c8ff', power: 1.5, ambient: 'c8b4ec', fog: '3c2c50', floor: [.14, .08, .07], lampPower: .55, lamps: [[-1.9, 1.7, -4.2], [1.95, 1.7, -7], [-2.1, 1.7, -10.5]] },
  hisui: { light: 'ffdcae', ambient: 'b09c8c', fog: '34261a', floor: [.17, .11, .055], lampPower: .36, lamps: [[-1.55, 2.6, -3.8], [1.65, 2.6, -6.6], [-1.8, 2.6, -10]] },
  noroteo: { light: 'ffdcae', ambient: 'b09c8c', fog: '34261a', floor: [.17, .11, .055], lampPower: .36, lamps: [[-1.55, 2.6, -3.8], [1.65, 2.6, -6.6], [-1.8, 2.6, -10]] },
  arandano: { light: 'c0f0ff', ambient: '8cb0d0', fog: '10283c', floor: [.07, .12, .2], lampPower: 0, mote: [.3, .9, 1] } } };
export const dimension = { ...RIFT, build: buildRift, regions: {
  galar: { light: 'ff90c0', zenith: '18021c', horizon: 'a0145c', fog: '50082c', ambient: 'c078a8', ground: '200a18', bare: [.07, .012, .035], mote: [2.2, .3, 1] },
  kalos: { light: 'a0e8ff', zenith: '030a22', horizon: '1c3c80', fog: '102250', ambient: '7ca0d8', ground: '070c20', bare: [.012, .025, .07], mote: [.3, 1.4, 2], rough: 0 },
  paldea: { light: 'e8ffff', power: 1.5, zenith: '06182c', horizon: '4c8ca0', fog: '1c4860', ambient: 'b0c8e0', ground: '14283c', bare: [.04, .09, .14], stars: .7, mote: [1.4, 1.6, 2] },
  sinnoh: { light: 'a0ffe8', zenith: '040814', horizon: '1c2444', fog: '14182c', ambient: '80a8b8', ground: '10141c', bare: [.025, .04, .05], mote: [.4, 1.4, 1.2], drift: [-.25, 0, 1.1] },
  kanto: { light: 'b0d8ff', zenith: '02061e', horizon: '183490', fog: '0c1a50', ambient: '80a0e0', ground: '080e28', bare: [.014, .022, .07], mote: [.6, 1.3, 2.4] } } };
