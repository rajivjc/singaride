/** A run of wall that may turn or curve, measured along its foot. */
import type { Mesh, Paint, V3 } from '../buildings/mesh.ts';
import type { P } from '../buildings/shape.ts';

export class Line {
  readonly points: P[];
  /** Distance along the wall at each point. */
  readonly along: number[];
  readonly length: number;
  /** How far each point moves for one metre outwards. */
  private readonly out: P[];

  constructor(points: P[], closed = false) {
    this.points = points;
    this.along = [0];
    const normals: P[] = [];
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1]!, points[i]!];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6;
      this.along.push(this.along[i - 1]! + l);
      normals.push([-(b[1] - a[1]) / l, (b[0] - a[0]) / l]);
    }
    this.length = this.along.at(-1)!;
    this.out = points.map((_, i) => {
      const last = normals.length - 1;
      const [m, n] = [normals[i - 1] ?? (closed ? normals[last]! : normals[0]!), normals[i] ?? (closed ? normals[0]! : normals[last]!)];
      const k = Math.max(0.35, 1 + m[0] * n[0] + m[1] * n[1]);
      return [(m[0] + n[0]) / k, (m[1] + n[1]) / k];
    });
  }

  /** The point at `u` along the wall, `out` metres in front of it. */
  at(u: number, y: number, out = 0): V3 {
    let i = 1;
    while (i < this.along.length - 1 && this.along[i]! < u) i++;
    const t = (u - this.along[i - 1]!) / (this.along[i]! - this.along[i - 1]! || 1);
    const [a, b, m, n] = [this.points[i - 1]!, this.points[i]!, this.out[i - 1]!, this.out[i]!];
    const mix = (p: number, q: number): number => p + (q - p) * t;
    return [mix(a[0] + m[0] * out, b[0] + n[0] * out), y, mix(a[1] + m[1] * out, b[1] + n[1] * out)];
  }

  /** Where the wall turns between u0 and u1, with both ends. */
  private stops(u0: number, u1: number): number[] {
    return [u0, ...this.along.filter((u) => u > u0 + 0.01 && u < u1 - 0.01), u1];
  }

  /** A strip of wall. `panes` counts the panes of glass across and up. */
  flat(mesh: Mesh, u0: number, u1: number, y0: number, y1: number, out: number, paint: Paint, panes?: P): void {
    if (u1 - u0 < 0.01 || y1 - y0 < 0.01) return;
    const stops = this.stops(u0, u1);
    for (let i = 1; i < stops.length; i++) {
      const [a, b] = [stops[i - 1]!, stops[i]!];
      const corners = [this.at(a, y0, out), this.at(b, y0, out), this.at(b, y1, out), this.at(a, y1, out)] as const;
      if (panes) mesh.quad(...corners, paint, [((a - u0) / (u1 - u0)) * (panes[0] / 4), 0, ((b - u0) / (u1 - u0)) * (panes[0] / 4), panes[1] / 2]);
      else mesh.panel(...corners, paint);
    }
  }

  /** A level strip between two distances from the wall, seen from above or from below. */
  shelf(mesh: Mesh, u0: number, u1: number, y: number, d0: number, d1: number, paint: Paint, below = false): void {
    const stops = this.stops(u0, u1);
    for (let i = 1; i < stops.length; i++) {
      const [a, b] = [stops[i - 1]!, stops[i]!];
      const [p, q, r, s] = [this.at(a, y, d1), this.at(b, y, d1), this.at(b, y, d0), this.at(a, y, d0)];
      if (below) mesh.panel(s, r, q, p, paint);
      else mesh.panel(p, q, r, s, paint);
    }
  }

  /** A moulding with a front, a top, an underside and two ends. */
  band(mesh: Mesh, u0: number, u1: number, y0: number, y1: number, d0: number, d1: number, paint: Paint, ends = true): void {
    this.flat(mesh, u0, u1, y0, y1, d1, paint);
    this.shelf(mesh, u0, u1, y1, d0, d1, paint);
    this.shelf(mesh, u0, u1, y0, d0, d1, paint, true);
    if (!ends) return;
    mesh.panel(this.at(u0, y0, d0), this.at(u0, y0, d1), this.at(u0, y1, d1), this.at(u0, y1, d0), paint);
    mesh.panel(this.at(u1, y0, d1), this.at(u1, y0, d0), this.at(u1, y1, d0), this.at(u1, y1, d1), paint);
  }
}
