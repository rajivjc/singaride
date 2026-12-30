import { Vector3 } from 'three';
import chases from './chases.json' with { type: 'json' };
import type { Goal } from './goals.ts';
import { readTrail, type Trail } from './trail.ts';

/** How often it has to be grabbed. After each but the last it slips away. */
export const GRABS = 3;
/** Metres from the player's middle within which it is grabbed, sideways and in height. */
const REACH = { aside: 7, high: 8 };
/**
 * Metres a second. It waits for whoever is far behind, and mocks them. Since there is kopi along its way it flies
 * 15% faster than before: that makes up for the boosts, so the medals and what friends did before still count.
 */
const SPEEDS = { waits: 4, flies: 19.5, flees: 28.7, tired: 10, darts: 46 };
/** Metres to it from which on no kopi draws the otter aside. */
export const CLOSE_BY = 45;
/** Metres to the player: from the first on it waits, within the second it flees. */
const FAR = 110;
const NEAR = 32;
/** Metres above the player from which on it doesn't wait: nobody gets up to it there, over the roof of a tower. */
const PERCH = 50;
/** Seconds that it can flee, that it then needs to catch its breath, and that it darts away after a grab. */
const BREATH = 3.2;
const REST = 4;
const DART = 2.1;
/** The longer nobody has grabbed it, the slower it gets: what it loses each second, and what is left at least. */
const SLOWER = { each: 0.012, least: 0.5 };
/** Metres within which it comes to the height of the player, or nobody below or above could ever grab it. */
const LEVEL = { from: 14, to: 55 };
/** How far ahead of the start it waits, in points of its way. */
const AHEAD = 2;

/** A smooth way through four points, and how fast it goes there. */
const between = (a: number, b: number, c: number, d: number, t: number): number =>
  0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);

/** Its round through the city, which an otter has swung before it, so there is always room and something to hold on to. */
export const roundOf = (id: string): Trail => readTrail((chases as Record<string, string>)[id] ?? null) ?? [];

/** The mynah with the kopi. It flies its round for as long as it takes. */
export class Thief {
  /** What the arrow, the pin and the map point to. It moves. */
  readonly goal: Goal = { name: 'the mynah', x: 0, y: 0, z: 0, own: true };
  readonly position = new Vector3();
  readonly velocity = new Vector3();
  grabbed = 0;
  /** Metres to the player. */
  gap = Infinity;
  /** Metres that it is above the player. */
  private over = 0;
  private at = AHEAD;
  private breath = BREATH;
  private rests = 0;
  private darts = 0;
  /** Seconds since the last grab. */
  private since = 0;
  /** How far it has come to the player's height, from 0 to 1. */
  private level = 0;
  private readonly was = new Vector3();
  readonly round: Trail;

  constructor(round: Trail) {
    this.round = round;
    this.put(null);
  }

  get tired(): boolean {
    return this.rests > 0;
  }

  /** Metres a second, by how close the player is and whether it has any breath left. */
  private pace(dt: number): number {
    if ((this.darts -= dt) > 0) return SPEEDS.darts;
    const slower = Math.max(SLOWER.least, 1 - SLOWER.each * (this.since += dt));
    if ((this.rests -= dt) > 0) return SPEEDS.tired * slower;
    if (this.gap > FAR) return this.over > PERCH ? SPEEDS.flies : SPEEDS.waits;
    if (this.gap > NEAR) {
      this.breath = Math.min(BREATH, this.breath + dt * 0.4);
      return SPEEDS.flies * slower;
    }
    if ((this.breath -= dt) <= 0) {
      this.rests = REST;
      this.breath = BREATH;
    }
    return SPEEDS.flees * slower;
  }

  private put(player: Readonly<Vector3> | null): void {
    const { round, position: p, goal } = this;
    const n = round.length;
    const i = Math.floor(this.at);
    const t = this.at - i;
    const step = (k: number): Trail[number] => round[(((i + k) % n) + n) % n]!;
    const [a, b, c, d] = [step(-1), step(0), step(1), step(2)];
    p.set(between(a.x, b.x, c.x, d.x, t), between(a.y, b.y, c.y, d.y, t), between(a.z, b.z, c.z, d.z, t));
    if (player) p.y += (player.y - p.y) * this.level;
    goal.x = p.x;
    goal.y = p.y;
    goal.z = p.z;
  }

  /** True when it has just been grabbed. */
  update(dt: number, player: Readonly<Vector3>): boolean {
    if (dt <= 0) return false;
    const { position: p, was, round } = this;
    was.copy(p);
    let metres = this.pace(dt) * dt;
    // From point to point. They are as far apart as an otter gets in a second.
    for (let guard = 0; metres > 1e-6 && guard < 8; guard++) {
      const i = Math.floor(this.at) % round.length;
      const [b, c] = [round[i]!, round[(i + 1) % round.length]!];
      const long = Math.max(4, Math.hypot(c.x - b.x, c.y - b.y, c.z - b.z));
      const left = (1 - (this.at % 1)) * long;
      if (metres < left) {
        this.at += metres / long;
        break;
      }
      this.at = (i + 1) % round.length;
      metres -= left;
    }
    const wanted = this.darts > 0 ? 0 : Math.min(1, Math.max(0, (LEVEL.to - this.gap) / (LEVEL.to - LEVEL.from)));
    this.level += (wanted - this.level) * Math.min(1, dt * 2.5);
    this.put(player);
    this.velocity.subVectors(p, was).divideScalar(dt);
    const aside = Math.hypot(p.x - player.x, p.z - player.z);
    this.over = p.y - player.y;
    this.gap = Math.hypot(aside, this.over);
    if (this.darts > 0 || aside > REACH.aside || Math.abs(p.y - player.y) > REACH.high) return false;
    this.grabbed++;
    this.darts = DART;
    this.breath = BREATH;
    this.rests = this.since = 0;
    return true;
  }
}
