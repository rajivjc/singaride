/**
 * Builds the `sports` tiles: `node tools/sports/build.ts`. They hold the running track, the
 * pitch, the pools, the places where people do sport and sit, and the lamps. See README.md.
 */
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { KINDS, type Kind } from '../../src/modules/sports/format.ts';
import {
  CLUBHOUSE, COURTS, HALL, LONG_JUMP, MASTS, PITCH, POOL_LIST, POOL_STAND, STAND, TRACK, TRACK_WIDTH, WEST_WING, apron, corners, on, oval, type Plot, type Spot,
} from '../../src/modules/sports/layout.ts';
import { TILE_VERSION, packTile, type LayerIndex } from '../../src/world/tilefile.ts';
import { triangulate, type P } from '../buildings/shape.ts';

const OUT = join(import.meta.dirname, '../../public/tiles/sports');
/** Height of the land, of the paving on it, and of the water in the pools. The first two match tools/map. */
const LAND = 3;
const PAVED = 3.12;
const WATER = 2.95;

interface Sport { kind: 'run' | 'walk' | 'swim' | 'football'; count: number; points: number[] }

class Sheet {
  readonly position: number[] = [];
  readonly uv: number[] = [];
  readonly color: number[] = [];
  readonly index: number[] = [];

  corner(x: number, y: number, z: number, u: number, v: number, colour: readonly [number, number, number]): number {
    this.position.push(x, y, z);
    this.uv.push(u, v);
    this.color.push(...colour);
    return this.position.length / 3 - 1;
  }

  out(material: string) {
    return { material, position: new Float32Array(this.position), uv: new Float32Array(this.uv), color: new Float32Array(this.color), index: new Uint16Array(this.index) };
  }
}

class Tile {
  readonly ground = new Sheet();
  readonly water = new Sheet();
  readonly walls: number[] = [];
  readonly seats: number[] = [];
  readonly sport: Sport[] = [];
  /** x, y, z, radius of the light on the ground, and strength; then the halo's size, or 0. */
  readonly lamps: number[][] = [];
  readonly tx: number;
  readonly ty: number;

  constructor(tx: number, ty: number) {
    this.tx = tx;
    this.ty = ty;
  }

  to([e, n]: Spot): P {
    return [e - this.tx * 256, (this.ty + 1) * 256 - n];
  }

  /** A flat outline, anticlockwise on a map. `mark` gives the metres that its pattern goes by. */
  flat(kind: Kind, y: number, outline: readonly Spot[], mark: (i: number) => P): void {
    const colour = [KINDS.indexOf(kind) / 100, 0, 0] as const;
    const ring = outline.map((s) => this.to(s));
    const first = this.ground.position.length / 3;
    ring.forEach(([x, z], i) => this.ground.corner(x, y, z, ...mark(i), colour));
    for (const [a, b, c] of triangulate(ring)) {
      const [p, q, r] = [ring[a]!, ring[b]!, ring[c]!];
      // Keep every triangle facing up.
      const up = (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]) > 0;
      this.ground.index.push(first + a, first + (up ? b : c), first + (up ? c : b));
    }
  }

  /** A rectangle whose pattern goes by metres along and to the right of its middle. */
  plot(kind: Kind, y: number, p: Plot, grow = 0): void {
    const [l, w] = [p.long / 2 + grow, p.wide / 2 + grow];
    this.flat(kind, y, corners(p, grow), (i) => ([[-l, -w], [l, -w], [l, w], [-l, w]] as P[])[i]!);
  }
}

const pools = new Tile(116, 135);
const stadium = new Tile(117, 135);

