import { LIGHT, cross, dot, sub, unit, type Mesher, type Pen, type V3 } from './mesher.ts';

/** A car's outer skin, as points that details can be laid on. `u` is metres from the nose. */
export interface Skin {
  /** A point on the right flank, `lift` metres off it. */
  side(u: number, y: number, lift: number): V3;
  /** A point on the bonnet, roof or boot. */
  top(u: number, x: number, lift: number): V3;
  /** A point on the nose or tail. */
  end(back: boolean, x: number, y: number, lift: number): V3;
  /** Half the width of the nose or tail at a height. */
  edge(back: boolean, y: number): number;
}

/** Where a skin has its edges: rows from nose to tail, each going up the right side to the middle of the roof. */
export function skinOf(cuts: readonly number[], rows: readonly (readonly V3[])[], length: number, bow: (u: number, x: number) => number): Skin {
  const find = (u: number): [number, number] => {
    let i = 0;
    while (i < cuts.length - 2 && cuts[i + 1]! < u) i++;
    return [i, Math.max(0, Math.min(1, (u - cuts[i]!) / (cuts[i + 1]! - cuts[i]!)))];
  };
  /** Where a row reaches a height, or how high it is at a distance from the middle. */
  const across = (row: readonly V3[], by: 0 | 1, v: number): V3 => {
    const up = by === 1 ? 1 : -1;
    for (let k = 1; k < row.length; k++) {
      const [a, b] = [row[k - 1]!, row[k]!];
      if (up * v > up * b[by] && k < row.length - 1) continue;
      const t = Math.max(0, Math.min(1, (v - a[by]) / (b[by] - a[by] || 1e-6)));
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    }
    return row[row.length - 1]!;
  };
  const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const on = (u: number, by: 0 | 1, v: number, lift: number): V3 => {
    const [i, f] = find(u);
    const [a, b] = [across(rows[i]!, by, v), across(rows[i + 1]!, by, v)];
    const p = mix(a, b, f);
    const d = by === 1 ? 0.01 : -0.01;
    const q = mix(across(rows[i]!, by, v + d), across(rows[i + 1]!, by, v + d), f);
    const n = unit(cross(sub(q, p), sub(b, a)));
    const s = dot(n, by === 1 ? [1, 0, 0] : [0, 1, 0]) < 0 ? -lift : lift;
    return [p[0] + n[0] * s, p[1] + n[1] * s, p[2] + n[2] * s];
  };
  return {
    side: (u, y, lift) => on(u, 1, y, lift),
    top: (u, x, lift) => {
      const [px, y, z] = on(u, 0, Math.abs(x), lift);
      return [x < 0 ? -px : px, y, z];
    },
    end: (back, x, y, lift) => {
      const u = back ? length : 0;
      return [x, y, u - length / 2 + bow(u, x) + (back ? lift : -lift)];
    },
    edge: (back, y) => across(rows[back ? rows.length - 1 : 0]!, 1, y)[0],
  };
}

type Pair = readonly [number, number];
const step = (line: readonly Pair[], v: number): number => {
  if (v <= line[0]![0]) return line[0]![1];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1]!, line[i]!];
    if (v <= b[0]) return a[1] + ((b[1] - a[1]) * (v - a[0])) / (b[0] - a[0]);
  }
  return line[line.length - 1]![1];
};

const flip = ([x, y, z]: V3): V3 => [-x, y, z];

/** Draws on a skin, the same on both sides. */
export class Finish {
  private readonly m: Mesher;
  private readonly on: Skin;
  constructor(m: Mesher, on: Skin) {
    this.m = m;
    this.on = on;
  }

  /** A sheet over a grid of points, facing `out`, and its mirror image. */
  private sheet(grid: V3[][], out: V3, pen: (i: number, j: number) => Pen, crease: number, both: boolean): void {
    const [a, b, c] = [grid[0]![0]!, grid[1]![0]!, grid[0]![1]!];
    const wrong = dot(cross(sub(b, a), sub(c, a)), out) < 0;
    const last = grid.length - 2;
    const draw = (g: V3[][], turn: boolean, look: (p: Pen) => Pen): void => {
      this.m.skin(turn ? [...g].reverse() : g, (i, j) => look(pen(turn ? last - i : i, j)), crease);
    };
    draw(grid, wrong, (p) => p);
    if (both) draw(grid.map((row) => row.map(flip)), !wrong, (p) => (p.light === LIGHT.right ? { ...p, light: LIGHT.left } : p));
  }

  /** A band along a line on the flanks, `wide` metres across. */
  flank(line: readonly Pair[], wide: number, pen: Pen, lift = 0.0035): void {
    this.ribbon(line, wide, pen, (u, y) => this.on.side(u, y, lift), [1, 0, 0], true, 0.035);
  }

  /** The same on the bonnet, roof or boot, by distance from the nose and from the middle. */
  top(line: readonly Pair[], wide: number, pen: Pen, both = true, lift = 0.0035): void {
    this.ribbon(line, wide, pen, (u, x) => this.on.top(u, x, lift), [0, 1, 0], both, 0.05);
  }

