/** Collects what the bridges and stations draw, ride on and bump into, and sorts it into tiles. */
import { ShapeUtils, Vector2 } from 'three';
import { Pen, type V3 } from '../../src/modules/river/pen.ts';
import { TILE_SIZE, tileId, tileOrigin, worldToTile } from '../../src/world/grid.ts';
import { surfaceId } from '../../src/world/surfaces.ts';
import type { TileInput } from '../../src/world/tilefile.ts';
import type { Ground, P } from './ground.ts';

/** A sign in the `signs` list of a tile's data: what it says, where, and how wide and tall it is. */
export interface Sign {
  at: V3;
  /** Radians. At 0 the sign faces +z. */
  yaw: number;
  width: number;
  height: number;
  /** See src/modules/transit/signs.ts. */
  kind: string;
  name: string;
  codes: string[];
  exit: string;
}

export interface Plant { at: V3; yaw: number; scale: number; model: string }

/** A lamp that comes on after dark: how far it shines in metres, and how strongly. */
export interface Lamp { at: V3; radius: number; strength: number }

interface Sheet { position: number[]; uv: number[]; index: number[] }
interface Bucket {
  rails: Sheet;
  decks: Map<string, { position: number[]; index: number[] }>;
  walls: number[];
  circles: number[];
  rings: { points: P[]; bottom: number; top: number }[];
}

const EMPTY = (): Bucket => ({ rails: { position: [], uv: [], index: [] }, decks: new Map(), walls: [], circles: [], rings: [] });
/** The height of the picture on the railing material. */
const BARS = 0.86;

const cut = (polygon: V3[], axis: 0 | 2, at: number, above: boolean): V3[] => polygon.flatMap((p, i) => {
  const q = polygon[(i + 1) % polygon.length]!;
  const inside = (v: V3): boolean => (above ? v[axis] >= at : v[axis] <= at);
  const out: V3[] = inside(p) ? [p] : [];
  if (inside(p) !== inside(q)) {
    const t = (at - p[axis]) / (q[axis] - p[axis]);
    out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t]);
  }
  return out;
});

export class Scene {
  /** Seen from far away. */
  readonly far = new Pen();
  /** Small things, only loaded close by. */
  readonly near = new Pen();
  /** Clear glass. */
  readonly glass = new Pen();
  readonly plants: Plant[] = [];
  readonly signs: Sign[] = [];
  readonly lamps: Lamp[] = [];
  private readonly buckets = new Map<string, Bucket>();
  readonly ground: Ground;

  constructor(ground: Ground) {
    this.ground = ground;
  }

  private bucket(tx: number, ty: number): Bucket {
    const id = tileId(tx, ty);
    let b = this.buckets.get(id);
    if (!b) this.buckets.set(id, (b = EMPTY()));
    return b;
  }

  private at(x: number, z: number): Bucket {
    const { tx, ty } = worldToTile(x, z);
    return this.bucket(tx, ty);
  }

  /** A flat or sloping surface to ride on, with corners in any order. Cut at tile edges. */
  ride(surface: string, outline: V3[], holes: V3[][] = []): void {
    const corners = [outline, ...holes].flat();
    const flat = (ring: V3[]): Vector2[] => ring.map(([x, , z]) => new Vector2(x, z));
    for (const t of ShapeUtils.triangulateShape(flat(outline), holes.map(flat))) this.rideTriangle(surface, t.map((i) => corners[i!]!));
  }

