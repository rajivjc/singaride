/** Walls with real depth: openings set back into them, mouldings, columns and railings. */
import type { Mesh, Paint, V3 } from './mesh.ts';
import type { P } from './shape.ts';

/** Measures along a wall from a to b (left to right seen from outside), up, and out from it. */
export class Face {
  readonly mesh: Mesh;
  readonly a: P;
  readonly b: P;
  readonly length: number;
  readonly ux: number;
  readonly uz: number;
  readonly nx: number;
  readonly nz: number;

  constructor(mesh: Mesh, a: P, b: P) {
    this.mesh = mesh;
    this.a = a;
    this.b = b;
    this.length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6;
    this.ux = (b[0] - a[0]) / this.length;
    this.uz = (b[1] - a[1]) / this.length;
    this.nx = -this.uz;
    this.nz = this.ux;
  }

  at(u: number, y: number, out = 0): V3 {
    return [this.a[0] + this.ux * u + this.nx * out, y, this.a[1] + this.uz * u + this.nz * out];
  }

  spot(u: number, out = 0): P {
    const [x, , z] = this.at(u, 0, out);
    return [x, z];
  }

  /** The same measures on another mesh, such as the details. */
  on(mesh: Mesh): Face {
    return new Face(mesh, this.a, this.b);
  }

  /** A flat piece facing outwards. */
  flat(u0: number, u1: number, y0: number, y1: number, out: number, p: Paint): void {
    if (u1 - u0 < 0.01 || y1 - y0 < 0.01) return;
    this.mesh.panel(this.at(u0, y0, out), this.at(u1, y0, out), this.at(u1, y1, out), this.at(u0, y1, out), p);
  }

  /** Glass with a chosen number of panes across and up. */
  glass(u0: number, u1: number, y0: number, y1: number, out: number, p: Paint, panes: P = [2, 2]): void {
    this.mesh.quad(this.at(u0, y0, out), this.at(u1, y0, out), this.at(u1, y1, out), this.at(u0, y1, out), p, [0, 0, panes[0] / 4, panes[1] / 2]);
  }

  /** A block standing out from the wall. The back is left open unless asked for. */
  block(u0: number, u1: number, y0: number, y1: number, d0: number, d1: number, p: Paint, back = false): void {
    const q = (a: V3, b: V3, c: V3, d: V3): void => this.mesh.panel(a, b, c, d, p);
    const c = (u: number, y: number, d: number): V3 => this.at(u, y, d);
    q(c(u0, y0, d1), c(u1, y0, d1), c(u1, y1, d1), c(u0, y1, d1));
    q(c(u0, y0, d0), c(u0, y0, d1), c(u0, y1, d1), c(u0, y1, d0));
    q(c(u1, y0, d1), c(u1, y0, d0), c(u1, y1, d0), c(u1, y1, d1));
    q(c(u0, y1, d1), c(u1, y1, d1), c(u1, y1, d0), c(u0, y1, d0));
    q(c(u0, y0, d0), c(u1, y0, d0), c(u1, y0, d1), c(u0, y0, d1));
    if (back) q(c(u1, y0, d0), c(u0, y0, d0), c(u0, y1, d0), c(u1, y1, d0));
  }

  /** A short post between a floor and a rail: only its front and sides, as nobody sees the rest. */
  post(u0: number, u1: number, y0: number, y1: number, d0: number, d1: number, p: Paint): void {
    this.flat(u0, u1, y0, y1, d1, p);
    this.mesh.panel(this.at(u0, y0, d0), this.at(u0, y0, d1), this.at(u0, y1, d1), this.at(u0, y1, d0), p);
    this.mesh.panel(this.at(u1, y0, d1), this.at(u1, y0, d0), this.at(u1, y1, d0), this.at(u1, y1, d1), p);
  }

