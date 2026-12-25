import { DataTexture, Matrix4, type BufferGeometry, type Scene } from 'three';
import type { AppModule, QualityLevel } from '../../core/module.ts';
import { Crowd } from '../../props/crowd.ts';
import { createPropMaterial, createPropShadowMaterial } from '../../props/material.ts';
import { NO_FAR_SHADOW } from '../../world/build.ts';
import { tileId, tileOrigin } from '../../world/grid.ts';
import type { Tile } from '../../world/tilefile.ts';
import { PREFIX, TABLES, fixtureModel } from './kinds.ts';
import { createModels, type Model } from './models.ts';

/** The halls come with the buildings' close-up layer. tools/hawker writes them. */
const LAYER = 'building-details';
/** List what is near again after this many metres. */
const RESORT = 5;
/** Metres: fine models up to the first, plain ones up to the second. Fans turn up to the third. */
const REACH: Record<QualityLevel, readonly [near: number, far: number, turning: number]> = { low: [9, 55, 18], medium: [14, 80, 30], high: [20, 115, 48] };
const MOST = 700;
const MOST_FANS = 90;
/** Turns in a second. */
const SPEED = { [fixtureModel('ceiling-fan')]: 1.7, [fixtureModel('wall-fan')]: 5.2 } as const;

interface Copy { x: number; z: number; matrix: Matrix4; model: Model; speed: number; at: number }

/** Its x axis points down, and blades turn about x. */
const HANGING = new Matrix4().makeRotationZ(-Math.PI / 2);

class Halls {
  private readonly models = createModels(TABLES);
  private readonly tiles = new Map<string, Copy[]>();
  private readonly things: Crowd;
  private readonly blades: Crowd;
  private fans: Copy[] = [];
  private sortedAt: { x: number; z: number } | null = null;
  private time = 0;

  constructor(scene: Scene) {
    const white = new DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
    white.needsUpdate = true;
    const material = createPropMaterial(white);
    const all = [...this.models.values()];
    this.things = new Crowd('hawker-things', all.flatMap((m) => [m.near, m.far]), material, createPropShadowMaterial(), MOST);
    this.things.mesh.layers.set(NO_FAR_SHADOW);
    this.blades = new Crowd('hawker-blades', all.flatMap((m): BufferGeometry[] => (m.turning ? [m.turning] : [])), material, null, MOST_FANS);
    this.things.mesh.visible = this.blades.mesh.visible = false;
    scene.add(this.things.mesh, this.blades.mesh);
  }

  get names(): Iterable<string> {
    return this.models.keys();
  }

  add(id: string, tile: Tile): void {
    const o = tileOrigin(tile.tx, tile.ty);
    const copies: Copy[] = [];
    for (const { model: name, transform: t } of tile.instances ?? []) {
      const model = name.startsWith(PREFIX) && this.models.get(name);
      if (!model) continue;
      for (let i = 0; i < t.length; i += 5) {
        const [x, z] = [t[i]! + o.x, t[i + 2]! + o.z];
        const matrix = new Matrix4().makeRotationY(t[i + 3]!);
        if (name === fixtureModel('ceiling-fan')) matrix.multiply(HANGING);
        matrix.setPosition(x, t[i + 1]!, z);
        // No two fans turn quite alike.
        const own = Math.abs(Math.sin(x * 12.9 + z * 78.2));
        copies.push({ x, z, matrix, model, speed: (SPEED[name] ?? 0) * (0.85 + own * 0.3), at: own });
      }
    }
    if (!copies.length) return;
    this.tiles.set(id, copies);
    this.sortedAt = null;
  }

  remove(id: string): void {
    if (this.tiles.delete(id)) this.sortedAt = null;
  }

  refresh(): void {
    this.sortedAt = null;
  }

  update(dt: number, x: number, z: number, [near, far, turning]: readonly [number, number, number]): void {
    if (!this.sortedAt || Math.hypot(x - this.sortedAt.x, z - this.sortedAt.z) > RESORT) {
      this.sortedAt = { x, z };
      const found: { c: Copy; d: number }[] = [];
      for (const copies of this.tiles.values()) {
        for (const c of copies) {
          const d = Math.hypot(c.x - x, c.z - z);
          if (d < far) found.push({ c, d });
        }
      }
      found.sort((a, b) => a.d - b.d);
      this.things.begin();
      for (const { c, d } of found) this.things.add(d < near ? c.model.near : c.model.far, c.matrix);
      this.things.end();
      this.fans = found.filter(({ c, d }) => c.model.turning && d < turning).map(({ c }) => c);
    }
    // Wound back now and then, because the shader only looks at the part after the point.
    this.time = (this.time + dt) % 3600;
    this.blades.begin();
    for (const c of this.fans) this.blades.add(c.model.turning!, c.matrix, 1, 1, 1, (c.at + this.time * c.speed) % 1);
    this.blades.end();
  }
}

let halls: Halls | null = null;

/** Tables, stools, fans and everything else that stands about in a hawker centre. */
export default {
  id: 'hawker',
  order: 25,
  init({ scene, models, events, quality }) {
    const own = new Halls(scene);
    halls = own;
    // This module draws them itself, so the app gets empty models.
    for (const name of own.names) models.register(name, { parts: [] });
    events.on('tile-loaded', (tile) => {
      if (tile.layer === LAYER) own.add(tileId(tile.tx, tile.ty), tile);
    });
    events.on('tile-unloaded', ({ layer, tx, ty }) => {
      if (layer === LAYER) own.remove(tileId(tx, ty));
    });
    quality.onChange(() => own.refresh());
  },
  update(dt, { rider, quality }) {
    halls?.update(dt, rider.position.x, rider.position.z, quality.pick(REACH));
  },
} satisfies AppModule;
