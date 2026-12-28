/** What the landmarks at Sembawang share: tiled roofs over an outline of right angles, and places in SVY21 metres. */
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { Face } from '../relief.ts';
import { contains, type P, type Ring } from '../shape.ts';
import { paint } from './kit.ts';

export const LIME = paint('#e4e2d9');
export const BLACK = paint('#2b2b2a');
export const TILES = paint('#9c5140', 'tiles');
export const SOFFIT = paint('#c9c6bb');

/** Turns SVY21 metres, east then north, into the metres of a tile. */
export const inTile = (tile: string): ((p: P) => P) => {
  const [tx, ty] = tile.split('_').map(Number) as P;
  return ([e, n]) => [e - tx * 256, (ty + 1) * 256 - n];
};

/** Its own measures for something that is turned: `d` along `u`, and `o` across it, to the right as you look along `u` on a map. */
export class Turned {
  readonly at: P;
  readonly u: P;
  readonly v: P;

  constructor(at: P, u: P) {
    this.at = at;
    this.u = u;
    this.v = [-u[1], u[0]];
  }

  p(d: number, o: number): P {
    return [this.at[0] + this.u[0] * d + this.v[0] * o, this.at[1] + this.u[1] * d + this.v[1] * o];
  }

  up(d: number, o: number, y: number): V3 {
    const [x, z] = this.p(d, o);
    return [x, y, z];
  }

  /** The other way round, from the tile to `d` and `o`. */
  read([x, z]: P): P {
    const [a, b] = [x - this.at[0], z - this.at[1]];
    return [a * this.u[0] + b * this.u[1], a * this.v[0] + b * this.v[1]];
  }

  /** A wall from one spot to another, seen from the left of travel on a map. */
  face(mesh: Mesh, a: P, b: P): Face {
    return new Face(mesh, this.p(...a), this.p(...b));
  }
}

/** Least and most `d`, then least and most `o`. */
export type Room = [number, number, number, number];

/** Turns with the longest side of an outline. */
export function turnedWith(ring: Ring): Turned {
  let best: [number, P, P] = [0, ring[0]!, ring[1]!];
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (long > best[0]) best = [long, a, b];
  });
  const [long, a, b] = best;
  return new Turned(a, [(b[0] - a[0]) / long, (b[1] - a[1]) / long]);
}

/** The largest rectangles that fit in an outline of right angles, until they cover it. */
export function rooms(ring: Ring, t: Turned, narrowest = 3): Room[] {
  const flat = ring.map((p) => t.read(p));
  const cuts = (k: 0 | 1): number[] => {
    const all = flat.map((p) => p[k]).sort((a, b) => a - b);
    return all.filter((x, i) => !i || x - all[i - 1]! > 0.5);
  };
  const [ds, os] = [cuts(0), cuts(1)];
  const inside = ds.slice(1).map((d, i) => os.slice(1).map((o, j) => contains(flat, (d + ds[i]!) / 2, (o + os[j]!) / 2)));
  const found: { room: Room; cells: string[]; size: number }[] = [];
  for (let a = 0; a + 1 < ds.length; a++) for (let b = a + 1; b < ds.length; b++) for (let c = 0; c + 1 < os.length; c++) for (let d = c + 1; d < os.length; d++) {
    const cells: string[] = [];
    let whole = true;
    for (let i = a; i < b && whole; i++) for (let j = c; j < d && whole; j++) { whole = inside[i]![j]!; cells.push(`${i},${j}`); }
    const room: Room = [ds[a]!, ds[b]!, os[c]!, os[d]!];
    if (whole && Math.min(room[1] - room[0], room[3] - room[2]) >= narrowest) found.push({ room, cells, size: (room[1] - room[0]) * (room[3] - room[2]) });
  }
  found.sort((p, q) => q.size - p.size);
  const covered = new Set<string>();
  const out: Room[] = [];
  for (const { room, cells } of found) {
    if (out.length >= 10 || cells.every((c) => covered.has(c))) continue;
    cells.forEach((c) => covered.add(c));
    out.push(room);
  }
  return out;
}

/** A tiled roof that slopes up from all four sides, with eaves that stand out. `gable` leaves its ends upright. */
export function hipped(mesh: Mesh, t: Turned, [d0, d1, o0, o1]: Room, y: number, { eave = 1.1, pitch = 0.55, tiles = TILES, trim = BLACK, under = SOFFIT, gable = null as Paint | null } = {}): number {
  const [a, b, c, d] = [d0 - eave, d1 + eave, o0 - eave, o1 + eave];
  const long = b - a >= d - c;
  const half = Math.min(b - a, d - c) / 2;
  const top = y + half * pitch;
  const [m, n] = [(a + b) / 2, (c + d) / 2];
  const back = gable ? 0 : half;
  // Corners as they come round, with the outside of each side on its left on a map.
  const q: P[] = [[a, d], [b, d], [b, c], [a, c]];
  const [r0, r1]: [P, P] = long ? [[a + back, n], [b - back, n]] : [[m, c + back], [m, d - back]];
  const v = ([p, o]: P, h: number): V3 => t.up(p, o, h);
  const slope = (p: P, p2: P, r: P, r2: P): void => mesh.panel(v(p, y), v(p2, y), v(r, top), v(r2, top), tiles);
  const end = (p: P, p2: P, r: P): void => {
    const wide = Math.hypot(p2[0] - p[0], p2[1] - p[1]);
    const i = mesh.vertex(v(p, y), [0, 0], gable ?? tiles);
    mesh.vertex(v(p2, y), [wide / 2.4, 0], gable ?? tiles);
    mesh.vertex(v(r, top), [wide / 4.8, Math.hypot(half, top - y) / 2.4], gable ?? tiles);
    mesh.triangle(i, i + 1, i + 2);
  };
  if (long) { slope(q[0]!, q[1]!, r1, r0); slope(q[2]!, q[3]!, r0, r1); end(q[1]!, q[2]!, r1); end(q[3]!, q[0]!, r0); }
  else { slope(q[1]!, q[2]!, r0, r1); slope(q[3]!, q[0]!, r1, r0); end(q[0]!, q[1]!, r1); end(q[2]!, q[3]!, r0); }
  q.forEach((p, i) => { const e = q[(i + 1) % 4]!; mesh.panel(v(p, y - 0.2), v(e, y - 0.2), v(e, y), v(p, y), trim); });
  mesh.panel(v(q[3]!, y - 0.2), v(q[2]!, y - 0.2), v(q[1]!, y - 0.2), v(q[0]!, y - 0.2), under);
  return top;
}

export default {};
