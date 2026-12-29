/**
 * CHIJMES, the old Convent of the Holy Infant Jesus: the white Gothic chapel, the walks on
 * either side of it, Caldwell House, the dormitories, and the walls along three streets.
 *
 * Everything is measured along the chapel: u runs from its front door to its round end, and
 * n to the right of that, towards the low house by the gate. Heights come from photos.
 * The court behind the chapel is a floor below the street, which the flat ground cannot show.
 */
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import type { P, Ring } from '../shape.ts';
import { DIM, Face, Frame, around, band, pitched, put, shade, slope, sweep, temple, type Opening } from './civic-district/face.ts';
import type { Landmark } from './index.ts';
import { LEAVES, groundAt, mix, paint } from './kit.ts';

const WHITE = paint('#ebe9e3');
const LEDGE = shade(WHITE, 1.03);
const PALE = paint('#dcd9ce');
const CREAM = paint('#d8d0b4', 'plain', 'white');
const LEAD = paint('#b4b7b6');
const TILES = paint('#a0583c', 'tiles');
/** Faded cream plaster on the side of the lawn. */
const PLASTER = paint('#e9e1c9');
const IRON = paint('#2b2d2c');
const DARK = paint('#33353a');
const BRICK = paint('#a8623f', 'brick');
const FRAME = paint('#8f9396');

/** Dark sheets on the spire, pale ones on the nave. */
const SLATE = paint('#7d8287');
const METAL = paint('#bdb9b0');
const GUTTER = paint('#55585a');
const IRONWORK = paint('#3f4244');

/** The chapel's own middle line, half the width of its nave, and the heights of its roof. */
const M = -4.7;
const NAVE = 4.7;
const [EAVES, RIDGE] = [13.75, 18.9];
/** Half the width of the porch, and of the chapel over both aisles. */
const PORCH = 4.75;
const SIDE = 8.45;
/** Along the chapel: the aisles from end to end, then where the round end starts, its top and its flat side. */
const [FROM, TO] = [3.3, 34.6];
const [TURN, APEX, END] = [38.9, 34.9, 41.3];

const three = ([x, z]: P, y: number): V3 => [x, y, z];

const lancet = (w: number, sill: number, head: number, more: Partial<Opening> = {}): Opening => ({
  w, sill, head, arch: 'pointed', depth: 0.35, bars: [2, Math.max(2, Math.round((head - sill) / 1.1))], frame: FRAME, border: 0.14, ...more,
});

export const chapelFrame = (): Frame => new Frame([91.5, 127.5], [174, 184]);

/** A square post under a slim spike. */
function pinnacle(site: Site, [x, z]: P, y: number, wide: number, post: number, spike: number, [ux, uz]: P): void {
  const { mesh } = site;
  mesh.box(x, z, ux, uz, wide, wide, y, y + post, WHITE);
  mesh.box(x, z, ux, uz, wide * 1.25, wide * 1.25, y + post - 0.1, y + post + 0.1, LEDGE, LEDGE, true);
  const h = wide * 0.5;
  const at = (a: number, b: number): P => [x + ux * a - uz * b, z + uz * a + ux * b];
  mesh.pyramid([at(-h, h), at(h, h), at(h, -h), at(-h, -h)], y + post + 0.1, [x, y + post + spike, z], WHITE);
  put(site, 'finial', 'white', x, y + post + spike - 0.3, z, 0, wide);
}

/** A row of little blind arches, close by only. */
function frieze(face: Face, u0: number, u1: number, y0: number, y1: number): void {
  const { details } = face.work;
  const count = Math.max(1, Math.round((u1 - u0) / 0.55));
  const gap = (u1 - u0) / count;
  const shadow = shade(WHITE, 0.72);
  face.quad(u0, u1, y0 - 0.12, y0, 0.05, LEDGE, details);
  for (let i = 0; i < count; i++) {
    const [a, b] = [u0 + gap * (i + 0.22), u0 + gap * (i + 0.78)];
    face.quad(a, b, y0 + 0.05, y1 - gap * 0.5, 0.05, shadow, details);
    face.triangle([a, y1 - gap * 0.5], [b, y1 - gap * 0.5], [(a + b) / 2, y1], 0.05, shadow, details);
  }
}

/** A parapet of small arches between a plinth and a rail. */
function parapet(face: Face, u0: number, u1: number, y: number, high: number): void {
  face.slab(u0, u1, y, y + high, -0.15, 0.3, WHITE);
  face.slab(u0, u1, y + high, y + high + 0.12, -0.15, 0.42, LEDGE);
  frieze(face, u0, u1, y + 0.1, y + high - 0.08);
}

/** A plain parapet with a small block every few metres. */
function ledge(face: Face, y: number, high: number): void {
  const l = face.length;
  face.slab(0, l, y, y + high, -0.15, 0.3, WHITE);
  face.slab(0, l, y + high, y + high + 0.1, -0.15, 0.42, LEDGE);
  const count = Math.max(1, Math.round(l / 5.8));
  for (let i = 0; i <= count; i++) {
    const u = Math.min(l - 0.25, Math.max(0.25, (l * i) / count));
    face.slab(u - 0.25, u + 0.25, y, y + high + 0.28, -0.1, 0.5, WHITE);
  }
}

/** Tracery in a round window. */
function rose(face: Face, u: number, y: number, r: number): void {
  const { mesh, details } = face.work;
  face.disc(u, y, r * 1.22, 0.07, LEDGE, false, mesh);
  face.disc(u, y, r, 0.11, DARK, false, mesh);
  // Leading in a grid, as over the door of the chapel.
  const t = 0.035;
  for (const k of [-0.6, -0.2, 0.2, 0.6]) {
    const reach = Math.sqrt(1 - k * k) * r;
    face.quad(u + k * r - t, u + k * r + t, y - reach, y + reach, 0.15, FRAME, details);
    face.quad(u - reach, u + reach, y + k * r - t, y + k * r + t, 0.15, FRAME, details);
  }
}

/** A deep pointed arch down to the ground, white inside like the wall. */
function recess(face: Face, a: number, b: number, y0: number, y1: number, { depth, ...arch }: { w: number; head: number; depth: number; border?: number }, middle = (a + b) / 2): void {
  const sill = y0 + 0.02;
  face.bay(a, b, y0, y1, WHITE, { border: 0.16, ...arch, sill, arch: 'pointed', fill: 'none', depth }, middle);
  face.quad(middle - arch.w / 2, middle + arch.w / 2, sill, arch.head, -depth, shade(WHITE, 0.9));
}

/** A white double door under a flat stone, with a round window over it between two small ones. */
function whiteDoor(face: Face, u: number, y: number, w: number, h: number, n: number): void {
  const { mesh, details } = face.work;
  const line = shade(WHITE, 0.55);
  face.quad(u - w / 2, u + w / 2, y + 0.02, y + h, n + 0.03, shade(WHITE, 0.8), mesh);
  for (const x of [u - w / 2, u, u + w / 2]) face.quad(x - 0.025, x + 0.025, y + 0.02, y + h, n + 0.05, line, details);
  for (const k of [0.33, 0.66]) face.quad(u - w / 2, u + w / 2, y + h * k, y + h * k + 0.04, n + 0.05, line, details);
  face.box(u - w / 2 - 0.15, u + w / 2 + 0.15, y + h, y + h + 0.16, n, n + 0.14, LEDGE, details);
  face.disc(u, y + h + 0.75, 0.42, n + 0.04, DARK);
  for (const s of [-1, 1]) face.triangle([u + s * 0.6 - 0.2, y + h + 0.24], [u + s * 0.6 + 0.2, y + h + 0.24], [u + s * 0.6, y + h + 0.62], n + 0.04, DARK, details);
}

