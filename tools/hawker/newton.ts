/**
 * Newton Food Centre: a horseshoe of low tiled roofs round a paved court.
 * The outline is mapped. The look comes from photos, and the places of stalls and tables are a fair guess.
 */
import { Place } from '../buildings/chinese.ts';
import type { Site } from '../buildings/generic.ts';
import { cross, type Mesh, type Paint, type V3 } from '../buildings/mesh.ts';
import { contains, orient, signedArea, type P, type Ring } from '../buildings/shape.ts';
import { lerp } from '../hdb/kit.ts';
import { dice } from '../shopfronts/kit.ts';
import { UNDER, floor, hallAt, words } from './centres.ts';
import { corner, evenly, fans, outside, posts, tubes, wash } from './fittings.ts';
import { DARK, LAMP, WHITE, fixture, plain, solid, table, take, type Hall } from './hall.ts';
import { STALL, spine } from './stall.ts';

/** Where the roof turns or ends: the outer corner, the inner one, and how far the ridge stands above the eaves. */
const NODES: readonly { out: P; court: P; rise: number }[] = [
  { out: [52.66, 52.53], court: [48.88, 62.76], rise: 2.3 },
  { out: [37.25, 45.73], court: [31.3, 55.8], rise: 2.4 },
  { out: [18.27, 23.49], court: [14.83, 36.92], rise: 2.5 },
  { out: [10.06, 23.5], court: [13.22, 38.25], rise: 2.5 },
  { out: [-15.41, 46.91], court: [-1.9, 51], rise: 2.5 },
  { out: [-10.63, 91.43], court: [0.1, 73.37], rise: 3 },
  { out: [53.45, 86.62], court: [52.56, 69.09], rise: 3 },
];
const EAVES = 3.85;
/** Share of the seats that people may take. With all of them there would be too many people to draw. */
const BUSY = 0.26;
const OVERHANG = 0.95;
const TILES: Paint = { facade: 'tiles', colour: '#a3685e' };
const CAP = plain('#8d4238');
const RED = plain('#7d2f28');
const TIMBER = plain('#74503c');
const POST = plain('#c3c7c8');
const PANEL = plain('#a3a9ab');
const LOUVRE = plain('#8d9395');
const BLACK = plain('#24262a');

/** A flat piece with straight edges, seen from above or from below, with its pattern laid out in metres along a line. */
function slab(mesh: Mesh, points: V3[], paint: Paint, along: P, up = true, size = 2.4): void {
  const [a, b, c] = points as [V3, V3, V3];
  const rises = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]])[1] > 0;
  const list = rises === up ? points : [...points].reverse();
  const l = Math.hypot(...along);
  const [ux, uz] = [along[0] / l, along[1] / l];
  const [o] = points as [V3];
  const ids = list.map((p) => {
    const [dx, dz] = [p[0] - o[0], p[2] - o[2]];
    return mesh.vertex(p, [(dx * ux + dz * uz) / size, Math.hypot(dx * uz - dz * ux, p[1] - o[1]) / size], paint);
  });
  for (let i = 1; i + 1 < ids.length; i++) mesh.triangle(ids[0]!, ids[i]!, ids[i + 1]!);
}

/** One straight wing. u runs along it, and its stalls look along v. */
interface Wing extends Hall {
  rise: number;
  /** Where the wings before this one put a post at their ends. */
  corners: P[];
}

/** Height of the ceiling at a distance from the ridge. */
const ceiling = ({ deep, rise }: Wing, v: number): number => EAVES + rise * (1 - Math.abs(v) / (deep / 2)) - 0.14;

/** The ends of a wing at a distance from its ridge. The mitred corners make it longer on the outside. */
function span({ at, ring }: Wing, v: number): [number, number] {
  const us: number[] = [];
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]!;
    const [a, b] = [p, q].map(([x, z]) => [(x - at.x) * at.ux + (z - at.z) * at.uz, (z - at.z) * at.ux - (x - at.x) * at.uz] as P) as [P, P];
    if ((a[1] - v) * (b[1] - v) < 0) us.push(a[0] + ((b[0] - a[0]) * (v - a[1])) / (b[1] - a[1]));
  });
  return [Math.min(...us), Math.max(...us)];
}

