import { Vector3 } from 'three';
import type { World } from '../../core/module.ts';
import type { Perches } from './perches.ts';
import type { Hit, Solid } from './solid.ts';
import type { Uplift } from './uplift.ts';

/** What the player wants, already turned to where the camera looks. */
export interface SwingInput {
  /** Direction on the map, up to length 1. */
  x: number;
  z: number;
  /** Jumps, swings from string to string, climbs and leaps out of the water, for as long as it is held. */
  hold: boolean;
  /** Where the camera looks, in radians clockwise from north. From a stand it goes that way. */
  look?: number;
}

export interface Rope {
  /** Where it is tied, on a real wall or tree. */
  readonly anchor: Vector3;
  /**
   * What the swing turns about: closer to the street's middle than the wall is, or every swing would end in it.
   * With `up` it is where the string pulls to.
   */
  readonly pivot: Vector3;
  length: number;
  /** Tied to something low, such as a tree or a shophouse: it pulls the otter up and over. */
  readonly up: boolean;
  /** Metres kept between the lowest point of the swing and the street. */
  readonly clear: number;
  /** -1 on the left, 1 on the right. */
  side: number;
  age: number;
  /** Tied to something that moves: it pulls the otter on to its roof. */
  deck?: Deck;
}

/** Share of the way back onto a deck in each frame. */
const DRAWN_IN = 0.15;

/** Something flat that moves, such as the roof of a bus. */
export interface Deck {
  /** The same one is recognised by this. */
  of: unknown;
  ride?: 'bus' | 'boat' | 'cabin' | 'animal';
  x: number;
  z: number;
  /** Its height above the sea. */
  top: number;
  heading: number;
  length: number;
  width: number;
  speed: number;
  /** So small that there is only one place to stand: metres ahead of its middle. */
  seat?: number;
  /** The string can be tied to it. */
  string?: true;
  /** So large that whoever aims at it gets there: from above as well, and while the button is held. */
  easy?: true;
}

/** Whoever comes down close to a ride is helped on to it: metres above it at most, and metres a second that the flight is changed by. Much more for those who let go of the button, as they want to come down. */
const GUIDE = { above: 16, held: 6, free: 17, quick: 7 };
/** Seconds until the same ride can be caught again, once one has left it. */
const LEFT = 5;
/** The string reaches this far to a ride, in metres, and holds this long at most, in seconds. */
const HAUL = { reach: 75, longest: 5, below: 2, aside: 2.4 };
/** The same for something large: how far away and how far below it may be, from how high one is helped on to it, how far to the side of where one steers it may be, in radians, and seconds after which a swing is left for it. */
const EASY = { reach: 58, below: 48, above: 24, aside: 0.45, swings: 0.5 };
/** Off a ride: forwards on top of its own speed, and up. */
const OFF_RIDE = { push: 14, up: 21, left: 0.3 };
/** Shaken off by an animal that laughs: forwards, up, and seconds until it can be caught again. */
const SHAKEN = { push: 3, up: 30, left: 0.36, wait: 5 };
/** Seconds ahead in which there has to be room above a ride, and in which nobody gets on any more. */
const CLEARANCE = { leap: 0.55, board: 6 };
/** Metres that the otter is tall. */
const TALL = 1.9;
/** Further than this in one frame, in metres, it is somewhere else altogether. */
const ELSEWHERE = 6;

export interface Aim { /** A ride that it would be tied to. */ deck?: Deck;  anchor: Vector3; side: number; /** Too low to swing from, only to be pulled up by. Then `anchor` is its top. */ low: boolean; /** The way along the street. */ fx: number; fz: number }

export type Mode = 'ground' | 'air' | 'rope' | 'wall' | 'swim';
export type Happening = 'jump' | 'tie' | 'catch' | 'let-go' | 'land' | 'splash' | 'leap' | 'off-ride';

const GRAVITY = 24;
/** Weight at the top of a flight, where one hangs for a moment, and on the way down. */
const FLOAT = { below: 5, share: 0.72, falling: 1.12 };
const STEP = 1 / 120;
/** From the middle of the body. */
const RADIUS = 0.55;
export const GIRTH = RADIUS;
export const FEET = 0.95;
const RUN = 8.5;
const JUMP = 16;
/** Nobody is dragged faster than this, in metres a second. */
const TOP_SPEED = 38;
/** What kopi adds to all of these at its strongest, in metres a second, and how quickly it comes, in metres a second each second. */
const BOOST = { run: 6.5, swim: 6, top: 11, pump: 9, glide: 11, push: 14, until: 40 };
/**
 * Kopi close ahead draws the otter a little, so that nearly there is there: from how many metres, how far to the side
 * of the way ahead, in radians, how quickly it turns, in radians a second, and how much it lifts or lowers it,
 * in metres a second each second. Whoever steers elsewhere goes there.
 */
const DRAWS = { reach: 60, aside: 0.7, turn: 1.1, lift: 14, against: 0.35 };
/** Metres in one step at most. Well under the radius of the body, so that no wall is ever passed. */
const STRIDE = 0.35;
/** Metres kept between the lowest point of a swing and the street: a share of how high one is, between a least and a most. */
const CLEAR = { share: 0.42, least: 6, most: 30 };
/** Seconds from the throw until the string is tied and holds. */
export const THROW = 0.2;
/** The string gives a little, so that weight comes on to it softly: stiffness and damping, for each metre and each metre a second. */
const STRETCH = { stiff: 46, damp: 9 };
/** What the legs add on the way down, and until how fast. */
const PUMP = { down: 11, up: 2, until: 31 };
/** Letting go adds a kick, most of it where the way up is this steep, in radians, and none that far from it. */
const KICK = { least: 0.03, most: 0.16, steep: 0.72, wide: 0.42 };
/** Close to the street the kick goes up, in metres a second, and less of it up to so many metres. */
const LIFT = { most: 11, until: 60 };
/** Metres that the middle of a swing stays ahead while the string is loose. */
const AHEAD = 14;
/** Seconds. Whoever holds on for less only tapped. */
const TAP = 0.4;
/** Upwards over trees and low houses, in metres a second. Less of it far above the street, or it would end above the clouds. */
const FLING = { low: 26, high: 8, from: 45, to: 110 };
/** The towel is a wing for as long as one holds on: how fast it sinks and how fast it goes, in metres a second. */
const GLIDE = { sink: 4.2, speed: 22 };
/** Seconds of gliding before the next string. */
const VIEW = 0.9;
/** A string that pulls up: how fast, and to how far above what it is tied to. */
const PULL = { speed: 27, above: 6.5, longest: 1.5 };
/** Least height above the hand of something low. */
const LOW = 1.5;
/** Metres of rope at most, unless the wall is further away than that. */
const LONGEST = 50;
const REACH = 95;
const RISE = 11;
/** How much of the way to the wall counts for the swing. */
const ASIDE = 0.1;
/** Trees within so many metres will do where no wall is near. */
const TREES = 52;
/** Radians a second with the stick all the way to one side. */
const TURN_AIR = 1.7;
const TURN_ROPE = 1.5;
/** The same with the stick pulled back: right round, in little more than a second. */
const TURN_BACK = 2.7;
/** Seconds for which a tap counts that came too early, while the last movement was still going on. */
const PATIENT = 0.45;
/** A string that has the otter hanging still or dragging over a roof for so many seconds is let go. */
const SLACK = 0.3;
/** Up a wall, in metres a second. */
const CLIMB = 16;
/** Seconds after a tap in which a wall is still climbed. */
const CLINGS = 0.8;
/** Away from a wall and up, in metres a second. */
const OFF_WALL = 11;
const SWIM = 11;
/** Along the water while leaping, and on the way up. */
const LEAP = 25;
const LEAP_UP = 16;
const LEAP_OFF = 20;
/** On a slope the feet are this far above it, in metres, when the hips touch it. Whoever is helped to land stands then. */
const SLOPE = 0.7;
/** Metres from the water up to the middle of a body that lies in it. */
const AFLOAT = 0.02;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));
const hit: Hit = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, distance: 0 };

