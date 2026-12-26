/**
 * Step 2. Sets every lane on the road surface, parks vehicles, and writes
 * public/tiles/traffic/. Run lanes.py first. See README.md.
 */
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { KINDS, outline, type KindName, type PathRow, type TrafficData, type Turn } from '../../src/modules/traffic/catalogue.ts';
import { unpackFront } from '../../src/modules/fronts/format.ts';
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
/** On a shophouse street nearly every space is taken, as photos from 2022 and 2023 show. Other quiet streets have few parked cars or none. */
const FULL = { shops: 0.95, elsewhere: 0.3 };
/** LTA's kerb and the edge of the road in the ground tiles differ by up to this much, and pillars of shophouses may stand in between. */
const LOOSE = 1.6;
const RANKS = ['living_street', 'unclassified', 'residential', 'tertiary', 'secondary', 'primary', 'trunk', 'motorway'];

/** Points along lines, to ask whether any is near. */
class Grid {
  private static readonly CELL = 8;
  private readonly cells = new Map<string, { x: number; z: number; h: number }[]>();

  addLine(ax: number, az: number, bx: number, bz: number): void {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az)));
    const h = Math.atan2(bx - ax, az - bz);
    for (let s = 0; s <= n; s++) {
      const [x, z] = [ax + ((bx - ax) * s) / n, az + ((bz - az) * s) / n];
      const key = `${Math.floor(x / Grid.CELL)},${Math.floor(z / Grid.CELL)}`;
      const cell = this.cells.get(key);
      if (cell) cell.push({ x, z, h });
      else this.cells.set(key, [{ x, z, h }]);
    }
  }

  /** With `across`, only counts lines that cross this heading. */
  within(x: number, z: number, r: number, across?: number): boolean {
    for (let cx = Math.floor((x - r) / Grid.CELL); cx <= Math.floor((x + r) / Grid.CELL); cx++) {
      for (let cz = Math.floor((z - r) / Grid.CELL); cz <= Math.floor((z + r) / Grid.CELL); cz++) {
        for (const q of this.cells.get(`${cx},${cz}`) ?? []) {
          if (Math.hypot(q.x - x, q.z - z) < r && (across === undefined || Math.abs(Math.sin(q.h - across)) > 0.5)) return true;
        }
      }
    }
    return false;
  }
}

const ground = new GroundIndex();
const index = JSON.parse(await readFile(join(GROUND, 'index.json'), 'utf8')) as LayerIndex;
/** Middles of footpaths, crossings, cycle paths and service roads. Parked vehicles keep clear of them where they cross a road. */
const ways = new Grid();
/** Middles of the roads that carry traffic. */
const roads = new Grid();
type Piece = [ax: number, ay: number, az: number, bx: number, by: number, bz: number];
const footpaths: Piece[] = [];
for (const id of index.tiles) {
  const tile = await unpackTile(new Uint8Array(await readFile(join(GROUND, `${id}.tile`))).buffer);
  ground.add({ ...tile, meshes: [] });
  const o = tileOrigin(tile.tx, tile.ty);
  for (const line of (tile.data as { lines?: { kind: string; class: string; points: number[] }[] } | undefined)?.lines ?? []) {
    const into = line.kind === 'road' && RANKS.includes(line.class) ? roads : ways;
    const p = line.points;
    for (let i = 3; i < p.length; i += 3) {
      const piece: Piece = [p[i - 3]! + o.x, p[i - 2]!, p[i - 1]! + o.z, p[i]! + o.x, p[i + 1]!, p[i + 2]! + o.z];
      if (line.kind === 'footpath') footpaths.push(piece);
      else into.addLine(piece[0], piece[2], piece[3], piece[5]);
    }
  }
}
/**
 * Where the pavement is the covered walkway inside the shophouses, the map draws the footpath
 * on the road beside them. Nobody needs that line kept clear: riders have the road.
 */
