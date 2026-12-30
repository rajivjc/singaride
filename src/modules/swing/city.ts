import type { AppEvents } from '../../core/module.ts';
import { TILE_SIZE, parseTileId, tileId, tileOrigin } from '../../world/grid.ts';
import type { Tile } from '../../world/tilefile.ts';
import type { TiledWorld } from '../../world/world.ts';
import type { Perches } from './perches.ts';
import type { Solid } from './solid.ts';

/** Layers with something to hold on to. */
const LAYERS = ['buildings', 'tunnels', 'trees'] as const;
/** Tiles read at once. The ride's own ones share the way. */
const AT_ONCE = 4;
/** Metres around the otter within which every wall gets read. It takes more than ten seconds to get that far. */
const AHEAD = 450;

type Source = Pick<TiledWorld, 'loaded' | 'read'>;
interface Unread { layer: string; id: string; tx: number; ty: number; reading: boolean }

/**
 * Tells the walls and the perches what stands in the city, for as long as someone swings. New tiles come
 * as they load. The ones that were there before the otter are read again, the nearest first.
 */
export class City {
  private readonly unread = new Map<string, Unread>();
  private readonly world: Source;
  private readonly events: Pick<AppEvents, 'on'>;
  private readonly solid: Solid;
  private readonly perches: Perches;
  private stops: (() => void)[] = [];
  private abort: AbortController | null = null;

  constructor(world: Source, events: Pick<AppEvents, 'on'>, solid: Solid, perches: Perches) {
    this.world = world;
    this.events = events;
    this.solid = solid;
    this.perches = perches;
  }

  open(): void {
    if (this.abort) return;
    this.abort = new AbortController();
    this.stops = [
      this.events.on('tile-loaded', (tile) => this.add(tile)),
      this.events.on('tile-unloaded', ({ layer, tx, ty }) => {
        this.unread.delete(`${layer}/${tileId(tx, ty)}`);
        this.solid.remove(layer, tx, ty);
        this.perches.remove(layer, tx, ty);
      }),
    ];
    this.solid.more = (x, z) => void this.readOn(x, z);
    for (const layer of LAYERS) {
      for (const id of this.world.loaded(layer)) this.unread.set(`${layer}/${id}`, { layer, id, ...parseTileId(id), reading: false });
    }
  }

  /** Forgets everything, because it takes a lot of memory. */
  close(): void {
    this.abort?.abort();
    this.abort = null;
    for (const stop of this.stops) stop();
    this.stops = [];
    this.solid.more = null;
    this.unread.clear();
    this.solid.clear();
    this.perches.clear();
  }

  /** Goes on reading and sorting. Gives how many tiles within `near` metres are still missing. */
  prepare(x: number, z: number, near = Infinity): number {
    return this.solid.prepare(x, z, near === Infinity ? undefined : near) + this.readOn(x, z, near);
  }

  /**
   * Reads what is still missing within `near` metres, the nearest first, and gives how much that is. Goes on
   * for as long as someone swings (see `more` in solid.ts), or they fly right through what stood there before them.
   */
  readOn(x: number, z: number, near = AHEAD): number {
    if (this.unread.size === 0) return 0;
    const away = ({ tx, ty }: Unread): number => {
      const o = tileOrigin(tx, ty);
      return Math.hypot(Math.max(o.x - x, 0, x - o.x - TILE_SIZE), Math.max(o.z - z, 0, z - o.z - TILE_SIZE));
    };
    const missing = [...this.unread.values()].map((it) => ({ it, metres: away(it) })).sort((a, b) => a.metres - b.metres);
    const nearest = missing.filter(({ metres }) => metres < near);
    let free = AT_ONCE - missing.filter(({ it }) => it.reading).length;
    for (const { it } of nearest) {
      if (free <= 0) break;
      if (it.reading) continue;
      free--;
      void this.read(it);
    }
    return nearest.length;
  }

  private add(tile: Tile): void {
    this.solid.add(tile);
    this.perches.add(tile);
  }

  private async read(it: Unread): Promise<void> {
    const key = `${it.layer}/${it.id}`;
    it.reading = true;
    const { signal } = this.abort!;
    try {
      const tile = await this.world.read(it.layer, it.id, signal);
      // It may be out of reach by now, or back on the bike.
      if (this.unread.get(key) === it) this.add(tile);
    } catch (error) {
      if (signal.aborted) return;
      // One flies through what stands there until it is loaded again.
      console.warn(`${key} could not be read for swinging:`, error);
    }
    if (this.unread.get(key) === it) this.unread.delete(key);
  }
}
