/** The six hawker centres of Toa Payoh. Outlines come from HDB, the look from photos, and the rest is a fair guess. */
import { Place } from '../buildings/chinese.ts';
import type { Site } from '../buildings/generic.ts';
import type { Paint } from '../buildings/mesh.ts';
import type { P, Ring } from '../buildings/shape.ts';
import { bench, bicycles, pot } from '../hdb/deck.ts';
import { lettering } from '../hdb/kit.ts';
import { bulbs, corner, evenly, fans, posts, railing, tables, tubes, wash, outside } from './fittings.ts';
import { CREAM, LAMP, WHITE, fixture, plain, take, type Hall } from './hall.ts';
import type { Pair } from '../../src/modules/hawker/kinds.ts';
import { cover, gable, heightAt, truss, type Cover } from './roof.ts';
import { marketRow } from './market.ts';
import { spine } from './stall.ts';

/** A hall whose front, v, looks along (nx, nz). The floor lies on the highest paving under it. */
export function hallAt(site: Site, key: string, middle: P, front: P, long: number, deep: number, pair: Pair, outline?: Ring, busy = 1): Hall {
  const flat = new Place(...middle, 0, front[1], -front[0]);
  let y = -Infinity;
  for (const u of [-1, -0.5, 0, 0.5, 1]) for (const v of [-1, 0, 1]) {
    const [x, z] = flat.p((u * long) / 2, (v * deep) / 2);
    y = Math.max(y, site.city.pavingAt(x - site.dx, z - site.dz));
  }
  const at = new Place(...middle, y + 0.015, flat.ux, flat.uz);
  return { site, key, at, long, deep, ring: outline ?? at.ring(long, deep), pair, busy, taken: [] };
}

export const floor = ({ site: { mesh }, at, ring }: Hall, paint: Paint, holes: Ring[] = []): void =>
  mesh.floor(ring, at.y, { ...paint, facade: 'void-floor' }, holes, false, [at.ux, at.uz]);

/** A strip of other tiles along the hall. */
const strip = ({ site: { details }, at }: Hall, u: number, v: number, long: number, wide: number, paint: Paint): void =>
  details.floor(at.moved(u, v).ring(long, wide), at.y + 0.012, paint);

/** Letters on a face that looks along v. */
export function words(hall: Hall, at: Place, text: string, u: number, v: number, low: number, tall: number, paint: Paint, longest?: number): void {
  lettering(hall.site.details, text, ...at.p(u, v), { nx: -at.uz, nz: at.ux }, at.y + low, tall, paint, longest);
}

/** Ceilings get their light from the floor, which warms them, so the paint is a little blue. */
export const UNDER = plain('#ced5dc');