function alongInRoad([ax, ay, az, bx, by, bz]: Piece): boolean {
  const heading = Math.atan2(bx - ax, az - bz);
  return [0.1, 0.3, 0.5, 0.7, 0.9].every((t) => {
    const [x, y, z] = [ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t];
    return ground.groundAt(x, z, y + 0.3)?.surface.name === 'road' && roads.within(x, z, 9, heading + Math.PI / 2);
  });
}
for (const piece of footpaths) if (!alongInRoad(piece)) ways.addLine(piece[0], piece[2], piece[3], piece[5]);
/** The middle of each shophouse's front wall, and the way it faces. */
const shops: { x: number; z: number; nx: number; nz: number }[] = [];
const DETAILS = join(ROOT, 'public/tiles/building-details');
for (const f of await readdir(DETAILS)) {
  if (!f.endsWith('.tile')) continue;
  const tile = await unpackTile(new Uint8Array(await readFile(join(DETAILS, f))).buffer);
  const o = tileOrigin(tile.tx, tile.ty);
  for (const row of (tile.data as { fronts?: number[][] } | undefined)?.fronts ?? []) {
    const { x, z, yaw } = unpackFront(row);
    shops.push({ x: x + o.x, z: z + o.z, nx: Math.sin(yaw), nz: Math.cos(yaw) });
  }
}
/** Whether shophouses line the road at this spot, on either side. */
const amongShops = (x: number, z: number): boolean => shops.some((s) => {
  const [dx, dz] = [x - s.x, z - s.z];
  const away = Math.hypot(dx, dz);
  return away < 16 && dx * s.nx + dz * s.nz > away * 0.6;
});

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

// --- what stands in the way ---
const solid = new BlockerIndex();
const houses = new BlockerIndex();
for (const layer of ['street', 'buildings']) {
  const folder = join(ROOT, 'public/tiles', layer);
  for (const f of await readdir(folder)) {
    if (!f.endsWith('.tile')) continue;
    const tile = await unpackTile(new Uint8Array(await readFile(join(folder, f))).buffer);
    solid.add(tile);
    if (layer === 'buildings') houses.add(tile);
  }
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

const built = new Set(index.tiles);
const atEdge = (x: number, z: number): boolean => [[8, 0], [-8, 0], [0, 8], [0, -8]].some(([dx, dz]) => {
  const { tx, ty } = worldToTile(x + dx!, z + dz!);
  return !built.has(tileId(tx, ty));
});
/** Metres from a point to the nearest wall of a building, less than nothing inside one. Looks no further than `FAR`. */
const FAR = 2.5;
function wallAway(x: number, z: number, y: number): number {
  let least = FAR;
  // Hoarding closes off the edge of the map, and traffic comes and goes there.
  if (atEdge(x, z)) return least;
  for (const b of houses.near(x, z, FAR)) {
    if (b.bottom > y + 1.8 || b.top < y + 0.4) continue;
    if (b.kind === 'circle') least = Math.min(least, Math.hypot(b.x - x, b.z - z) - b.radius);
    else if (b.kind === 'wall') least = Math.min(least, toLine(x, z, b.ax, b.az, b.bx, b.bz));
    else {
      const p = b.points;
      let inside = false;
      let d = FAR;
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        const [ax, az, bx, bz] = [p[i]!, p[i + 1]!, p[j]!, p[j + 1]!];
        d = Math.min(d, toLine(x, z, ax, az, bx, bz));
        if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
      }
      least = Math.min(least, inside ? -d : d);
    }
  }
  return least;
}

