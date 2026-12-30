// Escenarios: cada uno es una luz, un relieve y lo que hay en él, copiado de cómo es en el juego.
import { ConeGeometry, CylinderGeometry } from './vendor/three.js';
import { V, mix, noise, rnd, span, ss } from './kit.js';
import * as wild from './places-wild.js';
import * as water from './places-water.js';
import * as built from './places-built.js';
import * as land from './places-land.js';

/* ---------- Ruta 4, Galar: camino entre trigales, muros, valla y el estadio de Pueblo Hoyuelo ---------- */
function ruta4(k) {
  const wood = [.3, .19, .11], grey = [.4, .39, .36];
  const rail = z => k.bend(z) + mix(1.02, 1.75, ss(1.5, -5, z)), post = z => V(rail(z), k.at(rail(z), z), z);
  for (let z = 1.7; z > -13; z -= 1.25) { const a = post(z), b = post(z - 1.25); k.bar(a.clone().add(V(0, -.2, 0)), a.clone().add(V(span(-.04, .04), .82, span(-.04, .04))), .055, .045, wood, -.01, 7); for (const h of [.24, .48, .7]) k.bar(a.clone().add(V(-.03, h + span(-.03, .03), .08)), b.clone().add(V(-.03, h + span(-.04, .04), -.08)), .03, .024, wood, -.01, 6); }
  for (let z = -2.2; z > -30; z -= .2) for (let row = 0; row < 3; row++) { const x = k.bend(z) - 1.75 + span(-.06, .06); k.stone(x, k.at(x, z) + .05 + row * .15, z + row * .1, span(.12, .17), grey.map(c => c * span(.75, 1.15))); }
  for (const z of [-12.5, -22]) for (let x = 1.9; x < 9; x += .22) k.stone(k.bend(z) + x, k.at(k.bend(z) + x, z) + span(.05, .3), z, span(.13, .19), grey.map(c => c * span(.75, 1.15)));
  for (const [x, z, r] of [[-1.25, -.9, .34], [-1.62, -.4, .22], [-.98, -1.5, .16], [1.35, -1.9, .2]]) k.stone(x, k.at(x, z) + r * .3, z, r, [.36, .35, .33]);
  for (const [x, z] of [[2.9, -9.5], [3.9, -10.4], [-3.6, -15]]) k.put(new CylinderGeometry(.48, .48, .75, 22).rotateZ(Math.PI / 2).rotateY(.5).translate(x, k.at(x, z) + .42, z), [.62, .43, .16], -.01);
  k.tree(-3.5, -7.6, 1.1); k.tree(-6.6, -17, 1.6, { leaves: 1400, size: .17 }); k.tree(8.4, -25, 1.8, { leaves: 1100, size: .2 });
  for (const [x, z, h] of [[-4.6, -30, 3.4], [-5.5, -31, 2.8], [-1.6, -38, 3.6], [8.3, -37, 3.8], [9.2, -38, 3], [-8, -39, 4]]) for (let i = 0; i < 22; i++) { const t = i / 22; k.foliage(V(x, k.at(x, z) + .2 + t * h, z), .5 * Math.min(1, t * 3 + .55) * (1.08 - t) ** .7, 60, .17, 1.2); }
  for (const [x, z, s] of [[-3.6, -41, 1.2], [-6.4, -44, 1.4], [-1.4, -45, 1.1]]) { const y = k.at(x, z) - .2; k.box(x, y, z, 1.9 * s, 1.1 * s, 1.4 * s, [.78, .68, .54], 0, .3); k.put(new ConeGeometry(1.5 * s, .95 * s, 4).rotateY(Math.PI / 4 + .3).translate(x, y + 1.56 * s, z), [.45, .2, .14]); k.box(x + .5 * s, y + 1.4 * s, z, .22 * s, .8 * s, .22 * s, [.4, .3, .25], 0, .3); }
  const X = 3.6, Z = -45, Y = 2, blue = [.2, .24, .52];
  k.spin(X, Y, Z, [[4.1, 0], [4.35, 1.2], [4.75, 2.5], [4.8, 2.75]], blue, 0, 1.12); k.spin(X, Y, Z, [[4.8, 2.75], [4.95, 2.95], [4.7, 3.2], [3.4, 3.75], [2.5, 3.85], [2.5, 3.5]], [.72, .75, .86], 0, 1.12);
  for (let i = 0; i < 34; i++) { const a = i / 34 * 6.283; k.bar(V(X + Math.cos(a) * 4.62, Y, Z + Math.sin(a) * 4.15), V(X + Math.cos(a) * 5.36, Y + 2.8, Z + Math.sin(a) * 4.8), .09, .07, [.66, .68, .8], 0, 5); }
  k.put(new CylinderGeometry(.85, .85, .2, 6).rotateX(Math.PI / 2).translate(X, Y + 2.55, Z + 5), [.9, .92, .9]); k.put(new CylinderGeometry(.66, .66, .2, 6).rotateX(Math.PI / 2).translate(X, Y + 2.55, Z + 5.08), [.12, .55, .22], .25);
  for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + .32, h = span(4.3, 5.4); k.bar(V(X + Math.cos(a) * 6.7, Y - .3, Z + Math.sin(a) * 6), V(X + Math.cos(a) * 5.7, Y + h, Z + Math.sin(a) * 5.1), .42, .27, [.5, .48, .46], -.01, 6); }
}

