/** Tiong Bahru Market: a three-sided building around a garden, with the market below, food above, and cars on the roof. */
import { Place } from '../buildings/chinese.ts';
import type { Site } from '../buildings/generic.ts';
import { hash, pick } from '../buildings/look.ts';
import type { Paint, V3 } from '../buildings/mesh.ts';
import { Face } from '../buildings/relief.ts';
import { circle, contains, orient, strip, tidy, type P, type Ring } from '../buildings/shape.ts';
import { evenly } from '../hawker/fittings.ts';
import { table, take, type Hall } from '../hawker/hall.ts';
import { marketRow } from '../hawker/market.ts';
import { small } from '../hawker/small.ts';
import { bench, bicycles } from '../hdb/deck.ts';
import { hanging, lettering, sidesOf, streetClear, type Side } from '../hdb/kit.ts';
import { MARKET_NAME, character } from './characters.ts';
import { Line } from './line.ts';
import { CEILING, FASCIA, FRAME, LAMP, PALE_FRAME, ROOF, WHITE, glass, plain } from './paint.ts';
import { stairs } from './postwar.ts';

const RED = plain('#a83229');
const MINT = plain('#a9c2b3');
const PAVING: Paint = { facade: 'void-floor', colour: '#b09a86' };
const LOUVRES: Paint = { facade: 'louvred', colour: '#b9bab4', accent: 'white' };

/** Heights above the floor of the market. */
const [CEIL, FOOD, SILL, HEAD, DECK, PARAPET] = [4.45, 5.1, 6.15, 8.35, 9.4, 10.6];
/** From the street to the garden. */
const DEEP = 17;
const BAY = 5.2;

/** World metres, from the map. The round entrance is at the corner of Seng Poh Road and Lim Liak Street. */
const NW: P = [-2105.1, 215.4];
const N: P = [-2020, 213.4];
const E: P = [-2008.4, 251.6];
const S: P = [-2068.6, 300.2];
const S2: P = [-2075.6, 291.4];
const SW: P = [-2103, 286.8];
const DRUM: P = [-2011.5, 231.2];
const DRUM_R = 13.2;
/** The ramp for cars. */
const RAMP: P = [-2085.2, 298.2];
const RAMP_R = 12.4;

const cross = ([a, n]: [P, P], [b, m]: [P, P]): P => {
  // Where two lines meet, each given by a point and a normal.
  const [c, d] = [a[0] * n[0] + a[1] * n[1], b[0] * m[0] + b[1] * m[1]];
  const k = n[0] * m[1] - n[1] * m[0];
  return [(c * m[1] - d * n[1]) / k, (n[0] * d - m[0] * c) / k];
};

/** One of the three wings: a straight side on the street and its normal. */
const inwards = (a: P, b: P, by: number): [P, P] => {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n: P = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  return [[a[0] - n[0] * by, a[1] - n[1] * by], n];
};

export function market(site: Site): void {
  const { mesh } = site;
  const here = ([x, z]: P): P => [x + site.dx, z + site.dz];
  const [nw, n, e, s, s2, sw] = [NW, N, E, S, S2, SW].map(here) as [P, P, P, P, P, P];
  const ring = orient([nw, sw, s2, s, e, n]);
  // Sides run anticlockwise seen from above, so each outside is on the right of its normal.
  const sides = sidesOf(ring);
  const isLong = (side: Side): boolean => side.length > 60;
  const [p, q, r] = sides.filter(isLong).map((side) => inwards(side.a, side.b, DEEP)) as [[P, P], [P, P], [P, P]];
  // The sharp corners of the garden are cut off, where the floors join up.
  const whole = orient([cross(p, q), cross(q, r), cross(r, p)]);
  const court = tidy(orient(strip(orient(strip(whole, 1, 0, -Infinity, here([-2031, 0])[0])), 0, 1, -Infinity, here([0, 273])[1])));
  const y = Math.max(...[...ring, ...court].map(([x, z]) => site.city.pavingAt(x - site.dx, z - site.dz))) + 0.015;

  mesh.floor(ring, y, PAVING, [court]);
  mesh.floor(ring, y + CEIL, CEILING, [court], true);
  mesh.floor(ring, y + FOOD, plain('#b9a596'), [court]);
  mesh.floor(ring, y + HEAD, CEILING, [court], true);
  mesh.floor(ring, y + DECK, ROOF, [court]);

  let first = 0;
  sides.forEach((side, i) => {
    outside(site, side, y, i, isLong(side));
    if (isLong(side)) first = wing(site, side, ring, court, y, first);
  });
  for (const side of sidesOf([...court].reverse())) inside(site, side, y);
  garden(site, court, y);
  drum(site, here(DRUM), y);
  ramp(site, here(RAMP), y);
}

