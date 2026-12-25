/** Drawing in the frame of one stand, pool or building of the sports centre, for its landmark files. */
import { MASTS, on, type Plot, type Spot } from '../../src/modules/sports/layout.ts';
import { parseTileId } from '../../src/world/grid.ts';
import { groundAt, paint } from '../buildings/landmarks/kit.ts';
import type { Site } from '../buildings/generic.ts';
import type { Mesh, Paint, V3 } from '../buildings/mesh.ts';
import type { P, Ring } from '../buildings/shape.ts';

export const PALE = paint('#d9d7d0');
export const CONCRETE = paint('#aeaba3');
export const WORN = paint('#96938b');
export const TAN: Paint = { facade: 'metal', colour: '#b7a47a' };
export const SLATE: Paint = { facade: 'metal', colour: '#4a4f59' };
/** Solar panels: dark, and unlike glass they stay dark at night. */
export const SOLAR: Paint = { facade: 'metal', colour: '#2b3342' };
export const STEEL = paint('#c9cccd');
export const GREY = paint('#6d7174');
export const DARK = paint('#2f3336');
export const BLUE = paint('#2f7fc2');
export const NAVY = paint('#2a4a86');
export const BRICK = paint('#8a4a3d');
export const RED = paint('#b5372f');
export const YELLOW = paint('#d8b13c');
export const GLASS: Paint = { facade: 'ribbon', colour: '#d9d7d0', accent: 'turquoise' };

/** SVY21 to the metres of a tile. */
export const inTile = (tile: string) => {
  const { tx, ty } = parseTileId(tile);
  return ([e, n]: Spot): P => [e - tx * 256, (ty + 1) * 256 - n];
};

/** `u` runs along a plot, `v` to the right of that, and `y` up from the ground, all in metres from its middle. */
export class Frame {
  readonly y: number;
  readonly to: (s: Spot) => P;
  readonly plot: Plot;
  /** Unit vectors along and to the right, in tile metres. */
  readonly along: P;
  readonly right: P;

  constructor(site: Site, tile: string, plot: Plot) {
    this.plot = plot;
    this.to = inTile(tile);
    this.along = [plot.along[0], -plot.along[1]];
    this.right = [plot.along[1], plot.along[0]];
    const [x, z] = this.to(plot.middle);
    this.y = groundAt(site, x, z);
  }

  at(u: number, v: number): P {
    return this.to(on(this.plot, u, v));
  }

  point(u: number, v: number, y: number): V3 {
    const [x, z] = this.at(u, v);
    return [x, this.y + y, z];
  }

  /** Anticlockwise on a map, which is how walls face outwards. */
  ring(u0: number, u1: number, v0: number, v1: number): Ring {
    return [this.at(u0, v0), this.at(u0, v1), this.at(u1, v1), this.at(u1, v0)];
  }

  /** A block between two heights. */
  block(mesh: Mesh, [u0, u1]: P, [v0, v1]: P, [y0, y1]: P, p: Paint, cap: Paint = { ...p, facade: 'plain' }, underside = y0 > 0.3): void {
    mesh.prism(this.ring(u0, u1, v0, v1), this.y + y0, this.y + y1, p, cap, underside);
  }

  /** A block whose top and bottom follow a profile of [v, y] points, stretched along u. Points run so that the first to the last pass over the top from low v to high v. */
  extrude(mesh: Mesh, [u0, u1]: P, profile: P[], p: Paint, ends: Paint | null = p): void {
    profile.forEach((a, i) => {
      const b = profile[(i + 1) % profile.length]!;
      mesh.panel(this.point(u0, a[0], a[1]), this.point(u0, b[0], b[1]), this.point(u1, b[0], b[1]), this.point(u1, a[0], a[1]), p);
    });
    if (!ends) return;
    // Convex enough to be fanned from the first corner.
    for (let i = 1; i + 1 < profile.length; i++) {
      for (const [u, way] of [[u0, 1], [u1, -1]] as const) {
        const [b, c] = way > 0 ? [profile[i + 1]!, profile[i]!] : [profile[i]!, profile[i + 1]!];
        const first = mesh.vertex(this.point(u, profile[0]![0], profile[0]![1]), [0, 0], { ...ends, facade: 'plain' });
        mesh.vertex(this.point(u, b[0], b[1]), [1, 0], { ...ends, facade: 'plain' });
        mesh.vertex(this.point(u, c[0], c[1]), [1, 1], { ...ends, facade: 'plain' });
        mesh.triangle(first, first + 1, first + 2);
      }
    }
  }

  /** A thin curved roof, seen from above and from below. */
  roof(mesh: Mesh, [u0, u1]: P, arc: P[], top: Paint, under: Paint = PALE, thick = 0.22): void {
    const row = ([v, y]: P, lift: number): V3[] => [this.point(u0, v, y + lift), this.point(u1, v, y + lift)];
    const long = Math.abs(u1 - u0) / 3;
    const wide = arc.length / 2;
    mesh.sheet(arc.map((a) => row(a, thick)), top, [long, wide], true);
    mesh.sheet(arc.map((a) => row(a, 0)), under, [long, wide], true);
    for (const a of [arc[0]!, arc.at(-1)!]) mesh.sheet([row(a, 0), row(a, thick)], under, [long, 1], true);
    for (const u of [u0, u1]) mesh.sheet([0, thick].map((l) => arc.map(([v, y]) => this.point(u, v, y + l))), under, [1, 1], true);
  }

