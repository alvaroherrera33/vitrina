// Lo que se ve a lo lejos en cada región, y sus pueblos y ciudades.
import { BufferAttribute, BufferGeometry, SphereGeometry } from './vendor/three.js';
import { V, mix, noise, rnd, span, ss } from './kit.js';

const TAU = Math.PI * 2;
const tint = (c, f) => c.map(v => v * f);

/* ---------- Piezas ---------- */
const mesh = (points, index) => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(points.flatMap(p => [p.x, p.y, p.z])), 3)); g.setIndex(index); g.computeVertexNormals(); return g; };
// Polígono plano; los puntos en sentido antihorario vistos desde fuera.
const face = (k, points, color, glow) => k.put(mesh(points, points.slice(2).flatMap((_, i) => [0, i + 1, i + 2])), color, glow);
const ball = (k, p, r, color, glow, sy = 1, sides = 14) => k.put(new SphereGeometry(r, sides, sides * .7 | 0).scale(1, sy, 1).translate(p.x, p.y, p.z), color, glow);
const post = (k, x, z, y0, y1, r, color, glow = 0, sides = 8) => k.bar(V(x, y0, z), V(x, y1, z), r, r * .85, color, glow, sides);
const cone = (k, x, y, z, r, h, color, sides = 24, glow = -.01) => k.spin(x, y, z, [[r * 1.12, -.05], [r, .04], [r * .55, h * .42], [r * .2, h * .76], [0, h]], color, glow, 1, 1, sides);

// Ejes propios de un edificio girado: u a lo ancho, v hacia la fachada.
function frame(k, x, z, ry = 0, y0 = 0) {
  const c = Math.cos(ry), s = Math.sin(ry), p = (u, y, v) => V(x + u * c + v * s, y0 + y, z - u * s + v * c);
  return { p, box(u, y, v, w, h, d, color, glow) { const q = p(u, y, v); k.box(q.x, q.y, q.z, w, h, d, color, glow, ry); }, side(u, v, turn) { const q = p(u, 0, v); return frame(k, q.x, q.z, ry + turn, y0); } };
}

// Tejado por hiladas: a dos aguas (gable = color del hastial), a cuatro o japonés (curve > 1, lift).
function roof(k, F, w, d, y, h, color, { ridge = w * .35, curve = 1, lift = 0, rows = 6, gable, inset = 0, cap = tint(color, .55) } = {}) {
  const long = gable ? w : ridge, n = lift ? 8 : 1;
  const ring = (t, up = 0) => {
    const a = mix(w / 2, long / 2, t), b = mix(d / 2, .03, t), yy = y + h * t ** curve + up;
    return [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]].map(([u0, v0, u1, v1]) => Array.from({ length: n + 1 }, (_, i) => {
      const f = i / n, flare = lift * (1 - t) ** 3 * Math.abs(f * 2 - 1) ** 3;
      return F.p(mix(u0, u1, f) * a * (1 + flare * .12), yy + flare, mix(v0, v1, f) * b * (1 + flare * .12));
    }));
  };
  for (let r = 0; r < rows; r++) {
    const lo = ring(r / rows, .045), hi = ring((r + 1) / rows), under = ring(r / rows), shade = tint(color, r % 2 ? .82 : 1);
    for (let side = 0; side < 4; side++) {
      const end = gable && side % 2;
      for (let i = 0; i < n; i++) {
        const quad = [lo[side][i], lo[side][i + 1], hi[side][i + 1], hi[side][i]];
        if (end) { const off = F.p((side === 1 ? -inset : inset), 0, 0).sub(F.p(0, 0, 0)); face(k, quad.map(q => q.clone().add(off)), gable, -.02); }
        else { face(k, quad, shade, -.01); face(k, [under[side][i], under[side][i + 1], lo[side][i + 1], lo[side][i]], tint(color, .5), 0); }
      }
    }
  }
  F.box(0, y - .07, 0, w * .96, .07, d * .96, tint(color, .3), 0);
  k.bar(F.p(-long / 2 - .03, y + h + .03, 0), F.p(long / 2 + .03, y + h + .03, 0), .055, .055, cap, 0, 6);
  if (gable) for (const u of [-w / 2, w / 2]) for (const v of [-d / 2, d / 2]) for (let r = 0; r < rows; r++) k.bar(F.p(u, y + h * (r / rows) ** curve + .02, v * (1 - r / rows)), F.p(u, y + h * ((r + 1) / rows) ** curve + .02, v * (1 - (r + 1) / rows)), .045, .045, cap, 0, 5);
}

const NIGHT_GLASS = [.05, .11, .22];
function pane(F, u, y, w, h, { trim, lit = .4, shutter, arch, glass = NIGHT_GLASS }) {
  const on = rnd() < lit, fill = on ? [1, span(.55, .72), span(.2, .34)] : glass, glow = on ? span(.7, 1.4) : .05;
  F.box(u, y - .04, .012, w + .11, h + .09, .05, trim, 0); F.box(u, y, .035, w, h, .03, fill, glow);
  F.box(u, y, .055, .022, h, .02, trim, 0); F.box(u, y + h * .56, .055, w, .022, .02, trim, 0); F.box(u, y - .08, .06, w + .18, .045, .13, trim, 0);
  if (arch) { const half = (r, v, color, g) => face(F.k, Array.from({ length: 11 }, (_, i) => F.p(u + Math.cos(i / 10 * Math.PI) * r, y + h + Math.sin(i / 10 * Math.PI) * r, v)), color, g); half(w / 2 + .055, .04, trim, 0); half(w / 2, .055, fill, glow); }
  if (shutter) for (const s of [-1, 1]) { F.box(u + s * (w * .76 + .05), y, .03, w * .46, h, .035, shutter, 0); for (let i = 1; i < 6; i++) F.box(u + s * (w * .76 + .05), y + h * i / 6, .052, w * .38, .016, .012, tint(shutter, .5), 0); }
}
function door(F, u, w, h, color, trim, arch) {
  F.box(u, 0, .02, w + .14, h + .08, .06, trim, 0); F.box(u, 0, .05, w, h, .035, color, -.01);
  for (const s of [-1, 1]) for (const [y, hh] of [[.1, .36], [.55, .36]]) F.box(u + s * w * .22, h * y, .072, w * .3, h * hh, .015, tint(color, .65), 0);
  F.box(u + w * .3, h * .5, .09, .05, .05, .03, [.9, .65, .2], .2); F.box(u, -.02, .18, w + .3, .09, .3, [.3, .27, .24], -.01);
  if (arch) face(F.k, Array.from({ length: 11 }, (_, i) => F.p(u + Math.cos(i / 10 * Math.PI) * (w / 2 + .07), h + Math.sin(i / 10 * Math.PI) * (w / 2 + .07), .052)), color, 0);
}

function house(k, { x, z, ry = 0, w = 2.2, d = 1.8, floors = 2, fh = .82, wall, trim, top, eave = .17, rise = .8, gable = true, lit = .4, shutter, chimney, arch, doorway = [.2, .09, .05], brick, timber, ...style }) {
  const F = frame(k, x, z, ry), h = floors * fh;
  F.box(0, -.3, 0, w, h + .3, d, wall, brick ? -1 : -.02);
  F.box(0, -.02, 0, w + .09, .2, d + .09, tint(wall, .5), -.01);
  for (let i = 1; i <= floors; i++) F.box(0, i * fh - .06, 0, w + .06, .07, d + .06, trim, 0);
  for (const u of [-w / 2, w / 2]) F.box(u, 0, d / 2, .1, h, .1, timber ?? trim, 0);
  for (const [G, len, front] of [[F.side(0, d / 2, 0), w, true], [F.side(w / 2, 0, Math.PI / 2), d], [F.side(-w / 2, 0, -Math.PI / 2), d]]) {
    const n = Math.max(2, Math.round(len / .72)), b = len / n; G.k = k;
    for (let i = 0; i < floors; i++) for (let j = 0; j < n; j++) {
      const u = (j + .5) * b - len / 2;
      if (front && !i && j === n >> 1) door(G, u, .4, fh * .8, doorway, trim, arch);
      else pane(G, u, i * fh + fh * .26, Math.min(.34, b * .5), fh * .46, { trim, lit, shutter: front && shutter, arch });
    }
    if (timber) for (let j = 0; j <= n; j++) G.box(j * b - len / 2, 0, .012, .055, h, .03, timber, 0);
  }
  roof(k, F, w + 2 * eave, d + 2 * eave, h, rise, top, { gable: gable && wall, ridge: w * .4, inset: eave, ...style });
  if (chimney) for (const u of chimney === 2 ? [-w * .32, w * .32] : [w * .28]) { F.box(u, h + rise * .2, -d * .14, .24, rise * 1.05, .24, [.33, .12, .08], -1); F.box(u, h + rise * 1.23, -d * .14, .31, .07, .31, trim, 0); for (const s of [-.06, .06]) F.box(u + s, h + rise * 1.3, -d * .14, .07, .14, .07, [.42, .18, .1], 0); }
  return F;
}