/** Quatrefoils in rings, close by only. */
function foils(face: Face, u0: number, u1: number, y: number, r = 0.24): void {
  const count = Math.max(1, Math.round((u1 - u0) / 0.95));
  for (let i = 0; i < count; i++) {
    const u = u0 + ((u1 - u0) * (i + 0.5)) / count;
    foil(face, u, y, r);
  }
}

/** One quatrefoil: a ring with four round lobes sunk in it. */
function foil(face: Face, u: number, y: number, r: number): void {
  const { details } = face.work;
  const at = (a: number, k: number, n: number): V3 => face.at(u + Math.cos(a) * k, y + Math.sin(a) * k, n);
  for (let i = 0; i < 10; i++) {
    const [a, b] = [(i / 10) * Math.PI * 2, ((i + 1) / 10) * Math.PI * 2];
    details.panel(at(a, r * 0.82, 0.06), at(a, r, 0.06), at(b, r, 0.06), at(b, r * 0.82, 0.06), LEDGE);
  }
  const dark = shade(WHITE, 0.62);
  for (const [w, h] of [[0.6, 0.24], [0.24, 0.6]] as const) face.quad(u - r * w, u + r * w, y - r * h, y + r * h, 0.03, dark, details);
}

/** A buttress that steps back under a little gable. */
function buttress(face: Face, u: number, wide: number, y: number, step: number, top: number, deep = 0.55): void {
  const { details } = face.work;
  const [a, b] = [u - wide / 2, u + wide / 2];
  face.box(a, b, y, step, 0, deep, WHITE, undefined, false);
  face.box(a, b, step, top, 0, deep * 0.62, WHITE, undefined, false);
  face.box(a - 0.05, b + 0.05, step - 0.12, step + 0.05, 0, deep + 0.05, LEDGE, details);
  const n = deep * 0.62;
  face.triangle([a - 0.06, top], [b + 0.06, top], [u, top + wide * 0.75], n + 0.04, WHITE, details);
  face.rake(a - 0.08, top - 0.05, u, top + wide * 0.75, 0.1, 0, n + 0.1, LEDGE, details);
  face.rake(u, top + wide * 0.75, b + 0.08, top - 0.05, 0.1, 0, n + 0.1, LEDGE, details);
}

/** A straight or bent wall from point to point. */
const chain = (site: Site, points: Ring, draw: (face: Face, i: number) => void): void => {
  for (let i = 0; i + 1 < points.length; i++) draw(new Face(site, points[i]!, points[i + 1]!), i);
};

