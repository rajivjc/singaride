import type { Place } from '../screens/places.ts';
import type { Goal } from './goals.ts';
import type { Happening, SwingPhysics } from './physics.ts';

/** A game from another module that the otter plays. The otter's own game shows the way and the card for it. */
export interface Outing {
  /** Where the arrow leads, or what the view turns to while the otter stands still. */
  readonly goal: Goal | null;
  /** Whether the goal is somewhere to get to, with an arrow and a pin, and not only something to look at. */
  readonly leads: boolean;
  /** What the pin says instead of the metres, if anything. */
  readonly far?: string | null;
  /** The card at the top: what to do, and how it goes. */
  readonly job: string;
  readonly found: string;
  /** The otter has come to where it begins. */
  arrived(): void;
  update(dt: number, otter: Readonly<SwingPhysics>): void;
  happening(what: Happening, otter: Readonly<SwingPhysics>): void;
  /** Ended by the player, or because something else begins. */
  stop(): void;
}

export const outing = {
  now: null as Outing | null,
  /** Takes the otter to where one begins. Null until the otter is out. */
  go: null as ((what: Outing, from: Place) => void) | null,
  /** It is over. The arrow is free for something else again. */
  end(): void {
    this.now = null;
  },
  /** News, in the one line at the bottom that is for it. */
  say: (_words: string, _seconds?: number): void => {},
};
