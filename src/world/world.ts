import type { Group, Scene } from 'three';
import type { Blocker, BlockerSource, GroundHit, LayerSpec, World } from '../core/module.ts';
import type { Emitter } from '../core/events.ts';
import { BlockerIndex } from './blockers.ts';
import { buildTile, disposeTile, type Registries } from './build.ts';
import { filesOf } from './files.ts';
import { tileId } from './grid.ts';
import { GroundIndex } from './ground.ts';
import { Streamer, type TileStatus } from './streamer.ts';
import type { Tile } from './tilefile.ts';
import { createPreparer } from './workers.ts';

const GROUND = 'ground';

/** The loaded part of Singapore: what is drawn, ridden on and bumped into. */
export class TiledWorld implements World {
  readonly streamer: Streamer;
  /**
   * Reads one tile again. Those in the scene give up their numbers once the graphics card has them,
   * and something that needs the shape of the walls may come along later.
   */
  readonly read: (layer: string, id: string, signal?: AbortSignal) => Promise<Tile>;
  private ground = new GroundIndex();
  private blockers = new BlockerIndex();
  private sources = new Set<BlockerSource>();
  private groups = new Map<string, Group>();
  private nearShadows = new Set<string>();
  private scene: Scene;
  private registries: Registries;
  private events: Emitter;

  constructor(base: string, scene: Scene, registries: Registries, events: Emitter) {
    this.scene = scene;
    this.registries = registries;
    this.events = events;
    const prepare = createPreparer();
    const files = filesOf(base);
    this.read = async (layer, id, signal) => prepare(await files.file(layer, id, { signal }));
    this.streamer = new Streamer({
      fetchIndex: (layer) => files.index(layer),
      fetchTile: this.read,
      sourceOf: (layer, id) => files.source(layer, id),
      onLoad: (tile) => this.load(tile),
      onUnload: (layer, tx, ty) => this.unload(layer, tx, ty),
    });
  }

  /** Finds out which tiles there are, and starts downloading the ones around the starting point. */
  async addLayers(layers: LayerSpec[], { x, z }: { x: number; z: number }): Promise<void> {
    for (const l of layers) if (l.farShadows === false) this.nearShadows.add(l.name);
    await Promise.all(layers.map(async (l) => {
      await this.streamer.addLayer(l);
      this.streamer.fetchAhead(x, z);
    }));
  }

  /** The tiles of a layer that are in the scene now. */
  loaded(layer: string): string[] {
    const start = `${layer}/`;
    return [...this.groups.keys()].filter((key) => key.startsWith(start)).map((key) => key.slice(start.length));
  }

  groundAt(x: number, z: number, y: number): GroundHit | null {
    return this.ground.groundAt(x, z, y);
  }

  blockersNear(x: number, z: number, radius: number): Blocker[] {
    const found = this.blockers.near(x, z, radius);
    for (const source of this.sources) found.push(...source(x, z, radius));
    return found;
  }

  addBlockerSource(source: BlockerSource): () => void {
    this.sources.add(source);
    return () => void this.sources.delete(source);
  }

  status(x: number, z: number): TileStatus {
    return this.streamer.status(GROUND, x, z);
  }

  /** Whether everything within `reach` of a place has loaded, as far as it can be. */
  settled(x: number, z: number, reach: number): boolean {
    return this.streamer.settled(x, z, reach);
  }

  nearestGround(x: number, z: number): { x: number; z: number } | null {
    return this.streamer.nearest(GROUND, x, z);
  }

  private load(tile: Tile): void {
    const group = buildTile(tile, this.registries, !this.nearShadows.has(tile.layer));
    this.groups.set(`${tile.layer}/${tileId(tile.tx, tile.ty)}`, group);
    this.scene.add(group);
    this.ground.add(tile);
    this.blockers.add(tile);
    this.events.emit('tile-loaded', tile);
  }

  private unload(layer: string, tx: number, ty: number): void {
    const key = `${layer}/${tileId(tx, ty)}`;
    const group = this.groups.get(key);
    if (group) disposeTile(group);
    this.groups.delete(key);
    this.ground.remove(layer, tx, ty);
    this.blockers.remove(layer, tx, ty);
    this.events.emit('tile-unloaded', { layer, tx, ty });
  }
}
