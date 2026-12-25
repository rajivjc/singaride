import type { Quality } from '../../core/module.ts';
import { besideWall, openGround, shore, SOFT, type Ground } from './spots.ts';
import { Cats } from './cats.ts';
import type { Sight } from './draw.ts';
import { Fisher, Flock, type Household } from './flocks.ts';
import { homesIn, PLACED_HOMES, type Home } from './homes.ts';
import { Otters } from './otters.ts';
import type { Scene } from './scene.ts';

/** Metres from the rider at which a home wakes, and at which it is forgotten. */
const [WAKES, SLEEPS] = [95, 130];
/** Homes chosen by hand always wake. The others only while there are fewer animals about than this. */
export const CROWD = 45;

/** Finds the home's spot and wakes who lives there, or null if there is no room for them. Looks close by first, which is quick. */
export function wake(home: Home, world: Ground): Household | null {
  return settle(home, world, Math.min(4, home.reach)) ?? (home.reach > 4 ? settle(home, world, home.reach) : null);
}
function settle({ kind, x, z, seed, ...rest }: Home, world: Ground, reach: number): Household | null {
  const home = { kind, x, z, seed, ...rest };
  if (kind === 'cat') {
    const at = besideWall(world, x, z, reach, seed);
    return at && new Cats(home, at, world);
  }
  if (kind === 'otter' || kind === 'egret') {
    const at = shore(world, x, z, reach, seed);
    return at && (kind === 'otter' ? new Otters(home, at, world) : new Fisher(home, at));
  }
  const at = openGround(world, x, z, reach, seed, kind === 'pigeon' ? 1.6 : 1.2, kind === 'pigeon' ? undefined : SOFT);
  return at && new Flock(home, at, world);
}

/** Every home on the map, and the animals out near the rider. */
export class Life {
  private readonly placed = new Map<string, Home>(PLACED_HOMES.map((h) => [h.id, h]));
  private readonly tiles = new Map<string, Home[]>();
  private readonly out = new Map<string, { home: Home; group: Household }>();
  /** Homes without room, not to be tried again until something else loads near them. */
  private readonly barren = new Set<string>();
  private wait = 0;
  private settled = 0;
  private readonly quality: Pick<Quality, 'pick'>;

  constructor(quality: Pick<Quality, 'pick'>) {
    this.quality = quality;
  }

  addTile(tile: Parameters<typeof homesIn>[0]): void {
    this.settled = 0;
    this.barren.clear();
    if (tile.layer === 'ground') this.tiles.set(`${tile.tx}_${tile.ty}`, homesIn(tile));
  }
  removeTile(layer: string, tx: number, ty: number): void {
    if (layer === 'ground') this.tiles.delete(`${tx}_${ty}`);
  }
  clear(): void {
    this.out.clear();
    this.wait = 0;
  }
  get groups(): Household[] {
    return [...this.out.values()].map((o) => o.group);
  }
  list(into: Sight[]): void {
    for (const { group } of this.out.values()) for (const m of group.members) into.push(m);
  }

  /** A cat has come to say hello. */
  get visited(): boolean {
    for (const { group } of this.out.values()) if (group.members.some((m) => 'visiting' in m && m.visiting)) return true;
    return false;
  }

  update(dt: number, scene: Scene): void {
    this.settled += dt;
    this.wait -= dt;
    if (this.wait <= 0) this.look(scene);
    for (const { group } of this.out.values()) group.update(dt, scene);
  }

  /** Wakes at most one home at a time, so that no frame has much to do. */
  private look({ world, rider }: Scene): void {
    this.wait = 0.25;
    const away = (h: Home): number => Math.hypot(h.x - rider.x, h.z - rider.z);
    let count = 0;
    for (const [id, { home, group }] of this.out) {
      if (away(home) > SLEEPS) this.out.delete(id);
      else count += group.members.length;
    }
    // Buildings and street furniture may still be on their way.
    if (this.settled < 0.6) return;
    const most = this.quality.pick({ low: 14, medium: 28, high: CROWD });
    let best: Home | null = null;
    const consider = (h: Home, always: boolean): void => {
      if (this.out.has(h.id) || this.barren.has(h.id)) return;
      const d = away(h);
      if (d > WAKES || (!always && count + h.count > most) || (best && d >= away(best))) return;
      if (world.status(h.x, h.z) === 'ready') best = h;
    };
    for (const h of this.placed.values()) consider(h, true);
    for (const list of this.tiles.values()) for (const h of list) consider(h, false);
    if (!best) return;
    const home: Home = best;
    const group = wake(home, world);
    if (group) this.out.set(home.id, { home, group });
    else this.barren.add(home.id);
    this.wait = 0.03;
  }
}
