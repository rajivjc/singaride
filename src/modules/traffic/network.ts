import { tileId, tileOrigin } from '../../world/grid.ts';
import type { Tile } from '../../world/tilefile.ts';
import { carLight, type Light, type SignalRow, type StreetData } from '../street/catalogue.ts';
import { KINDS, type PathRow, type TrafficData, type Turn } from './catalogue.ts';
import type { User, Vehicle } from './vehicle.ts';

export interface Spot { x: number; y: number; z: number; heading: number }
export interface Parked { x: number; z: number; heading: number; length: number; width: number }
interface Head { x: number; z: number; travel: number; start: number; street: 0 | 1 }

const wrap = (a: number): number => {
  const t = (a + Math.PI) % (Math.PI * 2);
  return (t < 0 ? t + Math.PI * 2 : t) - Math.PI;
};

/** One lane, or one way across a junction, in world metres. */
export class Path {
  readonly id: number;
  readonly turn: Turn;
  readonly road: number;
  readonly k: number;
  readonly n: number;
  readonly speed: number;
  readonly width: number;
  readonly bus: boolean;
  readonly rank: number;
  readonly next: readonly number[];
  readonly cross: readonly number[];
  readonly length: number;
  /** Distances along the path of its painted stop lines, then its end. */
  readonly stops: readonly number[];
  /** Bus stops: distance along, for the kerb lane only. */
  busStops: number[] = [];
  busStopsAt = -1;
  /** Everything on this path now, listed afresh every frame. `rear` is how far along its back is. */
  users: User[] = [];
  /** Who may cross now. */
  granted = new Set<Vehicle>();
  /** A circle round the whole path. */
  readonly middle: { x: number; z: number };
  readonly reach: number;
  private readonly p: Float32Array;
  private readonly at: Float32Array;
  private lights: { version: number; heads: (Head | null)[] } = { version: -1, heads: [] };

  constructor(row: PathRow, ox: number, oz: number) {
    this.id = row.id;
    this.turn = row.turn;
    this.road = row.road;
    this.k = row.k;
    this.n = row.n;
    this.speed = row.v;
    this.width = row.w;
    this.bus = row.bus === 1;
    this.rank = row.rank;
    this.next = row.next;
    this.cross = row.cross;
    this.p = Float32Array.from(row.p, (v, i) => (i % 3 === 0 ? v + ox : i % 3 === 2 ? v + oz : v));
    this.at = new Float32Array(row.p.length / 3);
    for (let i = 1; i < this.at.length; i++) {
      const j = i * 3;
      this.at[i] = this.at[i - 1]! + Math.hypot(this.p[j]! - this.p[j - 3]!, this.p[j + 2]! - this.p[j - 1]!);
    }
    this.length = Math.max(0.01, this.at[this.at.length - 1]!);
    this.stops = [...row.stops, this.length];
    const last = this.p.length - 3;
    this.middle = { x: (this.p[0]! + this.p[last]!) / 2, z: (this.p[2]! + this.p[last + 2]!) / 2 };
    let reach = 0;
    for (let i = 0; i <= last; i += 3) reach = Math.max(reach, Math.hypot(this.p[i]! - this.middle.x, this.p[i + 2]! - this.middle.z));
    this.reach = reach;
  }

  /** Where a point `s` along and `d` to the right is. Runs straight on past either end. */
  place(s: number, d: number, out: Spot): Spot {
    const { at, p } = this;
    let lo = 0;
    let hi = at.length - 2;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (at[mid]! <= s) lo = mid;
      else hi = mid - 1;
    }
    const i = lo * 3;
    const l = at[lo + 1]! - at[lo]! || 1e-6;
    const t = (s - at[lo]!) / l;
    const [dx, dz] = [(p[i + 3]! - p[i]!) / l, (p[i + 5]! - p[i + 2]!) / l];
    out.x = p[i]! + dx * l * t - dz * d;
    out.z = p[i + 2]! + dz * l * t + dx * d;
    out.y = p[i + 1]! + (p[i + 4]! - p[i + 1]!) * Math.max(-0.5, Math.min(1.5, t));
    out.heading = Math.atan2(dx, -dz);
    return out;
  }

  /** The nearest place on the path to a point: how far along, how far right, how far away. */
  project(x: number, z: number): { s: number; d: number; away: number } {
    const { at, p } = this;
    let best = Infinity;
    let s = 0;
    let d = 0;
    for (let i = 0; i + 1 < at.length; i++) {
      const j = i * 3;
      const [ax, az] = [p[j]!, p[j + 2]!];
      const [bx, bz] = [p[j + 3]! - ax, p[j + 5]! - az];
      const l = at[i + 1]! - at[i]! || 1e-6;
      const t = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / (l * l)));
      const [ex, ez] = [x - ax - bx * t, z - az - bz * t];
      const away = ex * ex + ez * ez;
      if (away < best) {
        best = away;
        s = at[i]! + t * l;
        d = (ez * bx - ex * bz) / l;
      }
    }
    return { s, d, away: Math.sqrt(best) };
  }

  /** The signal head for one of `stops`, or null. */
  head(stop: number, net: Network): Head | null {
    if (this.lights.version !== net.streetVersion) {
      this.lights = { version: net.streetVersion, heads: this.stops.map((s, i) => net.headFor(this, s, i === this.stops.length - 1)) };
    }
    return this.lights.heads[stop] ?? null;
  }
}

const CELL = 32;

