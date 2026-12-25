/**
 * Downloads HDB's own block outlines and block facts, joins them, and writes one
 * file per tile to `data/map/hdb/`:
 *
 *     node tools/hdb/fetch.ts                # the tiles that have buildings in data/map/buildings
 *     node tools/hdb/fetch.ts --all          # the whole island
 *     node tools/hdb/fetch.ts --out /tmp/hdb # somewhere else
 *
 * See tools/hdb/README.md.
 */
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { TILE_SIZE, parseTileId, svy21ToWorld, tileId, tileOrigin, wgs84ToSvy21, worldToTile } from '../../src/world/grid.ts';
import { groundOf } from './ground.ts';
import { matchStreets, type Use } from './join.ts';
import type { HdbBlock } from './types.ts';

const ROOT = join(import.meta.dirname, '../..');
const CACHE = join(ROOT, '.cache/hdb');
const OUTLINES = 'd_16b157c52ed637edd6ba1232e026258d';
const FACTS = 'd_17f5382f26140b1fdae0ba2ef6239d2f';
const { values } = parseArgs({ options: { all: { type: 'boolean' }, out: { type: 'string' }, fresh: { type: 'boolean' } } });

/** data.gov.sg hands out a short-lived link to each file, and turns away quick repeats. */
async function download(id: string): Promise<string> {
  const path = join(CACHE, id);
  if (!values.fresh) {
    try {
      return await readFile(path, 'utf8');
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    }
  }
  for (let attempt = 1; ; attempt++) {
    const reply = await fetch(`https://api-open.data.gov.sg/v1/public/api/datasets/${id}/poll-download`);
    const url = reply.ok ? ((await reply.json()) as { data?: { url?: string } }).data?.url : undefined;
    const file = url ? await fetch(url) : null;
    if (file?.ok) {
      const text = await file.text();
      await mkdir(CACHE, { recursive: true });
      await writeFile(path, text);
      return text;
    }
    if (attempt === 5) throw new Error(`data.gov.sg did not send ${id}: ${file?.status ?? reply.status}`);
    await new Promise((done) => setTimeout(done, attempt * 6000));
  }
}

interface Outline {
  properties: { BLK_NO: string; ST_COD: string; ENTITYID: number; POSTAL_COD: string };
  geometry: { type: 'Polygon'; coordinates: number[][][] } | { type: 'MultiPolygon'; coordinates: number[][][][] };
}

function rows(csv: string): Record<string, string>[] {
  const [head, ...lines] = csv.trim().split(/\r?\n/).map((line) =>
    [...line.matchAll(/("([^"]*)"|[^,]*)(,|$)/g)].map((m) => (m[2] ?? m[1])!.trim()));
  return lines.map((cells) => Object.fromEntries(head!.map((name, i) => [name, cells[i] ?? ''])));
}

const outlines = (JSON.parse(await download(OUTLINES)) as { features: Outline[] }).features;
const facts = rows(await download(FACTS));
const streets = matchStreets(
  outlines.map(({ properties: p }) => ({ code: p.ST_COD, block: p.BLK_NO })),
  facts.map((f) => ({ street: f.street!, block: f.blk_no! })),
);
const byAddress = new Map(facts.map((f) => [`${f.blk_no}|${f.street}`, f]));

const out = values.out ?? join(ROOT, 'data/map/hdb');
const wanted = values.all ? null : new Set((await readdir(join(ROOT, 'data/map/buildings'))).map((f) => f.slice(0, -5)));
const tiles = new Map<string, HdbBlock[]>();
let joined = 0;
let kept = 0;
for (const { properties: p, geometry } of outlines) {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  const world = polygons.map((rings) => rings.map((ring) => ring.slice(0, -1).map(([lon, lat]) => {
    const { e, n } = wgs84ToSvy21(lat!, lon!);
    return svy21ToWorld(e, n);
  })));
  const first = world[0]![0]!;
  const middle = first.reduce((s, q) => ({ x: s.x + q.x / first.length, z: s.z + q.z / first.length }), { x: 0, z: 0 });
  const { tx, ty } = worldToTile(middle.x, middle.z);
  const id = tileId(tx, ty);
  const street = streets.get(p.ST_COD);
  const fact = street ? byAddress.get(`${p.BLK_NO}|${street}`) : undefined;
  if (fact) joined++;
  if (wanted && !wanted.has(id)) continue;
  kept++;
  const origin = tileOrigin(tx, ty);
  const uses = (['residential', 'commercial', 'market_hawker', 'miscellaneous', 'multistorey_carpark', 'precinct_pavilion'] as const)
    .filter((use) => fact?.[use] === 'Y') as Use[];
  const known = fact ? { storeys: Number(fact.max_floor_lvl), year: Number(fact.year_completed), units: Number(fact.total_dwelling_units), uses } : {};
  const block: HdbBlock = {
    id: String(p.ENTITYID), block: p.BLK_NO, ...(street ? { street } : {}), ...known, ground: groundOf(known),
    polygons: world.map((rings) => rings.map((ring) => ring.flatMap(({ x, z }) => [round(x - origin.x), round(z - origin.z)]))),
  };
  const list = tiles.get(id);
  if (list) list.push(block);
  else tiles.set(id, [block]);
}

await mkdir(out, { recursive: true });
for (const file of await readdir(out)) if (file.endsWith('.json') && !tiles.has(file.slice(0, -5))) await rm(join(out, file));
for (const [id, blocks] of tiles) {
  parseTileId(id);
  blocks.sort((a, b) => a.id.localeCompare(b.id));
  await writeFile(join(out, `${id}.json`), `[\n${blocks.map((b) => JSON.stringify(b)).join(',\n')}\n]\n`);
}
console.log(`${kept} of ${outlines.length} blocks in ${tiles.size} tiles of ${TILE_SIZE} m. ${joined} have their facts, on ${streets.size} streets.`);

function round(v: number): number {
  return Math.round(v * 100) / 100;
}
