/**
 * Step 2. Sets every lane on the road surface, parks vehicles, and writes
 * public/tiles/traffic/. Run lanes.py first. See README.md.
 */
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { KINDS, outline, type KindName, type PathRow, type TrafficData, type Turn } from '../../src/modules/traffic/catalogue.ts';
import { overlap } from '../../src/modules/traffic/sim.ts';
import { tileId, tileOrigin, worldToTile } from '../../src/world/grid.ts';
import { BlockerIndex } from '../../src/world/blockers.ts';
import { GroundIndex } from '../../src/world/ground.ts';
import { TILE_VERSION, packTile, unpackTile, type LayerIndex } from '../../src/world/tilefile.ts';

const ROOT = join(import.meta.dirname, '../..');
const GROUND = join(ROOT, 'public/tiles/ground');
const OUT = join(ROOT, 'public/tiles/traffic');
type Point = [number, number, number];
interface Path {
  p: Point[]; next: number[]; k: number; n: number; road: number; v: number; w: number; bus: 0 | 1;
  cls: string; turn: Turn; cross: number[]; stops: number[];
}
interface Kerb { road: number; side: 0 | 1; one: boolean; edge: Point[] }
const { paths, parking } = JSON.parse(await readFile(join(ROOT, '.cache/traffic/lanes.json'), 'utf8')) as { paths: Path[]; parking: Kerb[] };
const RANKS = ['living_street', 'unclassified', 'residential', 'tertiary', 'secondary', 'primary', 'trunk', 'motorway'];

/** Points along lines, to ask whether any is near. */
class Grid {
  private static readonly CELL = 8;
  private readonly cells = new Map<string, { x: number; z: number }[]>();

  addLine(ax: number, az: number, bx: number, bz: number): void {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az)));
    for (let s = 0; s <= n; s++) {
      const [x, z] = [ax + ((bx - ax) * s) / n, az + ((bz - az) * s) / n];
      const key = `${Math.floor(x / Grid.CELL)},${Math.floor(z / Grid.CELL)}`;
      const cell = this.cells.get(key);
      if (cell) cell.push({ x, z });
      else this.cells.set(key, [{ x, z }]);
    }
  }

  within(x: number, z: number, r: number): boolean {
    for (let cx = Math.floor((x - r) / Grid.CELL); cx <= Math.floor((x + r) / Grid.CELL); cx++) {
      for (let cz = Math.floor((z - r) / Grid.CELL); cz <= Math.floor((z + r) / Grid.CELL); cz++) {
        for (const q of this.cells.get(`${cx},${cz}`) ?? []) if (Math.hypot(q.x - x, q.z - z) < r) return true;
      }
    }
    return false;
  }
}

const ground = new GroundIndex();
const index = JSON.parse(await readFile(join(GROUND, 'index.json'), 'utf8')) as LayerIndex;
/** Middles of footpaths, crossings, cycle paths and service roads, which parked vehicles keep clear of. */
const ways = new Grid();
/** Middles of the roads that carry traffic. */
const roads = new Grid();
for (const id of index.tiles) {
  const tile = await unpackTile(new Uint8Array(await readFile(join(GROUND, `${id}.tile`))).buffer);
  ground.add({ ...tile, meshes: [] });
  const o = tileOrigin(tile.tx, tile.ty);
  for (const line of (tile.data as { lines?: { kind: string; class: string; points: number[] }[] } | undefined)?.lines ?? []) {
    const into = line.kind === 'road' && RANKS.includes(line.class) ? roads : ways;
    const p = line.points;
    for (let i = 3; i < p.length; i += 3) into.addLine(p[i - 3]! + o.x, p[i - 1]! + o.z, p[i]! + o.x, p[i + 2]! + o.z);
  }
}

const cm = (v: number): number => Math.round(v * 100) / 100;
/** Repeatable, 0 to 1. */
const dice = (a: number, b: number, salt = 0): number => {
  const h = Math.sin(a * 12.9898 + b * 78.233 + salt * 37.719) * 43758.5453;
  return h - Math.floor(h);
};

// --- heights ---
let offRoad = 0;
let points = 0;
const off = new Map<string, number>();
for (const p of paths) {
  for (const q of p.p) {
    // Look a little above the map's own height, so a bridge overhead isn't taken for the road.
    const hit = ground.groundAt(q[0], q[2], q[1] + 0.3);
    points++;
    if (hit && Math.abs(hit.height - q[1]) < 1.6) q[1] = hit.height - hit.surface.rise;
    if (hit && hit.surface.name !== 'road') {
      offRoad++;
      const key = `${p.cls} ${hit.surface.name}${hit.deck ? ' deck' : ''}`;
      off.set(key, (off.get(key) ?? 0) + 1);
    }
  }
}
console.log(`${points} lane points, ${((offRoad / points) * 100).toFixed(1)}% not on a road surface`, [...off].sort((a, b) => b[1] - a[1]).slice(0, 6));

