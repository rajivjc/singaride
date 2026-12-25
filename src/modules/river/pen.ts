import { BufferAttribute, BufferGeometry, ShapeUtils, Vector2 } from 'three';
import { TILE_SIZE, tileId, tileOrigin, worldToTile } from '../../world/grid.ts';
import type { TileInput } from '../../world/tilefile.ts';
import { kindId, type Kind } from './paint.ts';

export type V3 = [number, number, number];
export type P = [number, number];

export interface Paint {
  colour: string;
  kind: Kind;
  size: number;
}

export const paint = (colour: string, kind: Kind = 'paint', size = 1): Paint => ({ colour, kind, size });

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const range = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
/** Whole number of equal steps covering `length`, each about `step`. */
export const split = (length: number, step: number): number => Math.max(1, Math.round(length / step));

/** Where local metres sit in the world: u forward, y up, v to the right. */
interface Frame {
  x: number;
  y: number;
  z: number;
  ux: number;
  uz: number;
}

/**
 * Draws in world metres, through a movable frame, and sorts the triangles into
 * tiles at the end. Every shape works out which way is outwards for itself.
 */
export class Pen {
  private position: number[] = [];
  private colour: number[] = [];
  private made: number[] = [];
  private index: number[] = [];
  private frame: Frame = { x: 0, y: 0, z: 0, ux: 1, uz: 0 };

  get triangles(): number {
    return this.index.length / 3;
  }

  /** Draws with (x, y, z) as the origin and u along (ux, uz), inside the current frame. */
  at([x, y, z]: V3, [ux, uz]: P, draw: () => void): void {
    const old = this.frame;
    const [px, py, pz] = this.place([x, y, z]);
    const l = Math.hypot(ux, uz);
    const [a, b] = [ux / l, uz / l];
    this.frame = { x: px, y: py, z: pz, ux: old.ux * a - old.uz * b, uz: old.uz * a + old.ux * b };
    draw();
    this.frame = old;
  }

  /** World position of a point in the current frame. */
  place([u, y, v]: V3): V3 {
    const { x, y: h, z, ux, uz } = this.frame;
    return [x + ux * u - uz * v, h + y, z + uz * u + ux * v];
  }