/** Someone on a rope: running, jumping, swinging, running up walls and landing on roofs. */
export class SwingPhysics {
  /** The middle of the body. */
  readonly position = new Vector3();
  readonly velocity = new Vector3();
  mode: Mode = 'air';
  rope: Rope | null = null;
  /** Radians clockwise from north. */
  heading = 0;
  /** Which way the wall faces, in 'wall'. */
  readonly wall = new Vector3();
  /** How hard the last landing was, in metres a second. */
  impact = 0;
  onHappening: (what: Happening) => void = () => {};
  /** Roofs of buses near by, as they are now. */
  private decks: readonly Deck[] = [];
  /** The one that the otter stands on. */
  carrier: Deck | null = null;

  /**
   * Whether things can be ridden: then one stays on until the button is pressed again, is helped on to
   * them, and leaps off with a flourish. Not during missions, where everybody has the same chances.
   */
  rides = false;
  /** Seconds on this ride. */
  ridden = 0;
  /** The one that was left last, and seconds until it can be caught again. */
  private last = { of: null as unknown, wait: 0 };

  private readonly safe = new Vector3();
  /** The steering, without the jerks of keys and thumbs. */
  private readonly wish = { x: 0, z: 0 };
  private lastSide = -1;
  private held = false;
  /** Pressed, and nothing has come of it yet. */
  private eager = false;
  /** Seconds since it was pressed. */
  private pressed = 1;
  /** The towel stays spread by itself until the first press, after a jump to another place. */
  private carried = false;
  private slack = 0;
  /** Which way a turn all the way round goes. */
  private round = 1;
  private wait = 0;
  /** Seconds in this mode. */
  private since = 0;
  private rising = false;
  /** How well the last string was let go of, from 0 to 1. Only counts for those who chose the moment. */
  timing = 0;
  /** What is left of the push out of a swing: the speed to reach, and seconds. */
  private fling = { speed: 0, left: 0 };
  /** What is left of a trick, in seconds. */
  whirling = 0;
  /** From 0 to 1: a burst of speed. */
  boost = 0;
  /** Help with the way up to a marked roof and on to it, where there is any. */
  uplift: Uplift | null = null;
  private helped = false;
  /** The next kopi, wherever it hangs. */
  lure: Readonly<{ x: number; y: number; z: number }> | null = null;
  /** Whether nothing is in between, and seconds since it was looked at. */
  private sees = false;
  private sinceSeen = 1;
  /** Seconds since it last touched a wall, a roof or the ground. */
  untouched = 0;
  /** Seconds of gliding so far. */
  private glided = 0;
  /** On a roof, a deck or something else above the street. */
  private roof = false;
  private urge = 0;
  private wanted = 0;
  private sinceFelt = 1;
  /** Seconds in which the edge of a quay is climbed. */
  private quay = 0;
  /** The height of the top of a ledge that is being climbed over. */
  private vault: number | null = null;
  /** Seconds in the air without falling, so it must be hanging in a gap between beams. */
  private hung = 0;
  /** Metres down to whatever is below. */
  height = 0;

  private readonly world: Pick<World, 'groundAt'>;
  private readonly solid: Solid;
  private readonly perches: Pick<Perches, 'near'> | null;

  constructor(world: Pick<World, 'groundAt'>, solid: Solid, perches: Pick<Perches, 'near'> | null = null) {
    this.world = world;
    this.solid = solid;
    this.perches = perches;
  }

  place(x: number, y: number, z: number, heading: number): void {
    this.position.set(x, y + FEET, z);
    this.carrier = null;
    this.ridden = this.last.wait = 0;
    this.last.of = null;
    this.safe.copy(this.position);
    this.velocity.set(0, 0, 0);
    this.heading = heading;
    this.mode = 'ground';
    this.rope = null;
    this.held = true;
    this.eager = this.rising = this.carried = false;
    this.vault = null;
    this.slack = 0;
    this.glided = this.fling.left = 0;
    this.wish.x = this.wish.z = this.urge = this.wanted = this.hung = this.quay = 0;
  }

  /** Where the roofs of buses are now. Whoever stands on one goes along, round its bends too. */
  moveDecks(decks: readonly Deck[]): void {
    const { carrier: was, position: p } = this;
    this.decks = decks;
    const { rope } = this;
    if (rope?.deck) {
      const deck = decks.find(({ of }) => of === rope.deck!.of);
      // The ride has gone. The string is let go of.
      if (deck) this.follow(rope, deck);
      else rope.age = HAUL.longest;
    }
    if (!was) return;
    let now = decks.find(({ of }) => of === was.of) ?? null;
    if (now && Math.hypot(now.x - was.x, now.z - was.z) > ELSEWHERE) now = null;
    this.carrier = now;
    if (!now || this.mode !== 'ground') return;
    const turn = now.heading - was.heading;
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const [dx, dz] = [p.x - was.x, p.z - was.z];
    p.set(now.x + dx * c - dz * s, p.y + now.top - was.top, now.z + dx * s + dz * c);
    this.heading += Math.atan2(s, c);
    if (this.rides && Math.hypot(this.velocity.x, this.velocity.z) < 0.6) {
      const off = now.heading - this.heading;
      this.heading += Math.atan2(Math.sin(off), Math.cos(off)) * 0.08;
    }
    // Who landed at the very edge is drawn in, and nobody slides off in a bend. A jump leads away.
    const [fx, fz] = [Math.sin(now.heading), -Math.cos(now.heading)];
    const [ox, oz] = [p.x - now.x, p.z - now.z];
    const over = (off: number, half: number): number => (off - Math.min(half, Math.max(-half, off))) * DRAWN_IN;
    const { seat } = now;
    const along = seat === undefined ? over(ox * fx + oz * fz, now.length / 2 - 1.6) : over(ox * fx + oz * fz - seat, 0);
    const across = over(oz * fx - ox * fz, seat === undefined ? now.width / 2 - 0.95 : 0);
    p.x -= along * fx - across * fz;
    p.z -= along * fz + across * fx;
  }

  /** On a ride, until the button is pressed. */
  get riding(): boolean {
    return this.rides && this.carrier !== null && this.mode === 'ground';
  }

  /** Whether the way is free above a ride, for so many seconds to come: no bridge, tunnel or station. */
  private clearAbove(deck: Deck, seconds: number, from = deck.seat ?? 0): boolean {
    const [fx, fz] = [Math.sin(deck.heading), -Math.cos(deck.heading)];
    const to = from + (deck.seat === undefined ? 2.5 : 1.5) + deck.speed * seconds;
    let free = true;
    for (let d = from + 1; d <= to + 1 && free; d += 1) {
      const [x, z] = [deck.x + fx * d, deck.z + fz * d];
      const over = this.world.groundAt(x, z, deck.top + TALL + 0.4)?.height ?? -Infinity;
      if (over > deck.top + 0.3) return false;
      for (const up of [0.9, 1.5]) this.solid.touching(x, deck.top + up, z, 0.75, () => { free = false; });
    }
    return free;
  }

