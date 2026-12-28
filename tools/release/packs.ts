/**
 * Joins the tiles and map pictures in dist/ into packs. `npm run build` runs this after tiles.ts.
 * See README.md.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Packs, PACKS_VERSION, joinFiles, type PackEntry, type PacksIndex } from '../../src/world/packs.ts';
import { parseTileId, tileId } from '../../src/world/grid.ts';
import type { LayerIndex } from '../../src/world/tilefile.ts';

const DIST = 'dist';
const TILES = join(DIST, 'tiles');
const PICTURES = join(DIST, 'screens/map');
const OUT = join(DIST, 'packs');
/** Cloudflare's free plan takes 20,000 files. Packs are made larger to stay under the first of these. */
const AIM = 12_000;
const MOST = 19_000;
/** How much larger. Small packs are better for the rider, because less comes along that isn't needed yet. */
const SCALES = [1, 1.5, 2, 3, 4, 6];

interface Group {
  layers: string[];
  /** Neighbours are joined up to this many kilobytes, times one of `SCALES`. */
  kB: number;
}

/** Layers that are loaded about as far out as each other, because a pack can only be downloaded whole. */
const GROUPS: Record<string, Group> = {
  goods: { layers: ['shop-goods'], kB: 40 },
  shops: { layers: ['shopfronts', 'transit-details', 'promenade-details', 'river-details'], kB: 40 },
  details: { layers: ['building-details', 'murals'], kB: 40 },
  roads: { layers: ['markings', 'street', 'traffic', 'gardens', 'jewel'], kB: 40 },
  // The ride waits for these.
  ground: { layers: ['ground', 'transit', 'tunnels', 'flyer-helix', 'dragon', 'sports'], kB: 40 },
  buildings: { layers: ['buildings', 'trees', 'river', 'promenade'], kB: 100 },
  map: { layers: ['map'], kB: 60 },
};
/** Tiles across and down, each step joining two of the one before. */
const STEPS = [[2, 1], [2, 2], [4, 2], [4, 4]] as const;

type Files = Map<string, Uint8Array>;

interface Block {
  tx: number;
  ty: number;
  width: number;
  height: number;
  size: number;
  files: Files;
}

/** Joins neighbouring tiles for as long as they stay under `most` bytes. */
export function joinTiles(tiles: Map<string, Files>, most: number): Block[] {
  let blocks: Block[] = [...tiles].map(([id, files]) => (
    { ...parseTileId(id), width: 1, height: 1, files, size: [...files.values()].reduce((n, f) => n + f.length, 0) }));
  const done: Block[] = [];
  for (const [width, height] of STEPS) {
    const places = new Map<string, Block[]>();
    for (const b of blocks) {
      const key = tileId(Math.floor(b.tx / width), Math.floor(b.ty / height));
      places.set(key, [...(places.get(key) ?? []), b]);
    }
    blocks = [];
    for (const [key, parts] of places) {
      const size = parts.reduce((n, b) => n + b.size, 0);
      const { tx, ty } = parseTileId(key);
      if (size <= most) blocks.push({ tx: tx * width, ty: ty * height, width, height, size, files: new Map(parts.flatMap((b) => [...b.files])) });
      else done.push(...parts);
    }
  }
  return [...done, ...blocks].sort((a, b) => a.ty - b.ty || a.tx - b.tx);
}

function readLayer(layer: string): { folder: string; ending: string; attribution: LayerIndex['attribution'] } {
  if (layer === 'map') return { folder: PICTURES, ending: '.png', attribution: [] };
  const folder = join(TILES, layer);
  return { folder, ending: '.tile', attribution: (JSON.parse(readFileSync(join(folder, 'index.json'), 'utf8')) as LayerIndex).attribution };
}

const countFiles = (): number => readdirSync(DIST, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).length;

