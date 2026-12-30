import { Vector3 } from 'three';
import type { BeastLook } from './beast.ts';
import type { SwingPhysics } from './physics.ts';
import type { Trick } from './score.ts';

type Mode = SwingPhysics['mode'];
interface Rope { anchor: Vector3; pivot: Vector3; length: number; age: number }
/** What there was to see of the otter at one moment, and of the mynah if there was one. */
export interface Take {
  t: number;
  position: Vector3;
  velocity: Vector3;
  wall: Vector3;
  heading: number;
  mode: Mode;
  gliding: boolean;
  rope: Rope | null;
  /** Begun just then. */
  trick: Trick | null;
  thief: { position: Vector3; velocity: Vector3; tired: boolean; grabbed: number } | null;
  beast: BeastLook | null;
}
export interface Cut {
  takes: readonly Take[];
  /** The best moment in it, on the same clock. */
  peak: number;
  value: number;
}

/** Seconds of a clip before its best moment and after it. */
export const CLIP = { before: 5.2, after: 2.4 };
/** Takes in a second. In between they are eased. */
const EACH = 1 / 30;
/** Seconds after which half of what was scored no longer counts for a moment. */
const COOLS = 3;
/** What a metre a second is worth, so that a round without a trick has a best moment too. */
const SPEED = 9;
/** Shorter than this it is no clip. */
const LEAST = 3;

/**
 * Remembers the last few seconds all the time, and keeps the best ones. No picture is taken meanwhile:
 * a phone has enough to do. The clip is swung again for the film (`film.ts`).
 */
export class Reel {
  best: Cut | null = null;
  private takes: Take[] = [];
  private clock = 0;
  private heat = 0;
  private trick: Trick | null = null;
  /** The best moment so far, until enough has come after it. */
  private hot: { at: number; value: number } | null = null;

  /** Something else begins. */
  clear(): void {
    this.takes = [];
    this.best = this.hot = null;
    this.heat = 0;
    this.trick = null;
  }

  /** Somewhere else on the map: no clip goes on across that. */
  jump(): void {
    this.finish();
    this.takes = [];
    this.heat = 0;
  }

  scored(points: number): void {
    this.heat += points;
  }

  did(trick: Trick): void {
    this.trick = trick;
  }

  update(dt: number, physics: Readonly<SwingPhysics>, thief: Take['thief'], beast: Readonly<BeastLook> | null = null): void {
    if (dt <= 0) return;
    this.clock += dt;
    this.heat *= 0.5 ** (dt / COOLS);
    const { clock, takes } = this;
    if (takes.length && !this.trick && clock - takes.at(-1)!.t < EACH) return;
    const { position, velocity, wall, heading, mode, gliding, rope } = physics;
    takes.push({
      t: clock, position: position.clone(), velocity: velocity.clone(), wall: wall.clone(), heading, mode, gliding,
      rope: rope && { anchor: rope.anchor.clone(), pivot: rope.pivot.clone(), length: rope.length, age: rope.age },
      trick: this.trick,
      thief: thief && { ...thief, position: thief.position.clone(), velocity: thief.velocity.clone() },
      beast: beast && { ...beast },
    });
    this.trick = null;
    while (takes[0]!.t < clock - CLIP.before - CLIP.after) takes.shift();
    const flies = mode !== 'ground' && mode !== 'swim';
    const value = this.heat + (flies ? velocity.length() * SPEED : 0);
    if (value > Math.max(this.best?.value ?? 0, this.hot?.value ?? 0)) this.hot = { at: clock, value };
    if (this.hot && clock - this.hot.at >= CLIP.after) this.finish();
  }

  /** Keeps what there is of the best moment, even if little has come after it. */
  finish(): void {
    const { hot, takes } = this;
    this.hot = null;
    if (!hot || takes.length < 2 || takes.at(-1)!.t - takes[0]!.t < LEAST) return;
    this.best = { takes: [...takes], peak: hot.at, value: hot.value };
  }
}

const turned = (a: number, b: number, share: number): number => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * share;

/** Plays a cut again, slower around its best moment. */
export class Playback {
  /** As the otter and its string want to see it. */
  readonly now: Take;
  readonly long: number;
  /** Seconds of the clip that have been played, on its own clock from 0. */
  time = 0;
  /** What is new since the last frame. */
  trick: Trick | null = null;
  tied = false;
  grabbed = false;
  private at = 0;
  private readonly cut: Cut;

  constructor(cut: Cut) {
    this.cut = cut;
    const [first] = cut.takes;
    this.long = cut.takes.at(-1)!.t - first!.t;
    this.now = { ...first!, position: first!.position.clone(), velocity: first!.velocity.clone(), rope: null, thief: first!.thief && { ...first!.thief, position: first!.thief.position.clone(), velocity: first!.thief.velocity.clone() }, beast: first!.beast && { ...first!.beast } };
  }

  get done(): boolean {
    return this.time >= this.long;
  }

  /** How fast it goes: slowly around the best moment. */
  get pace(): number {
    const off = Math.abs(this.time + this.cut.takes[0]!.t - this.cut.peak + 0.15);
    return 0.42 + 0.58 * Math.min(1, Math.max(0, (off - 0.35) / 0.4));
  }

  /** Where the otter is at some time of the clip. */
  spot(time: number, out: Vector3): Vector3 {
    const { takes } = this.cut;
    const i = Math.min(takes.length - 1, Math.max(0, takes.findIndex(({ t }) => t - takes[0]!.t >= time)));
    return out.copy(takes[i]!.position);
  }

  /** Gives the seconds of the clip that went by. */
  update(dt: number): number {
    const { cut: { takes }, now } = this;
    const by = Math.min(dt * this.pace, this.long - this.time);
    this.time += by;
    const t = takes[0]!.t + this.time;
    this.trick = null;
    this.tied = this.grabbed = false;
    while (this.at < takes.length - 2 && takes[this.at + 1]!.t <= t) {
      const [old, next] = [takes[this.at]!, takes[++this.at]!];
      this.trick = next.trick ?? this.trick;
      this.tied ||= next.rope !== null && (old.rope === null || next.rope.age < old.rope.age);
      this.grabbed ||= (next.thief?.grabbed ?? 0) > (old.thief?.grabbed ?? Infinity);
    }
    const [a, b] = [takes[this.at]!, takes[this.at + 1]!];
    const share = Math.min(1, Math.max(0, (t - a.t) / Math.max(1e-3, b.t - a.t)));
    now.t = t;
    now.position.lerpVectors(a.position, b.position, share);
    now.velocity.lerpVectors(a.velocity, b.velocity, share);
    now.wall.copy(a.wall);
    now.heading = turned(a.heading, b.heading, share);
    now.mode = a.mode;
    now.gliding = a.gliding;
    now.rope = a.rope && { ...a.rope, age: a.rope.age + (t - a.t) };
    if (now.beast && a.beast) {
      const to = b.beast ?? a.beast;
      for (const key of Object.keys(now.beast) as (keyof BeastLook)[]) now.beast[key] = a.beast[key] + (to[key] - a.beast[key]) * share;
    }
    if (now.thief && a.thief) {
      const to = b.thief ?? a.thief;
      now.thief.position.lerpVectors(a.thief.position, to.position, share);
      now.thief.velocity.lerpVectors(a.thief.velocity, to.velocity, share);
      now.thief.tired = a.thief.tired;
    }
    return by;
  }
}
