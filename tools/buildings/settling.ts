/** Runs settle.ts for several tiles at once, because it is the slowest step of the build. */
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import type { Mesh } from './mesh.ts';
import { settle, type Raw } from './settle.ts';

if (!isMainThread) {
  parentPort!.on('message', (raws: Raw[]) => {
    settle(raws);
    parentPort!.postMessage(raws);
  });
}

export class Settling {
  private readonly idle: Worker[];
  private readonly all: Worker[];
  private readonly queue: ((worker: Worker) => void)[] = [];

  constructor() {
    this.all = Array.from({ length: Math.max(1, Math.min(8, availableParallelism())) }, () => new Worker(new URL(import.meta.url)));
    this.idle = [...this.all];
  }

  async settle(meshes: Mesh[]): Promise<void> {
    const worker = this.idle.pop() ?? await new Promise<Worker>((free) => this.queue.push(free));
    const raws = await new Promise<Raw[]>((done, fail) => {
      const failed = (error: Error): void => fail(error);
      worker.once('error', failed);
      worker.once('message', (result: Raw[]) => {
        worker.off('error', failed);
        done(result);
      });
      worker.postMessage(meshes.map(({ position, colour, index }): Raw => ({
        position: Float64Array.from(position), colour: Float64Array.from(colour), index: Uint32Array.from(index),
      })));
    });
    const next = this.queue.shift();
    if (next) next(worker);
    else this.idle.push(worker);
    raws.forEach((raw, i) => {
      const { position, colour } = meshes[i]!;
      for (let k = 0; k < position.length; k++) {
        position[k] = raw.position[k]!;
        colour[k] = raw.colour[k]!;
      }
    });
  }

  async close(): Promise<void> {
    await Promise.all(this.all.map((worker) => worker.terminate()));
  }
}