/* ---------- Área 2 (Sur), Paldea: olivares en hileras, tierra seca y torres vigía ---------- */
function area2(k) {
  const dark = [.2, .17, .16];
  for (const [x, first] of [[-1.95, -5], [-4.3, -8], [-6.8, -14], [2.35, -6.4], [4.8, -10], [7.3, -16]]) for (let z = first; z > -42; z -= 3.1) k.tree(x + k.bend(z) * .5, z, span(.72, .84), { trunk: .72, reach: .5, rise: .95, leaves: z < -20 ? 450 : 1500, size: z < -20 ? .2 : .11, wood: [.26, .21, .17], round: 1 });
  for (let z = 1.2; z > -24; z -= 1.15) { const x = q => k.bend(q) - mix(1.05, 1.3, ss(1, -5, q)), a = V(x(z), k.at(x(z), z), z), b = V(x(z - 1.15), k.at(x(z - 1.15), z - 1.15), z - 1.15); k.bar(a, a.clone().add(V(span(-.03, .03), .62, 0)), .026, .022, dark, -.01, 6); k.bar(a.clone().add(V(0, .5, 0)), b.clone().add(V(0, .5, 0)), .008, .008, dark, 0, 4); k.bar(a.clone().add(V(0, .3, 0)), b.clone().add(V(0, .3, 0)), .008, .008, dark, 0, 4); }
  const tower = (x, z, s) => { const y = k.at(x, z) - .4, st = [.3, .24, .22]; k.spin(x, y, z, [[1.25 * s, 0], [1.02 * s, 1.2 * s], [.92 * s, 4.1 * s], [1.3 * s, 4.45 * s], [1.3 * s, 4.75 * s], [0, 4.75 * s]], st, -1, 1, 1, 24); k.spin(x, y, z, [[.72 * s, 4.7 * s], [.68 * s, 6 * s], [.95 * s, 6.25 * s], [.95 * s, 6.5 * s], [0, 6.5 * s]], st, -1, 1, 1, 24);
    for (const [r, h, n, w] of [[1.2, 4.7, 11, .38], [.86, 6.45, 8, .32]]) for (let i = 0; i < n; i++) { const a = i / n * 6.283; k.box(x + Math.cos(a) * r * s, y + h * s, z + Math.sin(a) * r * s, .2 * s, .36 * s, w * s, st, -1, -a); }
    for (const h of [1.9, 3.2, 5.2]) k.box(x - .1 * s, y + h * s, z + (h > 5 ? .66 : .9) * s, .2 * s, .5 * s, .14 * s, [.02, .015, .015], 0); k.bar(V(x, y + 6.4 * s, z), V(x, y + 8 * s, z), .04 * s, .03 * s, dark, 0, 5); k.box(x + .42 * s, y + 7.35 * s, z, .8 * s, .5 * s, .03 * s, [.55, .1, .08], 0); };
  tower(3.1, -27, 1); tower(-8.4, -53, 1.15);
  for (const [x, z, r] of [[1.2, -1.1, .3], [1.55, -.6, .18], [-.95, -1.9, .17], [.95, -2.4, .13], [2.6, -4.4, .4]]) k.stone(x, k.at(x, z) + r * .25, z, r, [.5, .33, .22]);
  for (const [x, z] of [[1.12, -1.75], [-1.5, -3.2]]) for (let i = 0; i < 13; i++) { const y = k.at(x, z), a = rnd() * 6.283, m = V(x + Math.cos(a) * .16, y + span(.2, .34), z + Math.sin(a) * .16); k.bar(V(x, y, z), m, .012, .008, [.32, .22, .15], 0, 5); for (let j = 0; j < 3; j++) k.bar(m, m.clone().add(V(span(-.16, .16), span(.1, .24), span(-.16, .16))), .007, .003, [.32, .22, .15], 0, 4); }
}