  post(mesh: Mesh, u: number, v: number, y0: number, y1: number, r: number, p: Paint, sides = 8): void {
    const [x, z] = this.at(u, v);
    mesh.turned(x, z, [[r, this.y + y0], [r, this.y + y1]], sides, p);
  }

  /** The angle for things that look towards higher v. */
  get yaw(): number {
    return Math.atan2(-this.right[0], -this.right[1]);
  }
}

/** Points of a flat arc from one [v, y] to another, `rise` above the line between them. */
export function arch(a: P, b: P, rise: number, n = 10): P[] {
  return Array.from({ length: n + 1 }, (_, i): P => {
    const t = i / n;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + rise * 4 * t * (1 - t)];
  });
}

/** Whether a spot is by the stadium rather than by the pools. */
const byStadium = ([e]: Spot): boolean => e > 30000;

/** Tall poles with a rack of lamps, aimed at what they light. */
export function masts(site: Site, tile: string, stadium: boolean): void {
  const to = inTile(tile);
  for (const { at, height, towards } of MASTS) {
    if (byStadium(at) !== stadium) continue;
    const [x, z] = to(at);
    const [tx, tz] = to(towards);
    const away = Math.hypot(tx - x, tz - z);
    const [nx, nz] = [(tx - x) / away, (tz - z) / away];
    const y = groundAt(site, x, z);
    const lean = 0.34;
    site.mesh.turned(x, z, [[0.42, y], [0.42, y + 0.5]], 10, CONCRETE);
    site.mesh.turned(x, z, [[0.25, y + 0.5], [0.11, y + height]], 8, STEEL);
    const rows = height > 20 ? 3 : 2;
    for (let r = 0; r < rows; r++) {
      const top = y + height - 0.3 - r * 1.05;
      site.mesh.box(x + nx * 0.2, z + nz * 0.2, -nz, nx, 4.4, 0.12, top - 0.12, top, STEEL, STEEL, true);
      for (let i = 0; i < 5; i++) {
        const s = (i - 2) * 0.95;
        const [cx, cz] = [x + nx * 0.42 - nz * s, z + nz * 0.42 + nx * s];
        // A round lamp in a dark housing, tipped down.
        const face = (d: number, h: number, out: number): V3 => [cx - nz * d + nx * (out - h * lean), top + 0.32 + h, cz + nx * d + nz * (out - h * lean)];
        site.details.quad(face(-0.3, -0.3, 0.3), face(0.3, -0.3, 0.3), face(0.3, 0.3, 0.3), face(-0.3, 0.3, 0.3), paint('#dcdcd2', 'plain', 'lamp'));
        site.mesh.box(cx, cz, -nz, nx, 0.7, 0.3, top + 0.02, top + 0.66, DARK, DARK, true);
      }
    }
  }
}

/** A fence of thin upright bars, with gaps where there is a way in. It stops the bike. */
export function fence(site: Site, tile: string, line: readonly Spot[], options: { height: number; p: Paint; gates?: readonly { at: Spot; wide: number }[]; closed?: boolean }): void {
  const to = inTile(tile);
  const { height, p, gates = [], closed = false } = options;
  const points = line.map(to);
  if (closed) points.push(points[0]!);
  const open = gates.map(({ at, wide }) => ({ at: to(at), r: wide / 2 }));
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, b] = [points[i]!, points[i + 1]!];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    let from: number | null = null;
    const step = 0.15;
    const n = Math.floor(long / step);
    const run = (s0: number, s1: number): void => {
      if (s1 - s0 < 0.4) return;
      const m = (s0 + s1) / 2;
      const [x, z] = [a[0] + ux * m, a[1] + uz * m];
      const y = groundAt(site, x, z);
      for (const h of [0.14, height - 0.12]) site.details.box(x, z, ux, uz, s1 - s0, 0.05, y + h, y + h + 0.05, p, p, true);
      for (let s = s0; s <= s1 + 0.01; s += 2.4) site.mesh.box(a[0] + ux * s, a[1] + uz * s, ux, uz, 0.07, 0.07, y, y + height + 0.05, p);
      site.blockers.walls.push([a[0] + ux * s0, a[1] + uz * s0, a[0] + ux * s1, a[1] + uz * s1, y - 1, y + height]);
    };
    for (let k = 0; k <= n; k++) {
      const s = k * step;
      const [x, z] = [a[0] + ux * s, a[1] + uz * s];
      if (open.some((g) => Math.hypot(g.at[0] - x, g.at[1] - z) < g.r)) {
        if (from !== null) run(from, s - step);
        from = null;
        continue;
      }
      from ??= s;
      const y = groundAt(site, x, z);
      const w = 0.011;
      // One flat strip each, turned halfway so that it shows from every side.
      const [cx, cz] = [(ux - uz) * w, (uz + ux) * w];
      const q = (side: number, h: number): V3 => [x + cx * side, y + h, z + cz * side];
      site.details.quad(q(-1, 0.1), q(1, 0.1), q(1, height), q(-1, height), p);
      site.details.quad(q(1, 0.1), q(-1, 0.1), q(-1, height), q(1, height), p);
    }
    if (from !== null) run(from, long);
  }
}