  /** Metres that the otter is ahead of the middle of a ride. */
  private alongOn(deck: Deck): number {
    return (this.position.x - deck.x) * Math.sin(deck.heading) - (this.position.z - deck.z) * Math.cos(deck.heading);
  }

  /** The string to a ride goes along with it. From below it leads round its side, and not through its floor. */
  private follow(rope: Rope, deck: Deck): void {
    const { position: p } = this;
    const [x, z] = spotOn(deck, p);
    rope.deck = deck;
    rope.anchor.set(deck.x, deck.top + (deck.seat === undefined ? 0 : 0.5), deck.z);
    rope.pivot.set(x, deck.top + FEET + 0.5, z);
    const [dx, dz] = [p.x - x, p.z - z];
    const far = Math.hypot(dx, dz);
    if (p.y - FEET > deck.top) return;
    const [ux, uz] = far > 0.3 ? [dx / far, dz / far] : [Math.cos(deck.heading), Math.sin(deck.heading)];
    const out = deck.width / 2 + HAUL.aside;
    rope.pivot.x += ux * out;
    rope.pivot.z += uz * out;
    rope.pivot.y += 1.5;
  }

  /** Whoever falls almost on to a ride lands on it. Whoever steers elsewhere goes there. */
  private guide(dt: number, input: Readonly<SwingInput>): void {
    const { position: p, velocity: v } = this;
    if (v.y > 2) return;
    let best: [number, number] | null = null;
    let least = Infinity;
    for (const deck of this.decks) {
      const down = p.y - FEET - deck.top;
      if (down < 0.1 || down > (deck.easy ? EASY.above : GUIDE.above)) continue;
      const t = this.gliding ? down / GLIDE.sink : (v.y + Math.sqrt(v.y * v.y + 2 * GRAVITY * down)) / GRAVITY;
      if (t < 0.03) continue;
      const [vx, vz] = [Math.sin(deck.heading) * deck.speed, -Math.cos(deck.heading) * deck.speed];
      // Where on its roof one would come down, or as close to that as there is roof.
      const [x, z] = spotOn(deck, { x: p.x + (v.x - vx) * t, z: p.z + (v.z - vz) * t });
      const [wx, wz] = [vx + (x - p.x) / t, vz + (z - p.z) / t];
      const change = Math.hypot(wx - v.x, wz - v.z);
      if (change > ((this.held || this.carried) && !deck.easy ? GUIDE.held : GUIDE.free) || change >= least) continue;
      if (Math.hypot(input.x, input.z) > 0.3 && input.x * (x - p.x) + input.z * (z - p.z) < 0) continue;
      if (!this.catches(deck)) continue;
      least = change;
      best = [wx, wz];
    }
    if (!best) return;
    const quick = 1 - Math.exp(-GUIDE.quick * dt);
    v.x += (best[0] - v.x) * quick;
    v.z += (best[1] - v.z) * quick;
  }

  /** Lets go of the string and stands on the ride. */
  private board(deck: Deck): void {
    this.impact = 4;
    this.rope = null;
    this.mode = 'ground';
    this.position.y = deck.top + FEET;
    this.stepOn(deck);
    this.onHappening('land');
  }

  /** A press that was meant for the air is no wish to leave again. */
  private stepOn(deck: Deck): void {
    this.carrier = deck;
    this.velocity.multiplyScalar(deck.seat === undefined ? 0.2 : 0);
    this.eager = false;
    this.pressed = PATIENT + CLINGS;
  }

  /** Neither the one that was just left, nor one that is about to go under something. */
  private catches(deck: Deck): boolean {
    return this.rides && !(this.last.wait > 0 && this.last.of === deck.of) && this.clearAbove(deck, deck.seat === undefined ? 1.5 : CLEARANCE.board);
  }

  /** Off a ride: with its speed, a push the way one looks or steers, and high up. */
  private leapOff(deck: Deck, input: Readonly<SwingInput>, way?: number): void {
    const steers = Math.hypot(input.x, input.z) > 0.3;
    this.heading = way ?? (steers ? Math.atan2(input.x, -input.z) : input.look ?? deck.heading);
    this.velocity.set(Math.sin(deck.heading) * deck.speed, JUMP, -Math.cos(deck.heading) * deck.speed);
    this.push(OFF_RIDE.push);
    this.fling = { speed: OFF_RIDE.up, left: OFF_RIDE.left };
    this.last = { of: deck.of, wait: LEFT };
    this.carrier = null;
    this.eager = false;
    this.position.y += 0.05;
    this.mode = 'air';
    this.wait = 0.42;
    this.onHappening('off-ride');
  }

  /** Shaken off a ride: high up, right above it, with time to look around. */
  toss(): void {
    const { carrier } = this;
    if (!carrier || this.mode !== 'ground') return;
    this.leapOff(carrier, { x: 0, z: 0, hold: false }, carrier.heading);
    this.velocity.set(Math.sin(carrier.heading) * (carrier.speed + SHAKEN.push), JUMP, -Math.cos(carrier.heading) * (carrier.speed + SHAKEN.push));
    this.fling = { speed: SHAKEN.up, left: SHAKEN.left };
    this.last.wait = SHAKEN.wait;
  }

  /** High above a place, on the spread towel. */
  drop(x: number, y: number, z: number, heading: number): void {
    this.place(x, y, z, heading);
    this.mode = 'air';
    this.push(GLIDE.speed * 0.7);
    this.held = false;
    this.carried = true;
  }

  /** Lets go of the string by itself, if the swing is on its way up. */
  leave(): void {
    if (this.rope && !this.rope.up && this.past(this.rope) > 0 && this.velocity.y > 3) this.letGo(false, true);
  }

  /** Turns head over heels, or some other way, for so many seconds: nothing else goes on until then. False where there is no room for it. */
  whirl(seconds: number): boolean {
    if (this.mode !== 'air' || this.height < 4 || this.whirling > 0) return false;
    this.whirling = seconds;
    this.wait = Math.max(this.wait, seconds * 0.85);
    this.velocity.y = Math.max(this.velocity.y + 3, 4);
    this.carried = false;
    return true;
  }

  /** Standing on a roof or something else high above the street. */
  get aloft(): boolean {
    return this.mode === 'ground' && this.roof;
  }

  /** The towel is spread. */
  get gliding(): boolean {
    return this.glided > 0;
  }

  get speed(): number {
    return this.velocity.length();
  }