/** Block 75: brown arches from side to side, one row of stalls down the middle, and the road alongside. */
export function block75(site: Site): void {
  const hall = hallAt(site, 'tph75', [233.45, 227.8], [0.7441, -0.6681], 63.7, 18.3, 'timber');
  const { at, long, deep } = hall;
  const { mesh, details } = site;
  const BROWN = plain('#6b3a2b');
  const POST = plain('#8f4a33');
  const c: Cover = {
    long, deep, eaves: 3.75, rise: 2.35, out: 1.5, over: 1.9, mid: 3.3, lift: 0.95, round: true,
    roof: { ...plain('#6f4034'), facade: 'metal' }, under: UNDER, steel: BROWN, edge: BROWN,
  };
  floor(hall, plain('#b27a5c'));
  cover(site, at, c);

  // Steel arches stand on posts along both sides.
  const [L, D] = [long / 2, deep / 2];
  const us = evenly(-L + 0.4, L - 0.4, 6.3);
  for (const u of us) truss(details, at, c, u, 10, 0.06, 3);
  for (const s of [-1, 1]) {
    truss(mesh, at, c, s * (L + 1.6), 16, 0.13, 5, 0.85);
    posts(hall, us, s * (D - 0.2), (v) => heightAt(c, v) - 0.3, POST, plain('#5b4038'), -s);
    at.box(mesh, 0, s * (D - 0.2), long - 0.6, 0.16, 3.3, 3.52, BROWN, BROWN, true);
    // The low ends: a beam, boards that let the air through, and the block's number.
    const end = s < 0 ? at.moved(-L + 0.1, 0).turned() : at.moved(L - 0.1, 0).turned().turned().turned();
    gable(site, at, c, s * (L - 0.1), 3.3, plain('#cdbf9d'));
    at.box(mesh, s * (L - 0.1), 0, 0.24, deep, 3.02, 3.32, BROWN, BROWN, true);
    for (const v of [-6.1, -2.6, 2.6, 6.1]) at.box(mesh, s * (L - 0.1), v, 0.3, 0.3, 0, 3.05, POST, POST, false);
    end.box(mesh, 0, 1.95, 1.5, 0.12, 5.05, 5.95, plain('#24408c'));
    words(hall, end, '75', 0, 2.02, 5.14, 0.72, { ...plain('#24408c'), accent: 'white' });
    end.box(mesh, 0, 0.18, 6.4, 0.14, 3.5, 4.62, plain('#3f8a68'), plain('#d8d5c4'));
    end.box(details, 0, 0.26, 6.2, 0.02, 3.6, 4.52, plain('#cfe0cf'));
    words(hall, end, 'TOA PAYOH LOR 5', 0, 0.28, 4.05, 0.44, { ...plain('#cfe0cf'), accent: 'green' });
    words(hall, end, 'FOOD CENTRE', 0, 0.28, 3.61, 0.44, { ...plain('#cfe0cf'), accent: 'green' });
    for (const v of [-7.4, -4.35, 4.35, 7.4]) fixture(hall, 'lantern', s * (L + 0.75), v, 1, 3.4);
  }

  spine(hall, 0, -27, 27, 0, { group: 6, gap: 3.2 });
  // The gaps between the rows of stalls stay open from side to side.
  for (const u of [-9.6, 9.6]) take(hall, u, 0, 1.1, D);
  for (const s of [-1, 1]) {
    strip(hall, 0, s * 3.45, long - 0.4, 1.7, { ...plain('#c4baa4'), facade: 'void-floor' });
    for (const u of [-16.4, 0.9, 18.6]) corner(hall, u, s * 8.3, -s);
    wash(hall, -4.6, s * 8.45, -s);
    tables(hall, -L + 0.6, L - 0.6, [s * 5.55, s * 7.65], s > 0 ? 0 : 31);
    fans(hall, evenly(-26.6, 26.6, 6.3), s * 6.5, 4.05);
    tubes(hall, evenly(-28.5, 28.5, 5.2), s * 4.6, 3.55);
    tubes(hall, evenly(-26, 26, 10.4), s * 7.7, 3.5);
    for (const u of [-L + 1.4, L - 1.4]) fixture(hall, 'lantern', u, s * 3.2, 1, 3.9);
  }

  // Along the road: a white awning with coloured bulbs, a railing with ways through, and bicycles.
  const awning = { ...plain('#cfd0c8'), facade: 'metal' as const };
  const [a0, a1] = [D + 0.2, D + 2.1];
  mesh.panel(at.at(-L + 1, a1, 2.75), at.at(L - 1, a1, 2.75), at.at(L - 1, a0, 3.2), at.at(-L + 1, a0, 3.2), awning);
  mesh.panel(at.at(L - 1, a1, 2.68), at.at(-L + 1, a1, 2.68), at.at(-L + 1, a0, 3.13), at.at(L - 1, a0, 3.13), awning);
  at.box(details, 0, a1, long - 2, 0.05, 2.52, 2.78, WHITE, WHITE, true);
  bulbs(hall, -L + 1, L - 1, a1 - 0.12, 2.62);
  const ways = [-L + 0.4, -9.6, 9.6, L - 0.4];
  ways.slice(1).forEach((to, i) => railing(hall, ways[i]! + 1.7, to - 1.7, D - 0.2));
  for (const [u, s] of [[-24, -1], [-19, -1], [14, -1], [19.5, -1]] as const) {
    const [x, z] = at.p(u, s * (D + 1.3));
    if (outside(hall, u, s * (D + 1.3), 0.6)) bicycles(site, x, z, at.ux, at.uz, at.y, 91 + Math.round(u) * 7);
  }
  for (const [i, v] of [-8.6, 8.6].entries()) for (const s of [-1, 1]) pot(site, ...at.p(s * (L + 0.9), v), at.y, 5 + i * 7 + s, plain('#3f6f6a'));
}

