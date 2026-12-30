import { isTime, type TimeOfDay } from '../look/evening.ts';

/**
 * Getting back to the ride after the browser has cut it short.
 *
 * Phones do that when memory runs low: they take the graphics card away from the page, or
 * end the page and load it again. Either way the rider goes on from where they were.
 */

export interface Place {
  x: number;
  y: number;
  z: number;
  heading: number;
  time: TimeOfDay;
}
interface Note extends Place {
  /**
   * `seen` while someone is looking at it, `hidden` behind another tab or app, `lost` when the
   * graphics card was taken away, and `left` when another page took its place.
   */
  state: 'seen' | 'hidden' | 'lost' | 'left';
  /** What the page's address asked for. */
  asked: string;
  /** When this was written, in milliseconds since 1970. */
  at: number;
  /** When earlier rides were cut short, in milliseconds since 1970. */
  cuts: number[];
}
type Store = Pick<Storage, 'getItem' | 'setItem'>;
/** How the browser says this page came about. */
export type Visit = 'new' | 'reload' | 'back';

export interface Resumed extends Place {
  /** Draw less from now on, because the last ride was probably too much for this device. */
  lighter: boolean;
}

const KEY = 'ride-cut-short';
const EVERY = 3000;
/** Milliseconds within which a phone has loaded a page again after ending it. */
const FRESH = 60_000;
/** Three in this many milliseconds, and the page stops starting again by itself. */
const SOON = 5 * 60_000;
const MOST = 3;

const isPlace = (v: Partial<Place>): boolean => [v.x, v.y, v.z, v.heading].every(Number.isFinite) && isTime(v.time);

function readNote(store: Store): Note | null {
  try {
    const note = JSON.parse(store.getItem(KEY) ?? 'null') as Note | null;
    return note && isPlace(note) && Array.isArray(note.cuts) ? note : null;
  } catch {
    return null;
  }
}

export class Resume {
  /** Where the last ride was cut short, if this page load follows from that. */
  readonly from: Resumed | null;
  private cuts: number[];
  private readonly stores: Store[];
  private readonly now: () => number;
  private readonly asked: string;

  /**
   * `store` belongs to this tab. `shared` belongs to all tabs, for browsers that open a new tab
   * in place of one that they have ended.
   */
  constructor(store: Store | null, { visit, touch, shared = null, asked = '', now = Date.now }: {
    visit: Visit; touch: boolean; shared?: Store | null; asked?: string; now?: () => number;
  }) {
    this.stores = [store, shared].filter((s) => s !== null);
    this.now = now;
    this.asked = asked;
    const own = store && readNote(store);
    const last = touch && shared && readNote(shared);
    // A note about a tab that someone was looking at a moment ago can only be from a page that was ended.
    const other = last && last.state !== 'hidden' && last.state !== 'left' && now() - last.at < FRESH ? last : null;
    const note = own ?? other;
    this.cuts = note?.cuts.filter((t) => now() - t < SOON) ?? [];
    this.from = null;
    if (!note) return;
    if (note.state === 'left') {
      // Such as after a look at a saved picture that opened in place of the ride.
      if (visit === 'back') this.from = { x: note.x, y: note.y, z: note.z, heading: note.heading, time: note.time, lighter: false };
      return;
    }
    // Phones may call it a new visit when they load a page again that they had ended. A link to another spot really is one.
    if (visit === 'new' && (!touch || note.asked !== asked)) return;
    // Phones end pages behind other apps all the time. That says nothing about this one.
    if (note.state !== 'hidden') this.cuts.push(now());
    const { x, y, z, heading, time } = note;
    // A computer may lose its graphics card once for its own reasons, such as going to sleep.
    if (this.cuts.length < MOST) this.from = { x, y, z, heading, time, lighter: note.state !== 'hidden' && (touch || this.cuts.length > 1) };
  }

  /** False once it has happened too often. Then it's up to the rider. */
  get mayStartAgain(): boolean {
    return this.cuts.filter((t) => this.now() - t < SOON).length < MOST - 1;
  }

  note({ x, y, z, heading, time }: Place, state: Note['state']): void {
    const text = JSON.stringify({ x, y, z, heading, time, state, asked: this.asked, at: this.now(), cuts: this.cuts } satisfies Note);
    for (const store of this.stores) {
      try {
        store.setItem(KEY, text);
      } catch {
        // Storage is full or switched off. The ride then starts from the beginning.
      }
    }
  }
}

function storeFor(who: 'tab' | 'all tabs'): Store | null {
  try {
    return who === 'tab' ? sessionStorage : localStorage;
  } catch {
    return null;
  }
}

function openResume(): Resume {
  const params = new URLSearchParams(location.search);
  const visit = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  const { wasDiscarded = false } = document as { wasDiscarded?: boolean };
  const paused = params.has('paused');
  const touch = matchMedia('(pointer: coarse)').matches;
  return new Resume(paused ? null : storeFor('tab'), {
    visit: wasDiscarded || visit?.type === 'reload' ? 'reload' : visit?.type === 'back_forward' ? 'back' : 'new',
    touch,
    asked: location.search,
    shared: paused || !touch ? null : storeFor('all tabs'),
  });
}

/** Read once, before anything decides where to start. */
export const resume = openResume();

/** Keeps the note up to date. Call it when the ride begins. Gives a way to do that at once. */
export function watchRide(canvas: HTMLCanvasElement, place: () => Place, onLost: (startAgain: (() => void) | null) => void): () => void {
  let lost = false;
  const write = (): void => {
    if (!lost) resume.note(place(), document.hidden ? 'hidden' : 'seen');
  };
  write();
  setInterval(write, EVERY);
  document.addEventListener('visibilitychange', write);
  addEventListener('pageshow', write);
  addEventListener('pagehide', () => {
    if (!lost) resume.note(place(), 'left');
  });

  canvas.addEventListener('webglcontextlost', () => {
    if (lost) return;
    lost = true;
    resume.note(place(), document.hidden ? 'hidden' : 'lost');
    const again = (): void => location.reload();
    if (!resume.mayStartAgain) return onLost(null);
    onLost(again);
    // Only while someone is looking, because a page in the background would lose it again.
    const whenSeen = (): void => {
      if (document.hidden) return;
      document.removeEventListener('visibilitychange', whenSeen);
      setTimeout(again, 1500);
    };
    document.addEventListener('visibilitychange', whenSeen);
    whenSeen();
  });
  return write;
}