  vertex(p: V3, { colour, kind, size }: Paint): number {
    if (!/^#[0-9a-f]{6}$/i.test(colour)) throw new Error(`Bad colour "${colour}"`);
    const n = parseInt(colour.slice(1), 16);
    this.position.push(...this.place(p));
    this.colour.push((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
    this.made.push(kindId(kind), size);
    return this.position.length / 3 - 1;
  }

  /** A flat convex face. With `inside`, a point behind it, the corners may run either way. */
  face(points: V3[], p: Paint, inside?: V3): void {
    let ring = points;
    if (inside) {
      let normal: V3 = [0, 0, 0];
      for (let i = 1; i + 1 < ring.length; i++) {
        const n = cross(sub(ring[i]!, ring[0]!), sub(ring[i + 1]!, ring[0]!));
        normal = [normal[0] + n[0], normal[1] + n[1], normal[2] + n[2]];
      }
      if (dot(normal, sub(ring[0]!, inside)) < 0) ring = [...ring].reverse();
    }
    const first = ring.map((q) => this.vertex(q, p))[0]!;
    for (let i = 1; i + 1 < ring.length; i++) this.index.push(first, first + i, first + i + 1);
  }

  /** A box between two corners. `open` leaves out faces nobody can see: 'top', 'bottom', 'ends'. */
  box(u0: number, u1: number, y0: number, y1: number, v0: number, v1: number, p: Paint, open = ''): void {
    const c: V3 = [(u0 + u1) / 2, (y0 + y1) / 2, (v0 + v1) / 2];
    this.face([[u0, y0, v0], [u1, y0, v0], [u1, y1, v0], [u0, y1, v0]], p, c);
    this.face([[u0, y0, v1], [u1, y0, v1], [u1, y1, v1], [u0, y1, v1]], p, c);
    if (!open.includes('ends')) {
      this.face([[u0, y0, v0], [u0, y0, v1], [u0, y1, v1], [u0, y1, v0]], p, c);
      this.face([[u1, y0, v0], [u1, y0, v1], [u1, y1, v1], [u1, y1, v0]], p, c);
    }
    if (!open.includes('top')) this.face([[u0, y1, v0], [u1, y1, v0], [u1, y1, v1], [u0, y1, v1]], p, c);
    if (!open.includes('bottom')) this.face([[u0, y0, v0], [u1, y0, v0], [u1, y0, v1], [u0, y0, v1]], p, c);
  }

  /** A box centred on (u, v). */
  block(u: number, v: number, along: number, across: number, y0: number, y1: number, p: Paint, open = ''): void {
    this.box(u - along / 2, u + along / 2, y0, y1, v - across / 2, v + across / 2, p, open);
  }

  /** A straight bar from a to b, `wide` sideways and `deep` the other way. */
  bar(a: V3, b: V3, wide: number, deep: number, p: Paint, ends = false): void {
    const d = unit(sub(b, a));
    const s = unit(cross(d, Math.abs(d[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0]));
    const t = cross(s, d);
    const corner = (q: V3, i: number, j: number): V3 => [0, 1, 2].map((k) => q[k]! + s[k]! * i * wide / 2 + t[k]! * j * deep / 2) as V3;
    const c: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    const around: P[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    around.forEach(([i, j], k) => {
      const [m, n] = around[(k + 1) % 4]!;
      this.face([corner(a, i, j), corner(a, m, n), corner(b, m, n), corner(b, i, j)], p, c);
    });
    if (!ends) return;
    for (const q of [a, b]) this.face(around.map(([i, j]) => corner(q, i, j)), p, c);
  }

  /** A run of bars through points, sharing nothing, for chords and rails. */
  bars(path: V3[], wide: number, deep: number, p: Paint): void {
    for (let i = 0; i + 1 < path.length; i++) this.bar(path[i]!, path[i + 1]!, wide, deep, p);
  }

  /** A smooth sheet through rows of points. `inside` picks which way is out for closed shapes. */
  sheet(rows: V3[][], p: Paint, inside?: V3): void {
    const n = rows[0]!.length;
    const first = this.position.length / 3;
    for (const row of rows) for (const q of row) this.vertex(q, p);
    let flip = false;
    if (inside) {
      let sum = 0;
      for (let r = 0; r + 1 < rows.length; r++) {
        for (let i = 0; i + 1 < n; i++) {
          const a = rows[r]![i]!;
          sum += dot(cross(sub(rows[r]![i + 1]!, a), sub(rows[r + 1]![i]!, a)), sub(a, inside));
          const b = rows[r + 1]![i + 1]!;
          sum += dot(cross(sub(rows[r + 1]![i]!, b), sub(rows[r]![i + 1]!, b)), sub(b, inside));
        }
      }
      flip = sum < 0;
    }
    for (let r = 0; r + 1 < rows.length; r++) {
      for (let i = 0; i + 1 < n; i++) {
        const a = first + r * n + i;
        if (flip) this.index.push(a, a + n + 1, a + 1, a, a + n, a + n + 1);
        else this.index.push(a, a + 1, a + n + 1, a, a + n + 1, a + n);
      }
    }
  }

  /** A round shape turned about an upright line. The profile lists [radius, height] upwards. */
  turned(u: number, v: number, profile: P[], sides: number, p: Paint): void {
    const rows = profile.map(([r, y]) => range(sides + 1).map((i): V3 => {
      const a = (i / sides) * Math.PI * 2;
      return [u + Math.cos(a) * r, y, v + Math.sin(a) * r];
    }));
    this.sheet(rows, p, [u, (profile[0]![1] + profile.at(-1)![1]) / 2, v]);
  }

  /** A round rod along a path. */
  tube(path: V3[], radius: number | ((t: number) => number), sides: number, p: Paint): void {
    const rows = path.map((q, i) => {
      const d = unit(sub(path[Math.min(path.length - 1, i + 1)]!, path[Math.max(0, i - 1)]!));
      const s = unit(cross(d, Math.abs(d[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0]));
      const t = cross(s, d);
      const r = typeof radius === 'number' ? radius : radius(i / (path.length - 1));
      return range(sides + 1).map((k): V3 => {
        const a = (k / sides) * Math.PI * 2;
        return [0, 1, 2].map((m) => q[m]! + s[m]! * Math.cos(a) * r + t[m]! * Math.sin(a) * r) as V3;
      });
    });
    const middle = path[path.length >> 1]!;
    this.sheet(rows, p, middle);
  }

  /** A ball, or a squashed one. */
  ball([u, y, v]: V3, r: number, p: Paint, tall = r, sides = 8): void {
    const n = Math.max(3, sides / 2);
    this.turned(u, v, range(n + 1).map((i): P => {
      const a = (i / n) * Math.PI;
      return [Math.sin(a) * r, y - Math.cos(a) * tall];
    }), sides, p);
  }

  /** A flat plate with any outline in u and y, from v0 to v1. `skip` leaves out edges by number. */
  plate(outline: P[], v0: number, v1: number, p: Paint, edge: Paint | null = p, holes: P[][] = []): void {
    const rings = [outline, ...holes];
    const corners = rings.flat();
    const vectors = rings.map((r) => r.map(([a, b]) => new Vector2(a, b)));
    const triangles = ShapeUtils.triangulateShape(vectors[0]!, vectors.slice(1));
    for (const [v, other] of [[v0, v1], [v1, v0]] as const) {
      for (const t of triangles) this.face(t.map((i): V3 => [corners[i!]![0], corners[i!]![1], v]), p, [corners[t[0]!]![0], corners[t[0]!]![1], other]);
    }
    if (!edge) return;
    for (const [n, ring] of rings.entries()) {
      const flat = ring.map(([a, b]) => new Vector2(a, b));
      const turn = (ShapeUtils.isClockWise(flat) ? -1 : 1) * (n ? -1 : 1);
      ring.forEach(([a, b], i) => {
        const [c, d] = ring[(i + 1) % ring.length]!;
        // Just behind the edge, on the solid side.
        const l = Math.hypot(c - a, d - b) || 1;
        const behind: V3 = [(a + c) / 2 - ((d - b) / l) * turn * 0.01, (b + d) / 2 + ((c - a) / l) * turn * 0.01, (v0 + v1) / 2];
        this.face([[a, b, v0], [c, d, v0], [c, d, v1], [a, b, v1]], edge, behind);
      });
    }
  }

  /** An upright solid with any outline in u and v. */
  prism(outline: P[], y0: number, y1: number, side: Paint, top: Paint | null = side, under = false): void {
    const ring = ShapeUtils.isClockWise(outline.map(([a, b]) => new Vector2(a, b))) ? outline : [...outline].reverse();
    ring.forEach(([a, b], i) => {
      const [c, d] = ring[(i + 1) % ring.length]!;
      const l = Math.hypot(c - a, d - b) || 1;
      // Clockwise in (u, v), so the solid is on the right of travel here.
      const behind: V3 = [(a + c) / 2 + ((d - b) / l) * 0.01, (y0 + y1) / 2, (b + d) / 2 - ((c - a) / l) * 0.01];
      this.face([[a, y0, b], [c, y0, d], [c, y1, d], [a, y1, b]], side, behind);
    });
    const triangles = ShapeUtils.triangulateShape(ring.map(([a, b]) => new Vector2(a, b)), []);
    for (const t of triangles) {
      const at = (y: number): V3[] => t.map((i): V3 => [ring[i!]![0], y, ring[i!]![1]]);
      const [a, b] = ring[t[0]!]!;
      if (top) this.face(at(y1), top, [a, y1 - 1, b]);
      if (under) this.face(at(y0), side, [a, y0 + 1, b]);
    }
  }

  /** The triangles of each tile, by the tile their middle is in. */
  tiles(): Map<string, NonNullable<TileInput['meshes']>[number]> {
    const sorted = new Map<string, number[]>();
    for (let i = 0; i < this.index.length; i += 3) {
      const t = this.index.slice(i, i + 3);
      const mid = (axis: number): number => t.reduce((s, k) => s + this.position[k * 3 + axis]!, 0) / 3;
      const { tx, ty } = worldToTile(mid(0), mid(2));
      const key = tileId(tx, ty);
      const list = sorted.get(key);
      if (list) list.push(...t);
      else sorted.set(key, [...t]);
    }
    const out = new Map<string, NonNullable<TileInput['meshes']>[number]>();
    for (const [key, triangles] of sorted) out.set(key, this.pack(key, triangles));
    return out;
  }

  /** Everything drawn so far, for models that the app makes when it starts. */
  geometry(): BufferGeometry {
    const out = new BufferGeometry();
    out.setAttribute('position', new BufferAttribute(new Float32Array(this.position), 3));
    out.setAttribute('color', new BufferAttribute(new Float32Array(this.colour), 3));
    out.setAttribute('uv', new BufferAttribute(new Float32Array(this.made), 2));
    out.setIndex(this.index);
    out.computeVertexNormals();
    return out;
  }

  private pack(key: string, triangles: number[]): NonNullable<TileInput['meshes']>[number] {
    const [tx, ty] = key.split('_').map(Number) as P;
    const o = tileOrigin(tx, ty);
    const renumber = new Map<number, number>();
    const position: number[] = [];
    const color: number[] = [];
    const uv: number[] = [];
    const index = triangles.map((k) => {
      let n = renumber.get(k);
      if (n === undefined) {
        n = renumber.size;
        renumber.set(k, n);
        position.push(this.position[k * 3]! - o.x, this.position[k * 3 + 1]!, this.position[k * 3 + 2]! - o.z);
        for (let c = 0; c < 3; c++) color.push(this.colour[k * 3 + c]!);
        uv.push(this.made[k * 2]!, this.made[k * 2 + 1]!);
      }
      return n;
    });
    // Steps of 8 mm where they fit, for thin bars.
    const near = position.every((v) => Math.abs(v) < TILE_SIZE - 0.1);
    return {
      material: 'river',
      position: { values: position, type: 'i16', scale: near ? 1 / 127.9 : 1 / 64 },
      color: { values: color, type: 'u8', scale: 1 / 255 },
      uv: { values: uv, type: 'u8', scale: 1 / 20 },
      index: renumber.size <= 65536 ? new Uint16Array(index) : new Uint32Array(index),
    };
  }
}
