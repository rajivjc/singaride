/** The finished map as the robot sees it: what it rides on, what stops it and what is drawn. */
import { existsSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { Blocker, World } from '../../src/core/module.ts';
import { BlockerIndex } from '../../src/world/blockers.ts';
import { TILE_SIZE, svy21ToWgs84, tileId, tileOrigin, worldToSvy21, worldToTile } from '../../src/world/grid.ts';
import { GroundIndex } from '../../src/world/ground.ts';
import { raise } from '../../src/world/hills.ts';
import { unpackTile, type Tile } from '../../src/world/tilefile.ts';

export const TILES = join(import.meta.dirname, '../../public/tiles');

/** A road or path centreline, in world metres. */
export interface Line {
  id: string;
  kind: string;
  class: string;
  name?: string;
  level: number;
  width: number;
  points: number[];
}

/** One side of something solid. A post is a side of no length with a radius. */
export interface Side {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  radius: number;
  bottom: number;
  top: number;
  layer: string;
}

export interface City {
  world: Pick<World, 'groundAt' | 'blockersNear'>;
  /** Tile ids that have ground. */
  tiles: Set<string>;
  lines: Line[];
  sides: Side[];
  drawn: Drawn;
  /** Whether the wheels are on a deck that a module draws, so that its floor is not in the tiles. */
  onModuleDeck(x: number, z: number, y: number): boolean;
  /** Layers in the folder, in the order they were read. */
  layers: string[];
  /** Which layer the nearest solid thing belongs to, and how far off it is. */
  solidNear(x: number, z: number, y: number, reach: number): { layer: string; distance: number; blocker: Blocker } | null;
}

export const where = (x: number, z: number): string => {
  const { e, n } = worldToSvy21(x, z);
  const { lat, lon } = svy21ToWgs84(e, n);
  return `${lat.toFixed(5)},${lon.toFixed(5)}`;
};

export function toSegment(x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const [ex, ez] = [bx - ax, bz - az];
  const lengthSq = ex * ex + ez * ez;
  const t = lengthSq > 0 ? Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / lengthSq)) : 0;
  return Math.hypot(x - ax - ex * t, z - az - ez * t);
}

const within = (y: number, bottom: number, top: number): boolean => bottom <= y + 1.75 && top >= y + 0.25;

export function sidesOf(b: Blocker, layer: string): Side[] {
  const { bottom, top } = b;
  if (b.kind === 'circle') return [{ ax: b.x, az: b.z, bx: b.x, bz: b.z, radius: b.radius, bottom, top, layer }];
  if (b.kind === 'wall') return [{ ax: b.ax, az: b.az, bx: b.bx, bz: b.bz, radius: 0, bottom, top, layer }];
  const p = b.points;
  const sides: Side[] = [];
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    sides.push({ ax: p[j]!, az: p[j + 1]!, bx: p[i]!, bz: p[i + 1]!, radius: 0, bottom, top, layer });
  }
  return sides;
}

/** Layers whose tiles hold what stops the bike, while their module draws some or all of what is seen. */
const DRAWN_BY_MODULE = new Set(['traffic', 'gardens', 'jewel', 'flyer-helix']);

const CELL = 4;

/** Something drawn near a point. `x` and `z` are its closest spot. */
export interface Seen {
  distance: number;
  /** Highest point of everything in reach, not only the closest part. */
  top: number;
  layer: string;
  x: number;
  z: number;
}

/** Every drawn triangle, sorted into 4 m squares. */
export class Drawn {
  private size = 0;
  private corners = new Float32Array(9 * 65536);
  private source = new Uint8Array(65536);
  private cells = new Map<number, number[]>();
  /** Only the triangles that are not upright, for `floorAt` and `hollowAt`. */
  private floors = new Map<number, number[]>();
  /** Copies of models, which have no triangles here: x, y, z, layer. */
  private copies = new Map<number, number[]>();
  readonly layers: string[] = [];
  /** Layers with something to see in their tiles. Others, such as parked cars, are drawn by their module. */
  readonly visible = new Set<string>();
  private nearest: number[] = [0, 0];

  private key(x: number, z: number): number {
    return Math.floor(z / CELL) * 1e6 + Math.floor(x / CELL);
  }

