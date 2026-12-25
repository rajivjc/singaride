/** Walls with real arched openings, cresting and mouldings, for mosques and other arcaded buildings. */
import type { Mesh, Paint, V3 } from './mesh.ts';
import { circle, triangulate, type P, type Ring } from './shape.ts';

export type ArchKind = 'pointed' | 'foil' | 'round';

/**
 * An arched outline from the bottom left, over the top, to the bottom right.
 * `foil` scallops the head, with its points towards the middle.
 */
export function archPath(kind: ArchKind, width: number, height: number, sides = width < 1.3 ? 2 : 4): P[] {
  const half = width / 2;
  const rise = kind === 'round' ? half : Math.min(width * 0.68, height * 0.8);
  const spring = height - rise;
  // Each side of the head is part of a circle centred on the springing line.
  const radius = (half * half + rise * rise) / width;
  const sweep = Math.asin(Math.min(1, rise / radius));
  const end = radius > half ? sweep : Math.PI - sweep;
  const side = (t: number): P => {
    const a = end * t;
    return [-half + radius - Math.cos(a) * radius, spring + Math.sin(a) * radius];
  };
  const left: P[] = [[-half, 0]];
  // A wide arch gets rounded scallops. On a small one each is a single bend.
  const steps = kind === 'foil' ? (width > 3 ? 14 : 7) : sides;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const [x, y] = side(t);
    if (kind !== 'foil') {
      left.push([x, y]);
      continue;
    }
    // Three and a half scallops a side, so that one sits at the very top.
    const cusp = 1 - Math.abs(Math.sin(((t * 3.5) % 1) * Math.PI));
    const pull = cusp ** 1.6 * width * 0.075 * (t === 0 ? 0 : 1);
    const a = end * t;
    left.push([x + Math.cos(a) * pull, y - Math.sin(a) * pull]);
  }
  const right = left.slice(0, -1).reverse().map(([x, y]): P => [-x, y]);
  return [...left, ...right];
}

/** How high an arch reaches at a distance from its middle. */
export function archTop(path: P[], x: number): number {
  let top = 0;
  for (let i = 0; i + 1 < path.length; i++) {
    const [a, b] = [path[i]!, path[i + 1]!];
    if ((a[0] - x) * (b[0] - x) > 0 || a[0] === b[0]) continue;
    top = Math.max(top, a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]));
  }
  return top;
}

export interface Opening {
  /** Middle, measured along the wall. */
  s: number;
  y: number;
  width: number;
  height: number;
  kind: ArchKind;
  /** How far back the window or door sits. */
  deep: number;
  fill: Paint | 'glass' | 'open';
  /** Width of the raised band around the arch. */
  band?: number;
  bars?: { across: number; up: number; paint: Paint; round?: boolean };
  /** A pair of wooden casements up to where the arch springs, with pale cusped tracery above. */
  leaves?: { wood: Paint; stone: Paint };
}

const GLASS: Paint = { facade: 'punched', colour: '#b9b2a0' };
/** One clear pane in the `punched` pattern. */
const PANE = [0.118, 0.135, 0.236, 0.36] as const;
const PANES_DARK: Paint = { facade: 'plain', colour: '#3a3f40' };

/** Draws on an upright wall: `s` runs along it, `y` up, and `out` towards the viewer. */
export class WallFace {
  readonly length: number;
  readonly ux: number;
  readonly uz: number;
  private a: P;
  private base: number;

  /** From a to b with the outside on the same side as `Mesh.wall`. `base` is added to every height. */
  constructor(a: P, b: P, base: number) {
    this.a = a;
    this.base = base;
    this.length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    this.ux = (b[0] - a[0]) / this.length;
    this.uz = (b[1] - a[1]) / this.length;
  }

  at(s: number, y: number, out = 0): V3 {
    return [this.a[0] + this.ux * s - this.uz * out, this.base + y, this.a[1] + this.uz * s + this.ux * out];
  }

