import { Color, ShapeUtils, Vector2 } from 'three';
import type { P, V3 } from './places.ts';

/** Hex colour and, for see-through parts, how solid it is from 0 to 1. */
export type Paint = string | [string, number];

const add = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const sub = (a: V3, b: V3): V3 => add(a, b, -1);
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};
/** Any direction at right angles to `d`. */
const beside = (d: V3): V3 => unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]));

const colours = new Map<string, [number, number, number]>();
function linear(hex: string): [number, number, number] {
  let c = colours.get(hex);
  if (!c) colours.set(hex, (c = new Color(hex).toArray() as [number, number, number]));
  return c;
}

/** Collects triangles in one place. Faces are anticlockwise seen from the front. */
export class Draw {
  private position: number[] = [];
  private normal: number[] = [];
  private colour: number[] = [];
  private thin: number[] = [];
  private index: number[] = [];

  get triangles(): number {
    return this.index.length / 3;
  }

  private vertex(p: V3, n: V3, paint: Paint, radius = 0): number {
    const [hex, solid] = typeof paint === 'string' ? [paint, 1] : paint;
    this.position.push(p[0], p[1], p[2]);
    this.normal.push(n[0], n[1], n[2]);
    this.colour.push(...linear(hex), solid);
    this.thin.push(radius);
    return this.thin.length - 1;
  }

  quad(a: V3, b: V3, c: V3, d: V3, paint: Paint): void {
    const n = unit(cross(sub(c, a), sub(d, b)));
    const i = this.vertex(a, n, paint);
    this.vertex(b, n, paint);
    this.vertex(c, n, paint);
    this.vertex(d, n, paint);
    this.index.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }

  /** Smooth surface through a grid of points. Its front faces the way (across x along) points. */
  sheet(rows: V3[][], paint: Paint | ((row: number, column: number) => Paint)): void {
    const n = rows[0]!.length;
    const first = this.thin.length;
    rows.forEach((row, r) => row.forEach((p, i) => {
      const across = sub(row[Math.min(n - 1, i + 1)]!, row[Math.max(0, i - 1)]!);
      const along = sub(rows[Math.min(rows.length - 1, r + 1)]![i]!, rows[Math.max(0, r - 1)]![i]!);
      this.vertex(p, unit(cross(across, along)), typeof paint === 'function' ? paint(r, i) : paint);
    }));
    for (let r = 0; r + 1 < rows.length; r++) {
      for (let i = 0; i + 1 < n; i++) {
        const a = first + r * n + i;
        this.index.push(a, a + 1, a + n + 1, a, a + n + 1, a + n);
      }
    }
  }

  /** A round bar along a path. Ones thinner than a pixel are widened when drawn. */
  tube(path: V3[], radius: number | ((t: number) => number), sides: number, paint: Paint, capped = false): void {
    const n = path.length;
    if (n < 2) return;
    const first = this.thin.length;
    let u: V3 = [0, 0, 0];
    path.forEach((p, i) => {
      const d = unit(sub(path[Math.min(n - 1, i + 1)]!, path[Math.max(0, i - 1)]!));
      // Carry the last ring's direction along, so the bar doesn't twist.
      u = i === 0 ? beside(d) : unit(add(u, d, -dot(u, d)));
      const v = cross(d, u);
      const r = typeof radius === 'number' ? radius : radius(i / (n - 1));
      for (let k = 0; k < sides; k++) {
        const a = (k / sides) * Math.PI * 2;
        const out = add(add([0, 0, 0], u, Math.cos(a)), v, Math.sin(a));
        this.vertex(add(p, out, r), out, paint, r);
      }
    });
    for (let i = 0; i + 1 < n; i++) {
      for (let k = 0; k < sides; k++) {
        const a = first + i * sides + k;
        const b = first + i * sides + ((k + 1) % sides);
        this.index.push(a, b, b + sides, a, b + sides, a + sides);
      }
    }
    if (!capped) return;
    for (const [i, flip] of [[0, true], [n - 1, false]] as const) {
      const d = unit(sub(path[Math.min(n - 1, i + 1)]!, path[Math.max(0, i - 1)]!));
      const normal: V3 = flip ? [-d[0], -d[1], -d[2]] : d;
      const ring = first + i * sides;
      const start = this.thin.length;
      for (let k = 0; k < sides; k++) {
        const at = (ring + k) * 3;
        this.vertex([this.position[at]!, this.position[at + 1]!, this.position[at + 2]!], normal, paint);
      }
      for (let k = 1; k + 1 < sides; k++) {
        this.index.push(start, start + (flip ? k + 1 : k), start + (flip ? k : k + 1));
      }
    }
  }

