import { Color } from 'three';
import type { Blocker, Rider } from '../../core/module.ts';
import { KINDS, outline, type KindName } from './catalogue.ts';
import { PAINTS } from './models.ts';
import type { Network, Path, Spot } from './network.ts';
import type { User, Vehicle } from './vehicle.ts';

/** Vehicles live this near the rider, in metres. */
export const REACH = 330;
/** New ones appear beyond this, where they are only a few pixels tall. */
const ARRIVE = 235;
const MOST = 150;
/** Metres of lane for each vehicle, by street rank. */
const SPACING = [260, 170, 150, 95, 70, 58, 52, 46];
/** Within this many metres, vehicles take a full step every frame. */
const CLOSE = 60;
/** Seconds between a driver's decisions. Far away nobody sees the difference. */
const pause = (away: number): number => (away < 35 ? 1 / 70 : away < CLOSE ? 1 / 30 : away < 130 ? 1 / 15 : 1 / 9);
const GAP = 2;
/** Drivers wait this far behind the bike, so that they don't fill the rider's view. */
const BEHIND = 4.6;
/** Seconds before a driver squeezes past something that never moves. */
const PATIENCE = 25;
const HEADWAY = 1.25;
const HARD_BRAKE = 7.5;
/** The most a vehicle's nose may swing for each metre it rolls, when it moves sideways in its lane. */
const SWING = 0.12;
/** The bike's length is about 1.8 m, measured from its middle, plus elbow room. */
const BIKE = { ahead: 0.55, radius: 0.55, half: 0.95, clearance: 1 };

const colour = new Color();
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

type Shares = readonly (readonly [KindName, number])[];
const MIX: Shares = [['saloon', 25], ['suv', 19], ['hatch', 12], ['mpv', 11], ['taxi', 13], ['van', 7], ['lorry', 5], ['motorbike', 9], ['decker', 5], ['bus', 4]];
const SMALL_STREETS: Shares = MIX.filter(([k]) => k !== 'decker' && k !== 'bus');
const BUSES: Shares = [['decker', 45], ['bus', 35], ['taxi', 12], ['motorbike', 8]];

function choose<T>(list: readonly (readonly [T, number])[], roll: number): T {
  let left = roll * list.reduce((n, [, w]) => n + w, 0);
  for (const [item, w] of list) if ((left -= w) < 0) return item;
  return list[list.length - 1]![0];
}