  update(dt: number, input: Readonly<SwingInput>): void {
    this.solid.prepare(this.position.x, this.position.z);
    if (dt <= 0) return;
    const quick = 1 - Math.exp(-14 * dt);
    this.wish.x += (input.x - this.wish.x) * quick;
    this.wish.z += (input.z - this.wish.z) * quick;
    const steer: SwingInput = { ...input, ...this.wish };
    this.wait -= dt;
    this.untouched = this.mode === 'air' || this.mode === 'rope' ? this.untouched + dt : 0;
    this.whirling = this.mode === 'air' ? Math.max(0, this.whirling - dt) : 0;
    this.height = this.position.y - FEET - this.floorBelow(this.position.x, this.position.y, this.position.z);
    this.pressed += dt;
    if (input.hold && !this.held) {
      this.eager = true;
      this.carried = false;
      this.pressed = 0;
    }
    if (!input.hold && this.pressed > PATIENT) this.eager = false;
    const released = this.held && !input.hold;
    this.held = input.hold;
    if (this.mode !== 'air') this.carried = false;
    this.helped = this.uplift !== null && this.uplift.look(dt, this, input) !== null;
    if (this.helped) this.beHelped();
    const { rope } = this;
    if (rope) {
      this.slack = rope.age > THROW + 0.2 && this.speed < 5 ? this.slack + dt : 0;
      const stuck = this.slack > SLACK && !rope.deck;
      // Whoever holds on chooses when to let go on the way up. A tap, or letting go before that, gives the whole swing.
      const chosen = released && this.pressed > TAP && !rope.up && this.past(rope) > 0 && this.velocity.y > 3;
      if (stuck || chosen || this.over(rope) || (!rope.deck && rope.age > EASY.swings && this.large(steer))) this.letGo(stuck, chosen);
    }
    this.glided = this.mode === 'air' && (input.hold || this.carried) && this.whirling === 0 && this.velocity.y < 1 && this.height > 3 ? this.glided + dt : 0;
    if (this.helped && this.height > 2) this.glided += dt;
    this.last.wait -= dt;
    this.ridden = this.riding ? this.ridden + dt : 0;
    // A bridge or a station ahead: up and over it, or to the side where a cable car goes into a house.
    if (this.riding && !this.clearAbove(this.carrier!, CLEARANCE.leap, this.alongOn(this.carrier!))) this.leapOff(this.carrier!, steer, this.carrier!.heading + (this.carrier!.ride === 'cabin' ? 1.2 : 0));
    if ((input.hold || this.eager) && !this.rope && this.wait <= 0 && this.vault === null && !this.helped) this.go(steer);
    // As many equal steps as fit this frame. Steps of a fixed length would leave some over, and the picture would tremble.
    const steps = Math.ceil(Math.min(dt, 0.1) / Math.min(STEP, STRIDE / Math.max(1, this.speed)) - 1e-6);
    const before = this.mode;
    for (let i = 0; i < steps; i++) this.step(Math.min(dt, 0.1) / steps, steer);
    this.since = this.mode === before ? this.since + dt : 0;
    this.hung = this.mode === 'air' && Math.abs(this.velocity.y) < 4 ? this.hung + dt : 0;
    if (this.hung > 0.55 && input.hold) {
      this.hung = 0;
      const { x, y, z } = this.position;
      if (this.solid.ray(x, y, z, 0, 1, 0, 6, hit)) {
        this.wall.set(0, 0, 0);
        this.vault = this.above();
        this.mode = 'wall';
      } else this.jump(steer);
    }
  }

  /** Lets go of everything that would pull elsewhere. */
  private beHelped(): void {
    this.rope = null;
    this.rising = this.eager = this.carried = false;
    this.slack = this.fling.left = 0;
    this.mode = 'air';
  }

  /** What holding on does next, wherever one is. */
  private go(input: Readonly<SwingInput>): void {
    const { mode, eager, since } = this;
    if (this.riding) {
      if (eager) this.leapOff(this.carrier!, input);
      return;
    }
    // Who lands and still holds on runs, and only takes off again where there is something to swing from.
    if (mode === 'ground' && (eager || (since > 0.45 && (this.roof || this.aim(input) !== null)))) this.jump(input);
    else if (mode === 'swim' && (eager || since > 0.3)) this.leap();
    else if (mode === 'air' && (eager || this.glided > VIEW || (this.velocity.y < 4 && this.height < 14) || this.large(input))) this.tie(input);
    else return;
    if (this.mode !== mode) this.eager = false;
  }

  /** Whether a swing has given all it has, so that whoever just holds on goes from one to the next. */
  private over(rope: Rope): boolean {
    const { position: p, velocity: v } = this;
    if (rope.deck) return rope.age > HAUL.longest;
    if (rope.up) return rope.age > PULL.longest || p.distanceTo(rope.pivot) < 4 || (rope.pivot.x - p.x) * v.x + (rope.pivot.z - p.z) * v.z < 0;
    const past = this.past(rope);
    this.rising ||= past > 0 && v.y > 2;
    return (this.rising && (past > rope.length * 0.66 || v.y < 1)) || rope.age > 6;
  }

  /** Metres beyond the lowest point of the swing. */
  private past(rope: Rope): number {
    const { position: p, velocity: v } = this;
    return ((p.x - rope.pivot.x) * v.x + (p.z - rope.pivot.z) * v.z) / Math.max(1, Math.hypot(v.x, v.z));
  }

  private jump(input: Readonly<SwingInput>): void {
    this.velocity.y = JUMP;
    if (this.carrier) {
      // Off a bus with all of its speed.
      this.velocity.x += Math.sin(this.carrier.heading) * this.carrier.speed;
      this.velocity.z -= Math.cos(this.carrier.heading) * this.carrier.speed;
      this.carrier = null;
    }
    // On the run it leaps. From a stand it goes nearly straight up.
    const flat = Math.hypot(this.velocity.x, this.velocity.z);
    if (flat < 2 && input.look !== undefined && Math.hypot(input.x, input.z) < 0.1) this.heading = input.look;
    this.push(flat > 4 ? Math.max(2, 13 - flat) : 3);
    // Off a roof it is a great leap, and on from there on the towel.
    if (this.roof && this.held) this.fling = { speed: LEAP_OFF, left: 0.3 };
    this.position.y += 0.05;
    this.mode = 'air';
    this.wait = 0.42;
    this.onHappening('jump');
  }

  private push(much: number): void {
    this.velocity.x += Math.sin(this.heading) * much;
    this.velocity.z -= Math.cos(this.heading) * much;
  }

  /** Out of the water and in again, as otters in a hurry do. */
  private leap(): void {
    const { x, z } = this.velocity;
    this.push(Math.max(0, LEAP - Math.hypot(x, z)));
    this.velocity.y = LEAP_UP;
    this.position.y += 0.05;
    this.mode = 'air';
    this.wait = 0.25;
    this.onHappening('leap');
  }

  private letGo(stuck: boolean, chosen = false): void {
    const { velocity: v } = this;
    const up = stuck || (this.rope?.up ?? false);
    this.slack = 0;
    this.rope = null;
    this.rising = false;
    this.mode = 'air';
    this.wait = this.held ? 0.35 : 0.16;
    this.timing = 0;
    if (up) this.flingUp();
    else if (v.y > 1) {
      // On from there with what the swing gave, and a kick of the legs.
      const good = clamp(1 - Math.abs(Math.atan2(v.y, Math.hypot(v.x, v.z)) - KICK.steep) / KICK.wide, 0, 1);
      if (chosen) this.timing = good;
      v.multiplyScalar(1 + KICK.least + (KICK.most - KICK.least) * good);
      this.fling = { speed: v.y + LIFT.most * (0.6 + 0.4 * good) * clamp(1 - this.height / LIFT.until, 0, 1), left: 0.25 };
    }
    if (stuck) this.push(12);
    this.onHappening('let-go');
  }

  private flingUp(): void {
    const t = clamp((this.height - FLING.from) / (FLING.to - FLING.from), 0, 1);
    this.fling = { speed: FLING.low + (FLING.high - FLING.low) * t, left: 0.35 };
    this.push(1.5);
  }