export function chapel(site: Site, f: Frame, y: number): void {
  const { mesh, details } = site;
  const wall = (u0: number, n0: number, u1: number, n1: number): Face => new Face(site, f.p(u0, n0), f.p(u1, n1));
  const shutters = paint('#c9c0a6', 'plain', 'white');

  for (const s of [-1, 1]) {
    // Always from the left as seen from outside.
    const turn = <T>(points: T[]): T[] => (s > 0 ? points : [...points].reverse());
    const n = M + s * SIDE;
    const side = (p: P[]): Ring => turn(p).map(([u, a]) => f.p(u, M + s * a));

    // The aisle: eight bays behind buttresses, which carry the pinnacles of the parapet.
    const [a, b] = s > 0 ? [FROM, TO] : [TO, FROM];
    const outer = wall(a, n, b, n);
    const along = (u: number): number => Math.abs(u - a);
    const posts = Array.from({ length: 8 }, (_, i) => TO - 0.35 - i * 3.96);
    const edges = [TO, ...posts.slice(1), FROM];
    for (let i = 0; i < 8; i++) {
      const [p, q] = [along(edges[i]!), along(edges[i + 1]!)].sort((g, h) => g - h) as P;
      const door = i === 1;
      outer.bay(p, q, y, y + 5.75, WHITE, door
        ? { w: 1.5, sill: y + 0.02, head: y + 4.3, arch: 'pointed', depth: 0.45, fill: 'dark' }
        : lancet(1.25, y + 1.4, y + 4.25));
      if (door) {
        const m = (p + q) / 2;
        whiteDoor(outer, m, y, 1.3, 2.75, -0.42);
        outer.box(m - 1.15, m + 1.15, y + 2.9, y + 3.02, 0, 0.8, LEDGE);
      }
      foils(outer, p + 0.5, q - 0.5, y + 5.08);
      outer.box(p + 0.4, q - 0.4, y + 4.52, y + 4.66, 0, 0.1, LEDGE, details);
    }
    for (const u of posts) {
      buttress(outer, along(u), 0.62, y, y + 3.7, y + 5.2);
      pinnacle(site, f.p(u, n - s * 0.12), y + 5.8, 0.72, 2.2, 1.85, f.u);
    }
    const edge = side([[FROM, SIDE], [TO, SIDE], [35.9, 8], [36.6, 6.6], [36.1, 5.2], [35.7, NAVE]]);
    sweep(mesh, edge, false, band(y + 5.75, 0.45, 0.38), LEDGE);
    chain(site, edge, (face) => parapet(face, 0, face.length, y + 6.2, 1.2));
    mesh.floor([...edge, f.p(s > 0 ? 35.7 : FROM, M + s * NAVE), f.p(s > 0 ? FROM : 35.7, M + s * NAVE)], y + 6.2, LEAD);
    // The small round chapel at its far end.
    chain(site, side([[TO, SIDE], [35.9, 8], [36.6, 6.6], [36.1, 5.2], [35.7, NAVE]]), (face) => {
      const l = face.length;
      face.bay(0, l, y, y + 5.75, WHITE, l > 1 ? lancet(0.8, y + 1.5, y + 3.95) : undefined);
      foils(face, 0.05, l - 0.05, y + 5.05);
      face.box(0, l, y + 4.5, y + 4.64, 0, 0.1, LEDGE, details);
    });

    // The nave above it. The last bay reaches down to the ground and has a taller window.
    const [c, d] = s > 0 ? [FROM, TURN] : [TURN, FROM];
    const upper = wall(c, M + s * NAVE, d, M + s * NAVE);
    const up = (u: number): number => Math.abs(u - c);
    const piers = Array.from({ length: 9 }, (_, i) => 35.2 - i * 3.9);
    for (let i = 0; i < 8; i++) {
      const [p, q] = [up(piers[i]!), up(Math.max(FROM, piers[i + 1]!))].sort((g, h) => g - h) as P;
      const m = (p + q) / 2;
      upper.bay(p, q, y + 6.1, y + EAVES, WHITE, lancet(1.15, y + 8.5, y + 11.55, { border: 0.3 }));
      for (const k of [-1, 1]) put(site, 'finial', 'white', ...three(upper.xz(m + k * 0.8, 0.12), y + 10), 0, 0.6);
      foils(upper, p + 0.45, q - 0.45, y + 12.95, 0.27);
      upper.box(p + 0.3, q - 0.3, y + 12.45, y + 12.6, 0, 0.12, LEDGE, details);
    }
    {
      const [p, q] = [up(TURN), up(35.2)].sort((g, h) => g - h) as P;
      upper.bay(p, q, y, y + EAVES, WHITE, lancet(0.95, y + 5.2, y + 9.9));
      frieze(upper, p + 0.35, q - 0.35, y + 11, y + 12.25);
      upper.box(p, q, y + 10.72, y + 10.9, 0, 0.14, LEDGE, details);
      upper.box(p, q, y + 12.45, y + 12.6, 0, 0.12, LEDGE, details);
      foils(upper, p + 0.35, q - 0.35, y + 12.95, 0.27);
    }
    for (const [i, u] of piers.entries()) if (u > FROM) buttress(upper, up(u), 0.55, i ? y + 6.1 : y, y + (i ? 9.6 : 10.8), y + 12.6, 0.4);
    sweep(mesh, [f.p(c, M + s * NAVE), f.p(d, M + s * NAVE)], false, band(y + EAVES - 0.35, 0.45, 0.3), LEDGE);

    // The front of the aisle, and the half arch that props the front of the nave.
    const front = s > 0 ? wall(FROM, M + PORCH, FROM, n) : wall(FROM, n, FROM, M - PORCH);
    const reach = front.length;
    const middle = s > 0 ? reach / 2 - 0.25 : reach / 2 + 0.25;
    front.bay(0, reach, y, y + 5.75, WHITE, { w: 1.7, sill: y + 0.02, head: y + 4.3, arch: 'pointed', depth: 0.5, fill: 'none', border: 0.24 }, middle);
    front.quad(middle - 0.85, middle + 0.85, y + 0.02, y + 4.3, -0.5, shade(WHITE, 0.9));
    whiteDoor(front, middle, y, 1.4, 2.6, -0.5);
    for (const u of [middle - 1.05, middle + 1.05]) foil(front, u, y + 4.75, 0.33);
    foils(front, 0.3, reach - 0.3, y + 5.4, 0.2);
    sweep(mesh, s > 0 ? [f.p(FROM, M + PORCH), f.p(FROM, n)] : [f.p(FROM, n), f.p(FROM, M - PORCH)], false, band(y + 5.75, 0.45, 0.38), LEDGE);
    parapet(front, 0, reach, y + 6.2, 1.2);
    for (let i = 0; i < 7; i++) {
      // Out from the wall, falling ever more steeply.
      const at = (t: number): P => [t * (reach - 0.4), y + 13 - (t * 3.05) ** 1.5];
      const [g, h] = [at(i / 7), at((i + 1) / 7)];
      if (s > 0) front.rake(g[0], g[1] - 0.6, h[0], h[1] - 0.6, 0.6, -0.9, -0.3, WHITE);
      else front.rake(reach - h[0], h[1] - 0.6, reach - g[0], g[1] - 0.6, 0.6, -0.9, -0.3, WHITE);
    }
    const corner = s > 0 ? reach - 0.4 : 0.4;
    buttress(front, corner, 0.8, y, y + 3.7, y + 5.2, 0.5);
    pinnacle(site, f.p(FROM + 0.4, n - s * 0.35), y + 5.8, 0.85, 3.6, 2.35, f.u);
  }

  // The tall round end: a flat side in the middle and a slanting one on either hand.
  const high: Ring = ([[TURN, NAVE], [END, 1.9], [END, -1.9], [TURN, -NAVE]] as P[]).map(([u, a]) => f.p(u, M + a));
  const [ax, az] = f.p(APEX, M);
  const top = y + RIDGE;
  chain(site, high, (face) => {
    const l = face.length;
    face.bay(0, l, y + 4.5, y + EAVES, WHITE, lancet(1.2, y + 5.1, y + 9.85));
    frieze(face, 0.5, l - 0.5, y + 11, y + 12.25);
    for (const h of [10.72, 12.45]) face.box(0, l, y + h, y + h + 0.16, 0, 0.13, LEDGE, details);
    foils(face, 0.5, l - 0.5, y + 12.95, 0.27);
    for (const u of [0, l]) face.box(Math.max(0, u - 0.36), Math.min(l, u + 0.36), y + 4.5, y + 12.7, 0, 0.32, WHITE, undefined, false);
  });
  sweep(mesh, high, false, band(y + EAVES - 0.35, 0.45, 0.3), LEDGE);
  const out = ([[TURN + 0.2, NAVE + 0.5], [END + 0.5, 2.1], [END + 0.5, -2.1], [TURN + 0.2, -NAVE - 0.5]] as P[]).map(([u, a]) => f.p(u, M + a));
  chain(site, out, (face) => {
    const [p, q] = [face.xz(0, 0), face.xz(face.length, 0)];
    slope(mesh, [[p[0], y + EAVES, p[1]], [q[0], y + EAVES, q[1]], [ax, top, az]], [q[0] - p[0], q[1] - p[1]], METAL);
    face.box(0, face.length, y + EAVES - 0.12, y + EAVES + 0.12, -0.1, 0.12, GUTTER);
  });
  for (const s of [1, -1]) {
    // One long slope on either side, up to where the round end begins.
    const [p, q] = s > 0 ? [f.p(FROM, M + NAVE + 0.5), f.p(TURN + 0.2, M + NAVE + 0.5)] : [f.p(TURN + 0.2, M - NAVE - 0.5), f.p(FROM, M - NAVE - 0.5)];
    const [g, h] = s > 0 ? [f.p(APEX, M), f.p(FROM, M)] : [f.p(FROM, M), f.p(APEX, M)];
    slope(mesh, [[p[0], y + EAVES, p[1]], [q[0], y + EAVES, q[1]], [g[0], top, g[1]], [h[0], top, h[1]]], [q[0] - p[0], q[1] - p[1]], METAL);
    new Face(site, p, q).box(0, Math.hypot(q[0] - p[0], q[1] - p[1]), y + EAVES - 0.12, y + EAVES + 0.12, -0.1, 0.12, GUTTER);
  }
  // The gable behind the tower.
  const gable = wall(FROM, M - NAVE, FROM, M + NAVE);
  gable.quad(0, NAVE * 2, y + 6, y + EAVES, 0, WHITE);
  gable.triangle([-0.4, y + EAVES], [NAVE * 2 + 0.4, y + EAVES], [NAVE, top], 0, WHITE);
  // Iron crosses along the ridge, and a larger one over the round end.
  for (let u = FROM + 1.2; u < APEX - 0.6; u += 1.05) {
    details.box(...f.p(u, M), ...f.u, 0.07, 0.06, top - 0.05, top + 0.5, IRONWORK);
    details.box(...f.p(u, M), ...f.u, 0.36, 0.06, top + 0.24, top + 0.34, IRONWORK, IRONWORK, true);
  }
  mesh.box(ax, az, ...f.n, 0.1, 0.1, top - 0.1, top + 1.35, IRONWORK);
  mesh.box(ax, az, ...f.n, 0.8, 0.1, top + 0.82, top + 0.95, IRONWORK, IRONWORK, true);

  // The low rooms wrapped round it.
  const low = ([[TURN, 5.25], [44.3, 4.9], [46.8, 2.05], [46.8, -1.95], [44.3, -4.8], [TURN, -5.25]] as P[]).map(([u, a]) => f.p(u, M + a));
  chain(site, low, (face, i) => {
    const l = face.length;
    const open: Opening = i % 2
      ? { w: 1.3, sill: y + 0.05, head: y + 3, arch: 'pointed', depth: 0.3, fill: 'louvres', frame: shutters, border: 0.3 }
      : { w: 1.5, sill: y + 0.05, head: y + 3.4, arch: 'pointed', depth: 0.25, fill: 'none' };
    face.bay(0, l, y, y + 4.4, WHITE, open);
    if (i % 2 === 0) {
      face.quad(l / 2 - 0.75, l / 2 + 0.75, y + 0.05, y + 2.3, -0.2, shutters);
      face.quad(l / 2 - 0.75, l / 2 + 0.75, y + 2.3, y + 3.4, -0.25, shade(WHITE, 0.92));
      for (const u of [-0.75, -0.02, 0.71]) face.quad(l / 2 + u, l / 2 + u + 0.04, y + 0.05, y + 2.3, -0.18, shade(shutters, 0.6), details);
      if (i !== 2) face.box(l / 2 - 1.3, l / 2 + 1.3, y + 2.1, y + 2.24, 0, 0.75, LEDGE);
    }
    frieze(face, 0.45, l - 0.45, y + 3.6, y + 4.3);
    if (i) {
      face.box(0, 0.36, y, y + 4.4, 0, 0.4, WHITE, undefined, false);
      pinnacle(site, face.xz(0, 0.05), y + 4.3, 0.7, 1.25, 1.55, f.u);
    }
    if (i < 4) face.box(l - 0.36, l, y, y + 4.4, 0, 0.4, WHITE, undefined, false);
  });
  sweep(mesh, low, false, band(y + 4.4, 0.45, 0.35), LEDGE);
  mesh.floor(low, y + 4.85, LEAD);

  front(site, f, y);
}

