/** Lists the mapped fountains for the app: x and z in the world. Run it again when data/map/street changes. */
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseTileId, svy21ToWorld, tileOrigin, wgs84ToSvy21 } from '../../src/world/grid.ts';

const ROOT = join(import.meta.dirname, '../..');
const STREET = join(ROOT, 'data/map/street');
interface Feature { class: string; points: number[] }

/** The Merlion's jet lands about here. The map has the statue but no fountain. */
const merlion = wgs84ToSvy21(1.28684, 103.85462);
const { x, z } = svy21ToWorld(merlion.e, merlion.n);
const rows: [number, number][] = [[Math.round(x), Math.round(z)]];
for (const file of (await readdir(STREET)).sort()) {
  const { tx, ty } = parseTileId(file.slice(0, -5));
  const origin = tileOrigin(tx, ty);
  for (const f of JSON.parse(await readFile(join(STREET, file), 'utf8')) as Feature[]) {
    if (f.class === 'fountain') rows.push([Math.round(origin.x + f.points[0]!), Math.round(origin.z + f.points[1]!)]);
  }
}
await writeFile(join(ROOT, 'src/modules/sound/fountains.json'), `${JSON.stringify(rows)}\n`);
console.log(`${rows.length} fountains`);
