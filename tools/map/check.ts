/**
 * Rides every road and path in the built tiles, using the same ground and
 * blocker lookups as the app, and reports where a bike would drop, jump or
 * hit something:
 *
 *   node tools/map/check.ts [--list 20]
 */
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { Blocker } from '../../src/core/module.ts';
import { BlockerIndex } from '../../src/world/blockers.ts';
import { parseTileId, svy21ToWgs84, tileOrigin, worldToSvy21 } from '../../src/world/grid.ts';
import { GroundIndex, HEIGHT_SAMPLES } from '../../src/world/ground.ts';
import { unpackTile, type Tile } from '../../src/world/tilefile.ts';

interface Line {
  id: string;
  kind: string;
  class: string;
  name?: string;
  level: number;
  points: number[];
}

const STEP = 1;
// Just under the step that stops the bike (0.3 m).
const MAX_JUMP = 0.28;
const layers = join(import.meta.dirname, '../../public/tiles');
const folder = join(layers, 'ground');
const listAt = process.argv.indexOf('--list');
const listed = listAt > 0 ? Number(process.argv[listAt + 1]) : 12;

const ground = new GroundIndex();
const blockers = new BlockerIndex();
const tiles = new Map<string, Tile>();
for (const file of (await readdir(folder)).filter((f) => f.endsWith('.tile'))) {
  const tile = await unpackTile(new Uint8Array(await readFile(join(folder, file))).buffer);
  tiles.set(file.slice(0, -5), tile);
  ground.add(tile);
  blockers.add(tile);
}

// Other layers bring decks of their own, and what stops the bike at buildings and landmarks.
for (const layer of await readdir(layers)) {
  if (layer === 'ground' || !existsSync(join(layers, layer, 'index.json'))) continue;
  for (const file of (await readdir(join(layers, layer))).filter((f) => f.endsWith('.tile'))) {
    const tile = await unpackTile(new Uint8Array(await readFile(join(layers, layer, file))).buffer);
    ground.add(tile);
    blockers.add(tile);
  }
}
if (!existsSync(join(layers, 'buildings'))) console.log('No building tiles, so nothing checks for roads blocked by buildings.');

/** Whether the move from a to b crosses a blocker's outline at handlebar height. */
function hits(b: Blocker, ax: number, az: number, bx: number, bz: number, y: number): boolean {
  if (b.kind === 'circle' || b.bottom > y + 1.6 || b.top < y + 0.3) return false;
  const crosses = (cx: number, cz: number, dx: number, dz: number): boolean => {
    const side = (px: number, pz: number, qx: number, qz: number, rx: number, rz: number): number =>
      Math.sign((qx - px) * (rz - pz) - (qz - pz) * (rx - px));
    return side(ax, az, bx, bz, cx, cz) * side(ax, az, bx, bz, dx, dz) < 0 &&
      side(cx, cz, dx, dz, ax, az) * side(cx, cz, dx, dz, bx, bz) < 0;
  };
  if (b.kind === 'wall') return crosses(b.ax, b.az, b.bx, b.bz);
  const p = b.points;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if (crosses(p[j]!, p[j + 1]!, p[i]!, p[i + 1]!)) return true;
  }
  return false;
}

interface Problem {
  what: string;
  line: Line;
  x: number;
  z: number;
  detail: string;
}
const problems: Problem[] = [];
const ridden = new Map<string, number>();

for (const tile of tiles.values()) {
  const o = tileOrigin(tile.tx, tile.ty);
  for (const line of (tile.data?.lines ?? []) as Line[]) {
    if (line.kind === 'steps') continue;
    const p = line.points;
    let last: { x: number; z: number; y: number } | null = null;
    // One report of each kind per line is enough.
    const seen = new Set<string>();
    const report = (what: string, x: number, z: number, detail: string): void => {
      if (seen.has(what)) return;
      seen.add(what);
      problems.push({ what, line, x, z, detail });
    };
    for (let i = 0; i + 5 < p.length; i += 3) {
      const [ax, ay, az, bx, by, bz] = p.slice(i, i + 6) as [number, number, number, number, number, number];
      const length = Math.hypot(bx - ax, bz - az);
      const steps = Math.max(1, Math.ceil(length / STEP));
      ridden.set(line.kind, (ridden.get(line.kind) ?? 0) + length);
      for (let s = 0; s < steps; s++) {
        const t = (s + 0.5) / steps;
        const x = o.x + ax + (bx - ax) * t;
        const z = o.z + az + (bz - az) * t;
        const expected = ay + (by - ay) * t;
        const hit = ground.groundAt(x, z, last?.y ?? expected);
        if (!hit) {
          report('no ground', x, z, '');
          last = null;
          continue;
        }
        if (!hit.surface.rideable) report('in the water', x, z, '');
        if (Math.abs(hit.height - expected) > MAX_JUMP) report('wrong height', x, z, `${hit.height.toFixed(2)} not ${expected.toFixed(2)}`);
        if (last) {
          const { x: px, z: pz, y } = last;
          if (Math.abs(hit.height - y) > MAX_JUMP) report('jump', x, z, `${y.toFixed(2)} to ${hit.height.toFixed(2)}`);
          const wall = blockers.near(x, z, 2).find((b) => hits(b, px, pz, x, z, hit.height));
          if (wall) report('blocked', x, z, `${wall.kind} ${wall.bottom.toFixed(1)} to ${wall.top.toFixed(1)}`);
        }
        last = { x, z, y: hit.height };
      }
    }
  }
}

// Neighbours must share their edge heights exactly.
let seams = 0;
const n = HEIGHT_SAMPLES;
for (const [id, tile] of tiles) {
  const { tx, ty } = parseTileId(id);
  const east = tiles.get(`${tx + 1}_${ty}`)?.ground;
  const south = tiles.get(`${tx}_${ty - 1}`)?.ground;
  for (let k = 0; k < n; k++) {
    if (east && east.height[k * n] !== tile.ground!.height[k * n + n - 1]) seams++;
    if (south && south.height[k] !== tile.ground!.height[(n - 1) * n + k]) seams++;
  }
}

for (const [kind, metres] of ridden) {
  const bad = problems.filter((p) => p.line.kind === kind);
  const lines = new Set(bad.map((p) => p.line)).size;
  console.log(`${kind.padEnd(10)} ${(metres / 1000).toFixed(1).padStart(6)} km  ${lines} lines with problems`);
}
const kinds = new Map<string, number>();
for (const p of problems) kinds.set(p.what, (kinds.get(p.what) ?? 0) + 1);
console.log([...kinds].map(([k, v]) => `${k}: ${v}`).join(', ') || 'No problems');
console.log(`Edge heights that differ between neighbours: ${seams}`);
for (const p of problems.sort((a, b) => Number(b.line.kind === 'road') - Number(a.line.kind === 'road')).slice(0, listed)) {
  const { e, n } = worldToSvy21(p.x, p.z);
  const { lat, lon } = svy21ToWgs84(e, n);
  console.log(`  ${p.what} (${p.detail}) on ${p.line.class} ${p.line.name ?? ''} level ${p.line.level} at ${lat.toFixed(5)},${lon.toFixed(5)}`);
}
