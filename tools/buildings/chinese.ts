/** Curved roofs, timber halls and ridge dragons, for the Chinese temples modelled by hand. */
import type { Mesh, Paint, V3 } from './mesh.ts';
import { cross } from './mesh.ts';
import { circle, inset, signedArea, type P, type Ring } from './shape.ts';

const flat = (colour: string): Paint => ({ facade: 'plain', colour });

/** A spot with its own directions: u along the front, v out of the front. */
export class Place {
  readonly x: number;
  readonly z: number;
  readonly y: number;
  readonly ux: number;
  readonly uz: number;

  constructor(x: number, z: number, y: number, ux: number, uz: number) {
    const l = Math.hypot(ux, uz);
    this.x = x;
    this.z = z;
    this.y = y;
    this.ux = ux / l;
    this.uz = uz / l;
  }

  /** The front faces left of u on a map with north up, like the walls in mesh.ts. */
  p(u: number, v: number): P {
    return [this.x + this.ux * u - this.uz * v, this.z + this.uz * u + this.ux * v];
  }

  at(u: number, v: number, h: number): V3 {
    const [x, z] = this.p(u, v);
    return [x, this.y + h, z];
  }

  moved(u: number, v: number, h = 0): Place {
    const [x, z] = this.p(u, v);
    return new Place(x, z, this.y + h, this.ux, this.uz);
  }

  /** The same spot, with the front where the side was. */
  turned(): Place {
    return new Place(this.x, this.z, this.y, -this.uz, this.ux);
  }

  /** A block centred on (u, v), standing h0 to h1 above this spot. */
  box(mesh: Mesh, u: number, v: number, long: number, deep: number, h0: number, h1: number, paint: Paint, cap: Paint = paint, underside = true): void {
    const [x, z] = this.p(u, v);
    mesh.box(x, z, this.ux, this.uz, long, deep, this.y + h0, this.y + h1, paint, cap, underside);
  }

  /** A flat patch facing the front. */
  patch(mesh: Mesh, u0: number, u1: number, h0: number, h1: number, v: number, paint: Paint): void {
    mesh.quad(this.at(u0, v, h0), this.at(u1, v, h0), this.at(u1, v, h1), this.at(u0, v, h1), paint);
  }

  column(mesh: Mesh, u: number, v: number, h0: number, h1: number, radius: number, paint: Paint, sides = 8): void {
    const [x, z] = this.p(u, v);
    mesh.walls(circle(x, z, radius, sides), this.y + h0, this.y + h1, paint);
  }

  ring(long: number, deep: number): Ring {
    const ring: Ring = [this.p(-long / 2, deep / 2), this.p(long / 2, deep / 2), this.p(long / 2, -deep / 2), this.p(-long / 2, -deep / 2)];
    return signedArea(ring) > 0 ? ring.reverse() : ring;
  }
}

/** A curved sheet that shows its upper side, or its lower one, whichever way its points run. */
export function skin(mesh: Mesh, rows: V3[][], paint: Paint, repeat: P = [1, 1], up = true): void {
  const [a, b] = [rows[0]![0]!, rows[0]!.at(-1)!];
  const c = rows.at(-1)![0]!;
  const normal = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
  mesh.sheet(normal[1] > 0 === up ? rows : rows.map((row) => [...row].reverse()), paint, repeat);
}

export interface RoofStyle {
  tiles: string;
  /** The ridge and the ends of the gables. */
  ridge: string;
  /** What shows under the eaves. */
  under: string;
  gable: string;
  /** The board along the edge of the eaves. */
  edge: string;
  /** A ridge with square ends, without the swallow's tails. */
  level?: true;
}

/**
 * A pitched roof with sagging slopes, whose ridge and eaves sweep up at both ends.
 * Its ridge runs along u. `at.y` is the height of the eaves in the middle.
 */
