import { TILE_SIZE, tileId, tileOrigin } from '../../world/grid.ts';
import type { Tile } from '../../world/tilefile.ts';
import { FLYER } from '../flyer-helix/places.ts';
import { GROUND, SUPERTREES } from '../gardens/layout.ts';
import { ARCHING, ARCHING_NAME, KIND_IDS, KINDS } from '../trees/catalogue.ts';

/** Something other than a wall that a string can be tied to. */
export interface Perch { x: number; y: number; z: number }

/** Smaller plants would bend. */
const TALL = 8;
/** How far up a tree the string goes, as a share of its height. */
const KNOT = 0.8;

/** What always stands there: the Supertrees and the rim of the Flyer. */
const BIG: readonly Perch[] = [
  ...SUPERTREES.map(({ x, z, height }) => ({ x, y: GROUND + height * 0.92, z })),
  ...Array.from({ length: 24 }, (_, i) => {
    const a = (i / 24) * Math.PI * 2;
    const out = Math.cos(a) * FLYER.rim;
    return { x: FLYER.x + FLYER.ux * out, y: FLYER.hub + Math.sin(a) * FLYER.rim, z: FLYER.z + FLYER.uz * out };
  }),
];

/** Trees and other tall things, for where there are no walls. They come and go with the map. */
export class Perches {
  private readonly tiles = new Map<string, { x: number; z: number; all: Perch[] }>();

  add(tile: Tile): void {
    if (tile.layer !== 'trees') return;
    const o = tileOrigin(tile.tx, tile.ty);
    const all: Perch[] = [];
    for (const { model, transform: t } of tile.instances ?? []) {
      const id = KIND_IDS.find((k) => model === KINDS[k].name || model === KINDS[k].name + ARCHING_NAME);
      if (!id || KINDS[id].trunk === 0) continue;
      const lean = model === KINDS[id].name ? 0 : (ARCHING[id]?.lean ?? 0);
      for (let i = 0; i + 4 < t.length; i += 5) {
        const up = KINDS[id].height * t[i + 4]!;
        if (up < TALL) continue;
        const yaw = t[i + 3]!;
        all.push({ x: o.x + t[i]! + Math.cos(yaw) * lean * up * KNOT, y: t[i + 1]! + up * KNOT, z: o.z + t[i + 2]! - Math.sin(yaw) * lean * up * KNOT });
      }
    }
    this.tiles.set(tileId(tile.tx, tile.ty), { ...o, all });
  }

  remove(layer: string, tx: number, ty: number): void {
    if (layer === 'trees') this.tiles.delete(tileId(tx, ty));
  }

  clear(): void {
    this.tiles.clear();
  }

  /** Calls back with everything within `reach` metres on the map. */
  near(x: number, z: number, reach: number, found: (perch: Perch) => void): void {
    const look = (all: readonly Perch[]): void => {
      for (const one of all) if ((one.x - x) ** 2 + (one.z - z) ** 2 < reach * reach) found(one);
    };
    look(BIG);
    for (const tile of this.tiles.values()) {
      const away = Math.hypot(Math.max(tile.x - x, 0, x - tile.x - TILE_SIZE), Math.max(tile.z - z, 0, z - tile.z - TILE_SIZE));
      if (away < reach) look(tile.all);
    }
  }
}
