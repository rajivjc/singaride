/** Solid shapes described by their distance to a point: negative inside, positive outside. */
export type V = readonly [number, number, number];

export interface Shape {
  /** Box that holds the shape: west, bottom, north, east, top, south. */
  box: [number, number, number, number, number, number];
  distance(x: number, y: number, z: number): number;
  /** How softly it melts into what came before, in metres. Zero keeps a hard crease. */
  blend: number;
  /** Cuts a hollow instead of adding. */
  cut?: boolean;
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));

/** An egg shape. `lean` tips it forwards, in radians. */
export function egg([cx, cy, cz]: V, [rx, ry, rz]: V, blend: number, options: { lean?: number; cut?: boolean } = {}): Shape {
  const { lean = 0, cut } = options;
  const c = Math.cos(lean);
  const s = Math.sin(lean);
  const reach = Math.max(rx, ry, rz);
  return {
    box: [cx - reach, cy - reach, cz - reach, cx + reach, cy + reach, cz + reach],
    blend,
    ...(cut ? { cut } : {}),
    distance(x, y, z) {
      const dx = x - cx;
      const dy = y - cy;
      const u = (dx * c - dy * s) / rx;
      const v = (dx * s + dy * c) / ry;
      const w = (z - cz) / rz;
      const k0 = Math.hypot(u, v, w);
      const k1 = Math.hypot(u / rx, v / ry, w / rz);
      return k1 === 0 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
    },
  };
}

/** A smooth curve through points, as `n` short pieces. */
export function curve(points: V[], n: number): V[] {
  const at = (i: number): V => points[clamp(i, 0, points.length - 1)]!;
  return Array.from({ length: n + 1 }, (_, k): V => {
    const t = (k / n) * (points.length - 1);
    const i = Math.min(points.length - 2, Math.floor(t));
    const f = t - i;
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const axis = (j: 0 | 1 | 2): number =>
      0.5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f ** 3);
    return [axis(0), axis(1), axis(2)];
  });
}

/** A rounded rod along a path, with its own thickness at every point. */
export function rod(path: V[], radius: (t: number) => number, blend: number): Shape {
  const r = path.map((_, i) => radius(i / (path.length - 1)));
  const most = Math.max(...r);
  const axis = (j: 0 | 1 | 2): number[] => path.map((p) => p[j]);
  const low = (j: 0 | 1 | 2): number => Math.min(...axis(j)) - most;
  const high = (j: 0 | 1 | 2): number => Math.max(...axis(j)) + most;
  return {
    box: [low(0), low(1), low(2), high(0), high(1), high(2)],
    blend,
    distance(x, y, z) {
      let best = Infinity;
      for (let i = 0; i + 1 < path.length; i++) {
        const a = path[i]!;
        const b = path[i + 1]!;
        const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
        const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy + (z - a[2]) * dz) / (dx * dx + dy * dy + dz * dz || 1));
        best = Math.min(best, Math.hypot(x - a[0] - dx * t, y - a[1] - dy * t, z - a[2] - dz * t) - lerp(r[i]!, r[i + 1]!, t));
      }
      return best;
    },
  };
}

/** The union of many shapes, quick to ask because far shapes are skipped. */
export class Field {
  private readonly cells = new Map<number, Shape[]>();
  private readonly size = 0.4;
  private readonly margin = 0.3;
  private readonly shapes: Shape[];

  constructor(shapes: Shape[]) {
    this.shapes = shapes;
  }

  private near(x: number, y: number, z: number): Shape[] {
    const s = this.size;
    const [i, j, k] = [Math.floor(x / s), Math.floor(y / s), Math.floor(z / s)];
    const key = ((i + 512) * 1024 + (j + 512)) * 1024 + (k + 512);
    let list = this.cells.get(key);
    if (!list) {
      const m = this.margin;
      list = this.shapes.filter(({ box: b }) =>
        b[0] - m < (i + 1) * s && b[3] + m > i * s && b[1] - m < (j + 1) * s && b[4] + m > j * s && b[2] - m < (k + 1) * s && b[5] + m > k * s);
      this.cells.set(key, list);
    }
    return list;
  }

  /** Exact close to the surface; further off it only promises "at least this far". */
  distance(x: number, y: number, z: number): number {
    let d: number = this.margin;
    for (const shape of this.near(x, y, z)) {
      const e = shape.distance(x, y, z);
      if (shape.cut) {
        const h = shape.blend ? Math.max(shape.blend - Math.abs(d + e), 0) / shape.blend : 0;
        d = Math.max(d, -e) + h * h * shape.blend * 0.25;
      } else {
        const h = shape.blend ? Math.max(shape.blend - Math.abs(d - e), 0) / shape.blend : 0;
        d = Math.min(d, e) - h * h * shape.blend * 0.25;
      }
    }
    return d;
  }
}