export function curvedRoof(mesh: Mesh, at: Place, long: number, deep: number, rise: number, sweep: number, style: RoofStyle, ends = 12): void {
  const [L, D] = [long / 2, deep / 2];
  const lift = (s: number): number => sweep * Math.abs(s) ** 3;
  const slope = (t: number): number => rise * (0.62 * t + 0.38 * t * t);
  const across = Array.from({ length: ends + 1 }, (_, i) => (i / ends) * 2 - 1);
  for (const side of [1, -1]) {
    const point = (s: number, t: number, down: number): V3 => at.at(s * L, side * D * (1 - t), slope(t) + lift(s) - down);
    const ups = [0, 0.33, 0.66, 1];
    skin(mesh, ups.map((t) => across.map((s) => point(s, t, 0))), { facade: 'tiles', colour: style.tiles }, [long / 2.4, Math.hypot(D, rise) / 2.4]);
    skin(mesh, [0, 1].map((t) => across.map((s) => point(s, t, 0.16))), flat(style.under), [1, 1], false);
    mesh.sheet([0.2, -0.05].map((down) => across.map((s) => point(s, 0, down))), flat(style.edge), [1, 1], true);
  }
  for (const s of [-1, 1]) {
    // The gable, set in a little, and its curved coping.
    const line = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1];
    const top = (v: number, up: number, out: number): V3 => at.at(s * (L - 0.35 + out), v * D, slope(1 - Math.abs(v)) + lift(1) + up);
    mesh.sheet([line.map((v): V3 => at.at(s * (L - 0.35), v * D, -0.1)), line.map((v) => top(v, -0.05, 0))], flat(style.gable), [1, 1], true);
    const [inner, outer] = [-0.22, 0.4];
    const strip = (u0: number, h0: number, u1: number, h1: number): void =>
      mesh.sheet([line.map((v) => top(v, h0, u0)), line.map((v) => top(v, h1, u1))], flat(style.ridge), [1, 1], true);
    strip(outer, -0.12, outer, 0.22);
    strip(outer, 0.22, inner, 0.22);
    strip(inner, 0.22, inner, -0.05);
  }
  ridge(mesh, at, L, rise, lift, style.ridge, style.level);
}

/** The ridge wall. It rises and splits into a swallow's tail at each end. */
function ridge(mesh: Mesh, at: Place, half: number, rise: number, lift: (s: number) => number, colour: string, level = false): void {
  const reach = 1 + 0.5 / half;
  const line = Array.from({ length: 17 }, (_, i) => ((i / 16) * 2 - 1) * reach);
  const base = (s: number): number => rise + lift(Math.min(1, Math.abs(s)));
  const flick = (s: number): number => level ? 0.45 : 0.45 + Math.max(0, (Math.abs(s) / reach - 0.75) / 0.25) ** 2 * Math.min(0.75, half * 0.14);
  const row = (v: number, h: (s: number) => number): V3[] => line.map((s) => at.at(s * half, v, h(s)));
  const [low, high] = [(s: number) => base(s) - 0.1, (s: number) => base(s) + flick(s)];
  for (const v of [0.17, -0.17]) mesh.sheet([row(v, low), row(v, high)], flat(colour), [1, 1], true);
  skin(mesh, [row(0.17, high), row(-0.17, high)], flat(colour));
}

/** A strip of roof around a building, turned up at its corners. `ring` is the wall it leans on. */
export function skirt(mesh: Mesh, ring: Ring, y: number, out: number, rise: number, lift: number, style: RoofStyle, inner = 0): void {
  const [eaves, head] = [inset(ring, -out), inset(ring, inner)];
  const convex = ring.map((p, i) => {
    const a = ring[(i + ring.length - 1) % ring.length]!;
    const b = ring[(i + 1) % ring.length]!;
    return (p[0] - a[0]) * (b[1] - p[1]) - (p[1] - a[1]) * (b[0] - p[0]) < 0 ? 1 : 0;
  });
  ring.forEach((_, i) => {
    const j = (i + 1) % ring.length;
    const [a, b, c, d] = [eaves[i]!, eaves[j]!, head[i]!, head[j]!];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const n = Math.max(2, Math.min(12, Math.round(length / 2)));
    // Corners turn up over the last three metres or so, whatever the length.
    const curl = (m: number): number => lift * Math.max(convex[i]! * Math.max(0, 1 - m / 3.4) ** 2, convex[j]! * Math.max(0, 1 - (length - m) / 3.4) ** 2);
    const row = (t: number, down = 0): V3[] => Array.from({ length: n + 1 }, (_, k): V3 => {
      const s = k / n;
      const e: P = [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s];
      const h: P = [c[0] + (d[0] - c[0]) * s, c[1] + (d[1] - c[1]) * s];
      return [e[0] + (h[0] - e[0]) * t, y + rise * (0.6 * t + 0.4 * t * t) + curl(s * length) * (1 - t) - down, e[1] + (h[1] - e[1]) * t];
    });
    skin(mesh, [0, 0.45, 1].map((t) => row(t)), { facade: 'tiles', colour: style.tiles }, [length / 2.4, Math.hypot(out + inner, rise) / 2.4]);
    skin(mesh, [row(0, 0.18), row(1, rise * 0.75)], flat(style.under), [1, 1], false);
    mesh.sheet([row(0, 0.2), row(0, -0.05)], flat(style.edge), [1, 1], true);
    // A raised rib down each outer corner.
    if (convex[i]) mesh.tube([0, 0.5, 1].map((t) => { const [x, h, z] = row(t)[0]!; return [x, h + 0.1, z] as V3; }), 0.15, 5, flat(style.ridge));
  });
}