  /** Something large to ride that one steers at, or flies at without steering. It comes before any wall. */
  private large(input: Readonly<Pick<SwingInput, 'x' | 'z'>>): Deck | null {
    if (!this.rides) return null;
    const { position: p, velocity: v } = this;
    const [x, z] = Math.hypot(input.x, input.z) > 0.3 ? [input.x, input.z] : [v.x, v.z];
    return this.decks.find((one) => {
      if (!one.easy) return false;
      const [dx, dz] = [one.x - p.x, one.z - p.z];
      const rise = one.top - p.y;
      if (rise < -EASY.below || Math.hypot(dx, rise, dz) > EASY.reach) return false;
      return Math.abs(Math.atan2(dz * x - dx * z, dx * x + dz * z)) < EASY.aside && this.catches(one);
    }) ?? null;
  }

  /** Where the string would go now: a wall ahead that is high enough, or else the top of a tree or a low house, on the side one steers to, or else not the side of last time. */
  aim(input: Readonly<Pick<SwingInput, 'x' | 'z'>>): Aim | null {
    const { position: p, velocity: v } = this;
    const flat = Math.hypot(v.x, v.z);
    let [fx, fz] = flat > 3 ? [v.x / flat, v.z / flat] : [Math.sin(this.heading), -Math.cos(this.heading)];
    fx += input.x * 0.6;
    fz += input.z * 0.6;
    const long = Math.hypot(fx, fz) || 1;
    [fx, fz] = [fx / long, fz / long];
    const aside = input.z * fx - input.x * fz;
    const large = this.large(input);
    if (large) return { deck: large, anchor: new Vector3(large.x, large.top + 0.5, large.z), side: Math.sign((large.z - p.z) * fx - (large.x - p.x) * fz) || 1, low: true, fx, fz };
    let best = -Infinity;
    const anchor = new Vector3();
    let side = 1;
    let low = false;
    for (const s of [-1, 1]) {
      for (const turn of [0.15, 0.35, 0.6, 0.85, 1.15]) {
        const [c, n] = [Math.cos(turn), Math.sin(turn) * s];
        const [dx, dz] = [fx * c - fz * n, fz * c + fx * n];
        for (const up of [0.2, 0.45, 0.7, 0.95, 1.15]) {
          const [cu, su] = [Math.cos(up), Math.sin(up)];
          if (!this.solid.ray(p.x, p.y, p.z, dx * cu, su, dz * cu, REACH, hit)) continue;
          const rise = hit.y - p.y;
          const [x, y, z] = [hit.x, hit.y, hit.z];
          const ahead = (x - p.x) * fx + (z - p.z) * fz;
          const across = Math.abs((x - p.x) * -fz + (z - p.z) * fx);
          if (rise < RISE) {
            // Its roof may still do. Rays that go up more steeply find the higher houses.
            if (up > 0.5 || ahead < 7 || ahead > TREES || across < 1.2) continue;
            if (!this.solid.ray(x + dx * 0.6, y + 26, z + dz * 0.6, 0, -1, 0, 26, hit)) continue;
            const top = hit.y;
            const score = -120 - Math.abs(ahead - 24) - across * 0.5 + (Math.abs(aside) > 0.3 && s === Math.sign(aside) ? 20 : 0);
            if (top < p.y + LOW || top > p.y + 24 || score <= best) continue;
            best = score;
            side = s;
            low = true;
            anchor.set(x, top, z);
            continue;
          }
          const score = -Math.abs(rise - 34) * 0.8 - Math.abs(ahead - 24) - across * 0.35 + (s === this.lastSide ? 0 : 9) + (Math.abs(aside) > 0.3 && s === Math.sign(aside) ? 45 : 0);
          if (score <= best) continue;
          best = score;
          side = s;
          low = false;
          anchor.set(x, y, z);
        }
      }
    }
    this.perches?.near(p.x, p.z, TREES, (tree) => {
      const [dx, dz] = [tree.x - p.x, tree.z - p.z];
      const ahead = dx * fx + dz * fz;
      const over = dx * -fz + dz * fx;
      const rise = tree.y - p.y;
      if (rise < LOW || ahead < 7 || Math.abs(over) > ahead * 1.1) return;
      const s = Math.sign(over) || 1;
      // Best a little to the side, to fly past its leaves. The Supertrees and the Flyer are high enough to swing from.
      const score = (rise < RISE ? -100 : -40) - Math.abs(ahead - 24) * 1.2 - Math.abs(Math.abs(over) - 8) + (Math.abs(aside) > 0.3 && s === Math.sign(aside) ? 20 : 0);
      if (score <= best) return;
      best = score;
      side = s;
      low = rise < RISE;
      anchor.set(tree.x, tree.y, tree.z);
    });
    let deck: Deck | undefined;
    if (this.rides) for (const one of this.decks) {
      if (!one.string || one.easy) continue;
      const [dx, dz] = [one.x - p.x, one.z - p.z];
      const [ahead, rise] = [dx * fx + dz * fz, one.top - p.y];
      const far = Math.hypot(dx, rise, dz);
      if (rise < -HAUL.below || far > HAUL.reach || ahead < 4) continue;
      const score = -10 - Math.abs(far - 20) * 0.6 - Math.abs(dz * fx - dx * fz) * 0.4;
      if (score <= best || !this.catches(one)) continue;
      best = score;
      side = Math.sign(dz * fx - dx * fz) || 1;
      low = true;
      deck = one;
      anchor.set(one.x, one.top + 0.5, one.z);
    }
    return best === -Infinity ? null : { anchor, side, low, fx, fz, ...(deck && { deck }) };
  }

  private tie(input: Readonly<SwingInput>): void {
    const aim = this.aim(input);
    if (!aim) return;
    const { position: p } = this;
    const { anchor, side, low, fx, fz } = aim;
    const ahead = clamp((anchor.x - p.x) * fx + (anchor.z - p.z) * fz, 8, 30);
    const across = clamp(((anchor.x - p.x) * -fz + (anchor.z - p.z) * fx) * (low ? 0 : ASIDE), -6, 6);
    const pivot = new Vector3(p.x + fx * ahead - fz * across, low ? anchor.y + PULL.above : Math.min(anchor.y, p.y + 46), p.z + fz * ahead + fx * across);
    this.rope = { anchor, pivot, length: pivot.distanceTo(p), up: low, clear: clamp(this.height * CLEAR.share, CLEAR.least, CLEAR.most), side, age: 0 };
    if (aim.deck) this.follow(this.rope, aim.deck);
    this.lastSide = side;
    this.rising = false;
    this.fling.left = this.glided = 0;
    this.mode = 'rope';
    this.onHappening('tie');
  }

  /** The height of the street, a deck or a roof under a point. */
  private floorBelow(x: number, y: number, z: number): number {
    const ground = this.world.groundAt(x, z, y - FEET)?.height ?? 0;
    return this.solid.ray(x, y, z, 0, -1, 0, Math.max(0.1, y - ground), hit) ? hit.y : ground;
  }