  add(tile: Tile): void {
    const { x: ox, z: oz } = tileOrigin(tile.tx, tile.ty);
    let layer = this.layers.indexOf(tile.layer);
    if (layer < 0) layer = this.layers.push(tile.layer) - 1;
    if (!DRAWN_BY_MODULE.has(tile.layer) && (tile.meshes?.some((m) => !m.shadowOnly) || tile.instances?.length)) this.visible.add(tile.layer);
    for (const { position: p, index, shadowOnly } of tile.meshes ?? []) {
      if (shadowOnly) continue;
      for (let i = 0; i < index.length; i += 3) {
        const [a, b, c] = [index[i]! * 3, index[i + 1]! * 3, index[i + 2]! * 3];
        this.triangle(layer, [
          p[a]! + ox, p[a + 1]!, p[a + 2]! + oz, p[b]! + ox, p[b + 1]!, p[b + 2]! + oz, p[c]! + ox, p[c + 1]!, p[c + 2]! + oz,
        ]);
      }
    }
    for (const { transform: t } of tile.instances ?? []) {
      for (let i = 0; i + 4 < t.length; i += 5) {
        const [x, z] = [t[i]! + ox, t[i + 2]! + oz];
        push(this.copies, this.key(x, z), x, t[i + 1]!, z, layer);
      }
    }
  }

  private triangle(layer: number, t: number[]): void {
    // Nobody rides 40 m up.
    if (Math.min(t[1]!, t[4]!, t[7]!) > 55) return;
    if (this.size === this.source.length) {
      const [corners, source] = [new Float32Array(this.corners.length * 2), new Uint8Array(this.size * 2)];
      corners.set(this.corners);
      source.set(this.source);
      [this.corners, this.source] = [corners, source];
    }
    const id = this.size++;
    this.corners.set(t, id * 9);
    this.source[id] = layer;
    const [x0, x1] = [Math.min(t[0]!, t[3]!, t[6]!), Math.max(t[0]!, t[3]!, t[6]!)];
    const [z0, z1] = [Math.min(t[2]!, t[5]!, t[8]!), Math.max(t[2]!, t[5]!, t[8]!)];
    const area = (t[3]! - t[0]!) * (t[8]! - t[2]!) - (t[6]! - t[0]!) * (t[5]! - t[2]!);
    const floor = Math.abs(area) > 1e-9;
    // Flat ground never stands in the way, and there is a lot of it.
    const flat = this.layers[layer] === 'ground' && Math.max(t[1]!, t[4]!, t[7]!) - Math.min(t[1]!, t[4]!, t[7]!) < 0.3 && Math.abs(area) > 1e-3;
    for (let z = Math.floor(z0 / CELL); z <= Math.floor(z1 / CELL); z++) {
      for (let x = Math.floor(x0 / CELL); x <= Math.floor(x1 / CELL); x++) {
        if (!touchesSquare(t, x * CELL, z * CELL)) continue;
        if (!flat) push(this.cells, z * 1e6 + x, id);
        if (floor) push(this.floors, z * 1e6 + x, id);
      }
    }
  }

  /**
   * What is drawn between two heights within `reach` of a point: how far off the
   * nearest part is, how high the parts in reach go, and which layer drew them.
   */
  near(x: number, z: number, low: number, high: number, reach: number): Seen | null {
    let distance = reach;
    let top = -Infinity;
    let layer = -1;
    let point = [x, z];
    const c = this.corners;
    for (let gz = Math.floor((z - reach) / CELL); gz <= Math.floor((z + reach) / CELL); gz++) {
      for (let gx = Math.floor((x - reach) / CELL); gx <= Math.floor((x + reach) / CELL); gx++) {
        for (const id of this.cells.get(gz * 1e6 + gx) ?? NONE) {
          const i = id * 9;
          const highest = Math.max(c[i + 1]!, c[i + 4]!, c[i + 7]!);
          if (highest < low || Math.min(c[i + 1]!, c[i + 4]!, c[i + 7]!) > high) continue;
          if (Math.min(c[i]!, c[i + 3]!, c[i + 6]!) > x + reach || Math.max(c[i]!, c[i + 3]!, c[i + 6]!) < x - reach) continue;
          if (Math.min(c[i + 2]!, c[i + 5]!, c[i + 8]!) > z + reach || Math.max(c[i + 2]!, c[i + 5]!, c[i + 8]!) < z - reach) continue;
          const d = this.toBand(i, x, z, low, high);
          if (d > reach) continue;
          top = Math.max(top, highest);
          if (d < distance || layer < 0) {
            distance = d;
            layer = this.source[id]!;
            point = this.nearest;
          }
        }
      }
    }
    return layer < 0 ? null : { distance, top, layer: this.layers[layer]!, x: point[0]!, z: point[1]! };
  }

