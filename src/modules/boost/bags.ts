import { tileId, tileOrigin } from '../../world/grid.ts';
import type { Tile } from '../../world/tilefile.ts';
import type { TrafficData } from '../traffic/catalogue.ts';
import type { Who } from '../play/hub.ts';

/** For the bike `y` is the road below it, for the otter it is the middle of the ring. */
export interface Bag { x: number; y: number; z: number; /** The app's clock, in seconds, from which it is there again. */ back: number; /** Which way its street goes, in radians clockwise from north. Without it, it turns round. */ heading?: number }
/** A few bags one behind the other over the middle of a street, for the otter. */
export interface Row { bags: Bag[]; /** The lowest that it may come. */ least: number }
/** Places that somebody has flown by, one after the other. */
export type Way = readonly Readonly<{ x: number; y: number; z: number }>[];

/** In each tile, and metres between two of them. */
const MOST = 2;
const APART = 110;
/** Metres. A shorter lane is part of a junction. */
const SHORTEST = 40;
/** From this rank on it is an expressway, where nobody cycles. */
const EXPRESSWAY = 8;
/** Seconds until a bag that was taken hangs there again. */
const AGAIN = 40;
/** Seconds after a row's first bag in which no other row hangs anywhere, or the otter would have the boost nearly all the time. */
export const PAUSE = 18;
/** Metres to the side within which it counts, and how far above and below. */
const REACH: Record<Who, { aside: number; above: number; below: number }> = { bike: { aside: 3, above: 4, below: 3 }, otter: { aside: 9, above: 11, below: 11 } };
/** The otter's rows in each tile: how many, metres between two of them, bags in each, and metres between those. */
const ROWS = { most: 3, apart: 90, bags: 3, gap: 16 };
/** Metres between two rows along a way, such as the mynah's. */
const ON_WAY = 130;
/** The least cosine between the two ends of a row, or its street is too bent for it. */
const STRAIGHT = 0.98;
/** Lanes that go the same way or the other way within so many metres are the same street. */
const STREET = 24;
/**
 * A swing between towers goes up and down by a hundred metres, so a row comes to the height that the otter
 * swings at, on the average of the last few seconds, and stays there once it is this close, in metres.
 */
const LEVEL = { stays: 65, least: 10, most: 210, average: 2.5, comes: 1.2 };
/** Seconds in which one grows that is there again. */
const GROWS = 0.6;
/** Metres a second. Nobody gets one by standing still. */
const MOVES = 1.5;

/** Mixes the bits of a lane's number, so that the choice looks like chance and is the same for everybody. */
function mix(n: number): number {
  let v = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
  v = Math.imul(v ^ (v >>> 12), 0x297a2d39);
  return (v ^ (v >>> 15)) >>> 0;
}

function lengthOf(p: readonly number[]): number {
  let sum = 0;
  for (let i = 3; i < p.length; i += 3) sum += Math.hypot(p[i]! - p[i - 3]!, p[i + 2]! - p[i - 1]!);
  return sum;
}

/** The point so many metres along a lane, and which way it goes there. */
function along(p: readonly number[], metres: number): { x: number; y: number; z: number; fx: number; fz: number } {
  let rest = metres;
  let i = 3;
  const step = (): number => Math.hypot(p[i]! - p[i - 3]!, p[i + 2]! - p[i - 1]!);
  for (; i < p.length - 3 && rest > step(); i += 3) rest -= step();
  const long = step() || 1;
  const [x, y, z] = [0, 1, 2].map((k) => p[i - 3 + k]! + ((p[i + k]! - p[i - 3 + k]!) * rest) / long) as [number, number, number];
  return { x, y, z, fx: (p[i]! - p[i - 3]!) / long, fz: (p[i + 2]! - p[i - 1]!) / long };
}

