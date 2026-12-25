/**
 * The things on a building site: hoarding, tower cranes, machines, cabins, stacks of steel.
 * ns-square.ts and marina-bay-sands-expansion.ts put them together. All sizes are usual ones,
 * not measured on these sites. Points are tile metres.
 */
import { lettering } from '../../hdb/kit.ts';
import type { Site } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import type { P, Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, mix, paint } from './kit.ts';

export const EARTH = ['#a08468', '#927253', '#ab9074', '#84694f'].map((c) => paint(c));
export const CONCRETE = paint('#aba79d');
export const FRESH = paint('#c6c2b7');
export const SCREED = paint('#bdb6a8');
const RUST = paint('#7d5440', 'metal');
const REBAR = paint('#6b4636');
const DARK = paint('#3f4346');
const TRACKS = paint('#2f3133');
const GLASS = paint('#4a5a62');
const YELLOW = paint('#d9a11e');
const CABIN = paint('#d5d6d1', 'metal');
const PLY = paint('#a98a5f');
const NET = paint('#4f7a5c');
const POLE = paint('#a3a7a6');
const BLOCK = paint('#b5b1a7');
const ORANGE = paint('#c9562a');
const PALE = paint('#d6d4cb');

/** Steady numbers from 0 to 1, so a rebuild gives the same site. */
export const chance = (n: number): number => {
  const s = Math.sin(n * 91.7 + 4.3) * 43758.5453;
  return s - Math.floor(s);
};

const headed = (degrees: number): P => [Math.sin((degrees * Math.PI) / 180), -Math.cos((degrees * Math.PI) / 180)];

export interface Hoarding {
  /** Metres high. */
  high?: number;
  board?: Paint;
  /** A stripe along the top. */
  stripe?: Paint;
  /** Lettering on the outside, and metres between repeats. */
  words?: string;
  every?: number;
}

/** A tall fence of metal sheets, with the outside on the right of travel. */
export function hoarding(site: Site, line: P[], { high = 3.6, board = paint('#c3c7c3', 'metal'), stripe = paint('#8f3a34'), words, every = 48 }: Hoarding = {}): void {
  const { mesh, details } = site;
  let passed = every / 2;
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i]!, line[i + 1]!];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const at = (d: number, out: number): P => [a[0] + ux * d - uz * out, a[1] + uz * d + ux * out];
    const n = Math.max(1, Math.round(length / 24));
    for (let k = 0; k < n; k++) {
      const [d0, d1] = [(k / n) * length, ((k + 1) / n) * length];
      const y = Math.min(groundAt(site, ...at(d0, 0)), groundAt(site, ...at(d1, 0)));
      for (const [p, q] of [[at(d0, 0.05), at(d1, 0.05)], [at(d1, -0.05), at(d0, -0.05)]] as [P, P][]) {
        mesh.wall(p, q, y - 0.3, y + high - 0.55, board);
        mesh.wall(p, q, y + high - 0.55, y + high, stripe);
      }
      const [p, q] = [at(d0, 0), at(d1, 0)];
      mesh.box((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, ux, uz, d1 - d0, 0.16, y + high, y + high + 0.08, POLE);
      // Blocks along the foot outside, and raking props behind.
      const posts = Math.max(1, Math.round((d1 - d0) / 3));
      for (let m = 0; m < posts; m++) {
        const d = mix(d0, d1, (m + 0.5) / posts);
        const [x, z] = at(d, 0.07);
        details.box(x, z, ux, uz, 0.08, 0.05, y, y + high - 0.55, POLE);
        const [s, t] = [at(d, -0.08), at(d, -1.7)];
        details.tube([[s[0], y + high * 0.72, s[1]], [t[0], y, t[1]]], 0.04, 4, POLE);
        details.box(t[0], t[1], ux, uz, 0.9, 0.6, y, y + 0.5, BLOCK);
      }
    }
    if (words) {
      for (passed += length; passed >= every && length > 14; passed -= every) {
        const d = Math.min(length - 7, Math.max(7, length - (passed - every)));
        const [x, z] = at(d, 0.075);
        lettering(details, words, x, z, { nx: -uz, nz: ux }, groundAt(site, x, z) + 1.15, 1.1, { ...board, accent: 'charcoal' });
      }
    }
  }
}