/** Leaves out points that a straight line passes within 4 cm of. */
function thin(p: Point[]): Point[] {
  const out = [p[0]!];
  for (let a = 0; a < p.length - 1; ) {
    let b = a + 1;
    for (let c = a + 2; c < p.length && c - a < 40; c++) {
      const [u, v] = [p[a]!, p[c]!];
      const d = [v[0] - u[0], v[1] - u[1], v[2] - u[2]] as const;
      const l2 = d[0] ** 2 + d[1] ** 2 + d[2] ** 2;
      const fits = p.slice(a + 1, c).every((q) => {
        const t = ((q[0] - u[0]) * d[0] + (q[1] - u[1]) * d[1] + (q[2] - u[2]) * d[2]) / l2;
        return Math.hypot(u[0] + d[0] * t - q[0], u[1] + d[1] * t - q[1], u[2] + d[2] * t - q[2]) < 0.04;
      });
      if (!fits) break;
      b = c;
    }
    out.push(p[b]!);
    a = b;
  }
  return out;
}

const tiles = new Map<string, TrafficData & { rings: number[]; heights: number[] }>();
const at = (x: number, z: number) => {
  const { tx, ty } = worldToTile(x, z);
  const id = tileId(tx, ty);
  let t = tiles.get(id);
  if (!t) tiles.set(id, (t = { paths: [], parked: [], rings: [], heights: [] }));
  return { t, o: tileOrigin(tx, ty) };
};

// --- lanes ---
const lanes = new Grid();
for (const p of paths) {
  for (let i = 1; i < p.p.length; i++) lanes.addLine(p.p[i - 1]![0], p.p[i - 1]![2], p.p[i]![0], p.p[i]![2]);
}
paths.forEach((p, id) => {
  const mid = p.p[p.p.length >> 1]!;
  const { t, o } = at(mid[0], mid[2]);
  const row: PathRow = {
    id, p: thin(p.p).flatMap(([x, y, z]) => [cm(x - o.x), cm(y), cm(z - o.z)]),
    next: p.next, turn: p.turn, road: p.road, k: p.k, n: p.n, v: p.v, w: p.w, bus: p.bus,
    rank: RANKS.indexOf(p.cls), cross: p.cross, stops: p.stops,
  };
  t.paths!.push(row);
});

// --- parked vehicles ---
const solid = new BlockerIndex();
for (const layer of ['street', 'buildings']) {
  const folder = join(ROOT, 'public/tiles', layer);
  for (const f of await readdir(folder)) if (f.endsWith('.tile')) solid.add(await unpackTile(new Uint8Array(await readFile(join(folder, f))).buffer));
}
const toLine = (x: number, z: number, ax: number, az: number, bx: number, bz: number): number => {
  const [dx, dz] = [bx - ax, bz - az];
  const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(ax + dx * t - x, az + dz * t - z);
};
/** Does a wall, post or building stand within `r` metres? */
function solidWithin(x: number, z: number, y: number, r: number): boolean {
  return solid.near(x, z, r).some((b) => {
    if (b.bottom > y + 1.8 || b.top < y + 0.25) return false;
    if (b.kind === 'circle') return Math.hypot(b.x - x, b.z - z) < b.radius + r;
    if (b.kind === 'wall') return toLine(x, z, b.ax, b.az, b.bx, b.bz) < r;
    const p = b.points;
    let inside = false;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
      const [ax, az, bx, bz] = [p[i]!, p[i + 1]!, p[j]!, p[j + 1]!];
      if (toLine(x, z, ax, az, bx, bz) < r) return true;
      if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
    }
    return inside;
  });
}

type Parked = { x: number; z: number; heading: number; length: number; width: number };
const taken: Parked[] = [];
const counts: Record<string, number> = {};
/** Metres of open road a bike needs beside a parked vehicle. */
const PASS = 2.4;

/** Is there room to ride past on the side away from the kerb, whatever is parked across the street? */
function roomBeside(v: Parked, y: number, into: 1 | -1): boolean {
  const [fx, fz] = [Math.sin(v.heading), -Math.cos(v.heading)];
  for (const s of [-v.length / 2, 0, v.length / 2]) {
    const line = into * (v.width / 2 + 1.2);
    if (solidWithin(v.x + fx * s - fz * line, v.z + fz * s + fx * line, y, 0.7)) return false;
    for (let r = 0.2; r <= PASS; r += 0.2) {
      const out = into * (v.width / 2 + r);
      const [px, pz] = [v.x + fx * s - fz * out, v.z + fz * s + fx * out];
      if (ground.groundAt(px, pz, y + 0.3)?.surface.name !== 'road') return false;
      if (taken.some((t) => overlap({ x: px, z: pz, heading: 0 }, { length: 0, width: 0 }, t, 0))) return false;
    }
  }
  return true;
}

