import type { Name, Recipes } from './recipes.ts';
import type { Answer, Job } from './worker.ts';

/**
 * Makes what takes long at the start in the background, while the app sets up the rest. On a
 * slow phone that saves seconds. What it makes is the same as when the main thread does it,
 * which happens where a worker can't run or can't draw.
 */
type Made<N extends Name> = ReturnType<Recipes[N]>;

/** The parts of a Worker used here, so that tests can stand in for one. */
export interface Helper {
  postMessage(job: Job): void;
  terminate(): void;
  onmessage: ((event: MessageEvent<Answer>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
}

/** The longest first, so that the helpers are done at about the same time. */
const ORDER: readonly Name[] = ['vehicles', 'facades', 'people', 'leaves'];
const HELPERS = 2;

const start = (): Helper => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });

interface Order {
  promise: Promise<unknown>;
  resolve(made: unknown): void;
  reject(reason: unknown): void;
}

function takeOrder(): Order {
  let [resolve, reject]: [Order['resolve'], Order['reject']] = [() => {}, () => {}];
  const promise = new Promise((yes, no) => ([resolve, reject] = [yes, no]));
  // Whoever asks for it hears of a failure, also when that is later.
  promise.catch(() => {});
  return { promise, resolve, reject };
}

export class Workshop {
  private readonly create: () => Helper;
  private readonly orders = new Map<Name, Order>();
  private open = false;
  private small = false;

  constructor(create: () => Helper = start) {
    this.create = create;
  }

  /** Starts on everything. `small` is for devices with little memory that can read packed pictures. */
  begin(small = false): void {
    if (this.open) return;
    this.open = true;
    this.small = small;
    const waiting = [...ORDER];
    for (const name of ORDER) this.orders.set(name, takeOrder());
    for (let i = 0; i < HELPERS; i++) this.hire(waiting);
  }

  private hire(waiting: Name[]): void {
    let at: Name | undefined;
    let helper: Helper | null = null;
    const next = (): void => {
      at = waiting.shift();
      if (at) helper!.postMessage({ name: at, small: this.small });
      else helper!.terminate();
    };
    const giveUp = (reason: unknown): void => {
      console.warn('This is made on the main thread, because a worker could not run:', reason);
      helper?.terminate();
      // The other helper may be as unable as this one, so it gets no more either.
      for (const name of [at, ...waiting.splice(0)]) if (name) void this.makeHere(name);
    };
    try {
      helper = this.create();
      helper.onmessage = ({ data }) => {
        if ('made' in data) this.orders.get(data.name)!.resolve(data.made);
        else void this.makeHere(data.name);
        next();
      };
      helper.onerror = (event) => giveUp(event.message || 'it could not be loaded');
      next();
    } catch (error) {
      giveUp(error);
    }
  }

  private async makeHere(name: Name): Promise<void> {
    const { resolve, reject } = this.orders.get(name)!;
    try {
      const { RECIPES } = await import('./recipes.ts');
      resolve(RECIPES[name](this.small));
    } catch (error) {
      reject(error);
    }
  }

  /** Hands over what was made. The next one to ask gets the same. */
  get<N extends Name>(name: N): Promise<Made<N>> {
    this.begin();
    return this.orders.get(name)!.promise as Promise<Made<N>>;
  }
}

export const workshop = new Workshop();
