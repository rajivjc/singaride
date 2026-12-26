/**
 * Builds the overhead bridges and station entrances:
 *
 *     npm run transit
 *
 * See tools/transit/README.md.
 */
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { TILE_VERSION, packTile, type LayerIndex, type TileInput } from '../../src/world/tilefile.ts';
import { bridge, type Plan } from './bridges.ts';
import { entrance, type Entrance } from './entrances.ts';
import { Ground, ROOT, world } from './ground.ts';
import { Outlines } from './outlines.ts';
import { planting, type Planted } from './planting.ts';
import { Scene } from './scene.ts';

const ground = await new Ground().load();
const outlines = await new Outlines().load();
const scene = new Scene(ground);

const read = async <T>(name: string): Promise<T> => JSON.parse(await readFile(join(ROOT, 'data/transit', name), 'utf8')) as T;
const plans = (await read<Plan[]>('plan.json')).filter((p) => !p.hidden);
for (const plan of plans) {
  const { columns, span } = bridge(scene, outlines, plan);
  if (span > 34) console.log(`  ${plan.id}: ${columns} columns, longest span ${span.toFixed(0)} m`);
}
console.log(`${plans.length} bridges`);
const entrances = await read<Entrance[]>('entrances.json');
for (const e of entrances) entrance(scene, e);
console.log(`${entrances.length} station entrances`);
// Planters on bridges that are landmarks. The plants lean to the right of the line, over the edge.
for (const { line: [from, to], soil, plants } of await read<{ line: [[number, number], [number, number]]; soil: number; plants: Planted }[]>('planters.json')) {
  const [a, b] = [world(...from), world(...to)];
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  planting(scene, [a[0], soil, a[1]], [b[0], soil, b[1]], [-(b[1] - a[1]) / length, (b[0] - a[0]) / length], plants);
}

const attribution: LayerIndex['attribution'] = [
  { text: 'Contains information on pedestrian bridges and train stations from LTA DataMall, accessed on 23 December 2026', url: 'https://data.gov.sg/open-data-licence', licence: 'Singapore Open Data Licence 1.0' },
  ...ground.attribution,
];
const save = async (layer: string, tiles: Map<string, Omit<TileInput, 'layer' | 'tx' | 'ty'>>): Promise<void> => {
  const folder = join(ROOT, 'public/tiles', layer);
  await mkdir(folder, { recursive: true });
  for (const old of await readdir(folder)) if (old.endsWith('.tile')) await rm(join(folder, old));
  const sizes: [number, string][] = [];
  const kept = [...tiles].filter(([id]) => ground.tiles.has(id)).sort(([a], [b]) => a.localeCompare(b));
  for (const [id, content] of kept) {
    const [tx, ty] = id.split('_').map(Number) as [number, number];
    const bytes = await packTile({ layer, tx, ty, ...content });
    await writeFile(join(folder, `${id}.tile`), bytes);
    sizes.push([Math.round(bytes.length / 1024), id]);
  }
  const index: LayerIndex = { layer, version: TILE_VERSION, tiles: kept.map(([id]) => id), attribution };
  await writeFile(join(folder, 'index.json'), `${JSON.stringify(index)}\n`);
  sizes.sort((a, b) => b[0] - a[0]);
  console.log(`${layer}: ${kept.length} tiles, ${sizes.reduce((s, [n]) => s + n, 0)} KB, largest ${sizes.slice(0, 3).map(([n, id]) => `${id} ${n} KB`).join(', ')}`);
};
await save('transit', scene.farTiles());
await save('transit-details', scene.nearTiles());
console.log(`${Math.round(scene.far.triangles / 1000)}k triangles far, ${Math.round(scene.near.triangles / 1000)}k near, ${scene.plants.length} plants, ${scene.signs.length} signs`);