export function wing(site: Site, i: number, corners: P[], way = 1): Wing {
  const [a, b] = [NODES[i]!, NODES[i + 1]!];
  const [m, n] = [lerp(a.out, b.out, 0.5), lerp(a.court, b.court, 0.5)];
  const [dx, dz] = [b.out[0] - a.out[0], b.out[1] - a.out[1]];
  const long = Math.hypot(dx, dz);
  // Towards the court, square to the outer wall.
  const s = Math.sign(dx * (n[1] - m[1]) - dz * (n[0] - m[0]));
  const front: P = [(-dz / long) * s, (dx / long) * s];
  const deep = (n[0] - m[0]) * front[0] + (n[1] - m[1]) * front[1];
  const ring: Ring = [a.out, b.out, b.court, a.court];
  const middle: P = [m[0] + (front[0] * deep) / 2, m[1] + (front[1] * deep) / 2];
  const hall = hallAt(site, `newton${i}`, middle, [front[0] * way, front[1] * way], long, deep, 'white', orient(ring), BUSY);
  return { ...hall, rise: (a.rise + b.rise) / 2, corners };
}

/** Tiled slopes on both sides of one ridge that follows the horseshoe, with a pale ceiling below. */
function roofs({ mesh }: Site, y: number): void {
  const ends = NODES.map(({ out, court, rise }, i) => {
    const ridge = lerp(out, court, 0.5);
    const reach = 1 + OVERHANG / (Math.hypot(out[0] - court[0], out[1] - court[1]) / 2);
    // The two open ends hang over their gables.
    const next = i === 0 ? NODES[1]! : i === NODES.length - 1 ? NODES[i - 1]! : null;
    const away: P = next ? [(out[0] - next.out[0]), (out[1] - next.out[1])] : [0, 0];
    const l = Math.hypot(...away) || 1;
    const spot = (p: P, h: number): V3 => [p[0] + (away[0] / l) * 0.9, y + h, p[1] + (away[1] / l) * 0.9];
    const low = EAVES + rise * (1 - reach);
    return { ridge: spot(ridge, EAVES + rise), out: spot(lerp(ridge, out, reach), low), court: spot(lerp(ridge, court, reach), low) };
  });
  const down = (p: V3, by: number): V3 => [p[0], p[1] - by, p[2]];
  ends.slice(1).forEach((b, i) => {
    const a = ends[i]!;
    for (const side of ['out', 'court'] as const) {
      const along: P = [b[side][0] - a[side][0], b[side][2] - a[side][2]];
      const face = [a.ridge, b.ridge, b[side], a[side]];
      slab(mesh, face, TILES, along);
      slab(mesh, face.map((p) => down(p, 0.12)), UNDER, along, false);
      // The board along the eaves, seen from both sides.
      const edge = [down(a[side], 0.26), down(b[side], 0.26), b[side], a[side]] as const;
      mesh.quad(...edge, RED);
      mesh.quad(edge[1], edge[0], edge[3], edge[2], RED);
    }
    mesh.tube([down(a.ridge, -0.07), down(b.ridge, -0.07)], 0.15, 5, CAP);
  });
  for (const i of [2, 3, 4, 5]) for (const side of ['out', 'court'] as const) mesh.tube([down(ends[i]!.ridge, -0.06), down(ends[i]![side], -0.06)], 0.11, 5, CAP);
}

/** The grey back of the stalls along the road: panels, a dark gap, and louvres up to the eaves. `gaps` are ways in. */
function back(wing: Wing, gaps: readonly P[], doors: readonly number[]): void {
  const { at, deep, site: { mesh, details } } = wing;
  const v = -deep / 2 + 0.2;
  const [from, to] = span(wing, v);
  const edges = [from + 0.05, ...gaps.flatMap(([u, wide]) => [u - wide / 2, u + wide / 2]), to - 0.05];
  // The louvres run on over the ways in.
  const all = to - from - 0.1;
  const middle = (from + to) / 2;
  at.box(mesh, middle, v + 0.06, all, 0.04, 2.62, EAVES, plain('#6b7173'));
  for (let h = 2.64; h < EAVES - 0.1; h += 0.2) at.box(details, middle, v - 0.02, all, 0.09, h, h + 0.13, LOUVRE, LOUVRE, true);
  at.box(mesh, middle, v, all, 0.16, 2.5, 2.62, POST, POST, true);
  for (let i = 0; i < edges.length; i += 2) {
    const [a, b] = [edges[i]!, edges[i + 1]!];
    if (b - a < 0.3) continue;
    at.box(mesh, (a + b) / 2, v, b - a, 0.12, 0, 2.3, PANEL, PANEL, false);
    at.box(details, (a + b) / 2, v - 0.07, b - a, 0.03, 0, 0.16, plain('#6f7577'));
    // An exhaust duct shows in the gap above the panels.
    mesh.tube([at.at(a + 0.3, v + 0.55, 2.42), at.at(b - 0.3, v + 0.55, 2.42)], 0.2, 6, plain('#b9bdbd'));
    for (const u of evenly(a, b, 1.25).slice(1, -1)) at.box(details, u, v - 0.065, 0.035, 0.02, 0.16, 2.3, plain('#868c8e'));
    for (const u of evenly(a + 0.1, b - 0.1, 5)) at.box(mesh, u, v - 0.05, 0.18, 0.2, 0, EAVES, POST, POST, false);
  }
  for (const u of doors) {
    at.box(details, u, v - 0.075, 0.95, 0.05, 0.05, 2.1, plain('#7d8587'));
    at.box(details, u + 0.36, v - 0.12, 0.05, 0.05, 0.95, 1.15, DARK);
  }
}