export async function packAll(): Promise<void> {
  if (!existsSync(TILES)) {
    console.log('The tiles are in packs already.');
    return;
  }
  const found = [...readdirSync(TILES), 'map'];
  const groups = { ...GROUPS };
  for (const layer of found) {
    if (Object.values(groups).some((g) => g.layers.includes(layer))) continue;
    console.warn(`Layer "${layer}" gets packs of its own. Fewer files are needed if it joins a group in tools/release/packs.ts.`);
    groups[layer] = { layers: [layer], kB: 40 };
  }

  rmSync(OUT, { recursive: true, force: true });
  const index: PacksIndex = { version: PACKS_VERSION, layers: {}, groups: {} };
  const before = new Map<string, Uint8Array>();
  const read: { name: string; layers: string[]; kB: number; tiles: Map<string, Files> }[] = [];
  for (const [name, { layers: all, kB }] of Object.entries(groups)) {
    const layers = all.filter((l) => found.includes(l));
    if (!layers.length) continue;
    const tiles = new Map<string, Files>();
    for (const layer of layers) {
      const { folder, ending, attribution } = readLayer(layer);
      index.layers[layer] = { attribution };
      for (const file of readdirSync(folder).sort()) {
        const id = file.slice(0, -ending.length);
        if (!/^\d+_\d+$/.test(id) || !file.endsWith(ending)) continue;
        const bytes = readFileSync(join(folder, file));
        if (!tiles.has(id)) tiles.set(id, new Map());
        tiles.get(id)!.set(`${layer}/${id}`, bytes);
        before.set(`${layer}/${id}`, bytes);
      }
    }
    read.push({ name, layers, kB, tiles });
  }

  // Taken away first, so that what is left can be counted.
  rmSync(TILES, { recursive: true });
  for (const name of before.keys()) if (name.startsWith('map/')) rmSync(join(PICTURES, `${name.slice(4)}.png`));
  const others = countFiles() + 1;
  const plans = SCALES.map((scale) => ({ scale, blocks: read.map(({ tiles, kB }) => joinTiles(tiles, kB * 1000 * scale)) }));
  const size = (plan: typeof plans[number]): number => others + plan.blocks.reduce((n, b) => n + b.length, 0);
  const plan = plans.find((p) => size(p) <= AIM) ?? plans.at(-1)!;

  read.forEach(({ name, layers }, g) => {
    mkdirSync(join(OUT, name), { recursive: true });
    const packs = plan.blocks[g]!.map(({ tx, ty, width, height, files }): PackEntry => {
      const pack = joinFiles(files);
      const hash = createHash('sha256').update(pack).digest('hex').slice(0, 12);
      writeFileSync(join(OUT, name, `${hash}.pack`), pack);
      const has = Array.from({ length: width * height }, (_, i) => {
        const id = tileId(tx + (i % width), ty + Math.floor(i / width));
        return layers.reduce((n, layer, k) => n | (files.has(`${layer}/${id}`) ? 1 << k : 0), 0);
      });
      return [hash, Math.ceil(pack.length / 1000), tx, ty, width, has];
    });
    index.groups[name] = { layers, packs };
  });
  writeFileSync(join(OUT, 'index.json'), JSON.stringify(index));

  // Read back the way the app does it.
  const packs = new Packs(OUT, {
    file: async (url) => new Uint8Array(readFileSync(url)).buffer,
    json: async (url) => JSON.parse(readFileSync(url, 'utf8')) as unknown,
  });
  let same = 0;
  for (const layer of Object.keys(index.layers)) {
    for (const id of (await packs.index(layer)).tiles) {
      const old = before.get(`${layer}/${id}`);
      if (!old || Buffer.compare(old, new Uint8Array(await packs.file(layer, id))) !== 0) throw new Error(`${layer}/${id} is not the same in its pack`);
      same++;
    }
  }
  if (same !== before.size) throw new Error(`${before.size - same} files are missing from the packs`);

  const total = countFiles();
  console.log(`${before.size} tiles and map pictures joined into packs, ${plan.scale} times the usual size. ${total} files to publish.`);
  if (total > MOST) throw new Error(`${total} files are too many to publish. Add a larger size to SCALES in tools/release/packs.ts.`);
}

if (import.meta.main) await packAll();
