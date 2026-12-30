// Costa, lago, nieve y desierto.
import { ConeGeometry, CylinderGeometry, Quaternion } from './vendor/three.js';
import { V, mix, noise, rnd, span, ss } from './kit.js';

/* ---------- Mallas suaves pintadas vértice a vértice ---------- */
const fbm = (x, y) => noise(x, y) * .57 + noise(x * 2.1 + 7, y * 2.1) * .29 + noise(x * 4.3, y * 4.3 + 3) * .14;
const tint = (c, f) => c.map(v => v * f), blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
function surf(k, nu, nv, at, color, glow = 0, wrap = false) {
  const w = nu + 1, P = [], N = [], tris = [], e = V(0, 0, 0), f = V(0, 0, 0);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { P.push(V(...at(i / nu, j / nv))); N.push(V(0, 0, 0)); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * w + i; tris.push(a, a + 1, a + w, a + 1, a + w + 1, a + w); }
  for (let t = 0; t < tris.length; t += 3) { const [a, b, c] = tris.slice(t, t + 3); e.subVectors(P[b], P[a]); f.subVectors(P[c], P[a]); e.cross(f); N[a].add(e); N[b].add(e); N[c].add(e); }
  if (wrap) for (let j = 0; j <= nv; j++) { N[j * w].add(N[j * w + nu]); N[j * w + nu].copy(N[j * w]); }
  const C = N.map((n, i) => { n.normalize(); return typeof color === 'function' ? color(P[i], n) : color; });
  for (const i of tris) { k.p.push(P[i].x, P[i].y, P[i].z); k.n.push(N[i].x, N[i].y, N[i].z); k.c.push(C[i][0], C[i][1], C[i][2], C[i][3] ?? glow); }
}
function rock(k, [x, y, z], [sx, sy, sz], color, { seg = 30, jag = .34, glow = -.01 } = {}) {
  const s = rnd() * 60;
  surf(k, seg, seg * .6 | 0, (u, v) => {
    const a = u * 6.283 + 1.5708, t = v * 3.1416, dx = Math.sin(t) * Math.cos(a), dy = -Math.cos(t), dz = -Math.sin(t) * Math.sin(a);
    const r = 1 + jag * (2.2 * (fbm(dx * 1.6 + dy + s, dz * 1.6 - dy) - .5) - .7 * Math.abs(noise(dx * 3.5 + s, (dz + dy) * 3.5) - .5));
    return [x + dx * r * sx, y + dy * r * sy, z + dz * r * sz];
  }, color, glow, true);
}
// Pared de acantilado de `from` a `to` (x, z), con su meseta detrás.
function cliff(k, [x0, z0], [x1, z1], h, color, { nu = 110, deep = 3, flute = .55, base = -1.5, glow = -.01 } = {}) {
  const s = rnd() * 60;
  surf(k, nu, 26, (u, v) => {
    const top = Math.max(v - .75, 0) * 4, up = Math.min(v / .75, 1), x = mix(x0, x1, u), end = ss(0, .16, u) * ss(1, .72, u);
    const y = mix(base, h * (.82 + .36 * fbm(u * 5 + s, 1)) * mix(.12, 1, end), up) + top * (noise(x * .8, top * 3) - .4) * .5;
    const bulge = flute * ((fbm(x * 1.1 + s, y * .25) - .5) * 2.4 + Math.abs(noise(x * 3.2 + s, y * .5) - .5) * 1.3 + .45 * ss(.4, .6, noise(x * .5, y * 2.6)) + .2 * fbm(x * 5, y * 5));
    return [x, y, mix(z0, z1, u) + bulge - up * up * .7 - top * deep];
  }, color, glow);
}
const sheet = (k, { nu, nv, x = 30, z0 = 6, z1 = -60 }, h, color, glow) => surf(k, nu, nv, (u, v) => { const z = mix(z0, z1, v ** 1.5), px = (u - .5) * 2 * Math.min(x, 3 + (6 - z) * .5); return [px, h(px, z), z]; }, color, glow);
function disc(k, x, y, z, r, color, { notch = .5, turn = rnd() * 6.283, glow = 0 } = {}) {
  surf(k, 20, 1, (u, v) => { const a = turn + u * (6.283 - notch), q = mix(1, .04, v) * r; return [x + Math.cos(a) * q, y + v * .006, z - Math.sin(a) * q]; }, color, glow);
}
// Hoja larga que sale de `root` hacia el ángulo `a`, sube y cae.
function frond(k, root, a, len, lift, droop, width, color, teeth = 0) {
  for (const side of [-1, 1]) surf(k, teeth || 5, 1, (u, v) => {
    const w = width * Math.sin(3.1416 * (.06 + .94 * u) ** .7) * (teeth && Math.round(u * teeth) % 2 ? .45 : 1) * v * side, out = len * u;
    return [root.x + Math.cos(a) * out - Math.sin(a) * w, root.y + lift * len * u - droop * len * u * u - Math.abs(w) * .25, root.z - Math.sin(a) * out - Math.cos(a) * w];
  }, color);
}