  private step(dt: number, input: Readonly<SwingInput>): void {
    const { position: p, velocity: v } = this;
    if (this.vault !== null) return this.clamber(dt, this.vault);
    this.quay -= dt;
    if (this.mode === 'ground') this.run(dt, this.onwards(input), RUN + BOOST.run * this.boost);
    else if (this.mode === 'swim') this.run(dt, input, SWIM + BOOST.swim * this.boost);
    else if (this.helped && this.mode === 'air') this.uplift!.move(dt, this);
    else {
      const flat = Math.hypot(v.x, v.z);
      const { rope, fling } = this;
      if (rope) {
        const caught = rope.age >= THROW;
        rope.age += dt;
        if (!caught && rope.age >= THROW) this.onHappening('catch');
      }
      const tied = rope !== null && rope.age >= THROW;
      if (tied && rope.up) this.pullUp(dt, rope);
      else {
        v.y -= GRAVITY * (tied ? 1 : Math.abs(v.y) < FLOAT.below ? FLOAT.share : v.y < 0 ? FLOAT.falling : 1) * dt;
        if (tied) this.pull(dt, rope);
      }
      if (fling.left > 0) {
        fling.left -= dt;
        if (v.y < fling.speed) v.y = Math.min(fling.speed, v.y + 95 * dt);
      }
      if (this.gliding) this.glide(dt, flat);
      if (this.boost > 0 && this.mode !== 'wall' && !rope?.deck && flat > 5 && flat < BOOST.until) {
        const more = (BOOST.push * this.boost * dt) / flat;
        v.x += v.x * more;
        v.z += v.z * more;
      }
      if (this.rides && !rope && this.whirling === 0 && this.decks.length) this.guide(dt, input);
      // The string to a ride knows the way.
      if (!rope?.deck) {
        const aside = flat > 5 ? this.steer(dt, input, flat) : this.drift(dt, input);
        if (this.lure && flat > 8) this.draw(dt, this.lure, aside);
        if (flat > 6) this.keepOffWalls(dt, aside);
      }
      const speed = v.length();
      v.multiplyScalar(1 - Math.min(0.5, (0.02 + Math.max(0, speed - TOP_SPEED - BOOST.top * this.boost) * 0.2) * dt));
    }
    p.addScaledVector(v, dt);
    if (this.rope && !this.rope.up && this.rope.age >= THROW) this.tighten(dt, this.rope);
    this.bump(dt, input);
    this.floor();
    const flat = Math.hypot(v.x, v.z);
    if (flat > 0.6 || this.mode === 'wall') {
      // On a wall one faces it, however one slides about.
      const to = this.mode === 'wall' ? Math.atan2(-this.wall.x, this.wall.z) : Math.atan2(v.x, -v.z);
      const off = Math.atan2(Math.sin(to - this.heading), Math.cos(to - this.heading));
      this.heading += off * (1 - Math.exp(-9 * dt));
    }
  }

  /** On the ground, who only holds on runs straight ahead. On a ride one stands, and on a small one there is no room to walk. */
  private onwards(input: Readonly<SwingInput>): Readonly<SwingInput> {
    if (this.riding && (this.carrier!.seat !== undefined || Math.hypot(input.x, input.z) < 0.1)) return { ...input, x: 0, z: 0 };
    if (!input.hold || Math.hypot(input.x, input.z) > 0.1) return input;
    const to = Math.hypot(this.velocity.x, this.velocity.z) < 2 ? input.look ?? this.heading : this.heading;
    return { x: Math.sin(to), z: -Math.cos(to), hold: true };
  }

  private run(dt: number, input: Readonly<SwingInput>, fast: number): void {
    const { velocity: v } = this;
    const quick = 1 - Math.exp(-(Math.hypot(v.x, v.z) > fast * 1.3 ? 3 : 8) * dt);
    v.x += (input.x * fast - v.x) * quick;
    v.z += (input.z * fast - v.z) * quick;
    v.y = this.mode === 'swim' ? 0 : -2;
  }

  /** Straight along the string, up past whatever it is tied to. */
  private pullUp(dt: number, rope: Rope): void {
    const { velocity: v, position: p } = this;
    const [dx, dy, dz] = [rope.pivot.x - p.x, rope.pivot.y - p.y, rope.pivot.z - p.z];
    const d = Math.hypot(dx, dy, dz) || 1;
    const { deck } = rope;
    if (deck) {
      // Slower on the last few metres, and with the ride's own speed, so that it can be stepped on to.
      const [k, fast] = [1 - Math.exp(-9 * dt), Math.min(PULL.speed, 3 + d * 3)];
      const above = p.y - FEET > deck.top;
      v.x += (Math.sin(deck.heading) * deck.speed + (dx / d) * fast - v.x) * k;
      v.y += ((dy / d) * fast - v.y) * k;
      v.z += (-Math.cos(deck.heading) * deck.speed + (dz / d) * fast - v.z) * k;
      if (above && Math.hypot(dx, dz) < 0.9) this.board(deck);
      return;
    }
    const quick = 1 - Math.exp(-6 * dt);
    v.x += ((dx / d) * PULL.speed - v.x) * quick;
    v.y += ((dy / d) * PULL.speed - v.y) * quick;
    v.z += ((dz / d) * PULL.speed - v.z) * quick;
  }

  /** Slowly down on the spread towel, and well ahead. */
  private glide(dt: number, flat: number): void {
    const { velocity: v } = this;
    if (v.y < -GLIDE.sink) v.y += (-GLIDE.sink - v.y) * (1 - Math.exp(-7 * dt)) + GRAVITY * dt * 0.6;
    if (flat < 3) return;
    const change = (GLIDE.speed + BOOST.glide * this.boost - flat) * (1 - Math.exp(-0.9 * dt));
    v.x += (v.x / flat) * change;
    v.z += (v.z / flat) * change;
  }

  /** Swinging forwards gathers speed on the way down, as with a child on a swing. */
  private pull(dt: number, rope: Rope): void {
    const { velocity: v, position: p } = this;
    const speed = v.length();
    const falling = p.x * v.x + p.z * v.z < rope.pivot.x * v.x + rope.pivot.z * v.z;
    if (speed > 1 && speed < PUMP.until + BOOST.pump * this.boost) {
      const [fx, fz] = [Math.sin(this.heading), -Math.cos(this.heading)];
      const push = falling ? PUMP.down : PUMP.up;
      v.x += fx * push * dt;
      v.z += fz * push * dt;
    }
  }

  /**
   * The same on the string and off it: the further the stick is to one side, the tighter the turn.
   * Forward speeds up a little and back slows down. Gives how far it is to one side, from -1 to 1.
   */
  private steer(dt: number, input: Readonly<SwingInput>, flat: number): number {
    const { velocity: v, position: p, rope } = this;
    const [fx, fz] = [v.x / flat, v.z / flat];
    const aside = input.z * fx - input.x * fz;
    const ahead = input.x * fx + input.z * fz;
    // Pulled back it turns right round, to the side it leans to.
    const back = clamp(-ahead * 1.6 - 0.5, 0, 1);
    if (Math.abs(aside) > 0.15) this.round = Math.sign(aside);
    const a = (aside * (rope ? TURN_ROPE : TURN_AIR) * (1 - back) + this.round * back * TURN_BACK) * dt;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    [v.x, v.z] = [v.x * c - v.z * s, v.x * s + v.z * c];
    if (rope) {
      // The whole swing turns along, or the string would pull back to the old way.
      const [dx, dz] = [rope.pivot.x - p.x, rope.pivot.z - p.z];
      rope.pivot.x = p.x + dx * c - dz * s;
      rope.pivot.z = p.z + dx * s + dz * c;
    }
    const push = ahead > 0 ? (flat < 24 ? 7 : 0) : flat > 14 ? 9 : 0;
    v.x += fx * ahead * push * dt;
    v.z += fz * ahead * push * dt;
    return aside;
  }