  /** A square-edged bar from a to b. `up` is the direction its height is measured in. */
  beam(a: V3, b: V3, width: number, height: number, paint: Paint, up: V3 = [0, 1, 0]): void {
    const d = unit(sub(b, a));
    const side = unit(cross(d, up));
    const top = cross(side, d);
    const at = (p: V3, s: number, t: number): V3 => add(add(p, side, (s * width) / 2), top, (t * height) / 2);
    const [a0, a1, a2, a3] = [at(a, -1, -1), at(a, 1, -1), at(a, 1, 1), at(a, -1, 1)];
    const [b0, b1, b2, b3] = [at(b, -1, -1), at(b, 1, -1), at(b, 1, 1), at(b, -1, 1)];
    this.quad(a1, b1, b2, a2, paint);
    this.quad(b0, a0, a3, b3, paint);
    this.quad(a3, a2, b2, b3, paint);
    this.quad(a0, b0, b1, a1, paint);
    this.quad(a0, a1, a2, a3, paint);
    this.quad(b1, b0, b3, b2, paint);
  }

  /** A flat surface, facing up unless `down`. */
  floor(outer: P[], y: number, paint: Paint, holes: P[][] = [], down = false): void {
    const first = this.thin.length;
    for (const [x, z] of [outer, ...holes].flat()) this.vertex([x, y, z], [0, down ? -1 : 1, 0], paint);
    const points = [outer, ...holes].flat();
    const toVectors = (ring: P[]): Vector2[] => ring.map(([x, z]) => new Vector2(x, z));
    for (const [a, b, c] of ShapeUtils.triangulateShape(toVectors(outer), holes.map(toVectors)) as V3[]) {
      const [p, q, r] = [points[a]!, points[b]!, points[c]!];
      const up = (q[1] - p[1]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[1] - p[1]) > 0;
      if (up !== down) this.index.push(first + a, first + b, first + c);
      else this.index.push(first + a, first + c, first + b);
    }
  }

  /** Upright walls on a closed outline, facing away from its inside, or into it when `inwards`. */
  walls(ring: P[], bottom: number, top: number, paint: Paint, inwards = false): void {
    const area = ring.reduce((s, p, i) => {
      const q = ring[(i + 1) % ring.length]!;
      return s + p[0] * q[1] - q[0] * p[1];
    }, 0);
    const forwards = area > 0 === inwards;
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length]!;
      const [a, b] = forwards ? [p, q] : [q, p];
      this.quad([a[0], bottom, a[1]], [b[0], bottom, b[1]], [b[0], top, b[1]], [a[0], top, a[1]], paint);
    });
  }

  /** A slab or block with upright sides. */
  block(ring: P[], bottom: number, top: number, side: Paint, cap: Paint = side, holes: P[][] = []): void {
    this.walls(ring, bottom, top, side);
    for (const hole of holes) this.walls(hole, bottom, top, side, true);
    this.floor(ring, top, cap, holes);
    this.floor(ring, bottom, side, holes, true);
  }

  /** The finished arrays. Positions are stored relative to `origin`, so that numbers stay small. */
  shape(origin: V3 = [0, 0, 0]): Shape {
    const position = new Float32Array(this.position.map((v, i) => v - origin[i % 3]!));
    let reach = 0;
    for (let i = 0; i < position.length; i += 3) reach = Math.max(reach, Math.hypot(position[i]!, position[i + 1]!, position[i + 2]!));
    return {
      position, reach,
      normal: new Int8Array(this.normal.map((v) => Math.round(v * 127))),
      colour: new Uint8Array(this.colour.map((v) => Math.round(v * 255))),
      thin: new Float32Array(this.thin),
      index: this.thin.length > 65535 ? new Uint32Array(this.index) : new Uint16Array(this.index),
    };
  }
}