function streetlamp(k, x, z, s = 1, iron = [.025, .03, .035]) {
  k.spin(x, 0, z, [[.13 * s, 0], [.1 * s, .12], [.045 * s, .3], [.03 * s, 1.75 * s], [.065 * s, 1.8 * s], [.03 * s, 1.88 * s]], iron, 0, 1, 1, 12);
  k.spin(x, 1.9 * s, z, [[.055 * s, 0], [.1 * s, .24 * s], [.1 * s, .25 * s]], [1, .72, .36], 4, 1, 1, 6); k.spin(x, 1.9 * s, z, [[.14 * s, .25 * s], [.05 * s, .37 * s], [0, .45 * s]], iron, 0, 1, 1, 6);
}
function lantern(k, p, r = .13, color = [1, .2, .07]) {
  ball(k, p, r, color, 2.2, 1.2, 10);
  for (const y of [-1.2, 1.1]) k.spin(p.x, p.y + y * r, p.z, [[0, 0], [r * .55, 0], [r * .55, r * .2], [0, r * .2]], [.02, .015, .012], 0, 1, 1, 10);
  for (const y of [-.55, 0, .55]) k.spin(p.x, p.y + y * r, p.z, [[r * Math.cos(y) + .004, -.006], [r * Math.cos(y) + .006, .006]], tint(color, .35), 0, 1, 1, 12);
}
function garland(k, a, b, count, sag, hang) {
  const at = t => a.clone().lerp(b, t).setY(mix(a.y, b.y, t) - sag * 4 * t * (1 - t));
  for (let i = 0; i < 16; i++) k.bar(at(i / 16), at((i + 1) / 16), .008, .008, [.03, .02, .02], 0, 4);
  for (let i = 0; i < count; i++) hang(at((i + .5) / count), i);
}
function flag(k, x, y, z, h, color, w = .55) {
  post(k, x, z, y, y + h, .03, [.12, .1, .09]); ball(k, V(x, y + h + .04, z), .05, [.9, .65, .2], .3);
  for (let i = 0; i < 6; i++) { const q = j => V(x + j * w / 6, y + h - .02, z + Math.sin(j * 1.3) * .05); face(k, [q(i).setY(y + h - .42), q(i + 1).setY(y + h - .42), q(i + 1), q(i)], tint(color, i % 2 ? .8 : 1), .05); }
}
function fence(k, x0, z0, x1, z1, color, h = .48) {
  const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .17), at = i => [mix(x0, x1, i / n), mix(z0, z1, i / n)];
  for (let i = 0; i <= n; i++) { const [x, z] = at(i); k.box(x, -.1, z, .075, h + .1, .035, color, 0); cone(k, x, h, z, .045, .08, color, 4, 0); }
  for (const y of [h * .3, h * .72]) k.bar(V(x0, y, z0 - .03), V(x1, y, z1 - .03), .022, .022, color, 0, 5);
}
function planter(k, x, z, w, bloom) {
  k.box(x, 0, z, w, .2, .34, [.3, .16, .09], -1); k.foliage(V(x, .27, z), .16, 120 * w, .06);
  for (let i = 0; i < 26 * w; i++) ball(k, V(x + span(-.46, .46) * w, span(.28, .4), z + span(-.14, .14)), .028, bloom[i % bloom.length], .15, 1, 6);
}

/* ---------- Hitos lejanos ---------- */
// Macizo de roca: crestas y barrancos, con nieve por encima de `line` y cima plana de radio `crown`.
function massif(k, x, z, R, H, { rock, snow = rock, line = 2, crown = 0, sharp = 1.35, jag = .05, seed = 1, foot = -3, gully = .42, M = 26, N = 72 }) {
  const pts = [], tone = [];
  for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
    const t = j / M, a = mix(-.2, 1.2, i / N) * Math.PI, ridge = 1 - Math.abs(noise(a * 5.5 + seed + noise(t * 4, a * 3) * .9, t * 2.2) * 2 - 1), fine = noise(a * 19 + seed, t * 11);
    const r = R * mix(crown, 1, (1 - t) ** sharp) * (1 + (ridge - .5) * gully * 2 * Math.min(1, (1.08 - t) * 2.5) + (fine - .5) * .16);
    const y = foot + (H - foot) * t + ((noise(a * 9 + seed * 3, t * 6) - .5) * 2 + (noise(a * 27, seed) - .5)) * H * jag * ss(0, .25, t) * (crown || t < .99 ? 1 : 0);
    pts.push(V(x + Math.cos(a) * r, y, z + Math.sin(a) * r * .72)); tone.push([ridge, fine, y / H]);
  }
  const bands = new Map(), paint = (color, ...tri) => { const key = color.join(); if (!bands.has(key)) bands.set(key, { color, index: [] }); bands.get(key).index.push(...tri); };
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
    const q = j * (N + 1) + i, [ridge, fine, up] = tone[q];
    const color = up + (ridge - .5) * .3 + (fine - .5) * .22 > line ? tint(snow, ridge > .5 ? 1 : .78) : tint(rock, ridge > .72 ? 1.35 : ridge > .42 ? 1 : .68);
    paint(color, q, q + N + 1, q + 1); paint(color, q + 1, q + N + 1, q + N + 2);
  }
  const whole = mesh(pts, [...bands.values()].flatMap(b => b.index));
  for (const { color, index } of bands.values()) { const g = whole.clone(); g.setIndex(index); k.put(g, color, -.01); }
  if (crown) face(k, pts.slice(M * (N + 1)).reverse(), tint(snow, .85), -.01);
}
// Arboleda lejana: copas redondeadas y apretadas, sin gastar hojas.
function grove(k, x, z, w, count, color, y = 0, s = .55) {
  for (let i = 0; i < count; i++) { const px = x + span(-w, w), pz = z + span(-1.2, 1.2), r = s * span(.6, 1.2); post(k, px, pz, y - 3, y + r, r * .1, [.1, .06, .04]); for (let j = 0; j < 3; j++) ball(k, V(px + span(-.5, .5) * r, y + r * (1 + span(0, .9)), pz + span(-.3, .3) * r), r * span(.5, .75), tint(color, span(.7, 1.25)), -.01, 1.1, 6); }
}
const village = (k, spots, top, wall) => spots.forEach(([x, z, s], i) => { const F = frame(k, x, z, span(-.5, .5), 0); F.box(0, -3, 0, 1.6 * s, 3 + s, 1.2 * s, wall, -.02); for (const u of [-.4, .4]) F.box(u * s, .4 * s, .61 * s, .28 * s, .36 * s, .04, [1, .7, .36], 1); roof(k, F, 1.95 * s, 1.55 * s, s, .75 * s, Array.isArray(top[0]) ? top[i % top.length] : top, { rows: 3 }); });

// Pagoda: cuerpos decrecientes, cada uno con su alero.
function pagoda(k, x, z, y, w, floors, fh, { wall, top, trim, lift = .5, spire = 1 }) {
  const F = frame(k, x, z, -.18, y);
  F.box(0, -3 - y, 0, w * 1.35, 3 + y + .15, w * 1.15, [.22, .2, .2], -1);
  for (let i = 0; i < floors; i++) {
    const s = w * (1 - i * .1), yy = i * fh; F.box(0, yy, 0, s, fh, s * .8, wall, -.02);
    for (let j = -2; j <= 2; j++) { F.box(j * s * .19, yy + fh * .3, s * .4, s * .09, fh * .42, .06, j % 2 === 0 && rnd() < .7 ? [1, .66, .34] : [.03, .02, .06], rnd() < .5 ? 1.2 : .05); F.box(j * s * .19 + s * .095, yy, s * .4, .07, fh, .08, trim, 0); }
    roof(k, F, s * 1.55, s * 1.25, yy + fh * .84, i === floors - 1 ? fh * 1.25 : fh * .5, top, { ridge: i === floors - 1 ? .1 : s * .7, curve: 1.9, lift: lift * fh, rows: 4, cap: trim });
  }
  const tip = y + floors * fh + fh * 1.05;
  post(k, x, z, tip, tip + spire * 1.6, .07, trim, .1); for (let i = 0; i < 4; i++) ball(k, V(x, tip + .3 + i * .3 * spire, z), .2 - i * .03, trim, .3, .5);
}

function prismTower(k, x, z, s) {
  const white = [.75, .86, 1], r = y => 1.15 + 2.7 * Math.exp(-y * .33) + .75 * ss(11, 16, y), corner = (i, y) => V(x + r(y) * s * Math.cos(i * Math.PI / 2 + .55), (y + 2) * s, z + r(y) * s * Math.sin(i * Math.PI / 2 + .55));
  for (let i = 0; i < 4; i++) for (let y = 0; y < 15; y++) { k.bar(corner(i, y), corner(i, y + 1), .3 * s, .3 * s, white, .75, 6); k.bar(corner(i, y), corner(i + 1, y + 1), .08 * s, .08 * s, white, .9, 4); k.bar(corner(i + 1, y), corner(i, y + 1), .08 * s, .08 * s, white, .9, 4); if (y % 3 === 0) k.bar(corner(i, y), corner(i + 1, y), .13 * s, .13 * s, white, .9, 4); }
  k.spin(x, 2 * s, z, Array.from({ length: 16 }, (_, y) => [r(y) * .66 * s, y * s]), [.12, .42, .85], .5, 1, 1, 4);
  for (let i = 0; i < 4; i++) { const a = corner(i, 14.8), tip = a.clone().add(a.clone().sub(V(x, a.y, z)).multiplyScalar(.5)).setY(a.y + 2.3 * s); k.bar(a, tip, .42 * s, .16 * s, white, .8, 6); }
  k.spin(x, 16.5 * s, z, [[1.1, 0], [1, .8], [.42, 1.1], [.36, 2.4], [.1, 2.7], [.05, 5]].map(([a, b]) => [a * s, b * s]), white, 1.1, 1, 1, 8);
  k.spin(x, -3, z, [[6.2 * s, 0], [6.2 * s, 3], [5.4 * s, 3 + s], [4.4 * s, 3 + 2.1 * s], [4.3 * s, 3 + 2.4 * s]], [.3, .55, .85], .35, 1, 1, 4);
}