  /** Distance on the map from a point to the part of a triangle between two heights. */
  private toBand(i: number, x: number, z: number, low: number, high: number): number {
    let shape: number[] = Array.from(this.corners.subarray(i, i + 9));
    shape = clip(shape, low, 1);
    shape = clip(shape, high, -1);
    const n = shape.length;
    if (n === 0) return Infinity;
    let best = Infinity;
    let inside = false;
    for (let k = 0, j = n - 3; k < n; j = k, k += 3) {
      const [ax, az, bx, bz] = [shape[j]!, shape[j + 2]!, shape[k]!, shape[k + 2]!];
      const [ex, ez] = [bx - ax, bz - az];
      const lengthSq = ex * ex + ez * ez;
      const t = lengthSq > 0 ? Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / lengthSq)) : 0;
      const d = Math.hypot(x - ax - ex * t, z - az - ez * t);
      if (d < best) {
        best = d;
        this.nearest = [ax + ex * t, az + ez * t];
      }
      if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
    }
    if (!inside) return best;
    this.nearest = [x, z];
    return 0;
  }

  /** Heights of the drawn surfaces straight above and below a point, and whether each faces up. */
  private *surfaces(x: number, z: number): Generator<{ height: number; up: boolean; layer: string }> {
    const c = this.corners;
    for (const id of this.floors.get(this.key(x, z)) ?? NONE) {
      const i = id * 9;
      const [ax, az] = [c[i]!, c[i + 2]!];
      const [abx, abz, acx, acz] = [c[i + 3]! - ax, c[i + 5]! - az, c[i + 6]! - ax, c[i + 8]! - az];
      const area = abx * acz - acx * abz;
      const u = ((x - ax) * acz - acx * (z - az)) / area;
      const v = (abx * (z - az) - (x - ax) * abz) / area;
      if (u < -1e-3 || v < -1e-3 || u + v > 1.001) continue;
      const height = c[i + 1]! + u * (c[i + 4]! - c[i + 1]!) + v * (c[i + 7]! - c[i + 1]!);
      // Corners run counter-clockwise when seen from the front.
      yield { height, up: area < 0, layer: this.layers[this.source[id]!]! };
    }
  }

  /** Height of the drawn floor closest to `y`, seen from above. */
  floorAt(x: number, z: number, y: number): number | null {
    let best: number | null = null;
    for (const { height, up } of this.surfaces(x, z)) {
      if (up && (best === null || Math.abs(height - y) < Math.abs(best - y))) best = height;
    }
    return best;
  }

  /**
   * Whether a rider here is inside something that is only drawn from outside: there is
   * a roof above with no ceiling under it, so its walls cannot be seen either.
   */
  hollowAt(x: number, z: number, y: number): boolean {
    let roof = Infinity;
    let ceiling = Infinity;
    for (const { height, up, layer } of this.surfaces(x, z)) {
      if (height < y + 1.9) continue;
      // Lamp arms and bridge decks are overhead too, but nobody is inside those.
      if (up && layer === 'buildings') roof = Math.min(roof, height);
      else if (!up) ceiling = Math.min(ceiling, height);
    }
    return roof < Infinity && ceiling > roof + 0.01;
  }

  /** Whether a copy of a model from this layer, or from its details layer, stands within `reach` of a point. */
  copyNear(x: number, z: number, y: number, reach: number, layer: string): boolean {
    const wanted = [layer, `${layer}-details`, `${layer.replace(/s$/, '')}-details`].map((name) => this.layers.indexOf(name));
    for (let gz = Math.floor((z - reach) / CELL); gz <= Math.floor((z + reach) / CELL); gz++) {
      for (let gx = Math.floor((x - reach) / CELL); gx <= Math.floor((x + reach) / CELL); gx++) {
        const list = this.copies.get(gz * 1e6 + gx) ?? NONE;
        for (let i = 0; i < list.length; i += 4) {
          if (wanted.includes(list[i + 3]!) && Math.hypot(list[i]! - x, list[i + 2]! - z) <= reach && Math.abs(list[i + 1]! - y) < 3) return true;
        }
      }
    }
    return false;
  }
}

/** Whether a triangle, seen from above, may touch a square. Its box already does. */
function touchesSquare(t: number[], x: number, z: number): boolean {
  const [mx, mz, half] = [x + CELL / 2, z + CELL / 2, CELL / 2 + 0.01];
  for (let i = 0; i < 9; i += 3) {
    const j = (i + 3) % 9;
    const k = (i + 6) % 9;
    const [nx, nz] = [t[j + 2]! - t[i + 2]!, t[i]! - t[j]!];
    const inner = (t[k]! - t[i]!) * nx + (t[k + 2]! - t[i + 2]!) * nz;
    const square = (mx - t[i]!) * nx + (mz - t[i + 2]!) * nz;
    const spread = half * (Math.abs(nx) + Math.abs(nz));
    if (inner >= 0 ? square + spread < 0 || square - spread > inner : square - spread > 0 || square + spread < inner) return false;
  }
  return true;
}