/* ---------- Plantas y piezas ---------- */
function palm(k, x, z, h, lean) {
  const y = k.at(x, z) - .2, at = t => V(x + lean * t * t, y + h * t, z);
  for (let i = 0; i < 16; i++) k.bar(at(i / 16), at((i + 1.05) / 16), .13 * (1 - i / 40), .095 * (1 - i / 40), tint([.2, .12, .065], i % 2 ? 1 : .72), -.01, 12);
  const top = at(1);
  for (let i = 0; i < 11; i++) frond(k, top, i * 2.4 + rnd() * .5, span(1.3, 1.75), span(.35, .95), span(.8, 1.1), .24, tint([.06, .17, .025], span(.8, 1.5)), 26);
  for (let i = 0; i < 4; i++) rock(k, [top.x + span(-.14, .14), top.y - .14, top.z + span(-.1, .14)], [.1, .11, .1], [.17, .09, .03], { seg: 10, jag: .05 });
}
function pine(k, x, y, z, s, lean = 0) {
  const at = t => V(x + lean * s * t * t, y + 2.3 * s * t, z);
  for (let i = 0; i < 6; i++) k.bar(at(i / 6), at((i + 1) / 6), .11 * s * (1 - i / 9), .09 * s * (1 - i / 9), [.11, .06, .035], -.01, 8);
  for (let i = 0; i < 7; i++) { const t = .45 + i * .095, a = i * 2.4 + rnd(), r = s * (1.05 - t * .8), end = at(t).add(V(Math.cos(a) * r, s * .12, Math.sin(a) * r * .7));
    k.bar(at(t), end, .035 * s, .015 * s, [.11, .06, .035], -.01, 5); k.foliage(end, s * mix(.55, .3, i / 6), 150 * Math.min(s, 1.2) | 0, .09 * s, .38); }
  k.foliage(at(1), .34 * s, 120, .08 * s, .6);
}
const SNOW = [.74, .82, .96];
function fir(k, x, z, h, { snow = .7, seg = 22, tiers = 8 } = {}) {
  const y = k.at(x, z) - .15, needle = [.018, .055, .042];
  k.bar(V(x, y, z), V(x, y + h * .9, z), h * .035, h * .008, [.07, .045, .035], -.01, 7);
  for (let i = 0; i < tiers; i++) { const t = i / tiers, R = h * .27 * (1 - t * .86) * span(.9, 1.12), base = y + h * (.1 + .8 * t), s = rnd() * 40;
    for (const [rad, lift, color, glow] of [[1, 0, needle, -.01], [.86, .02, SNOW, 0]]) { if (glow === 0 && !snow) continue;
      surf(k, seg, 3, (u, v) => { const a = u * 6.283, q = 1 - v, jag = 1 - .42 * noise(a * 5.5 + s, i) * q, r = R * rad * q * jag * (glow ? 1 : mix(.72, 1, snow)) + h * .012;
        return [x + Math.cos(a) * r, base + h * (lift + .19 * v ** 1.5 * (1 - t * .3)) - h * .025 * noise(a * 9 + s, 2) * q, z - Math.sin(a) * r]; }, color, glow, true); } }
  if (snow) k.put(new ConeGeometry(h * .035, h * .12, 10).translate(x, y + h * .98, z), SNOW);
}
const rocky = (base, { top, level = -99, high = .55, patch = 2.2 } = {}) => (p, n) => {
  const c = tint(base, .65 + .7 * fbm(p.x * patch + p.y * .7, p.z * patch + p.y * 2.6));
  if (p.y < level + .16) return tint(c, .35);
  if (top && n.y + (fbm(p.x * 3, p.z * 3) - .5) * .9 > high) return tint(top, .7 + .6 * noise(p.x * 7, p.z * 7));
  return c;
};
function torii(k, x, y, z, s, ry = 0) {
  const red = [.55, .045, .02], dark = [.035, .03, .032], c = Math.cos(ry), sn = Math.sin(ry), at = (u, v) => V(x + u * c * s, y + v * s, z - u * sn * s);
  for (const u of [-1, 1]) { k.bar(at(u * .82, -.6), at(u * .72, 2.05), .14 * s, .11 * s, red, 0, 16); k.bar(at(u * .83, -.6), at(u * .81, .18), .19 * s, .18 * s, dark, 0, 14); }
  k.box(x, y + 1.55 * s, z, 2.05 * s, .15 * s, .13 * s, red, 0, ry); k.box(x, y + 1.7 * s, z, .13 * s, .36 * s, .12 * s, red, 0, ry);
  for (const [v, h, d, col] of [[2.02, .16, .22, red], [2.18, .13, .3, dark]]) for (let i = -8; i < 8; i++) k.bar(at(i * .16, v + h / 2 + .0032 * i * i * (col === dark ? 1 : .8)), at((i + 1) * .16, v + h / 2 + .0032 * (i + 1) ** 2 * (col === dark ? 1 : .8)), h * s * .62, h * s * .62, col, 0, 10);
}
// Cúpula de Arándano: retícula de hexágonos sobre el cielo.
function dome(k) {
  const R = 74, at = (a, e) => V(Math.sin(a) * Math.cos(e) * R, Math.sin(e) * R - 4, -Math.cos(a) * Math.cos(e) * R + 6), step = .13;
  for (let j = 0; j < 9; j++) for (let i = -8; i <= 8; i++) { const a = (i * 1.5) * step, e = (j + (i & 1) / 2) * step * .866 + .02;
    const q = n => at(a + Math.cos(n * 1.047) * step * .5, e + Math.sin(n * 1.047) * step * .5);
    for (let n = 0; n < 3; n++) { const a = q(n), b = q(n + 1); k.put(new CylinderGeometry(.11, .11, a.distanceTo(b), 4, 1, true).applyQuaternion(new Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize())).translate(...a.lerp(b, .5).toArray()), [.45, .7, .9], .45); } }
}
function house(k, x, y, z, w, h, d, ry, roof, wall = [.82, .78, .7]) {
  k.box(x, y - .4, z, w, h + .4, d, wall, 0, ry);
  k.put(new ConeGeometry(.74, h * .42, 4).rotateY(Math.PI / 4).scale(w, 1, d).rotateY(ry).translate(x, y + h * 1.21, z), roof, -.01);
  for (let i = 0; i < 3; i++) k.box(x + (i - 1) * w * .28 * Math.cos(ry) + Math.sin(ry) * d / 2, y + h * .4, z - (i - 1) * w * .28 * Math.sin(ry) + Math.cos(ry) * d / 2, w * .12, h * .28, .05, [.03, .06, .11], 0, ry);
}
function pebbles(k, n, color, x = 2.6, z0 = 2, z1 = -5) {
  for (let i = 0; i < n; i++) { const cx = span(-x, x), cz = span(z1, z0), big = span(.03, .085);
    for (let j = 0; j < 3; j++) { const px = cx + span(-.2, .2), pz = cz + span(-.2, .2), r = big * (j ? span(.25, .55) : 1); if (Math.abs(px) > .75 || Math.abs(pz) > .9) rock(k, [px, k.at(px, pz) + r * .15, pz], [r * 1.4, r * .6, r], tint(color, span(.8, 1.8)), { seg: j ? 6 : 8, jag: .2 }); } }
}
function boulders(k, list, color) {
  for (const [x, z, r, tall = .75] of list) rock(k, [x, k.at(x, z) + r * tall * .25, z], [r, r * tall, r * .85], color, { seg: r > .5 ? 36 : 20 });
}
function tufts(k, spots, color, n = 34, len = .42) {
  for (const [x, z, s = 1] of spots) { const root = V(x, k.at(x, z) - .03, z); for (let i = 0; i < n * s | 0; i++) frond(k, root.clone().add(V(span(-.12, .12) * s, 0, span(-.12, .12) * s)), rnd() * 6.283, len * s * span(.5, 1.2), span(1, 2.6), span(.3, 1.2), .009 * s, tint(color, span(.6, 1.5))); }
}

