import { existsSync, readFileSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { GroundHit } from '../../src/core/module.ts';
import { ORIGIN_E, ORIGIN_N, parseTileId, tileId, tileOrigin, worldToTile } from '../../src/world/grid.ts';
import { GroundIndex } from '../../src/world/ground.ts';
import { BlockerIndex } from '../../src/world/blockers.ts';
import { unpackTile, type LayerIndex, type Tile } from '../../src/world/tilefile.ts';

export const ROOT = join(import.meta.dirname, '../..');
const CELL = 32;
/** How far above a point `groundAt` still finds a deck. See src/world/ground.ts. */
const STEP_UP = 0.6;

/** One straight piece of a road or path, in world metres. */
export interface Piece {
  ax: number; az: number; bx: number; bz: number;
  /** Radians clockwise from north, the way it was drawn. */
  heading: number;
  length: number;
  line: { kind: string; class: string; name?: string; width: number; oneway: boolean; level: number };
}
export interface Near { piece: Piece; distance: number; x: number; z: number; /** To the right of the piece's direction. */ right: boolean }

/** LTA's objects in one tile, as fetch.py writes them. */
export interface Found {
  lamps?: [number, number, number][];
  signals?: [number, number, number, string][];
  signs?: [number, number, number, number, string, number][];
  stops?: [number, number, string, string][];
  taxis?: [number, number, string, number][];
  bollards?: [number, number][];
  boxes?: [number, number][];
  mirrors?: [number, number, number][];
  exits?: [number, number, string, string][];
  gantries?: [number[], string, number, number][];
  walkways?: [number[]][];
  railings?: [number[]][];
  guardrails?: [number[]][];
}

const readJson = <T>(...path: string[]): T | null => {
  const file = join(ROOT, ...path);
  return existsSync(file) ? (JSON.parse(readFileSync(file, 'utf8')) as T) : null;
};

/** Whether a point is inside a ring of x, z, x, z and so on. */
export function within(p: ArrayLike<number>, x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    if (p[i + 1]! > z !== p[j + 1]! > z && x < ((p[j]! - p[i]!) * (z - p[i + 1]!)) / (p[j + 1]! - p[i + 1]!) + p[i]!) inside = !inside;
  }
  return inside;
}

/** Other committed layers with bridges, ramps and platforms of their own. */
const DECK_LAYERS = ['flyer-helix', 'gardens', 'transit'];

/** Ground, roads and outlines of a whole area, to ask questions of. */
export class City {
  readonly ids: string[];
  readonly attribution: LayerIndex['attribution'];
  private ground = new GroundIndex();
  private blockers = new BlockerIndex();
  private cells = new Map<string, Piece[]>();
  private houses = new Map<string, number[][]>();
  private cycling = new Map<string, Piece[][]>();
  private readonly entrances = (readJson<{ name: string; exit: string; ring: number[] }[]>('data/transit/entrances.json') ?? [])
    .map(({ name, exit, ring }) => ({ name, exit, ring: ring.map((v, i) => (i % 2 ? ORIGIN_N - v : v - ORIGIN_E)) }));

  private constructor(index: LayerIndex) {
    this.ids = index.tiles;
    this.attribution = index.attribution;
  }

  static async load(): Promise<City> {
    const folder = join(ROOT, 'public/tiles/ground');
    const city = new City(JSON.parse(await readFile(join(folder, 'index.json'), 'utf8')) as LayerIndex);
    for (const id of city.ids) {
      const file = await readFile(join(folder, `${id}.tile`));
      const tile = await unpackTile(new Uint8Array(file).buffer);
      tile.meshes = [];
      city.ground.add(tile);
      city.blockers.add(tile);
      city.addLines(tile);
    }
    for (const layer of DECK_LAYERS) {
      const more = join(ROOT, 'public/tiles', layer);
      const { tiles } = JSON.parse(await readFile(join(more, 'index.json'), 'utf8')) as LayerIndex;
      for (const id of tiles) {
        const tile = await unpackTile(new Uint8Array(await readFile(join(more, `${id}.tile`))).buffer);
        tile.meshes = [];
        city.ground.add(tile);
        city.blockers.add(tile);
      }
    }
    return city;
  }

  found(id: string): Found {
    return readJson<Found>('data/street', `${id}.json`) ?? {};
  }

  /** Benches, bins and so on from OpenStreetMap. */
  extras(id: string): { class: string; points: [number, number] }[] {
    return readJson<{ class: string; points: [number, number] }[]>('data/map/street', `${id}.json`) ?? [];
  }

