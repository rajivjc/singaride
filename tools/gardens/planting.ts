/**
 * Finds room for flower beds between the paths of the Gardens, and where the lake
 * edges can be planted. It reads the ground and building tiles, so run it again
 * after the paths change:
 *
 *     npm run gardens:planting && npm run gardens
 */
import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { DOMES, PLAZAS, SUPERTREES, inside, liftPath, toLine, type Point } from '../../src/modules/gardens/layout.ts';
import { hash } from '../../src/modules/trees/random.ts';
import { svy21ToWorld, tileId, tileOrigin, worldToTile } from '../../src/world/grid.ts';
import { unpackTile, type Tile } from '../../src/world/tilefile.ts';
import { LAKES } from './lakes.ts';

const root = join(import.meta.dirname, '../..');
const world = (e: number, n: number): Point => {
  const { x, z } = svy21ToWorld(e, n);
  return [x, z];
};

/** A line that beds keep away from, by `room` metres from its middle. */
interface Line {
  a: Point;
  b: Point;
  room: number;
}
const CELL = 16;
class Near {
  private cells = new Map<string, Line[]>();
  add(line: Line): void {
    const { a, b, room } = line;
    const reach = room + 8;
    const [x0, x1] = [Math.min(a[0], b[0]) - reach, Math.max(a[0], b[0]) + reach].map((v) => Math.floor(v / CELL)) as [number, number];
    const [z0, z1] = [Math.min(a[1], b[1]) - reach, Math.max(a[1], b[1]) + reach].map((v) => Math.floor(v / CELL)) as [number, number];
    for (let i = x0; i <= x1; i++) {
      for (let k = z0; k <= z1; k++) {
        const key = `${i},${k}`;
        this.cells.set(key, [...(this.cells.get(key) ?? []), line]);
      }
    }
  }
  /** Free space around a point, up to 8 m. */
  room(p: Point): number {
    let best = 8;
    for (const { a, b, room } of this.cells.get(`${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`) ?? []) best = Math.min(best, toLine(p, [a, b]) - room);
    return best;
  }
}