// The track, as a strip of quads. `uv` is metres out from lane 1's inner edge, then metres from the finish.
{
  const [inner, outer] = [oval(0), oval(TRACK_WIDTH)];
  // `oval` starts at the end of the back straight's far side, where the northern bend begins.
  const lap = 2 * TRACK.long + 2 * Math.PI * TRACK.inner;
  const metres: number[] = [];
  let s = Math.PI * TRACK.inner + TRACK.long;
  inner.forEach((p, i) => {
    if (i) s += i === inner.length / 2 ? TRACK.long : (Math.PI * TRACK.inner) / (inner.length / 2 - 1);
    metres.push(s);
    void p;
  });
  const colour = [KINDS.indexOf('track') / 100, 0, 0] as const;
  const n = inner.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    // The finish lies where the second bend of the list begins, so the count starts again there.
    const from = metres[i]! >= lap - 1e-6 ? metres[i]! - lap : metres[i]!;
    const to = from + (metres[j]! - metres[i]! + lap * 2) % lap;
    const at = ([x, z]: P, u: number, v: number): number => stadium.ground.corner(x, LAND + 0.02, z, u, v, colour);
    // Long straights are cut up, so that lines stay straight and light stays even.
    const parts = Math.max(1, Math.round((to - from) / 12));
    for (let k = 0; k < parts; k++) {
      const [t0, t1] = [k / parts, (k + 1) / parts];
      const mix = (ring: Spot[], t: number): P => {
        const [a, b] = [stadium.to(ring[i]!), stadium.to(ring[j]!)];
        return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      };
      const [s0, s1] = [from + (to - from) * t0, from + (to - from) * t1];
      const a = at(mix(inner, t0), 0, s0);
      at(mix(outer, t0), TRACK_WIDTH, s0);
      at(mix(outer, t1), TRACK_WIDTH, s1);
      at(mix(inner, t1), 0, s1);
      stadium.ground.index.push(a, a + 1, a + 2, a, a + 2, a + 3);
    }
  }
}
stadium.flat('apron', LAND + 0.015, apron(), () => [0, 0]);
stadium.plot('pitch', LAND + 0.01, PITCH as Plot, 3.2);
stadium.plot('runway', LAND + 0.02, LONG_JUMP);
stadium.plot('sand', LAND + 0.02, { ...LONG_JUMP, middle: on(LONG_JUMP, LONG_JUMP.long / 2 + 0.75 + LONG_JUMP.pit / 2, 0), long: LONG_JUMP.pit, wide: 3 });
for (const court of COURTS) stadium.plot('court', PAVED + 0.02, court, -0.15);

for (const pool of POOL_LIST) {
  const [l, w] = [pool.long / 2, pool.wide / 2];
  const colour = [l, w, pool.lanes + (pool.depth[0] + pool.depth[1]) / 20] as const;
  const marks: P[] = [[-l, -w], [l, -w], [l, w], [-l, w]];
  const edge = corners(pool).map((s) => pools.to(s));
  const first = pools.water.position.length / 3;
  edge.forEach(([x, z], i) => pools.water.corner(x, WATER, z, ...marks[i]!, colour));
  pools.water.index.push(first, first + 2, first + 1, first, first + 3, first + 2);
  // The tiled rim, a little above the paving, and the wall from there down to the water.
  const rim = corners(pool, 0.4).map((s) => pools.to(s));
  const [coping, wall] = [[KINDS.indexOf('coping') / 100, 0, 0], [KINDS.indexOf('wall') / 100, 0, 0]] as const;
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    const long = i % 2 ? pool.wide : pool.long;
    const g = pools.ground;
    const q = ([x, z]: P, y: number, u: number, v: number, c: typeof coping | typeof wall): number => g.corner(x, y, z, u, v, c as unknown as [number, number, number]);
    const a = q(edge[i]!, PAVED + 0.03, 0, 0, coping);
    q(edge[j]!, PAVED + 0.03, long, 0, coping);
    q(rim[j]!, PAVED + 0.03, long + 0.4, 0.4, coping);
    q(rim[i]!, PAVED + 0.03, -0.4, 0.4, coping);
    // Corners run clockwise on a map: the way inwards is on their right.
    g.index.push(a, a + 1, a + 2, a, a + 2, a + 3);
    const b = q(edge[i]!, WATER - 0.05, 0, 0, wall);
    q(edge[j]!, WATER - 0.05, long, 0, wall);
    q(edge[j]!, PAVED + 0.03, long, 0.2, wall);
    q(edge[i]!, PAVED + 0.03, 0, 0.2, wall);
    g.index.push(b, b + 2, b + 1, b, b + 3, b + 2);
    pools.walls.push(...edge[i]!, ...edge[j]!, WATER - 2, PAVED + 1.2);
  }
  if (pool.lanes) {
    for (let lane = 0; lane < pool.lanes; lane++) {
      const v = (lane + 0.5 - pool.lanes / 2) * (pool.wide / pool.lanes);
      const [a, b] = [pools.to(on(pool, -l + 0.5, v)), pools.to(on(pool, l - 0.5, v))];
      const count = pool.name === 'competition' ? 1 + (lane % 2) : lane % 3 ? 0 : 1;
      if (count) pools.sport.push({ kind: 'swim', count, points: [a[0], WATER, a[1], b[0], WATER, b[1]] });
    }
  }
}

