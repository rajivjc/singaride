/**
 * Raffles Hotel: the long white wings with arcades and open verandas on the streets
 * behind the main building. Read from street photos of August 2022 and July 2023 and from Wikimedia
 * Commons. Heights are estimated from storeys. Walls round the inner courts are plain.
 */
import { WallFace } from '../arches.ts';
import type { Block } from '../city.ts';
import { edgesOf, passages, ridged, streetsThrough, type Edge, type Site } from '../generic.ts';
import type { Paint } from '../mesh.ts';
import { boundingBox, inset, strip, type P, type Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';
import { rafflesMain } from './raffles-main.ts';

const WHITE = paint('#ecebe8');
const TRIM = paint('#f1f0ed');
const SHADE = paint('#645f55');
const DEEP = paint('#5f5a51');
const TIMBER = paint('#5a4636');
const BLIND = paint('#cdc3ae');
const GREEN = paint('#2f4f42');
const CASEMENT = paint('#e2dfd6');
const PANE = paint('#6f6d62');
const TILES = paint('#b0603f', 'tiles');

/** The building on Beach Road, which has a model of its own in raffles-main.ts. */
const MAIN = 'ec7eada0';
/** Its rooms, which nobody can enter: two metres behind the arches, and close behind the plain walls. */
const ROOMS: Ring = [[408.9, -824.7], [426.2, -849.2], [382.3, -878.7], [381.3, -877.2], [339.9, -905], [334.9, -897.6], [329.9, -890.6], [324.4, -882.6], [367.2, -853.9]];
/** Wings that stand in rows, where the map has one piece for every few metres. */
const ROWS = `0570d31f 8eb37e5d 39ca7c72 6429a599 5ab0514a af91e1d9 0db8175f e3879aaa 29397c2c 582101f3 69abde8b 300d2683
  1a6fcb42 610fe2f2 6c00ae1b d9ab6547 532a9845 1b22606f 560ae9a7 9f645273 f05e34be 630a960e 9195b2b9 1ae1cba6 c7b74cb7 c5c80595 0ccc9fc4 23b92cf3 46b7e3e2 ea770c79 9ac2593a 3014f492
  67da37df 5800d86b c7dffcab f78df2f8 10bc8c25 5617a207 dbc7fdec`.split(/\s+/);
/** Where two rows meet at an angle. */
const BEND = ['1a6fcb42', '630a960e'];
/** Houses that stand free in the garden. */
const COURT = ['3bbe9266', '96fd928e', '31ea0554'];
const WINGS = new Set([...ROWS, ...COURT, '1e81e78a', 'fded2d26', MAIN]);
const GROUND = 5;

const idOf = (block: Block): string => block.feature.id.slice(0, 8);

function hotel(block: Block, site: Site): boolean | 'open' {
  const id = idOf(block);
  if (!WINGS.has(id)) return false;
  const { mesh, city, dx, dz } = site;
  const move = ([x, z]: P): P => [x + dx, z + dz];
  const y = block.ground;
  if (id === MAIN) {
    rafflesMain(site, y);
    solid(site, ROOMS.map(move), y, block.top);
    return 'open';
  }
  const ring: Ring = block.ring.map(move);
  const high = block.top - y;
  const upper = high > 12 ? 2 : 1;
  const edges = edgesOf(block.ring, block, city);
  const through = passages(block, site, WHITE, block.top);

  for (const edge of edges) {
    if (edge.length < 0.3 || edge.hidden > block.top - 1.5) continue;
    const face = new WallFace(move(edge.a), move(edge.b), y);
    const holes = through(edge).map(([from, to, , top]) => [from * edge.length, to * edge.length, top - y] as const);
    if (edge.length > 2.6 && !inCourt(block, edge, site)) veranda(face, site, high, upper, holes);
    else plain(face, site, high, upper, holes);
  }
  // Cornice and roof. Pieces in a row share one ridge.
  mesh.floor(ring, y + high, paint('#b9b4a9', 'roof'), block.holes.map((h) => h.map(move)));
  if (ROWS.includes(id)) {
    const box = boundingBox(ring);
    // The ridge runs along the row, across the short sides of each piece.
    const along = edges.reduce((a, b) => (b.neighbour && b.length > a.length ? b : a));
    const [nx, nz] = [-along.nz, along.nx];
    const d = ring.map((p) => p[0] * nx + p[1] * nz);
    const [d0, d1] = [Math.min(...d), Math.max(...d)];
    const inRow = edges.filter((e) => e.length > 2.6 && !(e.neighbour && WINGS.has(idOf(e.neighbour)))).length < 3;
    // The two pieces at the bend of a row are wedges, which a strip does not fit.
    if (inRow && !BEND.includes(id) && !streetsThrough(block, city).length) solid(site, strip(ring, nx, nz, d0 + WALK, d1 - WALK), y, block.top);
    if (box.along > 0) ridged(mesh, ring, nx, nz, [[d0, y + high + 0.2], [(d0 + d1) / 2, y + high + 3.2], [d1, y + high + 0.2]], TILES, WHITE, y + high);
  } else {
    const small = block.area < 300;
    const [foot, head] = [inset(ring, small ? 0.2 : 1.4), inset(ring, small ? 2.6 : 4.2)];
    mesh.loft(foot, y + high, head, y + high + 2.3, TILES);
    mesh.floor(head, y + high + 2.3, paint('#a3593b', 'tiles'));
  }
  return 'open';
}

/** How far behind the outline the rooms start, in metres. The arches are 1.7 deep. */
const WALK = 2;

/** Keeps a ride from starting inside, where only the backs of the walls would be seen. */
function solid({ blockers }: Site, points: Ring, y: number, top: number): void {
  if (points.length > 2) blockers.rings.push({ points, bottom: y - 0.5, top });
}

/** Whether a wall looks into one of the hotel's own courts. */
function inCourt(block: Block, edge: Edge, { city }: Site): boolean {
  const [x, z] = [(edge.a[0] + edge.b[0]) / 2, (edge.a[1] + edge.b[1]) / 2];
  for (let d = 1.5; d < 34; d += 2.5) {
    const over = city.over(x + edge.nx * d, z + edge.nz * d);
    if (over.some((o) => (o === block || WINGS.has(idOf(o))) && o.top - o.ground > 8)) return true;
  }
  return false;
}

function quad(face: WallFace, to: Site['mesh'], s0: number, s1: number, y0: number, y1: number, out: number, look: Paint): void {
  to.quad(face.at(s0, y0, out), face.at(s1, y0, out), face.at(s1, y1, out), face.at(s0, y1, out), look, [0, 0, 0.1, 0.1]);
}

/** From the left and right edge of a hole for a path, and its top. */
type Hole = readonly [number, number, number];

/** Walls beside the holes, one strip after another. */
function around(face: WallFace, holes: readonly Hole[], draw: (from: number, to: number) => void): void {
  let from = 0;
  for (const [a, b] of [...holes].sort((p, q) => p[0] - q[0])) {
    if (a > from + 0.05) draw(from, a);
    from = Math.max(from, b);
  }
  if (from < face.length - 0.05) draw(from, face.length);
}

function plain(face: WallFace, { mesh }: Site, high: number, upper: number, holes: readonly Hole[]): void {
  const wall = (s0: number, s1: number, y0: number, y1: number, look: Paint, storeys: number): void => {
    const [a, b] = [face.at(s0, y0), face.at(s1, y0)];
    mesh.wall([a[0], a[2]], [b[0], b[2]], a[1], face.at(0, y1)[1], look, { storeys });
  };
  around(face, holes, (a, b) => wall(a, b, 0, GROUND, b - a > 3 ? paint('#e4e2dd', 'arcade') : WHITE, 1));
  for (const [a, b, top] of holes) if (top < GROUND) wall(a, b, top, GROUND, WHITE, 1);
  wall(0, face.length, GROUND, high, face.length > 3 ? paint('#e4e2dd', 'colonial') : WHITE, upper);
  eaves(face, mesh, high);
}

function eaves(face: WallFace, mesh: Site['mesh'], high: number): void {
  face.block(mesh, -0.3, face.length + 0.3, high - 0.35, high + 0.05, 0.45, TRIM, -0.2);
}

/** Arches at the pavement, and open verandas between square pillars above. */
function veranda(face: WallFace, site: Site, high: number, upper: number, holes: readonly Hole[]): void {
  const { mesh, details } = site;
  const n = Math.max(1, Math.round(face.length / 4.6));
  const bay = face.length / n;
  const storey = (high - GROUND - 0.9) / upper;
  const half = Math.min(0.5, bay * 0.13);
  for (let i = 0; i < n; i++) {
    const [s0, s1] = [i * bay, (i + 1) * bay];
    const m = (s0 + s1) / 2;
    const open = holes.find(([a, b]) => a < s1 - 0.2 && b > s0 + 0.2);
    if (open) {
      if (open[0] > s0 + 0.1) quad(face, mesh, s0, open[0], 0, GROUND, 0, WHITE);
      if (open[1] < s1 - 0.1) quad(face, mesh, open[1], s1, 0, GROUND, 0, WHITE);
      if (open[2] < GROUND) quad(face, mesh, Math.max(s0, open[0]), Math.min(s1, open[1]), open[2], GROUND, 0, WHITE);
    } else {
      const width = bay - half * 2 - 0.35;
      face.pierced(mesh, details, s0, s1, 0, GROUND, [{ s: m, y: 0.05, width, height: Math.min(4.2, 2.3 + width / 2), kind: 'round', deep: 1.7, fill: DEEP }], WHITE, TRIM);
      // Shop doors under a round light, at the back of the walk.
      quad(face, details, m - 0.95, m + 0.95, 0.06, 3, -1.6, CASEMENT);
      for (const x of [-0.46, 0.46]) quad(face, details, m + x - 0.38, m + x + 0.38, 0.75, 2.85, -1.55, TIMBER);
      face.block(details, m - 0.17, m + 0.17, Math.min(4.2, 2.3 + width / 2), GROUND - 0.3, 0.1, TRIM);
    }
    for (let f = 0; f < upper; f++) {
      const low = GROUND + f * storey;
      const [a, b, head] = [s0 + half, s1 - half, low + storey - 0.75];
      quad(face, mesh, a, b, low, head, -1.8, SHADE);
      mesh.quad(face.at(a, low, 0), face.at(a, low, -1.8), face.at(a, head, -1.8), face.at(a, head, 0), WHITE, [0, 0, 0.1, 0.1]);
      mesh.quad(face.at(b, low, -1.8), face.at(b, low, 0), face.at(b, head, 0), face.at(b, head, -1.8), WHITE, [0, 0, 0.1, 0.1]);
      mesh.quad(face.at(a, head, -1.8), face.at(b, head, -1.8), face.at(b, head, 0), face.at(a, head, 0), WHITE, [0, 0, 0.1, 0.1]);
      // A dark green screen behind white balusters, under a broad rail.
      quad(face, mesh, a, b, low, low + 0.95, -0.2, GREEN);
      quad(face, mesh, a, b, low + 0.82, low + 1, -0.08, TRIM);
      mesh.quad(face.at(a, low + 1, -0.08), face.at(b, low + 1, -0.08), face.at(b, low + 1, -0.3), face.at(a, low + 1, -0.3), TRIM, [0, 0, 0.1, 0.1]);
      const posts = Math.max(3, Math.round((b - a) / 0.42));
      for (let k = 0; k < posts; k++) {
        const s = a + ((k + 0.5) * (b - a)) / posts;
        quad(face, details, s - 0.075, s + 0.075, low, low + 0.84, -0.13, TRIM);
      }
      // The blind, a different length in every bay.
      const drop = 0.7 + ((i * 7 + f * 3 + Math.round(face.length)) % 4) * 0.22;
      quad(face, mesh, a, b, head - drop, head, -0.4, BLIND);
      for (let h = 0.4; h < drop; h += 0.4) quad(face, details, a, b, head - h - 0.03, head - h, -0.38, SHADE);
      quad(face, details, m - 0.6, m + 0.6, low, low + 2.5, -1.74, CASEMENT);
      quad(face, details, m - 0.45, m + 0.45, low + 0.5, low + 2.35, -1.7, PANE);
    }
  }
  // Bands under each floor, and pillars from the pavement to the eaves.
  for (let f = 0; f <= upper; f++) {
    const top = GROUND + f * storey;
    face.block(mesh, 0, face.length, f ? top - 0.76 : top - 0.3, f === upper ? high : top, 0.02, WHITE, -0.3);
    face.block(mesh, -0.1, face.length + 0.1, top - 0.12, top + 0.1, 0.24, TRIM, 0);
  }
  for (let i = 0; i <= n; i++) {
    const s = Math.min(face.length - half, Math.max(half, i * bay));
    if (!holes.some(([a, b]) => s + half > a && s - half < b)) face.block(mesh, s - half - 0.08, s + half + 0.08, -0.2, GROUND - 0.1, 0.2, WHITE, 0);
    face.block(mesh, s - half, s + half, GROUND, high - 0.3, 0.12, WHITE, -0.35);
    for (let f = 1; f <= upper; f++) face.block(details, s - half - 0.1, s + half + 0.1, GROUND + f * storey - 1.05, GROUND + f * storey - 0.75, 0.22, TRIM, 0);
    face.block(details, s - half - 0.18, s + half + 0.18, 0, 0.55, 0.3, TRIM, 0);
  }
  eaves(face, mesh, high);
  railing(face, site, high);
}

/** The low open wall along the edge of the roof. */
function railing(face: WallFace, { mesh, details }: Site, high: number): void {
  face.block(mesh, 0, face.length, high + 0.75, high + 0.92, 0.1, TRIM, -0.15);
  const n = Math.max(2, Math.round(face.length / 2.3));
  for (let i = 0; i <= n; i++) {
    const s = Math.min(face.length - 0.2, Math.max(0.2, (i * face.length) / n));
    face.block(mesh, s - 0.2, s + 0.2, high, high + 1.05, 0.14, TRIM, -0.2);
  }
  for (let s = 0.5; s < face.length - 0.3; s += 0.4) quad(face, details, s - 0.08, s + 0.08, high, high + 0.76, 0.02, TRIM);
}

const like = { kind: 'block', roof: 'flat', colour: '#ecebe8' } as const;
const why = 'Drawn by hand from photos. The height is estimated from its storeys';
export default {
  draw: hotel,
  corrections: {
    ...Object.fromEntries(ROWS.map((id) => [id, { height: 14, floors: 3, look: like, why }])),
    ...Object.fromEntries(COURT.map((id) => [id, { height: 9.6, floors: 2, look: like, why: 'Not seen in photos. Guessed from the wings beside it' }])),
    '1e81e78a': { height: 14.5, floors: 3, look: like, why },
    fded2d26: { height: 9.6, floors: 2, look: like, why: 'Low among the trees at the corner in photos. Its look is guessed from the other wings' },
    [MAIN]: { height: 17.2, floors: 3, look: like, why },
  },
} satisfies Landmark;
