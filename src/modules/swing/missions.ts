import type { Vector3 } from 'three';
import type { Goal } from './goals.ts';
import type { Happening, SwingPhysics } from './physics.ts';

type Kind = 'spill' | 'race' | 'tricks';
interface Mission { kind: Kind; /** Metres to where it goes, about. */ far: number; much: number }

/** In this order, and then from the start again. The first is the one to learn on. */
const MISSIONS: readonly Mission[] = [
  { kind: 'spill', far: 350, much: 0 },
  { kind: 'tricks', far: 0, much: 3 },
  { kind: 'race', far: 450, much: 0 },
  { kind: 'spill', far: 700, much: 0 },
  { kind: 'tricks', far: 0, much: 5 },
  { kind: 'race', far: 700, much: 0 },
];
/** Bags of kopi to find between two missions. */
const BETWEEN = 1;
/** What spills it: a hard landing, a jerk, a dip in the river, a trick. Shares of the bag. */
const SPILLS = {
  /** From this impact on, in metres a second, and for each more. */
  land: 16, landEach: 0.012,
  /** From this many metres a second in one go, and for each more. */
  jerk: 11, jerkEach: 0.01,
  splash: 0.06, trick: 0.08,
  /** No bump costs more than this, and the bumps right after it, in seconds, are part of it. */
  most: 0.15, calm: 1,
};
/** Metres a second that somebody quick makes, and seconds to spare. */
const PACE = { speed: 15, spare: 8 };
/** Seconds for a streak of tricks. */
const SHOW = 75;

export interface MissionsOn {
  say: (text: string) => void;
  /** Has the arrow point there and nowhere else, or to any bag again. */
  send: (to: Goal | null) => void;
  give: (points: number) => void;
  cheer: () => void;
}

/** Small jobs in between: kopi to bring somewhere without spilling it, or before the ice melts, and tricks to show. */
export class Missions {
  /** How much is left in the bag, from 0 to 1. */
  full = 1;
  /** Seconds left. */
  left = 0;
  private now: Mission | null = null;
  private to: Goal | null = null;
  private next = 0;
  private found = 0;
  private from = 0;
  private readonly was = { x: 0, y: 0, z: 0 };
  private moved = false;
  /** Seconds until something can spill again. */
  private calm = 0;
  private readonly goals: readonly Goal[];
  private readonly on: MissionsOn;

  constructor(goals: readonly Goal[], on: MissionsOn) {
    this.goals = goals;
    this.on = on;
  }

  get kind(): Kind | null {
    return this.now?.kind ?? null;
  }

  /** A few letters for the sign: what is left, or how far one has got. */
  badge(streak: number): string {
    const { now } = this;
    if (!now) return '';
    if (now.kind === 'spill') return `${Math.ceil(this.full * 100)}%`;
    if (now.kind === 'race') return `${Math.ceil(this.left)} s`;
    return `${Math.min(streak, now.much)}/${now.much} · ${Math.ceil(this.left)} s`;
  }

  /** A bag of kopi has been picked up. True if this was where a mission ended. */
  got(goal: Goal, p: Readonly<Vector3>): boolean {
    if (this.to === goal) {
      this.arrive();
      return true;
    }
    this.found++;
    if (this.now || this.found <= (this.next === 0 ? 0 : BETWEEN)) return false;
    return this.start(p);
  }

  /** Given up on, as when someone goes somewhere else on the map. */
  stop(): void {
    if (this.now) this.finish();
  }

  /** Something new in a streak. Only turning over spills anything. */
  trick(streak: number, turned: boolean): void {
    const { now } = this;
    if (now?.kind === 'spill' && turned) this.spill(SPILLS.trick);
    if (now?.kind !== 'tricks' || streak < now.much) return;
    const points = now.much * 150;
    this.finish();
    this.win(`${now.much} in a row! Shiok! +${points}`, points);
  }

  happening(what: Happening, { impact }: Readonly<SwingPhysics>): void {
    if (this.now?.kind !== 'spill') return;
    if (what === 'land') this.spill(Math.max(0, impact - SPILLS.land) * SPILLS.landEach);
    if (what === 'splash') this.spill(SPILLS.splash);
  }

  update(dt: number, { velocity: v, mode }: Readonly<SwingPhysics>): void {
    const { now, was } = this;
    if (!now || dt <= 0) return;
    if (now.kind === 'spill') {
      this.calm -= dt;
      // The ground is counted by how hard one lands on it.
      const jerk = Math.hypot(v.x - was.x, v.y - was.y, v.z - was.z);
      if (this.moved && mode !== 'ground' && mode !== 'swim' && jerk > SPILLS.jerk) this.spill((jerk - SPILLS.jerk) * SPILLS.jerkEach);
      this.moved = mode !== 'ground' && mode !== 'swim';
      was.x = v.x;
      was.y = v.y;
      was.z = v.z;
      return;
    }
    this.left -= dt;
    if (this.left > 0) return;
    this.finish();
    this.on.say(now.kind === 'race' ? 'All the ice has melted. Never mind, there is more kopi.' : 'Time is up. Never mind, there is more kopi.');
  }

  private start(p: Readonly<Vector3>): boolean {
    const mission = MISSIONS[this.next % MISSIONS.length]!;
    this.found = 0;
    if (mission.kind === 'tricks') {
      this.left = SHOW;
      this.on.say(`Show off: ${mission.much} tricks in a row, without coming down.`);
    } else {
      const to = this.pick(p, mission.far);
      if (!to) return false;
      this.to = to;
      this.from = Math.hypot(to.x - p.x, to.z - p.z);
      this.full = 1;
      this.calm = 0;
      this.moved = false;
      this.left = this.from / PACE.speed + PACE.spare;
      this.on.send(to);
      this.on.say(mission.kind === 'spill' ? `One kopi c peng for ${to.name}. Don’t spill it!` : `Kopi c peng for ${to.name}, before the ice melts!`);
    }
    this.now = mission;
    this.next++;
    return true;
  }

  /** The place that is about as far away as it should be. */
  private pick(p: Readonly<Vector3>, far: number): Goal | null {
    let best: Goal | null = null;
    let least = Infinity;
    for (const goal of this.goals) {
      const away = Math.hypot(goal.x - p.x, goal.z - p.z);
      if (away < 180 || goal.y > 60 || Math.abs(away - far) >= least) continue;
      least = Math.abs(away - far);
      best = goal;
    }
    return least < 900 ? best : null;
  }

  private arrive(): void {
    const { now, full, left, from } = this;
    this.finish();
    if (now?.kind === 'race') {
      const points = 200 + Math.round(from / 2) + Math.round(left) * 10;
      return this.win(`Still ice cold! +${points}`, points);
    }
    const points = Math.round((from + 200) * full);
    if (full > 0.95) this.win(`Not a drop spilled. Shiok! +${points}`, points);
    else this.win(`${Math.ceil(full * 100)}% of it got there. +${points}`, points);
  }

  private win(text: string, points: number): void {
    this.on.give(points);
    this.on.cheer();
    this.on.say(text);
  }

  private finish(): void {
    this.now = null;
    this.to = null;
    this.on.send(null);
  }

  private spill(much: number): void {
    if (much <= 0 || this.calm > 0) return;
    this.calm = SPILLS.calm;
    this.full = Math.max(0, this.full - Math.min(SPILLS.most, much));
    if (this.full > 0) return;
    this.finish();
    this.on.say('Aiyo, all spilled! Never mind, there is more kopi.');
  }
}
