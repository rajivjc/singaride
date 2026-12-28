/**
 * Rebuilds generated tiles whose sources have changed. Runs before `npm run dev`
 * and `npm run build`, so these files never need to be committed.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { sharedTiles, takeShared } from './release/shared.ts';

const ROOT = join(import.meta.dirname, '..');

interface Layer {
  name: string;
  command: string;
  sources: string[];
  /** Layers that must be ready first, because this one reads them. */
  after?: string[];
  /** Also rebuild when any other tile layer changes, apart from these. */
  allLayersBut?: string[];
  outputs: string[];
}

/** The buildings use the whole machine and go before everything else. After them, layers that don't read each other are built side by side. */
const LAYERS: Layer[] = [
  {
    name: 'sports tiles',
    command: 'tools/sports/build.ts',
    sources: ['tools/sports', 'tools/buildings/shape.ts', 'src/modules/sports/format.ts', 'src/modules/sports/layout.ts', 'src/world/grid.ts', 'src/world/tilefile.ts'],
    outputs: ['public/tiles/sports/index.json'],
  },
  {
    name: 'tunnel tiles',
    command: 'tools/tunnels/build.ts',
    sources: ['tools/tunnels', 'public/tiles/ground', 'src/world/grid.ts', 'src/world/ground.ts', 'src/world/hills.ts', 'src/world/hills', 'src/world/surfaces.ts', 'src/world/tilefile.ts'],
    outputs: ['public/tiles/tunnels/index.json'],
  },
  {
    name: 'building tiles',
    after: ['sports tiles', 'tunnel tiles'],
    command: 'tools/buildings/build.ts',
    sources: [
      'tools/buildings', 'tools/tunnels/labrador.ts', 'data/map/buildings', 'data/heights', 'data/fences', 'tools/hdb', 'tools/hawker', 'tools/tiong-bahru', 'src/modules/murals/list.ts', 'src/modules/hawker/kinds.ts', 'data/map/hdb', 'data/map/playgrounds', 'public/tiles/ground', 'src/modules/buildings/facades.ts', 'src/modules/fronts/format.ts',
      'tools/shopfronts/catalogue.ts', 'tools/shopfronts/goods.ts', 'tools/shopfronts/kit.ts', 'tools/shopfronts/mesh.ts', 'tools/shopfronts/stalls.ts', 'public/tiles/street', 'tools/shopfronts/widths.ts', 'src/modules/shopfronts/atlas.ts',
      'src/world/grid.ts', 'src/world/hills.ts', 'src/world/hills', 'src/world/surfaces.ts', 'src/world/tilefile.ts', 'package-lock.json',
      'tools/merlion/merlion.bin', 'src/modules/merlion/place.ts', 'src/modules/merlion/surface.ts',
      'tools/sports/kit.ts', 'src/modules/sports/layout.ts',
    ],
    outputs: ['public/tiles/buildings/index.json', 'public/tiles/building-details/index.json', 'public/tiles/shopfronts/index.json', 'public/tiles/shop-goods/index.json'],
  },
  {
    name: 'river tiles',
    after: ['building tiles'],
    command: 'tools/river/build.ts',
    sources: [
      'tools/river', 'tools/buildings/landmarks/river-quays.ts', 'src/modules/river', 'data/map/buildings',
      'public/tiles/ground', 'src/world', 'package-lock.json',
    ],
    outputs: ['public/tiles/river/index.json', 'public/tiles/river-details/index.json'],
  },
  {
    name: 'promenade tiles',
    after: ['building tiles'],
    command: 'tools/promenade/build.ts',
    sources: [
      'tools/promenade', 'src/modules/promenade/paving.ts', 'src/modules/river/pen.ts', 'src/modules/river/paint.ts', 'public/tiles/ground',
      'public/tiles/buildings', 'public/tiles/flyer-helix', 'public/tiles/gardens', 'public/tiles/street', 'src/world',
    ],
    outputs: ['public/tiles/promenade/index.json', 'public/tiles/promenade-details/index.json'],
  },
  {
    name: 'road markings',
    after: ['building tiles'],
    command: 'tools/markings/build.ts',
    sources: ['tools/markings', 'data/markings', 'public/tiles/ground', 'src/world/grid.ts', 'src/world/surfaces.ts', 'src/world/tilefile.ts'],
    outputs: ['public/tiles/markings/index.json'],
  },
  {
    name: 'picture map',
    after: ['building tiles'],
    command: 'tools/screens/map.ts',
    sources: [
      'tools/screens', 'tools/map/land.json', 'data/map/buildings', 'data/transit/entrances.json', 'public/tiles/ground',
      'src/world/grid.ts', 'src/world/surfaces.ts', 'src/world/tilefile.ts',
    ],
    outputs: ['public/screens/map/index.json'],
  },
  {
    name: 'tree tiles',
    after: ['river tiles', 'promenade tiles'],
    command: 'tools/trees/build.ts',
    sources: [
      'tools/trees', 'data/trees', 'data/map/buildings', 'data/map/trees', 'src/modules/trees/catalogue.ts', 'src/modules/trees/random.ts',
      'src/world/grid.ts', 'src/world/ground.ts', 'src/world/hills.ts', 'src/world/hills', 'src/world/surfaces.ts', 'src/world/tilefile.ts',
    ],
    allLayersBut: ['trees', 'massing', 'markings'],
    outputs: ['public/tiles/trees/index.json'],
  },
];

async function filesIn(path: string): Promise<string[]> {
  // Something may be made from a file only where there is one, such as tools/map/land.json.
  if (!(await exists(path))) return [];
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
const running = new Set<ChildProcess>();

/** Runs one of the tools. When it fails, everything stops. */
const run = (command: string): Promise<void> => new Promise((resolve) => {
  const child = spawn(process.execPath, [join(ROOT, command)], { cwd: ROOT, stdio: 'inherit' });
  running.add(child);
  child.on('exit', (code) => {
    running.delete(child);
    if (code === 0) return resolve();
    for (const other of running) other.kill();
    process.exit(code ?? 1);
  });
});

async function refresh({ name, command, sources, allLayersBut, outputs }: Layer): Promise<void> {
  const stamp = join(stamps, name);
  const layers = allLayersBut ? (await readdir(join(ROOT, 'public/tiles'))).filter((l) => !allLayersBut.includes(l)).sort() : [];
  const wanted = await fingerprint([...sources, ...layers.map((l) => `public/tiles/${l}`)]);
  const built = await readFile(stamp, 'utf8').catch(() => '');
  if (built === wanted && (await Promise.all(outputs.map(exists))).every(Boolean)) return;
  const folders = outputs.map((o) => dirname(o));
  if (shared[name] === wanted) {
    for (const folder of folders) await rm(join(ROOT, folder), { recursive: true, force: true });
    if (await takeShared(folders)) {
      await writeFile(stamp, wanted);
      console.log(`The ${name}: already made, taken from the shared ones.`);
      return;
    }
  }
  console.log(`Building the ${name}. This takes a while, and only happens when something has changed.`);
  const started = Date.now();
  await run(command);
  await writeFile(stamp, wanted);
  console.log(`The ${name} took ${Math.round((Date.now() - started) / 1000)} s.`);
}

/** On a build machine, the layers someone has made and shared already. */
const shared = process.env.CI || process.env.WORKERS_CI ? sharedTiles() : {};

const done = new Map<string, Promise<void>>();
for (const layer of LAYERS) {
  const before = (layer.after ?? []).map((name) => done.get(name)!);
  done.set(layer.name, Promise.all(before).then(() => refresh(layer)));
}
await Promise.all(done.values());