/** The white bands of a front, with louvres in some bays and the open food floor in others. */
function outside(site: Site, side: Side, y: number, i: number, long: boolean): void {
  const { mesh, details } = site;
  const line = new Line([side.a, side.b]);
  const f = new Face(mesh, side.a, side.b);
  const L = side.length;
  const band = (low: number, high: number, out: number): void => {
    line.flat(mesh, 0, L, y + low, y + high, out, WHITE);
    line.shelf(mesh, 0, L, y + high, -0.2, out, WHITE);
    line.shelf(mesh, 0, L, y + low, -0.2, out, WHITE, true);
    line.flat(details, 0, L, y + low + 0.06, y + low + 0.2, out + 0.02, RED);
  };
  band(CEIL - 0.15, SILL, 0.25);
  line.flat(mesh, 0, L, y + SILL, y + FOOD, -0.2, WHITE);
  band(HEAD - 0.1, PARAPET, 0.1);
  // Seen from the roof of the next block.
  new Line([side.b, side.a]).flat(mesh, 0, L, y + DECK, y + PARAPET, -0.2, WHITE);
  if (!long) return;
  // The canopy over the pavement.
  line.band(mesh, 1, L - 1, y + CEIL - 0.5, y + CEIL - 0.32, 0, 2.3, WHITE);
  line.flat(details, 1, L - 1, y + CEIL - 0.48, y + CEIL - 0.34, 2.32, RED);
  const bays = Math.round(L / BAY);
  for (let k = 0; k <= bays; k++) {
    const u = Math.min(L - 0.4, Math.max(0.4, (L * k) / bays));
    column(site, f.spot(u, -0.35), y, y + CEIL, true);
    f.block(u - 0.18, u + 0.18, y + SILL, y + HEAD, -0.55, -0.12, WHITE);
    if (k === bays) continue;
    const u1 = (L * (k + 1)) / bays;
    if (hash(`louvres/${i}/${Math.floor(k / 2)}`) % 5 < 2) {
      f.flat(u + 0.18, u1 - 0.18, y + SILL, y + HEAD, -0.16, LOUVRES);
    } else {
      for (const h of [0.3, 0.55]) f.on(details).flat(u + 0.18, u1 - 0.18, y + SILL + h, y + SILL + h + 0.045, -0.1, FRAME);
    }
    // Plants on the roof, over the edge.
    if (hash(`roof/${i}/${k}`) % 3) f.on(details).block(u + 0.5, u1 - 0.5, y + PARAPET - 0.1, y + PARAPET + 0.4, -0.7, 0.18, { facade: 'planting', colour: '#55803f', accent: 'planting' });
  }
  // A light roof over the parked cars, set back.
  line.band(mesh, 3, L - 3, y + 12.3, y + 12.55, -7.5, -1.6, FASCIA);
  for (const u of evenly(4, L - 4, 10)) for (const d of [-2.2, -6.9]) f.block(u - 0.1, u + 0.1, y + DECK, y + 12.3, d - 0.1, d + 0.1, PALE_FRAME);
  const [x, z] = f.spot(L / 2, 0.27);
  lettering(details, 'TIONG BAHRU MARKET', x, z, f, y + 5.15, 0.72, { ...WHITE, accent: 'oxblood' });
}

function column(site: Site, [x, z]: P, low: number, high: number, foot: boolean): void {
  site.mesh.walls(circle(x, z, 0.24, 8), low, high, foot ? WHITE : MINT);
  if (foot) site.details.walls(circle(x, z, 0.255, 8), low, low + 1.15, RED);
}

