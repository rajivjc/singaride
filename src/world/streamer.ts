import { Refused } from '../core/download.ts';
import type { LayerSpec } from '../core/module.ts';
import { TILE_SIZE, inGrid, parseTileId, tileId, tileOrigin, worldToTile } from './grid.ts';
import { sees, type Look } from './look.ts';
import type { Source } from './packs.ts';
import { TILE_VERSION, type LayerIndex, type Tile } from './tilefile.ts';

/**
 * Kilobytes downloading at once. Modern hosts answer many requests at once, so more of them hide the
 * time each one takes to get there. But on a slow connection they share it, and none is there soon.
 */
const FEWEST_KB = 300;
/** On a fast connection there may be as many as arrive in this part of a second, up to a limit. */
const AHEAD = 0.6;
const MOST_KB = 1500;
/** There may always be this many, so that one large download doesn't hold up all the others. */
const FEWEST = 6;
/** Milliseconds over which the speed of the connection is measured. */
const MEASURE = 500;
/** What is left of the speed after a time in which less arrived. Downloads end in bursts. */
const FADE = 0.8;
/** A tile whose size isn't known counts as this many. */
const USUAL_KB = 25;
/** Times that, where frames take half a second. */
const MOST_AT_ONCE = 4;
const MAX_TRIES = 3;
/** Tiles are kept until this much further out, so riding along an edge doesn't reload them. */
const KEEP_MARGIN = 128;
/** A layer that is loaded no further out than this holds small things. */
const SMALL = 400;
/** Metres to move before looking for new tiles again. */
const LOOK_AGAIN = 2;
/** At the same distance this layer goes first, because the ride starts when the ground is there. */
const FIRST = 'ground';
/** Metres. What `early` names and what is in the first view comes after everything that is nearer than this. */
const EARLY = 60;
/** Metres. Behind someone who looks at the first view, too, this much is there when they turn round. */
const BEHIND = 120;
/** On a slow computer frames are long and few, so this share of them goes to new tiles, up to so many milliseconds. */
const SHARE = 0.1;
const MOST = 60;
/** Milliseconds for them while nobody sees the view. Short enough for the page to answer a press in between. */
const UNSEEN = 100;

export type TileStatus = 'ready' | 'loading' | 'failed' | 'empty';

interface Entry {
  layer: string;
  tx: number;
  ty: number;
  state: 'waiting' | 'fetching' | 'fetched' | 'ready' | 'failed';
  distance: number;
  /** In the first view. */
  seen: boolean;
  tries: number;
  retryAt: number;
  tile?: Tile;
  abort?: AbortController;
}

export interface StreamerOptions {
  fetchIndex(layer: string): Promise<LayerIndex>;
  fetchTile(layer: string, id: string, signal: AbortSignal): Promise<Tile>;
  /** Which download a tile comes in. Tiles that share one count as one. */
  sourceOf?(layer: string, id: string): Source;
  /** Puts a tile into the scene. */
  onLoad(tile: Tile): void;
  onUnload(layer: string, tx: number, ty: number): void;
  /** Milliseconds a frame may spend in `onLoad`, or more if frames are long. At least one tile always goes in. */
  budget?: number;
  now?(): number;
}

/** Distance from a point to the nearest edge of a tile, or 0 inside it. */
export function distanceToTile(x: number, z: number, tx: number, ty: number): number {
  const o = tileOrigin(tx, ty);
  const dx = Math.max(o.x - x, 0, x - (o.x + TILE_SIZE));
  const dz = Math.max(o.z - z, 0, z - (o.z + TILE_SIZE));
  return Math.hypot(dx, dz);
}

