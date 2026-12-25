/**
 * Lays a clipped hedge along the middle strip of a road, where photos show one,
 * or a deep bed, or either with trees in it.
 *
 *   node tools/trees/middle.ts "Middle Road"            # list the strips there are
 *   node tools/trees/middle.ts "Middle Road" 1,2,4      # write a hedge on these
 *   node tools/trees/middle.ts "Fullerton Road" 1,2=hedge+seaApple/12 3=deepBed+rain/15
 *                                                       # and trees, so many metres apart
 *
 * Writes data/trees/placed/<street>-middle.json. The strips are found from the
 * drawn road, so run it again when the kerbs of that road have changed.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { KINDS, type KindId } from '../../src/modules/trees/catalogue.ts';
import { parseTileId, tileOrigin, worldToSvy21 } from '../../src/world/grid.ts';
import { BlockerIndex } from '../../src/world/blockers.ts';
import { GroundIndex } from '../../src/world/ground.ts';
import { unpackTile, type LayerIndex } from '../../src/world/tilefile.ts';

const root = join(import.meta.dirname, '../..');
const ground = (file: string): string => join(root, 'public/tiles/ground', file);
/** Metres from the middle of one side's lanes in which to look for the strip. */
const REACH = 16;
const FINE = 0.1;
const CELL = 8;
/** A strip has a kerb on both sides, and leaves in between. */
const [NARROWEST, WIDEST] = [0.55, 4];
/** Wide strips have two rows. */
const TWO_ROWS = 1.75;
/** A deep bed needs this much, or it is a hedge there. */
const DEEP = 2.1;
/** The model is this long. */
const LENGTH = 1.9;

interface Line { kind: string; level: number; oneway?: boolean; name?: string; points: number[] }
interface Spot { x: number; z: number; wide: number; dx: number; dz: number }

const [street, ...chosen] = process.argv.slice(2);
if (!street) throw new Error('Which street?');

const { tiles } = JSON.parse(readFileSync(ground('index.json'), 'utf8')) as LayerIndex;
const cells = new Map<string, number[][]>();
/** Railings, lamp posts and signs, which trunks must miss. */
const things = new BlockerIndex();
/** To see where a bridge passes over. */
const decks = new GroundIndex();
const lines: { a: [number, number]; b: [number, number] }[] = [];
for (const id of tiles) {
  const tile = await unpackTile(new Uint8Array(await readFile(ground(`${id}.tile`))).buffer);
  decks.add(tile);
  for (const layer of ['street', 'transit']) {
    const path = join(root, 'public/tiles', layer, `${id}.tile`);
    if (!existsSync(path)) continue;
    const other = await unpackTile(new Uint8Array(await readFile(path)).buffer);
    things.add(other);
    decks.add(other);
  }
  const { tx, ty } = parseTileId(id);
  const o = tileOrigin(tx, ty);
  for (const { kind, level, oneway, name, points: p } of (tile.data?.lines ?? []) as Line[]) {
    if (kind !== 'road' || level !== 0 || !oneway || name !== street) continue;
    for (let i = 0; i + 5 < p.length; i += 3) lines.push({ a: [p[i]! + o.x, p[i + 2]! + o.z], b: [p[i + 3]! + o.x, p[i + 5]! + o.z] });
  }
  for (const { material, position, index } of tile.meshes ?? []) {
    if (material !== 'road' || !index) continue;
    for (let i = 0; i < index.length; i += 3) {
      const corners = [0, 1, 2].flatMap((k) => [position[index[i + k]! * 3]! + o.x, position[index[i + k]! * 3 + 2]! + o.z]);
      const [xs, zs] = [0, 1].map((k) => [corners[k]!, corners[k + 2]!, corners[k + 4]!].map((v) => Math.floor(v / CELL)));
      for (let x = Math.min(...xs!); x <= Math.max(...xs!); x++) {
        for (let z = Math.min(...zs!); z <= Math.max(...zs!); z++) {
          const key = `${x},${z}`;
          cells.set(key, [...(cells.get(key) ?? []), corners]);
        }
      }
    }
  }
}
if (!lines.length) throw new Error(`No one-way sides of a road called ${street} on the map`);

const isRoad = (x: number, z: number): boolean => (cells.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) ?? []).some((c) => {
  const side = (i: number, j: number): number => (c[j]! - c[i]!) * (z - c[i + 1]!) - (c[j + 1]! - c[i + 1]!) * (x - c[i]!);
  const s = [side(0, 2), side(2, 4), side(4, 0)];
  return s.every((v) => v >= 0) || s.every((v) => v <= 0);
});

// Traffic keeps left, so the strip is on the right. One direction is enough to find it.
const [first] = lines;
const heading = [first!.b[0] - first!.a[0], first!.b[1] - first!.a[1]];
const along = lines
  .filter(({ a, b }) => (b[0] - a[0]) * heading[0]! + (b[1] - a[1]) * heading[1]! > 0)
  .sort((p, q) => (p.a[0] - q.a[0]) * heading[0]! + (p.a[1] - q.a[1]) * heading[1]!);