/** Stalls on the ground, lamps and columns, and the food floor as far as it shows from below. */
function wing(site: Site, side: Side, ring: Ring, court: Ring, y: number, first: number): number {
  const { mesh, details } = site;
  const L = side.length;
  const f = new Face(mesh, side.a, side.b);
  const spot = (u: number, v: number): P => f.spot(u, v - DEEP / 2);
  // A strip is free as long as it stays between the street and the garden, and clear of the other wings.
  const own = (u: number, v: number): boolean => contains(ring, ...spot(u, v)) && !contains(court, ...spot(u, v));
  const middle = spot(L / 2, 0);
  const at = new Place(...middle, y, f.ux, f.uz);
  const hall: Hall = { site, key: `tbm${Math.round(L)}`, at, long: L, deep: DEEP, ring, pair: 'cream', busy: 0.4, taken: [] };
  const [from, to] = [first === 0 ? 5 : 21, L - (first === 0 ? 5 : 8)];
  let n = first;
  for (const v of [4.1, -3.9]) {
    // Cross aisles every so often, wide enough to ride through.
    const parts = Math.max(1, Math.round((to - from) / 17));
    const part = (to - from) / parts;
    for (let k = 0; k < parts; k++) {
      const [a, b] = [from + k * part + 1.6, from + (k + 1) * part - 1.6];
      if (![a, b].every((u) => own(u, v + 2) && own(u, v - 2))) continue;
      n = marketRow(hall, v, a - L / 2, b - L / 2, n);
    }
  }
  for (const u of evenly(BAY, L - BAY, BAY * 2)) {
    for (const v of [0.1, -DEEP / 2 + 0.5]) if (own(u, v)) column(site, spot(u, v), y, y + CEIL, false);
    for (const v of [6.9, -7]) if (own(u + 2.6, v)) hanging(details, ...spot(u + 2.6, v), f.ux, f.uz, 1.5, 0.18, y + CEIL - 0.12, y + CEIL - 0.03, LAMP);
  }

  // Upstairs: the backs of the stalls down the middle, with lit boards, and tables towards the edges.
  const up = at.moved(0, 0, FOOD);
  const upstairs: Hall = { ...hall, at: up, busy: 0.25, taken: [] };
  const [a, b] = [from + 2 - L / 2, to - 2 - L / 2];
  up.box(mesh, (a + b) / 2, 0, b - a, 3.4, 0, 2.55, plain('#c9c7bd'), CEILING, false);
  const stalls = Math.round((b - a) / 3);
  for (let k = 0; k < stalls; k++) for (const way of [1, -1]) {
    const m = a + ((b - a) * (k + 0.5)) / stalls;
    const spotted = up.moved(m, way * 1.7);
    const front = way > 0 ? spotted : spotted.turned().turned();
    const h = hash(`food/${L}/${k}/${way}`);
    front.patch(details, -1.35, 1.35, 1.95, 2.5, 0.05, { ...plain(pick(['#c94f38', '#d9a13a', '#4c7f5b', '#3f6f96', '#d8d2c0', '#a63d5a'], h)), accent: 'lamp' });
    front.patch(details, -1.3, 1.3, 0.95, 1.9, 0.02, plain(pick(['#6b5a4a', '#7d7468', '#5b5f60'], h >>> 5)));
  }
  take(upstairs, 0, 0, L / 2, 2.6);
  let t = 0;
  for (const v of [6.6, -6.4]) for (let u = a + 1.5; u < b - 1.5; u += 4.1) if (own(u + L / 2, v)) table(upstairs, u, v, t++);
  for (const v of [5, -5]) for (const u of evenly(a + 2, b - 2, 7.5)) {
    if (!own(u + L / 2, v)) continue;
    hanging(details, ...spot(u + L / 2, v), f.ux, f.uz, 1.4, 0.3, y + HEAD - 0.1, y + HEAD - 0.03, LAMP);
  }
  for (const u of evenly(9, L - 9, 23)) {
    const [x, z] = f.spot(u, 1.1);
    if (streetClear(site, x, z, 0.9)) small(site.goods, (goods) => bicycles({ ...site, details: goods }, x, z, f.ux, f.uz, y, 40 + Math.round(u)));
  }
  return n;
}

