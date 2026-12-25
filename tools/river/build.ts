/**
 * Builds the river's tiles from the ground tiles:
 *
 *     npm run river
 *
 * See tools/river/README.md.
 */
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { TILE_SIZE, tileId, tileOrigin, worldToTile } from '../../src/world/grid.ts';
import { TILE_VERSION, packTile, type LayerIndex, type TileInput } from '../../src/world/tilefile.ts';
import { CLARKE_QUAY, SHELTERS } from '../buildings/landmarks/river-quays.ts';
import { bridges } from './bridges.ts';
import { Buildings } from './buildings.ts';
import { clarkeQuay } from './clarke.ts';
import { boatQuay, festoons, type Taken } from './dining.ts';
import { ROOT, River } from './ground.ts';
import { Pen } from '../../src/modules/river/pen.ts';
import type { Scene } from './scene.ts';
import { findBanks, landings, shore, type Gaps } from './shore.ts';

const river = new River();
await river.load();
const scene: Scene = { river, far: new Pen(), near: new Pen(), walls: [], posts: [], copies: [], moored: [], seats: [] };
const buildings = new Buildings([...SHELTERS, ...Object.values(CLARKE_QUAY)]);
await buildings.load();
const banks = findBanks(river);
const gaps: Gaps = new Map();
const taken: Taken[] = [];
bridges(scene);
clarkeQuay(scene, banks, gaps, buildings, CLARKE_QUAY, taken);
boatQuay(scene, [...SHELTERS, CLARKE_QUAY.kiosk].map((id) => buildings.outline(id)), banks, landings(banks), buildings, taken);
festoons(scene, banks, taken);
shore(scene, banks, gaps);
console.log(`${banks.length} banks, ${Math.round(banks.reduce((sum, b) => sum + b.length, 0))} m`);

/** Sorts things into the tile they stand in, with positions counted from its corner. */
function sorted<T>(things: T[], where: (t: T) => [number, number], write: (t: T, x: number, z: number) => number[]): Map<string, number[]> {
  const out = new Map<string, number[]>();
  for (const t of things) {
    const { tx, ty } = worldToTile(...where(t));
    const o = tileOrigin(tx, ty);
    const key = tileId(tx, ty);
    out.set(key, [...(out.get(key) ?? []), ...write(t, o.x, o.z)]);
  }
  return out;
}

const walls = sorted(scene.walls, ([a, b]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], ([a, b, y0, y1], x, z) => [a[0] - x, a[1] - z, b[0] - x, b[1] - z, y0, y1]);
const posts = sorted(scene.posts, ([x, z]) => [x, z], ([px, pz, r, y0, y1], x, z) => [px - x, pz - z, r, y0, y1]);
const seats = sorted(scene.seats, ({ at }) => [at[0], at[2]], ({ at, yaw }, x, z) => [at[0] - x, at[1], at[2] - z, yaw].map((v) => Math.round(v * 100) / 100));
const models = [...new Set(scene.copies.map((c) => c.model))].sort();
const copies = models.map((model) => ({
  model,
  tiles: sorted(scene.copies.filter((c) => c.model === model), ({ at }) => [at[0], at[2]], ({ at, yaw, scale }, x, z) => [at[0] - x, at[1], at[2] - z, yaw, scale]),
}));

const moored = sorted(scene.moored, ({ at }) => [at[0], at[2]], ({ at, yaw }, x, z) => [at[0] - x, at[1], at[2] - z, yaw, 1]);

const { attribution } = JSON.parse(await readFile(join(ROOT, 'public/tiles/ground/index.json'), 'utf8')) as LayerIndex;
const save = async (layer: string, tiles: Map<string, Omit<TileInput, 'layer' | 'tx' | 'ty'>>): Promise<void> => {
  const folder = join(ROOT, 'public/tiles', layer);
  await mkdir(folder, { recursive: true });
  for (const old of await readdir(folder)) if (old.endsWith('.tile')) await rm(join(folder, old));
  let total = 0;
  const sizes: string[] = [];
  for (const [id, content] of [...tiles].sort(([a], [b]) => a.localeCompare(b))) {
    const [tx, ty] = id.split('_').map(Number) as [number, number];
    const bytes = await packTile({ layer, tx, ty, ...content });
    await writeFile(join(folder, `${id}.tile`), bytes);
    total += bytes.length;
    sizes.push(`${id} ${Math.round(bytes.length / 1024)} KB`);
  }
  const index: LayerIndex = { layer, version: TILE_VERSION, tiles: [...tiles.keys()].sort(), attribution };
  await writeFile(join(folder, 'index.json'), `${JSON.stringify(index)}\n`);
  console.log(`${layer}: ${Math.round(total / 1024)} KB. ${sizes.join(', ')}`);
};

const ids = (...maps: Map<string, unknown>[]): string[] => [...new Set(maps.flatMap((m) => [...m.keys()]))];
const farMeshes = scene.far.tiles();
await save('river', new Map(ids(farMeshes, walls, posts, moored).map((id) => [id, {
  meshes: farMeshes.has(id) ? [farMeshes.get(id)!] : [],
  ...(moored.has(id) ? { instances: [{ model: 'quay-bumboat', transform: new Float32Array(moored.get(id)!) }] } : {}),
  blockers: { walls: new Float32Array(walls.get(id) ?? []), circles: new Float32Array(posts.get(id) ?? []) },
}])));
const nearMeshes = scene.near.tiles();
await save('river-details', new Map(ids(nearMeshes, seats, ...copies.map((c) => c.tiles)).map((id) => [id, {
  meshes: nearMeshes.has(id) ? [nearMeshes.get(id)!] : [],
  instances: copies.filter((c) => c.tiles.has(id)).map((c) => ({ model: c.model, transform: new Float32Array(c.tiles.get(id)!) })),
  data: { seats: seats.get(id) ?? [] },
}])));
console.log(`${Math.round(scene.far.triangles / 1000)}k triangles far, ${Math.round(scene.near.triangles / 1000)}k near, ${scene.seats.length} seats, tile ${TILE_SIZE} m`);
