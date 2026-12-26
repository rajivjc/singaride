/**
 * Plants the islands under a flyover, where photos show shrubs to the kerb and slender trees
 * under the deck. The usual rules leave them as bare lawn, since trees there need care.
 *
 *   node tools/trees/flyover.ts "Telok Blangah Road" 24750 27540 27230 28340
 *                               # a name, then west, south, east and north in SVY21 metres
 *
 * In PLANTED the ground shows paving on islands that are beds in photos. Plants go there too,
 * away from the paths across them.
 *
 * Writes data/trees/placed/<name>-flyover.json. Build the buildings first, because the columns
 * are among them, and run it again when the ground there changes.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { KINDS, type KindId } from '../../src/modules/trees/catalogue.ts';
import { BlockerIndex } from '../../src/world/blockers.ts';
import { parseTileId, svy21ToWorld, tileOrigin, worldToSvy21 } from '../../src/world/grid.ts';
import { GroundIndex } from '../../src/world/ground.ts';
import { unpackTile, type LayerIndex } from '../../src/world/tilefile.ts';
import type { Line } from './plant.ts';
import { readRequests } from './requests.ts';

const root = join(import.meta.dirname, '../..');
const [name, ...box] = process.argv.slice(2);
const [west, south, east, north] = box.map(Number);
if (!name || box.length !== 4 || box.some((v) => !Number.isFinite(Number(v)))) throw new Error('Give a name, then west, south, east and north in metres');

/** Metres beyond the edge of the deck that still get plants. */
const BESIDE = 5;
/** Shrubs are only planted this near a kerb. Behind them nobody sees the soil. */
const FRONT = 4.5;
const SOFT = new Set(['land', 'grass']);
/** West, south, east and north. */
const PLANTED = [[26530, 27545, 26690, 27600], [26440, 27498, 26492, 27526]] as const;

const { tiles } = JSON.parse(readFileSync(join(root, 'public/tiles/ground/index.json'), 'utf8')) as LayerIndex;
const things = new BlockerIndex();
const land = new GroundIndex();
/** Pieces of road and path as x, height, z twice. A few run where the ground shows only grass. */
const ways: number[][] = [];
for (const id of tiles) {
  const { tx, ty } = parseTileId(id);
  if (tx * 256 > east! + 20 || tx * 256 + 256 < west! - 20 || ty * 256 > north! + 20 || ty * 256 + 256 < south! - 20) continue;
  for (const layer of ['ground', 'street', 'transit', 'buildings']) {
    const path = join(root, 'public/tiles', layer, `${id}.tile`);
    if (!existsSync(path)) continue;
    const tile = await unpackTile(new Uint8Array(await readFile(path)).buffer);
    if (layer !== 'buildings') land.add(tile);
    if (layer !== 'ground') things.add(tile);
    else {
      const o = tileOrigin(tx, ty);
      for (const { points: p } of (tile.data?.lines ?? []) as Line[]) for (let i = 0; i + 5 < p.length; i += 3) {
        ways.push([o.x + p[i]!, p[i + 1]!, o.z + p[i + 2]!, o.x + p[i + 3]!, p[i + 4]!, o.z + p[i + 5]!]);
      }
    }
  }
}

