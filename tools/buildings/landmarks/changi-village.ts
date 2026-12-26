/**
 * Changi Village: the food centre under its two tiled roofs, the ferry terminal with its
 * dark timber gable, and the roofs over the jetty where the boats to Pulau Ubin leave.
 */
import { Place } from '../chinese.ts';
import type { Site } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';
import { stall, table } from './maxwell-food-centre.ts';

const VILLAGE = '176_161';
const COAST = '176_162';

const RIBBED = paint('#4b8a83', 'metal');
const TILES = paint('#74493d', 'roof');
const CREAM = paint('#d9d2c0');
const LOUVRES = paint('#a7a9a3', 'metal');
const POST = paint('#cfc6b1');
const GRANITE = paint('#a08573', 'tiles');
const SLATE = paint('#5d5f5c');
const TIMBER = paint('#40342b');
const STONE = paint('#d9d5c9');
const SHINGLE = paint('#6a5546', 'roof');

/** The middle of the line from a to b, looking left of it on a map with north up. */
const between = (site: Site, a: P, b: P): Place => {
  const [x, z] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return new Place(x, z, groundAt(site, x, z), b[0] - a[0], b[1] - a[1]);
};

/** Four sloping sides between two rectangles, one above the other, shown from above or below. */
function hip(mesh: Mesh, at: Place, low: [number, number, number], high: [number, number, number], p: Paint, under?: Paint): void {
  const corners = ([long, deep, h]: [number, number, number]): V3[] => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([u, v]) => at.at((u! * long) / 2, (v! * deep) / 2, h));
  const [a, b] = [corners(low), corners(high)];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    mesh.panel(a[i]!, a[j]!, b[j]!, b[i]!, p);
    if (!under) continue;
    const down = (v: V3): V3 => [v[0], v[1] - 0.12, v[2]];
    mesh.panel(down(a[j]!), down(a[i]!), down(b[i]!), down(b[j]!), under);
  }
}

const EAVES = 3.7;
/** The halls' granite lies just over the paving, which is a kerb higher than the land. */
const FLOOR = 0.14;