/** Decides which tiles to load and unload as the rider moves. */
export class Streamer {
  private layers = new Map<string, { radius: number; tiles: Set<string>; index: LayerIndex }>();
  private entries = new Map<string, Entry>();
  private options: Required<StreamerOptions>;
  /** Layers of small things are loaded this much of their radius out. Less on slower computers. */
  smallReach = 1;
  /** Something hides the view, so smooth frames don't matter. */
  unseen = false;
  /**
   * Tiles, as "layer/id", that don't wait for their turn once the closest surroundings are there: what
   * the first view looks at from far away. Streets in between would come long before it.
   */
  early: ReadonlySet<string> = new Set();
  private looks: readonly Look[] = [];
  /** Metres at which a layer is too small to see. */
  private lost: Readonly<Record<string, number>> = {};
  /** When tiles were last put in, and the milliseconds since the time before. */
  private builtAt = Infinity;
  private frame = 0;
  /** How many kilobytes may be downloading now, and how many were after the last frame. */
  private atOnce = FEWEST_KB;
  private asked = 0;
  /** What was downloading after the last frame, by address. */
  private running = new Map<string, number>();
  /** Kilobytes a second lately, and what has arrived since it was last worked out. */
  private speed = 0;
  private arrived = { kB: 0, since: 0 };
  /** Where new tiles were last looked for, and with what. */
  private looked = { x: Infinity, z: 0, layers: 0, smallReach: 0 };

  constructor(options: StreamerOptions) {
    this.options = { budget: 4, now: () => performance.now(), sourceOf: (layer, id) => ({ url: `${layer}/${id}` }), ...options };
  }

  /** Reads which tiles a layer has. A layer that is missing or broken is left out. */
  async addLayer({ name, radius }: LayerSpec): Promise<void> {
    try {
      const index = await this.options.fetchIndex(name);
      if (index.version !== TILE_VERSION) {
        throw new Error(`tiles are version ${index.version}, expected ${TILE_VERSION}`);
      }
      this.layers.set(name, { radius, tiles: new Set(index.tiles), index });
    } catch (error) {
      console.warn(`Layer "${name}" is unavailable:`, error);
    }
  }

  get indexes(): LayerIndex[] {
    return [...this.layers.values()].map((l) => l.index);
  }

  get counts(): { ready: number; pending: number; failed: number } {
    const out = { ready: 0, pending: 0, failed: 0 };
    for (const e of this.entries.values()) {
      if (e.state === 'ready') out.ready++;
      else if (e.state === 'failed') out.failed++;
      else out.pending++;
    }
    return out;
  }

  status(layer: string, x: number, z: number): TileStatus {
    const { tx, ty } = worldToTile(x, z);
    const id = tileId(tx, ty);
    if (!this.layers.get(layer)?.tiles.has(id)) return 'empty';
    const state = this.entries.get(`${layer}/${id}`)?.state;
    return state === 'ready' || state === 'failed' ? state : 'loading';
  }

  /** Whether the tiles within `reach` of a place have loaded, as far as they can be and will be from there. */
  settled(x: number, z: number, reach: number): boolean {
    return [...this.layers.keys()].every((layer) => [-reach, reach].every((dx) => [-reach, reach].every((dz) => {
      const { tx, ty } = worldToTile(x + dx, z + dz);
      // Small things are not loaded that far out on slower computers, and would be waited for without end.
      return distanceToTile(x, z, tx, ty) > this.radiusOf(layer) - LOOK_AGAIN || this.status(layer, x + dx, z + dz) !== 'loading';
    })));
  }

  /**
   * Someone looks from here first, so what they see comes before the rest. `lost` says from how many metres on
   * a layer is too small to be missed. Call it with no looks once the ride goes on.
   */
  lookFirst(looks: readonly Look[], lost: Readonly<Record<string, number>> = {}): void {
    this.looks = looks;
    this.lost = lost;
    for (const e of this.entries.values()) e.seen = this.inFirstView(e);
  }

  private inFirstView({ layer, tx, ty }: Pick<Entry, 'layer' | 'tx' | 'ty'>): boolean {
    return this.looks.some((look) => {
      const away = distanceToTile(look.x, look.z, tx, ty);
      return away <= BEHIND || (away < (this.lost[layer] ?? Infinity) && sees(look, tx, ty));
    });
  }