const paths = new Near();
const solid = new Near();
const quays = new Near();
const outlines: Point[][] = [];
const [west, north] = world(30900, 29900);
const [east, south] = world(31920, 28850);
const load = async (layer: string, tx: number, ty: number): Promise<Tile | null> => {
  try {
    return await unpackTile(new Uint8Array(await readFile(join(root, 'public/tiles', layer, `${tileId(tx, ty)}.tile`))).buffer);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
};
/** Mapped as buildings, but only floors. */
const OPEN_GROUND = new Set(['57f6a306', '25c02822']);
const mapped = async (tx: number, ty: number): Promise<{ id: string; polygons: number[][][] }[]> => {
  try {
    return JSON.parse(await readFile(join(root, 'data/map/buildings', `${tileId(tx, ty)}.json`), 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw error;
  }
};
const from = worldToTile(west, south);
const to = worldToTile(east, north);
for (let tx = from.tx; tx <= to.tx; tx++) {
  for (let ty = from.ty; ty <= to.ty; ty++) {
    const o = tileOrigin(tx, ty);
    const at = (v: ArrayLike<number>, i: number): Point => [v[i]! + o.x, v[i + 1]! + o.z];
    const ground = await load('ground', tx, ty);
    for (const { points, width } of (ground?.data?.lines ?? []) as { points: number[]; width: number }[]) {
      for (let i = 0; i + 3 < points.length; i += 3) {
        paths.add({ a: [points[i]! + o.x, points[i + 2]! + o.z], b: [points[i + 3]! + o.x, points[i + 5]! + o.z], room: width / 2 });
      }
    }
    const walls = ground?.blockers?.walls ?? [];
    for (let i = 0; i < walls.length; i += 6) {
      const line = { a: at(walls, i), b: at(walls, i + 2), room: 0 };
      // Walls along the water start just above it.
      if (Math.abs(walls[i + 4]! - 0.8) < 0.1) quays.add(line);
    }
    const buildings = await load('buildings', tx, ty);
    const more = buildings?.blockers?.walls ?? [];
    for (let i = 0; i < more.length; i += 6) solid.add({ a: at(more, i), b: at(more, i + 2), room: 0 });
    // Pavilions have few walls but are kept clear underneath as well.
    for (const { id, polygons } of await mapped(tx, ty)) {
      if (OPEN_GROUND.has(id.slice(0, 8))) continue;
      const flat = polygons[0]![0]!;
      const ring = Array.from({ length: flat.length / 2 }, (_, i) => at(flat, i * 2));
      outlines.push(ring);
      ring.forEach((a, i) => solid.add({ a, b: ring[(i + 1) % ring.length]!, room: 0 }));
    }
  }
}
for (const tree of SUPERTREES) {
  if (!tree.lift) continue;
  const [a, b] = liftPath(tree);
  paths.add({ a, b, room: 1.6 });
}
for (const { land, water, doors } of DOMES) {
  const ring = [...land, ...[...water].reverse()];
  outlines.push(ring);
  ring.forEach((a, i) => solid.add({ a, b: ring[(i + 1) % ring.length]!, room: 0.9 }));
  for (const { x, z, out, apron } of doors) paths.add({ a: [x, z], b: [x + out[0] * apron, z + out[1] * apron], room: 4.5 });
}
for (const rings of LAKES) for (const ring of rings) ring.forEach((a, i) => solid.add({ a, b: ring[(i + 1) % ring.length]!, room: 0.6 }));
const wet = (p: Point): boolean => LAKES.some(([shore, ...islands]) => inside(p, shore!) && !islands.some((r) => inside(p, r)));

/** Where beds are close together. Elsewhere there is more lawn. */
const DENSE: [Point, number][] = [
  [world(31413, 29374), 82], [world(31357, 29636), 42], [world(31615, 29427), 46], [world(31310, 29440), 45], [world(31295, 29315), 45],
  [world(31400, 29225), 60], [world(31320, 29200), 45], [world(31520, 29470), 45], [world(31740, 29525), 60], [world(31700, 29495), 45],
  [world(31450, 29525), 40], [world(31580, 29540), 40],
];
/** Open lawns that stay open. */
const LAWNS: [Point, number][] = [[world(31232, 29092), 60], [world(31412, 29313), 25]];

/** Smallest bed, and the grass between two of them, wide enough to ride through. */
const SMALLEST = 2.3;
const GAP = 3;

const free = (p: Point): number => {
  let room = Math.min(paths.room(p) - 0.9, solid.room(p) - 1.2, 8);
  if (room < SMALLEST) return 0;
  SUPERTREES.forEach((t, i) => (room = Math.min(room, Math.hypot(p[0] - t.x, p[1] - t.z) - PLAZAS[i]! - 0.6)));
  if (room < SMALLEST || wet(p) || outlines.some((r) => inside(p, r))) return 0;
  return room;
};

interface Spot {
  p: Point;
  room: number;
}
const spots: Spot[] = [];
const [gardenWest, gardenNorth] = world(31195, 29815);
const [gardenEast, gardenSouth] = world(31885, 29060);
const verge = world(31510, 29270);
const STEP = 1.5;
for (let i = 0; gardenWest + i * STEP < gardenEast; i++) {
  for (let k = 0; gardenNorth + k * STEP < gardenSouth; k++) {
    const p: Point = [gardenWest + (i + hash(i, k, 1)) * STEP, gardenNorth + (k + hash(i, k, 2)) * STEP];
    // Past the canal is the edge of the expressway.
    if (p[0] > verge[0] && p[1] > verge[1]) continue;
    if (LAWNS.some(([c, r]) => Math.hypot(p[0] - c[0], p[1] - c[1]) < r)) continue;
    const dense = DENSE.some(([c, r]) => Math.hypot(p[0] - c[0], p[1] - c[1]) < r);
    // Away from the busy parts, beds gather in patches.
    if (!dense && hash(Math.floor(p[0] / 26), Math.floor(p[1] / 26), 3) < 0.75) continue;
    // Beds belong beside the paths, not out in the middle of a lawn.
    if (!dense && paths.room(p) > 7) continue;
    const room = free(p);
    if (room) spots.push({ p, room: Math.min(room, 2.8 + 3.2 * hash(i, k, 4)) });
  }
}
spots.sort((a, b) => b.room - a.room);
const beds: { p: Point; r: number }[] = [];
for (const { p, room } of spots) {
  let r = room;
  for (const other of beds) {
    r = Math.min(r, Math.hypot(p[0] - other.p[0], p[1] - other.p[1]) - other.r - GAP);
    if (r < SMALLEST) break;
  }
  if (r >= SMALLEST) beds.push({ p, r });
}

/** Points along the water's edge, two metres apart: x, z, metres of open water ahead, and 1 where plants may stand on top. */
const shores: number[][] = [];
for (const lake of LAKES) {
  for (const ring of lake) {
    const points: Point[] = ring.flatMap((a, i) => {
      const b = ring[(i + 1) % ring.length]!;
      const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2));
      return Array.from({ length: n }, (_, k): Point => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    });
    const n = points.length;
    const facing = points.map((_, i): Point => {
      const [a, b] = [points[(i + n - 1) % n]!, points[(i + 1) % n]!];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
    });
    // Which side the water is on is the same all the way round.
    const votes = points.filter((p, i) => wet([p[0] + facing[i]![0] * 0.4, p[1] + facing[i]![1] * 0.4])).length;
    const turn = votes > n / 2 ? 1 : -1;
    let chain: [number, number, number, number][] = [];
    const flush = (): void => {
      // Every run has the water on its left.
      if (turn < 0) chain.reverse();
      if (chain.length > 1) shores.push(chain.flat());
      chain = [];
    };
    for (let i = 0; i <= n; i++) {
      const p = points[i % n]!;
      const [nx, nz] = [facing[i % n]![0] * turn, facing[i % n]![1] * turn];
      // Bridges and the way out to the reservoir have no quay.
      if (quays.room(p) > 0.8) {
        flush();
        continue;
      }
      let width = 0;
      while (width < 24 && wet([p[0] + nx * (width + 0.5), p[1] + nz * (width + 0.5)])) width += 0.5;
      chain.push([Math.round(p[0] * 10) / 10, Math.round(p[1] * 10) / 10, width, paths.room(p) > 0.9 ? 1 : 0]);
    }
    flush();
  }
}

const text = `/** Written by tools/gardens/planting.ts. Don't edit it by hand. World metres. */

/** Flower beds between the paths: x, z and radius of each. */
export const GARDEN_BEDS: number[] = ${JSON.stringify(beds.flatMap(({ p, r }) => [p[0], p[1], r].map((v) => Math.round(v * 10) / 10)))};

/** Lake edges: runs of x, z, metres of water ahead, and 1 where plants may stand. */
export const SHORES: number[][] = ${JSON.stringify(shores)};
`;
await writeFile(join(root, 'src/modules/gardens/planting.ts'), text);
const metres = shores.reduce((sum, c) => sum + c.length / 4, 0) * 2;
console.log(`${beds.length} beds, ${shores.length} runs of shore, ${metres} m, ${(text.length / 1024).toFixed(0)} KB`);