/** The side on the garden: open floors with railings, and red awnings above. */
function inside(site: Site, side: Side, y: number): void {
  const { mesh, details } = site;
  const line = new Line([side.a, side.b]);
  const f = new Face(mesh, side.a, side.b);
  const close = f.on(details);
  const L = side.length;
  line.band(mesh, 0, L, y + CEIL - 0.1, y + FOOD + 0.12, -0.2, 0.08, WHITE);
  line.flat(details, 0, L, y + CEIL - 0.04, y + CEIL + 0.08, 0.1, RED);
  line.band(mesh, 0, L, y + HEAD - 0.1, y + PARAPET, -0.2, 0.08, WHITE);
  const bays = Math.max(2, Math.round(L / BAY));
  for (let k = 0; k <= bays; k++) {
    const u = Math.min(L - 0.3, Math.max(0.3, (L * k) / bays));
    f.block(u - 0.16, u + 0.16, y + FOOD, y + HEAD, -0.5, -0.18, MINT);
  }
  for (const h of [0.15, 1.02]) close.flat(0, L, y + FOOD + h, y + FOOD + h + 0.05, -0.05, FRAME);
  for (let u = 0.2; u < L; u += 0.42) close.flat(u, u + 0.03, y + FOOD + 0.15, y + FOOD + 1.05, -0.06, FRAME);
  // Red canvas on arms, with a scalloped edge.
  const n = Math.round((L - 5) / 2.4);
  for (let k = 0; k < n; k++) {
    const [u0, u1] = [2.5 + ((L - 5) * k) / n, 2.5 + ((L - 5) * (k + 1)) / n];
    const c = [f.at(u0, y + 7.35, 2.2), f.at(u1, y + 7.35, 2.2), f.at(u1, y + HEAD + 0.05, 0.08), f.at(u0, y + HEAD + 0.05, 0.08)] as const;
    mesh.quad(c[0], c[1], c[2], c[3], RED);
    mesh.quad(c[1], c[0], c[3], c[2], RED);
    close.flat(u0, u1, y + 7.12, y + 7.35, 2.2, plain('#8f2a22'));
    details.tube([f.at(u0, y + 7.33, 2.15), f.at(u0, y + 7.75, 0.05)], 0.02, 3, PALE_FRAME);
  }
}

/** Lawn, hedges and a path in the court, with two stair towers like those of the flats around the market. */
function garden(site: Site, court: Ring, y: number): void {
  const { mesh, details, blockers } = site;
  const sides = sidesOf([...court].reverse()).sort((a, b) => b.length - a.length);
  const towers = [[sides[0]!, 0.42], [sides[1]!, 0.45]] as const;
  for (const [i, [side, t]] of towers.entries()) {
    const [x, z]: P = [side.a[0] + (side.b[0] - side.a[0]) * t, side.a[1] + (side.b[1] - side.a[1]) * t];
    stairs(site, { at: new Place(x, z, 0, side.nz, -side.nx), half: 1.75, reach: 5.6 }, y, [y + FOOD, y + DECK], y + PARAPET + 1, i * 2);
  }
  const c: P = [0, 1].map((k) => court.reduce((sum, p) => sum + p[k]!, 0) / court.length) as P;
  // The court is drawn towards its middle: a paved walk around it, then hedges, then the lawn.
  const shrunk = (k: number): Ring => court.map(([x, z]) => [c[0] + (x - c[0]) * k, c[1] + (z - c[1]) * k]);
  mesh.floor(court, y, { ...PAVING, colour: '#a89c8c' });
  const bed = shrunk(0.56);
  mesh.prism(bed, y - 0.1, y + 0.16, plain('#b3aea2'), { facade: 'planting', colour: '#5c8a45', accent: 'planting' });
  const leaf = (colour: string): Paint => ({ facade: 'planting', colour, accent: 'planting' });
  for (const side of sidesOf(shrunk(0.52))) {
    const line = new Line([side.a, side.b]);
    for (let u = 0.9, k = 0; u < side.length - 0.9; u += 1.8, k++) {
      const [x, , z] = line.at(u, 0, -0.2);
      const h = hash(`bush/${k}/${Math.round(side.length)}`);
      const r = 0.6 + (h % 4) * 0.12;
      details.turned(x, z, [[r * 0.8, y + 0.1], [r, y + 0.4], [r * 0.85, y + 0.65 + (h % 3) * 0.12], [0, y + 0.85 + (h % 3) * 0.15]], 5, leaf(pick(['#3f6a3a', '#6a8f46', '#4f7a3c', '#7f9a3e'], h >>> 3)), [2, 1]);
    }
  }
  blockers.rings.push({ points: shrunk(0.53), bottom: y - 0.3, top: y + 1.1 });
  palms(site, bed, c, y);
  for (const [i, side] of sides.entries()) {
    const f = new Face(details, side.a, side.b);
    if (i < 2) bench(site, ...f.spot(side.length * 0.72, 0.9), f.ux, f.uz, y);
  }
}