/** Brown timber lattice between the boards of the stalls and the ceiling. */
function lattice({ site: { mesh, details }, at }: Hall, from: number, to: number, v: number, low: number, high: number, way: number): void {
  at.box(mesh, (from + to) / 2, v - way * 0.08, to - from, 0.03, low, high, plain('#3a2b24'));
  for (const h of [low + 0.04, high - 0.05]) at.box(details, (from + to) / 2, v, to - from, 0.07, h - 0.05, h + 0.05, TIMBER, TIMBER, true);
  const rows = Math.max(1, Math.round((high - low) / 0.75));
  const tall = (high - low) / rows;
  const n = Math.max(1, Math.round((to - from) / (tall * 1.15)));
  const w = (to - from) / n;
  const half = 0.03;
  for (let k = 1; k < rows; k++) at.box(details, (from + to) / 2, v, to - from, 0.06, low + k * tall - 0.035, low + k * tall + 0.035, TIMBER, TIMBER, true);
  for (let u = from; u < to + 0.1; u += w * 3) at.box(details, Math.min(u, to), v, 0.1, 0.07, low, high, TIMBER, TIMBER, false);
  // Crossed laths. They are thin sheets, because there are hundreds.
  for (let i = 0; i < n; i++) for (let k = 0; k < rows; k++) for (const turn of [0, 1]) {
    const u = from + i * w;
    const [a, b] = [low + (k + turn) * tall, low + (k + 1 - turn) * tall];
    const d = v + way * (0.01 + turn * 0.012);
    const p = [at.at(u, d, a - half), at.at(u + w, d, b - half), at.at(u + w, d, b + half), at.at(u, d, a + half)] as const;
    if (way > 0) details.quad(...p, TIMBER);
    else details.quad(p[1], p[0], p[3], p[2], TIMBER);
  }
}

/** A triangle of boards, with slats that let the air through. `at` is the middle of its foot and faces outwards. */
function pediment({ site: { mesh, details } }: Hall, at: Place, half: number, rise: number, name: boolean): void {
  const tri = [at.at(-half, 0, 0), at.at(half, 0, 0), at.at(0, 0, rise)] as const;
  mesh.quad(tri[0], tri[1], tri[2], tri[2], plain(name ? '#3a2a26' : '#4a4f52'));
  mesh.quad(tri[1], tri[0], tri[2], tri[2], plain('#8f8b84'));
  const clear = (h: number): number => half * (1 - h / rise) - 0.35;
  for (let h = 0.12; clear(h + 0.1) > 0.25; h += 0.19) at.box(details, 0, 0.03, clear(h + 0.1) * 2, 0.05, h, h + 0.1, name ? RED : LOUVRE, undefined, true);
  // Thick red boards follow the slopes.
  for (const s of [-1, 1]) {
    const p = [at.at(s * (half + 0.5), 0.16, -0.62), at.at(s * (half + 0.5), 0.16, -0.24), at.at(0, 0.16, rise + 0.14), at.at(0, 0.16, rise - 0.26)] as const;
    mesh.quad(p[0], p[1], p[2], p[3], RED);
    mesh.quad(p[3], p[2], p[1], p[0], RED);
  }
  at.box(mesh, 0, 0.08, half * 2, 0.14, -0.2, 0.06, RED, RED, true);
}