  /** The same on the nose or tail, by distance from the middle and height. */
  end(back: boolean, line: readonly Pair[], wide: number, pen: Pen, both = false, lift = 0.0035): void {
    this.ribbon(line, wide, pen, (x, y) => this.on.end(back, x, y, lift), [0, 0, back ? 1 : -1], both, 0.12);
  }

  private ribbon(line: readonly Pair[], wide: number, pen: Pen, at: (a: number, b: number) => V3, out: V3, both: boolean, pace: number): void {
    const points: Pair[] = [];
    line.forEach((p, i) => {
      if (!i) return void points.push(p);
      const from = line[i - 1]!;
      const n = Math.max(1, Math.ceil(Math.hypot(p[0] - from[0], p[1] - from[1]) / pace));
      for (let k = 1; k <= n; k++) points.push([from[0] + ((p[0] - from[0]) * k) / n, from[1] + ((p[1] - from[1]) * k) / n]);
    });
    const grid = points.map(([a, b], i) => {
      const [p, q] = [points[Math.max(0, i - 1)]!, points[Math.min(points.length - 1, i + 1)]!];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const [da, db] = [(-(q[1] - p[1]) / l) * wide / 2, ((q[0] - p[0]) / l) * wide / 2];
      return [at(a - da, b - db), at(a + da, b + db)];
    });
    this.sheet(grid, out, () => pen, 0.75, both);
  }

  /** A flat patch on the nose or tail. */
  patch(back: boolean, x0: number, x1: number, y0: number, y1: number, pen: Pen, lift: number, both = false): void {
    this.end(back, [[x0, (y0 + y1) / 2], [x1, (y0 + y1) / 2]], y1 - y0, pen, both, lift);
  }

  /** A lamp that wraps round a corner. */
  lamp(back: boolean, length: number, ref: (u: number) => number, upper: readonly Pair[], lower: readonly Pair[]): Lamp {
    const at = (p: number, f: number, lift: number): V3 => {
      const u = back ? length - Math.max(0, p) : Math.max(0, p);
      const [hi, lo] = [ref(u) - step(upper, p), ref(u) - step(lower, p)];
      const y = lo + (hi - lo) * f;
      if (p > 0) return this.on.side(u, y, lift);
      const face = this.on.end(back, this.on.edge(back, y) + p, y, lift);
      // Right on the corner, stand off both ways.
      return p === 0 ? [face[0] + lift * 0.7, face[1], face[2]] : face;
    };
    const out: V3 = [0.7, 0, back ? 0.7 : -0.7];
    return {
      band: (p0, p1, f0, f1, pen, lift, steps, ribs = 0) => {
        const list = [p0, p1];
        for (let i = 1; i < steps; i++) list.push(p0 + ((p1 - p0) * i) / steps);
        // Follow the skin round the bend.
        for (const c of [0, ...BEND, 0.1, 0.12, 0.22, 0.3]) if (c > p0 && c < p1) list.push(c);
        list.sort((a, b) => a - b);
        const cols = list.filter((p, i) => !i || p - list[i - 1]! > 0.002);
        const grid = cols.map((p, i) => (steps > 7 ? [0, 0.25, 0.5, 0.75, 1] : [0, 0.5, 1]).map((t) => at(p, f0 + (f1 - f0) * t, lift + (ribs && i % 2 ? ribs : 0))));
        this.sheet(grid, out, () => pen, ribs ? 0.9999 : 0.75, true);
      },
      disc: (p, f, r, pens) => {
        const c = at(p, f, 0.008);
        const n = unit(sub(at(p, f, 0.02), at(p, f, 0.01)));
        const right = unit(cross([0, 1, 0], n));
        const up = cross(n, right);
        const rings = [[1, 0], [0.8, 0.006], [0.62, 0], [0.3, 0.008], [0, 0.01]].map(([k, h]) => Array.from({ length: 15 }, (_, i): V3 => {
          const a = (i / 14) * Math.PI * 2;
          const [x, y] = [Math.cos(a) * r * k!, Math.sin(a) * r * k!];
          return [0, 1, 2].map((d) => c[d]! + right[d]! * x + up[d]! * y + n[d]! * h!) as unknown as V3;
        }));
        this.sheet(rings, n, (i) => pens[Math.min(i, pens.length - 1)]!, 0.6, true);
      },
    };
  }
}

/** Metres from the corner at which the skin bends round it. */
export const BEND = [0.004, 0.014, 0.032, 0.06] as const;

export interface Lamp {
  /** From `p0` to `p1` metres past the corner, and between two shares of the lamp's height. `ribs` makes every other column stand out. */
  band(p0: number, p1: number, f0: number, f1: number, pen: Pen, lift: number, steps: number, ribs?: number): void;
  /** A round reflector, with a pen for each ring from the outside in. */
  disc(p: number, f: number, r: number, pens: readonly Pen[]): void;
}