function palms({ mesh, details }: Site, bed: Ring, c: P, y: number): void {
  const spots = bed.map(([x, z]): P => [c[0] + (x - c[0]) * 0.45, c[1] + (z - c[1]) * 0.45]);
  for (const [i, [x, z]] of [...spots, c].entries()) {
    const tall = 6.4 + (i % 3) * 1.1;
    mesh.tube([[x, y, z], [x + 0.12, y + tall * 0.5, z], [x + 0.05, y + tall, z + 0.1]], (t) => 0.16 - t * 0.05, 6, plain('#8d8272'));
    for (let k = 0; k < 11; k++) {
      const a = (k / 11) * Math.PI * 2 + i;
      const long = 2.5 + (k % 3) * 0.3;
      const [cos, sin] = [Math.cos(a), Math.sin(a)];
      const at = (out: number, side: number, up: number): V3 => [x + cos * out - sin * side, y + tall + up, z + sin * out + cos * side];
      const lift = k % 2 ? 0.9 : 0.35;
      details.sheet([[at(0, -0.06, 0), at(0, 0, 0.05), at(0, 0.06, 0)], [at(long * 0.5, -0.42, lift - 0.25), at(long * 0.5, 0, lift), at(long * 0.5, 0.42, lift - 0.25)], [at(long, -0.1, lift - 1.3), at(long, 0, lift - 1.1), at(long, 0.1, lift - 1.3)]], { facade: 'planting', colour: k % 2 ? '#5f8f3f' : '#4a7a38', accent: 'planting' }, [1, 2], true);
    }
  }
}