/* ---------- Costa: arena húmeda, rocas con algas y mar hasta el horizonte ---------- */
const ALGAE = [.05, .11, .015];
function shore(k, stone, level = -.4) {
  const paint = rocky(stone, { top: ALGAE, level, high: .62 });
  boulders(k, [[-1.75, -.9, .5], [-2.05, -.1, .35], [1.6, -2.3, .34, .6], [-2.2, -4.6, .75], [-1.5, -5.6, .4], [2.7, -6.2, .8, .9], [2.1, -7, .42], [-3.3, -8.5, 1.1, .8]], paint);
  rock(k, [-.98, -.04, 2.3], [.34, .24, .3], paint);
  for (const [x, z, r] of [[1.9, -10, .5], [-1.7, -13, .65], [3.6, -15, .9]]) rock(k, [x, level, z], [r, r * .7, r * .8], paint);
  pebbles(k, 34, [.3, .22, .15]);
  const drift = [.26, .2, .14], log = [V(1.05, .03, .9), V(1.42, .1, .2), V(1.7, .06, -.5), V(2.15, .12, -.9)];
  for (let i = 0; i < 3; i++) k.bar(log[i], log[i + 1], .1 - i * .018, .085 - i * .018, tint(drift, 1 - i * .1), -.01, 12); k.bar(log[1], V(1.75, .42, .1), .045, .012, drift, -.01, 8);
  tufts(k, [[-1.3, .7, .8], [-1.75, -1.6], [2.1, -1.5, .9]], [.2, .24, .07], 40);
}
function lighthouse(k, x, y, z, s) {
  const white = [.8, .77, .7], red = [.5, .05, .03], dark = [.04, .045, .055];
  k.spin(x, y, z, [[1.15 * s, -.6], [1.1 * s, .5 * s], [.88 * s, 2.2 * s]], white, -.001); k.spin(x, y, z, [[.88 * s, 2.2 * s], [.78 * s, 3.2 * s]], red, -.001); k.spin(x, y, z, [[.78 * s, 3.2 * s], [.62 * s, 4.9 * s]], white, -.001);
  k.spin(x, y, z, [[.62 * s, 4.9 * s], [.98 * s, 5 * s], [.98 * s, 5.14 * s], [.5 * s, 5.14 * s]], dark);
  for (let i = 0; i < 14; i++) { const a = i / 14 * 6.283; k.bar(V(x + Math.cos(a) * .93 * s, y + 5.1 * s, z + Math.sin(a) * .93 * s), V(x + Math.cos(a) * .93 * s, y + 5.55 * s, z + Math.sin(a) * .93 * s), .03 * s, .03 * s, dark, 0, 4); }
  k.spin(x, y, z, [[.93 * s, 5.53 * s], [.93 * s, 5.58 * s]], dark); k.spin(x, y, z, [[.46 * s, 5.14 * s], [.46 * s, 5.95 * s]], [1, .72, .34], 2.6, 1, 1, 10); k.spin(x, y, z, [[.66 * s, 5.95 * s], [.4 * s, 6.3 * s], [.06 * s, 6.5 * s], [.04 * s, 6.9 * s]], red);
  for (const h of [1.1, 2.6, 4]) k.box(x + .2 * s, y + h * s, z + (1.08 - h * .1) * s, .16 * s, .34 * s, .1 * s, dark, 0, .18);
}
function turbine(k, x, y, z, s, a0) {
  const white = [.72, .74, .76], hub = V(x, y + 7 * s, z + .35 * s);
  k.bar(V(x, y - .5, z), V(x, y + 7 * s, z), .24 * s, .1 * s, white, 0, 14); rock(k, hub.toArray(), [.22 * s, .22 * s, .42 * s], white, { seg: 14, jag: 0, glow: 0 });
  for (let i = 0; i < 3; i++) { const a = a0 + i * 2.094, c = Math.cos(a), sn = Math.sin(a);
    surf(k, 10, 1, (u, v) => { const r = (.2 + 3.1 * u) * s, w = (v - .25) * .42 * s * (1 - u * .85) * ss(0, .18, u + .03); return [hub.x + c * r - sn * w, hub.y + sn * r + c * w, hub.z + .3 * s]; }, white, .05); }
}
const COAST = {
  kanto(k) {
    shore(k, [.2, .15, .11]); palm(k, -2.05, -4.2, 2.9, .55); palm(k, -2.9, -7.5, 3.9, .9); palm(k, 3.1, -9, 3.6, -.8);
    tufts(k, [[-1.6, -2.6], [-2.1, -3.4], [-1.9, 1], [1.9, -.6, .7]], [.14, .22, .04]);
    for (const [x, z, r, h] of [[-5.6, -38, 3.8, 2.4], [-2.4, -46, 2.2, 1.5]]) { rock(k, [x, -.4, z], [r, h, r * .7], rocky([.2, .2, .24], { top: [.6, .72, .85], patch: .8 }), { seg: 48 }); rock(k, [x + r * .3, -.4, z + r * .66], [r * .2, h * .34, r * .1], [.005, .012, .025], { seg: 14, jag: .1, glow: 0 }); }
  },
  galar(k) {
    shore(k, [.16, .15, .14]); const chalk = (p, n) => n.y > .72 && p.y > 1 ? tint([.07, .15, .025], .7 + .7 * noise(p.x * 4, p.z * 4)) : [...tint([.8, .77, .68], (.62 + .55 * fbm(p.x * 2.4, p.y * .5)) * (.55 + .45 * ss(-.2, 1, p.y)) * mix(1, .5, ss(.56, .66, noise(p.x * 2.6, p.y * .22))) * mix(1, .62, ss(.55, .68, fbm(p.x * .3, p.y * 3)))), 1];
    cliff(k, [-13, -22], [-1.6, -25], 4.6, chalk, { flute: .9, deep: 5 }); cliff(k, [-17, -40], [-4.5, -44], 5.5, chalk, { nu: 70, flute: 1.1, deep: 6 });
    rock(k, [-3, .9, -27], [1.25, 3, 1.1], chalk, { seg: 40, jag: .2 }); lighthouse(k, -3, 3.75, -27, .72);
    for (const [x, z, h] of [[-.9, -23, 1.5], [3.9, -20, 1.1]]) rock(k, [x, -.3, z], [.45, h, .4], chalk, { jag: .42 });
    tufts(k, [[-1.6, -2.4], [-1.9, .9], [1.8, -.8, .8], [-2.2, -3.2]], [.09, .17, .035]);
  },
  hisui(k) {
    shore(k, [.11, .13, .16]); const slate = rocky([.1, .12, .15], { top: [.05, .11, .025], level: -.4, patch: 1.4 });
    for (const [x, z, sx, h, s, lean] of [[-3, -9, 1.3, 1.5, 1.15, .7], [3.2, -13, 1.2, 1.9, .95, -.8], [-3.4, -19, 2, 3, 1.3, .5]]) { rock(k, [x, -.3, z], [sx, h, sx * .8], slate, { seg: 40, jag: .4 }); pine(k, x, h - .55, z, s, lean); pine(k, x - sx * .5, h * .72 - .4, z + .3, s * .6, -lean); }
    cliff(k, [-16, -34], [-4, -40], 4, slate, { flute: 1.3, deep: 6 }); for (let i = 0; i < 7; i++) pine(k, -13 + i * 1.25 + span(-.3, .3), span(3, 3.5), -40 - i * .3, span(.6, .95));
    for (const [x, z, h] of [[1.3, -26, 2.2], [2.4, -28, 1.2], [-.6, -33, 1.6]]) rock(k, [x, -.3, z], [.55, h, .5], slate, { jag: .46 });
    tufts(k, [[-1.6, -2.4], [-1.9, .9], [1.8, -.8, .8], [1.5, -3.4]], [.12, .18, .05]);
  },
  sinnoh(k) {
    shore(k, [.17, .14, .12]); const head = rocky([.19, .14, .1], { top: [.06, .14, .02], patch: 1.2 });
    cliff(k, [-15, -23], [-1.8, -28], 2.5, head, { flute: .8, deep: 7 });
    turbine(k, -3.2, 2.2, -28, .66, .4); turbine(k, -5.6, 2.3, -33, .8, 1.3); turbine(k, -1.7, 1.7, -37, .6, 2.2);
    pine(k, -2.5, -.1, -9, .9, .3); pine(k, -3.4, -.1, -11, 1.15, -.2); tufts(k, [[-1.6, -2.4], [-1.9, .9], [1.8, -.8, .8], [-2.1, -3.3], [-2.5, -7.6, 1.4]], [.1, .19, .035]);
  },
  paldea(k) {
    shore(k, [.34, .24, .15], -.4); const ochre = rocky([.36, .23, .12], { top: [.09, .15, .035], patch: .9 });
    cliff(k, [-15, -26], [-1.3, -30], 2.9, ochre, { flute: .7, deep: 8 });
    for (const [x, z, w, h, y] of [[-2.3, -30, 1.1, 1.1, 2.4], [-3.6, -31, 1.3, 1.5, 2.6], [-5.1, -30.5, 1.2, 1.1, 2.3], [-4.3, -34, 1.2, 1.9, 2.8], [-6.4, -33, 1.5, 1.2, 2.6], [-2.9, -34.5, 1, 1.3, 2.7], [-1.9, -28.6, .7, .7, 1.6]]) house(k, x, y, z, w, h, 1, span(-.3, .3), [.55, .16, .06]);
    k.spin(-5.6, 2.4, -36, [[.55, 0], [.5, 3.1], [.62, 3.2], [.6, 3.4]], [.82, .78, .7]); k.spin(-5.6, 5.8, -36, [[.55, 0], [.4, .45], [0, .85]], [.08, .25, .5]);
    for (const [x, z] of [[-1.7, -30], [-7.2, -29], [-2.7, -28.5]]) for (let i = 0; i < 12; i++) k.foliage(V(x, 2.2 + i * .17, z), .26 * (1 - i / 14), 45, .11, 1.3);
    palm(k, -2.5, -8, 2.8, .5); tufts(k, [[-1.6, -2.4], [1.8, -.8, .8]], [.2, .24, .07]);
  },
  noroteo(k) {
    shore(k, [.12, .12, .12]); const dark = rocky([.1, .09, .09], { top: [.06, .1, .02], level: -.4, patch: 1.5 });
    rock(k, [2, -.55, -13], [1.5, .9, 1.1], dark, { seg: 48 }); torii(k, 2, .2, -12.6, .85, -.25);
    for (const [x, z, sx, h, s, lean] of [[-3, -10, 1.3, 1.6, 1.2, .9], [-2.4, -18, 1.5, 2.3, 1.1, -.6]]) { rock(k, [x, -.3, z], [sx, h, sx * .8], dark, { seg: 52, jag: .4 }); pine(k, x, h - .55, z, s, lean); }
    rock(k, [-7, -.5, -34], [4, 3.2, 2.5], dark, { seg: 56 }); for (let i = 0; i < 5; i++) pine(k, -9 + i * 1.1, 2 + span(-.3, .5), -33.5, span(.7, 1));
    tufts(k, [[-1.6, -2.4], [1.8, -.8, .8], [-1.9, .9]], [.2, .2, .06]);
  },
  arandano(k) {
    shore(k, [.18, .2, .24]); dome(k); palm(k, -2.1, -4.6, 2.7, .6); palm(k, -3.2, -8, 3.5, .7);
    for (const [x, z, r] of [[3.4, -17, 1.2], [-5, -27, 2.4]]) { rock(k, [x, -.5, z], [r, r * .7, r * .8], rocky([.24, .22, .2], { top: [.05, .2, .03] }), { seg: 44 }); palm(k, x, z, r + 1.2, .5); }
    tufts(k, [[-1.6, -2.4], [1.8, -.8, .8]], [.06, .24, .08]);
  },
  kalos(k) {
    shore(k, [.3, .2, .14]); const sand = (p, n) => n.y > .72 && p.y > .8 ? [.08, .16, .025] : tint(blend([.45, .24, .12], [.62, .45, .26], ss(.35, .65, noise(p.y * 2.6 + noise(p.x * .4, 0), 3))), .75 + .45 * fbm(p.x * 2, p.y * .6));
    cliff(k, [-10, -13], [-1.6, -18], 4.3, sand, { flute: .75, deep: 5 }); cliff(k, [-18, -38], [-5, -44], 6, sand, { nu: 70, flute: 1.2, deep: 6 });
    for (const [x, z, h] of [[2.6, -11, .9], [3.3, -12.5, 1.2], [1.9, -13.5, .7], [3.9, -10.5, .65]]) rock(k, [x, h * .6 - .7, z], [.2, h, .16], rocky([.22, .2, .2], { top: [.1, .14, .04] }), { seg: 18, jag: .2 });
    tufts(k, [[-1.6, -2.4], [-1.9, .9], [1.8, -.8, .8], [-2.3, -4]], [.13, .2, .05]);
  },
};
const SEA = { sun: [-.24, .2, -1], light: 'ffd39a', power: 2, zenith: '1a5cb0', horizon: '86aed2', fog: '8fa9bd', ambient: '93b0d8', grass: '3c7424', tip: 'a3b646', ground: 'b8955f', leaf: '1f4a26', leafTip: '6f9440' };
export const costa = {
  ...SEA, landmark: true, relief: [.4, 0], basin: [1.6, 7.5, 2.4, .2], turf: [0, 1, 0], rough: -.27, bare: [.66, .47, .25], water: { level: -.4, color: [.015, .17, .24] }, far: 'none', drift: [0, .1, .8], crowd: 120,
  regions: {
    galar: { sun: [-.5, .3, -.8], light: 'f4e2c8', power: 1.6, zenith: '4a6f98', horizon: 'b4c2cc', fog: '98a8b4', ambient: '9fb0c8', ground: '8f8068', water: { level: -.4, color: [.02, .1, .13] }, bare: [.45, .39, .3] },
    hisui: { sun: [.25, .17, -1], light: 'ffc890', zenith: '1c4c86', horizon: 'a8b8c0', fog: '8098a8', ground: '8a7c66', bare: [.42, .34, .24], water: { level: -.4, color: [.004, .09, .22] }, mist: .12 },
    sinnoh: { zenith: '2368b8', horizon: '9cc4e0', water: { level: -.4, color: [.01, .14, .26] } },
    paldea: { sun: [-.4, .3, -.85], light: 'ffe2b4', zenith: '1466c4', horizon: '7cc4e8', fog: '8cbcd8', ground: 'd8bc88', bare: [.66, .48, .26], water: { level: -.4, color: [.0, 1.1, .85] } },
    noroteo: { sun: [-.16, .13, -1], light: 'ff9a5a', zenith: '243a78', horizon: 'e0906c', fog: 'a07880', ambient: '8c84b8', ground: '7c6650', bare: [.26, .17, .12], water: { level: -.4, color: [.02, .09, .16] }, leaf: '1c3a22', leafTip: '66823a' },
    arandano: { sun: [-.4, .32, -.85], light: 'fff0d8', zenith: '0a4cc8', horizon: '7cc4f0', fog: '74a8d8', ground: 'd0c09c', bare: [.6, .52, .36], water: { level: -.4, color: [.0, .07, .3] } },
    kalos: { sun: [.2, .2, -1], light: 'ffcf98', zenith: '2a62b0', horizon: 'c8b8b0', fog: 'a8a4ac', water: { level: -.4, color: [.01, .2, .25] } },
  },
  build(k, region) { (COAST[region] ?? COAST.kanto)(k); },
};