/** One of the food centre's two halls, `long` by `deep`, with a lantern in the middle of its roof. */
function hall(site: Site, at: Place, long: number, deep: number, seed: number): void {
  const { mesh, details } = site;
  mesh.floor(at.ring(long - 0.4, deep - 0.4), at.y + FLOOR, GRANITE);
  for (const v of [-deep / 2 + 1.6, deep / 2 - 1.6]) mesh.floor(at.moved(0, v).ring(long - 0.8, 0.5), at.y + FLOOR + 0.015, SLATE);
  // Two bands of green ribbed metal lean out over the edge, with a strip of tiles between them.
  const [l, d] = [long + 1.6, deep + 1.6];
  hip(mesh, at, [l - 0.7, d - 0.7, EAVES], [l, d, EAVES + 1.5], RIBBED);
  hip(mesh, at, [l + 0.2, d + 0.2, EAVES + 1.45], [l - 5.4, d - 5.4, EAVES + 2.1], TILES);
  hip(mesh, at, [l - 5.6, d - 5.6, EAVES + 2], [l - 5.1, d - 5.1, EAVES + 3], RIBBED);
  hip(mesh, at, [l - 4.9, d - 4.9, EAVES + 2.95], [13, 13, EAVES + 5.6], TILES);
  // The lantern: louvres that let the heat out, under a flat cap.
  hip(mesh, at, [10, 10, EAVES + 5.1], [10, 10, EAVES + 7.2], LOUVRES);
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
    at.box(details, 0, s * 5.06, 10.2, 0.12, EAVES + 5.7 + i * 0.3, EAVES + 5.8 + i * 0.3, SLATE);
    at.box(details, s * 5.06, 0, 0.12, 10.2, EAVES + 5.7 + i * 0.3, EAVES + 5.8 + i * 0.3, SLATE);
  }
  hip(mesh, at, [13.2, 13.2, EAVES + 5.55], [10, 10, EAVES + 5.75], TILES);
  at.box(mesh, 0, 0, 11, 11, EAVES + 7.2, EAVES + 7.5, SLATE);
  // The ceiling, with a dark well under the lantern.
  mesh.floor(at.ring(l - 0.7, d - 0.7), at.y + EAVES, CREAM, [], true);
  for (const u of [-long / 2 + 0.7, -long / 6, long / 6, long / 2 - 0.7]) for (const v of [-deep / 2 + 0.7, -deep / 6, deep / 6, deep / 2 - 0.7]) {
    at.box(mesh, u, v, 0.5, 0.5, 0, EAVES, POST);
    at.box(details, u, v, 0.58, 0.58, 0, 1.1, GRANITE);
  }
  // Rows of stalls back to back, with a way through the middle.
  let n = seed;
  const count = 6;
  const wide = 2.7;
  for (const v of [-14.6, 0, 14.6]) for (const half of [-1, 1]) {
    const row = at.moved(half * ((count * wide) / 2 + 2.4), v);
    row.box(mesh, 0, 0, count * wide, 0.2, 0, 3.05, STONE);
    row.box(mesh, 0, 0, count * wide, 4.9, 3.05, 3.13, CREAM);
    for (let i = 0; i <= count; i++) row.box(mesh, (i / count - 0.5) * count * wide, 0, 0.1, 4.8, 0, 3.05, STONE);
    for (let i = 0; i < count; i++) for (const side of [-1, 1]) stall(site, row.moved(((i + 0.5) / count - 0.5) * count * wide, 0), side, n++);
  }
  // Tables keep to the middle of each aisle, so that a lane stays free along the stalls.
  for (const v of [-7.3, 7.3]) for (let i = 0; i < 12; i++) {
    const u = (i / 11 - 0.5) * (long - 7);
    if (Math.abs(u) <= 2.4) continue;
    const [x, z] = at.p(u, v);
    table(site, [x, z], at.y + FLOOR, i + seed);
    site.blockers.circles.push([x, z, 0.85, at.y, at.y + 0.9]);
  }
  for (const v of [-7.3, 7.3]) for (let i = 0; i < 6; i++) at.box(details, (i / 5 - 0.5) * (long - 9), v, 1.5, 0.14, EAVES - 0.16, EAVES - 0.08, paint('#e6e8e2'));
}

function foodCentre(site: Site): void {
  const { mesh } = site;
  const [north, south] = [between(site, [140.5, 168.9], [182.9, 156.1]), between(site, [157.6, 224.6], [200, 211.8])];
  const middle = (edge: Place): Place => {
    const [x, z] = edge.p(0, 22);
    return new Place(x, z, groundAt(site, x, z), edge.ux, edge.uz);
  };
  hall(site, middle(north), 44.3, 44, 0);
  hall(site, middle(south), 44.3, 44, 5);
  // The roofed way between the two halls.
  const link = between(site, [169.6, 206.1], [177, 203.9]).moved(0, 7);
  mesh.floor(link.ring(7.6, 14), link.y + FLOOR, GRANITE);
  hip(mesh, link, [9.2, 14, EAVES - 0.1], [0, 14, EAVES + 1.2], TILES, CREAM);
}

/** A tiled roof on four posts. */
export function shelter({ mesh, details }: Site, at: Place, long: number, deep: number, eaves: number): void {
  const rise = Math.min(long, deep) * 0.3;
  hip(mesh, at, [long + 1.2, deep + 1.2, eaves], [Math.max(0.02, long - deep), 0, eaves + rise], SHINGLE, TIMBER);
  for (const s of [-1, 1]) {
    at.box(mesh, 0, s * (deep / 2 + 0.55), long + 1.2, 0.1, eaves - 0.22, eaves + 0.02, TIMBER);
    at.box(mesh, s * (long / 2 + 0.55), 0, 0.1, deep + 1.2, eaves - 0.22, eaves + 0.02, TIMBER);
    for (const t of [-1, 1]) {
      at.box(mesh, (s * (long - 0.5)) / 2, (t * (deep - 0.5)) / 2, 0.34, 0.34, 0, eaves, TIMBER);
      at.box(details, (s * (long - 0.5)) / 2, (t * (deep - 0.5)) / 2, 0.5, 0.5, 0, 0.8, STONE);
    }
  }
}