/** Shops that a rider meets on the way in: a wide porch with the name of the place over it. `at` is on the floor under its front edge. */
function porch(hall: Hall, at: Place, wide: number, deep: number, high: number, lines: readonly string[], number: string, wall: Paint, board: Paint, ink: Paint['accent']): void {
  const { mesh, details } = hall.site;
  at.box(mesh, 0, -deep / 2, wide, deep, high, high + 0.16, wall, wall, true);
  at.box(mesh, 0, 0, wide, 0.22, high - 0.1, high + 0.42, board);
  for (const s of [-1, 1]) {
    at.box(mesh, s * (wide / 2 - 0.3), -0.25, 0.32, 0.32, 0, high, wall, wall, false);
    at.box(details, s * (wide / 2 - 0.3), -0.25, 0.38, 0.38, 0, 1, board);
    fixture({ site: hall.site, at }, 'lantern', s * (wide / 2 - 1.5), -0.4, 1, high);
  }
  // The board stands on the edge of the porch, with the number of the block beside it.
  const long = wide - 3.4;
  const tall = 0.72 * lines.length + 0.3;
  at.box(mesh, 0.95, 0, long, 0.16, high + 0.5, high + 0.5 + tall, board, board, true);
  at.box(mesh, -(long / 2) - 0.3, 0, 2.1, 0.2, high + 0.5, high + 0.5 + tall, plain('#24408c'), plain('#24408c'), true);
  words(hall, at, number, -(long / 2) - 0.3, 0.07, high + 0.5 + (tall - 0.95) / 2, 0.95, { ...plain('#24408c'), accent: 'white' });
  lines.forEach((line, i) => words(hall, at, line, 0.95, 0.05, high + 0.64 + (lines.length - 1 - i) * 0.72, 0.6, { ...board, accent: ink }, long - 0.5));
  // A row of tubes along the foot of the board lights it after dark.
  at.box(mesh, 0, 0.16, wide - 1.2, 0.06, high + 0.43, high + 0.49, LAMP);
  for (const u of [-wide / 2 + 0.5, 0, wide / 2 - 0.5]) at.box(mesh, u, -0.2, 0.08, 0.08, high + 0.4, high + 0.5 + tall * 0.8, plain('#5b5f62'));
  tubes({ ...hall, at }, [-wide / 4, wide / 4], -deep / 2, high - 0.02);
}

/** An upper floor on posts: a ceiling, walls all round and a flat roof with a low wall. */
function upper(hall: Hall, ring: Ring, ceiling: number, top: number, wall: Paint, band: Paint, roof: Paint): void {
  const { site: { mesh }, at } = hall;
  mesh.floor(ring, at.y + ceiling, UNDER, [], true);
  mesh.walls(ring, at.y + ceiling, at.y + ceiling + 0.55, band);
  mesh.walls(ring, at.y + ceiling + 0.55, at.y + top, wall);
  mesh.walls(ring, at.y + top, at.y + top + 0.5, band);
  mesh.floor(ring, at.y + top + 0.35, { ...roof, facade: 'roof' });
}

/** Rows of round vents along a ridge, turned by the wind. */
function vents({ site: { mesh }, at }: Hall, us: readonly number[], v: number, h: number, paint: Paint): void {
  for (const u of us) {
    const [x, y, z] = at.at(u, v, h);
    mesh.turned(x, z, [[0.3, y - 0.3], [0.3, y + 0.25], [0.52, y + 0.4], [0.5, y + 0.75], [0.26, y + 0.98], [0, y + 1.02]], 9, paint);
  }
}

