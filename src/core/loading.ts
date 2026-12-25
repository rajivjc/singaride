/**
 * How far the first load has come, for whoever shows it. Slow phones need a minute or more,
 * most of it to get ready what has long been downloaded, so tiles alone don't tell.
 */

/** In the order they happen, with the share of the wait that each takes on a slow phone. */
const PARTS = { app: 0.3, ground: 0.1, shaders: 0.15, picture: 0.1, tiles: 0.35 };
export type LoadingPart = keyof typeof PARTS;
const NAMES = Object.keys(PARTS) as LoadingPart[];

export class Loading {
  private readonly done = new Map<LoadingPart, number>();
  private highest = 0;
  private readonly holds = new Set<object>();
  private readonly listeners = new Set<(share: number) => void>();

  /** From 0 to 1. It never goes back. */
  get share(): number {
    return this.highest;
  }

  /** Whether a part is over. */
  has(part: LoadingPart): boolean {
    return this.done.get(part) === 1;
  }

  /** `done` goes from 0 to 1. A part that has begun means that the ones before it are over. */
  reach(part: LoadingPart, done = 1): void {
    this.done.set(part, Math.min(1, Math.max(0, done)));
    const last = NAMES.findLastIndex((name) => this.done.has(name));
    const share = NAMES.reduce((sum, name, i) => sum + PARTS[name] * (i < last ? 1 : this.done.get(name) ?? 0), 0);
    if (share <= this.highest) return;
    this.highest = Math.min(1, share);
    for (const fn of this.listeners) fn(this.highest);
  }

  /** The first view of a shared spot waits until the returned function is called, for something in it that isn't a tile. */
  hold(): () => void {
    const one = {};
    this.holds.add(one);
    return () => void this.holds.delete(one);
  }

  get held(): boolean {
    return this.holds.size > 0;
  }

  /** Calls `fn` now and whenever there is more. Returns how to stop. */
  watch(fn: (share: number) => void): () => void {
    this.listeners.add(fn);
    fn(this.highest);
    return () => void this.listeners.delete(fn);
  }
}

/** The one of this page. */
export const loading = new Loading();
export const percent = (share: number): string => `${Math.floor(share * 100)}%`;