/** The round entrance: open below, louvres and a clerestory above, a wide flat roof, and a red pier on each side. */
function drum(site: Site, [cx, cz]: P, y: number): void {
  const { mesh, details, glow } = site;
  const [from, to] = [-1.85, 1.06];
  const steps = 22;
  const arc = (r: number, a0 = from, a1 = to, n = steps): P[] => Array.from({ length: n + 1 }, (_, i): P => {
    const a = a0 + ((a1 - a0) * i) / n;
    return [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
  }).reverse();
  const wall = new Line(arc(DRUM_R));
  const L = wall.length;
  const full = orient(circle(cx, cz, DRUM_R - 0.05, 32));
  mesh.floor(full, y + 0.006, { ...PAVING, colour: '#a8705a' });
  for (const u of evenly(3.4, L - 3.4, 4.9)) {
    const [x, , z] = wall.at(u, 0, -1);
    mesh.walls(circle(x, z, 0.38, 10), y + 1.45, y + CEIL + 0.3, WHITE);
    mesh.walls(circle(x, z, 0.38, 10), y - 0.1, y + 1.45, RED);
  }
  // The canopy, thinner towards its edge.
  wall.shelf(mesh, 0, L, y + 4.4, -0.6, 1.9, CEILING, true);
  wall.flat(mesh, 0, L, y + 4.4, y + 4.66, 1.9, WHITE);
  wall.flat(details, 0, L, y + 4.44, y + 4.62, 1.93, RED);
  wall.shelf(mesh, 0, L, y + 4.66, 0.9, 1.9, WHITE);
  wall.flat(mesh, 0, L, y + 4.66, y + 4.95, 0.9, WHITE);
  wall.shelf(mesh, 0, L, y + 4.95, 0, 0.9, WHITE);
  // White, louvres in a frame, white again.
  wall.flat(mesh, 0, L, y + 4.95, y + 6.35, 0, WHITE);
  wall.flat(details, 0, L, y + 5, y + 5.12, 0.03, RED);
  wall.shelf(mesh, 0, L, y + 6.35, -0.25, 0, WHITE);
  const [l, r] = [2.6, L - 2.6];
  wall.flat(mesh, 0, l, y + 6.35, y + 8.9, 0, WHITE);
  wall.flat(mesh, r, L, y + 6.35, y + 8.9, 0, WHITE);
  wall.flat(mesh, l, r, y + 6.35, y + 8.9, -0.25, plain('#5d6162'));
  for (let h = 6.42; h < 8.85; h += 0.21) wall.flat(details, l, r, y + h, y + h + 0.13, -0.12, PALE_FRAME);
  for (const u of evenly(l, r, 1.05)) wall.flat(details, u - 0.035, u + 0.035, y + 6.35, y + 8.9, -0.06, PALE_FRAME);
  wall.shelf(mesh, l, r, y + 8.9, -0.25, 0, WHITE, true);
  wall.flat(mesh, 0, L, y + 8.9, y + 10.5, 0, WHITE);
  wall.band(details, 0, L, y + 9, y + 9.14, 0, 0.1, RED);
  mesh.floor(full, y + 10.5, WHITE);
  mesh.floor(orient(circle(cx, cz, DRUM_R - 0.3, 32)), y + 8.95, CEILING, [], true);
  // Windows all the way round, under the roof.
  const upper = orient(circle(cx, cz, DRUM_R - 1.1, 26));
  sidesOf(upper).forEach(({ a, b }, i) => {
    new Face(mesh, a, b).glass(0, 3.1, y + 10.5, y + 11.35, 0, glass(i), [2, 1]);
  });
  const lid = orient(circle(cx, cz, DRUM_R + 1.15, 36));
  mesh.floor(lid, y + 11.35, plain('#8b9092'), [], true);
  mesh.walls(lid, y + 11.35, y + 11.62, FASCIA);
  mesh.floor(lid, y + 11.62, { ...ROOF, colour: '#7f8587' });

  // The name, letter by letter around the curve.
  const spell = (words: string, middle: number, tall: number): void => {
    [...words].forEach((letter, i) => {
      const u = middle + (i - (words.length - 1) / 2) * tall * 0.78;
      const [p, q] = [wall.at(u - 0.3, 0), wall.at(u + 0.3, 0)];
      const f = new Face(details, [p[0], p[2]], [q[0], q[2]]);
      lettering(details, letter, ...f.spot(0.3, 0.03), f, y + 5.3, tall, { ...WHITE, accent: 'oxblood' });
    });
  };
  spell('TIONG BAHRU MARKET', L / 2 + 2.9, 0.85);
  [...MARKET_NAME].forEach((letter, i) => {
    const size = 0.84;
    const u0 = L / 2 - 8.6 + i * 1;
    character(details, letter, size, (u, h) => wall.at(u0 + u, y + 5.3 + h, 0.06), RED);
  });

  // The two piers. The name runs down the one beside Seng Poh Road.
  for (const [k, a] of [from - 0.08, to + 0.1].entries()) {
    const [px, pz]: P = [cx + Math.cos(a) * (DRUM_R - 0.7), cz + Math.sin(a) * (DRUM_R - 0.7)];
    const round = 2.7;
    mesh.prism(orient(circle(px, pz, round, 20)), y - 0.2, y + 12.2, RED);
    const turn = k ? 0.35 : -1.35;
    MARKET_NAME.split('').forEach((letter, i) => {
      const size = 1.12;
      const base = y + 9.9 - i * 1.32;
      character(details, letter, size, (u, h) => {
        const b = turn - (u - size / 2) / round;
        return [px + Math.cos(b) * (round + 0.05), base + h, pz + Math.sin(b) * (round + 0.05)];
      }, WHITE);
    });
  }

  // The moving stairs up to the food, with glass sides.
  const into: P = [-0.93, 0.36];
  const at = new Place(cx - into[0] * 6.5, cz - into[1] * 6.5, y, into[0], into[1]);
  const run = 9.4;
  for (const v of [-0.95, 0.95]) {
    const p = (u: number, dv: number, h: number): V3 => at.at(u, v + dv, h);
    const slab = (dv: number, low: number, high: number, paint: Paint, flip: boolean): void => {
      const c = [p(0, dv, low), p(run, dv, FOOD + low), p(run, dv, FOOD + high), p(0, dv, high)] as const;
      if (flip) mesh.quad(c[1], c[0], c[3], c[2], paint);
      else mesh.quad(...c, paint);
    };
    for (const s of [-1, 1]) {
      slab(s * 0.72, -0.55, 0.12, plain('#a7aaa9'), s < 0);
      slab(s * 0.7, 0.12, 0.95, glass(5), s < 0);
      slab(s * 0.6, 0.12, 0.95, glass(5), s > 0);
      details.tube([p(-0.6, s * 0.66, 0.95), p(0, s * 0.66, 0.97), p(run, s * 0.66, FOOD + 0.97)], 0.05, 5, FRAME);
    }
    mesh.quad(p(0, 0.72, -0.02), p(run, 0.72, FOOD - 0.02), p(run, -0.72, FOOD - 0.02), p(0, -0.72, -0.02), plain('#5b5f60'));
    mesh.quad(p(0, -0.72, -0.55), p(run, -0.72, FOOD - 0.55), p(run, 0.72, FOOD - 0.55), p(0, 0.72, -0.55), WHITE);
    glow?.push(...at.at(run * 0.4, v, 4.2));
  }
  // Walled in underneath, where a rider would hit their head.
  const [walled, side] = [5.3, 1.68];
  const under = (u: number): number => Math.max(0, (FOOD * u) / run - 0.5);
  for (const s of [-1, 1]) {
    const c = [at.at(0, s * side, 0), at.at(walled, s * side, 0), at.at(walled, s * side, under(walled)), at.at(0, s * side, under(0))] as const;
    if (s < 0) mesh.quad(c[1], c[0], c[3], c[2], WHITE);
    else mesh.quad(...c, WHITE);
  }
  mesh.quad(at.at(walled, side, 0), at.at(walled, -side, 0), at.at(walled, -side, under(walled)), at.at(walled, side, under(walled)), WHITE);
  site.blockers.rings.push({ points: at.moved(2.6, 0).ring(5.4, 3.4), bottom: y - 0.3, top: y + 2 });
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2;
    const [x, z]: P = [cx + Math.cos(a) * 8, cz + Math.sin(a) * 8];
    details.prism(orient(circle(x, z, 0.32, 8)), y + 8.86, y + 8.94, LAMP, LAMP, true);
  }
}