export interface HallStyle {
  wall: string;
  /** Posts and beams. */
  timber: string;
  panel: string;
  /** Lattice in front of the panels. */
  lattice: string;
  /** Plain upright slats instead of a lattice. */
  louvre?: boolean;
}

/**
 * A wall from a to b, facing left of travel, made of posts, beams and lattice windows.
 * The posts and panels go into `mesh` and the lattice into `details`.
 */
export function timberWall(mesh: Mesh, details: Mesh, a: P, b: P, y0: number, y1: number, style: HallStyle, bay = 3.4, doors = false): void {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const place = new Place((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, y0, b[0] - a[0], b[1] - a[1]);
  const tall = y1 - y0;
  mesh.wall(a, b, y0, y1, flat(style.wall));
  if (length < 1.5) return;
  const n = Math.max(1, Math.round(length / bay));
  const [timber, panel, lattice] = [flat(style.timber), flat(style.panel), flat(style.lattice)];
  for (const [h, t] of [[tall - 0.5, 0.42], [doors ? 0.02 : tall * 0.2, 0.16]] as const) place.box(mesh, 0, 0.1, length, 0.2, h, h + t, timber);
  for (let i = 0; i <= n; i++) {
    const u = Math.max(-length / 2 + 0.2, Math.min(length / 2 - 0.2, (i / n - 0.5) * length));
    place.column(mesh, u, 0.16, 0, tall, 0.2, timber, 6);
    // Brackets that carry the eaves, one block on another.
    for (let k = 0; k < 2; k++) place.box(details, u, 0.25 + k * 0.25, 0.4 + k * 0.6, 0.3 + k * 0.2, tall - 0.6 + k * 0.24, tall - 0.4 + k * 0.24, k % 2 ? lattice : timber);
    if (i === n) continue;
    const m = ((i + 0.5) / n - 0.5) * length;
    const w = length / n - 0.9;
    if (w < 0.6) continue;
    const [low, high] = [doors ? 0.18 : tall * 0.2 + 0.16, tall - 0.75];
    place.box(mesh, m, 0.03, w, 0.06, low, high, panel);
    if (style.louvre) {
      const slats = Math.round(w / 0.24);
      for (let k = 1; k < slats; k++) {
        const c = m + (k / slats - 0.5) * w;
        place.patch(details, c - 0.035, c + 0.035, low + 0.06, high - 0.06, 0.09, lattice);
      }
      for (const [h0, h1] of [[low, low + 0.1], [high - 0.1, high]] as const) place.patch(details, m - w / 2, m + w / 2, h0, h1, 0.11, timber);
      continue;
    }
    const leaves = Math.max(2, Math.round(w / 0.75));
    for (let k = 0; k < leaves; k++) {
      const c = m + ((k + 0.5) / leaves - 0.5) * w;
      const wide = w / leaves;
      const [split, x0, x1] = [low + (high - low) * 0.36, c - wide / 2 + 0.05, c + wide / 2 - 0.05];
      const bar = (u0: number, u1: number, h0: number, h1: number, paint = lattice): void => place.patch(details, u0, u1, h0, h1, 0.1, paint);
      bar(x0, x0 + 0.05, low, high, timber);
      bar(x1 - 0.05, x1, low, high, timber);
      bar(x0, x1, split - 0.03, split + 0.03, timber);
      bar(x0 + 0.12, x1 - 0.12, low + 0.12, split - 0.14, timber);
      for (let g = 1; g < 3; g++) bar(x0 + ((x1 - x0) * g) / 3 - 0.015, x0 + ((x1 - x0) * g) / 3 + 0.015, split, high);
      for (let g = 1; g < 5; g++) bar(x0, x1, split + ((high - split) * g) / 5 - 0.015, split + ((high - split) * g) / 5 + 0.015);
    }
  }
}

/** Timber walls all the way round an outline. */
export function hall(mesh: Mesh, details: Mesh, ring: Ring, y0: number, y1: number, style: HallStyle, bay?: number, doors?: (a: P, b: P) => boolean): void {
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    timberWall(mesh, details, a, b, y0, y1, style, bay, doors?.(a, b));
  });
}