/** Food on both sides of a row of stalls, with fans and lights over the tables. `front` and `back` are rows of tables, from the middle of the stalls. */
function food(hall: Hall, v: number, from: number, to: number, front: readonly number[], back: readonly number[], high: number, options: { gap?: number; group?: number; ducts?: number; long?: boolean } = {}): void {
  const { gap = 3.2, group = 6, ducts = 3.42, long = false } = options;
  spine(hall, v, from, to, 0, { gap, group, ducts });
  // Ways through between the groups, as spine() leaves them.
  const groups = Math.max(1, Math.round((to - from + gap) / (group * 2.75 + gap)));
  const each = (to - from - gap * (groups - 1)) / groups;
  for (let g = 1; g < groups; g++) take(hall, from + g * (each + gap) - gap / 2, v, 1.1, 14);
  for (const [s, rows] of [[1, front], [-1, back]] as const) {
    strip(hall, (from + to) / 2, v + s * 3.45, to - from + 4, 1.7, { ...plain('#c9c4b6'), facade: 'void-floor' });
    const last = Math.max(...rows);
    for (const u of [from + each / 2, to - each / 2]) corner(hall, u, v + s * (last + 0.5), -s);
    wash(hall, from + each + gap / 2 - 3, v + s * (last + 0.6), -s);
    tables(hall, from - 1.5, to + 1.5, rows.map((r) => v + s * r), s > 0 ? 0 : 41, 2.55, long);
    const middle = rows.reduce((a, b) => a + b, 0) / rows.length;
    fans(hall, evenly(from + 1, to - 1, 6.6), v + s * middle, high);
    tubes(hall, evenly(from + 3, to - 3, 7), v + s * 4.5, Math.min(high - 0.1, 3.6));
    if (rows.length > 1) tubes(hall, evenly(from + 1, to - 1, 10), v + s * (last - 0.4), Math.min(high - 0.1, 3.6));
  }
}

/** Block 210: four long roofs side by side, with cooked food by the road and the wet market behind it. */
export function block210(site: Site): void {
  const hall = hallAt(site, 'tph210', [137.98, 15.08], [0, 1], 72.7, 58.1, 'pink');
  const { at, long, deep } = hall;
  const { mesh, details } = site;
  const [L, D, bay] = [long / 2, deep / 2, deep / 4];
  const ROOF = { ...plain('#7a5a48'), facade: 'metal' as const };
  const BROWN = plain('#6f5142');
  const POST = plain('#cfcbbf');
  const c: Cover = { long, deep: bay, eaves: 4.9, rise: 1.75, out: 0, over: 1.4, mid: 1.4, lift: 0.8, round: false, roof: ROOF, under: UNDER, steel: plain('#aeb1ae'), edge: CREAM };
  floor(hall, plain('#9aa09f'));
  mesh.floor(at.moved(0, -D / 2).ring(long - 0.2, D - 0.6), at.y + 0.008, { ...plain('#7f8a8b'), facade: 'void-floor' });
  const us = evenly(-L + 0.4, L - 0.4, 7.2);
  for (const k of [-1.5, -0.5, 0.5, 1.5]) {
    const roof = at.moved(0, k * bay);
    cover(site, roof, c);
    for (const s of [-1, 1]) gable(site, roof, c, s * (L + 0.1), 4.3, CREAM);
    for (const u of us) truss(details, roof, c, u, 4, 0.045, 3, 0.6);
  }
  const high = (): number => 4.8;
  for (const v of [-D + 0.2, D - 0.2]) posts(hall, us, v, high, POST, BROWN, -Math.sign(v), 0.36);
  posts(hall, us, 0, high, POST, BROWN, 1, 0.36);
  // The middle row of the market and the row of food stalls hide the posts between the roofs.
  for (const v of [-bay, bay]) for (const u of us) at.box(mesh, u, v, 0.3, 0.3, 0, 4.8, POST, POST, false);
  // Cream boards with brown louvres run round the outside.
  for (const [face, wide] of [[at.moved(0, D), long], [at.moved(0, -D).turned().turned(), long], [at.moved(-L, 0).turned(), deep], [at.moved(L, 0).turned().turned().turned(), deep]] as const) {
    face.box(mesh, 0, 0.1, wide + 0.4, 0.2, 3.5, 4.95, CREAM, CREAM, true);
    for (const u of evenly(-wide / 2 + 3.6, wide / 2 - 3.6, 7.2)) {
      face.patch(details, u - 1.5, u + 1.5, 3.8, 4.6, 0.22, plain('#5f463a'));
      for (let h = 3.86; h < 4.6; h += 0.18) face.box(details, u, 0.24, 3, 0.05, h, h + 0.07, plain('#8a6a56'), undefined, true);
    }
  }
  food(hall, bay, -31, 31, [5.55, 7.65, 9.75], [5.55, 7.65, 9.75], 4.75);
  let n = 0;
  for (const v of [-3.9, -9.2, -bay, -19.8, -25.1]) for (const s of [-1, 1]) n = marketRow(hall, v, s > 0 ? 2.2 : -31.5, s > 0 ? 31.5 : -2.2, n);

  porch(hall, at.moved(0, D + 4), 15, 4, 3.3, ['TOA PAYOH LORONG 8', 'MARKET & FOOD CENTRE'], '210', CREAM, plain('#8f3b30'), 'white');
  for (const u of [-27, -21, 19, 26]) if (outside(hall, u, D + 1.7, 0.6)) bicycles(site, ...at.p(u, D + 1.7), at.ux, at.uz, at.y, 77 + Math.round(u) * 5);
  for (const u of [-14, -10.5, 10.5, 14]) pot(site, ...at.p(u, D + 1), at.y, Math.round(u) + 20, plain('#3f6f6a'));
  for (const u of [-33, 32]) bench(site, ...at.p(u, D + 1.4), at.ux, at.uz, at.y);
}