function terminal(site: Site): void {
  const { mesh, details } = site;
  // The long low building beside the creek. Its front looks inland, to the south-west.
  const main = new Place(113.5, 47.1, groundAt(site, 108, 58), 0.735, 0.678);
  const [long, front] = [32, 4.4];
  const wall = paint('#d8d5cb');
  // The coastal walk goes through an open hall between the two rooms, and another path runs under the eaves behind them.
  const rooms = [[-15.5, -8.9], [-2.3, 15.5]] as const;
  for (const [a, b] of rooms) {
    main.box(mesh, (a + b) / 2, 0.7, b - a, 6, 0, 3.5, wall);
    main.box(details, (a + b) / 2, 0.7, b - a + 0.1, 6.1, 0, 0.45, paint('#8d8779'));
  }
  for (const u of [-12.2, 13]) {
    main.patch(mesh, u - 1.2, u + 1.2, 1.1, 2.7, 3.73, paint('#3c4a4c', 'sheer'));
    for (const e of [-1.25, 1.25]) main.box(details, u + e, 3.75, 0.1, 0.1, 1, 2.8, TIMBER);
  }
  main.patch(mesh, 2.6, 8.6, 0.05, 3, 3.74, paint('#2f3635', 'sheer'));
  for (const u of [-15.4, -9.2, -2, 11, 15.4]) main.box(mesh, u, front, 0.5, 0.5, 0, 3.5, STONE);
  for (const u of [-15.4, -9.6, -1.9, 3.9, 9.6, 15.4]) main.box(mesh, u, -6.2, 0.3, 0.3, 0, 3.5, TIMBER);
  hip(mesh, main.moved(0, -0.6), [long + 1.4, 12.6, 3.45], [long - 9, 0, 6.6], paint('#73746e', 'roof'), TIMBER);
  porch(site, main.moved(5.6, 8.7));
}

/** The entrance: a steep gable of dark timber, open at the front, on pairs of pale stone columns. */
function porch({ mesh, details }: Site, at: Place): void {
  const [half, deep, eaves, top] = [4.4, 8.6, 3.6, 7.8];
  const roof = paint('#73746e', 'roof');
  const front = deep / 2;
  // The drop-off lane passes between the two rows of columns.
  const rows = [front - 0.3, -3];
  for (const s of [-1, 1]) {
    const edge = (v: number, drop = 0): V3 => at.at(s * (half + 0.9), v, eaves - 0.7 - drop);
    const ridge = (v: number, drop = 0): V3 => at.at(0, v, top - drop);
    const [v0, v1] = s > 0 ? [front, -front - 3] : [-front - 3, front];
    mesh.panel(edge(v0), edge(v1), ridge(v1), ridge(v0), roof);
    mesh.panel(edge(v1, 0.16), edge(v0, 0.16), ridge(v0, 0.16), ridge(v1, 0.16), TIMBER);
    for (const v of rows) {
      mesh.tube([edge(v, 0.1), ridge(v, 0.25)], 0.2, 4, TIMBER);
      for (const u of [half - 0.3, half - 1.4]) {
        at.box(mesh, s * u, v, 0.62, 0.62, 0, 3.1, STONE);
        at.box(details, s * u, v, 0.74, 0.74, 0, 0.5, paint('#8d8779'));
      }
    }
  }
  for (const v of rows) {
    // Braces that cross in the gable, as in a barn.
    at.box(mesh, 0, v, half * 2 + 0.6, 0.3, 3.1, 3.5, TIMBER);
    at.box(mesh, 0, v, 4.6, 0.2, 5.1, 5.35, TIMBER);
    at.box(mesh, 0, v, 0.24, 0.24, 3.5, top - 0.3, TIMBER);
    for (const s of [-1, 1]) {
      mesh.tube([at.at(s * (half - 0.8), v, 3.5), at.at(0, v, 6.3)], 0.1, 4, TIMBER);
      mesh.tube([at.at(0, v, 3.5), at.at(s * 2.3, v, 5.7)], 0.1, 4, TIMBER);
    }
  }
  at.box(details, 0, front + 2.2, 7, 1.4, 0, 0.55, STONE);
  at.box(details, 0, front + 2.2, 6.6, 1, 0.55, 1, paint('#4c7a3a', 'planting', 'planting'));
}