/** A ledge around an outline with a timber railing on it. `y` is its floor. */
export function balcony(mesh: Mesh, details: Mesh, ring: Ring, y: number, out: number, ledge: string, rail: string): void {
  const edge = inset(ring, -out);
  mesh.walls(edge, y - 0.75, y, flat(ledge));
  mesh.floor(edge, y, flat(ledge));
  mesh.floor(edge, y - 0.75, flat(ledge), [], true);
  edge.forEach((a, i) => {
    const b = edge[(i + 1) % edge.length]!;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 0.5) return;
    const at = new Place((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, y, b[0] - a[0], b[1] - a[1]);
    for (const [h, t] of [[0.92, 0.1], [0.6, 0.06], [0.14, 0.06]] as const) at.box(details, 0, -0.08, length, 0.09, h, h + t, flat(rail));
    const posts = Math.max(1, Math.round(length / 1.5));
    for (let k = 0; k <= posts; k++) at.box(details, (k / posts - 0.5) * (length - 0.16), -0.08, 0.13, 0.13, 0, 1.12, flat(rail), undefined, false);
  });
}

/** A dragon standing on its tail at the end of a ridge. `inwards` is the way along u that it looks. */
export function tailDragon(details: Mesh, at: Place, inwards: number, size = 1): void {
  const body = Array.from({ length: 13 }, (_, i): V3 => {
    const t = i / 12;
    return at.at(inwards * (Math.sin(t * 5.4) * 0.3 + t * 0.25) * size, 0, t * 1.7 * size);
  });
  const scales = flat('#5f7a6c');
  details.tube(body, (t) => (0.07 + Math.sin(Math.min(1, t * 1.15) * Math.PI) * 0.1) * size, 6, scales);
  for (let i = 2; i < 12; i += 2) {
    const [x, y, z] = body[i]!;
    details.pyramid(circle(x, z, 0.08 * size, 4), y, [x - inwards * at.ux * 0.28 * size, y + 0.16 * size, z - inwards * at.uz * 0.28 * size], flat('#a86a45'));
  }
  const [x, y, z] = body.at(-1)!;
  const head = new Place(x, z, y, at.ux, at.uz);
  head.box(details, inwards * 0.16 * size, 0, 0.44 * size, 0.24 * size, -0.12 * size, 0.12 * size, scales);
  head.box(details, inwards * 0.42 * size, 0, 0.2 * size, 0.18 * size, -0.12 * size, 0.02 * size, flat('#b9a05a'));
  for (const v of [-0.09, 0.09]) details.tube([head.at(0, v * size, 0.1 * size), head.at(-inwards * 0.34 * size, v * 1.8 * size, 0.36 * size)], 0.03 * size, 4, flat('#d8cfb8'));
}

/** A round paper lantern hanging from y, with a tassel. */
export function lantern(details: Mesh, x: number, y: number, z: number, radius = 0.3, colour = '#c2281f'): void {
  const [top, tall] = [y - 0.25, radius * 1.7];
  details.turned(x, z, [[radius * 0.45, top - tall], [radius * 0.92, top - tall * 0.75], [radius, top - tall / 2], [radius * 0.92, top - tall * 0.25], [radius * 0.45, top]], 8, flat(colour));
  for (const h of [top - 0.01, top - tall - 0.05]) details.prism(circle(x, z, radius * 0.47, 6), h, h + 0.06, flat('#d2a640'), undefined, true);
  details.prism(circle(x, z, 0.035, 4), top - tall - 0.42, top - tall, flat('#d2a640'));
  details.prism(circle(x, z, 0.012, 3), top, y, flat('#3a3430'));
}
