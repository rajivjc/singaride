/** Strips along lines. Everything is in world metres, x east and z south. */
import type { Point } from './road.ts';

export interface Strip {
  /** Convex, in order around the shape: left start, right start, right end, left end. */
  shape: [Point, Point, Point, Point];
  /** Distance along the line at each end. */
  from: number;
  to: number;
}

/** A line with its length measured, and the direction it runs in at every corner. */
export class Path {
  readonly points: Point[];
  /** Distance from the start to each point. */
  readonly at: number[] = [0];
  /**
   * Rightwards at each point, for the piece that ends there and the one that starts there.
   * On bends it is shared, and stretched so that strips keep their width. Where a line
   * doubles back there is no good shared direction, so each piece keeps its own.
   */
  private readonly right: [end: Point, start: Point][] = [];

  constructor(points: Point[]) {
    this.points = points.filter((p, i) => i === 0 || Math.hypot(p[0] - points[i - 1]![0], p[1] - points[i - 1]![1]) > 0.004);
    const ways: Point[] = [];
    for (let i = 1; i < this.points.length; i++) {
      const [a, b] = [this.points[i - 1]!, this.points[i]!];
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      this.at.push(this.at[i - 1]! + d);
      ways.push([(b[0] - a[0]) / d, (b[1] - a[1]) / d]);
    }
    const ring = this.closed;
    for (let i = 0; i < this.points.length; i++) {
      const before = ways[i - 1] ?? (ring ? ways.at(-1)! : ways[0]);
      const after = ways[i] ?? (ring ? ways[0]! : ways.at(-1));
      if (!before || !after) break;
      if (before[0] * after[0] + before[1] * after[1] < -0.1) {
        this.right.push([[-before[1], before[0]], [-after[1], after[0]]]);
        continue;
      }
      const x = before[0] + after[0];
      const z = before[1] + after[1];
      const n = Math.hypot(x, z) || 1;
      // z points south, so the right of (x, z) is (-z, x).
      const stretch = Math.min(2, 1 / Math.max(0.3, (x * after[0] + z * after[1]) / n));
      const right: Point = [(-z / n) * stretch, (x / n) * stretch];
      this.right.push([right, right]);
    }
  }

  get length(): number {
    return this.at.at(-1)!;
  }

  get closed(): boolean {
    const [a, b] = [this.points[0]!, this.points.at(-1)!];
    return this.points.length > 3 && Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.02;
  }

  /** The point `s` along and `across` to the right, and the direction there. */
  spot(s: number, across = 0): { point: Point; way: Point } {
    let i = 1;
    while (i < this.points.length - 1 && this.at[i]! < s) i++;
    const [a, b] = [this.points[i - 1]!, this.points[i]!];
    const d = this.at[i]! - this.at[i - 1]!;
    const t = (s - this.at[i - 1]!) / d;
    const way: Point = [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
    const [r0, r1] = [this.right[i - 1]![1], this.right[i]![0]];
    return {
      way,
      point: [
        a[0] + (b[0] - a[0]) * t + (r0[0] + (r1[0] - r0[0]) * t) * across,
        a[1] + (b[1] - a[1]) * t + (r0[1] + (r1[1] - r0[1]) * t) * across,
      ],
    };
  }

  /** A strip between two offsets to the right, from one distance to another. */
  *strips(left: number, right: number, from = 0, to = this.length, longest = 60): Generator<Strip> {
    const stops = [from, ...this.at.filter((s) => s > from + 0.01 && s < to - 0.01), to];
    for (let i = 1; i < stops.length; i++) {
      const n = Math.ceil((stops[i]! - stops[i - 1]!) / longest);
      for (let k = 0; k < n; k++) {
        const a = stops[i - 1]! + ((stops[i]! - stops[i - 1]!) * k) / n;
        const b = stops[i - 1]! + ((stops[i]! - stops[i - 1]!) * (k + 1)) / n;
        if (b - a < 1e-3) continue;
        // Just inside each end, so that a corner takes the piece it belongs to.
        const e = Math.min(1e-4, (b - a) / 4);
        yield {
          from: a,
          to: b,
          shape: [this.spot(a + e, left).point, this.spot(a + e, right).point, this.spot(b - e, right).point, this.spot(b - e, left).point],
        };
      }
    }
  }
}

/** The same numbers on every run, so that a rebuild gives the same tiles. */
export function randomFrom(...seeds: number[]): () => number {
  let a = seeds.reduce((h, s) => Math.imul(h ^ Math.round(s * 100), 0x9e3779b1), 0x2545f491);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
