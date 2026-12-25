/** The orange roofs of Shuang Lin: curved slopes, hipped tiers with raised corners, and white ridges with a blue band. */
import { Place, skin } from '../../chinese.ts';
import type { Site } from '../../generic.ts';
import { type Mesh, type Paint, type V3, cross } from '../../mesh.ts';
import type { P } from '../../shape.ts';
import { paint } from '../kit.ts';

export interface Tiles {
  tiles: string;
  /** Ridge walls, hip ribs and the edges of the gables. */
  ridge: string;
  /** The painted band along the ridge. */
  band: string;
  gable: string;
  under: string;
  edge: string;
}

export const ORANGE: Tiles = { tiles: '#a2553a', ridge: '#cfd0ca', band: '#3d5688', gable: '#cfd0ca', under: '#5c231b', edge: '#8a2f22' };

type Shape = (s: number, t: number) => V3;

const slope = (t: number): number => 0.62 * t + 0.38 * t * t;
const bend = (s: number): number => Math.abs(s) ** 3;
const spread = (n: number): number[] => Array.from({ length: n + 1 }, (_, i) => (i / n) * 2 - 1);
const raised = ([x, y, z]: V3, by: number): V3 => [x, y + by, z];

/** A sheet seen from one side only: the side that `out` points to. */
function facing(mesh: Mesh, rows: V3[][], out: V3, p: Paint): void {
  const [a, b, c] = [rows[0]![0]!, rows[0]!.at(-1)!, rows.at(-1)![0]!];
  const n = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
  mesh.sheet(n[0] * out[0] + n[1] * out[1] + n[2] * out[2] > 0 ? rows : rows.map((row) => [...row].reverse()), p);
}

const less = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

/**
 * One slope: tiles above, boards below and an edge at the eaves. `s` runs along the
 * eaves from -1 to 1, and `t` from the eaves up to 1. Near the rider, rows of round
 * tiles run down it.
 */
function plane({ mesh, details }: Site, shape: Shape, long: number, run: number, style: Tiles, rolls: boolean): void {
  const across = spread(Math.max(4, Math.min(10, Math.round(long / 1.6))));
  const ups = run < 5 ? [0, 0.5, 1] : [0, 0.33, 0.66, 1];
  const out = less(shape(0, 0), shape(0, 1));
  skin(mesh, ups.map((t) => across.map((s) => shape(s, t))), paint(style.tiles, 'tiles'), [long / 2.4, run / 2.4]);
  skin(mesh, ups.map((t) => across.map((s) => raised(shape(s, t), -0.2))), paint(style.under), [1, 1], false);
  facing(mesh, [0.24, -0.05].map((down) => across.map((s) => raised(shape(s, 0), -down))), out, paint(style.edge));
  if (!rolls) return;
  const n = Math.round(long / 0.6);
  const tile = paint(style.tiles);
  for (let i = 0; i < n; i++) {
    const [a, b] = [((i + 0.25) / n) * 2 - 1, ((i + 0.75) / n) * 2 - 1];
    const line = (s: number, up: number): V3[] => ups.map((t) => raised(shape(s, t), up));
    skin(details, [line(a, 0.02), line((a + b) / 2, 0.12)], tile);
    skin(details, [line((a + b) / 2, 0.12), line(b, 0.02)], tile);
    // The round end of the row.
    const [p, q, r] = [shape(a, 0), shape(b, 0), raised(shape((a + b) / 2, 0), 0.1)];
    facing(details, [[p, q], [r, r]], out, tile);
  }
}

