/**
 * Lau Pa Sat: a Victorian market hall of green cast iron, open on all eight sides, with a white clock tower in the middle.
 *
 * Its sizes were worked out from nine photos that show the same corners from different places, with the mapped
 * outline as the scale. They agree with each other to about 0.3 m. Heights are above the floor of the hall.
 * The stalls, tables, lamps and fans inside are laid out by eye.
 */
import { lettering } from '../../hdb/kit.ts';
import type { Site } from '../generic.ts';
import { cross, unit, type Mesh, type Paint, type V3 } from '../mesh.ts';
import { circle, orient, type P, type Ring } from '../shape.ts';
import { lowest } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { DARK, paint } from './kit.ts';

/** Cast iron, painted green. */
const IRON = paint('#2f5f45');
const CREAM = paint('#ddd6c6');
const TILES = paint('#a5634f', 'tiles');
/** The corrugated caps that stand a little above every ridge, to let the hot air out. */
const CAP = paint('#b5705a', 'metal');
const GLASS = paint('#8fa6a8', 'greenhouse');
const LIT: Paint = { ...paint('#fff1d0'), accent: 'lamp' };
const WHITE = paint('#e4e1d8');
const SHADE = paint('#cfcbc0');
const BLACK = paint('#2a2c2c');
const TIMBER = paint('#6b4a36', 'metal');
const MARBLE = paint('#d9d6cd');

/** The middle of the hall, and the compass direction of its first way in, towards the restaurant at the corner. */
const CENTRE: P = [215, 210.3];
const FIRST = 165.6;
/** From the middle of a side to its corner, for each metre out. */
const HALF = Math.tan(Math.PI / 8);
/**
 * The hall is one long nave of the same section bent into a ring, with eight more running in from it to the middle.
 * RING is how far out the ring's ridge runs, WIDE is from a ridge to the eaves, POST from a ridge to its columns.
 */
const RING = 28.6;
const WIDE = 5.4;
const POST = 3.56;
const EAVES = 4.75;
const RIDGE = 9.05;
/** The tops of the columns, and where their brackets reach the roof. */
const CAPITAL = 4.17;
const SPRING = RIDGE - ((RIDGE - EAVES) * POST) / WIDE;
/** The walls that lift the middle roof above the naves. */
const DRUM = 8.45;
/** The floor is five steps above the street. */
const RISE = 0.75;

/** The boards in SIGNS that sell something to eat. */
const FOOD = [0, 1, 2, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15, 30, 31];

/** One of the eight sides. Everything on it is placed by how far out it is and how far to the side. */
interface Side8 {
  k: number;
  /** Out from the middle, and to the left as seen from the street. */
  n: P;
  t: P;
  p: (out: number, l: number) => P;
  v: (out: number, l: number, h: number) => V3;
}

function eightSides(y: number): Side8[] {
  return Array.from({ length: 8 }, (_, k) => {
    const a = ((FIRST + k * 45) * Math.PI) / 180;
    const n: P = [Math.sin(a), -Math.cos(a)];
    const t: P = [-n[1], n[0]];
    const p = (out: number, l: number): P => [CENTRE[0] + n[0] * out + t[0] * l, CENTRE[1] + n[1] * out + t[1] * l];
    return { k, n, t, p, v: (out, l, h) => { const [x, z] = p(out, l); return [x, y + h, z]; } };
  });
}
const minus = ([a, b]: P): P => [-a, -b];
const mix = (a: V3, b: V3, t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** One flat piece of roof, seen from above and, boarded, from below. The first two corners lie along the ridge or the eaves. */
function plane(mesh: Mesh, points: V3[], top: Paint, under: Paint = CREAM): void {
  const [a, b, c] = points as [V3, V3, V3];
  const u = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
  let n = unit(cross(u, [c[0] - a[0], c[1] - a[1], c[2] - a[2]]));
  const flip = n[1] < 0;
  if (flip) n = [-n[0], -n[1], -n[2]];
  const v = cross(n, u);
  for (const [paint, down] of [[top, false], [under, true]] as const) {
    let first = 0;
    points.forEach(([x, y, z], i) => {
      const d = [x - a[0], y - a[1], z - a[2]];
      const k = mesh.vertex([x, down ? y - 0.1 : y, z], [(d[0]! * u[0] + d[1]! * u[1] + d[2]! * u[2]) / 2.4, (d[0]! * v[0] + d[1]! * v[1] + d[2]! * v[2]) / 2.4], paint);
      if (!i) first = k;
    });
    for (let i = 1; i + 1 < points.length; i++) {
      if (flip === down) mesh.triangle(first, first + i, first + i + 1);
      else mesh.triangle(first, first + i + 1, first + i);
    }
  }
}

/** A round marble table for four with stools, and what people are eating at it. */
function table({ details, blockers, seats }: Site, [x, z]: P, [ux, uz]: P, y: number, n: number): void {
  const wood = paint('#4a3426');
  const black = paint('#2e2d2c');
  const at = (a: number, b: number): P => [x + ux * a - uz * b, z + uz * a + ux * b];
  details.prism(circle(x, z, 0.72, 10), y + 0.72, y + 0.77, MARBLE);
  details.prism(circle(x, z, 0.06, 4), y, y + 0.72, black);
  // Only drawn close up, so it has to say itself that it stops the bike.
  for (const k of [-0.4, 0.4]) blockers.circles.push([...at(k, 0), 0.4, y, y + 0.77]);
  const busy = n % 5 < 2;
  [[-0.4, 0.7], [0.4, 0.7], [-0.4, -0.7], [0.4, -0.7]].forEach(([a, b], i) => {
    const [sx, sz] = at(a!, b!);
    details.prism(circle(sx, sz, 0.17, 5), y + 0.4, y + 0.47, wood);
    details.prism(circle(sx, sz, 0.07, 3), y, y + 0.4, black);
    if (!busy) return;
    seats?.push(sx, y + 0.47, sz, Math.atan2(-uz * b!, ux * b!));
    if ((n + i) % 2) return;
    // A tray with a plate or bowl, and a cup beside it.
    const top = y + 0.77;
    const side = Math.sign(b!);
    const [tx, tz] = at(a!, 0.18 * side);
    details.floor(orient([at(a! - 0.2, 0.05 * side), at(a! + 0.2, 0.05 * side), at(a! + 0.2, 0.33 * side), at(a! - 0.2, 0.33 * side)]), top + 0.012, paint(i % 3 ? '#6b615c' : '#7a4a35'));
    const dish = circle(tx, tz, 0.11, 6);
    details.prism(dish, top, top + 0.045, paint(['#d8a437', '#e6e2d6', '#8fb8c9'][(n + i) % 3]!), paint(['#c9a25e', '#8f4a2c', '#d9cda6', '#6f7a3a'][(n * 3 + i) % 4]!));
    details.prism(circle(...at(a! + 0.27, 0.2 * side), 0.035, 4), top, top + 0.12, paint(['#5a3522', '#d98a3a', '#c9d3d0'][(n + i * 2) % 3]!));
  });
}

/** A flat piece with its front towards `to`. */
function flat(mesh: Mesh, points: V3[], to: V3, p: Paint): void {
  const [a, b, c] = points as [V3, V3, V3];
  const n = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
  const list = n[0] * to[0] + n[1] * to[1] + n[2] * to[2] < 0 ? [points[0]!, ...points.slice(1).reverse()] : points;
  const first = list.map((q) => mesh.vertex(q, [0, 0], p))[0]!;
  for (let i = 1; i + 1 < list.length; i++) mesh.triangle(first, first + i, first + i + 1);
}

/** A flat band along a path that lies in an upright plane, seen from both sides of it. */
function band(mesh: Mesh, path: V3[], wide: number, side: V3, p: Paint): void {
  for (let i = 0; i + 1 < path.length; i++) {
    const [a, b] = [path[i]!, path[i + 1]!];
    const u = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const w = cross(side, u);
    const off = (q: V3, k: number): V3 => [q[0] + w[0] * k, q[1] + w[1] * k, q[2] + w[2] * k];
    const four = [off(a, wide / 2), off(b, wide / 2), off(b, -wide / 2), off(a, -wide / 2)];
    flat(mesh, four, side, p);
    flat(mesh, four, [-side[0], -side[1], -side[2]], p);
  }
}

/** Cast-iron cresting along a ridge: a rail, a tall leaf every 0.6 m, and a scroll curling away on either side of it. Unless `fine`, only its left side is drawn. */
function crest(mesh: Mesh, a: V3, b: V3, fine: boolean, scrolls = true): void {
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const n = Math.max(1, Math.round(long / 0.62));
  const at = (t: number, h: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + h, a[2] + (b[2] - a[2]) * t];
  const side = unit([b[2] - a[2], 0, a[0] - b[0]]);
  for (const h of [0.03, 0.17]) band(mesh, [at(0, h), at(1, h)], 0.03, side, WHITE);
  for (let i = 0; i < n; i++) {
    const on = (l: number, h: number): V3 => at((i + 0.5 + l) / n, h);
    for (const k of fine || !scrolls ? [1, -1] : [1]) {
      const to: V3 = [side[0] * k, 0, side[2] * k];
      flat(mesh, [on(-0.03, 0.03), on(0.03, 0.03), on(0, 0.64)], to, WHITE);
      if (scrolls) flat(mesh, [on(0, 0.4), on(0.12, 0.5), on(0, 0.6), on(-0.12, 0.5)], to, WHITE);
      for (const s of scrolls ? [-1, 1] : []) {
        flat(mesh, [on(s * 0.03, 0.2), on(s * 0.2, 0.42), on(s * 0.36, 0.44), on(s * 0.2, 0.36)], to, WHITE);
        flat(mesh, [on(s * 0.36, 0.44), on(s * 0.46, 0.33), on(s * 0.34, 0.22), on(s * 0.38, 0.33)], to, WHITE);
      }
    }
  }
}

/** The scalloped white board that hangs from every edge of the roof. */
function valance(mesh: Mesh, a: V3, b: V3, out: P): void {
  const to: V3 = [out[0], 0, out[1]];
  const down = (q: V3, k: number): V3 => [q[0], q[1] - k, q[2]];
  const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 0.24);
  flat(mesh, [a, b, down(b, 0.2), down(a, 0.2)], to, WHITE);
  flat(mesh, [a, b, down(b, 0.2), down(a, 0.2)], [-to[0], 0, -to[2]], WHITE);
  for (let i = 0; i < n; i++) {
    const on = (t: number, k: number): V3 => down(mix(a, b, (i + t) / n), k);
    flat(mesh, [on(0.06, 0.19), on(0.94, 0.19), on(0.86, 0.31), on(0.5, 0.38), on(0.14, 0.31)], to, WHITE);
  }
}