  /** The closest surroundings, what is in `early` and what `lookFirst` sees: how many tiles, and how many are there as far as they can be. */
  get firstView(): { ready: number; all: number } {
    const wanted = [...this.entries].filter(([key, e]) => e.distance <= EARLY || e.seen || this.early.has(key));
    return { all: wanted.length, ready: wanted.filter(([, { state }]) => state === 'ready' || state === 'failed').length };
  }

  get firstViewReady(): boolean {
    const { ready, all } = this.firstView;
    return all > 0 && ready === all;
  }

  /** Whether the first view has any of a layer. */
  inFirst(layer: string): boolean {
    return [...this.entries.values()].some((e) => e.layer === layer && e.seen);
  }

  /** Centre of the closest tile that a layer has. */
  nearest(layer: string, x: number, z: number): { x: number; z: number } | null {
    let best: { x: number; z: number } | null = null;
    let bestDistance = Infinity;
    for (const id of this.layers.get(layer)?.tiles ?? []) {
      const { tx, ty } = parseTileId(id);
      const d = distanceToTile(x, z, tx, ty);
      if (d >= bestDistance) continue;
      const o = tileOrigin(tx, ty);
      bestDistance = d;
      best = { x: o.x + TILE_SIZE / 2, z: o.z + TILE_SIZE / 2 };
    }
    return best;
  }

  /**
   * Starts downloading the tiles at a point before the app is ready to build them.
   * The ones around it wait, because they would slow down what the ride needs to start.
   */
  fetchAhead(x: number, z: number): void {
    this.queueNear(x, z);
    this.startFetches(0);
  }

  update(x: number, z: number): void {
    this.unloadFar(x, z);
    const { looked, smallReach, layers: { size: layers } } = this;
    if (looked.layers !== layers || looked.smallReach !== smallReach || Math.hypot(x - looked.x, z - looked.z) > LOOK_AGAIN) {
      this.looked = { x, z, layers, smallReach };
      this.queueNear(x, z);
    }
    this.buildFetched();
    this.startFetches();
  }

  private unloadFar(x: number, z: number): void {
    for (const [key, e] of this.entries) {
      e.distance = distanceToTile(x, z, e.tx, e.ty);
      if (e.distance <= this.radiusOf(e.layer) + KEEP_MARGIN) continue;
      this.entries.delete(key);
      e.abort?.abort();
      if (e.state === 'ready') this.options.onUnload(e.layer, e.tx, e.ty);
    }
  }

  private queueNear(x: number, z: number): void {
    const centre = worldToTile(x, z);
    for (const [layer, { tiles }] of this.layers) {
      const radius = this.radiusOf(layer);
      const reach = Math.ceil(radius / TILE_SIZE);
      for (let ty = centre.ty - reach; ty <= centre.ty + reach; ty++) {
        for (let tx = centre.tx - reach; tx <= centre.tx + reach; tx++) {
          if (!inGrid(tx, ty)) continue;
          const id = tileId(tx, ty);
          const key = `${layer}/${id}`;
          if (!tiles.has(id) || this.entries.has(key)) continue;
          const distance = distanceToTile(x, z, tx, ty);
          if (distance > radius) continue;
          this.entries.set(key, { layer, tx, ty, distance, seen: this.inFirstView({ layer, tx, ty }), state: 'waiting', tries: 0, retryAt: 0 });
        }
      }
    }
  }

  private radiusOf(layer: string): number {
    const { radius } = this.layers.get(layer)!;
    return radius <= SMALL ? radius * this.smallReach : radius;
  }

  private inState(state: Entry['state']): Entry[] {
    const { early } = this;
    // Among themselves, the ones that go early go by distance too.
    const turn = (e: Entry): number =>
      e.distance > EARLY && (e.seen || early.has(`${e.layer}/${tileId(e.tx, e.ty)}`)) ? EARLY + e.distance / 1e5 : e.distance;
    return [...this.entries.values()].filter((e) => e.state === state).sort(
      (a, b) => turn(a) - turn(b) || Number(b.layer === FIRST) - Number(a.layer === FIRST),
    );
  }