const GROUND = -100;
const bare = readRequests(root).clearings.filter((c) => c.mappedToo).map((c) => c.ring);
const inside = (x: number, z: number, ring: number[]): boolean => {
  let odd = false;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const [ax, az, bx, bz] = [ring[j]!, ring[j + 1]!, ring[i]!, ring[i + 1]!];
    if (az > z !== bz > z && x < ax + ((bx - ax) * (z - az)) / (bz - az)) odd = !odd;
  }
  return odd;
};
const soft = (x: number, z: number): boolean => {
  const hit = land.groundAt(x, z, GROUND);
  if (!hit || hit.deck) return false;
  if (SOFT.has(hit.surface.name)) return true;
  if (hit.surface.name !== 'footpath' && hit.surface.name !== 'plaza') return false;
  const { e, n } = worldToSvy21(x, z);
  return PLANTED.some(([w, s, far, up]) => e > w && e < far && n > s && n < up) && !near(x, z, 1.9);
};
/** Whether a road or path of the map runs within so many metres, at the height of the ground. */
const near = (x: number, z: number, by: number): boolean => ways.some(([ax, ay, az, bx, by2, bz]) => {
  const [dx, dz] = [bx! - ax!, bz! - az!];
  const t = Math.min(1, Math.max(0, ((x - ax!) * dx + (z - az!) * dz) / (dx * dx + dz * dz || 1)));
  if (Math.hypot(x - ax! - dx * t, z - az! - dz * t) > by) return false;
  return Math.abs(ay! + (by2! - ay!) * t - (land.groundAt(x, z, GROUND)?.height ?? 0)) < 2.5;
});
const road = (x: number, z: number): boolean => land.groundAt(x, z, GROUND)?.surface.name === 'road';
/** Metres of air above the soil, up to the lowest deck. */
const headroom = (x: number, z: number): number => {
  const from = land.groundAt(x, z, GROUND)?.height;
  if (from === undefined) return Infinity;
  for (let up = 0.5; up < 20; up += 0.5) {
    const hit = land.groundAt(x, z, from + up);
    if (hit?.deck) return hit.height - 1.2 - from;
  }
  return Infinity;
};
const AROUND = Array.from({ length: 12 }, (_, i): [number, number] => [Math.cos((i * Math.PI) / 6), Math.sin((i * Math.PI) / 6)]);
const all = (x: number, z: number, r: number, test: (x: number, z: number) => boolean): boolean => AROUND.every(([i, j]) => test(x + i * r, z + j * r));
const clear = (x: number, z: number): number => Math.min(9, ...things.near(x, z, 4).map((b) => {
  if (b.kind === 'circle') return Math.hypot(x - b.x, z - b.z) - b.radius;
  if (b.kind !== 'wall') return 0;
  const [dx, dz] = [b.bx - b.ax, b.bz - b.az];
  const t = Math.min(1, Math.max(0, ((x - b.ax) * dx + (z - b.az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - b.ax - dx * t, z - b.az - dz * t);
}));
/** Whether someone riding along the middle of a road or path here would hit a trunk. */
const inTheWay = (x: number, z: number): boolean => near(x, z, 1.2);
const hash = (x: number, z: number, n: number): number => {
  const s = Math.sin(x * 12.9898 + z * 78.233 + n * 37.719) * 43758.5453;
  return s - Math.floor(s);
};

const rows = new Map<string, { kind: KindId; scale: number; at: [number, number][] }>();
const trunks: [number, number][] = [];
/** Steps of a tenth keep the file short. */
function plant(kind: KindId, scale: number, x: number, z: number): void {
  const size = Math.round(scale * 10) / 10;
  const key = `${kind} ${size}`;
  if (!rows.has(key)) rows.set(key, { kind, scale: size, at: [] });
  const { e, n } = worldToSvy21(x, z);
  rows.get(key)!.at.push([Math.round(e * 10) / 10, Math.round(n * 10) / 10]);
}

function each(step: number, seed: number, visit: (x: number, z: number, chance: number) => void): void {
  for (let e = Math.ceil(west! / step) * step; e < east!; e += step) {
    for (let n = Math.ceil(south! / step) * step; n < north!; n += step) {
      const at = svy21ToWorld(e + (hash(e, n, seed) - 0.5) * step * 0.7, n + (hash(e, n, seed + 1) - 0.5) * step * 0.7);
      if (!soft(at.x, at.z) || bare.some((ring) => inside(at.x, at.z, ring))) continue;
      const covered = [0, BESIDE].some((r) => AROUND.some(([i, j]) => land.groundAt(at.x + i * r, at.z + j * r, Infinity)?.deck));
      if (covered) visit(at.x, at.z, hash(e, n, seed + 2));
    }
  }
}

// Slender trees first, as tall as the deck lets them grow.
each(4, 1, (x, z, chance) => {
  const air = Math.min(headroom(x, z), ...AROUND.map(([i, j]) => headroom(x + i * 2, z + j * 2)));
  const kind: KindId = chance < 0.08 ? 'travellers' : 'seaApple';
  const scale = Math.min((air - 0.4) / KINDS[kind].height, 0.5 + chance * 0.25);
  if (scale < 0.38 || !all(x, z, 1.4, soft) || clear(x, z) < 1.2) return;
  if (inTheWay(x, z)) return;
  if (trunks.some(([a, b]) => Math.hypot(a - x, b - z) < 5)) return;
  // Leaves may reach over the kerb, but not down to a rider.
  if (KINDS[kind].clearance * scale < 2.2 && !all(x, z, KINDS[kind].crown * scale * 0.8, soft)) return;
  trunks.push([x, z]);
  plant(kind, scale, x, z);
});
each(1.8, 11, (x, z, chance) => {
  const scale = 0.8 + chance * 0.7;
  if (headroom(x, z) < 1.8 || clear(x, z) < 0.3 || !all(x, z, 0.5 + scale * 0.55, soft)) return;
  if (![2, 3.2, FRONT].some((r) => AROUND.some(([i, j]) => road(x + i * r, z + j * r)))) return;
  plant('shrub', scale, x, z);
});

const file = `${name.toLowerCase().replace(/[^a-z]+/g, '-')}-flyover.json`;
writeFileSync(join(root, 'data/trees/placed', file), `[\n${[...rows.values()].map((r) => JSON.stringify({ name: `Under the flyover on ${name}`, ...r })).join(',\n')}\n]\n`);
console.log(`${trunks.length} trees and ${[...rows.values()].filter((r) => r.kind === 'shrub').flatMap((r) => r.at).length} shrubs in data/trees/placed/${file}`);
