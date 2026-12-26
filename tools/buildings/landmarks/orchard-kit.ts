/** Parts shared by the landmarks of Orchard Road: long curved fronts, shops with portals of their own, and openings for driveways. */
import type { RoomName } from '../../../src/modules/shopfronts/atlas.ts';
import { lettering } from '../../hdb/kit.ts';
import { nearestOn } from '../city.ts';
import type { Site } from '../generic.ts';
import { halls } from '../halls.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { contains, type P, type Ring } from '../shape.ts';
import { DRIVE, drivesThrough, sides, spot, tunnel, type Drive, type Side } from './downtown-kit.ts';
import { paint } from './kit.ts';
import { slab, streetBy } from './marina-kit.ts';

/** The part of an outline from the corner nearest `from` to the one nearest `to`, going the way the outline runs: westwards along a north front. */
export function run(ring: Ring, from: P, to: P): P[] {
  const near = (q: P): number => ring.reduce((best, p, i) => (Math.hypot(p[0] - q[0], p[1] - q[1]) < Math.hypot(ring[best]![0] - q[0], ring[best]![1] - q[1]) ? i : best), 0);
  const [i, j] = [near(from), near(to)];
  return Array.from({ length: ((j - i + ring.length) % ring.length) + 1 }, (_, k) => ring[(i + k) % ring.length]!);
}

export const lengthOf = (line: P[]): number => line.slice(1).reduce((sum, b, i) => sum + Math.hypot(b[0] - line[i]![0], b[1] - line[i]![1]), 0);

export interface Curve {
  points: P[];
  /** Pointing out of the building, evened out along the line. */
  out: P[];
  length: number;
}