/** Block 74, Toa Payoh Vista Market: an open ground floor below a pale blue upper floor with a hipped roof. */
export function block74(site: Site): void {
  const outline: Ring = [[111.7, 107.9], [111.7, 160.4], [142.6, 160.4], [142.6, 107.9]];
  const hall = hallAt(site, 'tph74', [127.2, 134.2], [1, 0], 52.4, 30.8, 'blue', outline);
  const { at, long, deep } = hall;
  const { mesh } = site;
  const [L, D] = [long / 2, deep / 2];
  const BLUE = plain('#5f7fb0');
  floor(hall, plain('#a3a9ab'));
  upper(hall, outline, 4.3, 7.6, { facade: 'louvred', colour: '#a9b8d2', accent: 'white' }, BLUE, plain('#8a9094'));
  hip(hall, 7.7, 3.6, 1.6, { ...plain('#7c8794'), facade: 'tiles' });
  const us = evenly(-L + 0.5, L - 0.5, 6.4);
  for (const s of [-1, 1]) posts(hall, us, s * (D - 0.3), () => 4.3, plain('#d0d3d2'), BLUE, -s, 0.42);
  for (const v of [5.2, -5.4]) for (const u of us) at.box(mesh, u, v, 0.3, 0.3, 0, 4.3, WHITE, WHITE, false);
  food(hall, 5.2, -22.5, 22.5, [5.55, 7.65], [5.55], 4.25, { long: true, ducts: 3.6 });
  let n = 0;
  for (const v of [-6.2, -11.6]) n = marketRow(hall, v, -22.5, 22.5, n);
  porch(hall, at.moved(0, D + 3), 13, 3, 3.4, ['TOA PAYOH', 'VISTA MARKET'], '74', WHITE, BLUE, 'white');
  for (const u of [-20, 14, 20]) if (outside(hall, u, D + 1.5, 0.5)) bicycles(site, ...at.p(u, D + 1.5), at.ux, at.uz, at.y, 40 + Math.round(u));
  for (const u of [-9, 9]) pot(site, ...at.p(u, D + 0.9), at.y, 30 + Math.round(u), BLUE);
}