  private rideTriangle(surface: string, corners: V3[]): void {
    const xs = corners.map((p) => p[0]);
    const zs = corners.map((p) => p[2]);
    const a = worldToTile(Math.min(...xs), Math.max(...zs));
    const b = worldToTile(Math.max(...xs), Math.min(...zs));
    for (let tx = a.tx; tx <= b.tx; tx++) {
      for (let ty = a.ty; ty <= b.ty; ty++) {
        const o = tileOrigin(tx, ty);
        let part = cut(corners, 0, o.x, true);
        part = cut(part, 0, o.x + TILE_SIZE, false);
        part = cut(part, 2, o.z, true);
        part = cut(part, 2, o.z + TILE_SIZE, false);
        if (part.length < 3) continue;
        const { decks } = this.bucket(tx, ty);
        const sheet = decks.get(surface) ?? { position: [], index: [] };
        decks.set(surface, sheet);
        const first = sheet.position.length / 3;
        for (const [x, y, z] of part) sheet.position.push(x - o.x, y, z - o.z);
        const [p, q, r] = [part[0]!, part[1]!, part[2]!];
        const up = (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]) > 0;
        for (let i = 1; i + 1 < part.length; i++) sheet.index.push(first, first + (up ? i : i + 1), first + (up ? i + 1 : i));
      }
    }
  }

  /** Stops the bike along a line. */
  wall(a: P, b: P, bottom: number, top: number): void {
    const [x, z] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const { tx, ty } = worldToTile(x, z);
    const o = tileOrigin(tx, ty);
    this.bucket(tx, ty).walls.push(a[0] - o.x, a[1] - o.z, b[0] - o.x, b[1] - o.z, bottom, top);
  }

  post(x: number, z: number, radius: number, bottom: number, top: number): void {
    const { tx, ty } = worldToTile(x, z);
    const o = tileOrigin(tx, ty);
    this.bucket(tx, ty).circles.push(x - o.x, z - o.z, radius, bottom, top);
  }

  /** Something solid. */
  solid(points: P[], bottom: number, top: number): void {
    const n = points.length;
    this.at(points.reduce((s, p) => s + p[0], 0) / n, points.reduce((s, p) => s + p[1], 0) / n).rings.push({ points, bottom, top });
  }

  /** A railing with thin bars from a to b, which are at foot height. It also stops the bike. */
  railing(a: V3, b: V3, height = 1.1): void {
    const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
    if (length < 0.05) return;
    const { rails } = this.at((a[0] + b[0]) / 2, (a[2] + b[2]) / 2);
    const { tx, ty } = worldToTile((a[0] + b[0]) / 2, (a[2] + b[2]) / 2);
    const o = tileOrigin(tx, ty);
    const low = 0.08;
    for (const [p, q] of [[a, b], [b, a]] as const) {
      const first = rails.position.length / 3;
      for (const [v, y, u] of [[p, low, 0], [q, low, length], [q, height, length], [p, height, 0]] as const) {
        rails.position.push(v[0] - o.x, v[1] + y, v[2] - o.z);
        rails.uv.push(u, ((y - low) / (height - low)) * BARS);
      }
      rails.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
    }
  }

  /** The content of the `transit` tiles. */
  farTiles(): Map<string, Omit<TileInput, 'layer' | 'tx' | 'ty'>> {
    const solid = this.far.tiles();
    const glass = this.glass.tiles();
    const lamps = sorted(this.lamps);
    const cm = (v: number): number => Math.round(v * 100) / 100;
    const out = new Map<string, Omit<TileInput, 'layer' | 'tx' | 'ty'>>();
    for (const id of new Set([...solid.keys(), ...glass.keys(), ...this.buckets.keys()])) {
      const b = this.buckets.get(id) ?? EMPTY();
      const o = tileOrigin(...(id.split('_').map(Number) as P));
      const meshes: NonNullable<TileInput['meshes']> = [];
      if (solid.has(id)) meshes.push(solid.get(id)!);
      if (glass.has(id)) meshes.push({ ...glass.get(id)!, material: 'transit-glass' });
      if (b.rails.index.length) {
        meshes.push({
          material: 'street-railing',
          position: { values: b.rails.position, type: 'i16', scale: 1 / 64 },
          uv: { values: b.rails.uv, type: 'u16', scale: 1 / 500 },
          index: new Uint32Array(b.rails.index),
        });
      }
      const points = b.rings.flatMap((r) => r.points.flatMap(([x, z]) => [x - o.x, z - o.z]));
      let start = 0;
      const starts = b.rings.map((r) => (start += r.points.length) - r.points.length);
      out.set(id, {
        meshes,
        decks: [...b.decks].map(([surface, { position, index }]) => ({ surface: surfaceId(surface), position: new Float32Array(position), index: new Uint32Array(index) })),
        blockers: {
          walls: new Float32Array(b.walls),
          circles: new Float32Array(b.circles),
          points: new Float32Array(points),
          starts: new Uint32Array(starts),
          heights: new Float32Array(b.rings.flatMap((r) => [r.bottom, r.top])),
        },
        data: { lamps: (lamps.get(id) ?? []).map(({ at: [x, y, z], radius, strength }) => [x - o.x, y, z - o.z, radius, strength].map(cm)) },
      });
    }
    return out;
  }

  /** The content of the `transit-details` tiles. */
  nearTiles(): Map<string, Omit<TileInput, 'layer' | 'tx' | 'ty'>> {
    const meshes = this.near.tiles();
    const plants = sorted(this.plants);
    const signs = sorted(this.signs);
    const cm = (v: number): number => Math.round(v * 100) / 100;
    return new Map([...new Set([...meshes.keys(), ...plants.keys(), ...signs.keys()])].map((id) => {
      const o = tileOrigin(...(id.split('_').map(Number) as P));
      const here = plants.get(id) ?? [];
      return [id, {
        meshes: meshes.has(id) ? [meshes.get(id)!] : [],
        instances: [...new Set(here.map((p) => p.model))].sort().map((model) => ({
          model,
          transform: new Float32Array(here.filter((p) => p.model === model).flatMap(({ at, yaw, scale }) => [at[0] - o.x, at[1], at[2] - o.z, yaw, scale].map(cm))),
        })),
        data: { signs: (signs.get(id) ?? []).map(({ at, ...rest }) => ({ ...rest, at: [cm(at[0] - o.x), cm(at[1]), cm(at[2] - o.z)], yaw: Math.round(rest.yaw * 1000) / 1000 })) },
      }];
    }));
  }
}

function sorted<T extends { at: V3 }>(things: T[]): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const t of things) {
    const { tx, ty } = worldToTile(t.at[0], t.at[2]);
    const id = tileId(tx, ty);
    out.set(id, [...(out.get(id) ?? []), t]);
  }
  return out;
}