// Columna Lanza: anillo de columnas estriadas, unas enteras y otras partidas, sobre su plataforma.
function spearPillars(k, x, y, z, r, stone, count = 10) {
  k.spin(x, y - .9, z, [[r * .75, -1], [r * 1.2, .2], [r * 1.22, .55], [r * 1.14, .6], [r * 1.12, .95], [0, .95]], tint(stone, .7), -1, 1, .6, 32);
  for (let i = 0; i < count; i++) {
    const a = i / count * TAU + .3, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r * .55, h = r * (i % 4 === 1 ? span(.5, .75) : span(1.15, 1.3));
    k.spin(px, y, pz, [[r * .17, 0], [r * .11, r * .1], [r * .095, h * .5], [r * .085, h], [r * .15, h + r * .07], [r * .15, h + r * .13], [0, h + r * .13]], stone, -.01, 1, 1, 10);
  }
}

// Grieta del cielo: un desgarro quebrado, con halo y ramas.
function rift(k, x, y, z, s) {
  const keys = [[-3.2, -1], [-1.9, -.1], [-1.3, -.55], [-.3, .5], [.4, .15], [1.1, .95], [2, .65], [3.2, 1.5]];
  const path = keys.slice(1).flatMap(([u1, v1], i) => { const [u0, v0] = keys[i]; return [0, 1, 2].map(j => [x + (mix(u0, u1, j / 3) + (j ? span(-.14, .14) : 0)) * s, y + (mix(v0, v1, j / 3) + (j ? span(-.2, .2) : 0)) * s]); }).concat([[x + 3.2 * s, y + 1.5 * s]]);
  const girth = path.map((_, i) => Math.sin((i + .3) / (path.length - .4) * Math.PI) * span(.6, 1.35) * s);
  for (const [width, dz, color, glow] of [[.8, -.2, [.1, .02, .22], 5], [.52, -.1, [.3, .05, .5], 7], [.3, 0, [.9, .22, .75], 9], [.11, .1, [1, .86, 1], 22]])
    for (let i = 0; i < path.length - 1; i++) { const [ax, ay] = path[i], [bx, by] = path[i + 1], a = girth[i] * width, b = girth[i + 1] * width; face(k, [V(ax, ay - a, z + dz), V(bx, by - b, z + dz), V(bx, by + b, z + dz), V(ax, ay + a, z + dz)], color, glow); }
  for (let i = 3; i < path.length - 2; i += 3) for (const dir of [-1, 1]) { let a = V(...path[i], z); for (let j = 0; j < 3; j++) { const b = a.clone().add(V(span(-.5, .6) * s, dir * span(.25, .6) * s, 0)); k.bar(a, b, .09 * s * (1 - j / 3), .09 * s * (1 - (j + 1) / 3), [.85, .3, .95], 12, 4); a = b; } }
}

