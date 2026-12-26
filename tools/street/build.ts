/**
 * Step 2. Puts street objects on every ground tile and writes public/tiles/street/.
 *
 *     npm run street                         every ground tile there is
 *     npm run street -- 113,111,127,123      only these: west,south,east,north
 *
 * Run it again after the ground tiles change, and objects move to the new kerbs.
 */
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { KINDS, type KindName, type StreetData } from '../../src/modules/street/catalogue.ts';
import { parseTileId } from '../../src/world/grid.ts';
import { TILE_VERSION, packTile, type LayerIndex, type TileInput } from '../../src/world/tilefile.ts';
import { City, ROOT } from './city.ts';
import { Placer } from './place.ts';

const [west, south, east, north] = (process.argv[2] ?? '0,0,999,999').split(',').map(Number) as [number, number, number, number];
const folder = join(ROOT, 'public/tiles/street');
const city = await City.load();
const placer = new Placer(city);
const cm = (v: number): number => Math.round(v * 100) / 100;
let bytes = 0;
let largest = 0;
await mkdir(folder, { recursive: true });

for (const id of city.ids) {
  const { tx, ty } = parseTileId(id);
  if (tx < west || tx > east || ty < south || ty > north) continue;
  const o = city.origin(id);
  const p = placer.place(id);
  /** Rows start with x, y, z, yaw. */
  const local = <T extends [number, number, number, number, ...unknown[]]>(rows: T[]): T[] =>
    rows.map(([x, y, z, yaw, ...rest]) => [cm(x - o.x), cm(y), cm(z - o.z), cm(yaw), ...rest] as unknown as T);

  const tile: TileInput = { layer: 'street', tx, ty, meshes: [], instances: [] };
  const circles = p.circles.map((v, i) => (i % 5 === 0 ? v - o.x : i % 5 === 1 ? v - o.z : v));
  for (const kind of Object.keys(KINDS) as KindName[]) {
    const copies = p.objects.filter((c) => c.kind === kind);
    if (!copies.length) continue;
    tile.instances!.push({ model: kind, transform: new Float32Array(copies.flatMap((c) => [c.x - o.x, c.y, c.z - o.z, c.yaw, 1])) });
    const { radius, top } = KINDS[kind] as { radius?: number; top?: number };
    if (radius) for (const c of copies) circles.push(c.x - o.x, c.z - o.z, radius, c.y - 0.3, c.y + top!);
  }
  for (const [faces, material] of [[p.metal, 'street-metal'], [p.railing, 'street-railing'], [p.greenRailing, 'street-railing-green']] as const) {
    if (faces.empty) continue;
    faces.move(-o.x, -o.z);
    tile.meshes!.push(faces.mesh(material));
  }
  tile.blockers = {
    circles: new Float32Array(circles),
    walls: new Float32Array(p.walls.map((v, i) => (i % 6 === 0 || i % 6 === 2 ? v - o.x : i % 6 === 1 || i % 6 === 3 ? v - o.z : v))),
  };
  const data: StreetData = {
    signals: local(p.signals), faces: local(p.faces), texts: local(p.texts), stands: local(p.stands), stops: local(p.stops),
  };
  tile.data = data as Record<string, unknown>;

  const path = join(folder, `${id}.tile`);
  if (!tile.instances!.length && !tile.meshes!.length && !p.faces.length) {
    await rm(path, { force: true });
    continue;
  }
  const packed = await packTile(tile);
  bytes += packed.length;
  largest = Math.max(largest, packed.length);
  await writeFile(path, packed);
}

const tiles = (await readdir(folder)).filter((f) => f.endsWith('.tile')).map((f) => f.slice(0, -5)).sort();
const index: LayerIndex = {
  layer: 'street', version: TILE_VERSION, tiles,
  attribution: [
    { text: 'Contains information on street objects from LTA DataMall, accessed on 23 December 2026', url: 'https://data.gov.sg/open-data-licence', licence: 'Singapore Open Data Licence 1.0' },
    ...city.attribution,
  ],
};
await writeFile(join(folder, 'index.json'), `${JSON.stringify(index)}\n`);
for (const [what, n] of [...placer.report].sort()) console.log(`${what}: ${n}`);
console.log(`${tiles.length} tiles, ${(bytes / 1024).toFixed(0)} KB, largest ${(largest / 1024).toFixed(0)} KB`);