/** The loaded lanes, and the lights and bus stops beside them. */
export class Network {
  readonly paths = new Map<number, Path>();
  /** Which paths lead to each path. */
  readonly before = new Map<number, Path[]>();
  streetVersion = 0;
  /** Goes up when lanes come or go. */
  version = 0;
  private tiles = new Map<string, Path[]>();
  private parked = new Map<string, Parked[]>();
  private streets = new Map<string, { heads: Head[]; stops: { x: number; z: number; heading: number }[] }>();
  private heads = new Map<string, Head[]>();

  addLanes(tile: Tile): void {
    const o = tileOrigin(tile.tx, tile.ty);
    const rows = ((tile.data ?? {}) as TrafficData).paths ?? [];
    const list = rows.map((r) => new Path(r, o.x, o.z));
    for (const p of list) {
      this.paths.set(p.id, p);
      for (const n of p.next) {
        const from = this.before.get(n);
        if (from) from.push(p);
        else this.before.set(n, [p]);
      }
    }
    this.tiles.set(tileId(tile.tx, tile.ty), list);
    const parked = ((tile.data ?? {}) as TrafficData).parked ?? [];
    this.parked.set(tileId(tile.tx, tile.ty), parked.map(([x, , z, heading, kind]) => {
      const { length, width } = KINDS[kind === 'bike' ? 'motorbike' : kind];
      return { x: x + o.x, z: z + o.z, heading, length, width };
    }));
    this.version++;
  }

  removeLanes(id: string): void {
    for (const p of this.tiles.get(id) ?? []) {
      this.paths.delete(p.id);
      for (const n of p.next) {
        const rest = (this.before.get(n) ?? []).filter((q) => q !== p);
        if (rest.length) this.before.set(n, rest);
        else this.before.delete(n);
      }
    }
    this.tiles.delete(id);
    this.parked.delete(id);
    this.version++;
  }

  /** Vehicles parked within `reach` metres. */
  parkedNear(x: number, z: number, reach: number): Parked[] {
    return [...this.parked.values()].flatMap((list) => list.filter((p) => Math.hypot(p.x - x, p.z - z) < reach));
  }

  addStreet(tile: Tile): void {
    const o = tileOrigin(tile.tx, tile.ty);
    const { signals = [], stops = [] } = (tile.data ?? {}) as StreetData;
    this.streets.set(tileId(tile.tx, tile.ty), {
      heads: signals.filter((r: SignalRow) => r[4] !== 'walk').map((r) => ({ x: r[0] + o.x, z: r[2] + o.z, travel: -r[3], start: r[5], street: r[6] })),
      stops: stops.map((r) => ({ x: r[0] + o.x, z: r[2] + o.z, heading: r[3] })),
    });
    this.sortHeads();
  }

  removeStreet(id: string): void {
    if (this.streets.delete(id)) this.sortHeads();
  }

  private sortHeads(): void {
    this.heads.clear();
    this.streetVersion++;
    for (const { heads } of this.streets.values()) {
      for (const h of heads) {
        const key = `${Math.floor(h.x / CELL)},${Math.floor(h.z / CELL)}`;
        const list = this.heads.get(key);
        if (list) list.push(h);
        else this.heads.set(key, [h]);
      }
    }
  }

  /** Finds the light that faces drivers waiting `s` along a lane. */
  headFor(path: Path, s: number, atEnd: boolean): Head | null {
    const spot = path.place(Math.max(0, s - 1), 0, { x: 0, y: 0, z: 0, heading: 0 });
    const [fx, fz] = [Math.sin(spot.heading), -Math.cos(spot.heading)];
    const reach = atEnd ? 40 : 18;
    let best: Head | null = null;
    let score = Infinity;
    for (let cx = Math.floor((spot.x - reach) / CELL); cx <= Math.floor((spot.x + reach) / CELL); cx++) {
      for (let cz = Math.floor((spot.z - reach) / CELL); cz <= Math.floor((spot.z + reach) / CELL); cz++) {
        for (const h of this.heads.get(`${cx},${cz}`) ?? []) {
          const [dx, dz] = [h.x - spot.x, h.z - spot.z];
          const ahead = dx * fx + dz * fz;
          const aside = Math.abs(dz * fx - dx * fz);
          if (ahead < -3 || ahead > reach || aside > 15 || Math.abs(wrap(h.travel - spot.heading)) > 0.55) continue;
          const v = Math.abs(ahead - 1) + aside * 0.6;
          if (v < score) [best, score] = [h, v];
        }
      }
    }
    return best;
  }

  light(path: Path, stop: number, now: number): Light | null {
    const h = path.head(stop, this);
    return h && carLight(h.start, h.street, now);
  }

  busStopsOn(path: Path): number[] {
    if (path.busStopsAt === this.streetVersion) return path.busStops;
    path.busStopsAt = this.streetVersion;
    path.busStops = [];
    if (path.turn || path.k > 0 || path.length < 20) return path.busStops;
    const spot = { x: 0, y: 0, z: 0, heading: 0 };
    for (const { stops } of this.streets.values()) {
      for (const b of stops) {
        const q = path.project(b.x, b.z);
        if (q.away > 8 || q.d > 0 || q.s < 14 || q.s > path.length - 8) continue;
        if (Math.abs(wrap(path.place(q.s, 0, spot).heading - b.heading)) < 0.7) path.busStops.push(q.s);
      }
    }
    return path.busStops.sort((a, b) => a - b);
  }
}
