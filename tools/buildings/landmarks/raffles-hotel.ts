/**
 * Raffles Hotel: the main front on Beach Road with its gable, triple arched windows and
 * iron porch, and the long white wings with arcades and open verandas on the streets
 * behind. Read from street photos of August 2022 and July 2023 and from Wikimedia
 * Commons. Heights are estimated from storeys. Walls round the inner courts are plain.
 */
import { WallFace, course } from '../arches.ts';
import type { Block } from '../city.ts';
import { edgesOf, passages, ridged, streetsThrough, type Edge, type Site } from '../generic.ts';
import type { Paint } from '../mesh.ts';
import { boundingBox, circle, inset, strip, type P, type Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { mast, paint } from './kit.ts';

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
const IRON = paint('#7d8a8b');

/** The building on Beach Road. Its front is the edge between these two corners, in world metres. */
const MAIN = 'ec7eada0';
/** Its rooms, which nobody can enter: two metres behind the arches, and close behind the plain walls. */
const ROOMS: Ring = [[408.9, -824.7], [426.2, -849.2], [382.3, -878.7], [381.3, -877.2], [339.9, -905], [334.9, -897.6], [329.9, -890.6], [324.4, -882.6], [367.2, -853.9]];
const FRONT: [P, P] = [[418.2, -821], [432.3, -841.7]];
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
const near = (p: P, q: P): boolean => Math.hypot(p[0] - q[0], p[1] - q[1]) < 1.5;

function hotel(block: Block, site: Site): boolean | 'open' {
  const id = idOf(block);
  if (!WINGS.has(id)) return false;
  const { mesh, city, dx, dz } = site;
  const move = ([x, z]: P): P => [x + dx, z + dz];
  const ring: Ring = block.ring.map(move);
  const y = block.ground;
  const high = block.top - y;
  const upper = high > 12 ? 2 : 1;
  const edges = edgesOf(block.ring, block, city);
  const through = passages(block, site, WHITE, block.top);

  for (const edge of edges) {
    if (edge.length < 0.3 || edge.hidden > block.top - 1.5) continue;
    const face = new WallFace(move(edge.a), move(edge.b), y);
    const holes = through(edge).map(([from, to, , top]) => [from * edge.length, to * edge.length, top - y] as const);
    if (id === MAIN && near(edge.a, FRONT[0]) && near(edge.b, FRONT[1])) mainFront(face, site, high);
    else if (id === MAIN && (near(edge.a, FRONT[1]) || near(edge.b, FRONT[0]))) pavilion(face, site, high);
    else if (edge.length > 2.6 && !inCourt(block, edge, site)) veranda(face, site, high, upper, holes);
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
  if (id === MAIN) {
    crown(site, y, high);
    solid(site, ROOMS.map(move), y, block.top);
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

/** Heights of the three storeys of the main building. */
const [SILL, SECOND, FRIEZE] = [6.1, 11.3, 15.5];

const light = (s: number, y: number, width: number, height: number, round: boolean): Parameters<WallFace['pierced']>[6][number] => ({
  s, y, width, height, kind: 'round', deep: 0.28, fill: PANE, ...(round ? { band: 0.14 } : {}),
  bars: { across: width > 1.2 ? 4 : 2, up: 3, paint: CASEMENT },
});

/** A square-headed window with white bars, set on the wall. */
function casement(face: WallFace, { mesh, details }: Site, s: number, y: number, width: number, height: number): void {
  face.block(mesh, s - width / 2 - 0.12, s + width / 2 + 0.12, y - 0.1, y + height + 0.14, 0.06, TRIM);
  face.block(mesh, s - width / 2, s + width / 2, y, y + height, 0.08, PANE);
  const across = width > 1 ? 4 : 1;
  for (let i = 1; i < across; i++) face.block(details, s - width / 2 + (i * width) / across - 0.03, s - width / 2 + (i * width) / across + 0.03, y, y + height, 0.11, CASEMENT, 0.06);
  for (const t of [0.33, 0.68]) face.block(details, s - width / 2, s + width / 2, y + height * t - 0.03, y + height * t + 0.03, 0.11, CASEMENT, 0.06);
}

/** Ledges that go right across, and a flat pillar at each place given. */
function order(face: WallFace, { mesh }: Site, high: number, pillars: number[]): void {
  for (const [y, tall, out] of [[SILL - 0.75, 0.3, 0.28], [SILL - 0.25, 0.16, 0.16], [SECOND - 0.6, 0.35, 0.32], [SECOND - 0.05, 0.16, 0.16], [FRIEZE, 0.2, 0.2]] as const) {
    face.block(mesh, -0.05, face.length + 0.05, y, y + tall, out, TRIM);
  }
  for (const s of pillars) {
    face.block(mesh, s - 0.27, s + 0.27, SILL - 0.1, SECOND - 0.6, 0.18, TRIM);
    face.block(mesh, s - 0.23, s + 0.23, SECOND, FRIEZE, 0.16, TRIM);
  }
  face.block(mesh, -0.3, face.length + 0.3, high - 0.3, high + 0.1, 0.6, TRIM, -0.2);
}

function mainFront(face: WallFace, site: Site, high: number): void {
  const { mesh, details } = site;
  const middle = face.length / 2;
  const side = (face.length - 9.2) / 4;
  const wings = [side / 2, side * 1.5, face.length - side * 1.5, face.length - side / 2];
  // Ground floor: one arch below every window, and dark doors behind the porch.
  const doors = [...wings, middle - 2.2, middle + 2.2];
  face.pierced(mesh, details, 0, face.length, 0, SILL - 0.7, doors.map((s) => ({ s, y: 0.05, width: 2.9, height: 4.3, kind: 'round', deep: 1.6, fill: DEEP })), WHITE, TRIM);
  for (const s of doors) face.block(details, s - 0.9, s + 0.9, 0.06, 2.9, -1.45, TIMBER, -1.6);
  // First floor: a broad round-headed window between two slim ones.
  face.pierced(mesh, details, 0, face.length, SILL - 0.7, SECOND - 0.6, wings.map((s) => light(s, SILL + 0.1, 1.9, 3.5, true)), WHITE, TRIM);
  // Second floor: three slim arches side by side.
  face.pierced(mesh, details, 0, face.length, SECOND - 0.6, high, wings.flatMap((s) => [-1.15, 0, 1.15].map((x) => light(s + x, SECOND + 0.2, 0.8, 2.6, true))), WHITE, TRIM);
  for (const s of wings) for (const x of [-1.55, 1.55]) casement(face, site, s + x, SILL + 0.1, 0.42, 2.2);
  // The two bays under the gable stand out a little and have square heads.
  for (const s of [middle - 2.2, middle + 2.2]) {
    for (const [y, tall] of [[SILL + 0.1, 2.8], [SECOND + 0.2, 2.6]] as const) {
      casement(face, site, s, y, 1.45, tall);
      for (const x of [-1.25, 1.25]) casement(face, site, s + x, y, 0.4, tall);
    }
    face.block(details, s - 1.6, s + 1.6, FRIEZE - 0.75, FRIEZE - 0.55, 0.3, TRIM);
  }
  order(face, site, high, [0.3, side, side * 2 - 0.25, middle, face.length - side * 2 + 0.25, face.length - side, face.length - 0.3]);
  for (const s of [middle - 4.35, middle, middle + 4.35]) {
    face.block(mesh, s - 0.3, s + 0.3, SILL - 0.1, SECOND - 0.6, 0.45, TRIM);
    face.block(mesh, s - 0.27, s + 0.27, SECOND, FRIEZE, 0.42, TRIM);
  }
  // The gable, with a frame round a sunk triangle.
  face.block(mesh, middle - 4.9, middle + 4.9, FRIEZE, high + 0.15, 0.7, WHITE);
  const [foot, rise] = [high + 0.15, 2.7];
  face.cutout(mesh, [[middle - 5.2, foot], [middle, foot + rise], [middle + 5.2, foot]], -1.6, 0.6, WHITE);
  face.cutout(mesh, [[middle - 5.5, foot], [middle, foot + rise + 0.3], [middle + 5.5, foot], [middle + 4.6, foot], [middle, foot + rise - 0.25], [middle - 4.6, foot]], 0.55, 0.9, TRIM, false);
  face.block(mesh, middle - 5.4, middle + 5.4, foot - 0.12, foot + 0.18, 0.95, TRIM);
  porch(face, site, middle);
}

/** The canted ends of the front: two square windows, then three arches. */
function pavilion(face: WallFace, site: Site, high: number): void {
  const { mesh, details } = site;
  const m = face.length / 2;
  face.pierced(mesh, details, 0, face.length, 0, SILL - 0.7, [{ s: m, y: 0.05, width: Math.min(3, face.length - 1.4), height: 4.2, kind: 'round', deep: 1.4, fill: DEEP }], WHITE, TRIM);
  face.block(mesh, 0, face.length, SILL - 0.7, SECOND - 0.6, 0, WHITE, -0.3);
  for (const x of [-1, 1]) casement(face, site, m + x * 1.05, SILL + 0.1, 1.15, 2.7);
  face.pierced(mesh, details, 0, face.length, SECOND - 0.6, high, [-1.15, 0, 1.15].map((x) => light(m + x, SECOND + 0.2, 0.8, 2.6, true)), WHITE, TRIM);
  order(face, site, high, [0.3, face.length - 0.3]);
  railing(face, site, high);
}

/** The porch: an iron frame with curved brackets under a tiled roof with a glass edge. */
function porch(face: WallFace, { mesh, details }: Site, middle: number): void {
  const row = (half: number, out0: number, out1: number, y: number): Ring =>
    ([[middle - half, out0], [middle + half, out0], [middle + half, out1], [middle - half, out1]] as P[]).map(([s, out]): P => {
      const p = face.at(s, y, out);
      return [p[0], p[2]];
    }).reverse();
  const y = face.at(0, 0)[1];
  mesh.loft(row(8.4, 0.05, 7.2, 0), y + 4.3, row(7.4, 0.05, 6, 0), y + 5, TILES);
  mesh.loft(row(7.4, 0.05, 6, 0), y + 5, row(6.2, 0.05, 3.6, 0), y + 5.5, TILES);
  mesh.floor(row(6.2, 0.05, 3.6, 0), y + 5.5, TILES);
  mesh.floor(row(8.4, 0.05, 7.2, 0), y + 4.28, IRON, [], true);
  face.block(mesh, middle - 8.5, middle + 8.5, 4.05, 4.35, 7.3, IRON, 7.12);
  for (const s of [-8.5, 8.5]) face.block(mesh, middle + s - 0.09, middle + s + 0.09, 4.05, 4.35, 7.3, IRON, 0);
  for (const s of [-7.6, -2.9, 2.9, 7.6]) {
    // The back posts stand close to the wall, clear of the footpath that crosses the porch.
    for (const out of s === 7.6 || s === -7.6 ? [6.6, 0.5] : [6.6]) {
      for (const x of [-0.28, 0.28]) {
        const p = face.at(middle + s + x, 0, out);
        mesh.prism(circle(p[0], p[2], 0.17, 8), y - 0.1, y + 0.8, IRON);
        mesh.prism(circle(p[0], p[2], 0.09, 6), y + 0.8, y + 4.1, IRON);
      }
      for (const way of [-1, 1]) {
        details.tube([0, 1, 2, 3, 4].map((k) => {
          const a = (k / 4) * (Math.PI / 2);
          return face.at(middle + s + way * (0.3 + 1.1 * (1 - Math.cos(a))), 2.9 + 1.15 * Math.sin(a), out);
        }), 0.05, 4, IRON);
      }
    }
  }
}

/** The raised roof over the middle of the front, little roofs over its ends, and the flag. */
function crown(site: Site, y: number, high: number): void {
  const { mesh, dx, dz } = site;
  const face = new WallFace([FRONT[0][0] + dx, FRONT[0][1] + dz], [FRONT[1][0] + dx, FRONT[1][1] + dz], y);
  const m = face.length / 2;
  const block = (half: number, from: number, to: number): Ring => ([[m - half, from], [m + half, from], [m + half, to], [m - half, to]] as P[]).map(([s, out]): P => {
    const p = face.at(s, 0, out);
    return [p[0], p[2]];
  });
  const foot = block(11.2, -14, -2).reverse();
  mesh.walls(foot, y + high, y + high + 1.2, WHITE);
  course(mesh, foot, y + high + 1.1, y + high + 1.3, 0.7, TILES);
  const head = block(8.4, -10.6, -5.4).reverse();
  mesh.loft(foot, y + high + 1.3, head, y + high + 3.6, TILES);
  mesh.floor(head, y + high + 3.6, TILES);
  const p = face.at(m, 0, -5.6);
  mast(mesh, p[0], p[2], y + high + 3.6, 7, 0.09, TRIM);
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