/** Repeatable random numbers, so tests can replay a street. */
export function randoms(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

type Body = { x: number; z: number; heading: number };
type Size = { length: number; width: number };

/** Do two bodies come closer than `room`? The first stands at `at`. */
export function overlap(at: Body, size: Size, u: Body & Size, room: number): boolean {
  const [dx, dz] = [u.x - at.x, u.z - at.z];
  const [s, c, us, uc] = [Math.sin(at.heading), Math.cos(at.heading), Math.sin(u.heading), Math.cos(u.heading)];
  const cos = Math.abs(s * us + c * uc);
  const sin = Math.abs(s * uc - c * us);
  const [l, w, ul, uw] = [size.length / 2, size.width / 2, u.length / 2, u.width / 2];
  return Math.abs(dx * s - dz * c) < l + ul * cos + uw * sin + room
    && Math.abs(dx * c + dz * s) < w + ul * sin + uw * cos + room
    && Math.abs(dx * us - dz * uc) < ul + l * cos + w * sin + room
    && Math.abs(dx * uc + dz * us) < uw + l * sin + w * cos + room;
}

/** Something huge on the road that isn't in any lane. */
export interface Giant extends Body, Size {
  /** Whether no vehicle may begin its way at this place, because the giant is coming. */
  shut(x: number, z: number): boolean;
}
/** Metres ahead of a giant within which nobody waits at a red light. */
const FLEES = 60;

const isBus = (v: Vehicle): boolean => v.kind === 'bus' || v.kind === 'decker';

/** Drives every vehicle near the rider. Knows nothing about drawing. */
export class Traffic {
  readonly vehicles: Vehicle[] = [];
  /** No more than this many arrive by themselves. */
  most = MOST;
  /** People on the road, whom drivers stop for. Whoever draws the people sets this. */
  walkers: () => Iterable<{ x: number; z: number }> = () => [];
  /** Drivers stop for it, and never squeeze past. */
  giant: Giant | null = null;
  private readonly net: Network;
  private readonly random: () => number;
  private lanes: Path[] = [];
  private lanesAt = { x: Infinity, z: Infinity, version: -1 };
  private wanted = 0;
  private near: Vehicle[] = [];
  private used: Path[] = [];
  private touching = 0;
  private riderWas = { x: 0, z: 0 };
  private filled = false;
  private readonly a: Spot = { x: 0, y: 0, z: 0, heading: 0 };
  private readonly b: Spot = { x: 0, y: 0, z: 0, heading: 0 };
  private readonly ghost: Spot = { x: 0, y: 0, z: 0, heading: 0 };

  constructor(net: Network, seed = 1) {
    this.net = net;
    this.random = randoms(seed);
  }

  /** `now` is the clock the lights go by. `facing` is where the camera looks, to add vehicles out of sight. */
  update(dt: number, rider: Readonly<Rider>, now: number, facing = rider.heading): void {
    const { x, z } = rider.position;
    const jumped = Math.hypot(x - this.lanesAt.x, z - this.lanesAt.z) > 200;
    if (jumped) this.vehicles.length = 0;
    if (jumped || this.lanesAt.version !== this.net.version || Math.hypot(x - this.lanesAt.x, z - this.lanesAt.z) > 25) this.listLanes(x, z, jumped);

    this.listUsers();
    for (const v of this.vehicles) {
      v.owed += dt;
      v.since += dt;
      v.due = v.since >= pause(v.away);
      if (!v.due) continue;
      this.drive(v, v.since, rider, now);
      v.since = 0;
    }
    for (const v of this.vehicles) {
      if (v.due || v.away < CLOSE) {
        this.move(v, v.owed, rider);
        v.owed = 0;
      } else {
        // Glide straight on until its next full step, which puts it right.
        v.x += Math.sin(v.heading) * v.speed * dt;
        v.z -= Math.cos(v.heading) * v.speed * dt;
        v.rolled += (v.speed * dt) / 2;
      }
    }
    this.leave(x, z);
    this.arrive(x, z, facing, now);
    this.near = this.vehicles.filter((v) => v.away < 28);
    this.freeRider(dt, rider);
  }

  /** What the bike can bump into. */
  *blockers(x: number, z: number, radius: number): Generator<Blocker> {
    if (this.touching > 4) return;
    for (const v of this.near) {
      const reach = radius + v.length / 2 + v.width / 2;
      if ((v.x - x) ** 2 + (v.z - z) ** 2 < reach * reach) yield { kind: 'ring', points: v.ring, bottom: v.y - 0.2, top: v.y + v.height };
    }
  }

  // --- keeping count ---

  private listLanes(x: number, z: number, fill: boolean): void {
    this.lanesAt = { x, z, version: this.net.version };
    const spot = this.a;
    let wanted = 0;
    this.lanes = [];
    for (const p of this.net.paths.values()) {
      if (p.turn || p.length < 12) continue;
      p.place(p.length / 2, 0, spot);
      if (Math.hypot(spot.x - x, spot.z - z) > REACH) continue;
      this.lanes.push(p);
      wanted += p.length / SPACING[p.rank]!;
    }
    this.wanted = Math.min(this.most, Math.round(wanted));
    if (fill) this.filled = false;
  }

  private arrive(x: number, z: number, facing: number, now: number): void {
    // The first time, streets fill up all round the rider.
    const first = !this.filled && this.lanes.length > 0 && this.net.streetVersion > 0;
    const tries = first ? this.wanted * 6 : 4;
    for (let i = 0; i < tries && this.vehicles.length < this.wanted; i++) {
      const lane = this.lanes[Math.floor(this.random() * this.lanes.length)];
      if (!lane || this.random() > Math.min(1, (lane.length / 90) * (46 / SPACING[lane.rank]!))) continue;
      const s = 6 + this.random() * (lane.length - 12);
      const spot = lane.place(s, 0, this.a);
      const away = Math.hypot(spot.x - x, spot.z - z);
      const ahead = (spot.x - x) * Math.sin(facing) - (spot.z - z) * Math.cos(facing);
      const hidden = ahead < 0 ? 70 : ARRIVE;
      if (away > REACH || away < (first ? 14 : hidden) || this.giant?.shut(spot.x, spot.z)) continue;
      this.add(lane, s, now);
    }
    if (first && this.vehicles.length > 0) this.filled = true;
  }

  /** Puts a vehicle on a lane, if there is room. */
  add(lane: Path, s: number, now: number, want?: KindName): Vehicle | null {
    const main = lane.rank >= 3;
    const kind = want ?? choose(lane.bus ? BUSES : main ? MIX : SMALL_STREETS, this.random());
    if (!want && !lane.bus && (kind === 'bus' || kind === 'decker') && (lane.k > 0 || lane.rank > 6)) return null;
    const size = KINDS[kind];
    const half = size.length / 2;
    for (const u of this.vehicles) {
      if (u.path === lane && Math.abs(u.s - s) < half + u.length / 2 + 7) return null;
      if (u.path.turn && Math.hypot(u.x - lane.place(s, 0, this.a).x, u.z - this.a.z) < half + u.length / 2 + 5) return null;
    }
    if (s < half + 2 || s > lane.length - half - 2) return null;
    colour.set(choose(PAINTS[kind], this.random()));
    // No two cars are quite the same shade.
    const shade = 0.93 + this.random() * 0.14;
    const v: Vehicle = {
      kind, ...size, path: lane, last: null, older: null, plan: null, s, speed: lane.speed * 0.7, accel: 0, offset: 0, aim: 0, drift: 0, slip: 0,
      x: 0, y: 0, z: 0, heading: 0, pitch: 0, steer: 0, rolled: this.random(), grant: null, waited: 0, block: null, owed: 0, since: this.random() / 9, due: false, turns: this.random() < 0.5 ? 0 : 1, nod: 0, signal: 0, signalFor: 0, dwell: 0, served: -1,
      haste: 0.86 + this.random() * 0.24, r: colour.r * shade, g: colour.g * shade, b: colour.b * shade,
      picture: Math.floor(this.random() * 64), free: this.random() < 0.55, away: 0, ring: new Float32Array(8),
      body: null!, tail: null!,
    };
    v.body = { who: v, rear: 0 };
    v.tail = { who: v, rear: 0 };
    // Don't start faster than it could stop for a red light.
    lane.stops.forEach((stop, i) => {
      const room = stop - s - half - 1;
      if (room > 0 && this.net.light(lane, i, now) === 'red') v.speed = Math.min(v.speed, Math.sqrt(2 * 1.8 * room));
    });
    v.plan = this.pickNext(v);
    this.pose(v);
    this.vehicles.push(v);
    return v;
  }

  private leave(x: number, z: number): void {
    for (let i = this.vehicles.length - 1; i >= 0; i--) {
      const v = this.vehicles[i]!;
      v.away = Math.hypot(v.x - x, v.z - z);
      const gone = !this.net.paths.has(v.path.id);
      const stuck = v.waited > 90 && v.away > 90;
      const atEdge = !v.plan && v.s > v.path.length - v.length / 2 - 3;
      if (v.away < REACH + 40 && !gone && !stuck && !atEdge) continue;
      this.takeAway(i);
    }
  }

  /** Off the road at once. */
  takeAway(i: number): void {
    const v = this.vehicles[i];
    if (!v) return;
    v.grant?.granted.delete(v);
    this.vehicles[i] = this.vehicles[this.vehicles.length - 1]!;
    this.vehicles.pop();
  }

  private listUsers(): void {
    for (const p of this.used) p.users.length = 0;
    this.used.length = 0;
    const note = (p: Path, user: User, rear: number): void => {
      if (p.users.length === 0) this.used.push(p);
      user.rear = rear;
      p.users.push(user);
    };
    for (const v of this.vehicles) {
      const rear = v.s - v.length / 2;
      note(v.path, v.body, rear);
      if (rear < 0 && v.last) note(v.last, v.tail, v.last.length + rear);
    }
  }

  // --- deciding ---

  private pickNext(v: Vehicle): Path | null {
    const options: [Path, number][] = [];
    for (const id of v.path.next) {
      const p = this.net.paths.get(id);
      if (!p) continue;
      let w = p.turn === 'L' ? 0.55 : p.turn === 'R' ? 0.6 : 1;
      if (isBus(v)) w = p.turn === 'L' || p.turn === 'R' ? (p.speed < 4.2 ? 0.01 : 0.2) : 1;
      const lane = p.turn ? this.net.paths.get(p.next[0]!) : p;
      if (lane?.bus && !isBus(v)) w *= 0.08;
      if (isBus(v) && lane && lane.rank < 3) w *= 0.05;
      // Lanes that are already full are less tempting.
      if (lane) w /= 1 + lane.users.length * 0.4;
      options.push([p, w]);
    }
    return options.length ? choose(options, this.random()) : null;
  }

  /**
   * Looks along the way ahead for anything standing in it that the lanes don't
   * know about, such as the tail of a bus still turning. Room in metres.
   */
  private inTheWay(v: Vehicle): { room: number; speed: number } | null {
    const { giant } = this;
    if (v.away > 180 || (v.waited > PATIENCE && !giant)) return null;
    const look = Math.min(26, 3 + v.speed * 0.9 + (v.speed * v.speed) / 5);
    const huge = giant !== null && Math.hypot(giant.x - v.x, giant.z - v.z) < look + (giant.length + v.length) / 2 && !overlap(v, v, giant, 0) ? giant : null;
    if (v.waited > PATIENCE && !huge) return null;
    const others: Vehicle[] = [];
    for (const u of this.vehicles) {
      if (u === v || Math.abs(u.y - v.y) > 2.2) continue;
      const [dx, dz] = [u.x - v.x, u.z - v.z];
      const far = look + (v.length + u.length) / 2;
      if (dx * dx + dz * dz > far * far || overlap(v, v, u, 0)) continue;
      others.push(u);
    }
    const walkers: (Body & Size)[] = [];
    for (const w of this.walkers()) {
      if (Math.hypot(w.x - v.x, w.z - v.z) < look + v.length / 2 + 1) walkers.push({ x: w.x, z: w.z, heading: 0, length: 0.7, width: 0.7 });
    }
    if (!others.length && !walkers.length && !huge) return null;
    for (let d = 1; d <= look; d += 1.5) {
      this.poseAt(v, v.s + d, this.ghost);
      if (huge && overlap(this.ghost, v, huge, 1)) return { room: Math.max(0.2, d - 1.5), speed: 0 };
      if (walkers.some((w) => overlap(this.ghost, v, w, 0.7))) return { room: Math.max(0.3, d - 2), speed: 0 };
      for (const u of others) {
        if (!overlap(this.ghost, v, u, 0.12)) continue;
        // When each stands in the other's way, one of them has to go first.
        if (u.speed < 0.3 && v.speed < 0.3 && u.waited < v.waited - 3) continue;
        return { room: d - 1, speed: Math.max(0, u.speed * Math.cos(u.heading - v.heading)) };
      }
    }
    return null;
  }

  /** Nearest thing ahead on the way: room in metres between bumpers, and its speed. */
  private ahead(v: Vehicle): { room: number; speed: number } {
    const nose = v.length / 2;
    let room = Infinity;
    let speed = 0;
    let base = -v.s;
    let path: Path | null = v.path;
    for (let hop = 0; path && hop < 4 && base < 75; hop++) {
      for (const u of path.users) {
        if (u.who === v) continue;
        // Whoever is behind in the same lane waits for whoever is in front.
        const middle = base + u.rear + u.who.length / 2;
        if (middle <= 0) continue;
        if (hop === 0 && Math.abs(u.who.offset - v.offset) > (u.who.width + v.width) / 2 + 0.25 && middle < 14) continue;
        const r = base + u.rear - nose;
        if (r < room) [room, speed] = [r, u.who.speed];
      }
      base += path.length;
      path = hop === 0 ? v.plan : path.next.length === 1 ? (this.net.paths.get(path.next[0]!) ?? null) : null;
    }
    // Where two paths join, follow whoever gets there first.
    const joining = v.path.turn ? v.path : v.plan?.turn && v.path.length - v.s < 45 ? v.plan : null;
    if (joining && (joining.turn === 'M' || joining === v.path)) {
      const mine = joining === v.path ? joining.length - v.s : v.path.length - v.s + joining.length;
      for (const id of joining.cross) {
        const other = this.net.paths.get(id);
        if (!other || other.next[0] !== joining.next[0]) continue;
        const rival = (u: Vehicle, left: number): void => {
          const gap = mine - left;
          if (u === v || gap < 0 || (gap === 0 && u.picture < v.picture)) return;
          const r = Math.max(gap - nose - u.length / 2, -1);
          if (r < room) [room, speed] = [r, u.speed];
        };
        for (const u of other.users) if (u.who.path === other) rival(u.who, other.length - u.who.s);
        if (joining.turn === 'M') {
          for (const from of this.net.before.get(other.id) ?? []) {
            for (const u of from.users) if (u.who.path === from && u.who.plan === other) rival(u.who, from.length - u.who.s + other.length);
          }
        }
      }
    }
    return { room, speed };
  }

  /** Room before the rider gets in the way, and how fast the rider moves along the lane. */
  private riderAhead(v: Vehicle, rider: Readonly<Rider>): { room: number; speed: number; d: number } | null {
    if (v.away > 85 || Math.abs(rider.position.y - v.y) > 3.5) return null;
    // Nobody brakes for an otter on their own roof.
    if (v.away < v.length && rider.position.y - v.y > v.height - 0.2) return null;
    const [sin, cos] = [Math.sin(rider.heading), Math.cos(rider.heading)];
    let found: { room: number; speed: number; d: number } | null = null;
    let base = -v.s;
    let path: Path | null = v.path;
    for (let hop = 0; path && hop < 3 && base < 70; hop++) {
      if (Math.hypot(rider.position.x - path.middle.x, rider.position.z - path.middle.z) > path.reach + 8 + Math.abs(rider.speed)) {
        base += path.length;
        path = hop === 0 ? v.plan : path.next.length === 1 ? (this.net.paths.get(path.next[0]!) ?? null) : null;
        continue;
      }
      // Where the bike is, and where it will be in a second.
      for (const later of [0, 0.5, 1]) {
        const on = BIKE.ahead + rider.speed * later;
        const q = path.project(rider.position.x + sin * on, rider.position.z - cos * on);
        const room = base + q.s - v.length / 2 - BIKE.half;
        const offset = hop === 0 ? v.offset : v.offset * 0.3;
        if (q.away > 6 || base + q.s < -0.3 || (q.s <= 0 && q.away > 1.5) || (q.s >= path.length && q.away > 1.5)) continue;
        const swerve = path.turn === 'L' || path.turn === 'R' ? 0.45 : 0;
        if (Math.abs(q.d - offset) > v.width / 2 + BIKE.radius + 0.3 + swerve) continue;
        // Only count what is still in front.
        if (room < -v.length * 0.55) continue;
        path.place(q.s, 0, this.a);
        const along = rider.speed * Math.cos(rider.heading - this.a.heading);
        if (!found || room < found.room) found = { room: Math.max(room, -0.5), speed: Math.max(0, along), d: q.d };
      }
      base += path.length;
      path = hop === 0 ? v.plan : path.next.length === 1 ? (this.net.paths.get(path.next[0]!) ?? null) : null;
    }
    return found;
  }

  /** May this vehicle cross the junction now? */
  private mayCross(v: Vehicle, turn: Path, now: number): boolean {
    if (turn.granted.has(v)) return true;
    // Leave the junction clear unless there is room on the far side.
    const exit = this.net.paths.get(turn.next[0]!);
    if (exit && exit.length < v.length + 5 && v.waited < 60 && (this.net.light(exit, exit.stops.length - 1, now) ?? 'green') !== 'green') return false;
    for (const p of [exit, turn]) {
      for (const u of p?.users ?? []) {
        if (u.who === v || u.who.speed > 2.5) continue;
        if (p === turn ? u.who.path === turn && u.who.speed < 0.5 : u.rear < v.length + GAP + 0.5) return false;
      }
    }
    const lit = v.path.head(v.path.stops.length - 1, this.net) !== null;
    const weight = (t: Path, from: Path | undefined, signals: boolean): number =>
      (t.turn === 'S' ? 3 : t.turn === 'L' ? 2 : 1) + (signals ? 0 : (from?.rank ?? 0) * 4);
    const mine = weight(turn, v.path, lit);
    for (const id of turn.cross) {
      const other = this.net.paths.get(id);
      if (!other) continue;
      for (const u of other.granted) if (u !== v) return false;
      for (const u of other.users) if (u.who.path === other) return false;
      if (v.waited > 22) continue;
      for (const from of this.net.before.get(id) ?? []) {
        if (from === v.path) continue;
        const theirs = weight(other, from, lit);
        if (theirs <= mine) continue;
        const light = this.net.light(from, from.stops.length - 1, now);
        if (light === 'red' || (light === 'amber' && lit)) continue;
        for (const u of from.users) {
          if (u.who.path !== from || u.who.plan !== other) continue;
          const far = from.length - u.who.s;
          if (far < 6 + u.who.speed * 3.6 && !(u.who.speed < 0.3 && u.who.waited > 4)) return false;
        }
      }
    }
    return true;
  }

  /** Right ahead of the giant. */
  private flees(v: Vehicle): boolean {
    const { giant } = this;
    if (!giant) return false;
    const [dx, dz] = [v.x - giant.x, v.z - giant.z];
    const [s, c] = [Math.sin(giant.heading), Math.cos(giant.heading)];
    const ahead = dx * s - dz * c;
    return ahead > 0 && ahead < giant.length / 2 + FLEES && Math.abs(dx * c + dz * s) < 11 && Math.cos(v.heading - giant.heading) > 0.7;
  }

  private drive(v: Vehicle, dt: number, rider: Readonly<Rider>, now: number): void {
    const { path } = v;
    const flees = this.flees(v);
    if (!v.plan) v.plan = this.pickNext(v);
    const nose = v.s + v.length / 2;
    const lazy = isBus(v) || v.kind === 'lorry';
    const push = lazy ? 1.1 : v.kind === 'motorbike' ? 2.4 : 1.7;
    const ease = lazy ? 1.6 : 2.1;

    // Slow down in time for a bend.
    let limit = path.speed * v.haste;
    const left = path.length - v.s;
    if (v.plan && v.plan.speed < path.speed) limit = Math.min(limit, Math.sqrt(v.plan.speed ** 2 + 2 * 1.5 * Math.max(0, left)));
    if (path.turn) limit = Math.min(limit, path.speed);
    if (v.dwell > 0) limit = 0;

    let accel = push * (1 - (v.speed / Math.max(limit, 0.1)) ** 4);
    if (limit < 0.1) accel = -2;
    const follow = (room: number, speed: number, gap = GAP): void => {
      const want = gap + Math.max(0, v.speed * HEADWAY + (v.speed * (v.speed - speed)) / (2 * Math.sqrt(push * ease)));
      accel = Math.min(accel, push * (1 - (v.speed / Math.max(limit, 0.1)) ** 4 - (want / Math.max(room, 0.15)) ** 2));
      if (room < 0.3) accel = -HARD_BRAKE;
    };
    /** Stop with the nose at a line. */
    const halt = (room: number): void => {
      if (room < 0.4) {
        accel = Math.min(accel, -3.5);
        return;
      }
      const most = Math.sqrt(2 * 1.7 * room);
      const calm = v.speed > most ? (-v.speed * v.speed * 1.05) / (2 * room) : push * (1 - v.speed / most);
      accel = Math.min(accel, Math.max(-HARD_BRAKE, calm));
    };

    const lead = this.ahead(v);
    if (lead.room < 90) follow(lead.room, lead.speed);
    // A look round every few decisions is plenty, and keeps this cheap.
    if (v.turns++ % (v.away < CLOSE ? 4 : 2) === 0) v.block = this.inTheWay(v);
    else if (v.block) v.block.room -= v.speed * dt;
    if (v.block && v.block.room < lead.room - 0.5) follow(v.block.room, v.block.speed, 1);

    // Lights and junctions.
    const reach = (v.speed * v.speed) / (2 * ease) + 14;
    path.stops.forEach((stop, i) => {
      const atEnd = i === path.stops.length - 1;
      const room = stop - nose - 0.6;
      if (room < -1.5 || room > reach + 25) return;
      const turn = atEnd ? v.plan : null;
      if (atEnd && (!turn || turn.turn === 'M' || !turn.turn)) return;
      const light = flees ? 'green' : this.net.light(path, i, now);
      const canStop = (v.speed * v.speed) / (2 * 3.2) < room;
      if ((light === 'red' && (canStop || v.speed < 2)) || (light === 'amber' && canStop)) {
        halt(room);
        if (turn) {
          turn.granted.delete(v);
          v.grant = null;
        }
        return;
      }
      if (!turn) return;
      // Only the first in the queue asks, or one that follows a moving stream.
      const queued = lead.room < room && lead.speed < 1.5;
      // A place in the junction that isn't being used goes back.
      if (v.grant === turn && v.speed < 0.5 && (queued || v.waited > 2)) {
        turn.granted.delete(v);
        v.grant = null;
      }
      if (room > reach || queued) return;
      if (this.mayCross(v, turn, now)) {
        turn.granted.add(v);
        v.grant = turn;
      } else if (room > -1) halt(room);
    });

    // Red lights beyond this lane, which may be too short to stop in.
    let base = path.length;
    let next = v.plan;
    for (let hop = 0; next && hop < 3 && base - nose < reach + 25; hop++) {
      const last = next.stops.length - 1;
      const goesOn = next.next.some((id) => this.net.paths.get(id)?.turn === 'M');
      next.stops.forEach((stop, i) => {
        const room = base + stop - nose - 0.6;
        if ((i === last && (next!.turn || goesOn)) || room > reach + 25) return;
        const light = this.net.light(next!, i, now);
        if (!flees && light && light !== 'green' && (v.speed * v.speed) / (2 * 3.2) < room) halt(room);
      });
      base += next.length;
      next = next.next.length === 1 ? (this.net.paths.get(next.next[0]!) ?? null) : null;
    }

    v.aim = 0;
    if (isBus(v) && !path.turn) this.serveStop(v, dt, halt);

    // The rider always comes first.
    const bike = this.riderAhead(v, rider);
    if (bike) {
      const passing = this.passRider(v, bike, rider);
      if (!passing) {
        this.pullAside(v, bike, rider);
        follow(bike.room, bike.speed, BEHIND);
        if (bike.room < 1) accel = Math.min(accel, -HARD_BRAKE);
        if (bike.room < BEHIND + 4 && bike.speed < 0.5) halt(bike.room - BEHIND + 0.8);
      }
    }

    v.accel = clamp(accel, -HARD_BRAKE, push);
    v.waited = v.speed < 0.2 ? v.waited + dt : 0;

    // Indicators.
    v.signalFor -= dt;
    if (v.signalFor <= 0) {
      const turn = path.turn ? path : v.plan;
      const close = path.turn || left < 40;
      v.signal = close && turn?.turn === 'L' ? -1 : close && turn?.turn === 'R' ? 1 : 0;
    }
  }

  private serveStop(v: Vehicle, dt: number, halt: (room: number) => void): void {
    const stops = this.net.busStopsOn(v.path);
    if (v.dwell > 0) {
      v.dwell -= dt;
      v.aim = -0.45;
      if (v.dwell <= 0) {
        v.signal = 1;
        v.signalFor = 3;
      }
      return;
    }
    for (const s of stops) {
      const key = v.path.id * 1000 + Math.round(s);
      // The front door stops beside the pole.
      const room = s - (v.s + v.length / 2) + 1;
      if (v.served === key || room < -2 || room > 60) continue;
      halt(room);
      if (room < 30) {
        v.aim = -0.45;
        v.signal = -1;
        v.signalFor = 0.5;
      }
      if (room < 1.6 && v.speed < 0.3) {
        v.dwell = 9 + this.random() * 9;
        v.served = key;
      }
      return;
    }
  }

  /** Goes round a slow rider with at least a metre to spare. False means wait behind. */
  private passRider(v: Vehicle, bike: { room: number; speed: number; d: number }, rider: Readonly<Rider>): boolean {
    if (v.path.turn || bike.speed > v.path.speed * 0.8) return false;
    const slack = v.path.width / 2 - v.width / 2;
    const need = BIKE.radius + BIKE.clearance + v.width / 2;
    const onRight = this.beside(v, 1);
    const onLeft = this.beside(v, -1);
    const mostRight = Math.max(0, slack - 0.1) + (onRight && this.clear(v, onRight, rider) ? 1.2 : 0);
    const mostLeft = Math.max(0, slack - 0.25);
    const right = bike.d + need;
    const left = bike.d - need;
    if (right <= mostRight) v.aim = Math.max(0, right);
    else if (left >= -mostLeft) v.aim = Math.min(0, left);
    else {
      if (bike.room < 45 && v.path.length - v.s > 22) {
        for (const lane of bike.d <= 0.4 ? [onRight, onLeft] : [onLeft, onRight]) {
          if (lane && (!lane.bus || isBus(v)) && this.clear(v, lane, rider)) {
            this.change(v, lane);
            return true;
          }
        }
      }
      return false;
    }
    // Only drive past once far enough over.
    return Math.abs(v.offset - bike.d) > need - 0.15;
  }

  /** Moves over for a rider who comes the other way, so that there is room to ride past. */
  private pullAside(v: Vehicle, bike: { room: number; d: number }, rider: Readonly<Rider>): void {
    if (v.path.turn || bike.room > 40 || Math.cos(rider.heading - v.heading) > -0.5) return;
    // Once over to one side it stays there. If the rider is in the middle, it keeps left.
    const side = Math.abs(v.offset) > 0.15 ? Math.sign(v.offset) : bike.d < -0.2 ? 1 : -1;
    const slack = v.path.width / 2 - v.width / 2 - 0.15;
    const parked = this.net.parkedNear(v.x, v.z, v.length + 12);
    const size = { length: v.length + 6, width: v.width };
    for (let far = slack; far > 0.1; far -= 0.15) {
      const spot = v.path.place(v.s + 3, side * far, this.ghost);
      if (parked.some((p) => overlap(spot, size, p, 0.2))) continue;
      v.aim = side * far;
      return;
    }
  }

  private beside(v: Vehicle, side: 1 | -1): Path | null {
    const { path } = v;
    if (path.turn) return null;
    for (const p of this.lanes) {
      if (p.road !== path.road || p.k !== path.k + side || p.n !== path.n) continue;
      const q = p.project(v.x, v.z);
      if (q.away < 5 && q.s > v.length / 2 && q.s < p.length - v.length / 2) return p;
    }
    return null;
  }

  private clear(v: Vehicle, lane: Path, rider: Readonly<Rider>): boolean {
    const { s } = lane.project(v.x, v.z);
    for (const { who, rear } of lane.users) {
      const middle = rear + who.length / 2;
      const gap = Math.abs(middle - s) - (who.length + v.length) / 2;
      const closing = middle > s ? v.speed - who.speed : who.speed - v.speed;
      if (gap < 3.5 + Math.max(0, closing) * 2.5) return false;
    }
    const q = lane.project(rider.position.x, rider.position.z);
    return !(Math.abs(q.d) < lane.width / 2 + 0.6 && q.away < 4 && q.s > s - v.length / 2 - 3 && q.s < s + v.length / 2 + 14);
  }

  private change(v: Vehicle, lane: Path): void {
    const q = lane.project(v.x, v.z);
    v.signal = lane.k > v.path.k ? 1 : -1;
    v.signalFor = 2.5;
    v.grant?.granted.delete(v);
    v.grant = null;
    v.path = lane;
    v.last = null;
    v.older = null;
    v.s = q.s;
    v.offset = q.d;
    v.aim = 0;
    v.plan = this.pickNext(v);
  }

  // --- moving ---

  private move(v: Vehicle, dt: number, rider: Readonly<Rider>): void {
    const old = { x: v.x, y: v.y, z: v.z, heading: v.heading, pitch: v.pitch, s: v.s, offset: v.offset, slip: v.slip, path: v.path, last: v.last, older: v.older, plan: v.plan, grant: v.grant };
    const before = v.speed;
    v.speed = Math.max(0, v.speed + v.accel * dt);
    const step = ((before + v.speed) / 2) * dt;
    if (dt > 0) v.nod += ((v.speed - before) / dt - v.nod) * Math.min(1, dt * 5);
    v.s += step;
    v.rolled += (v.speed * (v.away < CLOSE ? dt : Math.min(dt, 1 / 60))) / 2;
    const slide = clamp(v.aim - v.offset, -1, 1) * Math.min(1.5, v.speed * 0.28) * dt * 1.2;
    v.offset += slide;
    v.drift = dt > 0 ? slide / dt : 0;
    // Wheels turn a vehicle only as it rolls, so a stopped one keeps its angle.
    const lean = Math.atan2(v.drift, Math.max(v.speed, 3));
    v.slip += clamp(lean - v.slip, -SWING * step, SWING * step);

    while (v.s > v.path.length && v.plan) {
      v.s -= v.path.length;
      if (v.path.turn && v.path === v.grant) {
        v.path.granted.delete(v);
        v.grant = null;
      }
      v.older = v.last;
      v.last = v.path;
      v.path = v.plan;
      v.plan = this.pickNext(v);
    }
    this.pose(v);

    // Whatever happens above, never drive into the bike.
    if (v.away > 25 || (step < 1e-5 && Math.abs(slide) < 1e-6)) return;
    if (Math.abs(rider.position.y - v.y) > 3) return;
    const was = this.gapToBike(old, v, rider);
    const is = this.gapToBike(v, v, rider);
    if (is < 0.35 && is < was) {
      if (v.path !== old.path) {
        old.grant?.granted.add(v);
      }
      Object.assign(v, old);
      v.speed = 0;
      v.rolled -= step / 2;
      outline(v.x, v.z, v.heading, v.length, v.width, v.ring);
    }
  }

  /** Metres between a vehicle's side and the bike, less than nothing if they overlap. */
  private gapToBike(at: { x: number; z: number; heading: number }, size: { length: number; width: number }, rider: Readonly<Rider>): number {
    let least = Infinity;
    for (const on of [-0.1, BIKE.ahead, 1.2]) {
      const dx = rider.position.x + Math.sin(rider.heading) * on - at.x;
      const dz = rider.position.z - Math.cos(rider.heading) * on - at.z;
      const along = Math.abs(dx * Math.sin(at.heading) - dz * Math.cos(at.heading)) - size.length / 2;
      const across = Math.abs(dx * Math.cos(at.heading) + dz * Math.sin(at.heading)) - size.width / 2;
      const gap = Math.max(along, across) > 0 ? Math.hypot(Math.max(along, 0), Math.max(across, 0)) : Math.max(along, across);
      least = Math.min(least, gap - 0.3);
    }
    return least;
  }

  /** Where the body is with its middle `s` along. The spots of the axles stay in `a` and `b`. */
  private poseAt(v: Vehicle, s: number, out: Spot): void {
    const front = this.on(v, s + v.front, this.a);
    const rear = this.on(v, s - v.rear, this.b);
    const [dx, dz] = [front.x - rear.x, front.z - rear.z];
    const share = v.rear / (v.front + v.rear);
    out.x = rear.x + dx * share;
    out.z = rear.z + dz * share;
    out.y = rear.y + (front.y - rear.y) * share;
    out.heading = Math.atan2(dx, -dz);
  }

  private pose(v: Vehicle): void {
    this.poseAt(v, v.s, v);
    const { a: front, b: rear } = this;
    const { heading } = v;
    v.heading = heading + v.slip;
    v.pitch = Math.atan2(front.y - rear.y, v.front + v.rear);
    let turn = front.heading - heading;
    turn -= Math.round(turn / (Math.PI * 2)) * Math.PI * 2;
    v.steer = clamp((turn * 1.6 + v.slip * 2) / 0.5, -1, 1);
    outline(v.x, v.z, v.heading, v.length, v.width, v.ring);
  }

  private on(v: Vehicle, s: number, out: Spot): Spot {
    if (s < 0 && v.last) {
      const back = v.last.length + s;
      return back < 0 && v.older ? v.older.place(v.older.length + back, v.offset, out) : v.last.place(back, v.offset, out);
    }
    if (s > v.path.length && v.plan) {
      const on = s - v.path.length;
      const next = on > v.plan.length && v.plan.next.length === 1 ? this.net.paths.get(v.plan.next[0]!) : null;
      return next ? next.place(on - v.plan.length, v.offset, out) : v.plan.place(on, v.offset, out);
    }
    return v.path.place(s, v.offset, out);
  }

  /** If the rider is somehow held against a vehicle for long, let them through. */
  private freeRider(dt: number, rider: Readonly<Rider>): void {
    // A bike pushed against a vehicle still has some speed of its own, so go by how far it gets.
    const { x, z } = rider.position;
    const step = Math.hypot(x - this.riderWas.x, z - this.riderWas.z);
    this.riderWas = { x, z };
    const within = (gap: number): boolean => this.near.some((v) => v.away < 9 && this.gapToBike(v, v, rider) < gap);
    if (this.touching > 4) {
      if (!within(0.1)) this.touching = 0;
    } else if (step < 0.3 * dt && within(0.06)) this.touching += dt;
    else this.touching = Math.max(0, this.touching - dt * 2);
  }
}