/** A roof that slopes to all four sides. */
function hip({ site: { mesh }, at, long, deep }: Hall, eaves: number, rise: number, out: number, paint: Paint): void {
  const [a, b] = [long / 2 + out, deep / 2 + out];
  const top = a - b;
  const tiles = (width: number): [number, number, number, number] => [0, 0, width / 2.4, Math.hypot(b, rise) / 2.4];
  for (const s of [-1, 1]) {
    mesh.quad(at.at(-a * s, b * s, eaves), at.at(a * s, b * s, eaves), at.at(top * s, 0, eaves + rise), at.at(-top * s, 0, eaves + rise), paint, tiles(a * 2));
    const [p, q, r] = [at.at(a * s, b * s, eaves), at.at(a * s, -b * s, eaves), at.at(top * s, 0, eaves + rise)];
    mesh.quad(p, q, r, r, paint, tiles(b * 2));
    at.box(mesh, 0, s * b, a * 2, 0.12, eaves - 0.25, eaves + 0.04, WHITE, WHITE, true);
    at.box(mesh, s * a, 0, 0.12, b * 2, eaves - 0.25, eaves + 0.04, WHITE, WHITE, true);
  }
  mesh.floor(at.ring(a * 2, b * 2), at.y + eaves - 0.02, plain('#c9cac4'), [], true);
}

/** Block 22, Kim Keat Palm: food and market under blue-grey roofs with round vents, and three small courtyards between them. */
export function block22(site: Site): void {
  const outline: Ring = [[133.2, 14], [133.2, 45.55], [136.1, 45.55], [136.1, 71.4], [207.2, 71.4], [207.2, 45.55], [210, 45.55], [210, 14]];
  const hall = hallAt(site, 'tph22', [171.6, 42.7], [0, 1], 76.8, 57.4, 'green', outline, 0.45);
  const { at } = hall;
  const { mesh, details } = site;
  const ROOF = { ...plain('#5f7a88'), facade: 'metal' as const };
  const WALL = plain('#cfd0c4');
  const TEAL = plain('#3f7a78');
  const courts = [[-31, -15.3], [-11.2, 11.2], [15.3, 31]] as const;
  const [c0, c1] = [2.85, 6.65];
  floor(hall, plain('#a8a193'), courts.map(([a, b]) => at.moved((a + b) / 2, (c0 + c1) / 2).ring(b - a, c1 - c0)));
  const base = { eaves: 4.4, over: 1.2, out: 0.9, mid: 1.5, lift: 0.7, round: false, roof: ROOF, under: UNDER, steel: plain('#a9adab'), edge: TEAL };
  const south: Cover = { ...base, long: 71, deep: 22, rise: 3 };
  const north: Cover = { ...base, long: 76.8, deep: 15.7, rise: 2.2, out: 0.02 };
  const roofs = [[south, 17.65], [north, -5.05], [north, -20.8]] as const;
  for (const [c, v] of roofs) {
    const roof = at.moved(0, v);
    cover(site, roof, c);
    for (const s of [-1, 1]) gable(site, roof, c, s * (c.long / 2 + 0.1), 3.9, WALL);
    for (const u of evenly(-c.long / 2 + 0.4, c.long / 2 - 0.4, 7.4)) truss(details, roof, c, u, 4, 0.045, 3, 0.6);
    vents(hall, evenly(-c.long / 2 + 6, c.long / 2 - 6, 8), v, heightAt(c, 0) + 0.7, plain('#b4b9b8'));
  }
  const us = evenly(-35, 35, 7);
  for (const [v, s] of [[28.4, -1], [7, 1], [2.4, -1], [-28.4, 1]] as const) posts(hall, us, v, () => 4.35, WALL, TEAL, s, 0.36);
  for (const u of us) at.box(mesh, u, -12.9, 0.3, 0.3, 0, 4.4, WALL, WALL, false);
  food(hall, 17.65, -31, 31, [5.55, 7.65, 9.6], [5.55, 7.65], 4.3);
  let n = 0;
  for (const v of [-2.2, -7.5, -12.9, -18.2, -23.6]) for (const s of [-1, 1]) n = marketRow(hall, v, s > 0 ? 2.2 : -31.5, s > 0 ? 31.5 : -2.2, n);
  // Plants in the courtyards, behind a low wall you can sit on.
  for (const [a, b] of courts) {
    const yard = at.moved((a + b) / 2, (c0 + c1) / 2);
    const [w, d] = [b - a, c1 - c0];
    yard.box(mesh, 0, 0, w - 0.1, d - 0.1, 0, 0.42, plain('#b5b0a2'), plain('#5d4a38'), false);
    const leaf = (colour: string): Paint => ({ facade: 'planting', colour, accent: 'planting' });
    yard.box(details, 0, 0, w - 0.9, d - 1, 0.42, 0.95, leaf('#4f7a3c'), leaf('#5f8a45'), false);
    for (let i = 0; i < Math.round(w / 2.6); i++) {
      const [x, z] = yard.p(-w / 2 + 1.6 + i * 2.6, i % 2 ? 0.7 : -0.7);
      const r = 0.62 + (i % 3) * 0.12;
      details.turned(x, z, [[r * 0.7, at.y + 0.8], [r, at.y + 1.15], [r * 0.92, at.y + 1.5], [r * 0.5, at.y + 1.8], [0, at.y + 1.88]], 10, leaf(['#3f6a3a', '#6a8f46'][i % 2]!), [3, 1.5]);
    }
  }
  porch(hall, at.moved(0, 28.7 + 3.4), 14, 3.4, 3.3, ['KIM KEAT PALM', 'MARKET & FOOD CENTRE'], '22', WALL, TEAL, 'white');
  for (const u of [-28, -20, 17, 27]) if (outside(hall, u, 30.4, 0.5)) bicycles(site, ...at.p(u, 30.4), at.ux, at.uz, at.y, 60 + Math.round(u));
}

