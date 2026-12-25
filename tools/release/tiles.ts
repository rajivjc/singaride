/**
 * Makes every tile in dist/ smaller. `npm run build` runs this before packs.ts. See README.md.
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { join } from 'node:path';
import { Worker, isMainThread, parentPort, threadId, workerData } from 'node:worker_threads';
import { gunzipSync } from 'node:zlib';
import { SMALL_VERSION } from '../../src/world/tilefile.ts';
import { mustMatch, shrink } from './smaller.ts';

const TILES = 'dist/tiles';
/** Tiles that were done before, by their contents, because most stay the same from one build to the next. */
const KEPT = 'node_modules/.cache/smaller-tiles';
const HERE = import.meta.dirname;
/** Part of every name in the cache, so that a change to the packing starts it afresh. */
const RECIPE = createHash('sha256')
  .update(readFileSync(join(HERE, 'smaller.ts'))).update(readFileSync(join(HERE, '../../src/world/tilefile.ts'))).digest('hex');

const exact = (b: Uint8Array): ArrayBuffer => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;

async function work(files: string[]): Promise<{ before: number; after: number }> {
  const total = { before: 0, after: 0 };
  for (const file of files) {
    const old = readFileSync(file);
    const kept = join(KEPT, createHash('sha256').update(RECIPE).update(old).digest('hex'));
    let small: Uint8Array;
    if (existsSync(kept)) small = readFileSync(kept);
    else {
      const plain = gunzipSync(old);
      // Done already, when this is run twice on one build.
      small = plain.readUInt32LE(4) === SMALL_VERSION ? old : shrink(exact(plain));
      await mustMatch(exact(old), exact(small)).catch((error: Error) => {
        throw new Error(`${file}: ${error.message}`);
      });
      // Written beside it first, so that a build that is stopped leaves no half a file.
      const half = `${kept}.${threadId}`;
      writeFileSync(half, small);
      renameSync(half, kept);
    }
    if (small.length < old.length) writeFileSync(file, small);
    total.before += old.length;
    total.after += Math.min(small.length, old.length);
  }
  return total;
}

if (isMainThread) {
  mkdirSync(KEPT, { recursive: true });
  // They are in packs already when this is run twice on one build.
  const files = !existsSync(TILES) ? [] : readdirSync(TILES, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.tile')).map((f) => join(TILES, f));
  const count = Math.max(1, availableParallelism());
  const totals = await Promise.all(Array.from({ length: count }, (_, i) => new Promise<{ before: number; after: number }>((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: files.filter((_, n) => n % count === i) });
    worker.once('message', resolve);
    worker.once('error', reject);
  })));
  const sum = (key: 'before' | 'after'): string => (totals.reduce((t, x) => t + x[key], 0) / 1e6).toFixed(1);
  console.log(`${files.length} tiles made smaller: ${sum('before')} to ${sum('after')} MB`);
} else {
  parentPort!.postMessage(await work(workerData as string[]));
}