/* ---------- Lago: juncos, nenúfares y agua en calma ---------- */
const POOL = -.3;
function reeds(k, spots, color = [.09, .15, .025]) {
  for (const [x, z, s = 1] of spots) { const y = Math.max(k.at(x, z), POOL) - .05;
    for (let i = 0; i < 46 * s | 0; i++) frond(k, V(x + span(-.3, .3) * s, y, z + span(-.25, .25) * s), rnd() * 6.283, span(.3, .8) * s, span(1.2, 2.6), span(.1, .8), .015, tint(color, span(.6, 1.8)));
    for (let i = 0; i < 5 * s | 0; i++) { const a = V(x + span(-.25, .25), y, z + span(-.2, .2)), b = a.clone().add(V(span(-.08, .08), span(.75, 1.25) * s, 0)); k.bar(a, b, .009, .006, [.2, .18, .05], 0, 5); k.bar(b, b.clone().add(V(0, .17 * s, 0)), .03 * s, .027 * s, [.1, .04, .012], -.01, 9); k.bar(b.clone().add(V(0, .17 * s, 0)), b.clone().add(V(0, .27 * s, 0)), .005, .002, [.2, .15, .05], 0, 4); }
  }
}
function lilies(k, spots) {
  for (const [x, z, n = 9] of spots) for (let i = 0; i < n; i++) { const px = x + span(-.8, .8), pz = z + span(-.7, .7), r = span(.09, .2); disc(k, px, POOL + .014 + rnd() * .006, pz, r, tint([.05, .16, .035], span(.7, 1.5)));
    if (i % 4 === 1) for (const [count, len, lift, col] of [[9, .12, .7, [.85, .35, .5]], [6, .085, 1.7, [.95, .7, .75]]]) for (let j = 0; j < count; j++) frond(k, V(px, POOL + .04, pz), j / count * 6.283 + len * 9, len, lift, .25, len * .32, col); }
}
function banks(k, stone, green) {
  boulders(k, [[-1.6, -1.8, .3, .6], [-2, -.8, .2], [1.7, -3, .42, .6], [1.45, -2.2, .16], [-2.4, -4.4, .5, .7]], rocky(stone, { top: green, level: POOL, high: .5 }));
  pebbles(k, 20, stone, 2.4, 2, -3);
}
function forest(k, { z = -56, n = 55, snow = 0, h = 4, x = 24 }) { for (let i = 0; i < n; i++) fir(k, span(-x, x), z - span(0, 6), h * span(.6, 1.3), { snow, seg: 8, tiers: 4 }); }
// Isla central de los lagos de Sinnoh e Hisui: un peñasco con la boca de la cueva en lo alto.
function island(k, x, z, leaves) {
  const stone = rocky([.17, .17, .19], { top: [.05, .12, .025], level: POOL, high: .55, patch: 1 });
  rock(k, [x, -.5, z], [4.3, 1.5, 3], stone, { seg: 46, jag: .24 }); rock(k, [x, 1.3, z - .5], [2, 3.4, 1.7], stone, { seg: 46, jag: .24 }); rock(k, [x - 2, .4, z - .2], [1.3, 1.8, 1.1], stone, { seg: 24 }); rock(k, [x + 1.9, .2, z - .2], [1.1, 1.5, 1], stone, { seg: 24 });
  const y = 2.2, front = z + 1.75;
  surf(k, 20, 1, (u, v) => [x - Math.cos(Math.PI * u) * .72 * v, y + Math.sin(Math.PI * u) * 1.15 * v, front - .1 * v], [.001, .002, .005]);
  for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI; rock(k, [x + Math.cos(a) * .86, y + Math.sin(a) * 1.3, front - .2], [.3, .3, .3], stone, { seg: 10 }); }
  rock(k, [x, y - .25, front - .3], [1.3, .28, .7], stone, { seg: 24 });
  for (const [dx, dy, dz, r] of [[-3, .9, .2, .8], [-2.2, 1.9, -.4, .85], [2.6, 1, .2, .85], [1.5, 3.2, -.6, .7], [-.3, 4.7, -.5, .85], [3.4, .6, -.6, .6], [-1.4, 3.3, -.5, .7]]) { k.bar(V(x + dx, dy - .5, z + dz), V(x + dx, dy + .3, z + dz), .09, .05, [.09, .06, .04], -.01, 6); k.foliage(V(x + dx, dy + .6, z + dz), r, leaves, .15, .85); }
}
function pier(k) {
  const wood = [.26, .15, .075];
  for (let z = -1.6; z > -8.4; z -= .23) k.box(-1.45, .24 + span(-.008, .008), z, 1.05, .07, .2, tint(wood, span(.7, 1.35)), -.01, span(-.015, .015));
  for (let z = -2; z > -8.6; z -= 1.3) for (const x of [-2, -.92]) { k.bar(V(x, -1.6, z), V(x, .66, z), .07, .065, tint(wood, .6), -.01, 10); k.spin(x, .65, z, [[.075, 0], [.075, .04], [0, .06]], [.1, .1, .11], 0, 1, 1, 10); }
}
function boat(k, x, z, ry, color) {
  const c = Math.cos(ry), s = Math.sin(ry);
  for (const [w, col, lift] of [[1, color, 0], [.84, [.3, .18, .09], .035]]) surf(k, 24, 8, (u, v) => { const t = u * 2 - 1, q = (v - .5) * 3.1416, half = .42 * w * (1 - t ** 4), px = t * 1.15 * w, pz = Math.sin(q) * half; return [x + px * c + pz * s, POOL + .2 + lift + .1 * t ** 4 - Math.cos(q) * .26 * w * (1 - t * t * .6), z - px * s + pz * c]; }, col);
  k.box(x, POOL + .14, z, .16, .05, .7, [.3, .18, .09], -.01, ry);
}
function bridge(k, z, stone) {
  const deck = x => 1.55 + 1.05 * Math.cos(x / 9 * 1.57), arch = x => { const t = ((x + 8.4) % 4.2) / 4.2 * 2 - 1; return mix(POOL - .6, deck(x) - .38, Math.sqrt(Math.max(1 - (t * 1.18) ** 2, 0))); };
  for (let x = -8.4; x < 8.4; x += .15) { const low = arch(x + .075), high = deck(x + .075); k.box(x + .075, low, z, .155, high - low, 1.3, stone, -1); k.box(x + .075, high, z + .55, .155, .1, .26, tint(stone, 1.4), -.01); k.box(x + .075, high + .46, z + .55, .155, .1, .2, tint(stone, 1.3), -.01); }
  for (let x = -8.2; x < 8.4; x += .42) k.box(x, deck(x) + .08, z + .55, .14, .4, .14, stone, -.01);
  for (let x = -8.4; x < 9; x += 4.2) { k.box(x, POOL - 1, z + .12, .55, deck(x) + 1.05 - POOL, 1.55, tint(stone, 1.15), -1); k.box(x, deck(x) + .05, z + .55, .34, .72, .34, tint(stone, 1.3), -.01); }
}
function facade(k, x, z, w, h, wall) {
  k.box(x, .1, z, w, h, 1.6, wall, -.01); k.box(x, h + .1, z, w + .14, .14, 1.75, [.7, .6, .46], 0); k.box(x, h + .24, z - .2, w - .12, .6, 1.2, [.04, .07, .09], -.01);
  for (let i = 0; i < 4; i++) for (let j = 0; j * .62 + .5 < w; j++) { const px = x - w / 2 + .36 + j * .62, y = .32 + i * (h - .2) / 4; k.box(px, y - .05, z + .8, .34, .58, .05, [.7, .6, .46], 0); k.box(px, y, z + .83, .25, .48, .04, rnd() < .4 ? [1, .6, .22] : [.03, .07, .15], rnd() < .5 ? .9 : .06); if (i) k.box(px, y - .02, z + .9, .42, .03, .14, [.02, .025, .03], 0); }
}
function lamppost(k, x, y, z) {
  const iron = [.02, .025, .032];
  k.spin(x, y, z, [[.12, 0], [.09, .12], [.04, .3], [.03, 1.7], [.06, 1.76], [.03, 1.84]], iron, 0, 1, 1, 12); k.spin(x, y + 1.84, z, [[.055, 0], [.11, .24], [.11, .25]], [1, .72, .36], 4, 1, 1, 6); k.spin(x, y + 1.84, z, [[.15, .25], [.05, .37], [0, .46]], iron, 0, 1, 1, 6);
}
const LAKE = {
  kanto(k) {
    banks(k, [.2, .17, .13], [.06, .13, .02]); pier(k); boat(k, 1.3, -6.6, .5, [.55, .09, .05]);
    reeds(k, [[1.55, -3.9, 1.1], [2.3, -5, 1.2], [-2.7, -3.2], [2.9, -7.5]]); lilies(k, [[1.5, -5.6], [-2.9, -6]]);
    const bank = (p, n) => p.y < .05 ? [.12, .09, .05] : tint([.06, .15, .02], .6 + .8 * fbm(p.x * 2, p.z * 2));
    surf(k, 90, 10, (u, v) => { const x = mix(-16, 16, u), z = -17 - 9 * v + (noise(x * .5, 3) - .5) * 3 * (1 - v); return [x, POOL - .2 + 1.3 * ss(0, .5, v) + noise(x * .8, z * .8) * .4 * v, z]; }, bank, -.01);
    k.tree(-3.6, -20, 1.5, { leaves: 1800, size: .17 }); k.tree(3.9, -21, 1.6, { leaves: 1800, size: .17 }); k.tree(-.9, -24, 1.1, { leaves: 900, size: .18 }); k.tree(1.5, -25, 1.3, { leaves: 900, size: .18 }); k.tree(-2.9, -5.8, .9, { leaves: 1400, size: .1 });
    house(k, -.5, .8, -21.5, 1.6, 1, 1.2, .3, [.5, .1, .06]);
  },
  sinnoh(k) {
    banks(k, [.18, .18, .2], [.06, .13, .025]); island(k, .9, -24, 800);
    reeds(k, [[-1.6, -3.9, 1.1], [1.75, -4.3], [-2.6, -5.4, .8]]); lilies(k, [[-1.8, -6.2], [2.4, -7, 6]]);
    pine(k, -2.7, -.2, -5.5, 1.15, -.3); pine(k, -4.2, -.2, -8, 1.3, .2); forest(k, { z: -55 });
  },
  hisui(k) {
    banks(k, [.14, .15, .17], [.09, .12, .03]); island(k, -.8, -23, 700);
    reeds(k, [[-1.5, -3.8, 1.2], [1.6, -4, 1.1], [-2.6, -5], [2.5, -6.4], [-3, -8]], [.2, .17, .05]);
    pine(k, -3, -.2, -7, 1.3, .7); pine(k, 3.3, -.2, -8.4, 1.2, -.6);
    for (const [x, z, h] of [[-5.5, -30, 3.6], [-7.5, -34, 4.6], [8, -33, 3.2]]) rock(k, [x, -.5, z], [2.4, h, 2], rocky([.13, .14, .17], { top: [.04, .09, .03], patch: .8 }), { seg: 28, jag: .4 });
    forest(k, { z: -54 });
  },
  paldea(k) {
    banks(k, [.34, .24, .16], [.1, .15, .03]); const stack = rocky([.28, .2, .15], { top: [.07, .15, .03], level: POOL, patch: 1.1 });
    for (const [x, z, r, h] of [[-3.6, -17, 1.3, 3.2], [3.5, -26, 1.9, 4.2], [-7, -36, 3, 6], [1.6, -44, 1.4, 2.2]]) { rock(k, [x, 0, z], [r, h * .7, r * .8], stack, { seg: 52, jag: .3 }); k.foliage(V(x, h * .72, z), r * .55, 450, .2, .6); }
    reeds(k, [[-1.6, -3.9], [1.75, -4.1, .8], [2.7, -5.8]]); lilies(k, [[1.8, -6.5, 6]]);
    k.tree(-2.7, -5.2, .85, { trunk: .9, leaves: 1600, size: .1, round: 1 }); forest(k, { z: -57, n: 40, h: 3 });
  },
  galar(k) {
    banks(k, [.19, .18, .16], [.07, .14, .02]); bridge(k, -15, [.3, .27, .23]);
    reeds(k, [[-1.55, -3.9, 1.1], [1.7, -4.2], [2.6, -6], [-2.8, -5.6]]); lilies(k, [[-2, -7.5, 7], [2.2, -8.5, 6]]);
    k.tree(-3.3, -7.4, 1.15); k.tree(5.4, -20, 1.7, { leaves: 1300, size: .2 }); k.tree(-6.6, -22, 1.8, { leaves: 1300, size: .2 }); forest(k, { z: -54, n: 45, h: 3.4 });
  },
  noroteo(k) {
    banks(k, [.14, .13, .12], [.05, .1, .02]); torii(k, 1.5, POOL + .1, -11.5, 1.35, -.2);
    reeds(k, [[-1.55, -3.9], [1.8, -4.4, .8]], [.22, .16, .05]); lilies(k, [[-1.6, -6, 8], [2.3, -6.6, 5]]);
    for (let i = 0; i < 26; i++) disc(k, span(-2.6, 2.6), POOL + .025, span(-9, -3.9), span(.03, .06), tint([.55, .07, .012], span(.6, 1.6)), { notch: 2.4 });
    const maple = { trunk: 1.1, reach: .9, rise: 1.2, wood: [.09, .055, .045] };
    k.tree(-2.55, -4.6, 1.05, { ...maple, leaves: 3000, size: .1 }); k.tree(-4.1, -13, 1.5, { ...maple, leaves: 1800, size: .16 }); k.tree(4.6, -17, 1.6, { ...maple, leaves: 1800, size: .17 });
    const autumn = (p, n) => { const t = fbm(p.x * .7, p.z * .7 + p.y); return tint(t > .55 ? [.45, .1, .012] : t > .42 ? [.3, .035, .01] : [.06, .09, .02], .6 + .8 * noise(p.x * 3, p.y * 3 + p.z * 3)); };
    for (let i = 0; i < 26; i++) { const x = -15 + i * 1.2 + span(-.4, .4), r = span(1, 2); rock(k, [x, -.3, -30 - span(0, 5) - Math.abs(x) * .1], [r, r * span(.7, 1.4), r], autumn, { seg: 22, jag: .4 }); }
  },
  arandano(k) {
    banks(k, [.18, .2, .22], [.04, .15, .05]); dome(k); reeds(k, [[-1.55, -3.9, 1.1], [1.7, -4.3], [2.7, -6.5]], [.05, .2, .06]); lilies(k, [[-1.8, -6.4], [2.1, -7.8], [-.6, -10, 6]]);
    for (const [x, z, r] of [[-4, -16, 2], [4.2, -24, 2.6], [-6, -38, 4]]) { rock(k, [x, -.5, z], [r, r * .5, r * .8], rocky([.24, .22, .2], { top: [.04, .19, .03] }), { seg: 44 }); palm(k, x, z, r + 1, .6); k.foliage(V(x + .6, r * .5, z), r * .4, 500, .16, .7); }
    palm(k, -2.6, -5.6, 2.8, .6);
  },
  kalos(k) {
    const pale = [.5, .43, .33];
    for (const [z, y] of [[-3.7, -.1], [-12.5, -.05]]) for (let x = -9; x < 9; x += .56) { k.box(x, -1.8, z, .55, 1.8 + y, .5, tint(pale, .7), -1); k.box(x, y, z, .55, .12, .66, tint(pale, span(.9, 1.15)), -.01); }
    for (let x = -10; x < 10;) { const w = span(1.7, 2.6); facade(k, x + w / 2, -15.6, w - .06, span(2.6, 4), tint([.66, .5, .34], span(.75, 1.25))); x += w; }
    lamppost(k, -1.55, .02, -3.75); lamppost(k, 1.75, .02, -3.75); for (const x of [-2.6, .2, 2.9]) lamppost(k, x, .07, -12.5);
    for (let x = -1.55; x <= 1.8; x += 3.3) for (let z = -3.7; z < 0; z += .9) k.bar(V(x * 1.12, 0, z), V(x * 1.12, .5, z), .03, .025, [.02, .025, .032], 0, 6);
    boat(k, -1, -8, .12, [.45, .06, .05]); k.hedge(-2.7, -2.6, 1.1, .45, .5, 1200); k.tree(3, -13.8, .7, { trunk: 1.3, reach: .5, rise: 1, leaves: 1500, size: .12, round: 1 });
  },
};
const CALM = { sun: [-.13, .165, -1], light: 'ffd39a', power: 1.8, zenith: '1d5aa6', horizon: '9cbcd6', fog: '8ca6b8', ambient: '90aed4', grass: '35661f', tip: '98ac42', ground: '3d3a1c', leaf: '23522a', leafTip: '7ea043' };
export const lago = {
  ...CALM, relief: [.45, 0], basin: [3, 5.6, 1.6, 0], rough: -.22, turf: [.38, .85, .42], bare: [.2, .14, .08], water: { level: POOL, color: [.012, .09, .1] }, far: 'hills', rocks: [[.02, .06, .045], [.05, .11, .06]], mist: .08, crowd: 130,
  regions: {
    sinnoh: { sun: [-.3, .22, -1], zenith: '1c62b4', horizon: 'a4c8e4', water: { level: POOL, color: [.006, .08, .17] }, far: 'peaks', rocks: [[.03, .07, .1], [.06, .12, .12]] },
    hisui: { sun: [.22, .12, -1], light: 'ffb884', zenith: '2c4c84', horizon: 'd0b0a8', fog: 'a8a0b0', ambient: '90a0cc', grass: '6a6a28', tip: 'c4a850', mist: .35, far: 'peaks', rocks: [[.04, .06, .12], [.08, .1, .15]], water: { level: POOL, color: [.01, .06, .12] } },
    paldea: { sun: [-.4, .3, -.85], light: 'ffe0b0', zenith: '1860b8', horizon: 'b0d4e8', fog: 'b4ccd8', mist: .28, far: 'peaks', rocks: [[.08, .09, .14], [.16, .14, .16]], grass: '5a7a26', tip: 'bcbc50', water: { level: POOL, color: [.004, .13, .18] } },
    galar: { sun: [-.45, .28, -.85], light: 'f6e4c4', power: 1.6, zenith: '3c6c9c', horizon: 'b8c6d0', fog: '98acb8', far: 'hills', rocks: [[.05, .1, .05], [.09, .16, .07]] },
    noroteo: { sun: [-.2, .14, -1], light: 'ffaa68', zenith: '2c3c74', horizon: 'e8a878', fog: 'a88884', ambient: '9a8cbc', grass: '60601c', tip: 'c89434', leaf: '8c1c0c', leafTip: 'e8701c', mist: .2, far: 'hills', rocks: [[.05, .02, .015], [.16, .05, .015]], water: { level: POOL, color: [.014, .05, .07] }, drift: [.22, .2, 1.5], mote: [.9, .22, .03], crowd: 110 },
    arandano: { sun: [-.4, .32, -.85], light: 'fff0d8', zenith: '0a4cc8', horizon: '7cc4f0', fog: '74a8d8', grass: '2a8a2c', tip: '8ad048', leaf: '14602c', leafTip: '5cc050', far: 'none', water: { level: POOL, color: [.0, .1, .24] } },
    kalos: { sun: [-.25, .14, -1], light: 'ffb070', power: 1.4, zenith: '101c48', horizon: 'b07890', fog: '5c5878', ambient: '6c78b4', stars: .45, lampPower: .5, far: 'none', relief: [.05, 0], turf: [0, 1, 0], ground: '8a7660', bare: [.25, .2, .15], rough: .2, lamps: [[-1.55, 1.95, -3.75], [1.75, 1.95, -3.75], [.2, 2, -12.5]], water: { level: POOL, color: [.01, .045, .08] } },
  },
  build(k, region) { (LAKE[region] ?? LAKE.kanto)(k); },
};

