import { prepareTile } from './prepare.ts';
import type { Answer, Job } from './tile-worker.ts';
import type { Tile } from './tilefile.ts';

const WORKERS = 2;

/** The parts of a Worker used here, so that tests can stand in for one. */
export interface Helper {
  postMessage(message: Job, transfer: Transferable[]): void;
  terminate(): void;
  onmessage: ((event: MessageEvent<Answer>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
}

const start = (): Helper => new Worker(new URL('./tile-worker.ts', import.meta.url), { type: 'module' });

/**
 * Turns .tile files into tiles in the background. The file's memory is handed over,
 * so it cannot be used again. If workers cannot run here, the main thread does it.
 */
export function createPreparer(create: () => Helper = start): (file: ArrayBuffer) => Promise<Tile> {
  const jobs = new Map<number, { resolve(tile: Tile): void; reject(error: Error): void }>();
  let helpers: Helper[] | null = [];
  let last = 0;

  const giveUp = (reason: unknown): void => {
    if (!helpers) return;
    console.warn('Tiles are prepared on the main thread, because a worker could not run:', reason);
    for (const helper of helpers) helper.terminate();
    helpers = null;
    // Their files are gone, so these have to be fetched again.
    for (const { reject } of jobs.values()) reject(new Error('The worker stopped'));
    jobs.clear();
  };

  const hire = (): Helper => {
    const helper = create();
    helper.onmessage = ({ data }) => {
      const job = jobs.get(data.id);
      jobs.delete(data.id);
      if ('tile' in data) job?.resolve(data.tile);
      else job?.reject(new Error(data.error));
    };
    helper.onerror = (event) => giveUp(event.message || 'it could not be loaded');
    return helper;
  };

  return (file) => {
    try {
      while (helpers && helpers.length < WORKERS) helpers.push(hire());
    } catch (error) {
      giveUp(error);
    }
    if (!helpers) return prepareTile(file);
    const id = ++last;
    const helper = helpers[id % WORKERS]!;
    return new Promise((resolve, reject) => {
      jobs.set(id, { resolve, reject });
      helper.postMessage({ id, file }, [file]);
    });
  };
}
