/**
 * Sculpts the animals and writes src/modules/animals/animals.model.
 *
 *   npm run animals:model            all of them, about a minute
 *   npm run animals:model cat        only these; the rest come from the last run
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { MeshoptSimplifier } from 'meshoptimizer';
import { KINDS, type Kind } from '../../src/modules/animals/rigs.ts';
import type { PartData } from '../../src/modules/bike/modelfile.ts';
import { packModel } from '../bike-model/pack.ts';
import { sculptEgret, sculptMynah, sculptPigeon } from './birds.ts';
import { sculptCat } from './cat.ts';
import { sculptOtter } from './otter.ts';
import type { Model } from './sculpt.ts';

/** Triangles from a few metres and from across the street, and the animal's length. */
const RECIPES: Record<Kind, { sculpt: (coarse?: boolean) => Model; mid: number; low: number; size: number }> = {
  mynah: { sculpt: sculptMynah, mid: 3200, low: 700, size: 0.23 },
  pigeon: { sculpt: sculptPigeon, mid: 2800, low: 700, size: 0.32 },
  egret: { sculpt: sculptEgret, mid: 3000, low: 700, size: 0.6 },
  otter: { sculpt: sculptOtter, mid: 3600, low: 620, size: 1.1 },
  cat: { sculpt: sculptCat, mid: 3600, low: 620, size: 0.7 },
};
const OUT = 'src/modules/animals/animals.model';
const CACHE = 'node_modules/.cache/animals';
type Levels = { near: PartData; far: PartData };

if (isMainThread) {
  const only = process.argv.slice(2) as Kind[];
  const unknown = only.filter((k) => !KINDS.includes(k));
  if (unknown.length) throw new Error(`No animal called ${unknown.join(', ')}. Choose from ${KINDS.join(', ')}`);
  await mkdir(CACHE, { recursive: true });
  const { deserialize, serialize } = await import('node:v8');
  const made = await Promise.all(KINDS.map(async (kind): Promise<Levels> => {
    if (only.length && !only.includes(kind)) return deserialize(await readFile(`${CACHE}/${kind}.bin`)) as Levels;
    const levels = await new Promise<Levels>((resolve, reject) => {
      new Worker(new URL(import.meta.url), { workerData: kind }).once('message', resolve).once('error', reject);
    });
    await writeFile(`${CACHE}/${kind}.bin`, serialize(levels));
    return levels;
  }));
  const parts: Record<string, PartData> = {};
  KINDS.forEach((kind, i) => {
    parts[kind] = made[i]!.near;
    parts[`${kind}-far`] = made[i]!.far;
  });
  const file = await packModel(parts);
  await writeFile(OUT, file);
  console.table(Object.fromEntries(KINDS.map((kind, i) => {
    const { near, far } = made[i]!;
    return [kind, { corners: near.position.length / 4, near: near.index.length / 3, mid: near.mid!.length / 3, far: far.index.length / 3, 'far corners': far.position.length / 4 }];
  })));
  console.log(`${OUT}: ${(file.length / 1024).toFixed(0)} KB`);
} else {
  await MeshoptSimplifier.ready;
  const { sculpt, mid, low, size } = RECIPES[workerData as Kind];
  parentPort!.postMessage({ near: sculpt().near(mid, size), far: sculpt(true).far(low, size) } satisfies Levels);
}