  /** A flat shape given in (s, y), with holes. */
  plate(mesh: Mesh, outer: P[], out: number, paint: Paint, holes: P[][] = [], back = false): void {
    const points = [outer, ...holes].flat();
    const first = points.map(([s, y]) => mesh.vertex(this.at(s, y, out), [s / 4, y / 4], paint));
    for (const [a, b, c] of triangulate(outer, holes)) {
      const [p, q, r] = [points[a]!, points[b]!, points[c]!];
      const turn = (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
      if (turn > 0 !== back) mesh.triangle(first[a]!, first[b]!, first[c]!);
      else mesh.triangle(first[a]!, first[c]!, first[b]!);
    }
  }

  /** A box fixed to the wall. */
  block(mesh: Mesh, s0: number, s1: number, y0: number, y1: number, out: number, paint: Paint, from = 0): void {
    const m = this.at((s0 + s1) / 2, 0, (out + from) / 2);
    mesh.box(m[0], m[2], this.ux, this.uz, s1 - s0, out - from, this.base + y0, this.base + y1, paint, paint, true);
  }

  /** A thin bar whose back and ends are hidden. */
  private bar(mesh: Mesh, s0: number, s1: number, y0: number, y1: number, out: number, from: number, paint: Paint): void {
    const q = (a: V3, b: V3, c: V3, d: V3): void => mesh.quad(a, b, c, d, paint, [0, 0, 0.1, 0.1]);
    q(this.at(s0, y0, out), this.at(s1, y0, out), this.at(s1, y1, out), this.at(s0, y1, out));
    if (s1 - s0 > y1 - y0) return q(this.at(s0, y0, from), this.at(s1, y0, from), this.at(s1, y0, out), this.at(s0, y0, out));
    q(this.at(s0, y0, from), this.at(s0, y0, out), this.at(s0, y1, out), this.at(s0, y1, from));
    q(this.at(s1, y0, out), this.at(s1, y0, from), this.at(s1, y1, from), this.at(s1, y1, out));
  }

  /** The outer edge of a flat shape that stands proud of the wall. `path` runs clockwise seen from the front. */
  private edge(mesh: Mesh, path: P[], from: number, to: number, paint: Paint): void {
    for (let i = 0; i + 1 < path.length; i++) {
      const [p, q] = [path[i]!, path[i + 1]!];
      if (Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.01) continue;
      mesh.quad(this.at(...p, from), this.at(...q, from), this.at(...q, to), this.at(...p, to), paint, [0, 0, 0.1, 0.1]);
    }
  }

  /** A flat cut-out with thickness, such as a merlon. `path` is clockwise from the bottom left. */
  cutout(mesh: Mesh, path: P[], from: number, to: number, paint: Paint, back = true): void {
    this.plate(mesh, path, to, paint);
    if (back) this.plate(mesh, path, from, paint, [], true);
    this.edge(mesh, path, from, to, paint);
  }

  /** A stretch of wall with arched openings cut through it. */
  pierced(mesh: Mesh, details: Mesh, s0: number, s1: number, y0: number, y1: number, openings: Opening[], wall: Paint, trim: Paint): void {
    const paths = openings.map((o) => archPath(o.kind, o.width, o.height).map(([x, y]): P => [x + o.s, y + o.y]));
    // Openings that start at the foot of the wall would touch its edge.
    const holes = paths.map((path, i) => (openings[i]!.y - y0 < 0.02 ? path.map(([s, y]): P => [s, Math.max(y, y0 + 0.02)]) : path));
    this.plate(mesh, [[s0, y0], [s1, y0], [s1, y1], [s0, y1]], 0, wall, holes);
    openings.forEach((o, i) => this.dress(mesh, details, o, paths[i]!, wall, trim));
  }

  private dress(mesh: Mesh, details: Mesh, o: Opening, path: P[], wall: Paint, trim: Paint): void {
    // The sides and soffit of the opening, then its floor.
    for (let i = 0; i + 1 < path.length; i++) {
      const [p, q] = [path[i]!, path[i + 1]!];
      mesh.quad(this.at(...q, 0), this.at(...p, 0), this.at(...p, -o.deep), this.at(...q, -o.deep), wall, [0, 0, 0.1, 0.1]);
    }
    const [l, r] = [path[0]!, path.at(-1)!];
    mesh.quad(this.at(...l, 0), this.at(...r, 0), this.at(...r, -o.deep), this.at(...l, -o.deep), trim, [0, 0, 0.1, 0.1]);
    if (o.fill === 'glass') {
      const [u0, v0, u1, v1] = PANE;
      const corners = [l, r, [r[0], o.y + o.height], [l[0], o.y + o.height]] as P[];
      // The arched wall in front hides the corners of the pane.
      const m = corners.map((p) => this.at(...p, -o.deep));
      mesh.quad(m[0]!, m[1]!, m[2]!, m[3]!, GLASS, [u0, v0, u1, v1]);
    } else if (o.fill !== 'open') {
      this.plate(mesh, path, -o.deep, o.fill);
    }
    if (o.leaves) this.casements(mesh, details, o, path);
    if (o.band) {
      const t = o.band;
      const grown = archPath(o.kind === 'foil' ? 'pointed' : o.kind, o.width + t * 2, o.height + t * 1.25).map(([x, y]): P => [x + o.s, y + o.y]);
      // A plain outline outside, and the scallops inside.
      this.plate(details, [...grown, ...[...path].reverse()], 0.07, trim);
      if (t > 0.12) this.edge(details, grown, 0, 0.07, trim);
    }
    if (o.bars) {
      const { across, up, paint, round } = o.bars;
      const local = path.map(([s, y]): P => [s - o.s, y - o.y]);
      const w = 0.035;
      const face = -o.deep + 0.05;
      const inside = o.width - 0.02;
      for (let i = 1; i < across; i++) {
        const x = (i / across - 0.5) * (inside - w * 2);
        const top = archTop(local, x);
        if (top > 0.1) this.bar(details, o.s + x - w, o.s + x + w, o.y, o.y + top, face, face - 0.05, paint);
      }
      const spring = o.height - Math.min(o.width * 0.68, o.height * 0.8);
      for (let k = 1; k <= up; k++) {
        const y = o.y + (k / up) * spring;
        this.bar(details, o.s - inside / 2, o.s + inside / 2, y, y + w * 2, face, face - 0.05, paint);
      }
      if (round) {
        const r = o.width * 0.2;
        const ring = (k: number): P[] => circle(0, 0, k, 12).map(([x, y]): P => [o.s + x, o.y + spring + o.width * 0.24 + y]);
        this.plate(details, ring(r + 0.05), face + 0.02, paint, [ring(r - 0.04)]);
      }
    }
  }

  private casements(mesh: Mesh, details: Mesh, o: Opening, path: P[]): void {
    const { wood, stone } = o.leaves!;
    const half = o.width / 2;
    const spring = o.y + o.height - Math.min(o.width * 0.68, o.height * 0.8);
    const face = -o.deep + 0.04;
    const q = (to: Mesh, s0: number, s1: number, y0: number, y1: number, out: number, paint: Paint): void =>
      to.quad(this.at(s0, y0, out), this.at(s1, y0, out), this.at(s1, y1, out), this.at(s0, y1, out), paint, [0, 0, 0.1, 0.1]);
    q(mesh, o.s - half, o.s + half, o.y, spring, face, wood);
    // The gap between the leaves, four small panes in each, and a panel below them.
    q(details, o.s - 0.015, o.s + 0.015, o.y, spring, face + 0.02, PANES_DARK);
    const tall = spring - o.y;
    const w = half * 0.27;
    for (const x of [-0.7, -0.3, 0.3, 0.7]) {
      for (const [y0, y1] of [[0.56, 0.72], [0.75, 0.91]] as const) {
        q(details, o.s + x * half - w / 2, o.s + x * half + w / 2, o.y + tall * y0, o.y + tall * y1, face + 0.02, PANES_DARK);
      }
    }
    for (const x of [-0.5, 0.5]) this.bar(details, o.s + x * half - half * 0.3, o.s + x * half + half * 0.3, o.y + tall * 0.1, o.y + tall * 0.47, face + 0.03, face, wood);
    const head = path.filter(([, y]) => y >= spring - 0.001);
    const rise = o.y + o.height - spring;
    const hole = archPath('foil', o.width * 0.66, rise * 0.74).slice(1, -1).map(([x, y]): P => [x + o.s, y + spring + 0.1]);
    this.plate(details, head, face + 0.04, stone, [hole]);
    this.bar(details, o.s - half, o.s + half, spring - 0.05, spring + 0.06, face + 0.09, face, stone);
  }

  /** A thin raised outline, as round a blank panel. */
  frame(mesh: Mesh, s0: number, s1: number, y0: number, y1: number, width: number, paint: Paint, out = 0.05): void {
    this.bar(mesh, s0, s1, y1 - width, y1, out, 0, paint);
    this.bar(mesh, s0, s1, y0, y0 + width, out, 0, paint);
    this.bar(mesh, s0, s0 + width, y0 + width, y1 - width, out, 0, paint);
    this.bar(mesh, s1 - width, s1, y0 + width, y1 - width, out, 0, paint);
  }

  /** Spade-shaped cresting along the top of a wall. */
  merlons(mesh: Mesh, s0: number, s1: number, y: number, size: number, paint: Paint, out = 0.05): void {
    const n = Math.max(1, Math.round((s1 - s0) / size));
    const step = (s1 - s0) / n;
    const shape = [[-0.17, 0], [-0.13, 0.22], [-0.39, 0.4], [-0.33, 0.58], [0, 1], [0.33, 0.58], [0.39, 0.4], [0.13, 0.22], [0.17, 0]] as P[];
    for (let i = 0; i < n; i++) {
      const s = s0 + (i + 0.5) * step;
      const path = shape.map(([x, h]): P => [s + x * step, y + h * size]);
      this.plate(mesh, path, out, paint);
      this.plate(mesh, path, out - 0.14, paint, [], true);
      // Its thickness shows only on the upper slopes.
      this.edge(mesh, path.slice(2, 7), out - 0.14, out, paint);
    }
  }

  /** An eight-pointed star in low relief. */
  star(mesh: Mesh, s: number, y: number, radius: number, paint: Paint, out = 0.05): void {
    const path = Array.from({ length: 17 }, (_, i): P => {
      const a = -(i / 16) * Math.PI * 2;
      const r = i % 2 ? radius * 0.72 : radius;
      return [s + Math.cos(a) * r, y + Math.sin(a) * r];
    });
    this.plate(mesh, path.slice(0, 16), out, paint);
    this.edge(mesh, path, 0, out, paint);
  }
}

/** Each side of an outline as a wall to draw on. */
export const faces = (ring: Ring, base: number): WallFace[] =>
  ring.map((a, i) => new WallFace(a, ring[(i + 1) % ring.length]!, base));

/** A ledge running round an outline, `out` wider than it on every side. */
export function course(mesh: Mesh, ring: Ring, y0: number, y1: number, out: number, paint: Paint): void {
  const n = ring.length;
  const grown = ring.map((p, i): P => {
    const a = ring[(i + n - 1) % n]!;
    const b = ring[(i + 1) % n]!;
    const normal = (q: P, r: P): P => {
      const l = Math.hypot(r[0] - q[0], r[1] - q[1]);
      return [(-(r[1] - q[1]) / l), ((r[0] - q[0]) / l)];
    };
    const [m, k] = [normal(a, p), normal(p, b)];
    const f = out / Math.max(0.2, 1 + m[0] * k[0] + m[1] * k[1]);
    return [p[0] + (m[0] + k[0]) * f, p[1] + (m[1] + k[1]) * f];
  });
  mesh.walls(grown, y0, y1, paint);
  ring.forEach((p, i) => {
    const j = (i + 1) % n;
    const [q, r, s] = [ring[j]!, grown[j]!, grown[i]!];
    const at = (m: P, y: number): V3 => [m[0], y, m[1]];
    mesh.quad(at(s, y1), at(r, y1), at(q, y1), at(p, y1), paint, [0, 0, 0.1, 0.1]);
    mesh.quad(at(p, y0), at(q, y0), at(r, y0), at(s, y0), paint, [0, 0, 0.1, 0.1]);
  });
}