  /** A little towards kopi that is close ahead and in plain sight. Walls are kept off and felt all the same. */
  private draw(dt: number, to: Readonly<{ x: number; y: number; z: number }>, aside: number): void {
    const { position: p, velocity: v, rope } = this;
    const [dx, dy, dz] = [to.x - p.x, to.y - p.y, to.z - p.z];
    const far = Math.hypot(dx, dy, dz);
    if (far > DRAWS.reach || far < 1) return;
    const off = Math.atan2(dz * v.x - dx * v.z, dx * v.x + dz * v.z);
    if (Math.abs(off) > DRAWS.aside || (Math.abs(aside) > DRAWS.against && off * aside < 0)) return;
    this.sinceSeen += dt;
    if (this.sinceSeen > 0.1) {
      this.sinceSeen = 0;
      this.sees = !this.solid.ray(p.x, p.y, p.z, dx / far, dy / far, dz / far, far, hit);
    }
    if (!this.sees) return;
    const a = clamp(off * 3, -DRAWS.turn, DRAWS.turn) * dt;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    [v.x, v.z] = [v.x * c - v.z * s, v.x * s + v.z * c];
    if (rope) {
      const [rx, rz] = [rope.pivot.x - p.x, rope.pivot.z - p.z];
      rope.pivot.x = p.x + rx * c - rz * s;
      rope.pivot.z = p.z + rx * s + rz * c;
    }
    // As much up or down as gets it there in time.
    const time = Math.max(0.3, Math.hypot(dx, dz) / Math.max(8, Math.hypot(v.x, v.z)));
    v.y += clamp((dy / time - v.y) * 1.5, -DRAWS.lift, DRAWS.lift) * dt;
  }

  /** In the air with hardly any speed: straight to where the stick points. Who only holds on goes ahead. */
  private drift(dt: number, input: Readonly<SwingInput>): number {
    const { velocity: v } = this;
    const still = Math.hypot(input.x, input.z) < 0.1 && input.hold;
    v.x += (still ? Math.sin(this.heading) : input.x) * 13 * dt;
    v.z += (still ? -Math.cos(this.heading) : input.z) * 13 * dt;
    return 0;
  }

  private tighten(dt: number, rope: Rope): void {
    const { position: p, velocity: v } = this;
    const { pivot } = rope;
    const lowest = Math.max(this.world.groundAt(pivot.x, pivot.z, p.y)?.height ?? 0, p.y - FEET - this.height);
    const wanted = Math.max(8, pivot.y - lowest - FEET - rope.clear);
    if (rope.length > wanted) rope.length = Math.max(wanted, rope.length - 16 * dt);
    // From high up, more of it comes out on the way down, so that each swing comes close to the street.
    else if (v.y < 0) rope.length = Math.max(rope.length, Math.min(wanted, LONGEST, rope.length + 9 * dt));
    const [dx, dy, dz] = [p.x - pivot.x, p.y - pivot.y, p.z - pivot.z];
    const d = Math.hypot(dx, dy, dz);
    if (d <= rope.length) {
      // Thrown on the way up it hangs loose at first. What it swings about stays ahead until then, or it would jerk the otter back.
      const short = AHEAD + this.past(rope);
      const flat = Math.hypot(v.x, v.z);
      if (short > 0 && flat > 3 && !this.rising && v.y > -9) {
        pivot.x += (v.x / flat) * short;
        pivot.z += (v.z / flat) * short;
      }
      return;
    }
    const [nx, ny, nz] = [dx / d, dy / d, dz / d];
    const before = v.length();
    const out = v.x * nx + v.y * ny + v.z * nz;
    // It only ever pulls.
    const pull = Math.max(0, (d - rope.length) * STRETCH.stiff + out * STRETCH.damp) * dt;
    v.x -= nx * pull;
    v.y -= ny * pull;
    v.z -= nz * pull;
    if (out <= 0) return;
    // It turns a fall into speed along the street instead of swallowing it.
    const after = v.length();
    if (after > 1) v.multiplyScalar(Math.min(before / after, 1.02));
  }

  /** Feels ahead to both sides and drifts towards the open one. */
  private keepOffWalls(dt: number, aside: number): void {
    const { position: p, velocity: v } = this;
    this.sinceFelt += dt;
    const flat = Math.hypot(v.x, v.z);
    const [fx, fz] = [v.x / flat, v.z / flat];
    if (this.sinceFelt > 1 / 30) {
      this.sinceFelt = 0;
      const reach = clamp(flat * 1.1, 10, 38 + 14 * this.boost);
      const free = (turn: number): number => {
        const [c, s] = [Math.cos(turn), Math.sin(turn)];
        return this.solid.ray(p.x, p.y, p.z, fx * c - fz * s, 0, fz * c + fx * s, reach, hit) ? hit.distance / reach : 1;
      };
      const [left, right] = [free(-0.38), free(0.38)];
      const ahead = free(0);
      this.wanted = clamp((right - left) * 1.3 + (ahead < 0.8 && Math.abs(right - left) < 0.05 ? (1 - ahead) * 0.8 : 0), -1.6, 1.6);
    }
    // Felt now and then, but followed evenly.
    this.urge += (this.wanted - this.urge) * (1 - Math.exp(-14 * dt));
    // It helps those who don't steer, and never works against those who do.
    const a = this.urge * (this.urge * aside >= 0 ? 1 : Math.max(0, 1 - Math.abs(aside) * 1.6)) * dt;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    [v.x, v.z] = [v.x * c - v.z * s, v.x * s + v.z * c];
  }