/* ---------- Distrito Verde, Luminalia: el patio de césped entre edificios y la Torre Prisma ---------- */
function luminalia(k) {
  const wall = [.74, .58, .42], trim = [.9, .76, .58], roof = [.13, .19, .2], iron = [.03, .035, .045];
  const block = (x, z, w, h, d, ry, floors, bays) => {
    const c = Math.cos(ry), s = Math.sin(ry), on = (u, y, v, ...rest) => k.box(x + u * c + v * s, y, z - u * s + v * c, ...rest, ry), f = h / floors, b = w / bays;
    on(0, -.2, -d / 2, w, h + .2, d, wall, -.02); on(0, 0, -d / 2 + .06, w + .1, f * .16, d, trim, 0);
    for (let i = 1; i <= floors; i++) on(0, i * f - .07, -d / 2 + .06, w + .12, i === floors ? .2 : .09, d + .06, trim, 0);
    on(0, h + .1, -d / 2 - .1, w - .1, f * .5, d - .3, roof, 0); on(0, h + .1 + f * .5, -d / 2 - .3, w - .5, f * .35, d - .8, roof, 0);
    for (let j = 0; j < bays; j++) { const u = (j + .5) * b - w / 2; on(u - b / 2, 0, .02, b * .1, h, .08, trim, 0);
      for (let i = 0; i <= floors; i++) { const attic = i === floors, lit = rnd() < .46, hh = attic ? f * .4 : f * .62, y = attic ? h + .14 : i * f + f * .2, ww = b * (attic ? .32 : .42), v = attic ? -.02 : .03, glass = lit ? [1, span(.55, .72), span(.2, .34)] : [.05, .11, .24];
        on(u, y - .03, v, ww + .1, hh + .08, .08, attic ? roof : trim, 0); on(u, y, v + .04, ww, hh, .04, glass, lit ? span(.6, 1.5) : .04); on(u, y, v + .07, .025, hh, .03, trim, 0); on(u, y + hh * .62, v + .07, ww, .022, .03, trim, 0);
        if (i && !attic) { on(u, y + .02, v + .17, ww + .16, .02, .02, iron, 0); on(u, y + hh * .34, v + .17, ww + .16, .025, .02, iron, 0); for (let q = -3; q < 4; q++) on(u + q * (ww + .12) / 6.4, y, v + .17, .014, hh * .34, .014, iron, 0); } } }
  };
  block(-1.2, -14.5, 8.6, 3.3, 3, 0, 3, 9); block(-3.05, -8.6, 11, 4.6, 3, Math.PI / 2, 4, 11); block(3.35, -9.4, 9, 3.9, 3, -Math.PI / 2, 3, 9); block(6, -24, 9, 4, 4, -.2, 3, 9);
  k.hedge(-1.2, -13.6, 3.4, .62, .5, 5200); k.hedge(1.95, -13.4, 1.9, .62, .5, 3000); k.hedge(2.75, -8.6, .55, .6, 8, 5200); k.hedge(-2.4, -8, .55, .6, 8, 5200);
  k.tree(-1.95, -6.4, .78, { trunk: 1.35, reach: .5, rise: 1, leaves: 2600, size: .13, round: 1 }); k.tree(2.05, -8.4, .72, { trunk: 1.3, reach: .5, rise: 1, leaves: 2400, size: .13, round: 1 });
  const lamp = (x, z, s = 1) => { k.spin(x, 0, z, [[.12 * s, 0], [.1 * s, .12], [.045 * s, .3], [.032 * s, 1.75 * s], [.06 * s, 1.8 * s], [.03 * s, 1.88 * s]], iron, 0, 1, 1, 12); k.spin(x, 1.9 * s, z, [[.055 * s, 0], [.1 * s, .24 * s], [.1 * s, .25 * s]], [1, .74, .4], 4.5, 1, 1, 6); k.spin(x, 1.9 * s, z, [[.13 * s, .25 * s], [.05 * s, .36 * s], [0, .44 * s]], iron, 0, 1, 1, 6); };
  lamp(1.18, -2.6); lamp(-1.62, -10.4); lamp(1.7, -11.6);
  const X = 4.9, Z = -72, white = [.75, .86, 1], r = y => 1.15 + 2.7 * Math.exp(-y * .33) + .75 * ss(11, 16, y), corner = (i, y) => V(X + r(y) * Math.cos(i * Math.PI / 2 + .55), y + 2, Z + r(y) * Math.sin(i * Math.PI / 2 + .55));
  for (let i = 0; i < 4; i++) for (let y = 0; y < 15; y += 1) { k.bar(corner(i, y), corner(i, y + 1), .3, .3, white, .75, 6); k.bar(corner(i, y), corner(i + 1, y + 1), .07, .07, white, .9, 4); k.bar(corner(i + 1, y), corner(i, y + 1), .07, .07, white, .9, 4); if (y % 3 === 0) k.bar(corner(i, y), corner(i + 1, y), .12, .12, white, .9, 4); }
  k.spin(X, 2, Z, Array.from({ length: 16 }, (_, y) => [r(y) * .66, y]), [.12, .42, .85], .5, 1, 1, 4);
  for (let i = 0; i < 4; i++) { const a = corner(i, 14.8), o = V(X, a.y, Z), tip = a.clone().add(a.clone().sub(o).multiplyScalar(.5)).setY(a.y + 2.3); k.bar(a, tip, .42, .16, white, .8, 6); }
  k.spin(X, 16.5, Z, [[1.1, 0], [1, .8], [.42, 1.1], [.36, 2.4], [.1, 2.7], [.05, 5]], white, 1.1, 1, 1, 8); k.spin(X, 0, Z, [[6.2, 0], [5.4, 1], [5.4, 1.1], [4.4, 2.1], [4.3, 2.4]], [.3, .55, .85], .4, 1, 1, 4);
  for (let x = -26; x < 32; x += span(2.6, 4)) { const z = span(-52, -34), h = span(2.4, 3.9); k.box(x, 0, z, span(2.6, 4), h, 3, wall, -.02, span(-.2, .2)); k.box(x, h, z, 2.5, .7, 2.4, roof, 0); for (let i = 0; i < 9; i++) k.box(x + span(-1.2, 1.2), span(.5, h - .5), z + 1.75, .2, .32, .05, [1, .66, .3], span(.4, 1.3)); }
}

