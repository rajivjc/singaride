/**
 * Turns building outlines into the `buildings` tiles.
 *
 *     node tools/buildings/build.ts
 *     node tools/buildings/build.ts --tiles 116,114,120,120
 *
 * See tools/buildings/README.md.
 */
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { parseTileId, tileOrigin } from '../../src/world/grid.ts';
import { TILE_VERSION, packTile, type LayerIndex } from '../../src/world/tilefile.ts';
import { blockModel } from './blocking.ts';
import { City, ROOT } from './city.ts';
import { Fronts } from './fronts.ts';
import { build, type Blockers, type Site } from './generic.ts';
import { DRAWERS, FRONTS, MODELS, allCorrections } from './landmarks/index.ts';
import { decide } from './look.ts';
import { Mesh } from './mesh.ts';
import { Sculpture } from './sculpture.ts';
import { Settling } from './settling.ts';
import { Shade } from './shade.ts';
import { hasOpenPodium, surveyed } from './survey-walls.ts';
import { unmet } from './surveys.ts';
import { ShopMesh } from '../shopfronts/mesh.ts';

const { landmark: BUDGET } = JSON.parse(await readFile(join(ROOT, 'tools/speed/budget.json'), 'utf8')) as { landmark: { walls: number; details: number } };
const LAYER = 'buildings';
const DETAILS = 'building-details';
const SHOPS = 'shopfronts';
const GOODS = 'shop-goods';
const LAYERS = [LAYER, DETAILS, SHOPS, GOODS];
const folder = (layer: string): string => join(ROOT, 'public/tiles', layer);
const { values } = parseArgs({ options: { tiles: { type: 'string' } } });

const sources = (await readdir(join(ROOT, 'data/map/buildings'))).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5));
const wanted = new Set(sources);
// A landmark in an area that the map doesn't have yet waits for its ground.
const mapped = new Set([...sources, ...(await readdir(folder('ground'))).filter((f) => f.endsWith('.tile')).map((f) => f.slice(0, -5))]);
for (const { tile } of MODELS) if (mapped.has(tile)) wanted.add(tile);
const [west, south, east, north] = values.tiles?.split(',').map(Number) ?? [0, 0, 999, 999];