/** The ramp that takes cars up to the roof, winding round an open middle. */
function ramp(site: Site, [cx, cz]: P, y: number): void {
  const { mesh, blockers } = site;
  const [turns, per] = [2.25, 20];
  const n = turns * per;
  const start = 1.15;
  const inner = 6.6;
  const row = (r: number, up: number): V3[] => Array.from({ length: n + 1 }, (_, i) => {
    const a = start - (i / per) * Math.PI * 2;
    return [cx + Math.cos(a) * r, y - 0.05 + ((DECK + 0.05) * i) / n + up, cz + Math.sin(a) * r];
  });
  const strip = (low: V3[], high: V3[], paint: Paint, both = true): void => mesh.sheet([low, high], paint, [1, 1], both);
  strip(row(RAMP_R, -0.35), row(RAMP_R, 1), WHITE);
  strip(row(inner, -0.35), row(inner, 1), WHITE);
  strip(row(inner, 0), row(RAMP_R, 0), plain('#8d8d88'));
  strip(row(inner, -0.35), row(RAMP_R, -0.35), WHITE);
  strip(row(RAMP_R + 0.02, -0.33), row(RAMP_R + 0.02, -0.18), RED);
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.2;
    mesh.walls(circle(cx + Math.cos(a) * (inner + 0.4), cz + Math.sin(a) * (inner + 0.4), 0.28, 8), y - 0.2, y + DECK - 0.6, WHITE);
  }
  // Bikes stay off it: a low wall runs around its foot.
  mesh.walls(orient(circle(cx, cz, RAMP_R - 0.1, 24)), y - 0.2, y + 1.15, WHITE);
  blockers.rings.push({ points: orient(circle(cx, cz, RAMP_R, 16)), bottom: y - 0.3, top: y + 1.5 });
}