/** Puts a vehicle down without asking whether it fits. */
function put(kind: KindName | 'bike', v: Parked, y: number, seed: number): void {
  const { x, z, heading } = v;
  taken.push(v);
  const ring = outline(x, z, heading, v.length, v.width);
  const height = ground.groundAt(x, z, y + 0.3)!.height;
  const { t, o } = at(x, z);
  t.parked!.push([cm(x - o.x), cm(height), cm(z - o.z), Math.round(heading * 1000) / 1000, kind, Math.floor(seed * 1e6)]);
  for (let i = 0; i < 8; i += 2) t.rings.push(ring[i]! - o.x, ring[i + 1]! - o.z);
  t.heights.push(height - 0.3, height + KINDS[kind === 'bike' ? 'motorbike' : kind].height * (kind === 'bike' ? 0.65 : 1));
  counts[kind] = (counts[kind] ?? 0) + 1;
}

/**
 * Parks a vehicle if it fits: on the road, clear of every lane, path and
 * neighbour. `into` is the side of the vehicle that the open road is on.
 */
function park(kind: KindName | 'bike', x: number, z: number, y: number, heading: number, seed: number, into: 1 | -1 | 0): boolean {
  const { length, width } = KINDS[kind === 'bike' ? 'motorbike' : kind];
  const v = { x, z, heading, length, width };
  const ring = outline(x, z, heading, length, width);
  for (let i = 0; i < 8; i += 2) {
    const hit = ground.groundAt(ring[i]!, ring[i + 1]!, y + 0.3);
    if (!hit || hit.surface.name !== 'road') return false;
  }
  for (const s of [-0.5, -0.25, 0, 0.25, 0.5]) {
    const [px, pz] = [x + Math.sin(heading) * length * s, z - Math.cos(heading) * length * s];
    if (solidWithin(px, pz, y, width / 2 + 0.1)) return false;
    if (lanes.within(px, pz, width / 2 + 1) || ways.within(px, pz, width / 2 + 0.9) || roads.within(px, pz, width / 2 + 0.7)) return false;
  }
  if (taken.some((t) => overlap(v, v, t, kind === 'bike' ? 0.1 : 0.4))) return false;
  if (into && !roomBeside(v, y, into)) return false;
  put(kind, v, y, seed);
  return true;
}

// Vehicles that people placed by hand: kind, world x and z, and heading.
for (const [kind, x, z, heading] of JSON.parse(await readFile(join(import.meta.dirname, 'places.json'), 'utf8')) as [KindName | 'bike', number, number, number][]) {
  const { length, width } = KINDS[kind === 'bike' ? 'motorbike' : kind];
  put(kind, { x, z, heading, length, width }, 3.5, dice(x, z));
}

const CHOICE: [KindName, number][] = [['saloon', 0.3], ['suv', 0.24], ['hatch', 0.16], ['mpv', 0.14], ['van', 0.1], ['lorry', 0.06]];
const pick = (r: number): KindName => {
  for (const [kind, share] of CHOICE) if ((r -= share) < 0) return kind;
  return 'saloon';
};
for (const kerb of parking) {
  const { edge, side, one } = kerb;
  const along = [0];
  for (let i = 1; i < edge.length; i++) along.push(along[i - 1]! + Math.hypot(edge[i]![0] - edge[i - 1]![0], edge[i]![1] - edge[i - 1]![1]));
  let i = 0;
  for (let s = 3; s < along[along.length - 1]! - 3; ) {
    while (along[i + 1]! < s) i++;
    const [a, b] = [edge[i]!, edge[i + 1]!];
    const t = (s - along[i]!) / Math.max(0.01, along[i + 1]! - along[i]!);
    const [x, z, y] = [0, 1, 2].map((c) => a[c]! + (b[c]! - a[c]!) * t) as Point;
    const h = Math.atan2(b[0] - a[0], a[1] - b[1]);
    const seed = dice(x, z);
    // Into the road is to the right of a left-hand kerb.
    const into = side === 0 ? 1 : -1;
    const heading = side === 1 && !one ? h + Math.PI : h;
    if (dice(x, z, 1) > 0.72) {
      s += 2.5;
      continue;
    }
    if (dice(x, z, 2) < 0.1) {
      for (let m = 0; m < 4; m++) {
        const [mx, mz] = [x + Math.sin(h) * m * 0.95, z - Math.cos(h) * m * 0.95];
        park('bike', mx + Math.cos(h) * into * 1.1, mz + Math.sin(h) * into * 1.1, y, h - (Math.PI / 2) * into + (dice(mx, mz) - 0.5) * 0.3, dice(mx, mz, 3), 0);
      }
      s += 4.6;
      continue;
    }
    const kind = pick(seed);
    const out = KINDS[kind].width / 2 + 0.18 + dice(x, z, 4) * 0.12;
    const half = KINDS[kind].length / 2;
    const [cx, cz] = [x + Math.sin(h) * half, z - Math.cos(h) * half];
    park(kind, cx + Math.cos(h) * into * out, cz + Math.sin(h) * into * out, y, heading + (dice(x, z, 5) - 0.5) * 0.03, dice(x, z, 6), side === 1 && !one ? 1 : into);
    s += KINDS[kind].length + 0.7 + dice(x, z, 7) * 0.7;
  }
}