export const LANDMARKS = {
  kanto(k) {
    massif(k, 12, -58, 9, 5, { rock: [.09, .17, .11], sharp: 1, seed: 4, gully: .25, M: 20, N: 52 });
    pagoda(k, 3.4, -48, .6, 3.1, 6, 1.28, { wall: [.42, .36, .56], top: [.2, .07, .3], trim: [.75, .65, .85], lift: .3 });
    const F = frame(k, 8.4, -52, -.3, 0), glass = [.16, .36, .55];
    F.box(0, -3, 0, 3.2, 12.6, 2.4, glass, .12);
    for (let i = 0; i < 17; i++) { F.box(0, i * .56, 0, 3.32, .1, 2.52, [.66, .72, .8], 0); for (let j = -3; j < 4; j++) if (rnd() < .2) F.box(j * .42, i * .56 + .14, 1.22, .3, .34, .03, [1, .8, .5], .9); }
    for (let j = -2; j <= 2; j++) F.box(j * .8, -3, 1.24, .09, 12.8, .09, [.78, .82, .88], 0);
    F.box(0, 9.6, 0, 2.5, .7, 1.9, [.6, .66, .74], 0); F.box(0, 10.3, 0, 1.5, .5, 1.2, glass, .3); post(k, 8.4, -52, 10.8, 12.4, .06, [.7, .72, .75]); ball(k, V(8.4, 12.4, -52), .12, [1, .2, .1], 6);
    village(k, [[-.4, -47, .9], [.9, -45, .8], [5.6, -46, 1], [7, -44, .8], [10.8, -47, 1.1], [-2.4, -49, 1]], [[.5, .1, .07], [.1, .22, .5], [.4, .12, .35]], [.8, .72, .6]);
    grove(k, 1, -44, 4, 16, [.05, .17, .06]); grove(k, 8, -43, 4, 12, [.07, .2, .07]);
  },
  galar(k) {
    massif(k, 3.2, -53, 8.5, 2.7, { rock: [.13, .15, .1], crown: .6, seed: 7, gully: .2, M: 20, N: 52 });
    const stone = [.42, .34, .3], slate = [.36, .07, .05], tower = (x, z, r, h, tip = 2) => {
      k.spin(x, 1.5, z, [[r * 1.18, 0], [r, .7], [r * .95, h], [r * 1.22, h + .35], [r * 1.22, h + .8], [0, h + .8]], stone, -1, 1, 1, 28); cone(k, x, h + 2.3, z, r * 1.12, tip, slate);
      for (let i = 0; i < 12; i++) k.box(x + Math.cos(i / 12 * TAU) * r * 1.15, h + 2.3, z + Math.sin(i / 12 * TAU) * r * 1.15, .2, .28, .2, stone, -1, -i / 12 * TAU);
      for (let y = 1.1; y < h - .2; y += 1.25) k.box(x + r * .2, 1.5 + y, z + r * .98, .16, .5, .1, [1, .62, .28], rnd() < .65 ? 1.2 : .05);
      flag(k, x, h + 2.3 + tip - .2, z, 1.1, [.55, .06, .12], .8); };
    const F = frame(k, 2.6, -51, -.1, 1.5);
    F.box(0, 0, 0, 8.2, 2.5, 2.6, stone, -1); for (let u = -3.9; u <= 4; u += .55) F.box(u, 2.5, 1.2, .3, .34, .25, stone, -1);
    for (let u = -3; u <= 3; u += 1) pane(Object.assign(F.side(0, 1.3, 0), { k }), u, 1, .26, .6, { trim: [.55, .47, .42], lit: .6, arch: true });
    F.box(0, 2.5, -.3, 3, 2.6, 2, stone, -1); roof(k, F.side(0, -.3, 0), 3.4, 2.4, 5.1, 1.6, slate, { gable: stone, inset: .18 });
    tower(-1.4, -50.5, .8, 3.9); tower(6.4, -50.5, .8, 3.5); tower(.9, -52.4, .62, 5.6, 2.4); tower(4.4, -52, .95, 6.2, 2.8);
    const red = [.55, .08, .16], pale = [.72, .68, .74], X = 8.4, Z = -55;
    k.spin(X, -3, Z, [[1.5, 0], [1.2, 3], [.75, 6], [.55, 9], [.72, 11.5], [1.05, 13.2], [.7, 13.5], [.45, 14.3], [0, 14.3]], red, .06, 1, 1, 32);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 40; j++) { const q = t => { const y = -1 + t * 10.5, a = t * 4.2 + i * TAU / 3, r = mix(1.32, .64, ss(0, 8, y)) + .05; return V(X + Math.cos(a) * r, y, Z + Math.sin(a) * r); }; k.bar(q(j / 40), q((j + 1) / 40), .075, .075, pale, .25, 5); }
    for (const [y, r] of [[9, .9], [10.3, 1.15]]) k.spin(X, y, Z, [[r - .1, 0], [r, .1], [r - .1, .2]], [1, .55, .7], 3, 1, 1, 32);
    post(k, X, Z, 11.2, 13.4, .09, pale, .4); ball(k, V(X, 13.4, Z), .14, [1, .3, .4], 8);
    const S = frame(k, -3.2, -54, 0, 0);
    k.spin(-3.2, -3, -54, [[2.5, 0], [2.6, 3.6], [3, 4.8], [3.05, 5.2]], [.4, .42, .55], .03, 1, .8, 48); k.spin(-3.2, 2.2, -54, [[3.05, 0], [2.7, .45], [1.7, .7], [1.6, .4]], [.66, .7, .8], .05, 1, .8, 48);
    for (let i = -8; i <= 8; i++) { const a = i * .17; k.bar(S.p(Math.sin(a) * 2.6, .3, Math.cos(a) * 2.1), S.p(Math.sin(a) * 3.15, 2.3, Math.cos(a) * 2.55), .07, .05, pale, .2, 5); }
    grove(k, 3, -45, 7, 24, [.05, .15, .06]);
  },
  hisui(k) {
    massif(k, 4.6, -54, 9.5, 8.9, { rock: [.11, .11, .19], snow: [.66, .72, .86], line: .66, crown: .27, seed: 2.6, jag: .02 });
    massif(k, -3.5, -57, 6, 4.4, { rock: [.09, .12, .18], snow: [.6, .66, .8], line: .72, seed: 8, M: 20, N: 52 });
    massif(k, 11.5, -52, 6, 5.4, { rock: [.1, .13, .18], snow: [.6, .66, .8], line: .75, seed: 5, M: 20, N: 52 });
    const stone = [.36, .27, .24];
    spearPillars(k, 4.4, 9.5, -53, 2, stone, 9);
    k.bar(V(5.6, 9.5, -51.5), V(7.3, 9.9, -51.3), .2, .2, stone, -.01); k.box(3.6, 12.15, -54.1, 2.1, .3, .4, stone, -1, .15);
    rift(k, 3, 13.7, -55, 1.25);
    grove(k, 3, -44, 9, 26, [.04, .11, .08]);
  },
  sinnoh(k) {
    const rock = [.1, .15, .27], snow = [.78, .85, .98];
    massif(k, 4.8, -54, 9.8, 9.3, { rock, snow, line: .5, crown: .27, seed: 1.4, sharp: 1.5, jag: .02 });
    massif(k, -2.6, -57, 6.5, 6, { rock, snow, line: .6, seed: 9, M: 20, N: 52 }); massif(k, 12, -52, 6.5, 6.6, { rock, snow, line: .58, seed: 3, M: 20, N: 52 });
    spearPillars(k, 4.8, 9.9, -53, 2.2, [.55, .5, .45]);
    ball(k, V(4.8, 11.2, -53), .3, [.6, .8, 1], 14);
    grove(k, 3, -44, 9, 30, [.03, .09, .1]);
  },
  paldea(k) {
    const rock = [.3, .15, .1], green = [.13, .2, .07];
    massif(k, 4.4, -57, 13, 8.2, { rock, snow: green, line: .9, crown: .74, sharp: 1.7, jag: .1, seed: 6, gully: .2 });
    for (const [x, z, R, H, seed] of [[-1.2, -51, 3.8, 9.4, 3], [10, -52, 4.2, 10.6, 11]]) massif(k, x, z, R, H, { rock: [.36, .19, .12], snow: green, line: .86, crown: .34, jag: .08, seed, M: 20, N: 52 });
    for (const [x, h, lean] of [[2.2, 4, -1], [3.7, 6.4, -.2], [5.2, 4.8, .8], [6.6, 2.8, 1.3], [1, 2.4, -1.2]]) { const a = V(x, 7.6, -54), tip = V(x + lean, 7.6 + h, -54), mid = a.clone().lerp(tip, .72); k.bar(a, mid, .32, .7, [.12, .7, 1], 2.2, 6); k.bar(mid, tip, .7, 0, [.6, .25, 1], 2.6, 6); }
    village(k, [[-2, -44, .8], [-.8, -43, .65], [6.8, -44, .9], [8.1, -43, .7]], [.55, .17, .07], [.85, .74, .55]);
    grove(k, 3, -42, 9, 14, [.1, .17, .05], -.2, .45);
  },
  noroteo(k) {
    const rock = [.07, .14, .15];
    massif(k, 4.6, -56, 10, 7.6, { rock, crown: .1, seed: 12, gully: .34 });
    massif(k, 3, -55, 3.6, 11.2, { rock: [.16, .12, .14], sharp: 1.15, jag: .07, seed: 4, foot: 3, M: 16, N: 40 });
    massif(k, 6.6, -55, 3.2, 10.2, { rock: [.14, .11, .13], sharp: 1.15, jag: .07, seed: 8, foot: 3, M: 16, N: 40 });
    for (const [u, h] of [[-.45, .8], [0, 1.4], [.5, 1]]) k.bar(V(4.8 + u, 7.4, -52.6), V(4.8 + u * 1.5, 7.4 + h, -52.6), .2, 0, [.2, 1, .75], 3, 6);
    massif(k, 4.4, -46, 4.4, 2.1, { rock: [.07, .15, .07], crown: .45, seed: 2, gully: .2, M: 20, N: 52 });
    pagoda(k, 5.4, -44.6, 2.1, 1.7, 3, .9, { wall: [.55, .46, .34], top: [.05, .13, .15], trim: [.6, .1, .05], lift: .6, spire: .7 });
    const red = [.7, .08, .03], torii = frame(k, 2.6, -42.5, -.15, .9);
    for (const u of [-1, 1]) { k.bar(torii.p(u * 1.05, -3, 0), torii.p(u * .9, 2.3, 0), .17, .13, red, .08); torii.box(u * 1.05, -.2, 0, .46, .4, .46, [.05, .04, .04], 0); }
    torii.box(0, 1.65, 0, 2.3, .2, .16, red, .08); torii.box(0, 2.3, 0, 2.75, .2, .26, red, .08); torii.box(0, 2.5, 0, 3, .14, .34, [.04, .03, .04], 0); torii.box(0, 1.85, 0, .22, .45, .14, red, .08);
    for (let i = 0; i < 5; i++) lantern(k, V(1.2 + i * 1.4, .9 + Math.sin(i) * .15, -41.5), .2);
    grove(k, 0, -44, 3, 6, [.04, .13, .07]); grove(k, 9.5, -45, 3, 7, [.05, .14, .06]); grove(k, 4, -40.5, 7, 8, [.06, .13, .05], -.3, .4);
  },
  arandano(k) {
    const X = 5, Z = -54, R = 7.4, K = .96, frameTone = [.7, .76, .84], at = (a, b, r = R) => V(X + Math.cos(b) * Math.sin(a) * r, Math.sin(b) * r * K, Z + Math.cos(b) * Math.cos(a) * r * .65);
    for (let i = -6; i < 6; i++) for (let j = 0; j < 5; j++) {
      const a = i * .27, b = j * .285, pts = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => at(a + u * .27, b + v * .285, R * .99));
      const open = rnd() < .14; face(k, pts, open ? [.85, .95, 1] : tint([.07, .3, .55], span(.6, 1.5) * (1 + j * .22)), open ? 1.4 : .18);
    }
    for (let i = -6; i <= 6; i++) for (let j = 0; j < 10; j++) k.bar(at(i * .27, j * .1425), at(i * .27, (j + 1) * .1425), .1, .1, frameTone, .05, 6);
    for (let j = 0; j <= 5; j++) for (let i = -24; i < 24; i++) k.bar(at(i * .0675, j * .285), at((i + 1) * .0675, j * .285), j ? .065 : .28, j ? .065 : .28, frameTone, .05, 6);
    k.spin(X, -3, Z, [[R * 1.12, 0], [R * 1.1, 3.1], [R * 1.02, 3.5]], [.2, .24, .32], -.01, 1, .66, 48); k.spin(X, .3, Z, [[R * 1.04, 0], [R * 1.07, .12], [R * 1.03, .24]], [.2, .8, 1], 2.4, 1, .66, 64);
    k.spin(X, R * K - .2, Z, [[1.7, 0], [2, .35], [.8, .7], [.42, 2], [.36, 3.4], [1.35, 3.9], [1.45, 4.2], [.6, 4.6], [.14, 5.4], [0, 5.4]], frameTone, .04, 1, 1, 32);
    k.spin(X, R * K + 3.9, Z, [[1.47, 0], [1.47, .14]], [.3, .9, 1], 4, 1, 1, 32); ball(k, V(X, R * K + 5.6, Z), .18, [1, .4, .2], 8);
    for (const [x, h] of [[-4.6, 5], [12.6, 6.5]]) { k.spin(x, -3, -50, [[.85, 0], [.55, 3], [.34, h + 2], [.9, h + 2.4], [.9, h + 2.8], [0, h + 3.3]], frameTone, .04, 1, 1, 20); k.spin(x, h - .55, -50, [[.93, 0], [.93, .16]], [.3, .9, 1], 3, 1, 1, 20); }
  },
  kalos(k) {
    prismTower(k, 4.7, -54, .62);
    for (let i = 0; i < 16; i++) { const x = -9 + i * 1.5 + span(-.3, .3), z = -46 - span(0, 4), h = span(1.4, 2.6), F = frame(k, x, z, span(-.25, .25), 0); F.box(0, -3, 0, 1.5, 3 + h, 1.3, [.74, .6, .45], -.02); for (let a = -.45; a < .5; a += .45) for (let y = .5; y < h - .3; y += .6) F.box(a, y, .66, .17, .34, .03, [1, .7, .38], rnd() < .5 ? 1.1 : .04); F.box(0, h, 0, 1.6, .1, 1.4, [.86, .76, .6], 0); roof(k, F, 1.55, 1.35, h + .1, .7, [.1, .15, .24], { rows: 3, ridge: .9 }); }
    grove(k, 2, -43, 9, 22, [.05, .16, .09], -.2, .45);
  },
};

/* ---------- Pueblos y ciudades ---------- */
// Las casas de una calle: a los lados, mirando al centro, y cerrando el fondo.
const STREET = [[-3.05, -6.6, .92], [3.25, -7.8, -.95], [-3.3, -11, .72], [3.4, -12.4, -.72], [-4.1, -16.2, .42], [4.4, -17, -.42]];
const street = (k, styles, extra = {}) => STREET.forEach(([x, z, ry], i) => house(k, { x, z, ry, ...extra, ...styles[i % styles.length] }));

