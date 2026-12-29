/**
 * Rides every road and path at chest height through the finished buildings, and
 * reports where the rider would pass through a wall or hit a landmark. Then it
 * compares what is drawn with what stops the bike:
 *
 *     node tools/buildings/check.ts [--list 20]
 *
 * tools/map/check.ts does the same for the ground.
 */
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parseTileId, svy21ToWgs84, tileOrigin, worldToSvy21 } from '../../src/world/grid.ts';
import { unpackTile, type Tile } from '../../src/world/tilefile.ts';
import { CUTS, slice } from './blocking.ts';
import { ROOT, nearestOn } from './city.ts';
import type { V3 } from './mesh.ts';

const CELL = 8;
const CHEST = 1.2;
const DOOR = 3;
/** The land is flat for now. */
const LAND = 3;
/** A wall this far from what is drawn still feels right. */
const CLOSE = 1.2;
const at = process.argv.indexOf('--list');
const listed = at > 0 ? Number(process.argv[at + 1]) : 12;

const read = async (layer: string, id: string): Promise<Tile> =>
  unpackTile(new Uint8Array(await readFile(join(ROOT, 'public/tiles', layer, `${id}.tile`))).buffer);
const idsOf = async (layer: string): Promise<string[]> =>
  (await readdir(join(ROOT, 'public/tiles', layer))).filter((f) => f.endsWith('.tile')).map((f) => f.slice(0, -5));

