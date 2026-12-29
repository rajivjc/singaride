import type { Spot } from '../traffic/network.ts';

/** A way along the streets, as in buses.json. Lengths are decimetres, to keep the file small. */
export interface BusRoute {
  /** x, y and z of each point. */
  p: number[];
  /** Metres along at which it stops for passengers. */
  stops: number[];
}

/** Metres and seconds: how fast it goes and in bends, how it gets going and slows down, how long the doors stay open. */
const DRIVE = { fast: 13.5, bend: 2.2, push: 1.3, brake: 1.7, doors: 4 };
/** Metres between two looks at how tight the way ahead is. */
const LOOK = 4;

/** One bus on its way. It keeps to the streets and stops at its stops. Knows nothing about drawing. */
export class Bus {
  /** Metres along. */
  s = 0;
  speed = 0;
  accel = 0;
  /** Seconds that the doors stay open. */
  dwell = 0;
  readonly length: number;
  private readonly p: Float64Array;
  private readonly at: Float64Array;
  /** The most it may do in each stretch, for the bends. */
  private readonly most: Float32Array;
  private readonly stops: readonly number[];
  private next = 0;

  constructor(route: BusRoute, from = 0) {
    this.p = Float64Array.from(route.p, (v) => v / 10);
    this.at = new Float64Array(this.p.length / 3);
    for (let i = 1; i < this.at.length; i++) this.at[i] = this.at[i - 1]! + Math.hypot(this.p[i * 3]! - this.p[i * 3 - 3]!, this.p[i * 3 + 2]! - this.p[i * 3 - 1]!);
    this.length = this.at.at(-1)!;
    this.most = new Float32Array(Math.ceil(this.length / LOOK) + 1);
    const [a, b] = [spot(), spot()];
    for (let i = 0; i < this.most.length; i++) {
      this.place(i * LOOK - 6, a);
      this.place(i * LOOK + 6, b);
      const turn = Math.abs(Math.atan2(Math.sin(b.heading - a.heading), Math.cos(b.heading - a.heading)));
      this.most[i] = Math.min(DRIVE.fast, Math.max(3.5, Math.sqrt(DRIVE.bend * (12 / Math.max(turn, 0.01)))));
    }
    // It brakes before the bend, not in it.
    for (let i = this.most.length - 2; i >= 0; i--) this.most[i] = Math.min(this.most[i]!, Math.sqrt(this.most[i + 1]! ** 2 + 2 * DRIVE.brake * LOOK));
    this.stops = route.stops;
    this.s = from;
    while (this.next < this.stops.length && this.stops[this.next]! <= from + 5) this.next++;
  }

  get done(): boolean {
    return this.s >= this.length - 0.5;
  }

  /** `room` is how many metres are free ahead. */
  update(dt: number, room = Infinity): void {
    if (this.dwell > 0) {
      this.dwell -= dt;
      this.speed = this.accel = 0;
      return;
    }
    if (this.done) {
      this.speed = this.accel = 0;
      return;
    }
    const stop = this.stops[this.next] ?? this.length;
    const free = Math.min(stop - this.s, room);
    const wanted = Math.min(this.most[Math.min(this.most.length - 1, Math.floor(this.s / LOOK))]!, Math.sqrt(2 * DRIVE.brake * Math.max(0, free)));
    const before = this.speed;
    this.speed = wanted < before ? Math.max(wanted, before - DRIVE.brake * 2.5 * dt) : Math.min(Math.max(wanted, 0), before + DRIVE.push * dt);
    // The last few centimetres would take for ever.
    if (free === stop - this.s) this.speed = Math.max(0.4, this.speed);
    this.accel = dt > 0 ? (this.speed - before) / dt : 0;
    this.s = Math.min(this.length, this.s + Math.min(this.speed * dt, Math.max(0, free)));
    if (stop - this.s < 0.3 && this.next < this.stops.length) {
      this.next++;
      this.dwell = DRIVE.doors;
    }
  }

  /** Seconds it still needs, if nothing holds it up. */
  time(): number {
    const { s, speed, dwell, next, accel } = this;
    let seconds = 0;
    while (!this.done && seconds < 3600) {
      this.update(0.1);
      seconds += 0.1;
    }
    Object.assign(this, { s, speed, dwell, next, accel });
    return seconds;
  }

  /** Where a point `s` metres along is. */
  place(s: number, out: Spot): Spot {
    const { at, p } = this;
    let [lo, hi] = [0, at.length - 2];
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (at[mid]! <= s) lo = mid;
      else hi = mid - 1;
    }
    const i = lo * 3;
    const l = at[lo + 1]! - at[lo]! || 1e-6;
    const t = Math.min(1, Math.max(0, (s - at[lo]!) / l));
    const [dx, dy, dz] = [p[i + 3]! - p[i]!, p[i + 4]! - p[i + 1]!, p[i + 5]! - p[i + 2]!];
    out.x = p[i]! + dx * t;
    out.y = p[i + 1]! + dy * t;
    out.z = p[i + 2]! + dz * t;
    out.heading = Math.atan2(dx, -dz);
    return out;
  }
}

export const spot = (): Spot => ({ x: 0, y: 0, z: 0, heading: 0 });