// Taxis wait at LTA's taxi stands, nose to tail beside the kerb.
let stands = 0;
for (const id of index.tiles) {
  const file = join(ROOT, 'data/street', `${id}.json`);
  if (!existsSync(file)) continue;
  const { taxis = [] } = JSON.parse(readFileSync(file, 'utf8')) as { taxis?: [number, number, string, number][] };
  const [tx, ty] = id.split('_').map(Number) as [number, number];
  const o = tileOrigin(tx, ty);
  for (const [lx, lz, type, lots] of taxis) {
    if (type !== 'TSTAND') continue;
    const [x, z] = [lx + o.x, lz + o.z];
    let best: { d: number; h: number } | null = null;
    for (const p of paths) {
      if (p.turn || p.k > 0) continue;
      for (let i = 1; i < p.p.length; i++) {
        const [a, b] = [p.p[i - 1]!, p.p[i]!];
        const l = Math.hypot(b[0] - a[0], b[2] - a[2]);
        const t = Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (z - a[2]) * (b[2] - a[2])) / (l * l)));
        const d = Math.hypot(a[0] + (b[0] - a[0]) * t - x, a[2] + (b[2] - a[2]) * t - z);
        if (d < 14 && (!best || d < best.d)) best = { d, h: Math.atan2(b[0] - a[0], a[2] - b[2]) };
      }
    }
    if (!best) continue;
    const [fx, fz] = [Math.sin(best.h), -Math.cos(best.h)];
    let placed = 0;
    // The stand may be marked on the kerb, so try a few distances from it.
    for (let lot = 0; lot < Math.min(lots, 4); lot++) {
      for (const side of [0, 1, 2, 3, 4, -1, -2]) {
        const [px, pz] = [x - fx * lot * 5.3 - fz * side, z - fz * lot * 5.3 + fx * side];
        const y = ground.groundAt(px, pz, 3.5)?.height ?? 3;
        if (dice(px, pz, 8) < 0.85 && park('taxi', px, pz, y, best.h, dice(px, pz, 9), 0)) {
          placed++;
          break;
        }
      }
    }
    if (placed) stands++;
  }
}
console.log('parked', counts, 'at', stands, 'taxi stands too');

// --- files ---
await mkdir(OUT, { recursive: true });
let bytes = 0;
let largest = 0;
for (const [id, { paths: rows, parked, rings, heights }] of tiles) {
  const [tx, ty] = id.split('_').map(Number) as [number, number];
  const packed = await packTile({
    layer: 'traffic', tx, ty, data: { paths: rows, parked },
    blockers: { points: new Float32Array(rings), starts: new Uint16Array(heights.map((_, i) => i * 2).filter((v) => v < heights.length * 2 && v % 4 === 0)), heights: new Float32Array(heights) },
  });
  bytes += packed.length;
  largest = Math.max(largest, packed.length);
  await writeFile(join(OUT, `${id}.tile`), packed);
}
for (const f of await readdir(OUT)) if (f.endsWith('.tile') && !tiles.has(f.slice(0, -5))) await rm(join(OUT, f));
const out: LayerIndex = {
  layer: 'traffic', version: TILE_VERSION, tiles: [...tiles.keys()].sort(),
  attribution: [
    { text: 'Contains information on lane markings from LTA DataMall, accessed on 23 December 2026', url: 'https://data.gov.sg/open-data-licence', licence: 'Singapore Open Data Licence 1.0' },
    ...index.attribution,
  ],
};
await writeFile(join(OUT, 'index.json'), `${JSON.stringify(out)}\n`);
console.log(`${tiles.size} tiles, ${(bytes / 1024).toFixed(0)} KB, largest ${(largest / 1024).toFixed(0)} KB`);