/** The front, with the door, the rose window, the tower and its spire. */
function front(site: Site, f: Frame, y: number): void {
  const { mesh, details } = site;
  const [u0, u1] = [-0.45, 4.8];
  const box = f.rect(u0, u1, M - PORCH, M + PORCH);
  const cornice = 13.2;
  const bare = FROM - u0;
  around(site, box, (face, i) => {
    const l = face.length;
    // The rectangle runs right side, back, left side, front.
    if (i === 1) return face.quad(0, l, y + 9, y + cornice, 0, WHITE);
    const window = (w: number): Opening => lancet(w, y + 9, y + 12.45, { border: 0.26 });
    if (i !== 3) {
      const m = i ? l - bare / 2 - 0.1 : bare / 2 + 0.1;
      recess(face, 0, l, y, y + 7.3, { w: 1.3, head: y + 4, depth: 0.6, border: 0.26 }, m);
      face.bay(0, l, y + 7.3, y + cornice, WHITE, window(1.1), m);
      foil(face, m, y + 5.15, 0.42);
      const [p, q] = i ? [l - bare, l - 0.9] : [0.9, bare];
      foils(face, p, q, y + 6.45, 0.27);
      foils(face, p, q, y + 8.35, 0.27);
    } else {
      const c = l / 2;
      const [a, b] = [c - 1.88, c + 1.88];
      for (const [p, q, m] of [[0, a, c - 3.05], [b, l, c + 3.05]] as const) {
        recess(face, p, q, y, y + 7.3, { w: 1.3, head: y + 4, depth: 1.9, border: 0.26 }, m);
        face.bay(p, q, y + 7.3, y + cornice, WHITE, window(1.2), m);
        foil(face, m, y + 5.15, 0.45);
        foils(face, m - 0.75, m + 0.75, y + 6.45, 0.27);
        foils(face, m - 0.75, m + 0.75, y + 8.35, 0.27);
      }
      recess(face, a, b, y, y + 7.3, { w: 2.15, head: y + 4.95, depth: 1.9, border: 0.5 });
      whiteDoor(face, c, y, 1.64, 2.75, -1.9);
      foils(face, c - 1.3, c + 1.3, y + 6.45, 0.27);
      face.quad(a, b, y + 7.3, y + cornice, 0, WHITE);
      // A row of blind arches under the rose window.
      frieze(face, c - 1.35, c + 1.35, y + 7.85, y + 8.6);
      for (const u of [a, b]) {
        buttress(face, u, 0.7, y, y + 3.9, y + 5.55, 0.6);
        face.box(u - 0.33, u + 0.33, y + 6, y + 7.3, 0, 0.5, WHITE, undefined, false);
        face.box(u - 0.45, u + 0.45, y + 7.25, y + 7.8, 0, 0.72, LEDGE);
        buttress(face, u, 0.7, y + 7.9, y + 9.6, y + 10.4, 0.55);
        face.box(u - 0.3, u + 0.3, y + 10.4, y + cornice, 0, 0.22, WHITE, undefined, false);
        foil(face, u, y + 1.1, 0.3);
      }
      rose(face, c, y + 10.2, 1.16);
      // A gilded panel over the rose.
      face.box(c - 1.62, c + 1.62, y + 12.05, y + 13.15, 0, 0.12, LEDGE);
      face.quad(c - 1.55, c + 1.55, y + 12.12, y + 13.08, 0.15, paint('#dfa050'));
      face.letters('IHS', c, y + 12.3, 0.58, 0.18, LEDGE);
      mesh.box(...face.xz(c, 0.7), face.ux, face.uz, 4, 1.6, y - 0.1, y + 0.02, LEAD);
    }
    for (const u of i === 3 ? [0.32, l - 0.32] : [i ? l - 0.32 : 0.32]) {
      buttress(face, u, 0.72, y, y + 3.9, y + 5.55, 0.65);
      face.box(u - 0.34, u + 0.34, y + 6, y + 7.3, 0, 0.55, WHITE, undefined, false);
      face.box(u - 0.45, u + 0.45, y + 7.25, y + 7.8, 0, 0.75, LEDGE);
      buttress(face, u, 0.7, y + 7.9, y + 9.6, y + 10.4, 0.55);
      face.box(u - 0.34, u + 0.34, y + 10.4, y + cornice, 0, 0.35, WHITE, undefined, false);
    }
    // The string between the two halves goes round the buttresses.
    face.box(0, l, y + 7.3, y + 7.75, 0, 0.32, LEDGE);
    face.box(0, l, y + 6.02, y + 6.14, 0, 0.12, LEDGE, details);
    parapet(face, 0, l, y + cornice + 0.65, 0.9);
  });
  sweep(mesh, box, true, band(y + cornice, 0.65, 0.42), LEDGE);
  mesh.floor(box, y + cornice + 0.65, LEAD);
  for (const [u, n] of [[-0.1, M - 4.5], [-0.1, M + 4.5], [4.2, M - 4.5], [4.2, M + 4.5]] as const) pinnacle(site, f.p(u, n), y + cornice + 0.6, 0.85, 2.55, 1.95, f.u);

  // Two stages of tower.
  const middle = 1.9;
  const square = (h: number): Ring => f.rect(middle - h, middle + h, M - h, M + h);
  const louvres = { fill: 'louvres' as const, frame: paint('#a3a5a4', 'plain', 'charcoal'), border: 0.18 };
  around(site, square(2.25), (face) => {
    const l = face.length;
    face.row(0.6, l - 0.6, 2, y + 13.8, y + 19.4, WHITE, lancet(0.72, y + 15.4, y + 18.35, louvres));
    for (const u of [0.3, l - 0.3]) face.box(u - 0.3, u + 0.3, y + 13.8, y + 19.4, 0, 0.16, WHITE, undefined, false);
    foils(face, 0.7, l - 0.7, y + 19, 0.2);
  });
  sweep(mesh, square(2.25), true, band(y + 19.3, 0.6, 0.32), LEDGE);
  mesh.floor(square(2.5), y + 19.9, LEAD);
  around(site, square(2.15), (face) => {
    const l = face.length;
    face.bay(0, l, y + 19.8, y + 24.4, WHITE, { w: 1, sill: y + 20.85, head: y + 23.5, arch: 'pointed', depth: 0.35, ...louvres });
    face.disc(l / 2, y + 22.95, 0.2, -0.28, DARK);
    for (const u of [0.28, l - 0.28]) face.box(u - 0.28, u + 0.28, y + 19.8, y + 24.4, 0, 0.16, WHITE, undefined, false);
    foils(face, 0.8, l - 0.8, y + 20.3, 0.2);
    face.dentils(0, l, y + 24.12, 0.2, 0, 0.26, WHITE);
  });
  sweep(mesh, square(2.15), true, band(y + 24.3, 0.7, 0.45), LEDGE);
  mesh.floor(square(2.5), y + 25, LEAD);
  around(site, square(2.2), (face) => parapet(face, 0, face.length, y + 25, 0.75));
  for (const p of square(2)) pinnacle(site, p, y + 25, 0.6, 1.75, 3.2, f.u);

  const [cx, cz] = f.p(middle, M);
  const yaw = Math.atan2(f.u[1], f.u[0]) + Math.PI / 8;
  const eight = (r: number): Ring => Array.from({ length: 8 }, (_, i): P => {
    const a = yaw - (i / 8) * Math.PI * 2;
    return [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
  });
  const tall = 39.9;
  mesh.loft(eight(2.1), y + 25, eight(0.1), y + tall, SLATE);
  for (const [k, p] of eight(2.12).entries()) {
    const tip = eight(0.1)[k]!;
    details.tube([[p[0], y + 25, p[1]], [tip[0], y + tall, tip[1]]], 0.05, 4, shade(SLATE, 1.15));
  }
  // The seams between its sheets.
  for (let h = 26.6; h < 38.5; h += 1.35) {
    const r = 2.1 + ((0.1 - 2.1) * (h - 25)) / (tall - 25) + 0.02;
    const ring = eight(r);
    details.tube([...ring, ring[0]!].map(([x, z]): V3 => [x, y + h, z]), 0.025, 3, shade(SLATE, 0.75));
  }
  mesh.turned(cx, cz, [[0.13, y + tall - 0.2], [0.26, y + tall + 0.15], [0.1, y + tall + 0.45], [0.07, y + 42.4]], 6, IRONWORK);
  mesh.box(cx, cz, ...f.n, 1.7, 0.12, y + 41.42, y + 41.58, IRONWORK, IRONWORK, true);
  for (const k of [-0.85, 0.85]) mesh.box(cx + f.n[0] * k, cz + f.n[1] * k, ...f.n, 0.12, 0.12, y + 41.3, y + 41.7, IRONWORK, IRONWORK, true);
}

/** Two floors of pointed arches on every side given, open to walk through below. */
function walk(site: Site, f: Frame, y: number, [u0, u1]: P, [n0, n1]: P, open: [boolean, boolean, boolean, boolean]): void {
  const { mesh } = site;
  const ring = f.rect(u0, u1, n0, n1);
  const [floor, roof] = [4.3, 7.7];
  around(site, ring, (face, i) => {
    if (!open[i]) return;
    const l = face.length;
    const count = Math.max(1, Math.round(l / 2.9));
    const thick = 0.45;
    const arch: Opening = { w: Math.min(2.2, (l / count) * 0.74), sill: y + 0.01, head: y + 3.6, arch: 'pointed', depth: thick, fill: 'none', border: 0.14 };
    face.row(0, l, count, y, y + floor, WHITE, arch);
    // The same wall seen from inside.
    const back = new Face({ ...site, details: site.mesh }, face.xz(l, -thick), face.xz(0, -thick));
    back.row(0, l, count, y, y + floor, shade(WHITE, DIM.gallery), { ...arch, depth: 0.01, border: 0 });
    face.row(0, l, count * 2, y + floor, y + roof, WHITE, lancet(0.86, y + 5.15, y + 7, { fill: 'dark', border: 0.1 }));
    frieze(face, 0.2, l - 0.2, y + floor + 0.3, y + 5.05);
    for (let k = 0; k <= count; k++) {
      const u = Math.min(l - 0.15, Math.max(0.15, (l * k) / count));
      face.box(u - 0.15, u + 0.15, y + 2.6, y + roof, 0, 0.14, WHITE, site.details, true);
    }
    ledge(face, y + roof, 0.75);
    sweep(mesh, [face.xz(0, 0), face.xz(l, 0)], false, band(y + floor - 0.1, 0.3, 0.2), LEDGE);
  });
  mesh.floor(ring, y + floor - 0.1, shade(WHITE, DIM.ceiling), [], true);
  mesh.floor(ring, y + roof + 0.05, LEAD);
}

const shuttered = (w: number, sill: number, head: number, more: Partial<Opening> = {}): Opening => ({
  w, sill, head, arch: 'flat', depth: 0.18, fill: 'louvres', frame: CREAM, border: 0.16, ledge: true, ...more,
});

/** A plain old convent building: two floors of shutters between flat posts, under a hipped tiled roof. */
function house(site: Site, f: Frame, y: number, [u0, u1]: P, [n0, n1]: P, eaves: number, rise: number, hidden: number[] = [], wall = WHITE, arcade = -1): void {
  const ring = f.rect(u0, u1, n0, n1);
  around(site, ring, (face, i) => {
    if (hidden.includes(i)) return face.quad(0, face.length, y, y + eaves, 0, wall);
    const l = face.length;
    const count = Math.max(1, Math.round(l / 3.6));
    const half = eaves * 0.5;
    // The street wall hides the ground floor on the side of Bras Basah Road.
    if (i === 2 && u0 > 30) face.quad(0, l, y, y + half, 0, wall);
    else if (i === arcade) face.row(0, l, count, y, y + half, wall, { w: 2.2, sill: y + 0.02, head: y + 3.7, arch: 'round', depth: 0.7, fill: 'dark', border: 0.16, trim: PALE });
    else face.row(0, l, count, y, y + half, wall, shuttered(1.25, y + 1, y + half - 1.2));
    face.row(0, l, count, y + half, y + eaves, wall, shuttered(1.25, y + half + 0.9, y + eaves - 1.4));
    for (let k = 0; k <= count; k++) {
      const u = Math.min(l - 0.3, Math.max(0.3, (l * k) / count));
      face.box(u - 0.27, u + 0.27, y + half + 0.2, y + eaves - 0.6, 0, 0.16, PALE, undefined, false);
      face.box(u - 0.36, u + 0.36, y + eaves - 0.95, y + eaves - 0.6, 0, 0.26, PALE, site.details);
    }
  });
  sweep(site.mesh, ring, true, band(y + eaves * 0.5 - 0.15, 0.35, 0.18), LEDGE);
  sweep(site.mesh, ring, true, band(y + eaves - 0.6, 0.55, 0.4), LEDGE);
  pitched(site, f, [u0, u1], [n0, n1], y + eaves, rise, TILES, { over: 0.9 });
}

/** Small vents that sit along both sides of a ridge. */
function vents(site: Site, f: Frame, y: number, u0: number, u1: number, n: number): void {
  for (let u = u0; u <= u1; u += 3.7) {
    site.mesh.box(...f.p(u, n), ...f.u, 1.5, 1.3, y - 0.6, y + 0.35, paint('#8b7f74'));
    site.mesh.box(...f.p(u, n), ...f.u, 1.9, 1.8, y + 0.35, y + 0.45, TILES, TILES, true);
  }
}

function caldwell(site: Site, f: Frame, y: number): void {
  house(site, f, y, [4.2, 19.3], [-50.6, -27], 9.6, 3.6, [1]);
  // The half-round room towards Victoria Street, under a deep cornice and a flat roof.
  const [bu, bn, r] = [4.3, -35.6, 4.4];
  const ring: Ring = Array.from({ length: 9 }, (_, i): P => {
    const a = (i / 8) * Math.PI;
    return f.p(bu - Math.sin(a) * r, bn - Math.cos(a) * r);
  });
  for (let i = 0; i < 8; i++) {
    const face = new Face(site, ring[i]!, ring[i + 1]!);
    const l = face.length;
    if (i % 2) {
      face.bay(0, l, y, y + 4.8, WHITE, shuttered(1.05, y + 0.9, y + 3.5));
      face.bay(0, l, y + 4.8, y + 9.2, WHITE, shuttered(1.05, y + 5.6, y + 8));
    } else face.quad(0, l, y, y + 9.2, 0, WHITE);
    face.quad(0, 0.34, y + 4.9, y + 8.6, 0.1, PALE);
    face.quad(l - 0.34, l, y + 4.9, y + 8.6, 0.1, PALE);
  }
  sweep(site.mesh, ring, false, band(y + 4.6, 0.35, 0.18), LEDGE);
  sweep(site.mesh, ring, false, band(y + 8.7, 0.9, 0.7), LEDGE);
  site.mesh.floor(ring, y + 9.6, LEAD);
  // A square lantern on the roof.
  const [u, n] = [11.7, -38.8];
  const lantern = f.rect(u - 2.6, u + 2.6, n - 2.9, n + 2.9);
  around(site, lantern, (face) => face.row(0, face.length, 3, y + 11.4, y + 14, WHITE, { w: 1, sill: y + 12.6, head: y + 13.7, arch: 'flat', depth: 0.1, fill: 'louvres', frame: CREAM }));
  pitched(site, f, [u - 2.6, u + 2.6], [n - 2.9, n + 2.9], y + 14, 1.5, TILES, { over: 0.6 });
  // The Gothic wing beside it, with a plain gable towards Bras Basah Road.
  const [u0, u1, n0, n1] = [19.5, 28, -60.3, -26.2];
  around(site, f.rect(u0, u1, n0, n1), (face, i) => {
    const l = face.length;
    if (i === 2) return face.quad(0, l, y, y + 9.4, 0, shade(WHITE, 0.92));
    const count = Math.round(l / 2.9);
    face.row(0, l, count, y, y + 4.6, WHITE, lancet(1.9, y + 0.05, y + 3.8, { depth: 0.6, fill: 'dark' }));
    face.row(0, l, count * 2, y + 4.6, y + 8.6, WHITE, lancet(0.86, y + 5.4, y + 7.5));
    frieze(face, 0.2, l - 0.2, y + 4.75, y + 5.3);
    ledge(face, y + 8.6, 0.8);
  });
  sweep(site.mesh, f.rect(u0, u1, n0, n1), true, band(y + 4.4, 0.3, 0.2), LEDGE);
  pitched(site, f, [u0 + 0.3, u1 - 0.3], [n0, n1], y + 9.4, 2.4, LEAD, { over: 0.05, hip: [false, true], gable: shade(WHITE, 0.92) });
}

/**
 * A long house of one floor whose front is a street wall: small square windows high up,
 * flat posts, a white board under the tiles. `gaps` are dark doorways, along the front.
 */
function lowHouse(site: Site, g: Frame, y: number, [u0, u1]: P, deep: number, eaves: number, rise: number, gaps: P[], hip: [boolean, boolean]): void {
  const ring = g.rect(u0, u1, -deep, 0);
  around(site, ring, (face, i) => {
    const l = face.length;
    const count = Math.max(1, Math.round(l / 4.1));
    const pane: Opening = { w: 0.75, sill: y + 2.05, head: y + 2.55, arch: 'flat', depth: 0.15, fill: 'dark', border: 0.09 };
    const step = l / count;
    for (let k = 0; k < count; k++) {
      const [a, b] = [k * step, (k + 1) * step];
      const gap = i === 0 ? gaps.find(([m]) => m - u0 >= a && m - u0 < b) : undefined;
      face.bay(a, b, y, y + eaves, WHITE, gap ? { w: gap[1], sill: y + 0.02, head: y + 2.8, arch: 'flat', depth: 0.8, fill: 'none' } : pane);
      if (gap) face.quad((a + b - gap[1]) / 2, (a + b + gap[1]) / 2, y, y + 2.8, -0.8, paint('#121211'));
      face.box(a, a + 0.38, y, y + eaves, 0, 0.09, PALE, undefined, false);
    }
    // The board, cut into scallops.
    const low = y + eaves - 0.42;
    face.quad(-0.5, l + 0.5, low, low + 0.26, 0.52, LEDGE);
    const teeth = Math.round((l + 1) / 0.5);
    const w = (l + 1) / teeth;
    for (let k = 0; k < teeth; k++) face.triangle([-0.5 + (k + 1) * w, low], [-0.5 + k * w, low], [-0.5 + (k + 0.5) * w, low - 0.14], 0.52, LEDGE, site.details);
  });
  pitched(site, g, [u0, u1], [-deep, 0], y + eaves, rise, TILES, { over: 0.5, hip });
}

/** The low houses along Bras Basah Road, North Bridge Road, and beside the gate. */
function streetHouses(site: Site, f: Frame, y: number): void {
  const north = new Frame(f.p(128.7, -67.7), f.p(-2.4, -70.2));
  lowHouse(site, north, y, [10.5, 131], 6, 3.6, 2, [[14, 2.6], [47, 2.8], [78, 2.6], [104, 2.8], [126, 2.4]], [false, false]);
  // Two stretches where a second roof rises over the first.
  for (const [a, b] of [[56, 74], [118, 127]] as const) {
    site.mesh.walls(north.rect(a, b, -4.7, -1.3), y + 4.4, y + 5.7, WHITE);
    pitched(site, north, [a, b], [-4.9, -1.1], y + 5.7, 1.2, TILES, { over: 0.6, hip: [false, false], gable: WHITE });
  }
  const east = new Frame(f.p(127.4, 17.7), f.p(128.7, -67.7));
  lowHouse(site, east, y, [0, 73], 7, 3.6, 2.4, [[21, 2.6], [52, 2.6]], [true, false]);
  // The corner is open: square white posts under the same roof.
  const corner = east.rect(73, 85, -10.4, 0);
  const posts: P[] = [[73.3, -0.35], [77, -0.35], [81, -0.35], [84.6, -0.35], [84.6, -3.8], [84.6, -7.2], [84.6, -10.1]];
  for (const [u, n] of posts) {
    site.mesh.box(...east.p(u, n), ...east.u, 0.6, 0.6, y, y + 3.6, WHITE);
    site.mesh.box(...east.p(u, n), ...east.u, 0.75, 0.75, y, y + 0.5, PALE);
  }
  sweep(site.mesh, corner, true, [[-0.5, y + 3], [0, y + 3], [0, y + 3.6]], WHITE);
  pitched(site, east, [73, 85], [-10.4, 0], y + 3.6, 2.4, TILES, { over: 0.6, hip: [false, true], gable: WHITE });

  const gate = new Frame(f.p(-21.9, 11.8), f.p(-25, 34.7));
  lowHouse(site, gate, y, [0, 23.1], 9.2, 3.9, 2.4, [[17, 2.2], [21, 2.2]], [true, true]);
  const lane = new Frame(f.p(-24.6, 34.7), f.p(54.1, 30.2));
  lowHouse(site, lane, y, [9.4, 78.8], 9, 3.9, 2.4, [], [false, true]);
}

/** The gabled front that stands forward in the middle of the dormitories, over the lawn. */
function lawnFront(site: Site, f: Frame, y: number): void {
  const [u0, u1, n] = [54.9, 63.1, -35.4];
  const top = 10.4;
  around(site, f.rect(u0, u1, -39.1, n), (face, i) => {
    const l = face.length;
    if (i === 2) return;
    if (i !== 0) return face.quad(0, l, y, y + top, 0, PLASTER);
    face.row(0, l, 2, y, y + 5.3, PLASTER, { w: 2.3, sill: y + 0.02, head: y + 3.9, arch: 'round', depth: 0.5, fill: 'dark', border: 0.18, trim: PALE });
    face.row(0, l, 2, y + 5.3, y + top, PLASTER, shuttered(1.7, y + 5.9, y + 8.9, { trim: PALE }));
    for (const u of [0.45, l / 2, l - 0.45]) face.pilaster(u, y, y + top - 0.7, 0.8, WHITE);
    sweep(site.mesh, [face.xz(0, 0), face.xz(l, 0)], false, band(y + 5.1, 0.3, 0.2), LEDGE);
    sweep(site.mesh, [face.xz(-0.2, 0), face.xz(l + 0.2, 0)], false, band(y + top - 0.7, 0.7, 0.45), LEDGE);
    temple(face, 0, l, y + top, 2.1, 0.5, 4.5, PLASTER, TILES);
  });
  site.mesh.floor(f.rect(u0 - 0.6, u1 + 0.6, -39.1, n + 0.5), y + top - 0.03, shade(PLASTER, DIM.ceiling), [], true);
}

function dormitories(site: Site, f: Frame, y: number): void {
  house(site, f, y, [35.3, 84.2], [-57, -39], 10.6, 3.8, [1], PLASTER, 0);
  lawnFront(site, f, y);
  vents(site, f, y + 14.2, 45, 76, -48);
  house(site, f, y, [84.2, 109], [-57.6, -40], 11.2, 3.8);
  house(site, f, y, [91, 107.3], [-40, 17.9], 10, 3.6, [2]);
  vents(site, f, y + 13.4, 99.1, 99.2, -20);
}

/** The edge of the grounds along Victoria Street, as u for a given n. */
const EDGE: P[] = [[34, -24.9], [4.6, -20.4], [-17.8, -17.4], [-68.4, -7.3]];
const edge = (n: number): number => {
  const i = Math.max(0, EDGE.findIndex((_, k) => k + 2 >= EDGE.length || n >= EDGE[k + 1]![0]));
  const [[a, p], [b, q]] = [EDGE[i]!, EDGE[i + 1]!];
  return mix(p, q, (n - a) / (b - a));
};

function pier(site: Site, f: Frame, [u, n]: P, y: number, wide: number, high: number): void {
  const at = f.p(u, n);
  site.mesh.box(...at, ...f.u, wide, wide, y, y + high, WHITE);
  site.mesh.box(...at, ...f.u, wide * 1.3, wide * 1.3, y + high, y + high + 0.16, LEDGE, LEDGE, true);
  site.mesh.pyramid(f.rect(u - wide * 0.55, u + wide * 0.55, n - wide * 0.55, n + wide * 0.55), y + high + 0.16, [at[0], y + high + 0.45, at[1]], LEDGE);
}

/** Iron bars between two points. */
function bars(site: Site, a: P, b: P, y0: number, y1: number, gap = 0.16): void {
  const face = new Face(site, a, b);
  const l = face.length;
  for (const y of [y0 + 0.08, y1 - 0.18]) face.slab(0, l, y, y + 0.05, 0, 0.05, IRON);
  face.stop(0, l, 0, y0, y1);
  const count = Math.round(l / gap);
  // Thin bars, drawn from both sides.
  for (let i = 1; i < count; i++) {
    const u = (l * i) / count;
    site.details.panel(face.at(u - 0.014, y0), face.at(u + 0.014, y0), face.at(u + 0.014, y1), face.at(u - 0.014, y1), IRON);
    site.details.panel(face.at(u + 0.014, y0), face.at(u - 0.014, y0), face.at(u - 0.014, y1), face.at(u + 0.014, y1), IRON);
  }
}

function victoriaStreet(site: Site, f: Frame, y: number): void {
  const { mesh } = site;
  const at = (n: number, back = 0): P => [edge(n) + back, n];
  const stretch = (a: P, b: P, h0: number, h1 = h0): void => {
    const face = new Face(site, f.p(...a), f.p(...b));
    const l = face.length;
    for (const s of [face, new Face(site, face.xz(l, -0.3), face.xz(0, -0.3))]) {
      const [p, q] = s === face ? [h0, h1] : [h1, h0];
      mesh.panel(s.at(0, y), s.at(l, y), s.at(l, y + q), s.at(0, y + p), WHITE);
    }
    mesh.panel(face.at(0, y + h0), face.at(l, y + h1), face.at(l, y + h1, -0.3), face.at(0, y + h0, -0.3), LEDGE);
  };
  // Panels between square posts, from the low house to the first gate.
  stretch(at(7.7), at(11.8), 2);
  for (const n of [7.6, 1.6, -14.1, -20.2]) pier(site, f, at(n), y, 0.85, 2.5);
  // Iron leaves folded back on both sides of the two openings for cars.
  for (const n of [7.4, 1.8, -14.3, -20]) bars(site, f.p(...at(n, 0.5)), f.p(...at(n, 2.9)), y + 0.1, y + 2);

  // The old gate in the middle, in a wall that bends inwards and climbs to it.
  const [l, r] = [-8.2, -4.2];
  const deep = 1.6;
  for (const [from, to] of [[1.3, r], [-13.8, l]] as const) {
    const points = [0, 0.25, 0.5, 0.75, 1].map((t): [P, number] => {
      const s = t * t * (3 - 2 * t);
      return [at(mix(from, to, t), deep * s), mix(1.9, 3, t * t)];
    });
    for (let i = 0; i < 4; i++) {
      const [p, q] = [points[i]!, points[i + 1]!];
      if (from > to) stretch(q[0], p[0], q[1], p[1]);
      else stretch(p[0], q[0], p[1], q[1]);
    }
  }
  for (const n of [l, r]) {
    const [u, m] = at(n, deep);
    const [x, z] = f.p(u, m);
    mesh.box(x, z, ...f.u, 1.1, 1.1, y, y + 3.6, WHITE);
    mesh.box(x, z, ...f.u, 1.35, 1.35, y + 3.6, y + 3.8, LEDGE, LEDGE, true);
    mesh.pyramid(f.rect(u - 0.6, u + 0.6, m - 0.6, m + 0.6), y + 3.8, [x, y + 4.7, z], LEDGE);
    // A lamp on each.
    mesh.box(x, z, ...f.u, 0.07, 0.07, y + 4.6, y + 5, IRON);
    mesh.box(x, z, ...f.u, 0.28, 0.28, y + 5, y + 5.4, paint('#efe9d2', 'plain', 'lamp'), IRON);
  }
  const [gl, gr] = [f.p(...at(l + 0.55, deep)), f.p(...at(r - 0.55, deep))];
  bars(site, gl, gr, y + 0.05, y + 3.2, 0.13);
  const face = new Face(site, gl, gr);
  const w = face.length;
  // Curled ironwork over the leaves, seen from both sides.
  for (const [r0, y0] of [[w / 2, 3.2], [w / 2 - 0.3, 3.2], [0.42, 4.1]] as const) {
    const path = Array.from({ length: 11 }, (_, i): V3 => face.at(w / 2 + Math.cos((i / 10) * Math.PI) * r0, y + y0 + Math.sin((i / 10) * Math.PI) * r0 * 0.8));
    mesh.tube(path, 0.035, 4, IRON);
  }
  for (const k of [0.25, 0.5, 0.75]) mesh.box(...face.xz(w * k, 0), face.ux, face.uz, k === 0.5 ? 0.12 : 0.06, 0.06, y, y + (k === 0.5 ? 5.4 : 4.1), IRON);
  mesh.box(...face.xz(w / 2, 0), face.ux, face.uz, 0.4, 0.05, y + 5.1, y + 5.16, IRON, IRON, true);

  // More panels, then a low wall with railings and shrubs. The clipped trees behind it are in data/trees/placed.
  for (let n = -20.4; n > -27; n -= 2.6) {
    stretch(at(n - 2.6), at(n), 2);
    pier(site, f, at(n - 2.6), y, 0.5, 2.1);
  }
  const corner: P[] = [];
  for (let n = -28.2; n > -66; n -= 4.1) corner.push(at(n));
  corner.push([-6.3, -67.8], [-2.8, -69.9]);
  for (let i = 0; i + 1 < corner.length; i++) {
    const [p, q] = [corner[i]!, corner[i + 1]!];
    stretch(q, p, 0.85);
    bars(site, f.p(q[0] + 0.15, q[1]), f.p(p[0] + 0.15, p[1]), y + 0.85, y + 1.75);
    pier(site, f, q, y, 0.5, 2);
    if (i > 8) continue;
    const back = (k: number, v: P): P => f.p(v[0] + k, v[1]);
    mesh.prism([back(0.4, q), back(0.4, p), back(1.1, p), back(1.1, q)], y, y + 1.15, LEAVES);
  }
}

/** The terrace round the chapel's end, and the court beyond it. */
function court(site: Site, f: Frame, y: number): void {
  const { mesh } = site;
  const rim: P[] = [[39, -14.6], [40.6, -13.4], [46.5, -13], [50.4, -8.7], [50.5, -2.7], [46.4, 2.5], [41.2, 2.5], [39, 4.4]];
  for (let i = 0; i + 1 < rim.length; i++) {
    const [p, q] = [rim[i]!, rim[i + 1]!];
    const face = new Face(site, f.p(...q), f.p(...p));
    const l = face.length;
    face.slab(0, l, y, y + 0.75, 0, 0.7, BRICK);
    face.slab(0, l, y + 0.75, y + 1.35, 0, 0.95, LEAVES);
  }
  // The lawn between the chapel and the dormitories, just over the paving on the map.
  const lawn = [[31, -24], [84, -24], [84, -33.6], [64, -33.6], [64, -32], [54, -32], [54, -33.6], [31, -33.6]].map(([u, n]) => f.p(u!, n!));
  mesh.floor(lawn, y + 0.16, paint('#8aa85c', 'planting', 'planting'));
  // Parasols over the tables.
  for (const [u, n] of [[55, -17], [59.5, -12.5], [55.5, -9], [59.5, -4], [55.5, 0.5], [59, 5], [52, 6.5]] as const) {
    const [x, z] = f.p(u, n);
    mesh.turned(x, z, [[0.05, y], [0.05, y + 2.7]], 5, FRAME);
    const cloth = paint('#d9cdb2');
    mesh.turned(x, z, [[1.75, y + 2.35], [0.05, y + 3]], 8, cloth);
    mesh.turned(x, z, [[0.05, y + 2.98], [1.74, y + 2.33]], 8, shade(cloth, DIM.under));
    mesh.turned(x, z, [[0.12, y], [0.12, y + 0.7], [0.55, y + 0.7], [0.55, y + 0.76], [0.05, y + 0.76]], 8, paint('#7a5a3e'));
  }
}

/** The chapel, the walks on both sides of it, and Caldwell House. */
function convent(site: Site): void {
  const f = chapelFrame();
  const y = groundAt(site, ...f.p(20, M));
  chapel(site, f, y);
  // The walks run from the chapel's front to Caldwell House and to the low house by the gate.
  walk(site, f, y, [4.7, 8.7], [-26.8, M - SIDE - 0.6], [false, true, false, true]);
  walk(site, f, y, [4.7, 8.7], [M + SIDE + 0.6, 23.6], [false, true, false, true]);
  walk(site, f, y, [-3.8, 4.6], [-26.1, -19.9], [true, false, true, true]);
  caldwell(site, f, y);
}

/** The dormitories, the low houses and walls along the streets, and the court. */
function grounds(site: Site): void {
  const f = chapelFrame();
  const y = groundAt(site, ...f.p(20, M));
  dormitories(site, f, y);
  streetHouses(site, f, y);
  victoriaStreet(site, f, y);
  court(site, f, y);
}

const PART = 'Part of the CHIJMES model';

export default {
  models: [
    { name: 'CHIJMES', tile: '117_120', build: convent },
    { name: 'CHIJMES grounds', tile: '117_120', build: grounds },
  ],
  corrections: {
    f0b46bbf: { hide: true, ignoreParts: true, why: 'CHIJMES Hall is modelled by hand' },
    '1af4929d': { hide: true, why: 'Caldwell House is part of the CHIJMES model' },
    '3bfae53f': { hide: true, why: 'The old dormitories are part of the CHIJMES model' },
    '432c3414': { hide: true, why: 'This is the open court behind the chapel, not a building' },
    e5dd446b: { hide: true, why: 'The low house along Bras Basah Road is part of the CHIJMES model' },
    dcd53233: { hide: true, why: 'The low house by the gate is part of the CHIJMES model' },
    c3843a7d: { hide: true, why: PART },
    '8b789faa': { hide: true, why: PART },
    '6ac4c338': { hide: true, why: 'On the lawn, where photos show no building' },
    '6b819da1': { hide: true, why: 'Against the old dormitories, and not seen in photos' },
    a8bc93f6: { height: 4, look: { kind: 'block', wall: 'lobby', street: null, colour: '#dcd9ce', roof: 'flat' }, why: 'A small pavilion in the court. The mapped 12 m is a guess' },
  },
} satisfies Landmark;