/** The bike's bags in a tile: over the lane at the kerb, half-way along. */
export function bagsOf(tile: Tile): Bag[] {
  const o = tileOrigin(tile.tx, tile.ty);
  const bags: Bag[] = [];
  const lanes = (((tile.data ?? {}) as TrafficData).paths ?? []).filter((p) => p.turn === '' && p.k === 0 && p.rank < EXPRESSWAY);
  for (const { p } of lanes.sort((a, b) => mix(a.id) - mix(b.id))) {
    const length = lengthOf(p);
    if (length < SHORTEST) continue;
    const { x, y, z } = along(p, length / 2);
    // Down in a tunnel nobody sees it.
    if (y < 0) continue;
    const bag = { x: x + o.x, y, z: z + o.z, back: 0 };
    if (bags.some((other) => Math.hypot(other.x - bag.x, other.z - bag.z) < APART)) continue;
    bags.push(bag);
    if (bags.length === MOST) break;
  }
  return bags;
}

/** Rows for the otter: over the middle of the street, where a string leads between two walls. */
export function rowsOf(tile: Tile): Row[] {
  const o = tileOrigin(tile.tx, tile.ty);
  const paths = (((tile.data ?? {}) as TrafficData).paths ?? []).filter((p) => p.turn === '' && p.rank < EXPRESSWAY);
  const rows: Row[] = [];
  const half = ((ROWS.bags - 1) / 2) * ROWS.gap;
  for (const { p } of paths.filter(({ k }) => k === 0).sort((a, b) => mix(b.id) - mix(a.id))) {
    const middle = lengthOf(p) / 2;
    if (middle < half + 4) continue;
    const [from, mid, to] = [along(p, middle - half), along(p, middle), along(p, middle + half)];
    if (mid.y < 0 || from.fx * to.fx + from.fz * to.fz < STRAIGHT) continue;
    const { fx, fz } = mid;
    // The middle of all the lanes that pass here, whichever way they go.
    let [least, most] = [0, 0];
    for (const { p: q } of paths) {
      for (let i = 3; i < q.length; i += 3) {
        const [ax, az, bx, bz] = [q[i - 3]! - mid.x, q[i - 1]! - mid.z, q[i]! - mid.x, q[i + 2]! - mid.z];
        const [a, b] = [ax * fx + az * fz, bx * fx + bz * fz];
        if (a * b > 0 || a === b || Math.abs(b - a) < 0.9 * Math.hypot(bx - ax, bz - az)) continue;
        const t = a / (a - b);
        const aside = (az + (bz - az) * t) * fx - (ax + (bx - ax) * t) * fz;
        if (Math.abs(aside) > STREET || Math.abs(q[i - 2]! - mid.y) > 3) continue;
        [least, most] = [Math.min(least, aside), Math.max(most, aside)];
      }
    }
    const aside = (least + most) / 2;
    const [x, z] = [mid.x + o.x - fz * aside, mid.z + o.z + fx * aside];
    if (rows.some(({ bags }) => Math.hypot(bags[1]!.x - x, bags[1]!.z - z) < ROWS.apart)) continue;
    rows.push({
      least: mid.y + LEVEL.least,
      bags: Array.from({ length: ROWS.bags }, (_, i) => {
        const d = i * ROWS.gap - half;
        return { x: x + fx * d, y: mid.y + LEVEL.least, z: z + fz * d, back: 0, heading: Math.atan2(fx, -fz) };
      }),
    });
    if (rows.length === ROWS.most) break;
  }
  return rows;
}

/** Rows along a way that goes round and round. Nobody else flew there through a wall. */
export function rowsAlong(way: Way): Row[] {
  const p = [...way, way[0]!].flatMap(({ x, y, z }) => [x, y, z]);
  const long = lengthOf(p);
  const many = Math.floor(long / ON_WAY);
  return Array.from({ length: many }, (_, i) => {
    const middle = ((i + 0.5) * long) / many;
    const bags = Array.from({ length: ROWS.bags }, (_, k): Bag => {
      const { x, y, z, fx, fz } = along(p, middle + (k - (ROWS.bags - 1) / 2) * ROWS.gap);
      return { x, y, z, back: 0, heading: Math.atan2(fx, -fz) };
    });
    return { bags, least: Math.max(...bags.map(({ y }) => y)) };
  });
}