for (const [lane, kind, count] of [[1, 'run', 3], [2, 'run', 2], [3, 'run', 1], [7, 'walk', 2], [8, 'walk', 1]] as const) {
  const ring = oval((lane - 0.5) * TRACK.lane, 0.07);
  const points: number[] = [];
  ring.forEach((s, i) => {
    const next = ring[(i + 1) % ring.length]!;
    const long = Math.hypot(next[0] - s[0], next[1] - s[1]);
    const n = Math.max(1, Math.round(long / 3));
    for (let k = 0; k < n; k++) {
      const [x, z] = stadium.to([s[0] + ((next[0] - s[0]) * k) / n, s[1] + ((next[1] - s[1]) * k) / n]);
      points.push(x, LAND, z);
    }
  });
  stadium.sport.push({ kind, count, points });
}
stadium.sport.push({
  kind: 'football', count: 12,
  points: ([[-1, -1], [-1, 1], [1, 1], [1, -1]] as P[]).flatMap(([a, b]) => {
    const [x, z] = stadium.to(on(PITCH, (a * PITCH.long) / 2, (b * PITCH.wide) / 2));
    return [x, LAND, z];
  }),
});

/** People on the steps of a stand: a few groups, thicker towards the middle. `front`, `deep`, `rise` and `first` as in its landmark file. */
function watch(tile: Tile, stand: Plot, rows: { count: number; deep: number; rise: number; first: number; front: number }, groups: number, seat: (row: number, u: number) => number, clear: number[]): void {
  let seed = 7;
  const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const yaw = Math.atan2(-stand.along[1], -stand.along[0]);
  const taken = new Set<string>();
  for (let g = 0; g < groups; g++) {
    const row = 1 + Math.floor(random() * (rows.count - 2));
    const start = (random() + random() - 1) * (stand.long / 2 - 5);
    const size = 1 + Math.floor(random() * 4);
    for (let k = 0; k < size; k++) {
      const u = Math.round((start + k * 0.62) / 0.62) * 0.62;
      const key = `${row},${u.toFixed(2)}`;
      if (taken.has(key) || clear.some((c) => Math.abs(c - u) < 1)) continue;
      taken.add(key);
      const [x, z] = tile.to(on(stand, u, rows.front - row * rows.deep - 0.28));
      tile.seats.push(x, LAND + rows.first + (row + 1) * rows.rise + seat(row, u), z, yaw);
    }
  }
}
watch(pools, POOL_STAND, { count: 12, deep: 0.82, rise: 0.41, first: 1.25, front: 8.2 }, 16, () => 0.05, [-20.5, -13.8, -7, 7, 13.8, 20.5]);
watch(stadium, STAND, { count: 10, deep: 0.8, rise: 0.4, first: 1.1, front: 5.6 }, 22, (_, u) => (Math.abs(u) < 10.5 ? 0.35 : 0.05), [-28, -11.5, 0, 11.5, 28]);