  /**
   * One storey of wall with the same opening in every bay. Openings are set back
   * by `deep`; with `arch` their tops are half round. `side` paints the depth of the
   * openings when it isn't the colour of the wall.
   */
  storey(y0: number, y1: number, o: { bays: number; from?: number; to?: number; wide: number; low: number; high: number; deep: number; wall: Paint; glass: Paint | null; panes?: P; arch?: boolean; out?: number; side?: Paint }): void {
    const { bays, from = 0, to = this.length, wide, low, high, deep, wall, glass, panes, arch, out = 0, side = wall } = o;
    const bay = (to - from) / bays;
    const w = Math.min(wide, bay * 0.86);
    this.flat(from, to, y0, low, out, wall);
    this.flat(from, to, high, y1, out, wall);
    const spring = arch ? high - w / 2 : high;
    for (let i = 0; i <= bays; i++) {
      const left = i ? from + (i - 0.5) * bay + w / 2 : from;
      const right = i < bays ? from + (i + 0.5) * bay - w / 2 : to;
      this.flat(left, right, low, high, out, wall);
    }
    for (let i = 0; i < bays; i++) {
      const u0 = from + (i + 0.5) * bay - w / 2;
      const u1 = u0 + w;
      const back = out - deep;
      const p = (u: number, y: number, d: number): V3 => this.at(u, y, d);
      this.mesh.panel(p(u0, low, out), p(u1, low, out), p(u1, low, back), p(u0, low, back), side);
      this.mesh.panel(p(u0, low, out), p(u0, low, back), p(u0, spring, back), p(u0, spring, out), side);
      this.mesh.panel(p(u1, low, back), p(u1, low, out), p(u1, spring, out), p(u1, spring, back), side);
      if (glass) this.glass(u0, u1, low, high, back, glass, panes);
      if (!arch) {
        this.mesh.panel(p(u0, high, back), p(u1, high, back), p(u1, high, out), p(u0, high, out), side);
        continue;
      }
      const n = 8;
      const c = (u0 + u1) / 2;
      const round = (k: number): P => {
        const a = Math.PI * (1 - k / n);
        return [c + (Math.cos(a) * w) / 2, spring + (Math.sin(a) * w) / 2];
      };
      for (let k = 0; k < n; k++) {
        const [ua, ya] = round(k);
        const [ub, yb] = round(k + 1);
        this.mesh.panel(p(ua, ya, out), p(ub, yb, out), p(ub, high, out), p(ua, high, out), wall);
        this.mesh.panel(p(ua, ya, back), p(ub, yb, back), p(ub, yb, out), p(ua, ya, out), side);
      }
    }
  }
}

/** A moulding that runs round an outline, standing out by `by`. */
export function band(mesh: Mesh, ring: P[], y0: number, y1: number, by: number, p: Paint, closed = true): void {
  const n = ring.length;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const f = new Face(mesh, ring[i]!, ring[(i + 1) % n]!);
    if (f.length > 0.3) f.block(-by * 0.6, f.length + by * 0.6, y0, y1, 0, by, p);
  }
}

/** A fluted Doric column on a square base, with a cushion and a square cap. */
export function doric(mesh: Mesh, x: number, z: number, ux: number, uz: number, y0: number, y1: number, r: number, p: Paint): void {
  const sides = 32;
  const shaft = (k: number, y: number): V3[] => Array.from({ length: sides + 1 }, (_, i): V3 => {
    const a = (i / sides) * Math.PI * 2;
    const q = r * k * (i % 2 ? 1 : 0.9);
    return [x + Math.cos(a) * q, y, z - Math.sin(a) * q];
  });
  mesh.box(x, z, ux, uz, r * 2.5, r * 2.5, y0, y0 + r * 0.45, p);
  mesh.sheet([shaft(1, y0 + r * 0.45), shaft(0.83, y1 - r * 0.95)], p);
  mesh.turned(x, z, [[r * 0.92, y1 - r * 0.95], [r * 0.86, y1 - r * 0.8], [r * 1.18, y1 - r * 0.42]], 12, p);
  mesh.box(x, z, ux, uz, r * 2.6, r * 2.6, y1 - r * 0.42, y1, p, p, true);
}

/** Posts with a handrail and thin cables, along a path. */
export function railing(mesh: Mesh, path: P[], y: number, o: { post: Paint; rail: Paint; gap?: number; high?: number; cables?: number }): void {
  const { post, rail, gap = 2, high = 1.1, cables = 4 } = o;
  for (let i = 0; i + 1 < path.length; i++) {
    const f = new Face(mesh, path[i]!, path[i + 1]!);
    const n = Math.max(1, Math.round(f.length / gap));
    for (let k = i ? 1 : 0; k <= n; k++) {
      const u = (k / n) * f.length;
      f.block(u - 0.03, u + 0.03, y, y + high, -0.05, 0.05, post, true);
    }
    for (let k = 0; k < cables; k++) {
      const h = y + 0.14 + (k * (high - 0.2)) / cables;
      f.flat(0, f.length, h, h + 0.025, 0.012, post);
      new Face(mesh, path[i + 1]!, path[i]!).flat(0, f.length, h, h + 0.025, 0.012, post);
    }
    f.block(-0.03, f.length + 0.03, y + high, y + high + 0.06, -0.06, 0.06, rail, true);
  }
}