/** The bags of all the streets that are loaded. */
export class Bags {
  private readonly tiles = new Map<string, { bike: Bag[]; otter: Row[] }>();
  /** Taken ones, so that leaving a tile and coming back doesn't fill it up again. */
  private readonly taken = new Map<string, number>();
  /** How high the otter was in the last few seconds. */
  private level: number | null = null;
  now = 0;
  /** In place of the streets' rows, while there is one. */
  private onWay: { way: Way; rows: Row[] } | null = null;
  /** The row that the otter is in, and from when on there are others again. */
  private row: Row | null = null;
  private others = 0;

  add(tile: Tile): void {
    const made = { bike: bagsOf(tile), otter: rowsOf(tile) };
    for (const bag of [...made.bike, ...made.otter.flatMap(({ bags }) => bags)]) bag.back = this.taken.get(this.keyOf(bag)) ?? 0;
    this.tiles.set(tileId(tile.tx, tile.ty), made);
  }

  remove(tx: number, ty: number): void {
    this.tiles.delete(tileId(tx, ty));
  }

  /** Those that hang there now. */
  *hanging(who: Who): Generator<Bag> {
    if (who === 'otter') {
      for (const row of this.rows()) {
        if (this.others > this.now && row !== this.row) continue;
        for (const bag of row.bags) if (bag.back <= this.now) yield bag;
      }
    } else for (const { bike } of this.tiles.values()) {
      for (const bag of bike) if (bag.back <= this.now) yield bag;
    }
  }

  private *rows(): Generator<Row> {
    if (this.onWay) yield* this.onWay.rows;
    else for (const { otter } of this.tiles.values()) yield* otter;
  }

  /** Has the otter's rows hang along this way and nowhere else, or over the streets again. */
  along(way: Way | null): void {
    if (way === (this.onWay?.way ?? null)) return;
    this.onWay = way && { way, rows: rowsAlong(way) };
    this.others = 0;
    this.forget();
  }

  /** Has the rows further away come to the height that the otter swings at. */
  follow(dt: number, x: number, y: number, z: number): void {
    // After a jump to somewhere else it starts afresh.
    const fresh = this.level === null || Math.abs(this.level - y) > 150;
    this.level = fresh ? y : this.level! + (y - this.level!) * (1 - Math.exp(-dt / LEVEL.average));
    const comes = 1 - Math.exp(-LEVEL.comes * dt);
    for (const { least, bags } of this.rows()) {
      if (!fresh && bags.some((bag) => Math.hypot(bag.x - x, bag.z - z) < LEVEL.stays)) continue;
      const to = least + Math.min(LEVEL.most, Math.max(0, this.level! - least));
      for (const bag of bags) bag.y += (to - bag.y) * (fresh ? 1 : comes);
    }
  }

  /** The closest one ahead of the otter. */
  next(x: number, y: number, z: number, vx: number, vz: number): Bag | null {
    let best: Bag | null = null;
    let least = LEVEL.stays;
    for (const bag of this.hanging('otter')) {
      const [dx, dz] = [bag.x - x, bag.z - z];
      const far = Math.hypot(dx, bag.y - y, dz);
      if (far >= least || dx * vx + dz * vz <= 0) continue;
      least = far;
      best = bag;
    }
    return best;
  }

  private pause(bag: Bag): void {
    this.others = this.now + PAUSE;
    for (const row of this.rows()) if (row.bags.includes(bag)) this.row = row;
  }

  /** From 0 to 1: they grow when they come back, instead of popping up. */
  grown({ back }: Bag): number {
    return Math.min(1, (this.now - Math.max(back, this.others > this.now ? 0 : this.others)) / GROWS + 0.01);
  }

  /** The otter is somewhere else now, or not out. */
  forget(): void {
    this.level = null;
  }

  /** Whether somebody at a point has just got one. */
  take(who: Who, x: number, y: number, z: number, speed: number): boolean {
    if (speed < MOVES) return false;
    const { aside, above, below } = REACH[who];
    for (const bag of this.hanging(who)) {
      if (Math.hypot(bag.x - x, bag.z - z) > aside || y < bag.y - below || y > bag.y + above) continue;
      bag.back = this.now + AGAIN;
      this.taken.set(this.keyOf(bag), bag.back);
      if (who === 'otter' && this.others <= this.now) this.pause(bag);
      return true;
    }
    return false;
  }

  private keyOf({ x, z }: Bag): string {
    return `${Math.round(x)},${Math.round(z)}`;
  }
}
