/** Draws the dragon into plain lists of corners, in metres. */
import { ShapeUtils, Vector2 } from 'three';
import type { P, V3 } from './place.ts';

/** What a surface is made of. The shader in surface.ts tells them apart by number. */
export const KIND = { cement: 0, mosaic: 1, paint: 2, tile: 3, sand: 4, chute: 5, wood: 6 } as const;
export type Kind = keyof typeof KIND;

/** From one small glass tile to the next. */
export const MOSAIC_STEP = 0.0285;

export interface Lines {
  position: Float32Array;
  normal: Float32Array;
  uv: Float32Array;
  color: Float32Array;
  kind: Float32Array;
  index: Uint32Array;
}

const rgb = (hex: string): V3 => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as V3;
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const less = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = (a: V3): V3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Positive for an outline that runs anticlockwise with y up. */
export const areaOf = (ring: readonly P[]): number =>
  ring.reduce((sum, p, i) => sum + p[0] * ring[(i + 1) % ring.length]![1] - ring[(i + 1) % ring.length]![0] * p[1], 0) / 2;

/** Moves every side of an outline inwards. */
export function inset(ring: readonly P[], by: number): P[] {
  const sign = Math.sign(areaOf(ring));
  return ring.map((p, i) => {
    const [a, b] = [ring[(i + ring.length - 1) % ring.length]!, ring[(i + 1) % ring.length]!];
    const inward = (from: P, to: P): P => {
      const l = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
      return [(-(to[1] - from[1]) / l) * sign, ((to[0] - from[0]) / l) * sign];
    };
    const [m, n] = [inward(a, p), inward(p, b)];
    // At a sharp corner the full distance would shoot far past it.
    const k = by / Math.max(0.35, 1 + m[0] * n[0] + m[1] * n[1]);
    return [p[0] + (m[0] + n[0]) * k, p[1] + (m[1] + n[1]) * k];
  });
}

export class Pen {
  private position: number[] = [];
  private normal: number[] = [];
  private uv: number[] = [];
  private color: number[] = [];
  private kinds: number[] = [];
  private index: number[] = [];

  get triangles(): number {
    return this.index.length / 3;
  }

  corner(at: V3, normal: V3, uv: P, colour: V3, kind: Kind): number {
    this.position.push(...at);
    this.normal.push(...normal);
    this.uv.push(...uv);
    this.color.push(...colour);
    this.kinds.push(KIND[kind]);
    return this.kinds.length - 1;
  }

  private at(i: number): V3 {
    return [this.position[i * 3]!, this.position[i * 3 + 1]!, this.position[i * 3 + 2]!];
  }

  /** A triangle whose front is the side its corners' normals are on. */
  triangle(a: number, b: number, c: number): void {
    const [p, q, r] = [this.at(a), this.at(b), this.at(c)];
    const n: V3 = [this.normal[a * 3]!, this.normal[a * 3 + 1]!, this.normal[a * 3 + 2]!];
    if (dot(cross(less(q, p), less(r, p)), n) >= 0) this.index.push(a, b, c);
    else this.index.push(a, c, b);
  }

  /** A flat outline with holes. `to` puts its points in place. */
  flat(outer: readonly P[], holes: readonly P[][], to: (p: P) => V3, normal: V3, colour: string, kind: Kind, shift: P = [0, 0]): void {
    const c = rgb(colour);
    const shape = (ring: readonly P[], left: boolean): Vector2[] => {
      const v = ring.map(([x, y]) => new Vector2(x, y));
      return areaOf(ring) > 0 === left ? v : v.reverse();
    };
    const [o, h] = [shape(outer, true), holes.map((r) => shape(r, false))];
    const ids = [o, ...h].flat().map(({ x, y }) => this.corner(to([x, y]), normal, [x + shift[0], y + shift[1]], c, kind));
    for (const [a, b, d] of ShapeUtils.triangulateShape(o, h) as [number, number, number][]) this.triangle(ids[a]!, ids[b]!, ids[d]!);
  }