/** Strokes of the letters on the sign, in a box one unit wide and high. */
const STROKES: Record<string, readonly [number, number, number, number][]> = {
  N: [[0, 0, 0, 1], [0, 1, 1, 0], [1, 0, 1, 1]],
  E: [[0, 0, 0, 1], [0, 0, 1, 0], [0, 0.5, 0.8, 0.5], [0, 1, 1, 1]],
  W: [[0, 1, 0.24, 0], [0.24, 0, 0.5, 0.75], [0.5, 0.75, 0.76, 0], [0.76, 0, 1, 1]],
  T: [[0, 1, 1, 1], [0.5, 0, 0.5, 1]],
  O: [[0, 0.2, 0, 0.8], [0, 0.8, 0.25, 1], [0.25, 1, 0.75, 1], [0.75, 1, 1, 0.8], [1, 0.8, 1, 0.2], [1, 0.2, 0.75, 0], [0.75, 0, 0.25, 0], [0.25, 0, 0, 0.2]],
};
const NEON: Paint = { ...plain('#cc2015'), accent: 'lamp' };

/** Letters made of light, `tall` metres high and centred on `at`. */
function neon({ site: { mesh } }: Hall, at: Place, text: string, low: number, tall: number, v: number): void {
  const wide = tall * 0.62;
  const step = tall * 0.9;
  const thick = tall * 0.085;
  [...text].forEach((letter, i) => {
    const left = (i - (text.length - 1) / 2) * step - wide / 2;
    for (const [u0, h0, u1, h1] of STROKES[letter]!) {
      const [a, b] = [[left + u0 * wide, low + h0 * tall], [left + u1 * wide, low + h1 * tall]] as [P, P];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [du, dh] = [((b[0] - a[0]) / l) * thick, ((b[1] - a[1]) / l) * thick];
      // Longer by half their width, so that the corners close.
      mesh.quad(at.at(a[0] - du + dh, v, a[1] - dh - du), at.at(b[0] + du + dh, v, b[1] + dh - du), at.at(b[0] + du - dh, v, b[1] + dh + du), at.at(a[0] - du - dh, v, a[1] - dh + du), NEON);
    }
  });
}

/** NEWTON in red over FOOD CENTRE in white, on a dark board. The board is `wide` metres and its foot is at `low`. */
function name(hall: Hall, at: Place, wide: number, low: number, v: number): void {
  const [big, small] = [wide * 0.2, wide * 0.115];
  const high = big + small + 0.34;
  at.box(hall.site.mesh, 0, v, wide, 0.12, low, low + high, BLACK, BLACK, true);
  words(hall, at, 'FOOD CENTRE', 0, v + 0.05, low + 0.1, small, { ...BLACK, accent: 'white' }, wide - 0.2);
  neon(hall, at, 'NEWTON', low + 0.26 + small, big * 0.82, v + 0.09);
  // A lamp along the foot of the board lights it after dark.
  at.box(hall.site.mesh, 0, v + 0.16, wide - 0.3, 0.06, low - 0.1, low - 0.04, LAMP);
}

/** A small roof across the slope, with a triangle of boards at its front. `out` is measured from the edge of the wing. */
function dormer(wing: Wing, u: number, half: number, rise: number, out: number, named: boolean): void {
  const { at, deep, rise: up, site: { mesh, details } } = wing;
  const front = deep / 2 + out;
  const foot = EAVES - 0.05;
  const meets = (h: number): number => (deep / 2) * (1 - (h - EAVES) / up);
  const wide = half + 0.55;
  const low = foot - (0.55 / half) * rise;
  for (const s of [-1, 1]) {
    const face = [at.at(u, front + 0.35, foot + rise), at.at(u + s * wide, front + 0.35, low), at.at(u + s * wide, Math.min(meets(low) - 0.05, front + 0.2), low), at.at(u, Math.max(0, meets(foot + rise) - 0.1), foot + rise)];
    slab(mesh, face, TILES, [-at.uz, at.ux]);
    slab(mesh, face.map(([x, y, z]): V3 => [x, y - 0.1, z]), UNDER, [-at.uz, at.ux], false);
  }
  mesh.tube([at.at(u, front + 0.35, foot + rise), at.at(u, Math.max(0, meets(foot + rise)), foot + rise)], 0.13, 5, CAP);
  const face = at.moved(u, front, foot);
  pediment(wing, face, half, rise, named);
  if (named) name(wing, face, half * 0.98, 0.18, 0.18);
  if (out < 1.5) return;
  // A porch deep enough to stand on its own posts, with lanterns.
  for (const s of [-1, 1]) {
    at.box(mesh, u + s * (half - 0.15), front - 0.2, 0.26, 0.26, 0, foot, POST, POST, false);
    at.box(details, u + s * (half - 0.15), front - 0.2, 0.32, 0.32, 0, 0.9, RED);
    fixture(wing, 'lantern', u + s * (half - 1.3), front - 0.5, 1, foot - 0.15);
  }
  tubes(wing, [u], front - out / 2, foot - 0.1);
}

