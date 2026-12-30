import type { Vector3 } from 'three';
import { Bus, spot } from './bus.ts';
import type { Goal } from './goals.ts';
import type { Deck } from './physics.ts';
import stroll from './stroll.json' with { type: 'json' };

/** How often it has to be tickled before it gives the cart back. */
export const TICKLES = 3;
/** Metres from its snout to the tip of its tail, and to the place on its back where one stands. */
export const LONG = 32;
export const SADDLE = 11;
/** The flat part of its back, and how much of the road it needs. */
const BACK = { length: 5.6, width: 2.9 };
const TAKES = { length: 30, width: 8.4 };
/** Metres a second: as it strolls, waits for whoever is far behind, laughs, and right after each tickle. */
const SPEEDS = { strolls: 3.2, waits: 1.4, laughs: 0.7, trots: [0, 11, 13] };
/** Metres to the player from which on it waits, and seconds that it trots. */
const FAR = 95;
const TROT = 6;
/** Seconds that it laughs, and after which whoever sits up there is shaken off. */
const LAUGH = 1.7;
const SHAKE = 0.95;
/** Seconds that one has to be on its back for it to feel anything. */
const FEELS = 0.12;
/** Whoever walks below this, in metres over the street, can touch it from there: so far from its middle where its legs are, and so far from its skin elsewhere. So much further is away from it. */
const TOUCH = { below: 3, legs: 4.6, from: 4.5, to: 16, skin: 1.7, leaves: 2.5 };
/** Metres kept between its skin and whoever stands beside it while it lies there, and how quickly, in metres a second. */
const ROOM = { skin: 0.8, quick: 8 };
/** Seconds that it lies there after the last one. */
const RESTS = 7;
/** Metres in one stride of a leg. */
export const STRIDE = 5.2;
/** Metres along the way at which it sets off, and what stays free at the end, where there is a footbridge. */
const START = 150;
const END = 22;

/** All there is to know to draw it. Only numbers, so that a film can ease from one to the next. */
export interface BeastLook {
  /** Metres along its way of the place on its back. */
  s: number;
  /** Strides so far. */
  stride: number;
  time: number;
  /** From 0 to 1: laughing, lying down, and the cart on its way from the back to the street. */
  laugh: number;
  lie: number;
  cart: number;
  /** Metres along at which the cart is put down. */
  down: number;
}
export const lookAtStart = (): BeastLook => ({ s: START, stride: 0, time: 0, laugh: 0, lie: 0, cart: 0, down: START });

/**
 * Its shape, from the snout to the tip of the tail: metres along, the height of its middle over the street as
 * it walks and as it lies, then from there to the side, to the top and to the bottom.
 */
const SHAPE: readonly (readonly [d: number, walks: number, lies: number, side: number, up: number, down: number])[] = [
  [0, 5.12, 1.85, 0.2, 0.14, 0.1], [0.3, 5.16, 1.88, 0.42, 0.3, 0.13], [1.1, 5.2, 1.9, 0.68, 0.47, 0.16], [2, 5.2, 1.9, 0.98, 0.74, 0.2],
  [2.7, 5.16, 1.86, 1.06, 0.76, 0.34], [3.5, 5, 1.75, 0.88, 0.72, 0.62], [4.6, 4.55, 1.55, 0.84, 0.75, 0.74], [5.8, 3.98, 1.4, 1.02, 0.88, 0.88],
  [7.2, 3.6, 1.35, 1.42, 1.06, 1.1], [9.2, 3.5, 1.38, 1.72, 1.16, 1.3], [11, 3.5, 1.38, 1.8, 1.2, 1.32], [13, 3.42, 1.22, 1.52, 1.12, 1.1],
  [14.2, 3.2, 1.08, 1.2, 1.02, 0.95], [15.5, 2.78, 0.95, 0.9, 0.96, 0.82], [18, 1.86, 0.78, 0.64, 0.86, 0.68], [21.5, 0.92, 0.58, 0.46, 0.68, 0.5],
  [25.5, 0.46, 0.4, 0.3, 0.48, 0.32], [29, 0.24, 0.24, 0.16, 0.26, 0.16], [32, 0.1, 0.1, 0.03, 0.05, 0.04],
];
const cubic = (a: number, b: number, c: number, d: number, t: number): number => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
/** One column of the shape, on a smooth curve. */
function shape(d: number, column: 1 | 2 | 3 | 4 | 5): number {
  let i = 0;
  while (i < SHAPE.length - 2 && SHAPE[i + 1]![0] < d) i++;
  const at = (k: number): number => SHAPE[Math.min(SHAPE.length - 1, Math.max(0, k))]![column];
  const [from, to] = [SHAPE[i]![0], SHAPE[i + 1]![0]];
  return cubic(at(i - 1), at(i), at(i + 1), at(i + 2), Math.min(1, Math.max(0, (d - from) / (to - from))));
}
export const girth = (d: number): { side: number; up: number; down: number } => ({ side: shape(d, 3), up: shape(d, 4), down: shape(d, 5) });