// --- buildings on the road ---
/** Drivers keep the middle of their vehicle this far from a wall. */
const SIDE = 1.3;
/** A lane bends round a wall by no more than this, or it would run into the next lane. The only lane of a road may bend further. */
const BEND = { beside: 0.9, alone: 2.4 };
/** A lane through a building stays open if closing it would close more than this many metres of other lanes. Then the building has to give way. */
const WORTH = 480;
/** Metres over which a lane bends out and back. */
const EASE = 12;
/** Moves lanes a little sideways past walls that reach into the road. */
function bend(p: Point[], most: number): void {
  const along = [0];
  for (let i = 1; i < p.length; i++) along.push(along[i - 1]! + Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![2] - p[i - 1]![2]));
  const total = along[along.length - 1]!;
  const side = p.map((_, i) => {
    const [a, b] = [p[Math.max(0, i - 1)]!, p[Math.min(p.length - 1, i + 1)]!];
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
    return [-(b[2] - a[2]) / l, (b[0] - a[0]) / l] as const;
  });
  const wish = p.map(([x, y, z], i) => {
    const now = wallAway(x, z, y);
    if (now >= SIDE) return 0;
    let best = { d: now, by: 0 };
    for (let by = 0.1; by <= most + 0.01; by += 0.1) {
      for (const s of [by, -by]) {
        const d = wallAway(x + side[i]![0] * s, z + side[i]![1] * s, y);
        if (d > best.d + 0.05) best = { d, by: s };
      }
      if (best.d >= SIDE) break;
    }
    return best.by;
  });
  if (wish.every((w) => w === 0)) return;
  // The ends stay where they are, because other lanes start and end there.
  const shift = p.map((_, i) => {
    let [left, right] = [0, 0];
    wish.forEach((w, j) => {
      const ease = Math.max(0, 1 - Math.abs(along[i]! - along[j]!) / EASE);
      const part = w * ease * ease * (3 - 2 * ease);
      left = Math.min(left, part);
      right = Math.max(right, part);
    });
    const end = Math.min(1, Math.min(along[i]!, total - along[i]!) / 6);
    return (left + right) * end * end * (3 - 2 * end);
  });
  p.forEach((q, i) => {
    q[0] += side[i]![0] * shift[i]!;
    q[2] += side[i]![1] * shift[i]!;
  });
}
/** Metres of a path on which a car would go through a wall. */
function throughWalls(p: Point[]): number {
  let sum = 0;
  for (let i = 1; i < p.length; i++) {
    const [a, b] = [p[i - 1]!, p[i]!];
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const n = Math.max(1, Math.ceil(l * 2));
    for (let k = 0; k < n; k++) {
      const [x, y, z] = [0, 1, 2].map((c) => a[c]! + ((b[c]! - a[c]!) * k) / n) as Point;
      if (wallAway(x, z, y) < 0.5) sum += l / n;
    }
  }
  return sum;
}
/** Takes out paths that a building stands on, and lanes that lead nowhere without them. */
function closeBlocked(): void {
  const walled = new Set<number>();
  const lanesOn = new Map<number, number>();
  for (const p of paths) if (!p.turn) lanesOn.set(p.road, (lanesOn.get(p.road) ?? 0) + 1);
  paths.forEach((p, i) => {
    bend(p.p, !p.turn && lanesOn.get(p.road) === 1 ? BEND.alone : BEND.beside);
    if (throughWalls(p.p) > 1) walled.add(i);
  });
  const from = new Map<number, number[]>();
  paths.forEach((p, i) => p.next.forEach((n) => from.set(n, [...(from.get(n) ?? []), i])));
  const metres = (which: Iterable<number>): number => [...which].reduce((sum, i) => {
    const { p } = paths[i]!;
    return sum + p.slice(1).reduce((s, q, k) => s + Math.hypot(q[0] - p[k]![0], q[2] - p[k]![2]), 0);
  }, 0);
  const gone = new Set<number>();
  const left: string[] = [];
  for (const i of walled) {
    if (gone.has(i)) continue;
    // Lanes that lead only to a closed one are closed as well.
    const more = new Set([i]);
    for (const j of more) {
      for (const k of from.get(j) ?? []) if (!gone.has(k) && !paths[k]!.next.some((n) => !gone.has(n) && !more.has(n))) more.add(k);
    }
    if (metres(more) - metres([i]) <= WORTH) for (const j of more) gone.add(j);
    else {
      const q = paths[i]!.p.find(([x, y, z]) => wallAway(x, z, y) < 0.5) ?? paths[i]!.p[0]!;
      left.push(`${paths[i]!.cls} ${q[0].toFixed(0)},${q[2].toFixed(0)} (${metres(more).toFixed(0)} m)`);
    }
  }
  console.log(`buildings stand on ${walled.size} lanes and turns; ${gone.size} closed, ${(metres(gone) / 1000).toFixed(1)} km`);
  if (left.length) console.log(`still open, because too many lanes lead there: ${left.join('; ')}`);
  const id = new Map<number, number>();
  paths.forEach((_, i) => { if (!gone.has(i)) id.set(i, id.size); });
  const keep = (list: number[]): number[] => list.flatMap((n) => id.get(n) ?? []);
  const open = paths.filter((_, i) => id.has(i));
  for (const p of open) [p.next, p.cross] = [keep(p.next), keep(p.cross)];
  paths.splice(0, paths.length, ...open);
}
closeBlocked();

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
    // The bike also needs room to swing out before the vehicle and back in after it.
    const reach = s + Math.sign(s) * 1.5;
    if (solidWithin(v.x + fx * reach - fz * line, v.z + fz * reach + fx * line, y, 0.7)) return false;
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
    if (lanes.within(px, pz, width / 2 + 1.2) || ways.within(px, pz, width / 2 + 0.9, heading)) return false;
    // Riders follow the map's footpath and road lines too. A bike has to fit past.
    if (ways.within(px, pz, width / 2 + 0.6) || roads.within(px, pz, width / 2 + 0.6)) return false;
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
/** How far into the road from LTA's kerb a vehicle's near side has to stand to be on the road and clear of pillars all along, or null. */
function kerbGap(x: number, z: number, y: number, h: number, into: 1 | -1, length: number, width: number): number | null {
  const place = (s: number, d: number): [number, number] => [x + Math.sin(h) * s + Math.cos(h) * into * d, z - Math.cos(h) * s + Math.sin(h) * into * d];
  const parts = [0, 0.25, 0.5, 0.75, 1];
  // Where there is road behind the kerb line too, a lane or driveway comes out here.
  if (parts.filter((t) => ground.groundAt(...place(length * t, -1.3), y + 0.3)?.surface.name === 'road').length > 1) return null;
  for (let d = 0; d <= LOOSE; d += 0.1) {
    if (parts.every((t) => ground.groundAt(...place(length * t, d), y + 0.3)?.surface.name === 'road')
      && !parts.some((t) => solidWithin(...place(length * t, d + 0.12 + width / 2), y, width / 2 + 0.1))) return d;
  }
  return null;
}