const column = (mesh: Mesh, [x, z]: P, y: number, top = SPRING - 0.2): void => {
  // A fluted foot, a slim shaft, a capital, and a square pier above it that carries the brackets.
  mesh.turned(x, z, [[0.27, y - 0.3], [0.23, y + 1.15], [0.13, y + 1.25], [0.12, y + CAPITAL - 0.3], [0.25, y + CAPITAL]], 6, IRON);
  mesh.box(x, z, 1, 0, 0.17, 0.17, y + CAPITAL, y + top, IRON);
};

/** An iron arch of the roof, from one column to the one across the nave: rafters, a flat arch below them and a rosette. */
function truss(mesh: Mesh, left: V3, right: V3, y: number, fine: boolean): void {
  const mid = mix(left, right, 0.5);
  const at = (l: number, h: number): V3 => { const q = mix(left, right, (l + 1) / 2); return [q[0], y + h, q[2]]; };
  const u = unit([right[0] - left[0], 0, right[2] - left[2]]);
  const side: V3 = [-u[2], 0, u[0]];
  const top = RIDGE - 0.25;
  for (const s of [-1, 1]) {
    mesh.tube([at(s, SPRING - 0.2), [mid[0], y + top, mid[2]]], 0.07, 3, IRON);
    if (!fine) continue;
    // The scrolls between the arch and the rafter, near the column and near the top.
    band(mesh, [at(s * 0.94, 5), at(s * 0.86, 5.75), at(s * 0.7, 6.35)], 0.05, side, IRON);
    band(mesh, [at(s * 0.3, 7.72), at(s * 0.36, 7.5), at(s * 0.24, 7.58)], 0.06, side, IRON);
  }
  band(mesh, Array.from({ length: fine ? 11 : 8 }, (_, i): V3 => { const a = (i / (fine ? 10 : 7)) * Math.PI; return at(-Math.cos(a) * 0.97, CAPITAL + 0.3 + Math.sin(a) * 3.35); }), 0.09, side, IRON);
  if (fine) band(mesh, Array.from({ length: 7 }, (_, i): V3 => at(Math.cos((i / 6) * Math.PI * 2) * 0.092, 8.38 + Math.sin((i / 6) * Math.PI * 2) * 0.33)), 0.1, side, IRON);
}

/** A scroll of flat iron that curls in on itself, seen from `to`. `turn` is where its open end points, and `way` the side it curls to. */
function scroll(mesh: Mesh, at: (l: number, h: number) => V3, l: number, h: number, r: number, turn: number, way: number, to: V3, n: number): void {
  const wide = 0.035;
  const path = Array.from({ length: n + 1 }, (_, i): P => {
    const a = turn + way * (i / n) * Math.PI * 3;
    const q = r * (1 - (0.75 * i) / n);
    return [l + Math.cos(a) * q, h + Math.sin(a) * q];
  });
  for (let i = 0; i < n; i++) {
    const [a, b] = [path[i]!, path[i + 1]!];
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ox, oh] = [(-(b[1] - a[1]) / d) * wide * 0.5, ((b[0] - a[0]) / d) * wide * 0.5];
    flat(mesh, [at(a[0] + ox, a[1] + oh), at(b[0] + ox, b[1] + oh), at(b[0] - ox, b[1] - oh), at(a[0] - ox, a[1] - oh)], to, IRON);
  }
}

