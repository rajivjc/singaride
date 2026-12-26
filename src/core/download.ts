/**
 * Downloads that survive a bad connection.
 *
 * On a phone the connection comes and goes, and one that is lost often says nothing at all:
 * the download just never ends. So these are started again until they arrive, and only a
 * file that isn't there fails.
 */

/** Nothing at all has arrived for this long, in milliseconds, so what is running has been lost. */
const SILENCE = 20_000;
const FIRST_WAIT = 1000;
const LONGEST_WAIT = 30_000;
/** The rider is told after this long. Most gaps are shorter, and nobody notices them. */
const TELL_AFTER = 3000;
/** A file that fails this often in a row while others arrive has something wrong with it. */
const CHANCES = 3;
/** How often to ask again for a file that must be there. With the waits between, that is half a minute. */
const PATIENCE = 5;
/** Vite names these after what is in them, so whoever knows the name knows that there is such a file. */
const NAMED = /(^|\/)assets\//;

/** The file isn't there, or the server won't give it. Trying again won't help. */
export class Refused extends Error {}

/**
 * `low` for what the ride is good without for a while. On a slow connection the map then comes first.
 * `last` also waits while a cover hides a place that is still loading: for sounds, and what is behind a button.
 */
export type Priority = 'low' | 'last';

export interface FileOptions {
  /** Stops it. */
  signal?: AbortSignal;
  priority?: Priority;
  /** `reload` passes over what the browser remembers, such as that the file wasn't there. */
  cache?: 'reload';
  /**
   * The newest version of the app says that this file is there. A server that doesn't have it yet is
   * still being given that version, which takes some seconds. Files in `assets/` always count as such.
   */
  expected?: boolean;
}

export interface DownloadOptions {
  fetch?: typeof fetch;
  now?(): number;
}

export class Downloads {
  private readonly fetch: typeof fetch;
  private readonly now: () => number;
  /** When something last arrived, for any file. Files wait for each other on a slow connection. */
  private heard: number;
  /** When a whole file last arrived. */
  private succeeded = -Infinity;
  private waiting = new Set<() => void>();
  private troubleSince: number | null = null;
  private told = false;
  private lastMayCome: Promise<void> | null = null;
  /** Called with true when downloads have been failing for a while, and with false when they work again. */
  onTrouble: (trouble: boolean) => void = () => {};

  constructor({ fetch: get = (...args) => fetch(...args), now = () => performance.now() }: DownloadOptions = {}) {
    this.fetch = get;
    this.now = now;
    this.heard = now();
  }

  /** Files with the priority `last` are asked for once the returned function is called. */
  holdLast(): () => void {
    let go = (): void => {};
    this.lastMayCome = new Promise((done) => (go = done));
    return go;
  }

  /** Downloads have been failing for a while. */
  get inTrouble(): boolean {
    return this.told;
  }

  /** The whole file. Rejects if it isn't there, if only this one keeps failing, or if `signal` stops it. */
  async file(url: string, { signal, priority, cache, expected = NAMED.test(url) }: FileOptions = {}): Promise<ArrayBuffer> {
    if (priority === 'last') await this.lastMayCome;
    let chances = CHANCES;
    let patience = expected ? PATIENCE : 0;
    let last = this.now();
    for (let wait = FIRST_WAIT; ; wait = Math.min(wait * 2, LONGEST_WAIT)) {
      try {
        return await this.once(url, signal, priority, cache);
      } catch (error) {
        if (signal?.aborted) throw error;
        if (error instanceof Refused) {
          if (!expected) throw error;
          // The browser may only remember that it was missing once.
          if (cache === 'reload') {
            if (patience-- === 0) throw error;
            await this.pause(wait, signal);
          } else {
            cache = 'reload';
            wait /= 2;
          }
          continue;
        }
        if (this.succeeded > last && --chances === 0) throw error;
        last = this.now();
        this.failed();
        await this.pause(wait, signal);
      }
    }
  }

  async json(url: string, options?: FileOptions): Promise<unknown> {
    return JSON.parse(new TextDecoder().decode(await this.file(url, options)));
  }

  /** The connection is back, so there is no reason to wait any longer. */
  hurry(): void {
    for (const go of [...this.waiting]) go();
  }

  private async once(url: string, signal?: AbortSignal, priority?: Priority, cache?: 'reload'): Promise<ArrayBuffer> {
    const stop = new AbortController();
    const onAbort = (): void => stop.abort(signal!.reason);
    signal?.throwIfAborted();
    signal?.addEventListener('abort', onAbort);
    const since = this.now();
    const watch = setInterval(() => {
      if (this.now() - Math.max(since, this.heard) > SILENCE) stop.abort(new Error(`Nothing arrived for ${url}`));
    }, 1000);
    try {
      const response = await this.fetch(url, { signal: stop.signal, priority: priority && 'low', cache });
      this.heard = this.now();
      if (!response.ok) {
        const message = `${response.status} for ${url}`;
        // Too busy, or a server that is being restarted.
        throw response.status >= 500 || response.status === 429 || response.status === 408 ? new Error(message) : new Refused(message);
      }
      const parts: Uint8Array[] = [];
      let size = 0;
      const reader = response.body!.getReader();
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        this.heard = this.now();
        parts.push(value);
        size += value.length;
      }
      this.worked();
      const whole = new Uint8Array(size);
      let at = 0;
      for (const part of parts) {
        whole.set(part, at);
        at += part.length;
      }
      return whole.buffer;
    } finally {
      clearInterval(watch);
      signal?.removeEventListener('abort', onAbort);
    }
  }

  private failed(): void {
    this.troubleSince ??= this.now();
    if (this.told || this.now() - this.troubleSince < TELL_AFTER) return;
    this.told = true;
    this.onTrouble(true);
  }

  private worked(): void {
    this.succeeded = this.now();
    this.troubleSince = null;
    if (!this.told) return;
    this.told = false;
    this.onTrouble(false);
    this.hurry();
  }

  private pause(ms: number, signal?: AbortSignal): Promise<void> {
    return new Promise((resolve, reject) => {
      const end = (): void => {
        clearTimeout(timer);
        this.waiting.delete(go);
        signal?.removeEventListener('abort', stopped);
      };
      const go = (): void => {
        end();
        resolve();
      };
      const stopped = (): void => {
        end();
        reject(signal!.reason);
      };
      const timer = setTimeout(go, ms);
      this.waiting.add(go);
      signal?.addEventListener('abort', stopped);
    });
  }
}

/** The one the whole app uses. */
export const downloads = new Downloads();