/** Block 127, Toa Payoh West Market: white walls with round ends under a steel roof on red columns. */
export function block127(site: Site): void {
  const [mx, mz] = [86.05, -2.4];
  const curve = (s: number): Ring => Array.from({ length: 11 }, (_, i): P => {
    const t = (i / 10) * 2 - 1;
    return [mx - s * t * 15.7, mz + s * (33.9 + 4.7 * (1 - t * t))];
  });
  // Anticlockwise seen from above, as mesh.ts wants it: the south end, then the north end.
  const outline: Ring = [...curve(1), ...curve(-1)].reverse();
  const hall = hallAt(site, 'tph127', [mx, mz], [1, 0], 67.8, 31.4, 'cream', outline, 0.6);
  const { at, long, deep } = hall;
  const { mesh } = site;
  const [L, D] = [long / 2, deep / 2];
  const RED = plain('#a8362c');
  const GREY = { ...plain('#8f989c'), facade: 'metal' as const };
  floor(hall, plain('#a5a49c'));
  upper(hall, outline, 4.3, 8.2, { facade: 'louvred', colour: '#d3d4ce', accent: 'white' }, plain('#d6d6cd'), plain('#8a9094'));
  const c: Cover = { long: long + 9.4, deep, eaves: 9.3, rise: 2.9, out: 2, over: 2.6, mid: 0, lift: 0, round: true, roof: GREY, under: UNDER, steel: plain('#c9ccca'), edge: STEEL_EDGE };
  cover(site, at, c);
  // The upper floor hides the frames further in.
  for (const u of [-L - 6.6, -L - 1.5, L + 1.5, L + 6.6]) truss(mesh, at, c, u, 10, 0.09, 4, 0.8);
  const us = evenly(-L + 0.5, L - 0.5, 6.7);
  for (const s of [-1, 1]) {
    posts(hall, us, s * (D - 0.35), () => 4.3, WHITE, RED, -s, 0.42);
    // Red columns carry the roof, and white struts lean out to its edge.
    for (const u of evenly(-L, L, 13.4)) {
      at.column(mesh, u, s * (D + 0.5), 0, 9.1, 0.27, RED, 9);
      mesh.tube([at.at(u, s * (D + 0.5), 6), at.at(u + 1.6, s * (D + 1.8), 9)], 0.08, 5, WHITE);
      mesh.tube([at.at(u, s * (D + 0.5), 6), at.at(u - 1.6, s * (D + 1.8), 9)], 0.08, 5, WHITE);
      take(hall, u, s * (D + 0.5), 0.3, 0.3);
    }
    const end = s < 0 ? at.moved(-L - 4.7, 0).turned() : at.moved(L + 4.7, 0).turned().turned().turned();
    for (const v of [-10.5, 10.5]) {
      end.column(mesh, v, 1.6, 0, 10.4, 0.3, RED, 9);
      for (const k of [-1, 1]) mesh.tube([end.at(v, 1.6, 5.4), end.at(v + k * 3, 2, 10.6)], 0.09, 5, WHITE);
    }
    // The number, as tall as a person, on the round white wall.
    end.box(mesh, 0, 0.05, 5.4, 0.12, 5.3, 7.7, WHITE, WHITE, true);
    words(hall, end, '127', 0, 0.14, 5.45, 2.1, { ...WHITE, accent: 'oxblood' });
    words(hall, end, 'TOA PAYOH WEST MARKET', 0, 0.2, 4.36, 0.42, { ...plain('#d6d6cd'), accent: 'oxblood' });
  }
  for (const v of [4.8, -5.8]) for (const u of us) at.box(mesh, u, v, 0.3, 0.3, 0, 4.3, WHITE, WHITE, false);
  food(hall, 4.8, -29, 29, [5.55, 7.8], [5.55], 4.25, { ducts: 3.6 });
  let n = 0;
  for (const v of [-6.6, -12]) n = marketRow(hall, v, -29, 29, n);
  for (const u of [-22, 8, 22]) if (outside(hall, u, D + 1.9, 0.5)) bicycles(site, ...at.p(u, D + 1.9), at.ux, at.uz, at.y, 33 + Math.round(u));
}
const STEEL_EDGE = plain('#a9afb1');

