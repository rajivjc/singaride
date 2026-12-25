import type { Ground } from './spots.ts';

export const SOUNDS = [
  'myna-call', 'myna-chirp', 'wings-small', 'wings-flock', 'otter-squeak', 'splash', 'cat-meow', 'cat-purr', 'egret-croak',
] as const;
export type SoundKind = (typeof SOUNDS)[number];

/** The rider, as an animal sees them. */
export interface Visitor {
  x: number;
  y: number;
  z: number;
  /** Metres per second, never negative, and the way they face. */
  speed: number;
  fx: number;
  fz: number;
  /** Seconds since they last moved. */
  still: number;
  /** The bell rang in this frame. */
  rang: boolean;
}

export interface Scene {
  world: Ground;
  rider: Visitor;
  /** Seconds. */
  now: number;
  say(kind: SoundKind, x: number, y: number, z: number): void;
  /** Something hit the water. `size` is about 1 for an otter. */
  splash(x: number, z: number, size: number): void;
}

/** A dice of its own for each home, so that a test can play the same day twice. */
export class Dice {
  private state: number;
  constructor(seed: number) {
    this.state = Math.floor(seed * 4294967296) >>> 0;
  }
  /** 0 to 1. */
  roll(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  between(low: number, high: number): number {
    return low + (high - low) * this.roll();
  }
  chance(p: number): boolean {
    return this.roll() < p;
  }
  pick<T>(list: readonly T[]): T {
    return list[Math.floor(this.roll() * list.length)]!;
  }
}

/** How near a bike may come before an animal gives way: further for a fast one. */
export const tooClose = (r: Visitor, calm: number, perSpeed: number): number => (r.speed < 0.4 ? calm * 0.45 : calm + r.speed * perSpeed);

/** Share of the way to go this frame, for something that settles at `rate` a second. */
export const share = (dt: number, rate: number): number => 1 - Math.exp(-dt * rate);
