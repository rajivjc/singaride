/** Prepares tiles away from the main thread. See workers.ts. */
import { buffersOf, prepareTile } from './prepare.ts';
import type { Tile } from './tilefile.ts';

export interface Job {
  id: number;
  file: ArrayBuffer;
}

export type Answer = { id: number; tile: Tile } | { id: number; error: string };

const answer = (message: Answer, transfer: ArrayBuffer[] = []): void => self.postMessage(message, { transfer });

self.onmessage = async ({ data: { id, file } }: MessageEvent<Job>): Promise<void> => {
  try {
    const tile = await prepareTile(file);
    answer({ id, tile }, [...buffersOf(tile)]);
  } catch (error) {
    answer({ id, error: error instanceof Error ? error.message : String(error) });
  }
};