/** The middle of Orchard Road, from tools/swing/stroll.ts. */
const way = new Bus(stroll);
const at = spot();

/** A point on the street: so far along its way, and to the right. */
export function street(s: number, aside: number, out: { x: number; y: number; z: number }): number {
  way.place(s, at);
  out.x = at.x + Math.cos(at.heading) * aside;
  out.y = at.y;
  out.z = at.z + Math.sin(at.heading) * aside;
  return at.heading;
}

/** The middle of its body, `d` metres behind the tip of its snout. It winds as it walks, most of all its tail. */
export function spine(look: Readonly<BeastLook>, d: number, out: { x: number; y: number; z: number }): void {
  const { s, stride, time, laugh, lie } = look;
  const tail = Math.max(0, d - 13) / 19;
  const wide = 0.14 + 1.75 * tail ** 1.25;
  // The head hardly moves aside, as it wants to see where it goes.
  const winds = wide * Math.min(1, 0.25 + d / 8) * Math.sin(2 * Math.PI * (stride - d / 15));
  const sways = 0.9 * tail * Math.sin(time * 1.1 - d / 5) + laugh * 0.1 * Math.sin(time * 25 + d * 0.8);
  const heading = street(s + SADDLE - d, winds + sways, out);
  const trunk = Math.max(0, 1 - Math.abs(d - 9) / 8);
  const head = Math.max(0, Math.min(1, (6.5 - d) / 4));
  const walks = shape(d, 1) + trunk * 0.07 * Math.sin(4 * Math.PI * stride) + head * (0.12 * Math.sin(2 * Math.PI * stride + 1) + laugh * (0.95 + 0.16 * Math.sin(time * 19)));
  const lies = shape(d, 2) + trunk * 0.05 * Math.sin(time * 1.7) + head * laugh * (0.5 + 0.12 * Math.sin(time * 19));
  out.y += walks + (lies - walks) * lie + laugh * trunk * 0.13 * Math.abs(Math.sin(time * 14));
  // Its head leans a little to the side that it listens to.
  out.x += Math.cos(heading) * head * 0.12 * Math.sin(time * 0.6);
  out.z += Math.sin(heading) * head * 0.12 * Math.sin(time * 0.6);
}

const p = { x: 0, y: 0, z: 0 };
const ease = (now: number, to: number, rate: number, dt: number): number => now + (to - now) * (1 - Math.exp(-rate * dt));

export type Felt = 'tickled' | 'shakes' | 'won';

/** A giant monitor lizard that strolls down Orchard Road with a kopi cart on its back. It means no harm, and it is ticklish. Knows nothing about drawing. */
export class Beast {
  readonly look = lookAtStart();
  readonly goal: Goal = { name: 'the giant lizard', x: 0, y: 0, z: 0, own: true };
  readonly deck: Deck = { of: this, ride: 'animal', x: 0, z: 0, top: 0, heading: 0, speed: 0, string: true, easy: true, ...BACK };
  /** What drivers keep clear of. */
  readonly body = bodyOf(this.look);
  tickled = 0;
  speed = 0;
  /** Metres to the player. */
  gap = Infinity;
  private laughs = Infinity;
  private trots = 0;
  private felt = 0;
  /** Whether it was last tickled from the street, and not from its back. */
  fromStreet = false;
  /** Whoever touched it from the street has to come back for the next time: it isn't enough to stay beside it. */
  private touched = false;
  /** Seconds that it still rests, once the cart was given back. */
  private rests = 0;

  constructor() {
    this.put();
  }

  get laughing(): boolean {
    return this.laughs < LAUGH;
  }

  /** The cart is back where it belongs. */
  get won(): boolean {
    return this.tickled >= TICKLES;
  }

