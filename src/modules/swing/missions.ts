import type { Vector3 } from 'three';
import { Beast, TICKLES } from './beast.ts';
import { Bus } from './bus.ts';
import buses from './buses.json' with { type: 'json' };
import type { Goal } from './goals.ts';
import type { Happening, SwingPhysics } from './physics.ts';
import { better, medalFor, type Medal, type Run } from './runs.ts';
import { GRABS, roundOf, Thief } from './thief.ts';

/** What spills it: a hard landing, a jerk, a dip in the river, a trick. Shares of the bag. */
const SPILLS = {
  /** From this impact on, in metres a second, and for each more. */
  land: 16, landEach: 0.012,
  /** From this many metres a second in one go, and for each more. */
  jerk: 11, jerkEach: 0.01,
  splash: 0.06, trick: 0.05,
  /** No bump costs more than this, and the bumps right after it, in seconds, are part of it. */
  most: 0.12, calm: 1,
  /** All that is for a mission of so many seconds. On a longer way each bump costs less. */
  way: 150,
};
/** Seconds to look around before it starts. */
const COUNT = 3;

export interface Result {
  run: Run;
  /** Seconds, points or a share. Null if it didn't work out. */
  value: number | null;
  medal: Medal | null;
  /** Better than ever before in this browser. */
  best: boolean;
  /** Never done before. */
  first: boolean;
  /** One line on how it went. */
  words: string;
}

export interface MissionsOn {
  say: (text: string) => void;
  /** Has the arrow point there and nowhere else, or to any bag again. */
  send: (to: Goal | null) => void;
  cheer: () => void;
  /** A second less until it starts, and then 0. */
  count: (left: number) => void;
  /** The mynah has been grabbed, and has got away again if anything is `left`. */
  grab: (left: number) => void;
  over: (result: Result) => void;
}

/** How well each run has gone, by its id. */
export type Records = Record<string, number>;

/** One mission at a time: in time, before the bus, without spilling it, or with as many points as one can. */
export class Missions {
  run: Run | null = null;
  bus: Bus | null = null;
  thief: Thief | null = null;
  beast: Beast | null = null;
  /** How much is left in the bag, from 0 to 1. */
  full = 1;
  /** Seconds since the start. Below 0 before it. */
  time = 0;
  points = 0;
  private next = 0;
  private counted = 0;
  private readonly was = { x: 0, y: 0, z: 0 };
  private moved = false;
  /** Seconds until something can spill again. */
  private calm = 0;
  private readonly records: Records;
  private readonly on: MissionsOn;

  constructor(records: Records, on: MissionsOn) {
    this.records = records;
    this.on = on;
  }

  /** Before the start everybody waits in the air. */
  get waits(): boolean {
    return this.run !== null && this.time < 0;
  }

  get left(): number {
    return this.run ? this.run.seconds - Math.max(0, this.time) : 0;
  }

  /** The medal that can still be had, and what it takes. */
  get within(): Medal | null {
    const { run } = this;
    if (!run) return null;
    return medalFor(run, run.kind === 'show' ? this.points : run.kind === 'spill' ? this.full : this.time);
  }

  /** What the arrow points to. */
  get target(): Goal | null {
    return this.thief?.goal ?? this.beast?.goal ?? this.run?.through[this.next] ?? null;
  }

  begin(run: Run): void {
    this.stop();
    this.run = run;
    this.time = -COUNT;
    this.counted = COUNT + 1;
    this.next = this.points = this.calm = 0;
    this.full = 1;
    this.moved = false;
    if (run.kind === 'bus') {
      this.bus = new Bus(buses[run.id as keyof typeof buses]);
      // Its head start: from the beginning it would be no match for anyone who flies.
      const whole = this.bus.time();
      const early = Math.max(0, whole - run.seconds);
      for (let t = 0; t < early; t += 0.1) this.bus.update(0.1);
    }
    if (run.kind === 'chase') this.thief = new Thief(roundOf(run.id));
    if (run.kind === 'lizard') this.beast = new Beast();
    this.on.send(this.target);
  }

  /** Given up on, as when someone goes somewhere else on the map. */
  stop(): void {
    if (!this.run) return;
    this.run = null;
    this.bus = this.thief = this.beast = null;
    this.on.send(null);
  }

  /** Where it goes has been reached. False if that has nothing to do with a mission. */
  got(goal: Goal): boolean {
    const { run } = this;
    if (!run || this.target !== goal) return false;
    this.next++;
    const { target } = this;
    if (target) {
      this.on.cheer();
      this.on.say(`${this.next} of ${run.through.length}. Next: ${target.name.replace(/^the /, '')}`);
      this.on.send(target);
      return true;
    }
    if (run.kind === 'spill') this.finish(this.full, this.full > 0.95 ? 'Not a drop spilled.' : 'Kopi delivered.');
    else if (run.kind === 'bus') {
      const metres = Math.round((this.bus!.length - this.bus!.s) / 10) * 10;
      this.finish(this.time, metres > 20 ? `The bus still had ${metres} m to go.` : 'By a whisker!');
    } else this.finish(this.time, this.within === 'gold' ? 'Still piping hot.' : this.within === 'silver' ? 'Still warm.' : 'Lukewarm, but there.');
    return true;
  }