const OWN = {
  ruta4: { sun: [-.13, .165, -1], light: 'ffd39a', power: 2, zenith: '1a5cb0', horizon: '86aed2', fog: '8fa9bd', ambient: '93b0d8', grass: '3c7424', tip: 'a3b646', ground: '33401a', leaf: '2f5e24', leafTip: '86a640',
    relief: [1, 1.4], path: [1.1, .2], bare: [.36, .2, .11], turf: [.8, 1, 0], crops: 1, bloom: 1, far: 'fields', build: ruta4 },
  area2: { sun: [.1, .16, -1], light: 'ffc48e', power: 2, zenith: '2a62a8', horizon: 'c9ab98', fog: 'b39a8c', ambient: '8d96b4', grass: '86804e', tip: 'd8cb98', ground: '7c5533', leaf: '46603a', leafTip: '93a86e',
    relief: [1, -.6], path: [-1.2, .17], bare: [.62, .43, .27], moss: [.27, .27, .11], turf: [1.25, 0, .5], far: 'mesas', build: area2 },
  luminalia: { sun: [-.12, .175, -1], light: 'a9c8ff', power: .95, zenith: '050b20', horizon: '223f66', fog: '142a44', ambient: '3a659f', grass: '1f5c38', tip: '58a070', ground: '0c2418', leaf: '17462c', leafTip: '42855a', stars: 1, mist: .35, lampPower: .32,
    lamps: [[1.18, 2, -2.6], [-1.62, 2, -10.4], [1.7, 2, -11.6]], relief: [.06, 0], bare: [.02, .05, .02], turf: [1.35, .31, .6], pave: -11.6, bloom: .55, petals: [[.95, .55, .62], [.95, .55, .62]], build: luminalia },
};
const SCENES = { ...OWN, ...wild, ...water, ...built, ciudad: land.ciudad };

export function placeOf(scene, region) {
  const { regions, build, ...look } = SCENES[scene] ?? SCENES.campo;
  return { ...look, ...regions?.[region], build(k) { build(k, region); if (look.landmark) land.LANDMARKS[region]?.(k); } };
}