const strips: Spot[][] = [];
for (const { a, b } of along) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [dx, dz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  for (let t = 0; t < length; t += 0.5) {
    const [x, z] = [a[0] + dx * t, a[1] + dz * t];
    let from = -1;
    for (let d = 1; d < REACH; d += FINE) {
      const road = isRoad(x - dz * d, z + dx * d);
      if (!road && from < 0) from = d;
      if (!road || from < 0) continue;
      const wide = d - from;
      if (wide >= NARROWEST && wide <= WIDEST) {
        const spot = { x: x - (dz * (from + d)) / 2, z: z + (dx * (from + d)) / 2, wide, dx, dz };
        const last = strips.at(-1)?.at(-1);
        if (last && Math.hypot(spot.x - last.x, spot.z - last.z) < 3) strips.at(-1)!.push(spot);
        else strips.push([spot]);
        break;
      }
      from = -1;
    }
  }
}
/** Metres from a point to the nearest thing. */
const clear = (x: number, z: number): number => Math.min(...things.near(x, z, 3).map((b) => {
  if (b.kind === 'circle') return Math.hypot(x - b.x, z - b.z) - b.radius;
  if (b.kind !== 'wall') return 0;
  const [dx, dz] = [b.bx - b.ax, b.bz - b.az];
  const t = Math.min(1, Math.max(0, ((x - b.ax) * dx + (z - b.az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - b.ax - dx * t, z - b.az - dz * t);
}));
const bridged = (x: number, z: number): boolean =>
  [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]].some(([i, j]) => decks.groundAt(x + i!, z + j!, Infinity)?.deck);
/** Where a trunk fits beside the railing, at one of these spots along the strip. */
const besideThings = (spots: Spot[], trunk: number): { x: number; z: number } | undefined => {
  for (const p of spots) {
    const most = p.wide / 2 - trunk - 0.1;
    for (const off of [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.2, -1.2, 1.5, -1.5]) {
      const at = { x: p.x - p.dz * off, z: p.z + p.dx * off };
      if (Math.abs(off) <= most && clear(at.x, at.z) > trunk + 0.35 && !bridged(at.x, at.z)) return at;
    }
  }
  return undefined;
};
const long = strips.filter((s) => s.length > 20);
const svy = ({ x, z }: { x: number; z: number }): [number, number] => {
  const { e, n } = worldToSvy21(x, z);
  return [Math.round(e * 10) / 10, Math.round(n * 10) / 10];
};
long.forEach((s, i) => {
  const wide = s.map((p) => p.wide);
  console.log(`${i + 1}: ${svy(s[0]!).join(', ')} to ${svy(s.at(-1)!).join(', ')}, ${s.length / 2} m long, ${Math.min(...wide).toFixed(1)} to ${Math.max(...wide).toFixed(1)} m wide`);
});

if (chosen.length) {
  /** Plants of one kind that point the same way, by compass direction. */
  const rows = new Map<string, { kind: KindId; heading?: number; at: [number, number][] }>();
  const plant = (kind: KindId, spot: { x: number; z: number }, heading?: number): void => {
    const key = `${kind} ${heading}`;
    if (!rows.has(key)) rows.set(key, { kind, heading, at: [] });
    rows.get(key)!.at.push(svy(spot));
  };
  for (const group of chosen) {
    const [numbers, planting = 'hedge'] = group.split('=');
    const [bed, trees] = planting.split('+') as [KindId, string | undefined];
    const [tree, apart] = (trees?.split('/') ?? []) as [KindId?, string?];
    for (const kind of [bed, ...(tree ? [tree] : [])]) if (!(kind in KINDS)) throw new Error(`There is no plant called ${kind}`);
    if (tree && !(Number(apart) > 0)) throw new Error(`How far apart are the trees? Write ${tree}/12, for example`);
    for (const k of numbers!.split(',')) {
      const strip = long[Number(k) - 1];
      if (!strip) throw new Error(`There is no strip ${k}`);
      // The ends stay low, so that drivers can see past them.
      let last: Spot | undefined;
      for (const p of strip.slice(4, -4)) {
        if (last && Math.hypot(p.x - last.x, p.z - last.z) < LENGTH) continue;
        last = p;
        const kind = bed === 'deepBed' && p.wide < DEEP ? 'hedge' : bed;
        const compass = Math.round((Math.atan2(p.dx, -p.dz) * 180) / Math.PI);
        for (const off of kind === 'hedge' && p.wide > TWO_ROWS ? [-0.42, 0.42] : [0]) plant(kind, { x: p.x - p.dz * off, z: p.z + p.dx * off }, compass);
      }
      if (tree) {
        for (let i = 12; i < strip.length - 12; i += Number(apart) * 2) {
          const spot = besideThings([0, 2, -2, 4, -4, 6, -6].flatMap((k) => strip[i + k] ?? []), KINDS[tree].trunk);
          if (spot) plant(tree, spot);
        }
      }
    }
  }
  const folder = join(root, 'data/trees/placed');
  mkdirSync(folder, { recursive: true });
  const file = `${street.toLowerCase().replace(/[^a-z]+/g, '-')}-middle.json`;
  const entries = [...rows.values()].map((row) => JSON.stringify({ name: `${KINDS[row.kind].trunk ? 'Trees' : row.kind === 'hedge' ? 'Hedge' : 'Bed'} in the middle of ${street}`, ...row }));
  writeFileSync(join(folder, file), `[\n${entries.join(',\n')}\n]\n`);
  console.log(`${[...rows.values()].flatMap(({ at }) => at).length} plants in data/trees/placed/${file}`);
}