  /** Only turning over spills anything. */
  trick(turned: boolean): void {
    if (this.run?.kind === 'spill' && turned) this.spill(SPILLS.trick);
  }

  /** The lizard has just been tickled, and has the cart no longer if that was the last time. */
  tickled(fromStreet = false): void {
    if (this.run?.kind !== 'lizard' || !this.beast) return;
    const left = TICKLES - this.beast.tickled;
    if (left <= 0) this.finish(this.time, 'Cart saved, and you have a very large friend.');
    else if (fromStreet) this.on.say(left > 1 ? 'That tickles! Catch it again. Its back is the best spot.' : 'It can’t stop laughing. Catch it once more!');
    else this.on.say(left > 1 ? 'It’s ticklish! Hold tight, and land on it again.' : 'It can’t stop laughing. Once more!');
  }

  /** Points of any kind. Only a show wants them. */
  scored(points: number): void {
    if (this.run && this.time >= 0) this.points += points;
  }

  happening(what: Happening, { impact }: Readonly<SwingPhysics>): void {
    if (this.run?.kind !== 'spill') return;
    if (what === 'land') this.spill(Math.max(0, impact - SPILLS.land) * SPILLS.landEach);
    if (what === 'splash') this.spill(SPILLS.splash);
  }

  /** `room` is how far the street is free ahead of the bus. */
  update(dt: number, { velocity: v, mode, position }: Readonly<SwingPhysics>, room = Infinity): void {
    const { run, was } = this;
    if (!run || dt <= 0) return;
    const before = this.time;
    this.time += dt;
    if (before < 0) {
      const left = Math.max(0, Math.ceil(-this.time));
      if (left < this.counted) this.on.count((this.counted = left));
      if (this.time < 0) return;
    }
    if (run.kind === 'spill') {
      this.calm -= dt;
      // The ground is counted by how hard one lands on it.
      const jerk = Math.hypot(v.x - was.x, v.y - was.y, v.z - was.z);
      const flies = mode !== 'ground' && mode !== 'swim';
      if (this.moved && flies && jerk > SPILLS.jerk) this.spill((jerk - SPILLS.jerk) * SPILLS.jerkEach);
      this.moved = flies;
      was.x = v.x;
      was.y = v.y;
      was.z = v.z;
      if (!this.run) return;
    }
    if (this.thief?.update(dt, position)) {
      const left = GRABS - this.thief.grabbed;
      this.on.grab(left);
      if (left <= 0) return this.finish(this.time, 'Kopi saved. Not a feather was hurt.');
      this.on.say(left > 1 ? 'Slippery bird! Get it again.' : 'So close! One more time.');
    }
    this.bus?.update(dt, room);
    if (this.bus?.done) return this.fail(`The bus got there first. You had ${this.metres(position)} to go.`);
    if (this.left > 0 || run.kind === 'bus') return;
    if (run.kind === 'show') this.finish(this.points, 'Time is up. What a show!');
    else if (this.beast) this.fail('It strolled home and drank the lot.');
    else if (this.thief) this.fail('It got away, and finished your kopi.');
    else this.fail(`Time is up. You had ${this.metres(position)} to go.`);
  }

  private metres(p: Readonly<Vector3>): string {
    const { target } = this;
    const metres = target ? Math.hypot(target.x - p.x, target.z - p.z) : 0;
    return metres < 1000 ? `${Math.max(10, Math.round(metres / 10) * 10)} m` : `${(metres / 1000).toFixed(1)} km`;
  }

  private finish(value: number, words: string): void {
    const run = this.run!;
    const medal = medalFor(run, value);
    const old = this.records[run.id];
    const best = medal !== null && (old === undefined || better(run, value, old));
    if (best) this.records[run.id] = value;
    this.end({ run, value, medal, best, first: old === undefined, words });
  }

  private fail(words: string): void {
    this.end({ run: this.run!, value: null, medal: null, best: false, first: false, words });
  }

  private end(result: Result): void {
    this.stop();
    this.on.over(result);
  }

  private spill(much: number): void {
    if (much <= 0 || this.calm > 0 || this.time < 0) return;
    this.calm = SPILLS.calm;
    this.full = Math.max(0, this.full - Math.min(SPILLS.most, much) * Math.min(1, SPILLS.way / this.run!.seconds));
    if (this.full <= 0) this.fail('Aiyo, all spilled!');
  }
}