/** A lacy wheel of plaster scrolls, the kind that rises from the corners of the roofs. */
export function scroll({ details }: Site, at: Place, out: number, size: number, colour = '#a9ada9'): void {
  const p = paint(colour);
  const point = (a: number, r: number): V3 => at.at(out * (Math.cos(a) * r + 0.1) * size, 0, (0.72 + Math.sin(a) * r) * size);
  details.tube(Array.from({ length: 9 }, (_, i) => point((i / 8) * Math.PI * 2, 0.34)), 0.022 * size, 3, p);
  for (let k = 0; k < 6; k++) details.tube([point(k * 1.047, 0), point(k * 1.047, 0.34)], 0.016 * size, 3, p);
  // Curls run off the rim like flames, and a stem holds it up.
  for (let k = 0; k < 7; k++) {
    const a = k * 0.62 - 1.3;
    details.tube([0, 0.5, 1].map((t) => point(a + t * 0.55, 0.34 + Math.sin(t * 2.2) * 0.3)), (t) => (0.03 - t * 0.02) * size, 3, p);
  }
  details.tube([at.at(-out * 0.15 * size, 0, 0), at.at(out * 0.12 * size, 0, 0.2 * size), point(-1.4, 0.34)], 0.045 * size, 4, p);
}

export interface Ridge {
  /** How far the ends of the eaves and of the ridge rise. */
  eaves: number;
  ridge: number;
  /** Extra height of the points at the ends of the ridge. */
  horn: number;
  rolls?: boolean;
  /** Leaves out the coping on the gables, for a roof that stands on a hipped tier. */
  plain?: boolean;
}

/** A roof with two slopes. Its ridge runs along u, and `at.y` is the height of the eaves in the middle. */
export function pitched(site: Site, at: Place, L: number, D: number, rise: number, { eaves, ridge, horn, rolls = false }: Ridge, style: Tiles = ORANGE): void {
  const { mesh } = site;
  const lift = (s: number, t: number): number => bend(s) * (eaves * (1 - t) + ridge * t);
  for (const side of [1, -1]) plane(site, (s, t) => at.at(s * L, side * D * (1 - t), rise * slope(t) + lift(s, t)), L * 2, Math.hypot(D, rise), style, rolls);
  const [white, wall] = [paint(style.ridge), paint(style.gable)];
  const line = D < 3 ? [-1, -0.5, 0, 0.5, 1] : [-1, -0.66, -0.33, 0, 0.33, 0.66, 1];
  for (const s of [-1, 1]) {
    const top = (v: number, up: number, out: number): V3 => at.at(s * (L + out), v * D, rise * slope(1 - Math.abs(v)) + lift(1, 1 - Math.abs(v)) + up);
    const out = less(at.at(s, 0, 0), at.at(0, 0, 0));
    const back = less([0, 0, 0], out);
    facing(mesh, [line.map((v): V3 => at.at(s * (L - 0.1), v * D * 0.97, eaves * 0.6 - 0.1)), line.map((v) => top(v * 0.97, -0.05, -0.1))], out, wall);
    const strip = (u0: number, h0: number, u1: number, h1: number, to: V3, p: Paint): void => facing(mesh, [line.map((v) => top(v, h0, u0)), line.map((v) => top(v, h1, u1))], to, p);
    strip(0.06, -0.24, 0.06, 0.24, out, white);
    strip(0.06, 0.24, -0.32, 0.24, [0, 1, 0], white);
    strip(-0.32, 0.24, -0.32, 0, back, white);
    strip(0.08, -0.12, 0.08, 0.1, out, paint(style.band));
  }
  crest(site, at.moved(0, 0, rise), L, ridge, horn, style);
}