/* ---------- Nieve: ventisqueros, abetos cargados y picos ---------- */
const snowfield = (k, amp) => sheet(k, { nu: 56, nv: 60 }, (x, z) => k.at(x, z) - .09 + amp * ss(1.8, 6, Math.hypot(x, z * .8)) * fbm(x * .42 + 9, z * .6) ** 2 * 2.2, SNOW);
const capped = (stone, high = .3) => rocky(stone, { top: SNOW, high, patch: 1.6 });
function drifts(k, stone = [.09, .11, .16]) {
  snowfield(k, .55); boulders(k, [[-1.7, -1.6, .42], [-1.35, -2.1, .2], [1.75, -2.9, .5, .65], [2.3, -5.5, .7, .9], [-2.5, -6.5, .65]], capped(stone, .1));
  rock(k, [-1.08, -.02, 2.2], [.4, .22, .35], SNOW, { jag: .12, glow: 0 }); tufts(k, [[1.35, -1, .6], [-1.3, -.4, .7], [1.9, -4, .9], [-1.7, -4.4], [-.75, 2.6, .8], [.85, 1.8, .7]], [.2, .15, .09], 26, .3);
  boulders(k, [[.95, 2.3, .16], [-1, 1.2, .13]], capped(stone, .2));
}
function firs(k, spots, opts) { for (const [x, z, h] of spots) fir(k, x, z, h, z < -14 ? { seg: 14, tiers: 6, ...opts } : opts); }
function ice(k, x, z, s, color = [.18, .48, .8]) {
  for (let i = 0; i < 9; i++) { const lean = (i - 4) * .22 + span(-.15, .15), len = s * span(.6, 1.5) * (1 - Math.abs(i - 4) * .11), a = V(x + lean * s * .5, k.at(x, z) - .25, z + span(-.3, .3) * s), b = a.clone().add(V(Math.sin(lean) * len, Math.cos(lean) * len, span(-.25, .25))), m = a.clone().lerp(b, .72), w = s * span(.07, .13);
    k.bar(a, m, w * .8, w, tint(color, .7), .3, 6); k.bar(m, b, w, .002, tint(color, 1.9), .7, 6); }
}
const FIRS = [[-2.15, -5.6, 3.3], [-2.9, -9, 4.2], [-2, -13, 2.8], [2.55, -8.5, 3.6], [-4.5, -16, 4.2], [4.2, -17, 3.8], [-3, -24, 3.6], [5.8, -26, 4], [-6, -30, 4.6], [-1.8, -36, 3]];
function cabin(k, x, z) {
  const wood = [.2, .1, .05], ry = .15;
  for (let i = 0; i < 9; i++) k.bar(V(x - 1.2, .12 + i * .17, z + 1), V(x + 1.2, .12 + i * .17, z + .64), .1, .1, tint(wood, i % 2 ? 1 : .7), -.01, 10);
  k.box(x, -.3, z, 2.3, 1.95, 1.5, tint(wood, .7), -.01, ry);
  for (const s of [-1, 1]) surf(k, 14, 6, (u, v) => [x + (s < 0 ? v - 1 : v) * 1.5 + (u - .5) * .1, 2.6 - Math.abs(s < 0 ? 1 - v : v) * 1.05 + noise(u * 8, v * 5) * .07, z + mix(1.35, -.95, 1 - u)], SNOW);
  for (let i = 0; i < 6; i++) { const y = 1.63 + i * .16, w = Math.max(.08, (2.5 - y) * 1.32); k.bar(V(x - w, y, z + .82 + w * .15), V(x + w, y, z + .82 - w * .15), .1, .1, tint(wood, i % 2 ? .7 : 1), -.01, 10); }
  for (const dx of [-.5, .55]) { const fz = z + .9 - dx * .15; k.box(x + dx, .6, fz, .48, .5, .06, [1, .55, .16], 2.2, ry); k.box(x + dx, .6, fz + .05, .04, .5, .04, wood, 0, ry); k.box(x + dx, .83, fz + .05, .48, .04, .04, wood, 0, ry); }
  k.box(x + .8, 1.7, z - .1, .3, 1.2, .3, [.12, .1, .1], -1);
}
const SNOWS = {
  kanto(k) { drifts(k); firs(k, FIRS); },
  sinnoh(k) {
    drifts(k); firs(k, [...FIRS, [-5, -11, 4.4], [4.6, -13, 4.2], [-7, -22, 5], [3.3, -23, 3.2], [-4, -37, 4]]);
    cabin(k, -2.2, -10.5);
  },
  hisui(k) {
    drifts(k, [.07, .1, .17]); ice(k, -3, -8, 1.1); ice(k, 3.1, -12, 1.25); ice(k, -2.6, -19, 1.8); ice(k, 4.8, -24, 1.6);
    const glacier = (p, n) => n.y > .6 ? SNOW : blend([.12, .36, .66], [.55, .74, .92], fbm(p.x * 1.6, p.y * .7));
    cliff(k, [-18, -30], [-2, -36], 5.4, glacier, { flute: 1.4, deep: 7, glow: 0 });
    firs(k, [[-3.6, -12, 2.4], [-5, -20, 3], [-6, -34, 2.8]]);
  },
  galar(k) {
    drifts(k, [.12, .1, .11]); firs(k, [[-3, -9, 2.8], [3.4, -11, 3], [-5, -18, 3.6], [5.6, -24, 4]]);
    const bark = [.085, .05, .055], grow = (a, dir, len, r, depth) => { const b = a.clone().addScaledVector(dir, len); k.bar(a, b, r, r * .66, bark, -.01, r > .1 ? 12 : 5);
      if (!depth) return k.foliage(b, .7, 190, .16, .8);
      for (let i = 0; i < 3; i++) grow(b, dir.clone().add(V(span(-1, 1), span(-.15, .6), span(-.5, .5))).normalize(), len * .74, r * .62, depth - 1); };
    const hill = capped([.11, .09, .1], .2); rock(k, [-3.6, -.6, -30], [5, 2.4, 3], hill, { seg: 56 }); grow(V(-3.3, 1, -29), V(.04, 1, 0).normalize(), 2.9, .75, 3);
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; rock(k, [2.6 + Math.cos(a) * 1.6, .45, -14 + Math.sin(a) * 1.3], [.19, span(.45, .8), .15], capped([.12, .12, .14], .5), { seg: 16, jag: .22 }); }
  },
  paldea(k) {
    drifts(k, [.14, .12, .13]); firs(k, [[-2.7, -7, 2.7], [-3.8, -11, 3.3], [3.6, -14, 3], [-6, -24, 3.8], [6.2, -28, 3.6]]);
    for (const [x, z] of [[-1.5, -4.5], [1.7, -7.5], [-1.9, -10.5], [1.9, -14], [-2.2, -18]]) { const y = k.at(x, z); k.bar(V(x, y - .2, z), V(x, y + 1.25, z), .028, .022, [.16, .1, .06], -.01, 7);
      surf(k, 10, 2, (u, v) => [x + u * .52, y + 1.22 - v * .28 * (1 - u * .75) - u * .07 + Math.sin(u * 7) * .03, z + Math.sin(u * 8) * .05], [.62, .03, .02], .12); }
    for (const [x, z, r, h] of [[-6, -34, 3.5, 4.5], [-2.6, -40, 2.4, 3]]) rock(k, [x, 0, z], [r, h, r * .7], capped([.12, .09, .1], .5), { seg: 60, jag: .42 });
  },
  noroteo(k) {
    drifts(k); firs(k, [[-3.4, -9, 3.6], [3.3, -12, 3.2], [-5.4, -18, 4.4], [-2.6, -24, 3], [5, -22, 4]]); torii(k, -1.9, k.at(-1.9, -12.5) + .25, -12.5, 1.05, .25);
    for (const x of [-1.5, 1.6]) { const z = -5.2, y = k.at(x, z) + .05, stone = [.2, .2, .23]; k.spin(x, y, z, [[.2, 0], [.18, .1], [.08, .18], [.08, .55], [.2, .62], [.2, .66]], stone, -.01, 1, 1, 12); k.box(x, y + .66, z, .2, .2, .2, [1, .58, .2], 2.4); k.spin(x, y + .86, z, [[.3, 0], [.12, .14], [0, .24]], stone, -.01, 1, 1, 6); k.spin(x, y + .93, z, [[.22, .02], [.1, .14], [0, .2]], SNOW, 0, 1, 1, 6); }
  },
  arandano(k) {
    drifts(k, [.1, .16, .28]); dome(k); ice(k, -2.6, -6.5, .85); ice(k, 2.7, -9, 1); ice(k, -4, -16, 1.7); ice(k, 4.6, -20, 2);
    for (const [x, z, r, h] of [[-5, -28, 3, 2.6], [-1.8, -38, 2, 1.8]]) rock(k, [x, 0, z], [r, h, r * .7], (p, n) => n.y > .55 ? SNOW : [.16, .44, .72], { seg: 48, jag: .4, glow: 0 });
    firs(k, [[-3.4, -11, 2.6], [3.8, -15, 2.8]]);
  },
  kalos(k) {
    drifts(k); firs(k, [[-3, -8, 3], [3.2, -13, 3.3], [-5, -17, 4], [6, -27, 4], [-6.5, -30, 4.4]]);
    const x = -2.6, z = -23, y = k.at(x, z) - .2, stone = [.32, .25, .2], wood = [.14, .08, .045];
    k.spin(x, y, z, [[1.2, 0], [.85, 2.8], [.8, 3.1]], stone, -1, 1, 1, 28); k.spin(x, y + 3.1, z, [[1.02, 0], [.7, .55], [0, 1.15]], SNOW, 0, 1, 1, 28); k.box(x, y, z + 1.05, .45, .75, .14, wood, -.01); k.box(x, y + 1.6, z + .98, .3, .36, .1, [1, .58, .2], 1.8);
    const hub = V(x, y + 2.95, z + 1.15);
    for (let i = 0; i < 4; i++) { const a = i * 1.5708 + .55, d = V(Math.cos(a), Math.sin(a), 0), e = V(-d.y, d.x, 0), at = (r, w) => hub.clone().addScaledVector(d, r).addScaledVector(e, w);
      k.bar(hub, at(2.6, 0), .06, .04, wood, -.01, 6); k.bar(at(.6, .55), at(2.55, .55), .025, .025, wood, -.01, 4); for (let r = .6; r < 2.6; r += .24) k.bar(at(r, 0), at(r, .55), .022, .022, wood, -.01, 4); }
  },
};
export const nieve = {
  sun: [-.75, .34, -.55], light: 'ffe6c8', power: 1.5, zenith: '2c5c9c', horizon: 'b4cce4', fog: 'a4bcd8', ambient: [.5, .7, 1.12], grass: '5a6a70', tip: 'c8d8e8', ground: [.7, .8, .98], bare: [.62, .72, .92], leaf: '3a2a30', leafTip: '8a5a60',
  landmark: true, relief: [.75, .3], turf: [0, 1, 0], rough: -.34, far: 'peaks', rocks: [[.07, .11, .2], [.14, .19, .3]], snow: [.82, .88, 1], drift: [.55, .45, 1.05], mote: [.6, .68, .85], crowd: 750, mist: .12,
  regions: {
    hisui: { sun: [-.6, .22, -.75], light: 'ffd8c0', zenith: '223c78', horizon: 'b8b4d0', fog: '9ca8cc', drift: [.5, 1, 1.1], crowd: 900, mist: .3 },
    galar: { zenith: '343c70', horizon: 'c0a8c0', fog: 'a4a0c0', leaf: '7a1c3c', leafTip: 'e86a80' },
    paldea: { sun: [-.6, .4, -.6], light: 'fff0d8', zenith: '1458b4', horizon: 'a8d0f0', fog: 'a8c4e4', crowd: 300, mist: .05 },
    noroteo: { sun: [-.6, .2, -.7], light: 'ffb890', zenith: '24306c', horizon: 'c09cb0', fog: '8c8cb4', ambient: [.4, .52, .98], lampPower: .35, lamps: [[-1.5, .8, -5.2], [1.6, .8, -5.2]], drift: [.4, .15, 1.3] },
    sinnoh: { zenith: '22467c', horizon: '9cb0cc', fog: '90a4c4', ambient: [.42, .6, 1.02], drift: [.65, .6, 1.1], crowd: 900, mist: .25, lampPower: .35, lamps: [[-2.2, .8, -9.2]] },
    arandano: { sun: [-.6, .42, -.6], light: 'fff4e4', zenith: '0c50c0', horizon: '90ccf4', fog: '8cbce8', far: 'none', crowd: 350 },
    kalos: { sun: [-.7, .24, -.66], light: 'ffc898', zenith: '2a4c8c', horizon: 'd4b8c0', fog: 'b0acc8', crowd: 400 },
  },
  build(k, region) { (SNOWS[region] ?? SNOWS.kanto)(k); },
};