/** Roofs over the deck in the creek and over the way to it. The deck itself is part of the ground. */
function jetty(site: Site): void {
  const { details } = site;
  const place = (x: number, z: number): Place => new Place(x, z, groundAt(site, x, z), 0.737, 0.676);
  // The mapped roof lies 4 m beside the mapped deck. This follows the deck.
  const deck = place(98.5, 230.5);
  for (const u of [-12.8, 0, 12.8]) shelter(site, deck.moved(u, 0), 10.4, 5.4, 3.2);
  // The creek side is open for boarding, the other has a railing on both sides of the way in.
  for (const u of [-13.5, 13.5]) {
    for (const h of [0.55, 1.05]) deck.box(details, u, 2.85, 11, 0.07, h - 0.05, h, LOUVRES);
    for (let i = 0; i <= 5; i++) deck.box(details, u + (i / 5 - 0.5) * 11, 2.85, 0.08, 0.08, 0, 1.05, LOUVRES);
  }
  const way = new Place(90, 243.5, deck.y, 10.1, -11);
  shelter(site, way, 14, 2.2, 2.8);
}

/** The small shelters along the boardwalk. */
const coast = (site: Site): void => {
  jetty(site);
  for (const [x, z] of [[64.4, 235.8], [39.6, 228]] as P[]) shelter(site, new Place(x, z, groundAt(site, x, z), 0.69, 0.73), 6.6, 5.2, 2.7);
};

/** The bus terminal: a small brick hut between rows of shelters for the queues. */
function buses(site: Site): void {
  const { mesh, details } = site;
  const stand = (x: number, z: number, ux: number, uz: number): Place => new Place(x, z, groundAt(site, x, z), ux, uz);
  const hut = stand(119.6, 197.8, 0.85, 0.53);
  hut.box(mesh, 0, 0, 4.4, 3.4, 0, 2.7, paint('#94543f', 'brick'));
  hut.patch(details, -1.6, -0.2, 1.1, 2.1, 1.72, paint('#3c4a4c', 'sheer'));
  hut.patch(details, 0.6, 1.5, 0, 2.1, 1.72, paint('#5a5148'));
  hip(mesh, hut, [6.2, 5.2, 2.65], [1.2, 0, 4.1], SHINGLE, CREAM);
  for (const [x, z, long, ux, uz] of [[117.4, 207.9, 12, 5.6, -11.1], [118.6, 212.8, 11, 5.3, -10.5], [132.3, 212.6, 11, 6.9, -9.7]] as const) shelter(site, stand(x, z, ux, uz), long, 2.6, 2.6);
}

function village(site: Site): void {
  terminal(site);
  buses(site);
  shelter(site, new Place(98.8, 9.2, groundAt(site, 98.8, 9.2), 0.735, 0.678), 8.4, 6.4, 2.7);
}

export default {
  models: [
    { name: 'Changi Village food centre', tile: VILLAGE, build: foodCentre },
    { name: 'Changi Point ferry terminal', tile: VILLAGE, build: village },
    { name: 'Changi Point jetty', tile: COAST, build: coast },
  ],
  corrections: {
    '475e4b18': { hide: true, why: 'An outline round several bungalows that are mapped one by one' },
    c40c239f: { hide: true, why: 'The food centre is modelled by hand' },
    '739ed849': { hide: true, why: 'A second outline of the food centre' },
    '5fb93b00': { hide: true, why: 'The ferry terminal is modelled by hand' },
    '625ce27b': { hide: true, why: 'A shelter, modelled by hand' },
    ...Object.fromEntries(['75bb0fed', '637f255a', 'a84545ce', '5e1907d9'].map((id) => [id, { hide: true, why: 'The bus terminal is modelled by hand' }])),
    '44b1e721': { hide: true, why: 'A shelter, modelled by hand' },
    '50ca2904': { hide: true, why: 'A shelter, modelled by hand' },
    d5a59edf: { hide: true, why: 'The jetty is modelled by hand' },
  },
} satisfies Landmark;
