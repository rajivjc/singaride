import type { Place, Spot } from '../screens/places.ts';
import type { IconName } from '../screens/element.ts';

export type Who = 'bike' | 'otter';

/** One line in the Play window. */
export interface Game {
  id: string;
  order: number;
  title: string;
  about: string;
  icon: IconName;
  colour: string;
  who: readonly Who[];
  /** How far one has come, in a few words. */
  state(): string;
  /** Opens its own window, or begins. Whoever it needs comes out by itself. */
  open(): void | Promise<void>;
}

/** The game that is on. There is one at a time. */
export interface Now {
  id: string;
  title: string;
  /** Who it needs, or null if it goes on with either. */
  needs: Who | null;
  stop(): void;
}

/** What the otter does as soon as it is out. */
export interface Errand {
  /** Where it comes out, if not here. */
  from?: Place | Spot;
  then?: () => void;
}

/** How the big map puts it for the otter. */
export const BY_STRING = { go: 'Swing from here', hint: 'to swing from there', pin: 'The otter starts at the pin' };

const listeners = new Set<() => void>();
const changed = (): void => {
  for (const fn of listeners) fn();
};

/**
 * What the bike, the otter and the games know about each other. Each game says what it is and when it is
 * on, and the buttons at the top, the Play window and the way from one to the other all go by that.
 */
export const hub = {
  games: [] as Game[],
  now: null as Now | null,
  who: 'bike' as Who,
  /** Picked on the start screen, for a game that goes with either. */
  wants: 'bike' as Who,
  /** The otter is on its way. */
  coming: false,
  /** Null in the practice area. */
  asOtter: null as ((errand?: Errand) => void) | null,
  asBike: (): void => {},
  /** Opens the Play window. */
  open: (): void => {},

  /** A game begins, and the one before is over. */
  begin(now: Now): void {
    const before = this.now;
    this.now = now;
    if (before && before.id !== now.id) before.stop();
    changed();
  },
  /** It is over, unless another one has begun. */
  end(...ids: string[]): void {
    if (!this.now || !ids.includes(this.now.id)) return;
    this.now = null;
    changed();
  },
  become(who: Who, coming = false): void {
    if (who === this.who && coming === this.coming) return;
    this.who = who;
    if (!coming) this.wants = who;
    this.coming = coming;
    changed();
  },
  onChange(fn: () => void): void {
    listeners.add(fn);
  },
};