/** A white cloth parasol on a pole, over a round table. */
function parasol(hall: Hall, u: number, v: number, n: number): void {
  const { at, site: { mesh, details } } = hall;
  at.column(mesh, u, v, 0, 3.3, 0.045, WHITE, 6);
  const cloth = plain('#d9d8d0');
  const ring = at.moved(u, v).ring(3.5, 3.5);
  const rows: [number, number][] = [[1, 2.5], [0.42, 2.92], [0, 3.55]];
  const [x, z] = at.p(u, v);
  rows.slice(1).forEach(([k1, h1], i) => {
    const [k0, h0] = rows[i]!;
    ring.forEach((p, j) => {
      const q = ring[(j + 1) % 4]!;
      const spot = (c: P, k: number, h: number): V3 => [x + (c[0] - x) * k, at.y + h, z + (c[1] - z) * k];
      const face = k1 ? [spot(p, k0, h0), spot(q, k0, h0), spot(q, k1, h1), spot(p, k1, h1)] : [spot(p, k0, h0), spot(q, k0, h0), spot(q, 0, h1)];
      slab(mesh, face, cloth, [q[0] - p[0], q[1] - p[1]]);
      slab(mesh, face, plain('#c9cac6'), [q[0] - p[0], q[1] - p[1]], false);
    });
  });
  // The hem hangs down a little.
  mesh.walls(ring, at.y + 2.36, at.y + 2.5, cloth);
  const all = { ...hall, ring: at.moved(u, v).ring(9, 9), taken: [] };
  table(all, u, v, n);
  at.box(details, u, v, 0.5, 0.5, 0, 0.09, plain('#8f9494'));
}

/** Coloured flags on a line that sags between two points. */
function flags({ details }: Site, a: V3, b: V3, sag: number, first: number): void {
  const spot = (t: number): V3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * (1 - (t * 2 - 1) ** 2), a[2] + (b[2] - a[2]) * t];
  details.tube([0, 0.17, 0.33, 0.5, 0.67, 0.83, 1].map(spot), 0.008, 3, WHITE);
  const colours = ['#c9382c', '#e0b030', '#2f7fb5', '#3f9a58', '#d9732a', '#7a4a9a'];
  const n = Math.floor(Math.hypot(b[0] - a[0], b[2] - a[2]) / 0.62);
  for (let i = 0; i < n; i++) {
    const [p, q, m] = [spot((i + 0.2) / n), spot((i + 0.8) / n), spot((i + 0.5) / n)];
    const tip: V3 = [m[0], m[1] - 0.44, m[2]];
    const paint = plain(colours[(i + first) % colours.length]!);
    details.quad(p, tip, q, q, paint);
    details.quad(q, tip, p, p, paint);
  }
}

/** Irregular flagstones: each cell of a jittered grid, cut back to where its neighbours begin. */
export function flagstones(ring: Ring, size: number, joint: number): P[][] {
  const roll = dice('newton/flagstones');
  const xs = ring.map((p) => p[0]);
  const zs = ring.map((p) => p[1]);
  const [x0, z0] = [Math.min(...xs), Math.min(...zs)];
  const [nx, nz] = [Math.ceil((Math.max(...xs) - x0) / size), Math.ceil((Math.max(...zs) - z0) / size)];
  const seed = (i: number, j: number): P => {
    const k = (j + 1) * (nx + 3) + i + 1;
    return [x0 + (i + 0.12 + roll(k * 2) * 0.76) * size, z0 + (j + 0.12 + roll(k * 2 + 1) * 0.76) * size];
  };
  /** The part of a shape on the side of a line that (dx, dz) points away from. */
  const cut = (shape: P[], px: number, pz: number, dx: number, dz: number): P[] => shape.flatMap((a, i) => {
    const b = shape[(i + 1) % shape.length]!;
    const [s, t] = [a, b].map(([x, z]) => (x - px) * dx + (z - pz) * dz) as [number, number];
    const kept: P[] = s <= 0 ? [a] : [];
    return s * t < 0 ? [...kept, lerp(a, b, s / (s - t))] : kept;
  });
  // Which way round the court runs decides which side of its edges is outside.
  const turn = Math.sign(signedArea(ring));
  const out: P[][] = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const [x, z] = seed(i, j);
    if (!contains(ring, x, z)) continue;
    let shape: P[] = [[x - size * 2, z - size * 2], [x - size * 2, z + size * 2], [x + size * 2, z + size * 2], [x + size * 2, z - size * 2]];
    for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) {
      if (!a && !b) continue;
      const [qx, qz] = seed(i + a, j + b);
      const [dx, dz] = [qx - x, qz - z];
      const l = Math.hypot(dx, dz);
      shape = cut(shape, x + dx / 2 - (dx / l) * (joint / 2), z + dz / 2 - (dz / l) * (joint / 2), dx / l, dz / l);
    }
    ring.forEach((p, k) => {
      const q = ring[(k + 1) % ring.length]!;
      // Only the edges close by, because the court is not convex.
      const t = Math.max(0, Math.min(1, ((x - p[0]) * (q[0] - p[0]) + (z - p[1]) * (q[1] - p[1])) / ((q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2)));
      if (Math.hypot(...lerp(p, q, t).map((c, axis) => c - (axis ? z : x))) > size * 1.3) return;
      shape = cut(shape, p[0], p[1], (q[1] - p[1]) * turn, -(q[0] - p[0]) * turn);
    });
    if (shape.length > 2 && Math.abs(signedArea(shape)) > 0.02) out.push(shape);
  }
  return out;
}

