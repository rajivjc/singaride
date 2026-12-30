import type { Vector3 } from 'three';
import { PLACES, type Place } from '../screens/places.ts';
import type { Goal } from './goals.ts';
import { kept } from './records.ts';

export interface Pup {
  /** As it is kept in the browser, so it never changes. */
  id: string;
  name: string;
  /** Where to look, without giving it away. Two lines on a phone. */
  hint: string;
  /** What it has to say once it is found. */
  says: string;
  /** Of its scarf. */
  colour: string;
  goal: Goal;
}

const pup = (id: string, name: string, x: number, y: number, z: number, colour: string, hint: string, says: string): Pup =>
  ({ id, name, hint, says, colour, goal: { name, x, y, z, own: true } });

/** Ten that ran off in all directions, each named after something good to eat. Heights come from tools/swing/pups.ts. */
export const PUPS: readonly Pup[] = [
  pup('kaya', 'Kaya', -41, 27.8, 722, '#f2a93b', 'Followed the smell of satay up a clock tower', 'I could see all the stalls from here!'),
  pup('laksa', 'Laksa', 405, 3.1, 39, '#f0562f', 'Wants a shower from a lion with a fish’s tail', 'It never stops spitting!'),
  pup('chendol', 'Chendol', 521, 38.5, -338.5, '#3fae5a', 'Sits on a durian by the bay. Ouch', 'Spiky. Would not sit here again.'),
  pup('ondeh', 'Ondeh', 1118, 203, 285, '#2fa38f', 'Looking for the highest swimming pool in town', 'They said no otters in the pool.'),
  pup('kuih', 'Kuih', 952, 63, 60.5, '#ec6fa0', 'Climbed a giant white flower beside the bay', 'It looks like a hand. I am on a finger!'),
  pup('satay', 'Satay', 1451, 3, 580, '#c9722b', 'Playing hide and seek between trees of steel', 'These trees have no fish at all.'),
  pup('pandan', 'Pandan', -240.4, 30, -1058, '#7fc241', 'On an old white dome at the foot of a hill', 'I am part of history now.'),
  pup('vadai', 'Vadai', 31, 13, -2194, '#8f5bd6', 'Up on the roof by the most colourful house in town', 'I tried to count the colours. I ran out of paws.'),
  pup('biskut', 'Biskut', -1851, 97.2, -1725, '#d43d4f', 'Went window shopping up a tower of red stone', 'Everything is so expensive up here.'),
  pup('tutu', 'Tutu', 373, 3, -4945, '#2f8fe0', 'Riding a dragon somewhere among the flats', 'It doesn’t even breathe fire!'),
];

/** Metres from the player's middle within which it is found, sideways and in height. */
const REACH = { aside: 11, high: 15 };
/** Metres from where on the arrow is gone and one has to look and listen. */
export const WARM = 75;
const HOT = 32;
/** Metres of height that make a difference. */
const STEEP = 12;
/** Seconds of looking after which the arrow comes back. Nobody should give up. */
const PATIENCE = 15;
/** Seconds between two squeaks, far away and right beside it. */
const SQUEAKS = { far: 2.4, near: 0.7 };
/** Metres to a pup within which it is looked for from right here. */
const HERE = 1200;
/** Metres from a pup to where one is set down for it. */
const SET_DOWN = 380;

const KEY = 'swing-pups';

/** Who has been found, who is looked for, and whether one is getting warmer. */
export class Pups {
  readonly found = new Set<string>();
  /** The one that is looked for. */
  seek: Pup | null = null;
  /** Metres to it, sideways and upwards. */
  away = Infinity;
  up = 0;
  private looked = 0;
  private quiet = 0;

  constructor() {
    const saved = (kept.get(KEY) ?? '').split(' ');
    for (const { id } of PUPS) if (saved.includes(id)) this.found.add(id);
  }

  get all(): boolean {
    return this.found.size === PUPS.length;
  }

  /** Close enough to look for it without the arrow. */
  get hunting(): boolean {
    return this.seek !== null && this.away < WARM && this.looked < PATIENCE;
  }

  /** The closest one that is still out there. */
  next({ x, z }: { x: number; z: number }): Pup | null {
    let best: Pup | null = null;
    let least = Infinity;
    for (const pup of PUPS) {
      const far = Math.hypot(pup.goal.x - x, pup.goal.z - z);
      if (this.found.has(pup.id) || far >= least) continue;
      [best, least] = [pup, far];
    }
    return best;
  }

  look(pup: Pup | null): void {
    this.seek = pup;
    this.looked = this.quiet = 0;
    this.away = Infinity;
  }

  /** From cold to hot, in a word or two. */
  get warmth(): string {
    if (this.away > WARM) return '';
    if (this.away < HOT && Math.abs(this.up) > STEEP) return this.up > 0 ? 'Hot! Look up' : 'Hot! Further down';
    return this.away < HOT ? 'Hot! Very close' : 'Warm. Look for the glow!';
  }

  /** `squeak` is called for each one that can be heard, with how near it is from 0 to 1. Gives whom one has just found, looked for or not. */
  update(dt: number, p: Readonly<Vector3>, squeak: (near: number, pup: Pup) => void): Pup | null {
    const { seek } = this;
    if (seek) {
      this.away = Math.hypot(seek.goal.x - p.x, seek.goal.z - p.z);
      this.up = seek.goal.y - p.y;
      if (this.away < WARM) {
        this.looked += dt;
        const near = 1 - this.away / WARM;
        if ((this.quiet -= dt) <= 0) {
          this.quiet = SQUEAKS.far + (SQUEAKS.near - SQUEAKS.far) * near;
          squeak(near, seek);
        }
      }
    }
    for (const pup of PUPS) {
      const { x, y, z } = pup.goal;
      if (this.found.has(pup.id) || Math.abs(y - p.y) > REACH.high || Math.hypot(x - p.x, z - p.z) > REACH.aside) continue;
      this.found.add(pup.id);
      kept.set(KEY, [...this.found].join(' '));
      if (pup === seek) this.look(null);
      return pup;
    }
    return null;
  }
}

/** Where to be set down to look for one, or null if that can start right here. */
export function wayTo({ goal }: Pup, p: { x: number; z: number }): Place | null {
  const far = (a: { x: number; z: number }): number => Math.hypot(a.x - goal.x, a.z - goal.z);
  if (far(p) < HERE) return null;
  const from = [...PLACES].sort((a, b) => Math.abs(far(a) - SET_DOWN) - Math.abs(far(b) - SET_DOWN))[0]!;
  return { ...from, name: `Looking for ${goal.name}`, about: '', heading: Math.atan2(goal.x - from.x, from.z - goal.z) };
}