for (const layer of LAYERS) await mkdir(folder(layer), { recursive: true });
const city = new City(await allCorrections(), decide);
const settling = new Settling();
const finishing: Promise<void>[] = [];
const sizes: [string, number, number][] = [];
/** Hand-made models with more triangles than the drawing budget has for one. See tools/speed/README.md. */
const heavy: string[] = [];
let shaded = 0;
const placed: Site['placed'] = [];
const houses: Site['houses'] = [];
for (const id of [...wanted].sort()) {
  const { tx, ty } = parseTileId(id);
  if (tx < west! || tx > east! || ty < south! || ty > north!) continue;
  await city.open(tx, ty);
  const origin = tileOrigin(tx, ty);
  const mesh = new Mesh();
  const blockers: Blockers = { circles: [], walls: [], rings: [] };
  const shade = new Shade();
  const details = new Mesh();
  const [carved, carvedDetails] = [new Sculpture(), new Sculpture()];
  const fronts = new Fronts(FRONTS);
  const [shops, goods] = [new ShopMesh(), new ShopMesh()];
  const copies = new Map<string, number[]>();
  const site: Site = { mesh, shade, details, carved, carvedDetails, fronts, shops, goods, copies, placed, houses, open: [], standing: [], seats: [], bare: [], glow: [], city, blockers, dx: -origin.x, dz: -origin.z };
  for (const block of city.blocks(tx, ty)) build(block, site, DRAWERS, surveyed, hasOpenPodium);
  for (const landmark of MODELS) {
    if (landmark.tile !== id) continue;
    const [from, carvedFrom, detailsFrom] = [mesh.triangles, carved.triangles, details.triangles + carvedDetails.triangles];
    landmark.build(site);
    const [walls, small] = [mesh.triangles - from + carved.triangles - carvedFrom, details.triangles + carvedDetails.triangles - detailsFrom];
    // A model of HDB blocks is a whole tile of them, and tiles have limits of their own.
    if ((walls > BUDGET.walls || small > BUDGET.details) && !landmark.name.startsWith('HDB blocks')) heavy.push(`${landmark.name} (${walls} and ${small} close up)`);
    const drawn = [...mesh.drawn(from), ...carved.drawn(carvedFrom)];
    if (!landmark.under) blockModel(drawn, site);
    shade.shape(drawn);
  }
  finishing.push(finish());

  async function finish(): Promise<void> {
    await settling.settle([mesh, details]);
    const starts: number[] = [];
    let corners = 0;
    for (const { points } of blockers.rings) {
      starts.push(corners);
      corners += points.length;
    }
    const extra = {
      circles: new Float32Array(blockers.circles.flat()),
      walls: new Float32Array(blockers.walls.flat()),
      points: new Float32Array(blockers.rings.flatMap(({ points }) => points.flat())),
      starts: new Uint32Array(starts),
      heights: new Float32Array(blockers.rings.flatMap(({ bottom, top }) => [bottom, top])),
    };
    shaded += shade.triangles;
    const whole = (drawing: Mesh | Shade | Sculpture): ReturnType<ShopMesh['out']> => [drawing.out()].filter((m) => m !== null);
    for (const [layer, drawing, meshes] of [
      [LAYER, mesh, [...whole(mesh), ...whole(carved), ...whole(shade)]], [DETAILS, details, [...whole(details), ...whole(carvedDetails)]], [SHOPS, shops, shops.out(128)], [GOODS, goods, goods.out(64)],
    ] as const) {
      const instances = layer === DETAILS ? [...copies].map(([model, at]) => ({ model, transform: new Float32Array(at) })) : [];
      const path = join(folder(layer), `${id}.tile`);
      if (!meshes.length && !instances.length) {
        await rm(path, { force: true });
        continue;
      }
      const extras = layer === LAYER ? { blockers: extra } : layer === DETAILS ? { data: { fronts: fronts.rows, rears: fronts.rears, ...(site.seats?.length ? { seats: site.seats } : {}), ...(site.glow?.length ? { glow: site.glow } : {}), ...(site.bare?.length ? { bare: site.bare } : {}) } }
        : layer === SHOPS ? { data: { shops: site.open, ...(site.standing?.length ? { standing: site.standing } : {}) } } : {};
      const bytes = await packTile({
        layer, tx, ty, meshes: [...meshes], ...(instances.length ? { instances } : {}), ...extras,
      });
      await writeFile(path, bytes);
      sizes.push([`${layer}/${id}`, bytes.length, drawing.triangles]);
    }
  }
}
await Promise.all(finishing);
await settling.close();

// The credits are those of the outlines, which the map pipeline writes.
const { attribution } = JSON.parse(await readFile(join(ROOT, 'public/tiles/ground/index.json'), 'utf8')) as LayerIndex;
// HDB's outlines are its own, not the map's.
attribution.push({
  text: 'Contains information from HDB Existing Building and HDB Property Information, accessed on 23 December 2026 from data.gov.sg, made available under the Singapore Open Data Licence',
  url: 'https://data.gov.sg/open-data-licence', licence: 'Singapore Open Data Licence 1.0',
}, ...(JSON.parse(await readFile(join(ROOT, 'data/heights/credits.json'), 'utf8').catch(() => '[]')) as LayerIndex['attribution']));
for (const layer of LAYERS) {
  const tiles = (await readdir(folder(layer))).filter((f) => f.endsWith('.tile')).map((f) => f.slice(0, -5)).sort();
  const index: LayerIndex = { layer, version: TILE_VERSION, tiles, attribution };
  await writeFile(join(folder(layer), 'index.json'), `${JSON.stringify(index)}\n`);
}

const total = sizes.reduce((s, [, b]) => s + b, 0);
const triangles = sizes.reduce((s, [, , t]) => s + t, 0);
sizes.sort((a, b) => b[1] - a[1]);
console.log(`${sizes.length} files, ${(total / 1e6).toFixed(1)} MB, ${Math.round(triangles / 1000)}k triangles, and ${Math.round(shaded / 1000)}k for shadows far away`);
console.log('largest:', sizes.slice(0, 4).map(([id, b, t]) => `${id} ${Math.round(b / 1024)} KB ${Math.round(t / 1000)}k`).join(', '));
if (heavy.length) console.log(`more triangles than a landmark should have (${BUDGET.walls}, and ${BUDGET.details} close up): ${heavy.join(', ')}`);
if (!values.tiles && unmet().length) console.log(`in a street survey, but not on the map: ${unmet().join(', ')}`);
