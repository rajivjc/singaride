import { Vector3 } from 'three';
import type { World } from '../../core/module.ts';
import type { SwingInput, SwingPhysics } from './physics.ts';
import type { Hit, Solid } from './solid.ts';

/** Off, and the otter moves near a marked roof as it does everywhere else. */
export const UPLIFT = true;

/** Where the arrow leads. */
export interface Target {
  x: number;
  y: number;
  z: number;
  /** Good places to land, as x, y and z. Without them there is only the middle. */
  spots?: readonly number[];
}

/** A column of warm steam. */
export interface Column { x: number; z: number; from: number; to: number }

/** Metres to a goal from which on there is steam, how high above the street it has to be, and how far above it the steam goes. */
const HIGH = { near: 240, least: 12, over: 9 };
/** Where a wall stands between the steam and the spot, it goes this far above it instead, in metres. */
const OVERS = [HIGH.over, 17, 26];
/** Metres to a goal from which on the walls round it are made ready, a moment in each frame, so that the steam is there in time. */
const READY = 350;
/** Metres from the goal to the steam at most, and metres from its middle that have to be free. */
const PLACED = { most: 90, step: 3, free: 3.5 };
/** Places that are tried in one frame, as trying all of them at once would make a phone stutter. */
const TRIES = 8;
/** The steam goes over to the player's side from this far away, in metres, and this far round, in radians. */
const SIDE = { away: 100, round: 1.2 };
/** Metres from its middle within which it takes the otter up, and metres a second: at least, at most, and for each metre that is left. */
const RISE = { within: 14, least: 15, most: 34, share: 0.35, inwards: 9 };
/**
 * Landing: metres to the spot, and above it, from which on whoever lets go is brought down, metres a second at most
 * and for each metre that is left, downwards on the way and right above the spot, and seconds after which it gives up and for how long.
 */
const LAND = { near: 42, above: 48, fast: 24, share: 1.6, down: 20, drop: 28, longest: 6, rest: 2 };
/** Seconds ahead for which the spot is chosen, so that nobody has to turn round for it. */
const AHEAD = 0.45;
/** Metres above the spot below which nothing but steering away stops a landing. */
const SURE = 9;
/** Metres from the middle of the body to the feet, as in physics.ts. */
const FEET = 0.95;
/** How far the stick has to point away for the help to stop, as a share of all the way. */
const AWAY = 0.35;

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/**
 * Help on the last metres to a marked roof, for those who are neither quick nor practised: steam that lifts whoever
 * glides or swings into it, and a soft landing for whoever lets go of the button above the roof. Everywhere else,
 * and in missions, it does nothing at all, and the otter moves exactly as it does without this file.
 */