/** The arch between two columns in a row, with ironwork in its corners. Where it faces the street, that is drawn as scrolls. */
function arcade(mesh: Mesh, a: V3, b: V3, y: number, fine: boolean, lace = false): void {
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const u = unit([b[0] - a[0], 0, b[2] - a[2]]);
  const side: V3 = [-u[2], 0, u[0]];
  const back: V3 = [u[2], 0, -u[0]];
  const at = (l: number, h: number): V3 => [a[0] + u[0] * l, y + h, a[2] + u[2] * l];
  const top = SPRING - 0.24;
  const foot = CAPITAL + 0.12;
  mesh.tube([at(0, top), at(long, top)], 0.08, 3, IRON);
  const n = fine ? 10 : lace ? 8 : 5;
  const arch = Array.from({ length: n + 1 }, (_, i): P => {
    const w = (i / n) * Math.PI;
    return [long / 2 - Math.cos(w) * (long / 2 - 0.12), foot + Math.sin(w) ** 0.8 * (top - 0.16 - foot)];
  });
  band(mesh, arch.map(([l, h]) => at(l, h)), 0.07, side, IRON);
  for (const k of [0, 1]) {
    const on = (l: number, h: number): V3 => at(k ? long - l : l, h);
    if (lace) {
      for (const [l, h, r, turn, way] of [[0.31, top - 0.27, 0.19, 0, 1], [0.7, top - 0.17, 0.12, 0, -1], [0.17, top - 0.68, 0.11, 1.5, 1], [0.14, top - 0.98, 0.08, 1.5, -1]] as [number, number, number, number, number][]) {
        scroll(mesh, on, l, h, r, turn, way, side, fine ? 8 : 5);
      }
      continue;
    }
    // Further in, the scrolls run together into two pieces with a gap between them.
    for (const to of [side, back]) {
      if (fine) flat(mesh, [on(0.08, foot + 0.3), on(0.2, foot + 0.75), on(0.08, foot + 1)], to, IRON);
      flat(mesh, [on(0.08, top - 0.45), on(0.36, top - 0.36), on(0.8, top - 0.08), on(0.08, top - 0.08)], to, IRON);
    }
  }
}

/** A gabled way in, flush with the eaves: a white bargeboard, and under it the great window like an opened fan. */
function gable({ mesh, details }: Site, s: Side8, signs: boolean, fine: boolean): void {
  const front = RING + WIDE;
  const at = (l: number, h: number, o: number): V3 => s.v(o, l, h);
  const to: V3 = [s.n[0], 0, s.n[1]];
  const back: V3 = [-s.n[0], 0, -s.n[1]];
  const both = (points: V3[], p: Paint, m = details): void => { flat(m, points, to, p); flat(m, points, back, p); };
  for (const k of [-1, 1]) {
    plane(mesh, [at(0, RIDGE, front + 0.12), at(0, RIDGE, RING), at(k * WIDE, EAVES, front + 0.12)], TILES);
    // The two boards of the gable, one a little behind the other.
    const [foot, tip] = [at(k * (WIDE + 0.1), EAVES + 0.02, front + 0.14), at(0, RIDGE + 0.1, front + 0.14)];
    flat(mesh, [foot, tip, at(0, RIDGE - 0.26, front + 0.14), at(k * (WIDE + 0.1), EAVES - 0.3, front + 0.14)], to, WHITE);
    flat(mesh, [foot, tip, at(0, RIDGE - 0.26, front + 0.1), at(k * (WIDE + 0.1), EAVES - 0.3, front + 0.1)], back, WHITE);
    const n = 30;
    for (let i = 0; i < n; i++) {
      const on = (t: number, drop: number): V3 => { const q = (i + t) / n; return at(k * WIDE * (1 - q), EAVES + (RIDGE - EAVES) * q - drop, front + 0.12); };
      flat(details, [on(0.06, 0.24), on(0.94, 0.24), on(0.86, 0.43), on(0.5, 0.52), on(0.14, 0.43)], to, WHITE);
    }
  }

  const face = RING + POST;
  const base = 4.3;
  const arc = (r: number, n: number, o = face, from = 0, till = 1): V3[] =>
    Array.from({ length: n + 1 }, (_, i): V3 => { const a = (from + ((till - from) * i) / n) * Math.PI; return at(-Math.cos(a) * r, base + Math.sin(a) * r, o); });
  mesh.box(...s.p(face, 0), s.t[0], s.t[1], POST * 2, 0.16, SITE_Y + base - 0.14, SITE_Y + base + 0.06, IRON, IRON, true);
  // Glass, a half disc in the middle, and two arches with spokes between them.
  const [rim, hub] = [arc(3.18, 16, face - 0.04), arc(2.32, 16, face - 0.04)];
  for (let i = 0; i < 16; i++) both([rim[i]!, rim[i + 1]!, hub[i + 1]!, hub[i]!], GLASS, mesh);
  both(arc(0.72, 10, face + 0.05), IRON, mesh);
  for (const [r, wide] of [[3.2, 0.15], [2.32, 0.08]] as P[]) band(mesh, arc(r, 16, face + 0.02), wide, to, IRON);
  /** A ring with a flower in it. */
  const ring = (l: number, h: number, r: number, k: number): void => {
    const on = (a: number, q: number): V3 => at(k * l + Math.cos(a) * q, h + Math.sin(a) * q, face + 0.02);
    band(details, Array.from({ length: 13 }, (_, i) => on((i / 6) * Math.PI, r)), r * 0.16, to, IRON);
    for (let i = 0; i < 6; i++) {
      const a = (i / 3) * Math.PI;
      flat(details, [on(a, r * 0.1), on(a - 0.4, r * 0.42), on(a, r * 0.72), on(a + 0.4, r * 0.42)], to, IRON);
    }
  };
  const spoke = (a: number, r0: number, r1: number, wide: number): void =>
    band(details, [r0, r1].map((r): V3 => at(-Math.cos(a) * r, base + Math.sin(a) * r, face + 0.03)), wide, to, IRON);
  for (let i = 1; i < 8; i++) spoke((i / 8) * Math.PI, 0.7, 3.2, 0.07);
  // Eight panes round the hub turn on their own middles, and stand a little open.
  for (let i = 0; i < 8; i++) {
    const leaf = (d: number, r: number): V3 => {
      const a = ((i + 0.5 + d) / 8) * Math.PI;
      return at(-Math.cos(a) * r, base + Math.sin(a) * r, face + 0.02 + d * r * 0.3);
    };
    const pane = [leaf(-0.42, 0.76), leaf(-0.42, 2.22), leaf(0.42, 2.22), leaf(0.42, 0.76)];
    both(pane, GLASS, mesh);
    details.tube(pane, 0.03, 3, IRON);
  }
  // The rafters over the window, a rosette under their peak, and scrolls that shrink down both sides.
  for (const k of [-1, 1]) {
    mesh.tube([at(k * POST, SPRING - 0.15, face), at(0, RIDGE - 0.2, face)], 0.09, 4, IRON);
    const on = (l: number, h: number): V3 => at(k * l, h, face + 0.02);
    for (const [l, h, r, turn, way] of [[0.62, 7.98, 0.21, 3.6, 1], [0.98, 7.75, 0.15, 0.6, -1], [1.28, 7.55, 0.12, 3.6, 1], [1.55, 7.36, 0.09, 0.6, -1], [2.78, 6.32, 0.11, 2.4, 1], [3.02, 6.06, 0.14, 5.4, -1], [3.36, 5.35, 0.13, 1.6, 1], [3.4, 5.03, 0.1, 4.7, -1], [3.42, 4.76, 0.08, 1.6, 1]] as [number, number, number, number, number][]) {
      scroll(details, on, l, h, r, turn, way, to, fine ? 8 : 5);
    }
    if (fine) ring(3.25, 5.7, 0.17, k);
  }
  ring(0, 8.08, 0.36, 1);
  // The boards of the ceiling over the way in lie between white battens.
  for (const k of [-1, 1]) for (const l of [0.95, 1.9, 2.85, 3.8, 4.75]) {
    const h = RIDGE - ((RIDGE - EAVES) * l) / WIDE - 0.13;
    details.tube([at(k * l, h, Math.max(face, RING + l)), at(k * l, h, front + 0.05)], 0.045, 3, SHADE);
  }
  // A thin pale canopy hangs over the way in from slanting rods.
  plane(mesh, [at(-3.45, 3.55, face), at(3.45, 3.55, face), at(3.45, 3.4, face + 1.5), at(-3.45, 3.4, face + 1.5)], paint('#d3d2cb'), paint('#c9c7bf'));
  mesh.tube([at(-3.45, 3.38, face + 1.5), at(3.45, 3.38, face + 1.5)], 0.06, 4, WHITE);
  for (const l of [-2.4, -0.8, 0.8, 2.4]) details.tube([at(l, base, face + 0.1), at(l, 3.45, face + 1.3)], 0.02, 3, IRON);
  if (signs) {
    const [bx, bz] = s.p(face + 1.56, 0);
    mesh.box(bx, bz, s.t[0], s.t[1], 4.2, 0.08, SITE_Y + 2.78, SITE_Y + 3.36, IRON, IRON, true);
    const [lx, lz] = s.p(face + 1.62, 0);
    lettering(details, 'Lau Pa Sat', lx, lz, { nx: s.n[0], nz: s.n[1] }, SITE_Y + 2.82, 0.5, IRON);
  }
}

