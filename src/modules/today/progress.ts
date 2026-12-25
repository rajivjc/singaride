import { Track } from './track.ts';

const KEY = 'ride-day';
const VERSION = 1;
type Store = Pick<Storage, 'getItem' | 'setItem'>;

interface Kept {
  version: number;
  /** The date of the ride that this is about. */
  date: string;
  found: number;
  riding: boolean;
  metres: number;
  lines: number[][];
  /** How many rides of the day were finished in all. */
  done: number;
}

const isKept = (v: Kept | null): v is Kept =>
  v?.version === VERSION && typeof v.date === 'string' && Number.isInteger(v.found) && v.found >= 0 && Number.isFinite(v.metres) && Number.isInteger(v.done)
  && Array.isArray(v.lines) && v.lines.every((l) => Array.isArray(l) && l.every(Number.isFinite));

/** How far the rider is with the ride of the day, kept in the browser. */
export class Progress {
  date = '';
  found = 0;
  /** True while the clues are on the screen. */
  riding = false;
  done = 0;
  track = new Track();
  private readonly store: Store | null;

  constructor(store: Store | null) {
    this.store = store;
    try {
      const kept = JSON.parse(store?.getItem(KEY) ?? 'null') as Kept | null;
      if (!isKept(kept)) return;
      this.date = kept.date;
      this.found = kept.found;
      this.riding = kept.riding;
      this.done = kept.done;
      this.track = new Track(kept.lines, kept.metres);
    } catch {}
  }

  /** Begins a ride, or the same one again. */
  begin(date: string): void {
    this.date = date;
    this.found = 0;
    this.track = new Track();
  }

  save(): void {
    const { date, found, riding, done, track } = this;
    // Storage can be full or switched off. The ride works without it.
    try {
      this.store?.setItem(KEY, JSON.stringify({ version: VERSION, date, found, riding, done, metres: Math.round(track.metres), lines: track.lines } satisfies Kept));
    } catch {}
  }
}