for (const kerb of parking) {
  const { edge, side, one } = kerb;
  const along = [0];
  for (let i = 1; i < edge.length; i++) along.push(along[i - 1]! + Math.hypot(edge[i]![0] - edge[i - 1]![0], edge[i]![1] - edge[i - 1]![1]));
  const total = along[along.length - 1]!;
  const spot = (s: number): Point => {
    let i = 0;
    while (i < edge.length - 2 && along[i + 1]! < s) i++;
    const t = (s - along[i]!) / Math.max(0.01, along[i + 1]! - along[i]!);
    return [0, 1, 2].map((c) => edge[i]![c]! + (edge[i + 1]![c]! - edge[i]![c]!) * t) as Point;
  };
  // Into the road is to the right of a left-hand kerb.
  const into = side === 0 ? 1 : -1;
  for (let s = 1; s < total - 3; ) {
    const [x, z, y] = spot(s);
    const lined = amongShops(x, z);
    if (dice(x, z, 1) > (lined ? FULL.shops : FULL.elsewhere)) {
      s += lined ? 4.5 : 2.5;
      continue;
    }
    const motorbikes = dice(x, z, 2) < (lined ? 0.06 : 0.1);
    const kind = pick(dice(x, z));
    const { length, width } = KINDS[kind];
    const [ex, ez] = spot(Math.min(total, s + (motorbikes ? 3.8 : length)));
    const h = Math.atan2(ex - x, z - ez);
    // Kerbs have small steps in them. Nobody parks along those.
    const [[ax, az], [bx, bz]] = [spot(Math.max(0, s - 5)), spot(Math.min(total, s + length + 5))];
    if (Math.abs(Math.sin(h - Math.atan2(bx - ax, az - bz))) > 0.15) {
      s += 1;
      continue;
    }
    if (motorbikes) {
      let stood = 0;
      const gap = kerbGap(x, z, y, h, into, 3.8, 2);
      for (let m = 0; m < 4 && gap !== null; m++) {
        const [mx, mz] = [x + Math.sin(h) * (m + 0.45) * 0.95, z - Math.cos(h) * (m + 0.45) * 0.95];
        const out = gap + 1.12;
        if (park('bike', mx + Math.cos(h) * into * out, mz + Math.sin(h) * into * out, y, h - (Math.PI / 2) * into + (dice(mx, mz) - 0.5) * 0.3, dice(mx, mz, 3), 0)) stood++;
      }
      s += stood ? 4.6 : 1;
      continue;
    }
    const heading = side === 1 && !one ? h + Math.PI : h;
    const gap = kerbGap(x, z, y, h, into, length, width);
    const out = (gap ?? 0) + width / 2 + 0.12 + dice(x, z, 4) * 0.12;
    const [cx, cz] = [x + (Math.sin(h) * length) / 2, z - (Math.cos(h) * length) / 2];
    const parked = gap !== null
      && park(kind, cx + Math.cos(h) * into * out, cz + Math.sin(h) * into * out, y, heading + (dice(x, z, 5) - 0.5) * 0.03, dice(x, z, 6), side === 1 && !one ? 1 : into);
    s += parked ? length + 0.6 + dice(x, z, 7) * 0.7 : 1;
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