export class Uplift {
  column: Column | null = null;
  /** What it is doing with the otter right now. */
  doing: 'rise' | 'land' | null = null;
  private to: Target | null = null;
  /** The same goal may move on to another roof. */
  private spots: Target['spots'];
  /** From the goal to the player, when the place for the steam was chosen. */
  private bearing = 0;
  private readonly spot = new Vector3();
  private readonly way = new Vector3();
  private readonly hit: Hit = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, distance: 0 };
  /** Lifted by the steam, and so brought down on the roof whether the button is held or not. */
  private lifted = false;
  private held = false;
  private rest = 0;
  private age = 0;
  private sinceChosen = 1;
  /** Looks for a place for the steam, a few tries a frame. */
  private search: Generator<void, void> | null = null;
  private readonly world: Pick<World, 'groundAt'>;
  private readonly solid: Solid;

  constructor(world: Pick<World, 'groundAt'>, solid: Solid) {
    this.world = world;
    this.solid = solid;
  }

  get goal(): Target | null {
    return this.to;
  }

  /** Where the arrow leads, or null for no help. */
  set goal(to: Target | null) {
    if (to === this.to && to?.spots === this.spots) return;
    this.to = to;
    this.spots = to?.spots;
    this.sinceChosen = 1;
    this.search = this.column = this.doing = null;
    this.lifted = false;
    this.rest = 0;
  }

  /** The best spot to land from here, which has to be below and in plain sight. */
  private choose(p: Readonly<Vector3>, v: Readonly<Vector3>, below: number): boolean {
    const { to, spot, solid, hit } = this;
    if (!to) return false;
    const [x, z] = [p.x + v.x * AHEAD, p.z + v.z * AHEAD];
    const { spots = [to.x, to.y, to.z] } = to;
    const best: { cost: number; i: number }[] = [];
    for (let i = 0; i < spots.length; i += 3) {
      if (spots[i + 1]! > below) continue;
      const cost = Math.hypot(spots[i]! - x, spots[i + 2]! - z) + (below - spots[i + 1]!) * 0.3;
      if (best.length === 5 && cost >= best[4]!.cost) continue;
      best.push({ cost, i });
      best.sort((a, b) => a.cost - b.cost);
      best.length = Math.min(5, best.length);
    }
    for (const { i } of best) {
      const [dx, dy, dz] = [spots[i]! - p.x, spots[i + 1]! + 1.8 - p.y, spots[i + 2]! - p.z];
      const far = Math.hypot(dx, dy, dz);
      if (far > 1 && solid.ray(p.x, p.y, p.z, dx / far, dy / far, dz / far, far, hit)) continue;
      spot.set(spots[i]!, spots[i + 1]!, spots[i + 2]!);
      return true;
    }
    return false;
  }

  /** The spot nearest to the player. */
  private nearest(p: Readonly<Vector3>, to: Target): [x: number, y: number, z: number] {
    const { spots = [to.x, to.y, to.z] } = to;
    let at = 0;
    let least = Infinity;
    for (let i = 0; i < spots.length; i += 3) {
      const away = Math.hypot(spots[i]! - p.x, spots[i + 2]! - p.z);
      if (away < least) [least, at] = [away, i];
    }
    return [spots[at]!, spots[at + 1]!, spots[at + 2]!];
  }

  /** Puts the steam where the player comes from, close to the wall and with a free way up and over to the roof. */
  private *place(p: Readonly<Vector3>, to: Target, [sx, sy, sz]: readonly [number, number, number]): Generator<void, void> {
    const { solid, world, hit } = this;
    // Until its walls are here, there is nothing to go by.
    if (!solid.ray(sx, sy + 3, sz, 0, -1, 0, 8, hit)) return;
    this.bearing = Math.atan2(p.x - to.x, p.z - to.z);
    const middle = Math.atan2(p.x - sx, p.z - sz);
    const top = sy + OVERS.at(-1)! + 6;
    let best = Infinity;
    let tries = 0;
    let found: Column | null = null;
    for (const turn of [0, -0.3, 0.3, -0.6, 0.6, -1, 1, -1.5, 1.5]) {
      const [dx, dz] = [Math.sin(middle + turn), Math.cos(middle + turn)];
      for (let far = 6; far <= PLACED.most; far += PLACED.step) {
        const [x, z] = [sx + dx * far, sz + dz * far];
        if (far + Math.abs(turn) * 20 >= best) break;
        if (++tries % TRIES === 0) yield;
        const ground = world.groundAt(x, z, -Infinity)?.height;
        if (ground === undefined || sy - ground < HIGH.least) continue;
        let from = ground;
        for (const [ax, az] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          if (solid.ray(x + ax * PLACED.free, top, z + az * PLACED.free, 0, -1, 0, top - ground, hit)) from = Math.max(from, hit.y);
        }
        const cost = far + Math.abs(turn) * 20 + (from - ground) * 1.5;
        if (sy - from < HIGH.least || cost >= best) continue;
        const over = OVERS.find((up) => cost + up - HIGH.over < best && !solid.ray(x, sy + up, z, -dx, -(up - 2) / far, -dz, far, hit));
        if (over === undefined) continue;
        best = cost + over - HIGH.over;
        found = { x, z, from, to: sy + over };
      }
    }
    this.column = found;
  }

  /** Before each frame: whether it moves the otter this time. */
  look(dt: number, otter: Readonly<SwingPhysics>, input: Readonly<SwingInput>): 'rise' | 'land' | null {
    const { to } = this;
    const pressed = input.hold && !this.held;
    this.held = input.hold;
    if (!UPLIFT || !to) return (this.doing = null);
    const { position: p, velocity: v, mode } = otter;
    this.rest -= dt;
    this.sinceChosen += dt;
    const away = Math.hypot(to.x - p.x, to.z - p.z);
    if (away < READY && this.doing === null) {
      const turned = Math.atan2(p.x - to.x, p.z - to.z) - this.bearing;
      const other = away > SIDE.away && Math.abs(Math.atan2(Math.sin(turned), Math.cos(turned))) > SIDE.round;
      if (this.search) {
        if (this.search.next().done) [this.search, this.sinceChosen] = [null, 0];
      } else if (!this.column || other) {
        const spot = this.nearest(p, to);
        const ready = this.solid.prepare(spot[0], spot[2], 100) === 0;
        if (ready && away < HIGH.near && this.sinceChosen > 0.5) this.search = this.place(p, to, spot);
      }
    }
    if (mode !== 'air' && mode !== 'rope') {
      if (mode !== 'wall') this.lifted = false;
      return (this.doing = null);
    }
    if (otter.whirling > 0 || this.rest > 0) return (this.doing = null);
    const { column } = this;
    const was = this.doing;
    if (column && input.hold && was !== 'land') {
      const [dx, dz] = [column.x - p.x, column.z - p.z];
      const [gx, gz] = [to.x - p.x, to.z - p.z];
      const against = input.x * gx + input.z * gz < -0.6 * Math.hypot(gx, gz);
      if (p.y < column.to - (was === 'rise' ? 3 : HIGH.over) && !against && Math.hypot(dx, dz) < (was === 'rise' ? RISE.within * 2.5 : RISE.within) && p.y > column.from - 3) return (this.doing = 'rise');
      if (was === 'rise' && !against) this.lifted = true;
    }
    if (was === 'land') {
      // Just above the roof it goes through with it, whatever the thumb does.
      if (p.y - FEET - this.spot.y < SURE) this.lifted = true;
      else if (pressed) this.lifted = false;
    }
    if ((input.hold && !this.lifted) || !this.reaches(p, v, was === 'land')) return this.stop();
    const { spot } = this;
    const [dx, dz] = [spot.x - p.x, spot.z - p.z];
    const far = Math.hypot(dx, dz);
    if (far > 3 && input.x * dx + input.z * dz < -AWAY * far) return this.stop();
    this.age = was === 'land' ? this.age + dt : 0;
    if (this.age > LAND.longest) {
      this.rest = LAND.rest;
      return this.stop();
    }
    return (this.doing = 'land');
  }

  private stop(): null {
    this.lifted = false;
    return (this.doing = null);
  }

  /** Whether there is a spot to come down on from here. The one that was chosen stays as long as it will do. */
  private reaches(p: Readonly<Vector3>, v: Readonly<Vector3>, keep: boolean): boolean {
    const { to, spot } = this;
    if (!to) return false;
    const feet = p.y - FEET;
    if (keep && feet > spot.y - 1.5) return true;
    if (!this.choose(p, v, feet)) return false;
    return Math.hypot(spot.x - p.x, spot.z - p.z) < LAND.near && feet - spot.y < LAND.above;
  }

  /** Instead of weight, towel and string: gives the otter the speed that gets it there. */
  move(dt: number, otter: Readonly<SwingPhysics>): void {
    const { way, column, spot } = this;
    const { position: p, velocity: v } = otter;
    if (this.doing === 'rise' && column) {
      way.set(column.x - p.x, 0, column.z - p.z);
      const far = way.length();
      if (far > 0.01) way.multiplyScalar(Math.min(RISE.inwards, far * 1.8) / far);
      way.y = clamp((column.to - p.y) * RISE.share, RISE.least, RISE.most);
      return void v.lerp(way, 1 - Math.exp(-4 * dt));
    }
    const above = p.y - FEET - spot.y;
    way.set(spot.x - p.x, 0, spot.z - p.z);
    const far = way.length();
    const fast = Math.min(LAND.fast, far * LAND.share);
    if (far > 0.01) way.multiplyScalar(fast / far);
    // It comes down just as it gets there.
    const bend = LAND.fast / LAND.share;
    const left = (Math.max(0, far - bend) / LAND.fast) + Math.log(Math.max(1, Math.min(far, bend) / 1.5)) / LAND.share;
    way.y = far < 2.5 ? -clamp(above * 1.4, 7, LAND.drop) : -clamp(above / Math.max(0.4, left), 0.5, LAND.down);
    v.lerp(way, 1 - Math.exp(-6 * dt));
  }

  /** What the button does next here, or null for what it says everywhere. */
  word(otter: Readonly<SwingPhysics>): string | null {
    const { column, to } = this;
    if (!UPLIFT || !to) return null;
    if (this.doing) return this.doing === 'rise' ? 'Rise' : 'Land';
    const { position: p, velocity: v, mode, heading } = otter;
    if (mode === 'wall' || this.rest > 0) return null;
    if (column && p.y < column.to - HIGH.over && p.y > column.from - 3 && Math.hypot(column.x - p.x, column.z - p.z) < RISE.within + 3) return 'Rise';
    if (mode === 'ground' || mode === 'swim') {
      if (mode === 'swim' || to.y - p.y < 5) return null;
      return this.solid.ray(p.x, p.y, p.z, Math.sin(heading), 0, -Math.cos(heading), 4, this.hit) ? 'Climb' : null;
    }
    return this.held && this.reaches(p, v, false) ? 'Let go' : null;
  }
}
