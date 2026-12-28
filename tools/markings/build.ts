/**
 * Paints the roads: public/tiles/markings/, from data/markings and the ground tiles.
 * `npm run dev` and `npm run build` run this when something it reads has changed.
 */
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { packTile, type LayerIndex } from '../../src/world/tilefile.ts';
import { airportLines } from './airport.ts';
import { KerbLayer } from './kerbs.ts';
import { Tracks, findLanes } from './lanes.ts';
import { Painter } from './paint.ts';
import { pathLines } from './paths.ts';
import { Roads } from './road.ts';
import { Sheet } from './sheet.ts';
import { sentosaPaint } from './sentosa.ts';
import { readSurvey } from './survey.ts';
import { Wearer } from './wear.ts';

const ROOT = join(import.meta.dirname, '../..');
const OUT = join(ROOT, 'public/tiles/markings');

const [roads, survey] = await Promise.all([Roads.load(join(ROOT, 'public/tiles/ground')), readSurvey(join(ROOT, 'data/markings'))]);
survey.lines.push(...airportLines(roads, survey.lines));
const lanes = findLanes(survey.lines);
sentosaPaint(survey);

// Drawn in this order, each over the one before.
const concrete = new Sheet('road-kerb', 1 / 160);
const wear = new Sheet('road-wear', 1 / 128);
const paint = new Sheet('road-paint', 1 / 1024);
new Wearer(roads, wear).wear(lanes);
new KerbLayer(roads, concrete, wear).build();
new Painter(roads, new Tracks(lanes), paint).paint({ ...survey, lines: [...survey.lines, ...pathLines(roads)] });

await mkdir(OUT, { recursive: true });
const sheets = [concrete, wear, paint];
const ids = [...new Set(sheets.flatMap((s) => [...s.ids]))].sort();
// Old tiles go one by one, because a running dev server loses track of a folder that is replaced.
for (const name of await readdir(OUT)) if (!ids.includes(name.replace('.tile', ''))) await rm(join(OUT, name));
const sizes: number[] = [];
for (const id of ids) {
  const { tx, ty } = roads.tiles.get(id)!.tile;
  const file = await packTile({ layer: 'markings', tx, ty, meshes: sheets.flatMap((s) => s.mesh(id) ?? []) });
  sizes.push(file.length);
  await writeFile(join(OUT, `${id}.tile`), file);
}
const index: LayerIndex = {
  layer: 'markings',
  version: 1,
  tiles: ids,
  attribution: [{
    text: 'Contains information from Lane Marking, Arrow Marking, Word Marking, Road Crossing and Traffic Light accessed on 23 December 2026 from LTA DataMall, which is made available under the terms of the Singapore Open Data Licence version 1.0',
    url: 'https://datamall.lta.gov.sg/content/datamall/en/static-data.html',
    licence: 'Singapore Open Data Licence 1.0',
  }],
};
await writeFile(join(OUT, 'index.json'), `${JSON.stringify(index)}\n`);
const triangles = sheets.map((s) => `${s.material} ${Math.round(s.triangles / 1000)}k`).join(', ');
console.log(`Markings: ${ids.length} tiles, ${(sizes.reduce((a, b) => a + b, 0) / 1e6).toFixed(1)} MB, largest ${Math.round(Math.max(...sizes) / 1000)} KB. ${lanes.length} lanes. Triangles: ${triangles}.`);
