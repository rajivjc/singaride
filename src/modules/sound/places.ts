import { tileId, tileOrigin, worldToTile } from '../../world/grid.ts';
import type { World } from '../../core/module.ts';
import type { Tile } from '../../world/tilefile.ts';
import { KINDS, KIND_IDS, modelNames } from '../trees/catalogue.ts';
import type { StreetData } from '../street/catalogue.ts';

export interface Spot { x: number; y: number; z: number }
/** A shop that serves food or drinks. `open` fronts are louder than glazed ones. */
export interface Eatery extends Spot { open: boolean }
/** A pole with a green man. `start` and `street` are its place in the signal cycle. */
export interface Crossing extends Spot { start: number; street: 0 | 1 }

/** What a rider would hear from where they are. Shares are 0 to 1. */
export interface Around {
  /** Big trees close by. */
  green: number;
  /** Busy roads close by. */
  road: number;
  /** The nearest water, if any is within WATER_REACH. */
  water: (Spot & { away: number }) | null;
  trees: Spot[];
  eateries: (Eatery & { away: number })[];
  crossings: (Crossing & { away: number })[];
  fountain: (Spot & { away: number }) | null;
}

export const WATER_REACH = 80;
const TREE_REACH = 75;
const GREEN_REACH = 45;
const ROAD_REACH = 90;
const SHOP_REACH = 45;
export const CROSSING_REACH = 45;
export const FOUNTAIN_REACH = 60;

/** How busy a kind of road sounds. */
const BUSY: Record<string, number> = {
  motorway: 1, trunk: 1, primary: 0.85, secondary: 0.7, tertiary: 0.5, unclassified: 0.3, residential: 0.25,
};
const TALL = new Map(KIND_IDS.filter((k) => KINDS[k].height > 4).flatMap((k) => modelNames(k).map((name) => [name, KINDS[k].height])));
const EATING = new Set(['kopitiam', 'eatery', 'cafe', 'bar']);

/** Rows of `data.shops` in `shopfronts` tiles: x, y, z of the door, room and front. */
type ShopRow = [number, number, number, string, string];
interface Line { kind: string; class: string; level?: number; points: number[] }

interface TilePlaces {
  trees: Spot[];
  /** ax, az, bx, bz, busyness. */
  roads: number[];
  eateries: Eatery[];
  crossings: Crossing[];
}
const none = (): TilePlaces => ({ trees: [], roads: [], eateries: [], crossings: [] });

/** Metres from a point to a straight piece of road. */
export function toSegment(x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const [dx, dz] = [bx - ax, bz - az];
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(ax + dx * t - x, az + dz * t - z);
}

/** Collects from the loaded tiles whatever makes a sound. */
export class Places {
  private readonly tiles = new Map<string, TilePlaces>();
  private readonly fountains: readonly (readonly number[])[];

  constructor(fountains: readonly (readonly number[])[]) {
    this.fountains = fountains;
  }

  add(tile: Tile): void {
    const o = tileOrigin(tile.tx, tile.ty);
    const id = tileId(tile.tx, tile.ty);
    const places = this.tiles.get(id) ?? none();
    if (tile.layer === 'trees') {
      places.trees = [];
      for (const { model, transform: t } of tile.instances ?? []) {
        const height = TALL.get(model);
        if (!height) continue;
        // Birds and cicadas sit well up in the crown.
        for (let i = 0; i < t.length; i += 5) places.trees.push({ x: t[i]! + o.x, y: t[i + 1]! + height * t[i + 4]! * 0.7, z: t[i + 2]! + o.z });
      }
    } else if (tile.layer === 'ground') {
      places.roads = [];
      for (const line of (tile.data?.['lines'] ?? []) as Line[]) {
        const busy = line.kind === 'road' ? BUSY[line.class] : undefined;
        // Traffic in a tunnel can't be heard from above.
        if (!busy || (line.level ?? 0) < 0) continue;
        const p = line.points;
        for (let i = 3; i < p.length; i += 3) places.roads.push(p[i - 3]! + o.x, p[i - 1]! + o.z, p[i]! + o.x, p[i + 2]! + o.z, busy);
      }
    } else if (tile.layer === 'street') {
      const { signals = [] } = (tile.data ?? {}) as StreetData;
      places.crossings = signals.filter((s) => s[4] === 'walk').map(([x, y, z, , , start, street]) => ({ x: x + o.x, y, z: z + o.z, start, street }));
    } else if (tile.layer === 'shopfronts') {
      const shops = (tile.data?.['shops'] ?? []) as ShopRow[];
      places.eateries = shops.filter(([, , , room]) => EATING.has(room)).map(([x, y, z, , front]) => ({ x: x + o.x, y: y + 1.4, z: z + o.z, open: front === 'open' }));
    } else {
      return;
    }
    this.tiles.set(id, places);
  }

