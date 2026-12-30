import { RIDES } from './rides.ts';
import type { Happening, SwingPhysics } from './physics.ts';

export type Trick = 'somersault' | 'backflip' | 'twist' | 'roll';

const TRICKS: Record<Trick, { name: string; worth: number }> = {
  somersault: { name: 'Somersault', worth: 100 },
  backflip: { name: 'Backflip', worth: 130 },
  twist: { name: 'Twist', worth: 120 },
  roll: { name: 'Barrel roll', worth: 140 },
};
/** Tricks that go together, the grandest first. Each needs the last few to be like this. */
export const COMBOS: readonly { name: string; how: string; worth: number; of: number; fits: (last: readonly Trick[]) => boolean; ends?: true }[] = [
  { name: 'Whole hawker centre', how: 'All four tricks in a row', worth: 700, of: 4, fits: (l) => new Set(l).size === 4, ends: true },
  { name: 'Rojak', how: 'Three different tricks in a row', worth: 320, of: 3, fits: (l) => new Set(l).size === 3 },
  { name: 'Kueh lapis', how: 'The same trick three times', worth: 260, of: 3, fits: (l) => new Set(l).size === 1, ends: true },
  { name: 'Roti prata', how: 'Somersault and backflip', worth: 160, of: 2, fits: (l) => l.includes('somersault') && l.includes('backflip') },
  { name: 'Teh tarik', how: 'Twist and barrel roll', worth: 160, of: 2, fits: (l) => l.includes('twist') && l.includes('roll') },
];
const TIMING = { name: 'Well let go', worth: 50, from: 0.7 };
const SKIM = { name: 'Street skim', worth: 60, below: 4.5, speed: 26 };
const SKIP = { name: 'Skipping stone', worth: 60, leaps: 3 };
const BUZZ = { name: 'Bus buzz', worth: 150 };
const FEATHERS = { name: 'Got feathers', worth: 300 };
/** On its back, where it takes a good landing, and from the street. */
const TICKLE = { name: 'Tickle', back: 300, street: 100 };
const SURF = { worth: 250, after: 0.8, again: 2.5 };
/** What a soft landing adds to a run of so many tricks, as a share of it. */
const LANDING = { name: 'Soft landing', share: 0.25, below: 14, streak: 3 };
/** Most that a streak multiplies by, and seconds for which it lasts without anything new. */
export const MOST = 10;
export const LASTS = 9;
/** The same trick again is worth less, and less each time, but never nothing. The same goes for a combo. */
const AGAIN = 0.5;
const LEAST = 0.125;
/** Seconds up a wall after which a streak is over. */
const CLINGING = 2;

export interface Shown { text: string; points: number; /** Head over heels, rather than well timed or close to the ground. */ turned: boolean; /** Several tricks that go together. */ combo: boolean }

/** Points for tricks. Each one in a row without coming down counts for more, and some go together. */
export class Score {
  points = 0;
  /** Tricks since the last landing. */
  streak = 0;
  /** What the streak has brought so far. */
  run = 0;
  best: number;
  /** Seconds that the streak still lasts. */
  left = 0;
  private last = { trick: '', combo: '', same: 0 };
  private turns: Trick[] = [];
  private leaps = 0;
  private skimmed = false;
  private wall = 0;
  private surfed = 0;
  private readonly show: (what: Shown) => void;
  private readonly ended: (streak: number, run: number, best: boolean) => void;

  constructor(best: number, on: { show: (what: Shown) => void; ended: (streak: number, run: number, best: boolean) => void }) {
    this.best = best;
    this.show = on.show;
    this.ended = on.ended;
  }

  trick(what: Trick): void {
    const { name, worth } = TRICKS[what];
    this.add(name, worth, { turned: true });
    this.turns = [...this.turns.slice(-3), what];
    const combo = COMBOS.find(({ of, fits }) => this.turns.length >= of && fits(this.turns.slice(-of)));
    if (!combo) return;
    this.add(combo.name, combo.worth, { combo: true });
    if (combo.ends) this.turns = [];
  }

  /** Close past a bus that is on the move. */
  buzz(): void {
    this.add(BUZZ.name, BUZZ.worth);
  }

  /** The mynah has been grabbed. */
  feathers(): void {
    this.add(FEATHERS.name, FEATHERS.worth);
  }

  /** The lizard laughs. */
  tickle(fromStreet = false): void {
    this.add(TICKLE.name, fromStreet ? TICKLE.street : TICKLE.back);
  }

  happening(what: Happening, physics: Readonly<SwingPhysics>): void {
    if (what === 'let-go' && physics.timing >= TIMING.from) this.add(TIMING.name, TIMING.worth);
    if (what === 'tie') this.skimmed = false;
    if (what === 'leap') {
      this.leaps++;
      if (this.leaps % SKIP.leaps === 0) this.add(SKIP.name, SKIP.worth);
    } else if (what !== 'splash') this.leaps = 0;
    // The roof of a bus is not the end of it.
    if (what !== 'land' || physics.carrier) return;
    if (this.streak >= LANDING.streak && physics.impact < LANDING.below) this.give(LANDING.name, Math.round((this.run * LANDING.share) / 10) * 10);
    this.end();
  }

  update(dt: number, { mode, rope, height, speed, carrier }: Readonly<SwingPhysics>): void {
    if (mode === 'rope' && rope && !rope.up && !this.skimmed && height < SKIM.below && speed > SKIM.speed) {
      this.skimmed = true;
      this.add(SKIM.name, SKIM.worth);
    }
    const before = this.surfed;
    this.surfed = carrier ? this.surfed + dt : 0;
    const times = (t: number): number => Math.floor((t - SURF.after) / SURF.again);
    if (this.surfed >= SURF.after && times(this.surfed) > times(before)) this.add(RIDES[carrier?.ride ?? 'bus'].surf, SURF.worth);
    this.wall = mode === 'wall' ? this.wall + dt : 0;
    if (this.streak === 0) return;
    this.left -= dt;
    // Off the bus and on to the pavement.
    if (this.left <= 0 || this.wall > CLINGING || (mode === 'ground' && !carrier && before > 0)) this.end();
  }

  end(): void {
    const { streak, run } = this;
    this.streak = this.run = this.left = 0;
    this.last = { trick: '', combo: '', same: 0 };
    this.turns = [];
    if (streak === 0) return;
    const best = run > this.best;
    if (best) this.best = run;
    this.ended(streak, run, best);
  }

  /** Points on top, that no streak multiplies. */
  private give(text: string, points: number): void {
    this.points += points;
    this.run += points;
    this.show({ text, points, turned: false, combo: false });
  }

  private add(name: string, worth: number, { turned = false, combo = false } = {}): void {
    this.streak++;
    this.left = LASTS;
    const { last } = this;
    let fresh = 1;
    if (combo) {
      if (name === last.combo) fresh = AGAIN;
      last.combo = name;
    } else {
      last.same = name === last.trick ? last.same + 1 : 0;
      last.trick = name;
      fresh = Math.max(LEAST, AGAIN ** last.same);
    }
    const points = Math.round((worth * Math.min(MOST, this.streak) * fresh) / 5) * 5;
    this.points += points;
    this.run += points;
    this.show({ text: name, points, turned, combo });
  }
}