  private buildFetched(): void {
    const { now, budget, onLoad } = this.options;
    const start = now();
    this.frame = Math.max(0, start - this.builtAt);
    this.builtAt = start;
    const longest = this.unseen ? Math.max(budget, UNSEEN) : Math.max(budget, Math.min(MOST, this.frame * SHARE));
    for (const e of this.inState('fetched')) {
      try {
        onLoad(e.tile!);
        e.state = 'ready';
      } catch (error) {
        console.error(`Tile ${e.layer}/${tileId(e.tx, e.ty)} could not be built:`, error);
        e.state = 'failed';
      }
      e.tile = undefined;
      if (now() - start >= longest) break;
    }
  }

  private startFetches(reach = Infinity): void {
    const source = (e: Entry): Source => this.options.sourceOf(e.layer, tileId(e.tx, e.ty));
    const running = new Map<string, number>();
    let size = 0;
    const count = ({ url, kB = USUAL_KB }: Source): void => {
      if (running.has(url)) return;
      running.set(url, kB);
      size += kB;
    };
    for (const e of this.inState('fetching')) count(source(e));
    const usual = Math.max(FEWEST_KB, Math.min(MOST_KB, this.measure(running) * AHEAD));
    // They are only handed over between frames, so long frames need more of them at once.
    const most = usual * Math.max(1, Math.min(MOST_AT_ONCE, this.frame / 100));
    // On a slow connection they would only slow each other down, so half of them have to have arrived since the last frame.
    this.atOnce = size > this.asked / 2 ? usual : Math.min(most, this.atOnce * 2);
    let full = false;
    for (const e of this.inState('waiting')) {
      if (e.distance > reach || e.retryAt > this.options.now()) continue;
      const from = source(e);
      if (!running.has(from.url)) {
        // The nearest goes first, however large, so nothing smaller may take its turn.
        full ||= running.size >= FEWEST && size + (from.kB ?? USUAL_KB) > this.atOnce;
        if (full) continue;
      }
      count(from);
      void this.fetch(e);
    }
    this.asked = size;
    this.running = running;
  }

  /** Kilobytes that arrive in a second, from what is no longer running. */
  private measure(running: Map<string, number>): number {
    const now = this.options.now();
    // Nothing was asked for, so nothing could arrive.
    if (this.running.size === 0) this.arrived = { kB: 0, since: now };
    for (const [url, kB] of this.running) if (!running.has(url)) this.arrived.kB += kB;
    const { kB, since } = this.arrived;
    if (now - since >= MEASURE) {
      this.speed = Math.max((kB / (now - since)) * 1000, this.speed * FADE);
      this.arrived = { kB: 0, since: now };
    }
    return this.speed;
  }

  private async fetch(e: Entry): Promise<void> {
    const id = tileId(e.tx, e.ty);
    e.state = 'fetching';
    e.tries++;
    e.abort = new AbortController();
    try {
      const tile = await this.options.fetchTile(e.layer, id, e.abort.signal);
      if (tile.layer !== e.layer || tile.tx !== e.tx || tile.ty !== e.ty) {
        throw new Error(`file says it is ${tile.layer}/${tileId(tile.tx, tile.ty)}`);
      }
      e.tile = tile;
      e.state = 'fetched';
    } catch (error) {
      if (e.abort.signal.aborted) return;
      if (e.tries >= MAX_TRIES || error instanceof Refused) {
        console.error(`Tile ${e.layer}/${id} failed to load:`, error);
        e.state = 'failed';
      } else {
        e.state = 'waiting';
        e.retryAt = this.options.now() + 1000 * 2 ** (e.tries - 1);
      }
    }
  }
}