  /** Four corners in order round the edge. The first side runs along u. */
  quad(corners: [V3, V3, V3, V3], colour: string, kind: Kind, away: V3, uv?: [P, P, P, P]): void {
    const [a, b, c, d] = corners;
    let n = unit(cross(less(c, a), less(d, b)));
    if (dot(n, away) < 0) n = [-n[0], -n[1], -n[2]];
    const [u, v] = [Math.hypot(...less(b, a)), Math.hypot(...less(d, a))];
    const at = uv ?? [[0, 0], [u, 0], [u, v], [0, v]];
    const ids = corners.map((p, i) => this.corner(p, n, at[i]!, rgb(colour), kind)) as [number, number, number, number];
    this.triangle(ids[0], ids[1], ids[2]);
    this.triangle(ids[0], ids[2], ids[3]);
  }

  /** A box between two corners, turned about the upright axis at `at`. */
  box(at: V3, turn: number, size: V3, colour: string, kind: Kind): void {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    const p = (x: number, y: number, z: number): V3 => [at[0] + (x * c - z * s) * size[0] / 2, at[1] + y * size[1], at[2] + (x * s + z * c) * size[2] / 2];
    const sizes = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
    for (const [x, z] of sizes) {
      const q = (k: number, y: number): V3 => p(x || k, y, z || k);
      this.quad([q(-1, 0), q(1, 0), q(1, 1), q(-1, 1)], colour, kind, [x * c - z * s, 0, x * s + z * c]);
    }
    this.quad([p(-1, 1, -1), p(1, 1, -1), p(1, 1, 1), p(-1, 1, 1)], colour, kind, [0, 1, 0]);
    this.quad([p(-1, 0, -1), p(1, 0, -1), p(1, 0, 1), p(-1, 0, 1)], colour, kind, [0, -1, 0]);
  }

  /** A round pipe along a path. */
  pipe(path: readonly V3[], radius: number, sides: number, colour: string, closed = false, kind: Kind = 'paint'): void {
    const c = rgb(colour);
    const n = path.length;
    let before: V3 = [0, 1, 0];
    const rows: number[][] = [];
    let along = 0;
    for (let i = 0; i < n + (closed ? 1 : 0); i++) {
      const p = path[i % n]!;
      const [a, b] = closed ? [path[(i + n - 1) % n]!, path[(i + 1) % n]!] : [path[Math.max(0, i - 1)]!, path[Math.min(n - 1, i + 1)]!];
      const t = unit(less(b, a));
      if (!i && Math.abs(t[1]) > 0.9) before = [1, 0, 0];
      const k = dot(before, t);
      const u = unit([before[0] - t[0] * k, before[1] - t[1] * k, before[2] - t[2] * k]);
      const v = cross(t, u);
      before = u;
      if (i) along += Math.hypot(...less(p, path[i - 1]!));
      rows.push(Array.from({ length: sides + 1 }, (_, j) => {
        const g = (j / sides) * Math.PI * 2;
        const m: V3 = [0, 1, 2].map((x) => u[x]! * Math.cos(g) + v[x]! * Math.sin(g)) as V3;
        return this.corner([p[0] + m[0] * radius, p[1] + m[1] * radius, p[2] + m[2] * radius], m, [along, (j / sides) * radius * 6.28], c, kind);
      }));
    }
    for (let i = 1; i < rows.length; i++) for (let j = 0; j < sides; j++) {
      const [a, b, d, e] = [rows[i - 1]![j]!, rows[i - 1]![j + 1]!, rows[i]![j + 1]!, rows[i]![j]!];
      this.triangle(a, b, d);
      this.triangle(a, d, e);
    }
  }

  done(): Lines {
    return {
      position: new Float32Array(this.position), normal: new Float32Array(this.normal), uv: new Float32Array(this.uv),
      color: new Float32Array(this.color), kind: new Float32Array(this.kinds), index: new Uint32Array(this.index),
    };
  }
}