/** The open court: pale flagstones, long tables, lamp posts, parasols and strings of flags. */
function court(site: Site): void {
  const ring: Ring = [...NODES.map((n) => n.court)];
  const hall = hallAt(site, 'newton-court', [25, 62], [0.075, 0.997], 52, 20, 'white', orient(ring), BUSY);
  const { at } = hall;
  const { mesh, details } = site;
  floor(hall, plain('#8a5a4c'));
  // The stones keep a border of red pebbles along the halls.
  const inner: Ring = [[14.2, 40.4], [1.2, 52.2], [2.7, 71.4], [51, 67.4], [48.2, 64.6], [30.4, 57.6]];
  const stones = ['#c2b08c', '#cbb996', '#b3a282', '#c4ad8c', '#ad9c80'];
  const roll = dice('newton/stones');
  // Heights are stored in steps of 1.6 cm, so each layer is two steps above the last.
  mesh.floor(orient(inner), at.y + 0.03, plain('#857a6a'));
  flagstones(inner, 0.85, 0.045).forEach((shape, i) => {
    details.floor(shape, at.y + 0.06, plain(stones[Math.floor(roll(i) * stones.length)]!));
  });

  // Lamps stand first, then the way through from end to end, then the tables.
  const lamps: P[] = [[-14, 1.5], [0, 2.2], [13, 3.2], [-9, -12]];
  const tops = lamps.map(([u, v]): V3 => {
    at.column(mesh, u, v, 0, 4.6, 0.07, BLACK, 7);
    at.column(mesh, u, v, 0, 0.7, 0.13, BLACK, 7);
    for (const s of [-1, 1]) {
      at.box(details, u + s * 0.4, v, 0.8, 0.05, 4.42, 4.47, BLACK, BLACK, true);
      const [x, y, z] = at.at(u + s * 0.72, v, 4.4);
      details.turned(x, z, [[0, y - 0.42], [0.15, y - 0.34], [0.19, y - 0.02]], 8, LAMP);
      details.turned(x, z, [[0.26, y - 0.02], [0.1, y + 0.16], [0, y + 0.2]], 8, BLACK);
    }
    site.glow?.push(...at.at(u, v, 4).map((k) => Math.round(k * 100) / 100));
    take(hall, u, v, 0.3, 0.3);
    return at.at(u, v, 4.5);
  });
  take(hall, 2, 5.6, 40, 1.05);
  for (const [i, [u, v]] of ([[-18.5, -4.5], [-17.5, 0.2], [9, -1.6], [18, 1.4]] as const).entries()) {
    parasol(hall, u, v, i * 3 + 1);
    take(hall, u, v, 1.9, 1.9);
  }
  let n = 3;
  for (let v = -18; v <= 9; v += 2.7) for (let u = -25; u <= 25; u += 3.1) table(hall, u + (Math.round(v / 2.7) % 2 ? 0.8 : 0), v, n++, true);

  // Flags run from the lamps to the eaves.
  const eaves = (p: P): V3 => [p[0], at.y + EAVES - 0.3, p[1]];
  const hooks: P[] = [[13, 74], [0.6, 61], [27, 72.6], [18, 40.9], [41, 71.3], [41.5, 59.6], [7.5, 43.2], [-0.4, 55]];
  const [w, m, e, k] = tops as [V3, V3, V3, V3];
  ([[w, m, 0.9], [m, e, 0.9], [k, w, 0.7], [w, eaves(hooks[0]!), 0.4], [w, eaves(hooks[1]!), 0.5], [m, eaves(hooks[2]!), 0.4], [m, eaves(hooks[3]!), 0.9], [e, eaves(hooks[4]!), 0.4], [e, eaves(hooks[5]!), 0.4], [k, eaves(hooks[6]!), 0.3], [k, eaves(hooks[7]!), 0.5]] as const)
    .forEach(([a, b, sag], i) => flags(site, a, b, sag, i * 2));
}