/** Triangles as plain arrays, which a worker can hand over without copying. */
export interface Shape {
  position: Float32Array;
  normal: Int8Array;
  colour: Uint8Array;
  thin: Float32Array;
  index: Uint16Array | Uint32Array;
  /** Distance from the origin to the furthest corner. */
  reach: number;
}

/** Several shapes as one. `ends` says where each one's part of the index stops. */
export interface Joined extends Shape {
  ends: number[];
}

/** Joins shapes, each moved by its own offset. Where there is no shape, its part is empty. */
export function join(shapes: (Shape | undefined)[], offsets: V3[]): Joined {
  const sum = (count: (s: Shape) => number): number => shapes.reduce((n, s) => n + (s ? count(s) : 0), 0);
  const corners = sum((s) => s.thin.length);
  const size = sum((s) => s.index.length);
  const out: Joined = {
    position: new Float32Array(corners * 3), normal: new Int8Array(corners * 3), colour: new Uint8Array(corners * 4),
    thin: new Float32Array(corners), index: corners > 65535 ? new Uint32Array(size) : new Uint16Array(size), reach: 0, ends: [],
  };
  let [first, end] = [0, 0];
  shapes.forEach((s, k) => {
    if (s) {
      const by = offsets[k]!;
      s.position.forEach((v, i) => (out.position[first * 3 + i] = v + by[i % 3]!));
      out.normal.set(s.normal, first * 3);
      out.colour.set(s.colour, first * 4);
      out.thin.set(s.thin, first);
      s.index.forEach((v, i) => (out.index[end + i] = v + first));
      out.reach = Math.max(out.reach, Math.hypot(...by) + s.reach);
      first += s.thin.length;
      end += s.index.length;
    }
    out.ends.push(end);
  });
  return out;
}

/** Moves an outline inwards by `d` metres, or outwards when negative. */
export function inset(ring: P[], d: number): P[] {
  const n = ring.length;
  const area = ring.reduce((s, p, i) => s + p[0] * ring[(i + 1) % n]![1] - ring[(i + 1) % n]![0] * p[1], 0);
  const k = area > 0 ? d : -d;
  return ring.map((p, i): P => {
    const a = ring[(i + n - 1) % n]!;
    const b = ring[(i + 1) % n]!;
    const la = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1;
    const lb = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
    const na: P = [-(p[1] - a[1]) / la, (p[0] - a[0]) / la];
    const nb: P = [-(b[1] - p[1]) / lb, (b[0] - p[0]) / lb];
    const m: P = [na[0] + nb[0], na[1] + nb[1]];
    const scale = k / Math.max(0.5, (m[0] ** 2 + m[1] ** 2) / 2);
    return [p[0] + m[0] * scale, p[1] + m[1] * scale];
  });
}

/** Evenly spaced points along a closed outline, with the direction of travel at each. */
export function along(ring: P[], gap: number): { x: number; z: number; dx: number; dz: number }[] {
  const lengths = ring.map((p, i) => Math.hypot(ring[(i + 1) % ring.length]![0] - p[0], ring[(i + 1) % ring.length]![1] - p[1]));
  const total = lengths.reduce((a, b) => a + b, 0);
  const n = Math.max(3, Math.round(total / gap));
  const out = [];
  for (let k = 0, i = 0, passed = 0; k < n; k++) {
    const want = (k / n) * total;
    while (passed + lengths[i]! < want) passed += lengths[i++]!;
    const [p, q] = [ring[i]!, ring[(i + 1) % ring.length]!];
    const t = (want - passed) / lengths[i]!;
    out.push({ x: p[0] + (q[0] - p[0]) * t, z: p[1] + (q[1] - p[1]) * t, dx: (q[0] - p[0]) / lengths[i]!, dz: (q[1] - p[1]) / lengths[i]! });
  }
  return out;
}
