/**
 * Rebuilds generated tiles whose sources have changed. Runs before `npm run dev`
 * and `npm run build`, so these files never need to be committed.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const ROOT = join(import.meta.dirname, '..');

interface Layer {
  name: string;
  command: string;
  sources: string[];
  /** Also rebuild when any other tile layer changes, apart from these. Such a layer goes after the ones it reads. */
  allLayersBut?: string[];
  outputs: string[];
}

/** Built in this order. */
const LAYERS: Layer[] = [
  {
    name: 'building tiles',
    command: 'tools/buildings/build.ts',
    sources: [
      'tools/buildings', 'data/map/buildings', 'data/heights', 'tools/hdb', 'data/map/hdb', 'data/map/playgrounds', 'public/tiles/ground', 'src/modules/buildings/facades.ts', 'src/modules/fronts/format.ts',
      'tools/shopfronts/catalogue.ts', 'tools/shopfronts/goods.ts', 'tools/shopfronts/kit.ts', 'tools/shopfronts/mesh.ts', 'tools/shopfronts/stalls.ts', 'public/tiles/street', 'tools/shopfronts/widths.ts', 'src/modules/shopfronts/atlas.ts',
      'src/world/grid.ts', 'src/world/surfaces.ts', 'src/world/tilefile.ts', 'package-lock.json',
      'tools/merlion/merlion.bin', 'src/modules/merlion/place.ts', 'src/modules/merlion/surface.ts',
    ],
    outputs: ['public/tiles/buildings/index.json', 'public/tiles/building-details/index.json', 'public/tiles/shopfronts/index.json', 'public/tiles/shop-goods/index.json'],
  },
  {
    name: 'river tiles',
    command: 'tools/river/build.ts',
    sources: [
      'tools/river', 'tools/buildings/landmarks/river-quays.ts', 'src/modules/river', 'data/map/buildings',
      'public/tiles/ground', 'src/world', 'package-lock.json',
    ],
    outputs: ['public/tiles/river/index.json', 'public/tiles/river-details/index.json'],
  },
  {
    name: 'promenade tiles',
    command: 'tools/promenade/build.ts',
    sources: [
      'tools/promenade', 'src/modules/promenade/paving.ts', 'src/modules/river/pen.ts', 'src/modules/river/paint.ts', 'public/tiles/ground',
      'public/tiles/buildings', 'public/tiles/flyer-helix', 'public/tiles/gardens', 'public/tiles/street', 'src/world',
    ],
    outputs: ['public/tiles/promenade/index.json', 'public/tiles/promenade-details/index.json'],
  },
  {
    name: 'road markings',
    command: 'tools/markings/build.ts',
    sources: ['tools/markings', 'data/markings', 'public/tiles/ground', 'src/world/grid.ts', 'src/world/surfaces.ts', 'src/world/tilefile.ts'],
    outputs: ['public/tiles/markings/index.json'],
  },
  {
    name: 'picture map',
    command: 'tools/screens/map.ts',
    sources: [
      'tools/screens', 'data/map/buildings', 'data/transit/entrances.json', 'public/tiles/ground',
      'src/world/grid.ts', 'src/world/surfaces.ts', 'src/world/tilefile.ts',
    ],
    outputs: ['public/screens/map/index.json'],
  },
  {
    name: 'tree tiles',
    command: 'tools/trees/build.ts',
    sources: [
      'tools/trees', 'data/trees', 'data/map/buildings', 'data/map/trees', 'src/modules/trees/catalogue.ts', 'src/modules/trees/random.ts',
      'src/world/grid.ts', 'src/world/ground.ts', 'src/world/surfaces.ts', 'src/world/tilefile.ts',
    ],
    allLayersBut: ['trees', 'massing', 'markings'],
    outputs: ['public/tiles/trees/index.json'],
  },
];

async function filesIn(path: string): Promise<string[]> {
  if (!(await stat(join(ROOT, path))).isDirectory()) return [path];
  const entries = await readdir(join(ROOT, path), { recursive: true, withFileTypes: true });
  return entries.filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name).slice(ROOT.length + 1)).sort();
}

async function fingerprint(sources: string[]): Promise<string> {
  const hash = createHash('sha256');
  for (const source of sources) {
    for (const file of await filesIn(source)) hash.update(`${file}\0`).update(await readFile(join(ROOT, file)));
  }
  return hash.digest('hex');
}

const exists = (path: string): Promise<boolean> => stat(join(ROOT, path)).then(() => true, () => false);

const stamps = join(ROOT, 'node_modules/.cache/tiles');
await mkdir(stamps, { recursive: true });
for (const { name, command, sources, allLayersBut, outputs } of LAYERS) {
  const stamp = join(stamps, name);
  const layers = allLayersBut ? (await readdir(join(ROOT, 'public/tiles'))).filter((l) => !allLayersBut.includes(l)).sort() : [];
  const wanted = await fingerprint([...sources, ...layers.map((l) => `public/tiles/${l}`)]);
  const built = await readFile(stamp, 'utf8').catch(() => '');
  if (built === wanted && (await Promise.all(outputs.map(exists))).every(Boolean)) continue;
  console.log(`Building the ${name}. This takes about 20 seconds, and only happens when something has changed.`);
  const { status } = spawnSync(process.execPath, [join(ROOT, command)], { cwd: ROOT, stdio: 'inherit' });
  if (status !== 0) process.exit(status ?? 1);
  await writeFile(stamp, wanted);
}