/** A line cut into even steps, with its corners rounded over `soft` steps. */
export function curve(line: P[], step: number, soft = 2): Curve {
  const n = Math.max(2, Math.round(lengthOf(line) / step));
  const lengths = line.slice(1).map((b, i) => Math.hypot(b[0] - line[i]![0], b[1] - line[i]![1]));
  const total = lengths.reduce((a, b) => a + b, 0);
  let points = Array.from({ length: n + 1 }, (_, k): P => {
    let left = (k / n) * total;
    let i = 0;
    while (i < lengths.length - 1 && left > lengths[i]!) left -= lengths[i++]!;
    const t = Math.min(1, left / (lengths[i]! || 1));
    return [line[i]![0] + (line[i + 1]![0] - line[i]![0]) * t, line[i]![1] + (line[i + 1]![1] - line[i]![1]) * t];
  });
  const even = (list: P[], ends: boolean): P[] => list.map((p, i) => {
    if (!i || i === list.length - 1) return ends ? p : list[i]!;
    const [a, b] = [list[i - 1]!, list[i + 1]!];
    return [(a[0] + p[0] * 2 + b[0]) / 4, (a[1] + p[1] * 2 + b[1]) / 4];
  });
  for (let i = 0; i < soft; i++) points = even(points, true);
  let out = points.map((_, i): P => {
    const [a, b] = [points[Math.max(0, i - 1)]!, points[Math.min(n, i + 1)]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
  });
  for (let i = 0; i < 2; i++) out = even(out, false);
  out = out.map(([x, z]) => [x / (Math.hypot(x, z) || 1), z / (Math.hypot(x, z) || 1)]);
  return { points, out, length: lengthOf(points) };
}

/** A spot on a curve, `along` from 0 to 1 and moved outwards by `by` metres. */
export function on({ points, out }: Curve, along: number, by = 0): P {
  const at = Math.min(points.length - 1.0001, Math.max(0, along * (points.length - 1)));
  const [i, t] = [Math.floor(at), at % 1];
  const [p, q, m, n] = [points[i]!, points[i + 1]!, out[i]!, out[i + 1]!];
  return [p[0] + (q[0] - p[0]) * t + (m[0] + (n[0] - m[0]) * t) * by, p[1] + (q[1] - p[1]) * t + (m[1] + (n[1] - m[1]) * t) * by];
}

/** One pane of glass or metal, lying in a single window of its pattern so that it shows no joints of its own. */
export function pane(mesh: Mesh, corners: V3[], p: Paint, cell = 0): void {
  const at: P[] = corners.length === 3 ? [[0.04, 0.14], [0.22, 0.14], [0.13, 0.46]] : [[0.04, 0.14], [0.22, 0.14], [0.22, 0.46], [0.04, 0.46]];
  const move = [(cell % 40) / 4, (Math.floor(cell / 40) % 40) / 2];
  const first = corners.map((c, i) => mesh.vertex(c, [at[i]![0] + move[0]!, at[i]![1] + move[1]!], p))[0]!;
  mesh.triangle(first, first + 1, first + 2);
  if (corners.length === 4) mesh.triangle(first, first + 2, first + 3);
}

/** A strip of wall, left open wherever a driveway goes in. Calls `draw` for each closed stretch, and closes the wall over the openings. */
export function withDrives(site: Site, s: Side, y: number, top: number, drives: Drive[], over: Paint, draw: (closed: Side) => void): void {
  const n = Math.max(1, Math.ceil(s.length / 0.6));
  const open = Array.from({ length: n }, (_, i) => drives.some((d) => nearestOn(d, ...spot(s, (s.length * (i + 0.5)) / n)).distance < d.half));
  for (let i = 0; i < n;) {
    let j = i;
    while (j < n && open[j] === open[i]) j++;
    const [a, b] = [spot(s, (s.length * i) / n), spot(s, (s.length * j) / n)];
    if (open[i]) site.mesh.wall(a, b, y + DRIVE, top, over);
    else draw(sides([a, b])[0]!);
    i = j;
  }
}

/** The driveways that run in under an outline, lined with walls and a ceiling. They run on into the parts that stand `beside`. */
export function driveways(site: Site, ring: Ring, y: number, beside: readonly Ring[] = []): Drive[] {
  const drives = drivesThrough(site, ring, beside);
  for (const d of drives) tunnel(site.mesh, ring, d, drives, y, beside);
  return drives;
}

export interface Boutique {
  /** Metres along the wall. */
  wide: number;
  /** The frame around the glass. */
  colour: string;
  finish?: Paint['facade'];
  room: RoomName;
  name?: string;
  /** Upright battens over the wall beside and above the glass. */
  battens?: string;
  /** Share of the front that is glass. */
  open?: number;
}

/** Expensive shops side by side: each has a tall portal of its own material, lit glass and a small name. */
export function boutiques(site: Site, s: Side, y: number, top: number, list: Boutique[], key: string): void {
  const { mesh, details } = site;
  const total = list.reduce((sum, b) => sum + b.wide, 0);
  let from = 0;
  list.forEach((b, i) => {
    const wide = (b.wide / total) * s.length;
    const skin = paint(b.colour, b.finish ?? 'plain', 'white', i * 7);
    const glass = wide * (b.open ?? 0.62);
    const [l, r] = [from + (wide - glass) / 2, from + (wide + glass) / 2];
    const lintel = y + Math.min(4.4, (top - y) * 0.72);
    const face = (d0: number, d1: number, h0: number, h1: number): void => slab(mesh, s, d0, d1, h0, h1, -0.3, 0.32, skin);
    face(from + 0.05, l, y - 0.1, top);
    face(r, from + wide - 0.05, y - 0.1, top);
    face(l, r, lintel, top);
    mesh.wall(spot(s, l, -0.25), spot(s, r, -0.25), y - 0.1, lintel, paint('#b9a88c', 'foyer', 'timber', 5));
    halls(site, spot(s, l, -0.2), spot(s, r, -0.2), y + 0.13, lintel, { key: `${key}/${i}`, rooms: [b.room], metal: '#2f3335', stone: b.colour, bay: 5, deep: 6 });
    if (b.battens) {
      const batten = paint(b.battens, 'metal');
      for (let d = from + 0.3; d < from + wide - 0.2; d += 0.42) slab(details, s, d, d + 0.13, d > l - 0.1 && d < r ? lintel + 0.15 : y, top - 0.05, 0.32, 0.5, batten);
    }
    if (b.name) {
      const [x, z] = spot(s, from + wide / 2, b.battens ? 0.56 : 0.36);
      const dark = brightness(b.colour) > 0.5;
      if (b.battens) slab(details, s, from + wide / 2 - b.name.length * 0.24 - 0.3, from + wide / 2 + b.name.length * 0.24 + 0.3, lintel + 0.4, lintel + 1.3, 0.3, 0.54, paint(b.colour));
      lettering(details, b.name, x, z, { nx: s.n[0], nz: s.n[1] }, lintel + 0.5, 0.7, paint(b.colour, 'plain', dark ? 'charcoal' : 'white'), glass);
    }
    from += wide;
  });
}

const brightness = (colour: string): number => {
  const n = parseInt(colour.slice(1), 16);
  return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255;
};

/** Bushes in a long trough beside a wall or along a path, clear of any street. */
export function trough(site: Site, s: Side, from: number, to: number, y: number, near: number, far: number, colour = '#8f8c85'): void {
  if (streetBy(site, spot(s, (from + to) / 2, (near + far) / 2), (far - near) / 2 + 0.3)) return;
  slab(site.mesh, s, from, to, y - 0.1, y + 0.55, near, far, paint(colour));
  slab(site.mesh, s, from + 0.1, to - 0.1, y + 0.5, y + 1.25, near + 0.08, far - 0.08, paint('#4f7a3c', 'planting', 'planting'));
}

export const inside = (ring: Ring, [x, z]: P): boolean => contains(ring, x, z);

export default {};