/** Rows of tables, most of them long ones as in the photos. */
function rows(hall: Hall, from: number, to: number, vs: readonly number[], first: number): void {
  let n = first;
  vs.forEach((v, r) => {
    for (let u = from + 1.2 + (r % 2) * 1.2; u <= to - 1.2; u += 2.75) table(hall, u, v, n++, n % 4 !== 0);
  });
}

/** A wing with one row of stalls, their backs to the road. */
function single(wing: Wing, first: number, gaps: readonly P[], doors: readonly number[], groups: readonly P[]): number {
  const { at, deep, site: { mesh } } = wing;
  const D = deep / 2;
  floor(wing, plain('#9a6b58'));
  back(wing, gaps, doors);
  const v = -D + 2.6;
  const front = v + STALL.deep;
  let n = first;
  for (const [from, to] of groups) {
    n = spine(wing, v, from, to, n, { group: 99, sides: [1], ducts: 0 });
    lattice(wing, from, to, front - 0.05, STALL.top + 0.06, ceiling(wing, front) - 0.03, 1);
    // Walls close the kitchens off at both ends.
    for (const u of [from, to]) at.box(mesh, u, (v - D) / 2, 0.12, v + D - 0.3, 0, 2.5, PANEL, PANEL, false);
  }
  for (const [u, wide] of gaps) take(wing, u, 0, wide / 2, D);
  const [a, b] = span(wing, D - 0.3);
  const us = evenly(a + 0.4, b - 0.4, 5.4);
  // Two wings share the post at a corner.
  const near = (u: number): boolean => wing.corners.some(([x, z]) => Math.hypot(wing.at.p(u, D - 0.3)[0] - x, wing.at.p(u, D - 0.3)[1] - z) < 2);
  const own = us.filter((u) => !near(u));
  wing.corners.push(...[us[0]!, us.at(-1)!].map((u) => wing.at.p(u, D - 0.3)));
  posts(wing, own, D - 0.3, () => EAVES - 0.05, POST, plain('#8b9092'), -1, 0.2);
  wash(wing, a + 2.4, D - 1.1, -1);
  corner(wing, b - 3.4, D - 1.1, -1);
  const [c, d] = span(wing, front + 2);
  const seats = [front + 2.55, front + 4.75, front + 6.9].filter((t) => t < D - 1.2);
  rows(wing, c, d, seats, first);
  tubes(wing, evenly(a + 1.5, b - 1.5, 6), front + 1.1, ceiling(wing, front + 1.1) - 0.45);
  tubes(wing, evenly(a + 3, b - 3, 9), D - 2, ceiling(wing, D - 2) - 0.2);
  fans(wing, evenly(a + 2, b - 2, 6.6), front + 3.4, ceiling(wing, front + 3.4));
  return n;
}

/**
 * Planted beds: the wing, where the bed begins and ends along it, how far its middle is from the edge
 * of the wing, and its width. The plants are in data/trees/placed/newton-food-centre.json.
 */
export const BEDS = {
  south: [[-27, -13.5, 7.6, 1.7], [-10, 1, 7.6, 1.7], [4.5, 12, 7.6, 1.7]],
  west: [[2.8, 21.5, 0.95, 1.1], [-16.5, -2, 0.95, 1.1]],
  north: [[-9.5, 16, 1.45, 2]],
} as const;

function beds({ at, deep, site: { mesh } }: Wing, name: keyof typeof BEDS): void {
  const side = name === 'south' ? 1 : -1;
  for (const [from, to, off, wide] of BEDS[name]) at.moved((from + to) / 2, side * (deep / 2 + off)).box(mesh, 0, 0, to - from, wide, 0, 0.32, plain('#a59d8d'), plain('#5d4a38'), false);
}

