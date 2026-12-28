/**
 * Step 4. Packs the tiles that tiles.py worked out into the app's format.
 * Run by build.py. Tiles outside the area just built are left as they are.
 */
import { mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { TILE_VERSION, packTile, type ArrayInput, type LayerIndex, type TileInput } from '../../src/world/tilefile.ts';

interface RawMesh {
  material: string;
  position: number[];
  index: number[];
}

interface RawTile {
  tx: number;
  ty: number;
  meshes: RawMesh[];
  height: number[];
  surface: number[];
  decks: { surface: number; position: number[]; index: number[] }[];
  walls: number[];
  lines: unknown[];
  features: Record<string, unknown[]>;
}

const root = join(import.meta.dirname, '../..');
const request = process.argv[2];
if (!request) throw new Error('Usage: node tools/map/pack.ts <pack.json>');
const { made, empty, release, accessed } = JSON.parse(await readFile(request, 'utf8')) as {
  made: string[];
  empty: string[];
  release: string;
  accessed: string;
};

const OSM = {
  text: '© OpenStreetMap contributors',
  url: 'https://www.openstreetmap.org/copyright',
  licence: 'ODbL 1.0',
};
const OVERTURE = {
  text: `Overture Maps Foundation, release ${release}`,
  url: 'https://docs.overturemaps.org/attribution',
  licence: 'ODbL 1.0',
};
const LTA = {
  text: `Contains information from Kerb Line, Footpath, Lane Marking, Covered Linkway and Cycling Path accessed on ${accessed} from LTA DataMall, which is made available under the terms of the Singapore Open Data Licence version 1.0`,
  url: 'https://datamall.lta.gov.sg/content/datamall/en/SingaporeOpenDataLicence.html',
  licence: 'Singapore Open Data Licence 1.0',
};
const BUILDINGS = [
  { text: 'Building footprints: Google Open Buildings', url: 'https://sites.research.google/open-buildings/', licence: 'CC BY 4.0' },
  { text: 'Building footprints: Microsoft Global ML Building Footprints', url: 'https://github.com/microsoft/GlobalMLBuildingFootprints', licence: 'ODbL 1.0' },
  { text: 'Building footprints: Esri Community Maps contributors', url: 'https://communitymaps.arcgis.com/home/', licence: 'CC BY 4.0' },
];
/** Heights of hills. See tools/hills. */
const HILLS = { text: 'Contains information from National Map Line accessed on 27 December 2026 from data.gov.sg, made available under the Singapore Open Data Licence', url: 'https://data.gov.sg/datasets/d_10480c0b59e65663dfae1028ff4aa8bb/view', licence: 'Singapore Open Data Licence' };
const CREDITS: Record<string, LayerIndex['attribution']> = {
  ground: [OSM, OVERTURE, LTA, { text: 'Some road data from TomTom, through Overture Maps', url: 'https://docs.overturemaps.org/attribution', licence: 'ODbL 1.0' }, ...BUILDINGS, HILLS],
};
const FEATURES = ['buildings', 'trees', 'street'];

/** 1.6 cm steps, small enough for 16 bits, unless something reaches past 512 m. */
function positions(values: number[]): ArrayInput {
  const fits = values.every((v) => Math.abs(v) < 511);
  return fits ? { values, type: 'i16', scale: 1 / 64 } : new Float32Array(values);
}

function indices(index: number[], positionCount: number): Uint16Array<ArrayBuffer> | Uint32Array<ArrayBuffer> {
  return positionCount / 3 <= 65536 ? new Uint16Array(index) : new Uint32Array(index);
}

const mesh = (m: RawMesh) => ({
  material: m.material,
  position: positions(m.position),
  index: indices(m.index, m.position.length),
});

async function save(path: string, bytes: Uint8Array | string): Promise<number> {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, bytes);
  return bytes.length;
}

const layerPath = (layer: string, file: string): string => join(root, 'public/tiles', layer, file);
const featurePath = (kind: string, id: string): string => join(root, 'data/map', kind, `${id}.json`);
const sizes: { id: string; bytes: number }[] = [];

for (const id of empty) {
  for (const layer of Object.keys(CREDITS)) await rm(layerPath(layer, `${id}.tile`), { force: true });
  for (const kind of FEATURES) await rm(featurePath(kind, id), { force: true });
}

for (const id of made) {
  const raw = JSON.parse(await readFile(join(root, '.cache/map/tiles', `${id}.json`), 'utf8')) as RawTile;
  const { tx, ty } = raw;
  const ground: TileInput = {
    layer: 'ground',
    tx,
    ty,
    meshes: raw.meshes.map(mesh),
    ground: { height: new Float32Array(raw.height), surface: new Uint8Array(raw.surface) },
    decks: raw.decks.map((d) => ({
      surface: d.surface,
      position: positions(d.position),
      index: indices(d.index, d.position.length),
    })),
    blockers: {
      points: new Float32Array(),
      starts: new Uint32Array(),
      heights: new Float32Array(),
      walls: new Float32Array(raw.walls),
    },
    data: { lines: raw.lines },
  };
  sizes.push({ id, bytes: await save(layerPath('ground', `${id}.tile`), await packTile(ground)) });

  for (const kind of FEATURES) {
    const features = raw.features[kind];
    // One feature per line keeps changes readable in a pull request.
    if (features) await save(featurePath(kind, id), `[\n${features.map((f) => JSON.stringify(f)).join(',\n')}\n]\n`);
    else await rm(featurePath(kind, id), { force: true });
  }
}

for (const [layer, attribution] of Object.entries(CREDITS)) {
  const files = await readdir(join(root, 'public/tiles', layer));
  const tiles = files.filter((f) => f.endsWith('.tile')).map((f) => f.slice(0, -5)).sort();
  const index: LayerIndex = { layer, version: TILE_VERSION, tiles, attribution };
  await save(layerPath(layer, 'index.json'), `${JSON.stringify(index)}\n`);
  console.log(`  ${layer}: ${tiles.length} tiles`);
}

sizes.sort((a, b) => b.bytes - a.bytes);
const total = sizes.reduce((sum, s) => sum + s.bytes, 0);
if (sizes[0]) {
  console.log(`  ground files: ${(total / 1e6).toFixed(1)} MB, largest ${sizes[0].id} at ${(sizes[0].bytes / 1024).toFixed(0)} KB`);
}