/** A gate of two mesh leaves between hoarding, with a guard's box behind it. */
export function gate(site: Site, a: P, b: P): void {
  const { mesh, details } = site;
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  const y = groundAt(site, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
  const leaf = paint('#7f8a8c', 'metal');
  for (const p of [a, b]) mesh.box(p[0], p[1], ux, uz, 0.3, 0.3, y - 0.2, y + 4.2, YELLOW);
  for (const t of [0.25, 0.75]) {
    const [x, z] = [mix(a[0], b[0], t), mix(a[1], b[1], t)];
    mesh.box(x, z, ux, uz, length / 2 - 0.2, 0.08, y + 0.15, y + 2.6, leaf);
    details.box(x, z, ux, uz, length / 2 - 0.2, 0.14, y + 2.6, y + 2.72, YELLOW, YELLOW, true);
  }
}

/** Four corner tubes and a zigzag on each side, from one square to another. */
function lattice(mesh: Mesh, from: V3, to: V3, side: V3, up: V3, half: [number, number], bays: number, p: Paint, chord = 0.11): void {
  const at = (t: number, s: number, u: number): V3 =>
    [0, 1, 2].map((k) => mix(from[k]!, to[k]!, t) + side[k]! * s * mix(half[0], half[1], t) + up[k]! * u * mix(half[0], half[1], t)) as V3;
  const corners: P[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [s, u] of corners) mesh.tube([at(0, s, u), at(1, s, u)], chord, 4, p);
  corners.forEach(([s, u], i) => {
    const [v, w] = corners[(i + 1) % 4]!;
    const zigzag = Array.from({ length: bays + 1 }, (_, k): V3 => (k % 2 ? at(k / bays, v, w) : at(k / bays, s, u)));
    mesh.tube(zigzag, chord * 0.55, 3, p);
  });
}

export interface Crane { at: P; high: number; jib: number; heading: number; colour?: string; /** Colour of the mast, if not the jib's. */ mast?: string; luffing?: boolean }

/** A tower crane, flat-topped or with a jib that lifts. */
export function towerCrane(site: Site, { at: [x, z], high, jib, heading, colour = '#d8a62a', mast = colour, luffing = false }: Crane): void {
  const { mesh, details } = site;
  const p = paint(colour);
  const y = groundAt(site, x, z);
  const [fx, fz] = headed(heading);
  const across: V3 = [-fz, 0, fx];
  const top = y + high;
  const out = (d: number, h: number, s = 0): V3 => [x + fx * d + across[0] * s, top + h, z + fz * d + across[2] * s];
  mesh.box(x, z, 1, 0, 6, 6, y - 0.2, y + 1.1, CONCRETE);
  lattice(mesh, [x, y + 1, z], [x, top, z], [1, 0, 0], [0, 0, 1], [0.95, 0.95], Math.round(high / 3), paint(mast));
  mesh.turned(x, z, [[1.5, top], [1.6, top + 0.5], [1.5, top + 1.1], [0, top + 1.1]], 10, DARK);
  // The driver's cabin, the back arm and its weights.
  const [cx, , cz] = out(1.2, 0, 1.9);
  mesh.box(cx, cz, fx, fz, 2.1, 1.5, top + 0.9, top + 3.1, GLASS, PALE, true);
  const back = luffing ? 8 : jib * 0.28;
  mesh.box(...(([a, , b]: V3): P => [a, b])(out(-back / 2, 0)), fx, fz, back, 1.6, top + 1.1, top + 1.5, p, p, true);
  mesh.box(...(([a, , b]: V3): P => [a, b])(out(-back + 1.3, 0)), fx, fz, 2.4, 1.9, top - 1.4, top + 2.6, CONCRETE, CONCRETE, true);
  details.box(...(([a, , b]: V3): P => [a, b])(out(-back * 0.55, 0)), fx, fz, 2.6, 1.4, top + 1.5, top + 3, DARK);
  const lift = luffing ? 1.02 : 0;
  const tip = out(1 + jib * Math.cos(lift), 1.8 + jib * Math.sin(lift));
  const above: V3 = [-Math.sin(lift) * fx, Math.cos(lift), -Math.sin(lift) * fz];
  lattice(mesh, out(1, 1.8), tip, across, above, [0.75, 0.4], Math.round(jib / 3.2), p, 0.09);
  const peak = out(luffing ? -3 : 0, luffing ? 9 : 7);
  mesh.tube([out(luffing ? -1 : 0, 1.1, -0.6), peak, out(luffing ? -1 : 0, 1.1, 0.6)], 0.13, 4, p);
  mesh.tube([out(-back + 1, 1.5), peak, luffing ? tip : out(jib * 0.66, 2.6)], 0.06, 3, DARK);
  // Rope, block and hook.
  const d = luffing ? 1 + jib * Math.cos(lift) : jib * 0.58;
  const h = luffing ? 1.8 + jib * Math.sin(lift) : 1.3;
  const hang = high * 0.45;
  mesh.tube([out(d, h), out(d, h - hang)], 0.05, 3, DARK);
  const [hx, hy, hz] = out(d, h - hang);
  mesh.box(hx, hz, fx, fz, 0.7, 0.4, hy - 1, hy, YELLOW, YELLOW, true);
}

/** A tracked digger with its arm out. */
export function digger(site: Site, [x, z]: P, heading: number, colour = '#d59a1c'): void {
  const { mesh, details } = site;
  const p = paint(colour);
  const y = groundAt(site, x, z) + 0.2;
  const [fx, fz] = headed(heading);
  const at = (d: number, s: number): P => [x + fx * d - fz * s, z + fz * d + fx * s];
  for (const s of [-1.15, 1.15]) mesh.box(...at(0, s), fx, fz, 3.8, 0.6, y, y + 0.9, TRACKS);
  mesh.box(...at(-0.5, 0), fx, fz, 3.4, 2.6, y + 1, y + 2.1, p, p, true);
  mesh.box(...at(-1.75, 0), fx, fz, 0.9, 2.6, y + 1, y + 2.5, DARK, DARK, true);
  mesh.box(...at(0.5, -0.75), fx, fz, 1.6, 1.05, y + 2.1, y + 3.1, GLASS, p);
  const arm = (d: number, h: number): V3 => { const [a, b] = at(d, 0.35); return [a, y + h, b]; };
  mesh.tube([arm(1, 1.6), arm(3, 4.1), arm(4.6, 4.2)], 0.24, 5, p);
  mesh.tube([arm(4.4, 4.5), arm(6.1, 1.6)], 0.2, 5, p);
  mesh.box(...at(6, 0.35), fx, fz, 0.9, 1.1, y + 0.5, y + 1.6, DARK, DARK, true);
  details.tube([arm(1.3, 1.5), arm(2.9, 3.3)], 0.08, 5, POLE);
}

/** A piling rig: a tracked machine under a tall leader with an auger. */
export function pilingRig(site: Site, [x, z]: P, heading: number, high = 24): void {
  const { mesh } = site;
  const y = groundAt(site, x, z) + 0.2;
  const [fx, fz] = headed(heading);
  const at = (d: number, s: number): P => [x + fx * d - fz * s, z + fz * d + fx * s];
  const v = (d: number, s: number, h: number): V3 => { const [a, b] = at(d, s); return [a, y + h, b]; };
  for (const s of [-1.6, 1.6]) mesh.box(...at(0, s), fx, fz, 5.4, 0.8, y, y + 1.1, TRACKS);
  mesh.box(...at(-1.2, 0), fx, fz, 5.6, 3, y + 1.2, y + 3.4, paint('#b9bcb8', 'metal'), PALE, true);
  mesh.box(...at(1.2, -1), fx, fz, 1.7, 1.2, y + 1.6, y + 3.8, GLASS, YELLOW, true);
  mesh.box(...at(3.6, 0), fx, fz, 0.8, 0.9, y + 0.6, y + high, YELLOW, YELLOW, true);
  mesh.tube([v(4.5, 0, 0), v(4.5, 0, high * 0.86)], 0.42, 8, RUST);
  mesh.box(...at(4.4, 0), fx, fz, 1.2, 1.3, y + high * 0.72, y + high * 0.78, DARK, DARK, true);
  for (const s of [-1, 1]) mesh.tube([v(-2.6, s, 3.4), v(3.4, s * 0.4, high * 0.66)], 0.12, 5, POLE);
}

/** A crane on tracks with a long lattice boom. */
export function crawlerCrane(site: Site, [x, z]: P, heading: number, boom = 38, colour = '#b5402e'): void {
  const { mesh } = site;
  const y = groundAt(site, x, z) + 0.2;
  const [fx, fz] = headed(heading);
  const at = (d: number, s: number): P => [x + fx * d - fz * s, z + fz * d + fx * s];
  const v = (d: number, s: number, h: number): V3 => { const [a, b] = at(d, s); return [a, y + h, b]; };
  const p = paint(colour);
  for (const s of [-2, 2]) mesh.box(...at(0, s), fx, fz, 6.4, 0.9, y, y + 1.2, TRACKS);
  mesh.box(...at(-1.4, 0), fx, fz, 6.4, 3, y + 1.3, y + 3.6, p, p, true);
  mesh.box(...at(-4.8, 0), fx, fz, 1.2, 3.8, y + 1.3, y + 3.2, DARK, DARK, true);
  mesh.box(...at(1.6, -1.3), fx, fz, 1.7, 1.2, y + 1.6, y + 3.9, GLASS, PALE, true);
  const [c, s] = [Math.cos(1.15), Math.sin(1.15)];
  const tip = v(1.6 + boom * c, 0, 2 + boom * s);
  lattice(mesh, v(1.6, 0, 2), tip, [-fz, 0, fx], [-s * fx, c, -s * fz], [0.75, 0.45], Math.round(boom / 3), p, 0.09);
  mesh.tube([v(-4, 0, 3.6), v(-3, 0, 9), tip], 0.07, 3, DARK);
  mesh.tube([tip, v(1.6 + boom * c, 0, 6)], 0.05, 3, DARK);
  mesh.box(...at(1.6 + boom * c, 0), fx, fz, 0.7, 0.5, y + 5, y + 6, YELLOW, YELLOW, true);
}

/** Stacked site cabins with a stair at one end. The long side runs along `heading`. */
export function cabins(site: Site, [x, z]: P, heading: number, count: number, floors: number): void {
  const { mesh, details } = site;
  const y = groundAt(site, x, z) + 0.15;
  const [fx, fz] = headed(heading);
  const at = (d: number, s: number): P => [x + fx * d - fz * s, z + fz * d + fx * s];
  const long = count * 6.1;
  for (let f = 0; f < floors; f++) {
    const h = y + f * 2.8;
    mesh.box(x, z, fx, fz, long, 5, h, h + 2.65, CABIN);
    mesh.box(x, z, fx, fz, long + 0.1, 5.1, h + 2.65, h + 2.8, DARK);
    for (let i = 0; i < count; i++) {
      const d = (i + 0.5) * 6.1 - long / 2;
      for (const s of [-2.53, 2.53]) {
        details.box(...at(d - 1.3, s), fx, fz, 1.7, 0.08, h + 1, h + 2, GLASS, PALE, true);
        if (s > 0) details.box(...at(d + 1.4, s), fx, fz, 0.95, 0.08, h + 0.05, h + 2.1, paint('#5d7480'), PALE);
      }
    }
    if (f) {
      mesh.box(...at(0, 3.1), fx, fz, long, 1.2, h - 0.1, h, POLE, POLE, true);
      details.tube([[...at(-long / 2, 3.65)], [...at(long / 2, 3.65)]].map(([a, b]): V3 => [a!, h + 1, b!]), 0.03, 4, YELLOW);
    }
  }
  for (let f = 0; f + 1 < floors; f++) {
    const [a, b] = [at(long / 2 + 0.7, 2.8), at(long / 2 + 0.7, -2)];
    mesh.sheet([-0.5, 0.5].map((w): V3[] => [[a[0] + fx * w, y + f * 2.8, a[1] + fz * w], [b[0] + fx * w, y + (f + 1) * 2.8, b[1] + fz * w]]), POLE, [1, 1], true);
  }
}

/** A long shed with a low white roof, open at the sides. */
export function shed(site: Site, [x, z]: P, heading: number, long: number, wide: number, high = 6.5): void {
  const { mesh } = site;
  const y = groundAt(site, x, z);
  const [fx, fz] = headed(heading);
  const v = (d: number, s: number, h: number): V3 => [x + fx * d - fz * s, y + h, z + fz * d + fx * s];
  const roof = paint('#d8d9d6', 'metal');
  const [l, w] = [long / 2, wide / 2];
  mesh.sheet([v(-l, -w, high), v(l, -w, high)].map((_, i): V3[] => (i ? [v(-l, 0, high + 1.8), v(l, 0, high + 1.8)] : [v(-l, -w, high), v(l, -w, high)])), roof, [long / 3, wide / 6], true);
  mesh.sheet([[v(-l, 0, high + 1.8), v(l, 0, high + 1.8)], [v(-l, w, high), v(l, w, high)]], roof, [long / 3, wide / 6], true);
  const n = Math.round(long / 8);
  for (const s of [-w, w]) {
    for (let i = 0; i <= n; i++) mesh.box(...(([a, , b]: V3): P => [a, b])(v(mix(-l, l, i / n), s * 0.98, 0)), fx, fz, 0.28, 0.28, y, y + high, POLE);
    mesh.sheet([[v(-l, s, 0), v(l, s, 0)], [v(-l, s, 2.6), v(l, s, 2.6)]], CABIN, [long / 3, 1], true);
  }
  for (const d of [-l, l]) mesh.sheet([[v(d, -w, 3.6), v(d, 0, 3.6), v(d, w, 3.6)], [v(d, -w, high), v(d, 0, high + 1.8), v(d, w, high)]], CABIN, [wide / 3, 1], true);
}

/** Bundles of steel bars, pipes, or timber boards. */
export function stack(site: Site, [x, z]: P, heading: number, kind: 'steel' | 'pipes' | 'boards' | 'blocks'): void {
  const { mesh } = site;
  const y = groundAt(site, x, z) + 0.2;
  const [fx, fz] = headed(heading);
  const at = (d: number, s: number): P => [x + fx * d - fz * s, z + fz * d + fx * s];
  if (kind === 'pipes') {
    for (const [s, h] of [[-1.1, 0.5], [0, 0.5], [1.1, 0.5], [-0.55, 1.42], [0.55, 1.42]] as const) {
      const [a, b] = [at(-4.5, s), at(4.5, s)];
      mesh.tube([[a[0], y + h, a[1]], [b[0], y + h, b[1]]], 0.5, 8, RUST);
    }
    return;
  }
  const [long, wide, p] = kind === 'steel' ? [11, 0.7, REBAR] as const : kind === 'boards' ? [2.6, 1.3, PLY] as const : [1.6, 0.8, BLOCK] as const;
  for (const s of [-1.2, 0, 1.2]) {
    const h = 0.5 + chance(x + s * 7) * (kind === 'steel' ? 0.3 : 1);
    mesh.box(...at(chance(z + s) - 0.5, s * wide * 1.3), fx, fz, long, wide, y, y + h, p);
  }
}

/** A heap of earth. */
export function heap(site: Site, [x, z]: P, radius: number, high: number, n: number): void {
  const y = groundAt(site, x, z);
  const ring = (k: number, h: number): V3[] => Array.from({ length: 13 }, (_, i): V3 => {
    const a = ((i % 12) / 12) * Math.PI * 2;
    const r = radius * k * (0.82 + 0.36 * chance(n * 13 + (i % 12)));
    return [x + Math.cos(a) * r, y + h * high, z - Math.sin(a) * r];
  });
  site.mesh.sheet([ring(1, 0), ring(0.72, 0.5), ring(0.36, 0.88), ring(0, 1)], EARTH[n % EARTH.length]!, [6, 2]);
}

/** Bare earth over the whole site, with patches where machines have been. `soils`: the ground first, then the patches. */
export function earth(site: Site, ring: Ring, patches: [x: number, z: number, radius: number][], soils = EARTH): void {
  const lift = 0.24;
  site.mesh.floor(ring, (x, z) => groundAt(site, x, z) + lift, soils[0]!);
  patches.forEach(([x, z, r], n) => {
    const y = groundAt(site, x, z) + lift + 0.04 + (n % 3) * 0.02;
    site.mesh.floor(Array.from({ length: 14 }, (_, i): P => {
      const a = (-i / 14) * Math.PI * 2;
      const k = r * (0.7 + 0.5 * chance(n * 17 + i));
      return [x + Math.cos(a) * k, z + Math.sin(a) * k];
    }), y, n % 4 === 3 ? SCREED : soils[1 + (n % 3)]!);
  });
}

/** Scaffolding in front of a wall: poles, boards and green netting. `line` runs with the outside on the right. */
export function scaffold(site: Site, line: P[], bottom: number, top: number, netting: boolean): void {
  const { mesh, details } = site;
  const lifts = Math.max(1, Math.round((top - bottom) / 2));
  for (const [i, [x, z]] of line.entries()) {
    mesh.box(x, z, 1, 0, 0.09, 0.09, bottom, top + 1, POLE);
    const next = line[i + 1];
    if (!next) continue;
    const m: P = [(x + next[0]) / 2, (z + next[1]) / 2];
    const length = Math.hypot(next[0] - x, next[1] - z);
    const [ux, uz] = [(next[0] - x) / length, (next[1] - z) / length];
    for (let k = 1; k <= lifts; k++) {
      const y = mix(bottom, top, k / lifts);
      mesh.box(m[0] + uz * 0.5, m[1] - ux * 0.5, ux, uz, length, 1, y - 0.06, y, PLY, PLY, true);
      details.tube([[x, y + 1, z], [next[0], y + 1, next[1]]], 0.03, 4, POLE);
    }
    details.tube([[x, bottom, z], [next[0], top, next[1]]], 0.03, 4, POLE);
    if (netting) mesh.sheet([bottom + 2, top + 0.8].map((y): V3[] => [[next[0], y, next[1]], [x, y, z]]), NET, [length / 4, (top - bottom) / 4], true);
  }
}

/** Upright bars sticking out of fresh concrete. */
export function starters(site: Site, points: P[], bottom: number, high = 1.3): void {
  for (const [x, z] of points) {
    for (const [a, b] of [[-0.25, -0.25], [0.25, -0.25], [0.25, 0.25], [-0.25, 0.25]] as P[]) {
      site.details.tube([[x + a, bottom, z + b], [x + a, bottom + high, z + b]], 0.02, 3, REBAR);
    }
  }
}

/** A row of red and white plastic barriers. */
export function barriers(site: Site, a: P, b: P): void {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  const n = Math.floor(length / 2.1);
  for (let i = 0; i < n; i++) {
    const [x, z] = [a[0] + ux * (i + 0.5) * 2.1, a[1] + uz * (i + 0.5) * 2.1];
    const y = groundAt(site, x, z) + 0.18;
    site.mesh.box(x, z, ux, uz, 2, 0.5, y, y + 0.35, i % 2 ? PALE : ORANGE);
    site.mesh.box(x, z, ux, uz, 1.96, 0.22, y + 0.35, y + 0.95, i % 2 ? PALE : ORANGE);
  }
}

export default {} satisfies Landmark;