export function newton(site: Site): void {
  // From the car park round by Newton Circus and along Clemenceau Avenue to the car park again.
  const corners: P[] = [];
  const [east, slope, , north, west] = [0, 1, 2, 3, 4].map((i) => wing(site, i, corners)) as [Wing, Wing, Wing, Wing, Wing];
  const south = wing(site, 5, corners, -1);
  roofs(site, south.at.y);
  court(site);

  let n = 0;
  const inside = (w: Wing, a = 0.5, b = 0.5): P => {
    const [p, q] = [span(w, -w.deep / 2 + 2.6), span(w, -w.deep / 2 + 5.05)];
    return [Math.max(p[0], q[0]) + a, Math.min(p[1], q[1]) - b];
  };
  const [n0, n1] = inside(north, 0.5, 3.4);
  n = single(north, n, [], [n0 + 8, n1 - 4], [[n0, n1]]);
  const [w0, w1] = inside(west, 0.6, 3.2);
  const way = 0.4;
  n = single(west, n, [[way, 3.4]], [w0 + 5, w1 - 5], [[w0, way - 2], [way + 2, w1]]);
  const [s0, s1] = inside(slope, 0.6, 2.6);
  n = single(slope, n, [], [s0 + 6], [[s0, s1]]);
  const [e0, e1] = inside(east, 1.2, 1);
  n = single(east, n, [], [e0 + 4], [[e0, e1]]);
  // The apex is the way in from Newton Circus.
  const apex = wing(site, 2, corners);
  floor(apex, plain('#9a6b58'));
  posts(apex, [-3.4, 3.4], -apex.deep / 2 + 0.3, () => EAVES, POST, RED);

  // The south wing is open on both sides, with stalls back to back below the ridge.
  const { at, deep } = south;
  const D = deep / 2;
  floor(south, plain('#9a6b58'));
  const [a, b] = [span(south, 0)[0] + 4.6, span(south, 0)[1] - 2];
  const gap = 3.2;
  const each = (b - a - gap * 2) / 3;
  for (let g = 0; g < 3; g++) {
    const from = a + g * (each + gap);
    n = spine(south, 0, from, from + each, n, { group: 99, ducts: 0 });
    for (const s of [-1, 1]) lattice(south, from, from + each, s * (STALL.deep - 0.05), STALL.top + 0.06, ceiling(south, STALL.deep) - 0.03, s);
    if (g) take(south, from - gap / 2, 0, 1.1, D);
  }
  for (const s of [-1, 1]) {
    const [c, d] = span(south, s * (D - 0.3));
    posts(south, evenly(c + 0.4, d - 0.4, 5.4), s * (D - 0.3), () => EAVES - 0.05, POST, plain('#8b9092'), -s, 0.2);
    const [e, f] = span(south, s * 5);
    corner(south, a + each / 2, s * (D - 1), -s);
    corner(south, b - each / 2, s * (D - 1), -s);
    wash(south, a + each * 1.5 + gap, s * (D - 1), -s);
    rows(south, e, f, [s * 5.1, s * 7.2], s > 0 ? 5 : 50);
    fans(south, evenly(e + 2, f - 2, 6.6), s * 5.9, ceiling(south, 5.9));
    tubes(south, evenly(e + 3, f - 3, 6), s * 4.1, ceiling(south, 4.1) - 0.5);
    tubes(south, evenly(e + 1, f - 1, 9), s * 7.4, ceiling(south, 7.4) - 0.2);
  }
  const [, last] = span(south, D);
  for (const [u, half, rise, out, named] of [[-20, 2.3, 1.7, 1.1, false], [-3, 2.3, 1.7, 1.1, false], [last - 24, 2.9, 2.2, 1.2, true], [last - 7.5, 4.3, 3, 3, true]] as const) dormer(south, u, half, rise, out, named);
  dormer(west, way, 2.6, 1.9, 0.6, false);
  // The open ends of the horseshoe.
  for (const [w, s] of [[south, 1], [east, -1]] as const) {
    const u = span(w, 0)[s > 0 ? 1 : 0];
    const end = w.at.moved(u, 0, EAVES - 0.05);
    pediment(w, s > 0 ? end.turned().turned().turned() : end.turned(), w.deep / 2, w.rise - 0.1, w === south);
    if (w === south) name(w, end.turned().turned().turned(), 4.6, 0.25, 0.24);
  }

  // Parasols and round tables between the hall and the hedge.
  let k = 1;
  for (const v of [D + 3.6]) for (let u = -26; u < last - 14; u += 4.7) if (outside(south, u, v, 2)) parasol(south, u, v, k++);
  beds(south, 'south');
  beds(west, 'west');
  beds(north, 'north');
  // The big sign by the way in.
  const sign = at.moved(last - 14.5, D + 7);
  if (outside(south, last - 14.5, D + 7, 1)) {
    sign.box(site.mesh, 0, 0, 5, 0.5, 0, 0.35, plain('#8f8a80'));
    name(south, sign, 4.6, 0.35, 0);
    solid({ ...south, at: sign }, 0, 0, 5, 0.6, 2);
  }
}