  private addLines(tile: Tile): void {
    const o = tileOrigin(tile.tx, tile.ty);
    for (const l of (tile.data?.lines ?? []) as (Piece['line'] & { points: number[] })[]) {
      const { points: p, ...line } = l;
      const whole: Piece[] = [];
      for (let i = 3; i < p.length; i += 3) {
        const [ax, az, bx, bz] = [p[i - 3]! + o.x, p[i - 1]! + o.z, p[i]! + o.x, p[i + 2]! + o.z];
        const length = Math.hypot(bx - ax, bz - az);
        if (length < 0.01) continue;
        const piece: Piece = { ax, az, bx, bz, length, heading: Math.atan2(bx - ax, az - bz), line };
        whole.push(piece);
        for (let cz = Math.floor(Math.min(az, bz) / CELL); cz <= Math.floor(Math.max(az, bz) / CELL); cz++) {
          for (let cx = Math.floor(Math.min(ax, bx) / CELL); cx <= Math.floor(Math.max(ax, bx) / CELL); cx++) {
            const key = `${cx},${cz}`;
            const list = this.cells.get(key);
            if (list) list.push(piece);
            else this.cells.set(key, [piece]);
          }
        }
      }
      if (line.kind === 'cyclepath') {
        const id = tileId(tile.tx, tile.ty);
        this.cycling.set(id, [...(this.cycling.get(id) ?? []), whole]);
      }
    }
  }

  /** The cycling paths on a tile, each as its pieces in order. */
  cyclePaths(id: string): Piece[][] {
    return this.cycling.get(id) ?? [];
  }

  /** Pieces within `reach` metres, nearest first. */
  near(x: number, z: number, reach: number, want: (p: Piece) => boolean = () => true): Near[] {
    const found = new Map<Piece, Near>();
    for (let cz = Math.floor((z - reach) / CELL); cz <= Math.floor((z + reach) / CELL); cz++) {
      for (let cx = Math.floor((x - reach) / CELL); cx <= Math.floor((x + reach) / CELL); cx++) {
        for (const p of this.cells.get(`${cx},${cz}`) ?? []) {
          if (found.has(p) || !want(p)) continue;
          const [dx, dz] = [p.bx - p.ax, p.bz - p.az];
          const t = Math.max(0, Math.min(1, ((x - p.ax) * dx + (z - p.az) * dz) / (p.length * p.length)));
          const [nx, nz] = [p.ax + dx * t, p.az + dz * t];
          const distance = Math.hypot(x - nx, z - nz);
          if (distance > reach) continue;
          found.set(p, { piece: p, distance, x: nx, z: nz, right: dx * (z - p.az) - dz * (x - p.ax) > 0 });
        }
      }
    }
    return [...found.values()].sort((a, b) => a.distance - b.distance);
  }

  /** On the ground when `up` is 0, on the highest bridge when it is 1. */
  at(x: number, z: number, up = 0): GroundHit | null {
    return this.ground.groundAt(x, z, up ? Infinity : -Infinity);
  }

  /**
   * True where a bridge or ramp covers this spot, or runs below it. Bridges with at
   * least `clear` metres under them don't count.
   */
  hasDeck(x: number, z: number, clear = Infinity): boolean {
    const ground = this.at(x, z)?.height ?? 0;
    return this.ground.groundAt(x, z, ground + clear - STEP_UP)?.deck ?? false;
  }

  /** True for an exit of a station whose entrance the transit layer draws, sign included. */
  isDrawn(station: string, exit: string): boolean {
    return this.entrances.some((e) => e.exit === exit && station.toUpperCase().startsWith(`${e.name.toUpperCase()} `));
  }

  inBuilding(x: number, z: number): boolean {
    if (this.entrances.some(({ ring }) => within(ring, x, z))) return true;
    for (const b of this.blockers.near(x, z, 0.1)) {
      if (b.kind !== 'ring' || b.top - b.bottom < 2 || b.bottom > 6) continue;
      if (within(b.points, x, z)) return true;
    }
    return false;
  }

  /** Whether the map has a building within `reach` metres. Its outline is enough, because the buildings are built after this layer. */
  nearHouse(x: number, z: number, reach: number): boolean {
    return Array.from({ length: 8 }, (_, d) => (d * Math.PI) / 4).some((turn) => {
      const [px, pz] = [x + Math.cos(turn) * reach, z + Math.sin(turn) * reach];
      const { tx, ty } = worldToTile(px, pz);
      const id = tileId(tx, ty);
      let rings = this.houses.get(id);
      if (!rings) {
        const o = tileOrigin(tx, ty);
        rings = (readJson<{ polygons: number[][][] }[]>('data/map/buildings', `${id}.json`) ?? []).flatMap((b) => b.polygons.map((p) => p[0]!.map((v, i) => v + (i % 2 ? o.z : o.x))));
        this.houses.set(id, rings);
      }
      return rings.some((ring) => within(ring, px, pz));
    });
  }

  origin(id: string): { x: number; z: number } {
    const { tx, ty } = parseTileId(id);
    return tileOrigin(tx, ty);
  }
}