/* ---------- Desierto: dunas, arena al viento y roca gastada ---------- */
const SAND = [.56, .3, .11];
const phase = (x, z) => { const a = (x * .62 - z * .78) * .13 + fbm(x * .09, z * .09) * 1.6; return a - Math.floor(a); };
function dunes(k, color, amp = 1) {
  sheet(k, { nu: 72, nv: 72, z1: -75 }, (x, z) => {
    const f = phase(x, z), crest = f < .74 ? (f / .74) ** 1.7 : ss(1, .74, f);
    return k.at(x, z) - .06 + amp * ss(1.8, 8, Math.hypot(x * .9, z * .75)) * crest * mix(1.4, 4.2, ss(6, 40, -z)) * (.45 + .9 * noise(x * .12, z * .12 + 5));
  }, p => { const f = phase(p.x, p.z), far = ss(2, 7, -p.z); return tint(color, mix(1, f < .74 ? .7 + .65 * ss(.1, .74, f) : mix(.42, .7, ss(.86, 1, f)), far) * (.9 + .18 * noise(p.x * .8 + p.z * 2.4, p.z * .5))); });
}
const strata = color => (p, n) => tint(blend(color, [color[0] * 1.35, color[1] * 1.6, color[2] * 1.8], ss(.4, .62, noise(p.y * 4.2 + noise(p.x, p.z) * .8, 7))), (.6 + .6 * fbm(p.x * 2.5, p.z * 2.5 + p.y)) * (n.y > .75 ? 1.15 : 1));
// Columna comida por el viento: cintura estrecha y sombrero.
function hoodoo(k, x, z, h, r, color) {
  const y = k.at(x, z) - .4, s = rnd() * 30;
  surf(k, 24, 30, (u, v) => { const a = u * 6.283 + 1.5708, neck = mix(1.15, .55, ss(0, .45, v)) + .75 * ss(.68, .8, v) - .2 * ss(.86, 1, v), q = r * neck * (.8 + .4 * fbm(Math.cos(a) * 1.7 + s, v * 7 + Math.sin(a) * 1.7)) * ss(1.001, .93, v);
    return [x + Math.cos(a) * q, y + v * h, z - Math.sin(a) * q]; }, strata(color), -.01, true);
}
function arch(k, x, z, R, t, color) {
  const y = k.at(x, z) - .5, s = rnd() * 30;
  surf(k, 60, 18, (u, v) => { const a = Math.PI * (1.04 - u * 1.08), b = v * 6.283, q = t * (1 + .75 * Math.abs(u - .5) ** 1.5 * 2.6) * (.6 + .8 * fbm(u * 9 + s, Math.cos(b) * 1.5 + Math.sin(b))), r = R + Math.cos(b) * q;
    return [x + Math.cos(a) * r * 1.2, y + Math.sin(a) * r, z + Math.sin(b) * q * .8]; }, strata(color), -.01);
}
function cactus(k, x, z, h) {
  const y = k.at(x, z) - .15, green = [.045, .15, .06];
  const limb = (pts, r) => surf(k, 18, 16, (u, v) => { const t = v * (pts.length - 1), i = Math.min(t | 0, pts.length - 2), p = pts[i].clone().lerp(pts[i + 1], t - i), d = pts[i + 1].clone().sub(pts[i]).normalize(), side = V(0, 0, 1).cross(d).negate(), a = u * 6.283, q = r * (1 + .09 * Math.cos(a * 13)) * Math.sqrt(Math.max(1 - Math.max(v - .9, 0) ** 2 * 100, .001));
    return p.addScaledVector(side.lengthSq() ? side.normalize() : V(1, 0, 0), Math.cos(a) * q).add(V(0, 0, -Math.sin(a) * q)).toArray(); }, green, -.001, true);
  const at = (dx, dy) => V(x + dx * h, y + dy * h, z);
  limb([at(0, 0), at(0, .35), at(0, .7), at(0, 1)], h * .085);
  for (const [s, v] of [[-1, .36], [1, .52]]) limb([at(0, v), at(s * .15, v + .01), at(s * .22, v + .07), at(s * .23, v + .2), at(s * .23, v + .36)], h * .05);
}
function scrub(k, spots, color = [.26, .16, .07]) { tufts(k, spots, color, 60, .34); }
const DUST = [.42, .27, .14];
function ground(k, color, amp) { dunes(k, color, amp); pebbles(k, 28, tint(color, .75), 2.8, 2.6, -8); scrub(k, [[-1.55, -1.3], [1.8, -3.8], [-2.3, -6], [-.95, 1.9], [1.25, .5]]);
  const bone = [.5, .4, .28], twig = [V(.55, .02, 2.3), V(.85, .09, 1.7), V(1.25, .04, 1.3), V(1.6, .2, 1)]; for (let i = 0; i < 3; i++) k.bar(twig[i], twig[i + 1], .045 - i * .01, .035 - i * .01, bone, -.01, 8); k.bar(twig[1], V(1.05, .3, 1.5), .022, .006, bone, -.01, 6);
  rock(k, [-.9, .02, 1.7], [.2, .13, .17], tint(color, .6)); }