const square = (x: number, z: number): string => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`;

interface Step {
  line: { id: string; kind: string; name?: string; level: number };
  a: V3;
  b: V3;
}
// The rides come first. The whole island has too many triangles to keep, so only those beside a ride are.
const ride: Step[] = [];
const streets: [number, number][] = [];
let ridden = 0;
/** Triangles by the 8 m square they touch, for the squares that a ride passes. Each is nine numbers in world metres. */
const cells = new Map<string, number[][]>();
for (const id of await idsOf('ground')) {
  const tile = await read('ground', id);
  const { tx, ty } = parseTileId(id);
  const o = tileOrigin(tx, ty);
  for (const line of (tile.data?.lines ?? []) as (Step['line'] & { points: number[] })[]) {
    if (line.level < 0) continue;
    const p = line.points;
    for (let i = 0; i + 5 < p.length; i += 3) {
      const [ax, ay, az, bx, by, bz] = [p[i]! + o.x, p[i + 1]! + CHEST, p[i + 2]! + o.z, p[i + 3]! + o.x, p[i + 4]! + CHEST, p[i + 5]! + o.z];
      const length = Math.hypot(bx - ax, bz - az);
      ridden += length;
      if (line.level === 0 && line.kind === 'road') streets.push([ax, az]);
      const steps = Math.max(1, Math.ceil(length / 2));
      for (let k = 0; k < steps; k++) {
        // Many paths end at a door, so what is by the end of a line does not count.
        const along = (k / steps) * length;
        if (i === 0 ? along < DOOR : false) continue;
        if (i + 8 >= p.length && length - along < DOOR + 2) continue;
        const point = (t: number): V3 => [ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t];
        const [a, b] = [point(k / steps), point((k + 1) / steps)];
        ride.push({ line, a, b });
        for (const q of [a, b]) if (!cells.has(square(q[0], q[2]))) cells.set(square(q[0], q[2]), []);
      }
    }
  }
}

/** What is drawn low enough to stop a bike, as lines on the ground, all of them and by square. */
const outline: number[][] = [];
const drawn = new Map<string, number[][]>();
const put = (into: Map<string, number[][]>, line: number[]): void => {
  const n = Math.ceil(Math.hypot(line[2]! - line[0]!, line[3]! - line[1]!) / CELL);
  const keys = new Set<string>();
  for (let i = 0; i <= n; i++) {
    const t = n ? i / n : 0;
    keys.add(square(line[0]! + (line[2]! - line[0]!) * t, line[1]! + (line[3]! - line[1]!) * t));
  }
  for (const key of keys) {
    const list = into.get(key);
    if (list) list.push(line);
    else into.set(key, [line]);
  }
};

/** Posts, by the squares they touch. */
const circles = new Map<string, number[][]>();
for (const layer of ['buildings', 'building-details', 'shopfronts', 'shop-goods']) {
  // Plants, benches and other small things, which a bike may brush through.
  const small = layer === 'building-details' || layer === 'shop-goods';
  for (const id of await idsOf(layer)) {
    const tile = await read(layer, id);
    const { tx, ty } = parseTileId(id);
    const o = tileOrigin(tx, ty);
    for (const { position: p, index, shadowOnly } of tile.meshes ?? []) {
      if (shadowOnly) continue;
      if (!index) continue;
      for (let i = 0; i < index.length; i += 3) {
        const t: number[] = [];
        for (let k = 0; k < 3; k++) {
          const v = index[i + k]! * 3;
          t.push(p[v]! + o.x, p[v + 1]!, p[v + 2]! + o.z);
        }
        if (!small) {
          const corners = [0, 3, 6].map((k) => [t[k]!, t[k + 1]!, t[k + 2]!]) as [V3, V3, V3];
          for (const height of CUTS) {
            const cut = slice(corners, LAND + height)?.flat();
            if (!cut) continue;
            outline.push(cut);
            put(drawn, cut);
          }
        }
        const [x0, x1] = [Math.min(t[0]!, t[3]!, t[6]!), Math.max(t[0]!, t[3]!, t[6]!)];
        const [z0, z1] = [Math.min(t[2]!, t[5]!, t[8]!), Math.max(t[2]!, t[5]!, t[8]!)];
        if (Math.min(t[1]!, t[4]!, t[7]!) > 40) continue;
        for (let x = Math.floor(x0 / CELL); x <= Math.floor(x1 / CELL); x++) {
          for (let z = Math.floor(z0 / CELL); z <= Math.floor(z1 / CELL); z++) {
            cells.get(`${x},${z}`)?.push(t);
          }
        }
      }
    }
    const c = tile.blockers?.circles;
    for (let i = 0; c && i < c.length; i += 5) {
      const [x, z, r] = [c[i]! + o.x, c[i + 1]! + o.z, c[i + 2]! + 0.3];
      for (let u = Math.floor((x - r) / CELL); u <= Math.floor((x + r) / CELL); u++) {
        for (let v = Math.floor((z - r) / CELL); v <= Math.floor((z + r) / CELL); v++) {
          const list = circles.get(`${u},${v}`) ?? [];
          list.push([x, z, c[i + 2]!, c[i + 3]!, c[i + 4]!]);
          circles.set(`${u},${v}`, list);
        }
      }
    }
  }
}

/** Whether the step from a to b goes through a triangle. */
function through(a: number[], b: number[], t: number[]): boolean {
  const d = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!];
  const e = [t[3]! - t[0]!, t[4]! - t[1]!, t[5]! - t[2]!];
  const f = [t[6]! - t[0]!, t[7]! - t[1]!, t[8]! - t[2]!];
  const cross = (p: number[], q: number[]): number[] => [p[1]! * q[2]! - p[2]! * q[1]!, p[2]! * q[0]! - p[0]! * q[2]!, p[0]! * q[1]! - p[1]! * q[0]!];
  const dot = (p: number[], q: number[]): number => p[0]! * q[0]! + p[1]! * q[1]! + p[2]! * q[2]!;
  const h = cross(d, f);
  const k = dot(e, h);
  if (Math.abs(k) < 1e-9) return false;
  const s = [a[0]! - t[0]!, a[1]! - t[1]!, a[2]! - t[2]!];
  const u = dot(s, h) / k;
  if (u < 0 || u > 1) return false;
  const q = cross(s, e);
  const v = dot(d, q) / k;
  const w = dot(f, q) / k;
  return v >= 0 && u + v <= 1 && w >= 0 && w <= 1;
}

const problems = new Map<string, { what: string; line: Step['line']; x: number; z: number }>();
for (const { line, a, b } of ride) {
  if (problems.has(line.id)) continue;
  const near = new Set([a, b].flatMap((q) => cells.get(square(q[0], q[2])) ?? []));
  const wall = [...near].some((t) => through(a, b, t));
  const post = (circles.get(square(a[0], a[2])) ?? []).some(([x, z, r, low, high]) => Math.hypot(x! - a[0], z! - a[2]) < r! + 0.3 && a[1] > low! && a[1] < high!);
  if (wall || post) problems.set(line.id, { what: wall ? 'wall' : 'landmark', line, x: a[0], z: a[2] });
}

// What stops the bike should be what is drawn, and the other way round.
const stops = new Map<string, number[][]>();
const edges: number[][] = [];
for (const id of await idsOf('buildings')) {
  const { blockers: b, tx, ty } = await read('buildings', id);
  if (!b) continue;
  const o = tileOrigin(tx, ty);
  const low = (bottom: number, top: number): boolean => CUTS.some((h) => bottom < LAND + h && top > LAND + h);
  for (let i = 0; i < (b.walls?.length ?? 0); i += 6) {
    const w = b.walls!;
    if (low(w[i + 4]!, w[i + 5]!)) edges.push([w[i]! + o.x, w[i + 1]! + o.z, w[i + 2]! + o.x, w[i + 3]! + o.z]);
  }
  for (let r = 0; r < (b.starts?.length ?? 0); r++) {
    if (!low(b.heights![r * 2]!, b.heights![r * 2 + 1]!)) continue;
    const [from, to] = [b.starts![r]!, b.starts![r + 1] ?? b.points!.length / 2];
    for (let i = from; i < to; i++) {
      const j = i + 1 < to ? i + 1 : from;
      edges.push([b.points![i * 2]! + o.x, b.points![i * 2 + 1]! + o.z, b.points![j * 2]! + o.x, b.points![j * 2 + 1]! + o.z]);
    }
  }
}
for (const e of edges) put(stops, e);

// Flood the open ground from the streets, a metre at a time, to find what a rider can reach.
const bounds = [Infinity, Infinity, -Infinity, -Infinity];
for (const [ax, az, bx, bz] of edges as [number, number, number, number][]) {
  bounds[0] = Math.min(bounds[0]!, ax, bx);
  bounds[1] = Math.min(bounds[1]!, az, bz);
  bounds[2] = Math.max(bounds[2]!, ax, bx);
  bounds[3] = Math.max(bounds[3]!, az, bz);
}
const [left, back] = [bounds[0]! - 50, bounds[1]! - 50];
const [wide, deep] = [Math.ceil(bounds[2]! + 50 - left), Math.ceil(bounds[3]! + 50 - back)];
const [OPEN, BLOCKED, REACHED] = [0, 1, 2];
const map = new Uint8Array(wide * deep);
const cellAt = (x: number, z: number): number => {
  const [i, j] = [Math.floor(x - left), Math.floor(z - back)];
  return i > 0 && j > 0 && i < wide - 1 && j < deep - 1 ? j * wide + i : -1;
};
for (const [ax, az, bx, bz] of edges as [number, number, number, number][]) {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.25);
  for (let i = 0; i <= n; i++) {
    const k = cellAt(ax + ((bx - ax) * i) / (n || 1), az + ((bz - az) * i) / (n || 1));
    if (k >= 0) map[k] = BLOCKED;
  }
}
// The whole map has more squares to visit than an ordinary list can hold.
let queue = new Int32Array(1 << 20);
let waiting = 0;
const reach = (k: number): void => {
  if (k < 0 || map[k] !== OPEN) return;
  map[k] = REACHED;
  if (waiting === queue.length) {
    const longer = new Int32Array(queue.length * 2);
    longer.set(queue);
    queue = longer;
  }
  queue[waiting++] = k;
};
for (const [x, z] of streets) reach(cellAt(x, z));
while (waiting) {
  const k = queue[--waiting]!;
  const [i, j] = [k % wide, Math.floor(k / wide)];
  if (i < 2 || j < 2 || i > wide - 3 || j > deep - 3) continue;
  for (const step of [1, -1, wide, -wide]) reach(k + step);
}
const reachable = (x: number, z: number): boolean => {
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (map[cellAt(x + i, z + j)] === REACHED) return true;
  return false;
};

/** How many metres of `lines` have nothing from `others` close by, and where. */
function unmatched(lines: Iterable<number[]>, others: Map<string, number[][]>): { metres: number; places: Map<string, [number, number, number]> } {
  let metres = 0;
  const places = new Map<string, [number, number, number]>();
  for (const [ax, az, bx, bz] of lines as Iterable<[number, number, number, number]>) {
    const length = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(length / 2));
    for (let i = 0; i < n; i++) {
      const [x, z] = [ax + ((bx - ax) * (i + 0.5)) / n, az + ((bz - az) * (i + 0.5)) / n];
      const [cx, cz] = [Math.floor(x / CELL), Math.floor(z / CELL)];
      if (length < 0.05 || !reachable(x, z)) continue;
      let close = false;
      for (let u = cx - 1; u <= cx + 1 && !close; u++) {
        for (let v = cz - 1; v <= cz + 1 && !close; v++) {
          close = (others.get(`${u},${v}`) ?? []).some(([px, pz, qx, qz]) =>
            nearestOn({ points: [[px!, 0, pz!], [qx!, 0, qz!]] }, x, z).distance < CLOSE);
        }
      }
      if (close) continue;
      metres += length / n;
      const key = `${Math.floor(x / 40)},${Math.floor(z / 40)}`;
      const place = places.get(key) ?? [x, z, 0];
      place[2] += length / n;
      places.set(key, place);
    }
  }
  return { metres, places };
}
const where = (x: number, z: number): string => {
  const { e, n } = worldToSvy21(x, z);
  const { lat, lon } = svy21ToWgs84(e, n);
  return `${lat.toFixed(5)},${lon.toFixed(5)}`;
};
for (const [what, { metres, places }] of [
  ['stops the bike with nothing drawn', unmatched(edges, drawn)],
  ['is drawn but does not stop the bike', unmatched(outline, stops)],
] as const) {
  const worst = [...places.values()].sort((a, b) => b[2] - a[2]).slice(0, listed);
  console.log(`${Math.round(metres)} m ${what}: ${worst.map(([x, z, m]) => `${where(x, z)} (${Math.round(m)} m)`).join(', ')}`);
}

console.log(`${Math.round(ridden / 1000)} km ridden, ${problems.size} lines go through something`);
for (const { what, line, x, z } of [...problems.values()].slice(0, listed)) {
  console.log(`  ${what} at ${where(x, z)}: ${line.kind} ${line.name ?? line.id.slice(0, 8)}, level ${line.level}`);
}
