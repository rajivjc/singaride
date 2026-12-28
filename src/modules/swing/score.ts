import type { Happening, SwingPhysics } from './physics.ts';

export type Trick = 'somersault' | 'backflip' | 'twist';

const TRICKS: Record<Trick, { name: string; worth: number }> = {
  somersault: { name: 'Somersault', worth: 100 },
  backflip: { name: 'Backflip', worth: 130 },
  twist: { name: 'Twist', worth: 120 },
};
const TIMING = { name: 'Well let go', worth: 50, from: 0.7 };
const SKIM = { name: 'Street skim', worth: 60, below: 4.5, speed: 26 };
const SKIP = { name: 'Skipping stone', worth: 60, leaps: 3 };
/** Most that a streak multiplies by, and seconds for which it lasts without anything new. */
const MOST = 10;
const LASTS = 9;
/** The same trick again and again is worth less. */
const AGAIN = 0.5;
/** Seconds up a wall after which a streak is over. */
const CLINGING = 2;

export interface Shown { text: string; points: number; /** Head over heels, rather than well timed or close to the ground. */ turned: boolean }

/** Points for tricks. Each one in a row without coming down counts for more. */
export class Score {
  points = 0;
  /** Tricks since the last landing. */
  streak = 0;
  /** What the streak has brought so far. */
  run = 0;
  best: number;
  private left = 0;
  private last = '';
  private leaps = 0;
  private skimmed = false;
  private wall = 0;
  private readonly show: (what: Shown) => void;
  private readonly ended: (streak: number, run: number, best: boolean) => void;

  constructor(best: number, on: { show: (what: Shown) => void; ended: (streak: number, run: number, best: boolean) => void }) {
    this.best = best;
    this.show = on.show;
    this.ended = on.ended;
  }

  trick(what: Trick): void {
    const { name, worth } = TRICKS[what];
    this.add(name, worth, true);
  }

  /** Points for something other than a trick. */
  give(points: number): void {
    this.points += Math.round(points);
  }

  happening(what: Happening, physics: Readonly<SwingPhysics>): void {
    if (what === 'let-go' && physics.timing >= TIMING.from) this.add(TIMING.name, TIMING.worth);
    if (what === 'tie') this.skimmed = false;
    if (what === 'leap') {
      this.leaps++;
      if (this.leaps % SKIP.leaps === 0) this.add(SKIP.name, SKIP.worth);
    } else if (what !== 'splash') this.leaps = 0;
    if (what === 'land') this.end();
  }

  update(dt: number, { mode, rope, height, speed }: Readonly<SwingPhysics>): void {
    if (mode === 'rope' && rope && !rope.up && !this.skimmed && height < SKIM.below && speed > SKIM.speed) {
      this.skimmed = true;
      this.add(SKIM.name, SKIM.worth);
    }
    this.wall = mode === 'wall' ? this.wall + dt : 0;
    if (this.streak === 0) return;
    this.left -= dt;
    if (this.left <= 0 || this.wall > CLINGING) this.end();
  }

  end(): void {
    const { streak, run } = this;
    this.streak = this.run = 0;
    this.last = '';
    if (streak === 0) return;
    const best = run > this.best;
    if (best) this.best = run;
    this.ended(streak, run, best);
  }

  private add(name: string, worth: number, turned = false): void {
    this.streak++;
    this.left = LASTS;
    const points = Math.round(worth * Math.min(MOST, this.streak) * (name === this.last ? AGAIN : 1));
    this.last = name;
    this.points += points;
    this.run += points;
    this.show({ text: name, points, turned });
  }
}