const DESERTS = {
  kanto(k) {
    ground(k, SAND); hoodoo(k, -3.4, -11, 3.6, .75, [.34, .14, .06]); hoodoo(k, -4.9, -14, 2.4, .65, [.34, .14, .06]); hoodoo(k, 4.3, -20, 4.4, 1, [.34, .14, .06]);
    boulders(k, [[1.75, -2.8, .4, .6], [2.25, -3.3, .22], [-2.1, -3.4, .3]], strata([.3, .14, .065]));
  },
  paldea(k) {
    ground(k, [.6, .32, .12], .75); const red = [.36, .13, .05];
    arch(k, -2.2, -23, 4.1, .5, red); hoodoo(k, 3.6, -14, 3.2, .7, red); hoodoo(k, 4.6, -16, 2, .6, red); hoodoo(k, -4.2, -10, 2.2, .55, red);
    boulders(k, [[1.75, -2.8, .42, .6], [-2.1, -3.6, .35], [2.6, -7, .8, .8], [-3, -8, .7]], strata(red));
  },
  galar(k) {
    ground(k, [.4, .24, .12], .3); const grey = [.22, .15, .1];
    for (const [x, z, h, r] of [[-2.9, -10, 3.4, .5], [3.1, -13, 2.6, .55], [-4.6, -19, 5, .8], [5, -26, 5.5, 1], [-1.4, -32, 3, .7]]) hoodoo(k, x, z, h, r, grey);
    for (let i = 0; i < 11; i++) { const a = i / 11 * 6.283; rock(k, [1.2 + Math.cos(a) * 2.6, .35, -18 + Math.sin(a) * 2], [.24, span(.6, 1.1), .2], strata(grey), { seg: 18, jag: .2 }); }
    boulders(k, [[1.75, -2.6, .42, .6], [-1.9, -2.2, .28], [2.5, -6, .75], [-2.8, -7.4, .9]], strata(grey));
  },
  arandano(k) {
    ground(k, [.6, .34, .13], .35); dome(k); for (const [x, z, h] of [[-2.35, -6.5, 2.9], [2.75, -10, 3.1], [-3.8, -15, 3.6], [4.3, -22, 3.4], [-1.9, -26, 2.6]]) cactus(k, x, z, h);
    boulders(k, [[1.75, -2.8, .42, .6], [-2.1, -3.6, .35], [-3, -8, .7]], strata([.38, .15, .06]));
    for (const [x, z, r, h] of [[-7.5, -36, 3.2, 5], [6.5, -44, 3.6, 4], [-1.5, -52, 2.4, 3]]) rock(k, [x, h * .25, z], [r, h * .75, r * .8], strata([.38, .14, .055]), { seg: 32, jag: .16 });
  },
};
export const desierto = {
  sun: [-.7, .24, -.72], light: 'ffc478', power: 2, zenith: '1e58a8', horizon: 'd8c0a8', fog: 'b8a498', ambient: '8c9cc8', grass: '8a7040', tip: 'd8b870', ground: SAND, bare: [.52, .28, .11], leaf: '4a5a24', leafTip: 'a09448',
  relief: [.45, 0], turf: [0, 1, 0], rough: -.27, far: 'none', drift: [.04, 1.5, .8], mote: [.55, .36, .18], crowd: 600, mist: .1, rocks: [[.3, .12, .05], [.45, .22, .09]],
  regions: {
    paldea: { sun: [.7, .3, -.65], light: 'ffcc84', zenith: '1c60bc', horizon: 'b8cce0', fog: 'b4a8a8', far: 'mesas' },
    galar: { sun: [-.4, .28, -.85], light: 'f0c890', power: 1.6, zenith: '8a7868', horizon: 'c0a080', fog: 'b09070', ambient: 'a89c94', ground: [.4, .24, .12], bare: [.36, .22, .11], haze: 2.6, mist: .55, drift: [.1, 2.4, 1.2], mote: [.4, .27, .15], crowd: 900, far: 'mesas' },
    arandano: { sun: [-.4, .32, -.85], light: 'fff0d4', zenith: '0a50c4', horizon: '9cd0ec', fog: 'b4c4cc', ground: [.6, .34, .13], far: 'mesas', drift: [.02, .4, .7], crowd: 150, mist: 0 },
  },
  build(k, region) { (DESERTS[region] ?? DESERTS.kanto)(k); },
};