const TOWNS = {
  kanto(k) {
    const white = [.86, .83, .76], trim = [.93, .9, .84], red = [.56, .09, .05], blue = [.07, .2, .52];
    street(k, [{ top: red, wall: white }, { top: blue, wall: [.85, .73, .5] }, { top: blue, wall: white }, { top: red, wall: [.82, .66, .5] }], { trim, w: 2.3, rise: .95, chimney: 1, lit: .25 });
    const F = house(k, { x: .7, z: -20, w: 6.4, d: 3, floors: 2, fh: 1, wall: white, trim, top: [.16, .26, .36], rise: 1, gable: false, lit: .5 });
    F.box(0, 2, 1.62, 1.5, .16, .5, [.16, .26, .36], 0); for (const u of [-.65, .65]) post(k, .7 + u, -18.2, 0, 2, .08, trim);
    const M = frame(k, 2.1, -24), hub = M.p(0, 5.2, 1.1);
    k.spin(2.1, -.1, -24, [[1.15, 0], [.95, 1.6], [.7, 5], [.82, 5.1], [.82, 5.25]], white, -.02, 1, 1, 24); cone(k, 2.1, 5.25, -24, .8, 1.1, red); for (const y of [1.6, 3.2]) pane(Object.assign(M.side(0, 1 - y * .06, 0), { k }), 0, y, .34, .5, { trim, lit: .5, arch: true });
    for (let i = 0; i < 4; i++) { const a = i * TAU / 4 + .5, q = (l, w) => V(hub.x + Math.cos(a) * l - Math.sin(a) * w, hub.y + Math.sin(a) * l + Math.cos(a) * w, hub.z); k.bar(hub, q(2.5, 0), .05, .035, [.2, .12, .07], 0, 6); for (let l = .5; l < 2.4; l += .32) face(k, [q(l, .04), q(l + .26, .04), q(l + .26, .55), q(l, .55)], white, .08); }
    ball(k, hub, .16, [.2, .12, .07], 0);
    for (const s of [-1, 1]) { fence(k, s * 1.7, -5.4, s * 2.1, -10, trim); fence(k, s * 2.1, -10, s * 2.3, -14.5, trim); }
    planter(k, -1.95, -5.2, 1, [[.9, .1, .1], [1, .75, .15]]); planter(k, 2.05, -5.4, .9, [[.9, .35, .55], [.95, .95, .9]]);
    const x = -1.22, z = -1.8; post(k, x, z, 0, .72, .04, trim); k.box(x, .7, z, .34, .24, .46, red, .06, .5); k.put(new SphereGeometry(.17, 16, 8, 0, TAU, 0, Math.PI / 2).scale(1, .75, 1.35).rotateY(.5).translate(x, .94, z), red, .06); k.box(x + .22, .86, z - .02, .02, .28, .1, [1, .75, .1], .2, .5);
    k.tree(-2, -13.6, .9, { trunk: 1.2, reach: .75, rise: 1.1, leaves: 1800, size: .15, round: 1 }); k.tree(2.5, -15, 1, { trunk: 1.3, reach: .75, rise: 1.1, leaves: 1500, size: .17, round: 1 }); k.tree(-5, -22, 1.8, { leaves: 1400, size: .24, round: 1 }); k.tree(6.5, -24, 2, { leaves: 1400, size: .26, round: 1 });
  },
  galar(k) {
    const trim = [.8, .75, .66], slate = [.07, .085, .12], brick = [.42, .12, .07];
    street(k, [{ wall: brick }, { wall: [.5, .3, .17] }, { wall: [.34, .08, .07] }, { wall: [.55, .46, .34] }], { trim, top: slate, brick: true, floors: 3, fh: .8, w: 2.2, rise: .9, chimney: 2, lit: .5, eave: .1, arch: true });
    const stone = [.55, .43, .32], X = .75, Z = -20;
    k.box(X, -.2, Z, 2.3, 5.2, 2, stone, -1); for (const y of [1.6, 3.2, 5]) k.box(X, y, Z, 2.5, .16, 2.2, trim, 0);
    for (const [u, y] of [[-.6, .2], [.6, .2], [-.6, 1.9], [0, 1.9], [.6, 1.9], [-.6, 3.5], [0, 3.5], [.6, 3.5]]) pane(Object.assign(frame(k, X, Z + 1), { k }), u, y, .3, .8, { trim, lit: .6, arch: true });
    k.box(X, 5.16, Z, 2, 1.7, 1.8, stone, -1); const disc = (r, v, color, glow) => face(k, Array.from({ length: 28 }, (_, i) => V(X + Math.cos(i / 28 * TAU) * r, 6 + Math.sin(i / 28 * TAU) * r, Z + .9 + v)), color, glow);
    disc(.72, .03, [.6, .4, .14], .2); disc(.6, .05, [.95, .88, .65], 1); for (const [a, l] of [[1.9, .5], [-.3, .36]]) k.bar(V(X, 6, Z + .98), V(X + Math.cos(a) * l, 6 + Math.sin(a) * l, Z + .98), .035, .015, [.02, .02, .02], 0, 4);
    k.box(X, 6.86, Z, 2.2, .18, 2, trim, 0); cone(k, X, 7.04, Z, 1.25, 1.9, slate, 4);
    for (const u of [-1, 1]) for (const v of [-.9, .9]) cone(k, X + u * 1.05, 7.04, Z + v, .16, .8, stone, 8);
    house(k, { x: -2.9, z: -21, w: 3.2, wall: brick, trim, top: slate, brick: true, floors: 3, chimney: 2 }); house(k, { x: 4.4, z: -22, w: 3.4, wall: [.5, .3, .17], trim, top: slate, brick: true, floors: 3, chimney: 2 });
    const red = [.5, .02, .015], B = frame(k, 1.6, -3.9, -.5), glass = [1, .74, .42];
    B.box(0, -.05, 0, .66, .14, .66, red, 0); B.box(0, .08, 0, .52, 1.42, .52, glass, .55);
    for (const [u, v] of [[-.28, -.28], [.28, -.28], [-.28, .28], [.28, .28]]) B.box(u, 0, v, .09, 1.55, .09, red, .05);
    for (const turn of [0, -Math.PI / 2]) { const G = B.side(0, 0, turn); for (const y of [.08, .42, .66, .9, 1.14, 1.36]) G.box(0, y, .275, .52, y < .2 ? .26 : .035, .03, red, .05); for (const u of [-.09, .09]) G.box(u, .34, .275, .025, 1.05, .03, red, .05); G.box(0, 1.52, .27, .42, .11, .05, [.95, .92, .85], .7); }
    B.box(0, 1.46, 0, .68, .08, .68, red, .05); B.box(0, 1.65, 0, .62, .07, .62, red, .05); k.put(new SphereGeometry(.34, 20, 8, 0, TAU, 0, Math.PI / 2).scale(1, .5, 1).translate(1.6, 1.7, -3.9), red, .05);
    for (const [x, z] of [[-1.45, -3], [-1.95, -10], [2, -11.5]]) streetlamp(k, x, z);
  },
  hisui(k) {
    const wood = [.27, .15, .08], dark = [.09, .05, .035], paper = [.72, .62, .45], tile = [.055, .075, .1];
    street(k, [{ wall: paper, timber: dark }, { wall: wood, timber: dark }, { wall: [.6, .46, .3], timber: wood }, { wall: paper, timber: wood }], { trim: dark, top: tile, floors: 2, fh: .76, w: 2.3, d: 1.9, rise: .78, eave: .4, gable: false, ridge: 1.3, curve: 1.8, lift: .28, rows: 8, lit: .55, doorway: [.13, .06, .03], cap: [.3, .3, .32] });
    for (const [x, z, R, H, seed] of [[-6.4, -53, 9, 9.2, 2.6], [-2.2, -55, 5.5, 7, 8]]) massif(k, x, z, R, H, { rock: [.08, .1, .18], snow: [.56, .62, .8], line: .72, crown: .16, sharp: 1.05, jag: .09, seed, M: 16, N: 40 });
    const brick = [.4, .11, .06], trim = [.82, .76, .62], F = frame(k, .7, -20);
    house(k, { x: .7, z: -20, w: 4.2, d: 2.6, floors: 3, fh: .95, wall: brick, brick: true, trim, top: tile, rise: 1.1, eave: .35, gable: false, ridge: 2.6, curve: 1.6, lift: .3, rows: 9, lit: .6, arch: true });
    for (const s of [-1, 1]) house(k, { x: .7 + s * 3, z: -20.6, w: 1.9, floors: 2, fh: .95, wall: brick, brick: true, trim, top: tile, gable: false, ridge: .9, curve: 1.6, lift: .25, lit: .6 });
    F.box(0, 2.9, 1.25, 1.4, 1.7, .5, trim, -.02); roof(k, F.side(0, 1.25, 0), 1.9, 1.1, 4.6, .75, tile, { ridge: .2, curve: 1.8, lift: .3 });
    const clock = (r, v, color, glow) => face(k, Array.from({ length: 24 }, (_, i) => F.p(Math.cos(i / 24 * TAU) * r, 3.9 + Math.sin(i / 24 * TAU) * r, v)), color, glow);
    clock(.46, 1.52, dark, 0); clock(.38, 1.54, [.95, .85, .6], 1); for (const [a, l] of [[1.6, .3], [.2, .22]]) k.bar(F.p(0, 3.9, 1.57), F.p(Math.cos(a) * l, 3.9 + Math.sin(a) * l, 1.57), .025, .012, dark, 0, 4);
    for (let x = -13; x <= 13; x += .42) { if (Math.abs(x - .7) < 5) continue; const h = span(2.1, 2.45); post(k, x, -21.5, -.2, h, .2, tint(wood, span(.7, 1.1)), -.01); cone(k, x, h, -21.5, .2, .4, wood, 8); }
    for (const s of [-1, 1]) {
      garland(k, V(s * 2.1, 2.5, -5.8), V(s * 2.2, 2.6, -13), 6, .3, p => lantern(k, p.setY(p.y - .18)));
      post(k, s * 1.32, -3.1, 0, 1.25, .045, dark); k.box(s * 1.32 - s * .14, 1.22, -3.1, .36, .05, .05, dark, 0); lantern(k, V(s * 1.04, 1.02, -3.1), .14);
      for (const [x, z] of [[s * 2.1, -8.6], [s * 2.35, -13.8]]) { k.spin(x, 0, z, [[.2, 0], [.25, .25], [.23, .5], [.18, .55], [0, .55]], wood, -.01, 1, 1, 16); for (const y of [.12, .42]) k.spin(x, y, z, [[.245, 0], [.255, .035]], dark, 0, 1, 1, 16); }
    }
    garland(k, V(-2.6, 3.6, -15), V(3, 3.7, -15), 9, .6, p => lantern(k, p.setY(p.y - .2)));
    k.tree(-2.9, -15.5, .95, { leaves: 1600, size: .15 }); k.tree(5.8, -23, 1.9, { leaves: 1200, size: .24, round: 1 }); k.tree(-7, -23, 2, { leaves: 1200, size: .26, round: 1 });
  },
  sinnoh(k) {
    const snow = [.8, .86, .95], white = [.72, .76, .82], steel = [.45, .52, .62];
    const lights = (G, len, y, h, glass) => { const n = Math.round(len / .5); for (let j = 0; j < n; j++) { const on = rnd() < .36; G.box((j + .5) * len / n - len / 2, y, .02, len / n - .07, h, .04, on ? [1, .76, .44] : tint(glass, span(.75, 1.5)), on ? span(.6, 1.2) : .14); } };
    // Bloque moderno: forjados volados, pilastras, portal con marquesina y ático nevado.
    const block = (x, z, w, h, d, ry, color, glass) => {
      const F = frame(k, x, z, ry); F.box(0, -.3, 0, w, h + .3, d, color, -.02);
      for (const [G, len] of [[F.side(0, d / 2, 0), w], [F.side(w / 2, 0, Math.PI / 2), d], [F.side(-w / 2, 0, -Math.PI / 2), d]]) {
        for (let y = 1.05; y < h - .5; y += .62) { G.box(0, y - .1, .05, len + .08, .08, .14, steel, 0); lights(G, len, y, .42, glass); }
        lights(G, len, .08, .7, [.12, .34, .46]); G.box(0, .84, .12, len + .14, .1, .32, steel, 0); G.box(0, .94, .12, len + .1, .05, .3, snow, -.01);
        for (let u = -len / 2; u <= len / 2 + .01; u += len / Math.max(2, Math.round(len / 1))) G.box(u, 0, .08, .1, h, .14, tint(color, 1.15), -.02);
      }
      F.box(0, h - .08, 0, w + .26, .22, d + .26, steel, 0); F.box(0, h + .14, 0, w + .16, .13, d + .16, snow, -.01);
      F.box(w * .16, h + .2, -d * .15, w * .55, .55, d * .55, color, -.02); F.box(w * .16, h + .75, -d * .15, w * .62, .1, d * .62, snow, -.01); post(k, F.p(-w * .3, 0, 0).x, F.p(-w * .3, 0, 0).z, h, h + 1.2, .03, steel);
    };
    const drum = (x, z, r, h, glass) => {
      k.spin(x, -.3, z, [[r, 0], [r, h + .3]], glass, .16);
      for (let y = .7; y < h; y += .55) { k.spin(x, y, z, [[r - .02, 0], [r + .09, .03], [r + .09, .09], [r - .02, .12]], white, -.02); for (let i = 0; i < 20; i++) if (rnd() < .3) { const a = i / 20 * TAU; k.box(x + Math.cos(a) * r, y + .14, z + Math.sin(a) * r, .04, .36, r * .26, [1, .76, .44], 1, -a); } }
      for (let i = 0; i < 16; i++) post(k, x + Math.cos(i / 16 * TAU) * (r + .03), z + Math.sin(i / 16 * TAU) * (r + .03), 0, h, .025, steel);
      k.spin(x, h, z, [[r * 1.2, 0], [r * 1.22, .14], [r * .95, .3], [r * .5, .46], [0, .52]], snow, -.01);
    };
    block(-3.3, -8.2, 2.6, 3.9, 2, .8, white, [.07, .2, .36]); block(3.7, -11.6, 2.4, 4.4, 2.2, -.7, [.55, .42, .36], [.08, .18, .3]); block(-3.9, -13.8, 2.6, 3, 2.2, .5, [.6, .55, .48], [.07, .2, .3]); drum(-3.6, -19.6, 1.5, 6, [.1, .3, .5]); block(5.2, -20, 3, 4.4, 2.4, -.2, white, [.08, .24, .4]);
    const red = [.6, .05, .03], C = house(k, { x: 2.85, z: -6.9, ry: -.75, w: 2.4, d: 1.8, floors: 1, fh: 1.15, wall: [.9, .86, .8], trim: steel, top: red, rise: .9, gable: false, ridge: 1.2, curve: .65, eave: .3, lit: .9, doorway: [.3, .65, .8] });
    C.box(0, 1.14, .95, 1.1, .12, .55, red, .08); C.box(0, 2.1, 0, 1.25, .1, .2, snow, -.01);
    const X = .7, Z = -22, gold = [1, .7, .3];
    block(X, Z, 3.6, 3.3, 2.4, 0, [.6, .66, .76], [.09, .28, .48]);
    for (let i = 0; i < 4; i++) { const at = (y, j) => { const a = i * TAU / 4 + .5 + j, r = mix(.8, .26, (y - 3.8) / 2.3); return V(X + Math.cos(a) * r, y, Z + Math.sin(a) * r); }; k.bar(at(3.8, 0), at(6.1, 0), .09, .07, white, .1, 6); for (let y = 3.9; y < 5.8; y += .45) { k.bar(at(y, 0), at(y + .45, TAU / 4), .03, .03, steel, 0, 4); k.bar(at(y, 0), at(y, TAU / 4), .03, .03, steel, 0, 4); } }
    ball(k, V(X, 6.7, Z), .75, [.45, .66, .95], .55, 1, 32); for (const [y, r] of [[6.68, 1.06], [6.2, .7]]) k.spin(X, y, Z, [[r - .1, 0], [r, .05], [r - .1, .11]], gold, 2.5, 1, 1, 48);
    post(k, X, Z, 7.4, 8.7, .045, steel); ball(k, V(X, 8.7, Z), .09, [1, .2, .1], 8);
    const pine = (x, z, s) => { post(k, x, z, 0, .4 * s, .08 * s, [.1, .06, .04]); for (let i = 0; i < 4; i++) { const r = (.55 - i * .11) * s, y = (.3 + i * .36) * s; cone(k, x, y, z, r, .62 * s, [.025, .09, .08], 14); cone(k, x, y + .24 * s, z, r * .64, .4 * s, snow, 14); } };
    pine(-1.95, -5.6, 1.1); pine(-2.4, -10.4, 1.5); pine(1.95, -9.6, .9); pine(2.4, -15.5, 1.6); pine(-2.2, -16.5, 1.4);
    for (const [x, z] of [[-1.42, -3.1], [1.55, -5], [-1.7, -12.5], [1.9, -14]]) { streetlamp(k, x, z, 1, [.04, .07, .12]); ball(k, V(x, 2.36, z), .09, snow, -.01, .5); }
    for (const [x, z, r] of [[-1.35, -1.7, .24], [-1.6, -2.3, .3], [1.45, -2.2, .2], [2, -7.2, .34], [-2.2, -7, .3]]) ball(k, V(x, 0, z), r, snow, -.01, .55, 20);
  },
  paldea(k) {
    const trim = [.92, .84, .68], tile = [.55, .15, .055], green = [.07, .2, .14], blue = [.06, .17, .36];
    street(k, [{ wall: [.88, .62, .26], shutter: green }, { wall: [.86, .8, .66], shutter: blue }, { wall: [.72, .3, .17], shutter: green }, { wall: [.9, .72, .46], shutter: blue }], { trim, top: tile, floors: 3, fh: .78, w: 2.4, rise: .6, eave: .22, gable: false, ridge: 1.4, lit: .2, arch: true, doorway: [.16, .08, .04] });
    const stone = [.82, .66, .43], Y = 1.6;
    for (let i = 0; i < 10; i++) k.box(.7, -.2, -15.4 - i * .34, 4.4 - i * .12, .36 + i * .155, .4, tint(trim, i % 2 ? .92 : .78), -.01);
    k.box(.7, -.2, -21.4, 12, Y + .2, 5.4, stone, -1); k.box(.7, Y - .1, -18.7, 12.1, .18, .2, trim, 0);
    for (const s of [-1, 1]) { k.bar(V(.7 + s * 2.3, .7, -15.2), V(.7 + s * 1.75, Y + .7, -18.6), .09, .09, trim, 0); for (let i = 0; i <= 8; i++) post(k, .7 + s * mix(2.3, 1.75, i / 8), mix(-15.2, -18.6, i / 8), mix(0, Y, i / 8), mix(.7, Y + .7, i / 8), .055, trim); }
    const A = frame(k, .7, -20.6, 0, Y), G = Object.assign(A.side(0, 1.2, 0), { k });
    A.box(0, 0, 0, 5.4, 2.7, 2.4, stone, -.02); A.box(0, 2.7, 0, 5.6, .18, 2.6, trim, 0);
    for (let u = -2.25; u <= 2.3; u += .75) { if (Math.abs(u) > .5) pane(G, u, .3, .34, .65, { trim, lit: .5, arch: true }); pane(G, u, 1.6, .34, .6, { trim, lit: .5, arch: true }); }
    door(G, 0, .7, .95, [.2, .09, .04], trim, true); roof(k, A, 5.8, 2.8, 2.88, .85, tile, { ridge: 4 });
    A.box(0, 2.85, 1.05, 1.9, 1.5, .5, stone, -.02); roof(k, A.side(0, 1.05, 0), 2.3, .9, 4.35, .75, tile, { gable: stone, inset: .2 });
    const rose = (r, v, color, glow) => face(k, Array.from({ length: 24 }, (_, i) => A.p(Math.cos(i / 24 * TAU) * r, 3.55 + Math.sin(i / 24 * TAU) * r, v)), color, glow);
    rose(.55, 1.31, trim, 0); rose(.44, 1.33, [.95, .45, .12], 1); for (let i = 0; i < 6; i++) { const a = i * TAU / 12; k.bar(A.p(Math.cos(a) * .48, 3.55 + Math.sin(a) * .48, 1.36), A.p(-Math.cos(a) * .48, 3.55 - Math.sin(a) * .48, 1.36), .022, .022, trim, 0, 4); }
    for (const s of [-1, 1]) {
      const T = A.side(s * 3.05, .2, 0); T.box(0, 0, 0, 1.3, 4.3, 1.4, stone, -.02); for (const y of [1.4, 2.9, 4.3]) T.box(0, y, 0, 1.46, .14, 1.56, trim, 0);
      for (const y of [.35, 1.75, 3.25]) pane(Object.assign(T.side(0, .7, 0), { k }), 0, y, .36, .62, { trim, lit: .5, arch: true });
      cone(k, .7 + s * 3.05, Y + 4.42, -20.4, .95, 1.5, tile, 8); flag(k, .7 + s * 3.05, Y + 5.8, -20.4, .9, s < 0 ? [.9, .3, .03] : [.3, .05, .4]);
      flag(k, .7 + s * 1.9 - .25, Y - .1, -18.6, 1.9, s < 0 ? [.9, .3, .03] : [.3, .05, .4]);
    }
    for (const [x, z] of [[-1.95, -6], [2.1, -10], [-2.05, -13.6]]) { k.spin(x, 0, z, [[.18, 0], [.14, .12], [.27, .42], [.3, .5], [0, .5]], [.5, .17, .07], -.01, 1, 1, 18); post(k, x, z, .45, 1, .035, [.2, .12, .07]); k.foliage(V(x, 1.18, z), .32, 320, .08, 1); for (let i = 0; i < 9; i++) ball(k, V(x + span(-.25, .25), 1.18 + span(-.2, .2), z + .24), .045, [.95, .4, .03], .2, 1, 8); }
    streetlamp(k, -1.4, -3.2); streetlamp(k, 1.55, -5);
  },
  noroteo(k) {
    const wood = [.2, .1, .055], dark = [.06, .035, .03], paper = [.62, .5, .35], tile = [.035, .08, .1];
    for (const [x, z, ry] of [[-4.1, -10, .7], [4.3, -11, -.7], [-4.8, -17, .4], [5, -18, -.4]]) house(k, { x, z, ry, w: 2.6, floors: 2, fh: .75, wall: paper, timber: dark, trim: dark, top: tile, rise: .85, eave: .4, gable: false, ridge: 1.5, curve: 1.8, lift: .28, lit: .8 });
    const stall = (x, z, ry, color) => {
      const F = frame(k, x, z, ry); F.box(0, 0, 0, 1.5, .62, .7, wood, -.01); F.box(0, .62, 0, 1.62, .07, .82, [.4, .24, .12], -.01);
      for (let u = -.66; u < .7; u += .165) F.box(u, .04, .36, .13, .54, .02, tint(wood, span(.7, 1.3)), 0);
      for (const u of [-.72, .72]) for (const v of [-.34, .34]) post(k, F.p(u, 0, v).x, F.p(u, 0, v).z, 0, 1.75, .035, dark);
      for (let i = 0; i < 8; i++) { const u0 = -.88 + i * .22, c = i % 2 ? [.85, .8, .7] : color, q = (u, y, v) => F.p(u, y, v); face(k, [q(u0, 1.62, .62), q(u0 + .22, 1.62, .62), q(u0 + .22, 2.02, -.25), q(u0, 2.02, -.25)], c, .06); face(k, [q(u0, 1.48, .62), q(u0 + .11, 1.4, .62), q(u0 + .22, 1.48, .62), q(u0 + .22, 1.62, .62), q(u0, 1.62, .62)], c, .06); }
      F.box(0, .7, -.36, 1.4, .8, .03, [1, .58, .24], .5);
      for (let i = 0; i < 11; i++) ball(k, F.p(span(-.65, .65), .76, span(-.2, .25)), .065, [[.9, .1, .05], [1, .6, .05], [.3, .7, .2], [.95, .4, .5]][i % 4], .25, 1, 10);
      lantern(k, F.p(-.66, 1.28, .52), .12); lantern(k, F.p(.66, 1.28, .52), .12);
    };
    stall(-2.3, -6, .75, [.65, .06, .03]); stall(2.45, -7.2, -.75, [.05, .15, .4]); stall(-2.7, -10.6, .6, [.08, .3, .2]); stall(2.8, -12, -.6, [.65, .06, .03]);
    const Y = frame(k, .7, -18), red = [.55, .07, .03];
    for (const u of [-1.25, 1.25]) for (const v of [-1, 1]) k.bar(Y.p(u, 0, v), Y.p(u * .72, 3.1, v * .72), .12, .09, wood, -.01);
    for (const v of [-1, 1]) for (const [a, b] of [[-1, 1], [1, -1]]) k.bar(Y.p(a * 1.2, .2, v * .98), Y.p(b * .95, 2.2, v * .8), .05, .05, wood, -.01, 6);
    Y.box(0, 1.15, 0, 2.6, 1, 2.1, [.78, .08, .04], .05); for (let u = -1.1; u < 1.2; u += .44) Y.box(u, 1.15, 1.07, .22, 1, .03, [.85, .8, .7], .05);
    Y.box(0, 3.05, 0, 2.3, .16, 2, red, .05); for (let u = -1.1; u < 1.15; u += .275) post(k, Y.p(u, 0, .98).x, Y.p(u, 0, .98).z, 3.2, 3.62, .03, red, .05); Y.box(0, 3.6, .98, 2.3, .07, .07, red, .05);
    k.put(new SphereGeometry(.5, 24, 16).scale(1, 1, .75).translate(.7, 3.8, -18), [.45, .1, .05], .1); for (const v of [.39, -.39]) face(k, Array.from({ length: 24 }, (_, i) => Y.p(Math.cos(i / 24 * TAU) * .36, 3.8 + Math.sin(i / 24 * TAU) * .36, v + .01)), [.95, .82, .55], .6);
    for (const u of [-.95, .95]) for (const v of [-.75, .75]) post(k, Y.p(u, 0, v).x, Y.p(u, 0, v).z, 3.2, 4.8, .06, red, .05);
    roof(k, Y, 2.9, 2.5, 4.75, .95, tile, { ridge: .9, curve: 1.9, lift: .35, cap: [.6, .4, .1] });
    for (const u of [-1.3, -.65, 0, .65, 1.3]) lantern(k, Y.p(u, 2.78, 1.12), .17);
    for (const s of [-1, 1]) {
      garland(k, Y.p(s * .3, 4.55, 1.1), V(s * 4.4, 3.3, -9), 9, .45, p => lantern(k, p.setY(p.y - .17), .12, s < 0 ? [1, .2, .07] : [1, .45, .08]));
      garland(k, V(s * 2.6, 2.7, -7), V(s * 1.9, 3.1, -13.5), 6, .35, p => lantern(k, p.setY(p.y - .16), .11));
      post(k, s * 1.33, -3.2, 0, 1.05, .04, dark); k.box(s * 1.33, 1.05, -3.2, .26, .34, .26, [1, .66, .3], 1.6); for (const y of [1.02, 1.39]) k.box(s * 1.33, y, -3.2, .34, .05, .34, dark, 0);
    }
    for (let i = 0; i < 16; i++) { const x = -14 + i * 1.9 + span(-.5, .5), z = span(-27, -23); post(k, x, z, 0, 2, .14, dark); k.foliage(V(x, 2.6, z), 1.3, 90, .34, 1.1); }
  },
  arandano(k) {
    const white = [.72, .78, .86], steel = [.2, .27, .38], cyan = [.2, .85, 1], orange = [.9, .3, .05];
    const pod = (x, z, r, h) => {
      k.spin(x, 0, z, [[r * 1.14, 0], [r * 1.1, .22], [r, .3], [r, h]], white, -.02);
      for (let y = .5; y < h - .3; y += .7) { k.spin(x, y, z, [[r + .012, 0], [r + .012, .3]], [.07, .3, .46], .5); k.spin(x, y - .09, z, [[r + .05, 0], [r + .05, .07]], steel, 0); for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; post(k, x + Math.cos(a) * (r + .02), z + Math.sin(a) * (r + .02), y, y + .3, .016, white); } }
      k.spin(x, h, z, [[r * 1.16, 0], [r * 1.2, .12], [r * 1.05, .2], [r * .92, .42], [r * .62, .66], [r * .25, .8], [0, .83]], white, -.02); k.spin(x, h + .03, z, [[r * 1.205, 0], [r * 1.205, .07]], cyan, 2.6);
      post(k, x, z, h + .8, h + 1.5, .025, steel); ball(k, V(x, h + 1.5, z), .055, orange, 4);
      const F = frame(k, x, z, Math.atan2(-x, 6 - z)); F.box(0, 0, r * .98, .72, 1.02, .22, steel, 0); F.box(0, 0, r + .12, .5, .86, .05, [.5, .92, 1], 1.1); F.box(0, 0, r + .14, .025, .86, .03, steel, 0); F.box(0, 1.02, r + .1, .86, .09, .42, orange, .25);
    };
    pod(-3.1, -7.4, 1.25, 2.3); pod(3.35, -9.4, 1.35, 2.9); pod(-3.9, -13.4, 1.5, 3.4); pod(4.6, -15, 1.1, 1.8);
    const X = .8, Z = -15.6;
    for (let i = 0; i < 24; i++) { const at = (j, r) => V(X + Math.cos(j / 24 * Math.PI) * r, Math.sin(j / 24 * Math.PI) * r, Z); for (const r of [3, 3.45]) k.bar(at(i, r), at(i + 1, r), .1, .1, white, .05); k.bar(at(i, 3), at(i + 1, 3.45), .035, .035, white, .05, 5); k.bar(at(i, 3.22), at(i + 1, 3.22), .03, .03, cyan, 3, 5); }
    const rail = (x0, z0, x1, z1) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / .8), at = (i, y) => V(mix(x0, x1, i / n), y, mix(z0, z1, i / n)); for (let i = 0; i <= n; i++) post(k, at(i, 0).x, at(i, 0).z, 0, .62, .03, white); k.bar(at(0, .62), at(n, .62), .045, .045, white, .05); k.bar(at(0, .34), at(n, .34), .018, .018, cyan, 2, 5); };
    rail(-9, -16.6, 9, -16.6); rail(-1.6, -2.4, -2.1, -5.4); rail(1.6, -2.4, 2.1, -6.4);
    for (const s of [-1, 1]) for (let z = -3; z > -15; z -= 1.3) k.box(s * 1.42, -.02, z, .07, .035, .7, cyan, 2.5);
    for (const [x, z] of [[-1.42, -3.3], [1.7, -5.6], [-2, -11], [2.2, -13]]) { post(k, x, z, 0, 1.5, .035, white); k.spin(x, 1.5, z, [[0, 0], [.16, .03], [.13, .1], [0, .12]], white, 0, 1, 1, 20); k.spin(x, 1.49, z, [[.02, 0], [.13, .015]], cyan, 4, 1, 1, 20); }
    for (const [x, z] of [[-1.95, -8.8], [2.1, -12]]) { k.spin(x, 0, z, [[.34, 0], [.42, .34], [0, .34]], steel, 0, 1, 1, 20); post(k, x, z, .3, 1.1, .05, [.2, .13, .08]); for (let i = 0; i < 7; i++) { const a = i * .9, mid = V(x + Math.cos(a) * .34, 1.36, z + Math.sin(a) * .34); k.bar(V(x, 1.1, z), mid, .028, .018, [.06, .25, .09], 0, 4); k.foliage(mid, .22, 45, .1, .4); } }
    LANDMARKS.arandano(k);
  },
  kalos(k) {
    const trim = [.9, .82, .66], slate = [.08, .12, .2], stone = [.76, .63, .47];
    street(k, [{ wall: stone, shutter: [.07, .2, .42] }, { wall: [.86, .76, .6], shutter: [.18, .32, .3] }, { wall: [.72, .5, .4], shutter: [.12, .24, .44] }, { wall: [.82, .7, .5], shutter: [.3, .09, .09] }], { trim, top: slate, floors: 2, fh: .88, w: 2.3, rise: 1.1, gable: false, ridge: 1.5, curve: .6, chimney: 1, lit: .5, arch: true });
    const X = 1.7, Z = -9.2, water = [.16, .5, .72];
    const jet = (y, r0, reach, fall, count) => { for (let i = 0; i < count; i++) { const a = i / count * TAU, q = t => V(X + Math.cos(a) * (r0 + t * reach), y - t * t * fall + t * .12, Z + Math.sin(a) * (r0 + t * reach)); for (let j = 0; j < 6; j++) k.bar(q(j / 6), q((j + .8) / 6), .024, .016, [.7, .9, 1], .9, 4); } };
    k.spin(X, 0, Z, [[1.35, 0], [1.35, .12], [1.22, .18], [1.22, .46], [1.4, .54], [1.4, .66], [1.14, .66], [1.14, .42], [0, .42]], stone, -.01);
    k.spin(X, .52, Z, [[1.13, 0], [0, .01]], water, .4); k.spin(X, .4, Z, [[.3, 0], [.15, .3], [.12, 1], [.66, 1.28], [.7, 1.38], [.1, 1.38], [.08, 1.9], [.34, 2.08], [.36, 2.14], [.06, 2.14], [.05, 2.4], [0, 2.45]], stone, -.01, 1, 1, 32);
    jet(1.74, .66, .42, 1.2, 12); jet(2.52, .34, .26, .7, 8); jet(2.86, .02, .3, .4, 6);
    const C = -.3, D = -21;
    house(k, { x: C, z: D - 1.5, w: 3.6, d: 3, floors: 3, fh: .95, wall: stone, trim, top: slate, rise: 1.5, lit: .6, arch: true });
    k.box(C, -.2, D + .4, 1.5, 4.9, 1.5, stone, -.02); for (const y of [2.2, 4.6]) k.box(C, y, D + .4, 1.66, .15, 1.66, trim, 0);
    const T = Object.assign(frame(k, C, D + 1.15), { k }); door(T, 0, .7, 1.15, [.14, .07, .04], trim, true); pane(T, 0, 2.7, .5, 1, { trim, lit: 1, arch: true });
    cone(k, C, 4.75, D + .4, 1.05, 3.1, slate, 8); post(k, C, D + .4, 7.7, 8.3, .025, [.9, .65, .2], .3); ball(k, V(C, 7.95, D + .4), .09, [.9, .65, .2], .4);
    for (const [x, z] of [[-1.42, -3.1], [-2, -9.4], [2.15, -12], [-1.9, -15]]) streetlamp(k, x, z);
    planter(k, -1.95, -5.4, 1, [[.9, .15, .2], [.95, .6, .7]]); planter(k, 2.2, -5.3, .9, [[.55, .35, .9], [.95, .95, .9]]);
    k.tree(-2.3, -13.2, .85, { trunk: 1.3, reach: .55, rise: 1, leaves: 1500, size: .13, round: 1 }); k.tree(2.7, -15.4, .9, { trunk: 1.3, reach: .55, rise: 1, leaves: 1500, size: .14, round: 1 });
    prismTower(k, 5, -47, .6);
  },
};