/** A row of stalls under one long board, open to the front. `s` is its front, from its left end to its right. */
function stalls({ mesh, details }: Site, [ax, az]: P, [ux, uz]: P, [nx, nz]: P, wide: number, deep: number, units: number, y: number, n: number, signs: boolean): void {
  const at = (l: number, o: number): P => [ax + ux * l + nx * o, az + uz * l + nz * o];
  mesh.box(...at(wide / 2, -deep / 2), ux, uz, wide, deep, y, y + 2.35, paint('#8d7a66', 'shopfront', 'timber', n * 9), DARK);
  mesh.box(...at(wide / 2, -deep / 2 + 0.1), ux, uz, wide + 0.1, deep + 0.2, y + 2.35, y + 3.3, paint('#5a4b40'));
  // A white railing on top hides the pipes.
  for (const h of [3.45, 3.6, 3.75]) details.box(...at(wide / 2, 0.1), ux, uz, wide, 0.04, y + h - 0.03, y + h + 0.02, WHITE);
  for (let i = 0; i < units; i++) {
    const on = (t: number, o: number, h: number): V3 => { const [x, z] = at((wide * (i + t)) / units, o); return [x, y + h, z]; };
    const [cx, , cz] = on(0.5, 0.35, 0);
    mesh.box(cx, cz, ux, uz, (wide / units) * 0.92, 0.6, y, y + 1.05, paint('#7a5a40'), paint('#c9ccca', 'metal'));
    if (!signs) continue;
    const colour = ['#d8a437', '#b8432f', '#c9c2ae', '#2f6f62', '#d0703a', '#8f3f55'][(n * 5 + i) % 6]!;
    details.sign(on(0.05, 0.24, 2.45), on(0.95, 0.24, 2.45), on(0.95, 0.24, 3.2), on(0.05, 0.24, 3.2), colour, FOOD[(n * 3 + i) % FOOD.length]!);
    for (let k = 0; k < 4; k++) {
      const [a, b] = [0.1 + k * 0.2, 0.27 + k * 0.2];
      details.quad(on(a, 0.16, 1.9), on(b, 0.16, 1.9), on(b, 0.16, 2.3), on(a, 0.16, 2.3), paint(['#e0c48a', '#b9603a', '#d9d2bf', '#8f9a4a', '#c98a3a'][(n + i * 3 + k) % 5]!));
    }
  }
}

/** The raised roof in the middle: white panelled walls standing on the naves, and eight slopes up to a square. */
function middleRoof({ mesh, details }: Site, eight: Side8[]): void {
  const [low, top, eaves, high] = [RIDGE - ((RIDGE - EAVES) * DRUM * HALF) / WIDE, 10.05, 8.78, 13.2];
  const half = 3.6 * Math.SQRT2;
  for (const s of eight) {
    const { v } = s;
    const to: V3 = [s.n[0], 0, s.n[1]];
    const back: V3 = [-s.n[0], 0, -s.n[1]];
    for (const k of [-1, 1]) {
      const wall = [v(DRUM, 0, RIDGE - 0.05), v(DRUM, 0, top), v(DRUM, k * DRUM * HALF, top), v(DRUM, k * DRUM * HALF, low - 0.1)];
      flat(mesh, wall, to, WHITE);
      flat(mesh, wall, back, CREAM);
      // Panels between thin ribs, and a band of vents under the eaves.
      for (const t of [0.34, 0.67, 0.98]) details.tube([v(DRUM + 0.03, k * DRUM * HALF * t, RIDGE - (RIDGE - low) * t), v(DRUM + 0.03, k * DRUM * HALF * t, top)], 0.04, 3, SHADE);
      const reach = (h: number): number => Math.min(1, Math.max(0, (RIDGE - h) / (RIDGE - low)));
      for (const h of [8.2, 9.1]) details.tube([v(DRUM + 0.03, k * DRUM * HALF * reach(h), h), v(DRUM + 0.03, k * DRUM * HALF, h)], 0.03, 3, SHADE);
      flat(details, [v(DRUM + 0.04, 0.05 * k, 9.55), v(DRUM + 0.04, k * DRUM * HALF * 0.97, 9.55), v(DRUM + 0.04, k * DRUM * HALF * 0.97, 9.85), v(DRUM + 0.04, 0.05 * k, 9.85)], to, paint('#9aa09c'));
    }
    const [a, b] = [v(eaves, -eaves * HALF, 10.1), v(eaves, eaves * HALF, 10.1)];
    // The corners of the square point at every other side.
    if (s.k % 2) plane(mesh, [a, b, eight[(s.k + 1) % 8]!.v(half, 0, high), eight[(s.k + 7) % 8]!.v(half, 0, high)], TILES);
    else plane(mesh, [a, b, v(half, 0, high)], TILES);
    mesh.tube([[a[0], a[1] - 0.06, a[2]], [b[0], b[1] - 0.06, b[2]]], 0.09, 4, WHITE);
  }
  // The ladder that lies on the roof.
  const s = eight[7]!;
  const slope = (t: number, l: number): V3 => s.v(eaves + (3.7 - eaves) * t, l, 10.2 + 3.1 * t);
  for (const l of [-0.25, 0.25]) details.tube([slope(0, l), slope(1, l)], 0.03, 3, WHITE);
  for (let i = 1; i < 11; i++) details.tube([slope(i / 11, -0.25), slope(i / 11, 0.25)], 0.02, 3, WHITE);
}