  /** `riding` is whether somebody stands on its back, and `walking` whether they are on the ground. Says what has just happened. */
  update(dt: number, player: Readonly<Vector3>, riding: boolean, walking = false): Felt | null {
    if (dt <= 0) return null;
    const { look } = this;
    let felt: Felt | null = null;
    const beside = walking && !riding && this.touches(player);
    if (this.touched && !(walking && this.touches(player, TOUCH.leaves))) this.touched = false;
    this.felt = riding || (beside && !this.touched) ? this.felt + dt : 0;
    const before = this.laughs;
    this.laughs += dt;
    if (!this.won && !this.laughing && this.felt > FEELS) {
      this.tickled++;
      this.fromStreet = beside;
      this.touched = beside;
      this.laughs = 0;
      if (this.won) {
        this.rests = RESTS;
        look.down = look.s;
        felt = 'won';
      } else felt = 'tickled';
    } else if (!this.won && before < SHAKE && this.laughs >= SHAKE) {
      this.trots = TROT;
      if (riding) felt = 'shakes';
    }
    this.trots -= dt;
    this.rests -= dt;
    this.gap = Math.hypot(this.deck.x - player.x, this.deck.top - player.y, this.deck.z - player.z);
    const left = way.length - END - look.s;
    const wanted = this.rests > 0 || left < 1 ? 0
      : this.laughing ? SPEEDS.laughs
      : this.trots > 0 && !this.won ? SPEEDS.trots[this.tickled]!
      : !this.won && this.gap > FAR ? SPEEDS.waits : SPEEDS.strolls;
    this.speed = ease(this.speed, Math.min(wanted, left * 0.4), wanted > this.speed ? 1.6 : 2.6, dt);
    look.s += this.speed * dt;
    look.stride += (this.speed * dt) / STRIDE;
    look.time += dt;
    look.laugh = ease(look.laugh, this.laughing ? 1 : 0, 9, dt);
    look.lie = ease(look.lie, this.rests <= 0 && left >= 1 ? 0 : 1, 2.4, dt);
    if (this.won) look.cart = Math.min(1, look.cart + dt / 1.3);
    this.put();
    return felt;
  }

  /** Whether somebody on the street is right beside it or underneath it. */
  private touches({ x, y, z }: Readonly<Vector3>, more = 0): boolean {
    if (this.gap > LONG) return false;
    for (let d = 0; d <= LONG - 4; d++) {
      street(this.look.s + SADDLE - d, 0, p);
      if (y - p.y > TOUCH.below) continue;
      spine(this.look, d, p);
      if (Math.hypot(p.x - x, p.z - z) < (d >= TOUCH.from && d <= TOUCH.to ? TOUCH.legs : shape(d, 3) + TOUCH.skin) + more) return true;
    }
    return false;
  }

  /** As it lies down, whoever is underneath is pushed gently out to the side. */
  makeRoom(dt: number, player: Vector3): void {
    if (this.look.lie < 0.05 || this.gap > LONG) return;
    let [least, dx, dz] = [0, 0, 0];
    for (let d = 0; d <= LONG - 4; d += 0.5) {
      spine(this.look, d, p);
      const [x, z] = [player.x - p.x, player.z - p.z];
      const away = Math.hypot(x, z);
      const missing = shape(d, 3) + ROOM.skin - away;
      if (missing <= least) continue;
      least = missing;
      // Right below its middle there is no side, so it is its right one.
      if (away > 0.05) [dx, dz] = [x / away, z / away];
      else [dx, dz] = [Math.cos(this.deck.heading), Math.sin(this.deck.heading)];
    }
    const step = Math.min(least, ROOM.quick * dt);
    player.x += dx * step;
    player.z += dz * step;
  }

  private put(): void {
    const { look, deck, goal, body } = this;
    spine(look, SADDLE, p);
    way.place(look.s, at);
    // Its skin gives a little.
    Object.assign(deck, { x: p.x, z: p.z, top: p.y + shape(SADDLE, 4) - 0.04, heading: at.heading, speed: this.speed });
    Object.assign(goal, { x: p.x, y: deck.top, z: p.z });
    keepBody(body, look);
  }
}

/** The room it needs on the road. */
export interface Body { x: number; z: number; heading: number; length: number; width: number; shut: (x: number, z: number) => boolean }
export function keepBody(body: Body, look: Readonly<BeastLook>): void {
  way.place(look.s - 4, at);
  Object.assign(body, { x: at.x, z: at.z, heading: at.heading });
}
export function bodyOf(look: Readonly<BeastLook>): Body {
  const body = { x: 0, z: 0, heading: 0, ...TAKES, shut: (x: number, z: number): boolean => onItsWay(x, z, look.s) };
  keepBody(body, look);
  return body;
}

/** Whether a place is on its way, or close enough for a car there to get under its feet. */
function onItsWay(x: number, z: number, from: number): boolean {
  let least = Infinity;
  for (let s = Math.max(0, from - 30); s < way.length; s += 8) {
    way.place(s, at);
    least = Math.min(least, Math.hypot(at.x - x, at.z - z));
  }
  return least < 11;
}

/** Where it stands when it sets off. */
export function lizardStarts(): { x: number; z: number } {
  street(START, 0, p);
  return { x: p.x, z: p.z };
}