// Each floodlight lights the ground it is aimed at, far from its pole.
for (const { at, height, towards } of MASTS) {
  const tile = at[0] > 30000 ? stadium : pools;
  const [x, z] = tile.to(at);
  const [tx, tz] = tile.to(towards);
  const away = Math.hypot(tx - x, tz - z);
  // The glow hangs just in front of the lamps, so that their housings don't show dark against it.
  const [nx, nz] = [(tx - x) / away, (tz - z) / away];
  for (const side of [-1.1, 1.1]) tile.lamps.push([x + nx * 1.2 - nz * side, LAND + height - 0.8, z + nz * 1.2 + nx * side, 0, 0, height > 20 ? 11 : 7]);
  if (tile === pools) tile.lamps.push([tx, LAND + 7, tz, 11, 0.9, 0]);
}
// Together they light the whole field, the track and the front of the stand.
for (const u of [-66, -33, 0, 33, 66]) {
  for (const v of Math.abs(u) > 60 ? [0] : [-31, 31]) {
    const [x, z] = stadium.to(on(TRACK as Plot, u, v));
    stadium.lamps.push([x, LAND + 9, z, 24, 1.6, 0]);
  }
}

// Lamps below the roofs: both stands, the way in, the walk along the clubhouse, and the foyers of the hall.
const under = (tile: Tile, [e, n]: Spot, top: number, radius: number, strength: number): void => {
  const [x, z] = tile.to([e, n]);
  tile.lamps.push([x, LAND + top, z, radius, strength, 0]);
};
for (const u of [-24, -8, 8, 24]) under(pools, on(POOL_STAND, u, 2), 9, 7, 0.55);
for (const u of [-36, -18, 0, 18, 36]) under(stadium, on(STAND, u, 1), 9, 8, 0.6);
for (const u of [28, 37, 46]) under(pools, on(WEST_WING, u, -6), 6, 5, 0.9);
for (const u of [-22, -10, 2, 14, 26, 38]) under(pools, on(CLUBHOUSE, u, 9), 4, 4, 0.7);
for (let i = 0; i < 12; i++) {
  const a = (i / 12) * Math.PI * 2;
  under(stadium, [HALL.middle[0] + Math.cos(a) * 25, HALL.middle[1] + Math.sin(a) * 25], 4.5, 5, 0.7);
}
for (const court of COURTS) for (const u of [-5, 5]) under(stadium, on(court, u, 0), 5, 5, 0.9);

await mkdir(OUT, { recursive: true });
const tiles = [pools, stadium];
for (const tile of tiles) {
  const meshes = [tile.ground.out('sports-ground'), ...(tile.water.index.length ? [tile.water.out('sports-pool')] : [])];
  const bytes = await packTile({
    layer: 'sports', tx: tile.tx, ty: tile.ty, meshes,
    ...(tile.walls.length ? { blockers: { walls: new Float32Array(tile.walls) } } : {}),
    data: { seats: tile.seats.map((v) => Number(v.toFixed(2))), sport: tile.sport.map((s) => ({ ...s, points: s.points.map((v) => Number(v.toFixed(2))) })), lamps: tile.lamps.map((l) => l.map((v) => Number(v.toFixed(2)))) },
  });
  await writeFile(join(OUT, `${tile.tx}_${tile.ty}.tile`), bytes);
  console.log(`${tile.tx}_${tile.ty}: ${Math.round(bytes.length / 1024)} KB, ${(tile.ground.index.length + tile.water.index.length) / 3} triangles, ${tile.seats.length / 4} seats`);
}
const index: LayerIndex = {
  layer: 'sports', version: TILE_VERSION, tiles: tiles.map((t) => `${t.tx}_${t.ty}`),
  attribution: [
    { text: '© OpenStreetMap contributors', url: 'https://www.openstreetmap.org/copyright', licence: 'ODbL 1.0' },
  ],
};
await writeFile(join(OUT, 'index.json'), `${JSON.stringify(index)}\n`);
