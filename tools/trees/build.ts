/**
 * Step 2. Plants trees on every ground tile and writes public/tiles/trees/.
 *
 *     npm run trees                         every ground tile there is
 *     npm run trees -- 113,111,127,123      only these: west,south,east,north
 *
 * `npm run dev` and `npm run build` run it when the ground, or anything else that
 * trees keep clear of, has changed.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ARCHING, ARCHING_NAME, KINDS, KIND_IDS, TRUNK_STOP, YELLOW_NAME } from '../../src/modules/trees/catalogue.ts';
import { parseTileId, tileId, tileOrigin } from '../../src/world/grid.ts';
import { slopeIn } from '../../src/world/hills.ts';
import { TILE_VERSION, packTile, unpackTile, type LayerIndex, type Tile, type TileInput } from '../../src/world/tilefile.ts';
import { obstacles } from './obstacles.ts';
import { LOOK_AHEAD, Planter, type Source } from './plant.ts';
import { readRequests } from './requests.ts';

const root = join(import.meta.dirname, '../..');
const layer = (name: string, file: string): string => join(root, 'public/tiles', name, file);
const ground = JSON.parse(await readFile(layer('ground', 'index.json'), 'utf8')) as LayerIndex;

const [west, south, east, north] = (process.argv[2] ?? '0,0,999,999').split(',').map(Number) as [number, number, number, number];
const within = (id: string, margin: number): boolean => {
  const { tx, ty } = parseTileId(id);
  return tx >= west - margin && tx <= east + margin && ty >= south - margin && ty <= north + margin;
};

const features = <T>(folder: string, id: string): T[] => {
  const path = join(root, 'data', folder, `${id}.json`);
  return existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as T[]) : [];
};

/** Layers with things that trees must miss. A new one is found by itself. Road paint is no obstacle, and may be in the making just now. */
const others = readdirSync(join(root, 'public/tiles')).filter((name) => !['ground', 'trees', 'massing', 'markings'].includes(name));
const read = async (path: string): Promise<Tile> => {
  const tile = await unpackTile(new Uint8Array(await readFile(path)).buffer);
  // Only what the planter needs, to keep memory low over a large area.
  tile.meshes = [];
  return tile;
};

const sources = new Map<string, Source>();
await Promise.all(ground.tiles.filter((id) => within(id, LOOK_AHEAD + 1)).map(async (id) => {
  const tile = await read(layer('ground', `${id}.tile`));
  tile.blockers = undefined;
  const around = await Promise.all(others.map((name) => layer(name, `${id}.tile`)).filter(existsSync).map(read));
  const { tx, ty } = parseTileId(id);
  const slope = await slopeIn(tx, ty);
  sources.set(id, {
    ground: tile, buildings: features('map/buildings', id), areas: features('trees/areas', id), trees: features('map/trees', id),
    around: obstacles(tile, around), hill: slope ? (x, z) => slope.ground(x, z) : undefined,
  });
}));

const planter = new Planter((tx, ty) => sources.get(tileId(tx, ty)), readRequests(root));
const totals = new Map<string, number>();
let bytes = 0;
await mkdir(layer('trees', ''), { recursive: true });

for (const id of ground.tiles.filter((t) => within(t, 0))) {
  const { tx, ty } = parseTileId(id);
  const origin = tileOrigin(tx, ty);
  const trees = planter.plants(tx, ty);
  const plants = [...trees, ...trees.filter((p) => p.paved).map((p) => ({ ...p, kind: 'treePit' as const, scale: 1, yellow: false }))];
  const path = layer('trees', `${id}.tile`);
  if (!plants.length) {
    await rm(path, { force: true });
    continue;
  }
  const tile: TileInput = { layer: 'trees', tx, ty, instances: [] };
  const trunks: number[] = [];
  for (const kind of KIND_IDS) {
    const { name, trunk } = KINDS[kind];
    const copies = plants.filter((p) => p.kind === kind);
    if (!copies.length) continue;
    totals.set(kind, (totals.get(kind) ?? 0) + copies.length);
    const looks = new Map<string, typeof copies>();
    for (const p of copies) {
      const model = name + (p.arching ? ARCHING_NAME : '') + (p.yellow ? YELLOW_NAME : '');
      looks.set(model, [...(looks.get(model) ?? []), p]);
    }
    for (const [model, some] of [...looks].sort(([a], [b]) => a.length - b.length)) {
      tile.instances!.push({
        model,
        transform: { values: some.flatMap((p) => [p.x - origin.x, p.y, p.z - origin.z, p.yaw, p.scale]), type: 'i16', scale: 1 / 64 },
      });
    }
    if (trunk) for (const p of copies) trunks.push(p.x - origin.x, p.z - origin.z, trunk * p.scale * (p.arching ? ARCHING[kind]!.wide : 1), p.y - 0.5, p.y + TRUNK_STOP);
  }
  tile.blockers = { circles: new Float32Array(trunks) };
  const packed = await packTile(tile);
  bytes += packed.length;
  await writeFile(path, packed);
}

const tiles = (await readdir(layer('trees', ''))).filter((f) => f.endsWith('.tile')).map((f) => f.slice(0, -5));
// Trees go where the ground tiles are, so they need the same credits.
const index: LayerIndex = {
  layer: 'trees', version: TILE_VERSION, tiles: tiles.sort(),
  attribution: ground.attribution,
};
await writeFile(layer('trees', 'index.json'), `${JSON.stringify(index)}\n`);
console.log([...totals].map(([k, n]) => `${k} ${n}`).join(', '));
console.log(`${tiles.length} tiles, ${(bytes / 1024).toFixed(0)} KB written`);