const NONE: readonly number[] = [];

function push(into: Map<number, number[]>, key: number, ...values: number[]): void {
  const list = into.get(key);
  if (list) list.push(...values);
  else into.set(key, values);
}

/** The part of a flat shape above a height, or below it when `sign` is -1. */
function clip(shape: number[], height: number, sign: 1 | -1): number[] {
  const out: number[] = [];
  const n = shape.length;
  for (let k = 0, j = n - 3; k < n; j = k, k += 3) {
    const [from, to] = [(shape[j + 1]! - height) * sign, (shape[k + 1]! - height) * sign];
    if (from >= 0 !== to >= 0) {
      const t = from / (from - to);
      for (let a = 0; a < 3; a++) out.push(shape[j + a]! + (shape[k + a]! - shape[j + a]!) * t);
    }
    if (to >= 0) out.push(shape[k]!, shape[k + 1]!, shape[k + 2]!);
  }
  return out;
}

/** Puts tiles together into a city. */
export function assemble(tiles: Iterable<Tile>, { pictures = true } = {}): City {
  const ground = new GroundIndex();
  const solid = new BlockerIndex();
  const moduleDecks = new GroundIndex();
  const byLayer = new Map<string, BlockerIndex>();
  const drawn = new Drawn();
  const lines: Line[] = [];
  const ids = new Set<string>();
  const sides: Side[] = [];
  for (const tile of tiles) {
    ground.add(tile);
    solid.add(tile);
    if (DRAWN_BY_MODULE.has(tile.layer)) moduleDecks.add(tile);
    const own = byLayer.get(tile.layer) ?? new BlockerIndex();
    byLayer.set(tile.layer, own);
    own.add(tile);
    if (pictures) {
      drawn.add(tile);
      const alone = new BlockerIndex();
      alone.add(tile);
      const o = tileOrigin(tile.tx, tile.ty);
      // Most objects overhang their tile by one more at most, but an airport terminal reaches further.
      const all = alone.near(o.x + TILE_SIZE / 2, o.z + TILE_SIZE / 2, TILE_SIZE * 4);
      for (const b of all) sides.push(...sidesOf(b, tile.layer));
    }
    if (tile.ground) ids.add(tileId(tile.tx, tile.ty));
    const o = tileOrigin(tile.tx, tile.ty);
    for (const line of (tile.data?.lines ?? []) as Line[]) {
      if (tile.layer !== 'ground') break;
      lines.push({ ...line, points: line.points.map((v, i) => (i % 3 === 0 ? v + o.x : i % 3 === 2 ? v + o.z : v)) });
    }
  }
  return {
    world: {
      groundAt: (x, z, y) => ground.groundAt(x, z, y),
      blockersNear: (x, z, radius) => solid.near(x, z, radius),
    },
    onModuleDeck: (x, z, y) => {
      const deck = moduleDecks.groundAt(x, z, y);
      return deck !== null && Math.abs(deck.height - y) < 0.05;
    },
    tiles: ids,
    lines,
    sides,
    drawn,
    layers: [...byLayer.keys()],
    solidNear(x, z, y, reach) {
      let best: ReturnType<City['solidNear']> = null;
      for (const [layer, index] of byLayer) {
        for (const blocker of index.near(x, z, reach)) {
          if (!within(y, blocker.bottom, blocker.top)) continue;
          for (const s of sidesOf(blocker, layer)) {
            const distance = toSegment(x, z, s.ax, s.az, s.bx, s.bz) - s.radius;
            if (distance <= reach && (!best || distance < best.distance)) best = { layer, distance, blocker };
          }
        }
      }
      return best;
    },
  };
}

export const hasGround = (city: City, x: number, z: number): boolean => {
  const { tx, ty } = worldToTile(x, z);
  return city.tiles.has(tileId(tx, ty));
};

/** Reads every layer in public/tiles, so a new one is checked without telling the robot. */
export async function readCity(folder = TILES, options?: { pictures?: boolean }): Promise<City> {
  const tiles: Tile[] = [];
  for (const layer of (await readdir(folder)).sort()) {
    if (!existsSync(join(folder, layer, 'index.json'))) continue;
    for (const file of (await readdir(join(folder, layer))).filter((f) => f.endsWith('.tile'))) {
      tiles.push(await raise(await unpackTile(new Uint8Array(await readFile(join(folder, layer, file))).buffer)));
    }
  }
  return assemble(tiles, options);
}