const SKY = { sun: [-.16, .2, -1], light: 'ffd9a8', power: 1.8, zenith: '1d62b4', horizon: '9fc0df', fog: '93acc2', ambient: 'b4c8e8' };
const PLANTS = { grass: '3c7424', tip: 'a3b646', ground: '4c5a28', leaf: '2f6228', leafTip: '8ab044' };
const PAVED = { turf: [0, 1, 0], pave: 20 };
export const ciudad = {
  ...SKY, ...PLANTS, relief: [0, 0], far: 'hills', rocks: [[.05, .13, .09], [.1, .2, .1]],
  regions: {
    kanto: { path: [.25, .2], bare: [.55, .4, .22], turf: [.55, 1, 0], bloom: .5 },
    galar: { ...PAVED, sun: [-.14, .17, -1], light: 'ffbe80', power: 1.7, zenith: '27497e', horizon: 'd3a98a', fog: '9b8a90', ambient: 'a8aed0', floor: [.14, .12, .12], rough: 1, far: 'none', lampPower: .2, lamps: [[-1.45, 2, -3], [-1.95, 2, -10], [2, 2, -11.5]], haze: 1.5 },
    hisui: { turf: [0, 1, 0], path: [.3, .2], bare: [.42, .27, .15], ground: '6b5234', light: 'ffc184', zenith: '2a5590', horizon: 'e0b890', fog: 'a7988e', rocks: [[.05, .09, .08], [.1, .13, .12]], lampPower: .22, lamps: [[-1.04, 1, -3.1], [1.04, 1, -3.1]] },
    sinnoh: { ...PAVED, light: 'ffe4c8', power: 1.5, zenith: '2b5590', horizon: 'bcd0e6', fog: 'a9bcd4', ambient: 'c0d2f0', floor: [.56, .63, .74], rocks: [[.34, .42, .58], [.66, .73, .86]], drift: [.55, .25, 1.3], mote: [.9, .95, 1], crowd: 600, lampPower: .15, lamps: [[-1.42, 2, -3.1], [1.55, 2, -5]] },
    paldea: { ...PAVED, sun: [-.18, .26, -1], light: 'ffd090', power: 2, zenith: '1f66c0', horizon: 'c4d8e8', ambient: 'c8c4d8', floor: [.55, .4, .24], far: 'none' },
    noroteo: { turf: [0, 1, 0], path: [.2, .2], bare: [.3, .18, .11], ground: '2c2a1c', sun: [-.2, .11, -1], light: 'ff8a5c', power: .85, zenith: '0e1442', horizon: 'b25a62', fog: '4a3454', ambient: '6a6cb0', leaf: '142c22', leafTip: '2f5440', stars: .65, lampPower: .4, lamps: [[-1.33, 1.3, -3.2], [1.33, 1.3, -3.2], [.7, 2.4, -16]], rocks: [[.03, .05, .09], [.06, .08, .12]] },
    arandano: { ...PAVED, floor: [.3, .38, .5], light: 'fff0d8', zenith: '0f57b8', horizon: 'a8dcf4', fog: '8cc0dc', ambient: 'b0d4f4', far: 'none', basin: [17.2, 17.6, 3.5, 0], water: { level: -.7, color: [.01, .17, .27] } },
    kalos: { ...PAVED, sun: [-.14, .18, -1], light: 'ffbc8c', power: 1.4, zenith: '1b2f6a', horizon: 'd49aa0', fog: '7c6c90', ambient: '98a0d4', floor: [.34, .27, .22], far: 'none', stars: .25, lampPower: .25, lamps: [[-1.42, 2, -3.1], [-2, 2, -9.4], [2.15, 2, -12]] },
  },
  build(k, region) { (TOWNS[region] ?? TOWNS.kanto)(k); },
};