/** The clock tower, all of white cast iron: tall windows, a slate skirt with small arched gables, a clock on each side and an open crown. */
function clockTower({ mesh, details }: Site, eight: Side8[], y: number): void {
  const [cx, cz] = CENTRE;
  const [ux, uz] = eight[1]!.t;
  const block = (half: number, low: number, high: number, p: Paint = WHITE, under = false): void => mesh.box(cx, cz, ux, uz, half * 2, half * 2, y + low, y + high, p, p, under);
  const square = (half: number): Ring => orient([[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([a, b]): P => [cx + (ux * a! - uz * b!) * half, cz + (uz * a! + ux * b!) * half]));

  block(3.66, 13.1, 13.4, WHITE, true);
  // Behind the windows it is dark, with a pier at each corner.
  block(1.95, 13.4, 18.35, paint('#4d5a5e'));
  for (const s of [eight[1]!, eight[3]!, eight[5]!, eight[7]!]) {
    const at = (l: number, h: number, o: number): V3 => s.v(o, l, h);
    const out: V3 = [s.n[0], 0, s.n[1]];
    const slab = (to: Mesh, l: number, wide: number, low: number, high: number, o: number, thick: number, p: Paint = WHITE): void =>
      to.box(...s.p(o + thick / 2, l), s.t[0], s.t[1], wide, thick, y + low, y + high, p, p, true);
    const arc = (l: number, h: number, r: number, o: number, thick: number): void =>
      details.tube(Array.from({ length: 9 }, (_, i): V3 => at(l - Math.cos((i / 8) * Math.PI) * r, h + Math.sin((i / 8) * Math.PI) * r, o)), thick, 4, WHITE);

    // The parapet: a foot, balusters and a broad rail.
    slab(mesh, 0, 7.32, 14.15, 14.38, 3.4, 0.28);
    slab(mesh, 0, 7.2, 13.4, 13.6, 3.44, 0.18);
    for (let i = 0; i < 26; i++) slab(details, -3.4 + i * 0.272, 0.1, 13.6, 14.15, 3.5, 0.08);
    for (const l of [-3.45, 3.45]) slab(mesh, l, 0.36, 13.4, 14.4, 3.3, 0.36);

    // Panelled piers, and between them two round-headed windows with slim columns.
    for (const k of [-1, 1]) {
      slab(mesh, k * 1.61, 1.12, 13.4, 18.35, 1.95, 0.2);
      for (let i = 0; i < 4; i++) slab(details, k * 1.6, 0.8, 13.75 + i * 1.02, 14.62 + i * 1.02, 2.15, 0.035, SHADE);
      details.turned(...s.p(2.18, k * 2.16), [[0.07, y + 13.4], [0.07, y + 17.2], [0.13, y + 17.4], [0.08, y + 18.3]], 6, WHITE);
    }
    for (const l of [-1.03, 0, 1.03]) details.turned(...s.p(2.16, l), [[0.07, y + 13.4], [0.055, y + 17], [0.12, y + 17.25], [0.12, y + 17.32]], 6, WHITE);
    for (const l of [-0.515, 0.515]) {
      // The wall above the arch.
      for (const k of [-1, 1]) {
        const rim = Array.from({ length: 6 }, (_, i): V3 => at(l + k * Math.cos((i / 10) * Math.PI) * 0.46, 17.32 + Math.sin((i / 10) * Math.PI) * 0.46, 2.1));
        for (let i = 0; i < 5; i++) flat(mesh, [rim[i]!, rim[i + 1]!, at(l + k * 0.52, 18.35, 2.1)], out, WHITE);
        flat(mesh, [rim[5]!, at(l + k * 0.52, 18.35, 2.1), at(l, 18.35, 2.1)], out, WHITE);
      }
      arc(l, 17.32, 0.46, 2.13, 0.05);
      for (const h of [14.5, 15.45, 16.4, 17.3]) slab(details, l, 0.95, h - 0.035, h + 0.035, 1.96, 0.05);
      slab(details, l, 0.06, 13.4, 17.75, 1.96, 0.05);
    }

    // On the gutter stand small arched gables with tall finials, two to a side, and a fan of ironwork between them.
    slab(mesh, 0, 4.94, 18.35, 18.52, 2, 0.47);
    for (const l of [-1.93, 1.93]) {
      flat(mesh, [...Array.from({ length: 9 }, (_, i): V3 => at(l + Math.cos((i / 8) * Math.PI) * 0.42, 18.52 + Math.sin((i / 8) * Math.PI) * 0.5, 2.4))], out, SHADE);
      details.tube([[-0.5, 0], [-0.44, 0.28], [-0.26, 0.52], [-0.08, 0.66], [0, 0.85], [0.08, 0.66], [0.26, 0.52], [0.44, 0.28], [0.5, 0]].map(([a, h]): V3 => at(l + a!, 18.52 + h!, 2.42)), 0.055, 4, WHITE);
      for (const k of [-1, 1]) plane(mesh, [at(l, 19.12, 2.4), at(l, 19.12, 1.6), at(l + k * 0.46, 18.55, 2.4)], SHADE, WHITE);
      details.turned(...s.p(2.42, l), [[0.05, y + 19.3], [0.1, y + 19.45], [0.05, y + 19.6], [0.04, y + 19.85], [0.09, y + 19.95], [0.02, y + 20.05], [0, y + 20.5]], 5, WHITE);
    }
    for (const a of [0.15, 0.32, 0.5, 0.68, 0.85]) band(details, [at(0, 18.52, 2.42), at(-Math.cos(a * Math.PI) * 0.5, 18.52 + Math.sin(a * Math.PI) * 0.62, 2.42)], 0.05, out, WHITE);

    // Blind arches round the neck.
    for (let i = 0; i < 8; i++) slab(details, -0.84 + i * 0.24, 0.15, 19.95, 20.3, 1.09, 0.03, SHADE);
    slab(details, 0, 2.1, 19.72, 19.85, 1.09, 0.03);

    // The clock: white glass behind black iron.
    const [mid, r, o] = [22, 0.81, 1.08];
    const disc = (radius: number, off: number, p: Paint): void => flat(mesh, Array.from({ length: 24 }, (_, i): V3 => at(Math.cos((i / 24) * Math.PI * 2) * radius, mid + Math.sin((i / 24) * Math.PI * 2) * radius, o + off)), out, p);
    disc(r + 0.13, 0.02, WHITE);
    disc(r + 0.03, 0.045, BLACK);
    disc(r - 0.03, 0.07, { ...paint('#f1efe6'), accent: 'lamp' });
    arc(0, mid, r + 0.13, o + 0.04, 0.03);
    const hand = (turn: number, from: number, to: number, wide: number, off: number, tip = wide): void => {
      const [c, q] = [Math.sin(turn), Math.cos(turn)];
      // Clockwise from the top as seen from outside, where the left of the tower is on the right hand of `t`.
      const p = (d: number, w: number): V3 => at(-(c * d + q * w), mid + q * d - c * w, o + off);
      flat(mesh, [p(from, -wide), p(to, -tip), p(to, tip), p(from, wide)], out, BLACK);
    };
    ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((word, i) => {
      const wide = [...word].map((c) => (c === 'I' ? 0.045 : 0.085));
      let from = -wide.reduce((a, b) => a + b, 0) / 2;
      const turn = (i / 12) * Math.PI * 2;
      const [c, q] = [Math.sin(turn), Math.cos(turn)];
      const stroke = (w0: number, d0: number, w1: number, d1: number): void => {
        const p = (d: number, w: number): V3 => at(-(c * d + q * w), mid + q * d - c * w, o + 0.09);
        flat(mesh, [p(d0, w0 - 0.017), p(d0, w0 + 0.017), p(d1, w1 + 0.017), p(d1, w1 - 0.017)], out, BLACK);
      };
      [...word].forEach((letter, j) => {
        const [l, m, r] = [from + 0.012, from + wide[j]! / 2, from + wide[j]! - 0.012];
        from += wide[j]!;
        if (letter === 'I') stroke(m, 0.58, m, 0.74);
        else if (letter === 'V') { stroke(l, 0.74, m, 0.58); stroke(r, 0.74, m, 0.58); }
        else { stroke(l, 0.74, r, 0.58); stroke(r, 0.74, l, 0.58); }
      });
    });
    // The iron that holds the glass: a hexagon in the middle, and a zigzag from its corners out to the hours.
    const spot = (turn: number, d: number): V3 => at(-Math.sin(turn) * d, mid + Math.cos(turn) * d, o + 0.085);
    for (let i = 0; i < 6; i++) {
      const [a, b] = [(i / 6) * Math.PI * 2, ((i + 1) / 6) * Math.PI * 2];
      const h = (a + b) / 2;
      band(details, [spot(a, 0), spot(a, 0.27)], 0.022, out, BLACK);
      band(details, [spot(a, 0.27), spot(h, 0.42), spot(b, 0.27)], 0.022, out, BLACK);
      band(details, [spot(h, 0.42), spot(h, 0.57)], 0.022, out, BLACK);
    }
    band(details, Array.from({ length: 25 }, (_, i) => spot((i / 24) * Math.PI * 2, 0.55)), 0.022, out, BLACK);
    // Ten past ten.
    hand((10.17 / 12) * Math.PI * 2, -0.1, 0.42, 0.04, 0.11, 0.018);
    hand((10 / 60) * Math.PI * 2, -0.14, 0.66, 0.028, 0.13, 0.012);

    // Leaves in the corners round the clock, a steep gable over it, and a rounded edge at the corner.
    for (const a of [-1, 1]) for (const b of [-1, 1]) flat(details, [at(a * 0.98, mid + b * 0.98, o + 0.03), at(a * 0.98, mid + b * 0.62, o + 0.03), at(a * 0.62, mid + b * 0.98, o + 0.03)], out, SHADE);
    flat(mesh, [at(-1.24, 22.87, 1.14), at(1.24, 22.87, 1.14), at(0, 23.72, 1.14)], out, SHADE);
    for (const k of [-1, 1]) {
      mesh.tube([at(k * 1.3, 22.84, 1.2), at(0, 23.76, 1.2)], 0.08, 4, WHITE);
      plane(mesh, [at(0, 23.76, 1.24), at(0, 23.76, 0), at(k * 1.24, 22.9, 1.24)], SHADE, WHITE);
    }
    const [x, z] = s.p(1.1, 1.1);
    mesh.turned(x, z, [[0.09, y + 20.75], [0.09, y + 22.8], [0.14, y + 22.9]], 6, WHITE);
    details.turned(...s.p(1.24, 1.24), [[0.03, y + 22.9], [0.05, y + 23.05], [0, y + 23.45]], 4, WHITE);
  }
  // The skirt of slates, the neck, the cornice and the clock stage.
  const slate = paint('#b9b7b0');
  mesh.loft(square(2.4), y + 18.5, square(1.6), y + 19.15, slate);
  mesh.loft(square(1.6), y + 19.15, square(1.1), y + 19.72, slate);
  block(1.09, 19.6, 20.45);
  block(1.18, 20.4, 20.55, WHITE, true);
  block(1.27, 20.55, 20.72, WHITE, true);
  block(1.08, 20.72, 22.9);
  // The open crown: eight curved ribs on a low drum, a collar, and the weathervane.
  mesh.prism(circle(cx, cz, 0.92, 8), y + 23.4, y + 24.08, SHADE, WHITE);
  const a0 = Math.atan2(eight[0]!.n[1], eight[0]!.n[0]);
  for (let j = 0; j < 8; j++) {
    const a = a0 + (j / 8) * Math.PI * 2;
    const [c, q] = [Math.cos(a), Math.sin(a)];
    const rib = (t: number, r = 0): V3 => {
      const w = 0.9 * Math.cos(t * Math.PI * 0.47) ** 0.7 + 0.03 + r;
      return [cx + c * w, y + 24.05 + t * 2.1, cz + q * w];
    };
    mesh.tube(Array.from({ length: 8 }, (_, i) => rib(i / 7)), 0.035, 4, WHITE);
    const side: V3 = [-q, 0, c];
    // Curls run up the back of every rib, and a palm leaf stands between each two.
    for (let i = 0; i < 9; i++) {
      const [p, m, e] = [rib(i / 10), rib((i + 0.6) / 10, 0.11), rib((i + 0.95) / 10, 0.02)];
      flat(details, [p, m, e], side, WHITE);
      flat(details, [p, m, e], [q, 0, -c], WHITE);
    }
    const b = a + Math.PI / 8;
    const leaf = (l: number, h: number): V3 => [cx + Math.cos(b) * 0.8 - Math.sin(b) * l, y + 24.05 + h, cz + Math.sin(b) * 0.8 + Math.cos(b) * l];
    for (const k of [1, -1]) flat(details, [leaf(-0.1, 0), leaf(0.1, 0), leaf(0.2, 0.3), leaf(0, 0.48), leaf(-0.2, 0.3)], [Math.cos(b) * k, 0, Math.sin(b) * k], WHITE);
  }
  mesh.turned(cx, cz, [[0.12, y + 26.1], [0.2, y + 26.3], [0.1, y + 26.42], [0.14, y + 26.52], [0.04, y + 26.75], [0.03, y + 28.6], [0, y + 28.9]], 6, WHITE);
  for (const [a, b] of [eight[0]!.n, eight[2]!.n]) {
    mesh.box(cx, cz, a, b, 1.05, 0.035, y + 27.32, y + 27.36, WHITE, WHITE, true);
    for (const k of [-1, 1]) details.box(cx + a * k * 0.52, cz + b * k * 0.52, a, b, 0.14, 0.03, y + 27.27, y + 27.42, WHITE, WHITE, true);
  }
  // A rod runs up through the crown, made of flat blades that widen inside the clock stage, where nobody sees them.
  // Tools that simplify a shape for far away drop anything thin, and the wide foot makes them keep the full height.
  for (const { n } of eight.filter((e) => e.k % 2 === 0)) {
    const on = (l: number, h: number): V3 => [cx + n[0] * 0.02 + n[1] * l, y + h, cz + n[1] * 0.02 - n[0] * l];
    const line = [on(-1, 21), on(1, 21), on(0.07, 24.05), on(-0.07, 24.05), on(0.03, 28.9), on(-0.03, 28.9)].map((q) => mesh.vertex(q, [0, 0], WHITE));
    for (const [a, b, c] of [[0, 1, 2], [0, 2, 3], [3, 2, 4], [3, 4, 5]]) mesh.triangle(line[a!]!, line[b!]!, line[c!]!);
  }
  // The arrow turns above its four arms.
  mesh.box(cx, cz, 0.8, 0.6, 0.62, 0.03, y + 28.14, y + 28.18, WHITE, WHITE, true);
  mesh.box(cx - 0.8 * 0.26, cz - 0.6 * 0.26, 0.8, 0.6, 0.2, 0.03, y + 28.06, y + 28.26, WHITE, WHITE, true);
}

/** The floor's height above the sea, set when the hall is built. */
let SITE_Y = 0;

/** For a map without shop signs, `signs` leaves out lettering and boards. `fine` adds the smallest ironwork, which costs half as much again. */
export function lauPaSat(site: Site, { signs = true, fine = false } = {}): void {
  const { mesh, details } = site;
  const [cx, cz] = CENTRE;
  const edge = RING + WIDE;
  const outline: Ring = orient(eightSides(0).map((s) => s.p(edge - 0.4, (edge - 0.4) * HALF)));
  const y = lowest(site, outline) + RISE;
  SITE_Y = y;
  const eight = eightSides(y);
  mesh.prism(outline, y - RISE - 0.3, y, paint('#6f6d69'), TIMBER);

  const corner = (r: number): number => r * HALF;
  const valley = WIDE / HALF;
  for (const s of eight) {
    const { v } = s;
    const out = RING + WIDE;
    const inn = RING - WIDE;
    for (const k of [-1, 1]) {
      // The roof: the ring outside its ridge and inside it, and the nave down to the glass and up to the middle.
      plane(mesh, [v(out, k * corner(out), EAVES), v(out, k * WIDE, EAVES), v(RING, 0, RIDGE), v(RING, k * corner(RING), RIDGE)], TILES);
      plane(mesh, [v(RING, 0, RIDGE), v(RING, k * corner(RING), RIDGE), v(inn, k * corner(inn), EAVES), v(inn, k * WIDE, EAVES)], TILES);
      plane(mesh, [v(RING, 0, RIDGE), v(DRUM, 0, RIDGE), v(DRUM, k * corner(DRUM), RIDGE - ((RIDGE - EAVES) * corner(DRUM)) / WIDE), v(valley, k * WIDE, EAVES), v(inn, k * WIDE, EAVES)], TILES);
      // The raised caps over the ridges.
      const [lift, low, c] = [RIDGE + 0.45, RIDGE - 0.62, 1.15];
      plane(mesh, [v(RING, 0, lift), v(RING, k * corner(RING), lift), v(RING + c, k * corner(RING + c), low), v(RING + c, k * 0.8, low), v(RING + 0.4, 0, lift - 0.37)], CAP, DARK);
      plane(mesh, [v(RING, 0, lift), v(RING, k * corner(RING), lift), v(RING - c, k * corner(RING - c), low), v(RING - c, k * c, low)], CAP, DARK);
      plane(mesh, [v(RING, 0, lift), v(11.2, 0, lift), v(11.2, k * c, low), v(RING - c, k * c, low)], CAP, DARK);
      // The gap under them, in shadow.
      const gap = (out: number): number => RIDGE - ((RIDGE - EAVES) * out) / WIDE;
      for (const [r, to] of [[RING + 0.95, 1], [RING - 0.95, -1]] as P[]) flat(mesh, [v(r, 0, gap(0.95)), v(r, k * corner(r), gap(0.95)), v(r, k * corner(r), low + 0.12), v(r, 0, low + 0.12)], [s.n[0] * to, 0, s.n[1] * to], DARK);
      flat(mesh, [v(RING, k * 0.95, gap(0.95)), v(11.25, k * 0.95, gap(0.95)), v(11.25, k * 0.95, low + 0.12), v(RING, k * 0.95, low + 0.12)], [s.t[0] * k, 0, s.t[1] * k], DARK);
      // White gutters, and the scalloped board below the outer ones.
      mesh.tube([v(out, k * corner(out), EAVES - 0.03), v(out, k * WIDE, EAVES - 0.03)], 0.1, 4, WHITE);
      valance(details, v(out - 0.02, k * corner(out), EAVES - 0.08), v(out - 0.02, k * WIDE, EAVES - 0.08), s.n);
      valance(details, v(inn, k * WIDE, EAVES - 0.05), v(inn, k * corner(inn), EAVES - 0.05), minus(s.n));
      // Slanting pipes carry the rain from the gutter back to the columns.
      for (const l of [6.9, 13.34]) details.tube([v(out - 0.05, k * (l + 0.3), EAVES - 0.15), v(RING + POST, k * l, CAPITAL - 0.35)], 0.05, 4, WHITE);
    }
    mesh.tube([v(RING, -corner(RING), RIDGE + 0.52), v(RING, corner(RING), RIDGE + 0.52)], 0.1, 4, WHITE);
    mesh.tube([v(RING, 0, RIDGE + 0.52), v(11.2, 0, RIDGE + 0.52)], 0.1, 4, WHITE);
    crest(details, v(RING, -corner(RING), RIDGE + 0.6), v(RING, corner(RING), RIDGE + 0.6), fine);
    crest(details, v(RING, 0, RIDGE + 0.6), v(11.2, 0, RIDGE + 0.6), fine, fine);
    // A taller finial where two sides meet, and one over each way in.
    for (const l of [0, corner(RING)]) details.turned(...s.p(RING, l), [[0.06, y + RIDGE + 0.6], [0.05, y + RIDGE + 1.2], [0.11, y + RIDGE + 1.32], [0.04, y + RIDGE + 1.45], [0, y + RIDGE + 1.8]], 5, WHITE);

    // The skylight between this nave and the next: two panes that rise to a ridge and end in a glass wall.
    const next = eight[(s.k + 1) % 8]!;
    const long = 1 / Math.cos(Math.PI / 8);
    const axis = (r: number, h: number): V3 => v(r / long, (r / long) * HALF, h);
    const [tip, tail] = [axis(14.2, 5.65), axis(25, 6.75)];
    for (const [side, l] of [[s, 1], [next, -1]] as [Side8, number][]) {
      const wing = side.v(inn - 0.1, l * (WIDE + 0.12), 5.75);
      const down = (q: V3): V3 => [q[0], y + EAVES - 0.02, q[2]];
      plane(mesh, [tip, wing, tail], GLASS, GLASS);
      const [across, outward]: V3[] = [[side.t[0] * -l, 0, side.t[1] * -l], [side.n[0], 0, side.n[1]]] as V3[];
      for (const k of [1, -1]) {
        flat(mesh, [tip, wing, down(wing), down(tip)], [across![0] * k, 0, across![2] * k], paint('#7d8584', 'louvred', 'charcoal', 3));
        flat(mesh, [wing, tail, down(tail), down(wing)], [outward![0] * k, 0, outward![2] * k], GLASS);
      }
      details.tube([tip, wing], 0.05, 3, SHADE);
      details.tube([wing, tail], 0.05, 3, SHADE);
      // Glazing bars, and louvres near the wide end.
      for (const t of [0.3, 0.5, 0.68]) details.tube([mix(tip, wing, t), mix(tip, tail, t)], 0.03, 3, SHADE);
      for (const t of [0.78, 0.86, 0.94]) details.tube([mix(tip, wing, t), mix(mix(tip, tail, t), mix(tip, wing, t), 0.45)], 0.09, 3, SHADE);
    }
    mesh.tube([tip, tail], 0.07, 4, WHITE);

    // Columns: seven to a side outside, five inside, and pairs down the nave.
    const [o, i] = [RING + POST, RING - POST];
    const row = [-10.12, -6.84, -POST, POST, 6.84, 10.12, o * HALF];
    for (const l of row) column(mesh, s.p(o, l), y);
    const inner = [-6.97, -POST, POST, 6.97, i * HALF];
    for (const l of inner) column(mesh, s.p(i, l), y);
    const down = [21.75, 18.45, 15.15, 11.85];
    for (const d of down) for (const l of [-POST, POST]) column(mesh, s.p(d, l), y);
    column(mesh, s.p(POST / HALF, POST), y, 5.9);
    // Arches between them, along the rows and across the roof.
    [-o * HALF, ...row].forEach((l, j, all) => { if (j && j !== 4) arcade(details, v(o, all[j - 1]!, 0), v(o, l, 0), y, fine, true); });
    [-i * HALF, ...inner].forEach((l, j, all) => { if (fine && j && j !== 3) arcade(details, v(i, all[j - 1]!, 0), v(i, l, 0), y, fine); });
    const line = [i, ...down, POST / HALF];
    line.forEach((d, j) => {
      for (const l of [-POST, POST]) if (j) arcade(details, v(line[j - 1]!, l, 0), v(d, l, 0), y, fine);
      truss(details, v(d, -POST, 0), v(d, POST, 0), y, fine);
    });
    for (const l of [-6.9, 6.9]) truss(details, v(i, l, 0), v(o, l, 0), y, fine);
    gable(site, s, signs, fine);
    // Steps up from the street, where no restaurant stands against the hall.
    if (s.k !== 0 && s.k !== 2) for (let j = 0; j < 4; j++) mesh.box(...s.p(edge - 0.4 + 0.16 * (4 - j), 0), s.t[0], s.t[1], 7.6, 0.32 * (4 - j), y - RISE - 0.3, y - RISE + 0.15 * (j + 1), paint('#77756f'), paint('#85837c'));

    // Stalls stand under the glass, facing the naves, and behind the outer columns, facing the street.
    for (const k of [-1, 1]) {
      stalls(site, s.p(k > 0 ? 24.4 : 16.2, k * (POST + 0.55)), k > 0 ? minus(s.n) : s.n, minus([s.t[0] * k, s.t[1] * k]), 8.2, 2, 3, y, s.k * 2 + (k > 0 ? 1 : 0), signs);
      stalls(site, s.p(31.1, k > 0 ? 4.3 : -11.1), s.t, s.n, 6.8, 2.4, 2, y, s.k * 3 + (k > 0 ? 2 : 0), signs);
      for (const [j, d] of [23.4, 20.6, 17.8, 15].entries()) table(site, s.p(d, k * 2.45), s.n, y, s.k * 3 + j);
      for (const [j, l] of [5.6, 8.4].entries()) table(site, s.p(26.6, k * l), s.t, y, s.k * 5 + j + 2);
    }
    for (const d of [13.5, 18.5, 23.5]) {
      const [x, z] = s.p(d, 0);
      details.turned(x, z, [[0, y + 6.3], [0.2, y + 6.45], [0.12, y + 6.7], [0, y + 6.72]], 6, LIT);
      details.turned(x, z, [[0.02, y + 6.7], [0.02, y + RIDGE - 0.2]], 3, DARK);
    }
    // Wide slow fans hang from the ridge.
    for (const d of [16.8, 25.6]) {
      const [x, z] = s.p(d, 0);
      const h = y + 5.9;
      details.turned(x, z, [[0.03, h], [0.03, y + RIDGE - 0.2]], 4, WHITE);
      details.turned(x, z, [[0, h - 0.12], [0.2, h - 0.08], [0, h + 0.12]], 6, WHITE);
      for (let j = 0; j < 6; j++) {
        const w = (j / 6) * Math.PI * 2 + s.k;
        details.box(x + Math.cos(w) * 1.05, z + Math.sin(w) * 1.05, Math.cos(w), Math.sin(w), 1.8, 0.16, h - 0.02, h + 0.02, WHITE, WHITE, true);
      }
    }
  }

  // The drinks counter in the middle, under the tower.
  mesh.prism(circle(cx, cz, 3.4, 8), y, y + 1.1, paint('#5d3a2a', 'metal'), paint('#c9ccca', 'metal'));
  mesh.prism(circle(cx, cz, 3.6, 8), y + 2.5, y + 3.2, paint('#4a3426', 'metal'), DARK, true);
  for (const p of circle(cx, cz, 2.6, 4)) mesh.box(p[0], p[1], 1, 0, 0.14, 0.14, y + 1.1, y + 2.5, DARK);
  middleRoof(site, eight);
  clockTower(site, eight, y);
}

/** The small restaurants round the hall: one storey, under tiles. */
const PAVILION = { kind: 'block', wall: 'shopfront', street: null, colour: '#e6e0d0', roofColour: '#a5634f' } as const;

export default {
  models: [{ name: 'Lau Pa Sat', tile: '116_114', build: (site) => lauPaSat(site) }],
  corrections: {
    '70dd61f4': { hide: true, why: 'Lau Pa Sat is modelled by hand. The map guesses 78 m from the towers around it' },
    a4105eab: { height: 4.6, look: PAVILION, why: 'A single-storey pavilion with a tiled roof beside Lau Pa Sat, not a shophouse. Its height is judged from photos' },
    '179ce8f3': { height: 4.6, look: PAVILION, why: 'The other part of the pavilion a4105eab' },
    '1b2c96ae': { hide: true, why: 'Mapped twice: photos from above show one restaurant at this corner of Lau Pa Sat, 7a76bb56' },
    '7a76bb56': { height: 4.6, look: PAVILION, why: 'A single-storey restaurant beside Lau Pa Sat, not a shophouse' },
  },
} satisfies Landmark;