  /** Walls stop nobody dead: one slides along them, or runs up them. */
  private bump(dt: number, input: Readonly<SwingInput>): void {
    const { position: p, velocity: v } = this;
    let touched = false;
    let roof = false;
    let ceiling = false;
    // In a corner it touches two walls. The one it means is the one it steers at, or else the one it faces.
    const steers = Math.hypot(input.x, input.z) >= 0.3;
    const [mx, mz] = steers ? [input.x, input.z] : [Math.sin(this.heading), -Math.cos(this.heading)];
    let meant = -Infinity;
    // Two balls: the hips and the chest.
    for (const lift of [-0.4, 0.45]) {
      for (let again = 0; again < 2; again++) {
        let [deep, x, y, z] = [0, 0, 0, 0];
        this.solid.touching(p.x, p.y + lift, p.z, RADIUS, (nx, ny, nz, depth) => {
          if (depth > deep) [deep, x, y, z] = [depth, nx, ny, nz];
        });
        if (deep === 0) break;
        this.untouched = 0;
        p.x += x * deep;
        p.y += y * deep;
        p.z += z * deep;
        const into = v.x * x + v.y * y + v.z * z;
        if (into < 0) {
          v.x -= x * into;
          v.y -= y * into;
          v.z -= z * into;
        }
        if (y > 0.6) roof = true;
        else if (y < -0.5) {
          ceiling = this.mode === 'wall';
        }
        else if (Math.abs(y) < 0.5) {
          touched = true;
          const flat = Math.hypot(x, z);
          const at = -(mx * x + mz * z) / flat;
          if (at > meant) {
            meant = at;
            this.wall.set(x / flat, 0, z / flat);
          }
        }
      }
    }
    const { wall } = this;
    const facing = -(Math.sin(this.heading) * wall.x - Math.cos(this.heading) * wall.z);
    // Ran into a wall: up it.
    if (this.mode === 'ground' && touched && input.hold && facing > 0.7 && this.since > 0.1) this.jump(input);
    if (roof || this.mode === 'ground' || this.mode === 'swim') return;
    const towards = -(input.x * wall.x + input.z * wall.z);
    const leaving = input.x * wall.x + input.z * wall.z > 0.45;
    const idle = Math.hypot(input.x, input.z) < 0.3;
    const wants = input.hold || this.pressed < CLINGS;
    // Brushing past a wall is no wish to climb it. Once up there, it goes on to the top by itself, or who only taps would never get out of a courtyard.
    const climbs = this.mode === 'wall' ? towards > 0.25 || idle || (input.hold && facing > 0.45 && !leaving) : wants && !leaving && (facing > 0.8 || (towards > 0.55 && facing > 0.4));
    if (ceiling && climbs) this.vault = this.above();
    else if (touched && climbs && (!this.rope || (facing > 0.6 && wants))) {
      this.rope = null;
      this.mode = 'wall';
      // Up, and pressed against it.
      v.y += (CLIMB - v.y) * (1 - Math.exp(-6 * dt)) + GRAVITY * dt;
      v.x -= wall.x * 6 * dt;
      v.z -= wall.z * 6 * dt;
    } else if (this.mode === 'wall' && !touched && climbs && this.goesOn()) {
      // A step in the wall, or one that leans away.
      v.set(-wall.x * 7, CLIMB * 0.8, -wall.z * 7);
    } else if (this.mode === 'wall' && !touched) {
      this.mode = 'air';
      this.wait = 0.9;
      // Over the edge and on to the roof.
      v.y = Math.min(v.y, 9);
      if (input.hold) this.fling = { speed: 13, left: 0.2 };
      v.x -= wall.x * 5;
      v.z -= wall.z * 5;
    } else if (this.mode === 'wall' && !climbs) {
      // Leaps off, with room for the next string.
      this.mode = 'air';
      this.wait = 0.2;
      v.set(wall.x * OFF_WALL, Math.max(v.y, OFF_WALL), wall.z * OFF_WALL);
    }
  }

  /** Whether there is more of a wall that one has lost touch with, at this height or a little above. */
  private goesOn(): boolean {
    const { position: p, wall } = this;
    return [0.4, 3].some((up) => this.solid.ray(p.x, p.y + up, p.z, -wall.x, 0, -wall.z, 5, hit));
  }

  /** The top of whatever juts out overhead. */
  private above(): number {
    const { position: p, wall } = this;
    const [x, z] = [p.x - wall.x * 0.8, p.z - wall.z * 0.8];
    return this.solid.ray(x, p.y + 26, z, 0, -1, 0, 26, hit) ? hit.y : p.y + 3;
  }

  /** Over a ledge or the edge of a deck. Straight up through its rim, because feeling a way round every canopy would leave one stuck under some. */
  private clamber(dt: number, top: number): void {
    const { position: p, velocity: v, wall } = this;
    v.set(0, CLIMB, 0);
    p.y += CLIMB * dt;
    if (p.y < top + FEET + 0.3) return;
    this.vault = null;
    this.mode = 'air';
    this.wait = 0.5;
    v.set(-wall.x * 5, 6, -wall.z * 5);
  }

  /** The deck under a point, with a little room at its edges for those who nearly miss it. */
  private deckAt(x: number, feet: number, z: number, reach: number): Deck | null {
    for (const deck of this.decks) {
      if (feet > deck.top + reach || feet < deck.top - 1.3) continue;
      const [dx, dz] = [x - deck.x, z - deck.z];
      const along = dx * Math.sin(deck.heading) - dz * Math.cos(deck.heading);
      const across = dx * Math.cos(deck.heading) + dz * Math.sin(deck.heading);
      if (Math.abs(along) < deck.length / 2 + 0.6 && Math.abs(across) < deck.width / 2 + 0.7) return deck;
    }
    return null;
  }

  private floor(): void {
    const { position: p, velocity: v } = this;
    const ground = this.world.groundAt(p.x, p.z, p.y - FEET);
    const feet = p.y - FEET;
    if (feet < -30) {
      // Past the edge of the map.
      this.place(this.safe.x, this.safe.y - FEET, this.safe.z, this.heading);
      return;
    }
    let height = ground?.height ?? -Infinity;
    let water = ground?.surface.name === 'water';
    if (this.solid.ray(p.x, p.y, p.z, 0, -1, 0, FEET + 0.6, hit) && hit.y > height) {
      height = hit.y;
      water = false;
    }
    // What `bump` pushes out of a roof ends up a hair above it.
    if (water) height += AFLOAT - FEET;
    const reach = this.mode === 'ground' || this.mode === 'swim' ? 0.35 : v.y <= 0.5 ? (this.helped && this.uplift!.doing === 'land' ? SLOPE : 0.06) : 0;
    const deck = this.decks.length && v.y <= 0.5 ? this.deckAt(p.x, feet, p.z, reach) : null;
    if (deck && deck.top > height) {
      height = deck.top;
      water = false;
    } else if (deck === null) this.carrier = null;
    this.roof = !water && ground !== null && height > ground.height + 4 && !deck;
    if (feet > height + reach) {
      if (this.mode === 'ground' || this.mode === 'swim') this.mode = 'air';
      return;
    }
    if (this.mode === 'swim' && !water && height > feet + 0.5) {
      // A quay: up and over its edge.
      this.mode = 'air';
      this.quay = 0.7;
      this.wait = 0.35;
      v.y = Math.sqrt(2 * GRAVITY * (height - feet + 1.6));
      return;
    }
    if (v.y > 0.5 && this.mode !== 'ground') {
      // The way up along a quay is quick, but it can be seen.
      if (this.quay <= 0) p.y = Math.max(p.y, height + FEET);
      return;
    }
    const caught = deck !== null && height === deck.top && this.carrier === null;
    this.carrier = deck && height === deck.top ? deck : null;
    if (caught && this.rides) this.stepOn(deck);
    if (water) {
      this.impact = -v.y;
      this.rope = null;
      if (this.mode !== 'swim') this.onHappening('splash');
      this.mode = 'swim';
    } else if (this.mode !== 'ground') {
      this.impact = -v.y;
      this.rope = null;
      this.mode = 'ground';
      this.onHappening('land');
    }
    p.y = height + FEET;
    v.y = 0;
    this.safe.copy(p);
  }
}

/** The place on a ride's roof that is closest to a spot on the map, with room at its edges. */
function spotOn(deck: Deck, at: Readonly<{ x: number; z: number }>): [x: number, z: number] {
  const [fx, fz] = [Math.sin(deck.heading), -Math.cos(deck.heading)];
  const [dx, dz] = [at.x - deck.x, at.z - deck.z];
  const [long, wide] = deck.seat === undefined ? [Math.max(0, deck.length / 2 - 1.6), Math.max(0, deck.width / 2 - 0.95)] : [0, 0];
  const along = deck.seat ?? clamp(dx * fx + dz * fz, -long, long);
  const across = clamp(dz * fx - dx * fz, -wide, wide);
  return [deck.x + fx * along - fz * across, deck.z + fz * along + fx * across];
}