/** The wall along the top of a roof, swept up into a point at each end. */
export function crest(site: Site, at: Place, half: number, sweep: number, horn: number, style: Tiles): void {
  const { mesh } = site;
  const reach = 1 + 0.45 / half;
  const line = spread(half > 6 ? 14 : 10).map((s) => s * reach);
  const base = (s: number): number => sweep * bend(Math.min(1, Math.abs(s)));
  const tall = Math.min(0.62, 0.3 + half * 0.03);
  const row = (v: number, h: (s: number) => number): V3[] => line.map((s) => at.at(s * half, v, h(s)));
  const top = (s: number): number => base(s) + tall;
  const white = paint(style.ridge);
  for (const v of [0.17, -0.17]) {
    const out = less(at.at(0, v, 0), at.at(0, 0, 0));
    facing(mesh, [row(v, (s) => base(s) - 0.12), row(v, top)], out, white);
    // The band stops short of the points.
    const inner = line.filter((s) => Math.abs(s) < 0.9);
    facing(mesh, [0.2, 0.78].map((k) => inner.map((s) => at.at(s * half, v * 1.18, base(s) + tall * k))), out, paint(style.band));
  }
  skin(mesh, [row(0.22, top), row(-0.22, top)], white);
  // A slender horn at each end, curving out and then up.
  if (horn) for (const e of [-1, 1]) {
    const foot = base(1) + tall * 0.6;
    const path: P[] = [[-0.5, 0], [0.1, 0.06], [0.42, 0.3], [0.5, 0.66], [0.38, 1]];
    mesh.tube(path.map(([out, up]) => at.at(e * (half * reach - 0.1 + out * Math.min(1, horn)), 0, foot + up * horn)), (t) => 0.24 - t * 0.21, 6, white);
  }
}

/**
 * One side of a hipped roof: from a line at the eaves up to a line at its head, as points of
 * the ground plan. The eaves bend up to both corners.
 */
export function side(site: Site, [a, b]: [P, P], [c, d]: [P, P], y: number, rise: number, sweep: number, style: Tiles, rolls = false): void {
  const mid = (p: P, q: P, s: number): P => [p[0] + ((q[0] - p[0]) * (s + 1)) / 2, p[1] + ((q[1] - p[1]) * (s + 1)) / 2];
  const shape: Shape = (s, t) => {
    const [low, high] = [mid(a, b, s), mid(c, d, s)];
    return [low[0] + (high[0] - low[0]) * t, y + rise * slope(t) + sweep * bend(s) * (1 - t) ** 2, low[1] + (high[1] - low[1]) * t];
  };
  const [e, h] = [mid(a, b, 0), mid(c, d, 0)];
  plane(site, shape, Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(e[0] - h[0], e[1] - h[1], rise), style, rolls);
}

/**
 * A roof with four slopes around a rectangle, from half sizes L and D at the eaves in to
 * l and d at the top. The eaves bend up along their whole length to the corners.
 */
export function tier(site: Site, at: Place, [L, D]: [number, number], [l, d]: [number, number], rise: number, sweep: number, options: { rolls?: boolean; scrolls?: number } = {}, style: Tiles = ORANGE): void {
  const { mesh } = site;
  const shape = (side: number): Shape => (s, t) => {
    const [u, v] = side % 2 ? [L + (l - L) * t, (D + (d - D) * t) * s] : [(L + (l - L) * t) * s, D + (d - D) * t];
    const h = rise * slope(t) + sweep * bend(s) * (1 - t) ** 2;
    return side < 2 ? at.at(u, v, h) : at.at(-u, -v, h);
  };
  for (let side = 0; side < 4; side++) {
    const long = side % 2 ? D * 2 : L * 2;
    plane(site, shape(side), long, Math.hypot(side % 2 ? L - l : D - d, rise), style, options.rolls ?? false);
  }
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    // The rib down each corner runs on into a point beyond the eaves.
    const k = Math.hypot(L - l, D - d);
    const rib = (t: number, up: number): V3 => at.at(a * (L + (l - L) * t), b * (D + (d - D) * t), rise * slope(Math.max(0, t)) + sweep * (1 - t) ** 2 + up);
    const path = [1, 0.7, 0.4, 0.15, 0, -0.5 / k].map((t, i) => rib(t, 0.12 + (i > 3 ? (i - 3) * 0.12 : 0)));
    mesh.tube(path, (t) => 0.17 - t * 0.09, 5, paint(style.ridge));
    if (options.scrolls) {
      const end = rib(-0.1 / k, 0.2);
      scroll(site, new Place(end[0], end[2], end[1], a * at.ux * (L - l) - b * at.uz * (D - d), a * at.uz * (L - l) + b * at.ux * (D - d)), 1, options.scrolls);
    }
  }
}