  remove(layer: string, tx: number, ty: number): void {
    const places = this.tiles.get(tileId(tx, ty));
    if (!places) return;
    if (layer === 'trees') places.trees = [];
    else if (layer === 'ground') places.roads = [];
    else if (layer === 'street') places.crossings = [];
    else if (layer === 'shopfronts') places.eateries = [];
  }

  around(x: number, y: number, z: number, world: Pick<World, 'groundAt'>): Around {
    const trees: Spot[] = [];
    const eateries: Around['eateries'] = [];
    const crossings: Around['crossings'] = [];
    let leafy = 0;
    let road = 0;
    for (const p of this.near(x, z, ROAD_REACH)) {
      for (const t of p.trees) {
        const away = Math.hypot(t.x - x, t.z - z);
        if (away > TREE_REACH) continue;
        trees.push(t);
        if (away < GREEN_REACH) leafy += 1 - away / GREEN_REACH;
      }
      for (let i = 0; i < p.roads.length; i += 5) {
        const away = toSegment(x, z, p.roads[i]!, p.roads[i + 1]!, p.roads[i + 2]!, p.roads[i + 3]!);
        if (away < ROAD_REACH) road = Math.max(road, p.roads[i + 4]! * (1 - away / ROAD_REACH) ** 1.5);
      }
      for (const s of p.eateries) {
        const away = Math.hypot(s.x - x, s.y - y, s.z - z);
        if (away < SHOP_REACH) eateries.push({ ...s, away });
      }
      for (const c of p.crossings) {
        const away = Math.hypot(c.x - x, c.y - y, c.z - z);
        if (away < CROSSING_REACH) crossings.push({ ...c, away });
      }
    }
    const nearest = (a: { away: number }, b: { away: number }): number => a.away - b.away;
    return {
      green: 1 - Math.exp(-leafy / 5),
      road,
      water: this.water(x, z, world),
      trees,
      eateries: eateries.sort(nearest),
      crossings: crossings.sort(nearest),
      fountain: this.fountain(x, y, z, world),
    };
  }

  private *near(x: number, z: number, reach: number): Generator<TilePlaces> {
    const a = worldToTile(x - reach, z + reach);
    const b = worldToTile(x + reach, z - reach);
    for (let tx = Math.min(a.tx, b.tx); tx <= Math.max(a.tx, b.tx); tx++) {
      for (let ty = Math.min(a.ty, b.ty); ty <= Math.max(a.ty, b.ty); ty++) {
        const places = this.tiles.get(tileId(tx, ty));
        if (places) yield places;
      }
    }
  }

  /** Looks for water in wider and wider rings. */
  private water(x: number, z: number, world: Pick<World, 'groundAt'>): Around['water'] {
    for (const away of [0, 4, 9, 15, 23, 33, 46, 62, WATER_REACH]) {
      const steps = away ? 16 : 1;
      let [sx, sz, y, n] = [0, 0, 0, 0];
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        const [px, pz] = [x + Math.cos(a) * away, z + Math.sin(a) * away];
        // Below everything, so that a bridge over the water doesn't hide it.
        const ground = world.groundAt(px, pz, -1000);
        if (ground?.surface.name !== 'water') continue;
        [sx, sz, y, n] = [sx + px, sz + pz, ground.height, n + 1];
      }
      if (n) return { x: sx / n, y, z: sz / n, away };
    }
    return null;
  }

  private fountain(x: number, y: number, z: number, world: Pick<World, 'groundAt'>): Around['fountain'] {
    let best: Around['fountain'] = null;
    for (const [fx, fz] of this.fountains) {
      const flat = Math.hypot(fx! - x, fz! - z);
      if (flat > FOUNTAIN_REACH || (best && flat > best.away)) continue;
      const height = world.groundAt(fx!, fz!, -1000)?.height;
      if (height === undefined) continue;
      best = { x: fx!, y: height + 0.5, z: fz!, away: Math.hypot(flat, height - y) };
    }
    return best;
  }
}