/** Block 93: a plain market from the first years of the town, with an upper floor of long windows. */
export function block93(site: Site): void {
  const hall = hallAt(site, 'tph93', [106.32, 212.63], [0, 1], 41.7, 25.5, 'timber');
  const { at, long, deep, ring } = hall;
  const { mesh } = site;
  const [L, D] = [long / 2, deep / 2];
  const GREEN = plain('#5a8a78');
  floor(hall, plain('#a89a84'));
  upper(hall, ring, 4.1, 7.5, { facade: 'ribbon', colour: '#d2ccb8', accent: 'green' }, GREEN, plain('#8f8d86'));
  // A thin slab keeps the rain off the tables outside.
  for (const s of [-1, 1]) at.box(mesh, 0, s * (D + 0.8), long, 1.6, 3.5, 3.66, WHITE, WHITE, true);
  const us = evenly(-L + 0.4, L - 0.4, 5.9);
  for (const s of [-1, 1]) posts(hall, us, s * (D - 0.25), () => 4.1, plain('#d2ccb8'), GREEN, -s, 0.36);
  for (const u of us) at.box(mesh, u, 2.9, 0.26, 0.26, 0, 4.1, CREAM, CREAM, false);
  food(hall, 2.9, -17.8, 17.8, [5.55, 7.65], [5.55], 4.05, { group: 6, ducts: 3.5 });
  marketRow(hall, -8.5, -17.8, 17.8, 0);
  porch(hall, at.moved(0, D + 3.2), 12, 3.2, 3.2, ['TOA PAYOH LOR 4', 'MARKET & FOOD CENTRE'], '93', CREAM, GREEN, 'white');
  for (const u of [-16, 15]) if (outside(hall, u, D + 1.6, 0.5)) bicycles(site, ...at.p(u, D + 1.6), at.ux, at.uz, at.y, 20 + Math.round(u));
}
