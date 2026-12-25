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
const FRAME = paint('#6a6d70');

/** The chapel's own middle line, and half the width of its nave. */
const M = -4.7;
const NAVE = 4.7;
const EAVES = 14.6;
/** Outer walls of the aisles. */
const [LEFT, RIGHT] = [-13.4, 4];
const AISLE = 5.8;
/** Where the round end begins. */
const ROUND = 41;

const lancet = (w: number, sill: number, head: number, more: Partial<Opening> = {}): Opening => ({
  w, sill, head, arch: 'pointed', depth: 0.35, bars: [2, Math.max(2, Math.round((head - sill) / 1.1))], frame: FRAME, border: 0.14, ...more,
});

const chapelFrame = (): Frame => new Frame([91.5, 127.5], [174, 184]);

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
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const t = 0.05;
    details.panel(
      face.at(u + c * r * 0.3 + s * t, y + s * r * 0.3 - c * t, 0.15), face.at(u + c * r + s * t, y + s * r - c * t, 0.15),
      face.at(u + c * r - s * t, y + s * r + c * t, 0.15), face.at(u + c * r * 0.3 - s * t, y + s * r * 0.3 + c * t, 0.15), LEDGE,
    );
  }
  face.disc(u, y, r * 0.36, 0.16, LEDGE);
  face.disc(u, y, r * 0.24, 0.19, DARK);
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

/** A round end of five sides, from the left wall to the right. */
const bow = (f: Frame, half: number): Ring => Array.from({ length: 6 }, (_, i): P => {
  const a = (i / 5) * Math.PI;
  return f.p(ROUND + Math.sin(a) * half, M + Math.cos(a) * half);
});

function chapel(site: Site, f: Frame, y: number): void {
  const { mesh, details } = site;
  const wall = (u0: number, n0: number, u1: number, n1: number): Face => new Face(site, f.p(u0, n0), f.p(u1, n1));

  // The nave and its aisles, eight bays long, with a flat roof and a parapet over each aisle.
  const [from, to] = [4.4, 34.8];
  for (const s of [-1, 1]) {
    const n = s > 0 ? RIGHT : LEFT;
    const [a, b] = s > 0 ? [from, to] : [to, from];
    const outer = wall(a, n, b, n);
    const l = outer.length;
    outer.row(0, l, 8, y, y + AISLE, WHITE, (i) => (i === 3 || i === 6
      ? lancet(1.5, y + 0.05, y + 4.1, { fill: 'louvres', frame: paint('#8d8f97', 'plain', 'charcoal') }) : lancet(1.2, y + 1.3, y + 4.4)));
    for (let i = 0; i <= 8; i++) {
      const u = Math.min(l - 0.3, Math.max(0.3, (l * i) / 8));
      outer.box(u - 0.3, u + 0.3, y, y + AISLE + 0.1, 0, 0.35, WHITE, undefined, false);
      outer.box(u - 0.36, u + 0.36, y + AISLE, y + AISLE + 1.35, -0.32, 0.3, WHITE);
    }
    sweep(mesh, [f.p(a, n), f.p(b, n)], false, band(y + AISLE - 0.35, 0.4, 0.3), LEDGE);
    parapet(outer, 0, l, y + AISLE, 0.95);
    mesh.floor(f.rect(from, to, s > 0 ? M + NAVE : LEFT, s > 0 ? RIGHT : M - NAVE), y + AISLE, LEAD);
    // The aisle's far end, up to the lower round end.
    const [p, q] = s > 0 ? [RIGHT, M + 6.7] : [M - 6.7, LEFT];
    const end = wall(to, p, to, q);
    end.quad(0, end.length, y, y + AISLE, 0, WHITE);
    parapet(end, 0, end.length, y + AISLE, 0.95);
    // Upper windows, between flat posts, with a carved band above.
    const [c, d] = s > 0 ? [from, ROUND] : [ROUND, from];
    const upper = wall(c, M + s * NAVE, d, M + s * NAVE);
    const high = upper.length;
    upper.row(0, high, 9, y + AISLE, y + EAVES, WHITE, lancet(1.25, y + 7.7, y + 11.9));
    for (let i = 0; i <= 9; i++) {
      const u = Math.min(high - 0.22, Math.max(0.22, (high * i) / 9));
      upper.box(u - 0.22, u + 0.22, y + AISLE, y + EAVES - 0.3, 0, 0.25, WHITE, undefined, false);
      if (i < 9) frieze(upper, u + 0.4, (high * (i + 1)) / 9 - 0.4, y + 12.8, y + 13.9);
    }
    sweep(mesh, [f.p(c, M + s * NAVE), f.p(d, M + s * NAVE)], false, band(y + EAVES - 0.4, 0.45, 0.35), LEDGE);
    // The front of the aisle, and the half arch that props the front of the nave.
    const side = s > 0 ? wall(from, M + NAVE, from, RIGHT) : wall(from, LEFT, from, M - NAVE);
    const aisle = side.length;
    recess(side, 0, aisle, y, y + AISLE, { w: Math.min(2.5, aisle - 0.8), head: y + 4.9, depth: 0.3 });
    whiteDoor(side, aisle / 2, y, 1.5, 3, -0.3);
    for (const u of [0.75, aisle - 0.75]) {
      side.disc(u, y + 5.05, 0.32, 0.07, LEDGE);
      side.disc(u, y + 5.05, 0.15, 0.1, DARK);
    }
    sweep(mesh, s > 0 ? [f.p(from, M + NAVE), f.p(from, RIGHT)] : [f.p(from, LEFT), f.p(from, M - NAVE)], false, band(y + AISLE - 0.35, 0.4, 0.3), LEDGE);
    parapet(side, 0, side.length, y + AISLE, 0.95);
    const reach = side.length;
    for (let i = 0; i < 6; i++) {
      // Out from the wall, falling ever more steeply.
      const at = (t: number): P => [Math.sin((t * Math.PI) / 2) * reach, y + 7.4 + Math.cos((t * Math.PI) / 2) * 5];
      const [g, h] = [at(i / 6), at((i + 1) / 6)];
      if (s > 0) side.rake(g[0], g[1], h[0], h[1], 0.6, -1, -0.3, WHITE);
      else side.rake(reach - h[0], h[1], reach - g[0], g[1], 0.6, -1, -0.3, WHITE);
    }
    pinnacle(site, f.p(from + 0.5, n - s * 0.4), y, 0.95, 8.6, 2.6, f.u);
  }

  // Lower and upper round ends.
  const low = bow(f, 6.7);
  const lower: Ring = [f.p(to, M + 6.7), ...low, f.p(to, M - 6.7)];
  for (let i = 0; i + 1 < lower.length; i++) {
    const face = new Face(site, lower[i]!, lower[i + 1]!);
    face.bay(0, face.length, y, y + AISLE - 0.3, WHITE, lancet(1.25, y + 0.9, y + 4, { fill: 'louvres', frame: paint('#8d8f97', 'plain', 'charcoal') }));
    parapet(face, 0, face.length, y + AISLE - 0.3, 0.9);
    if (i) pinnacle(site, lower[i]!, y, 0.7, AISLE + 1, 2, f.u);
  }
  mesh.floor(lower, y + AISLE - 0.3, LEAD);
  const high = bow(f, NAVE);
  const top = y + 18.3;
  for (let i = 0; i < 5; i++) {
    const [p, q] = [high[i]!, high[i + 1]!];
    const face = new Face(site, p, q);
    const l = face.length;
    face.bay(0, l, y + AISLE - 0.3, y + EAVES, WHITE, lancet(1.25, y + 7, y + 11.9));
    frieze(face, 0.35, l - 0.35, y + 12.8, y + 13.9);
    for (const u of [0.18, l - 0.18]) face.box(u - 0.18, u + 0.18, y + AISLE, y + EAVES - 0.3, 0, 0.22, WHITE, undefined, false);
    const far = (r: P): V3 => [r[0] + (r[0] - f.p(ROUND, M)[0]) * 0.09, y + EAVES, r[1] + (r[1] - f.p(ROUND, M)[1]) * 0.09];
    slope(mesh, [far(p), far(q), [f.p(ROUND, M)[0], top, f.p(ROUND, M)[1]]], [q[0] - p[0], q[1] - p[1]], LEAD);
  }
  sweep(mesh, high, false, band(y + EAVES - 0.4, 0.45, 0.35), LEDGE);
  pitched(site, f, [from, ROUND], [M - NAVE, M + NAVE], y + EAVES + 0.1, 3.6, LEAD, { over: 0.35, hip: [false, false], gable: WHITE, soffit: WHITE });
  // Iron cresting along the ridge, and a cross over the round end.
  for (let u = from + 0.6; u < ROUND; u += 0.9) details.box(...f.p(u, M), ...f.u, 0.3, 0.08, top, top + 0.42, FRAME);
  mesh.box(...f.p(ROUND, M), ...f.n, 0.1, 0.1, top, top + 1.3, FRAME);
  mesh.box(...f.p(ROUND, M), ...f.n, 0.7, 0.1, top + 0.8, top + 0.92, FRAME);

  front(site, f, y);
}

/** The front, with the door, the rose window, the tower and its spire. */
function front(site: Site, f: Frame, y: number): void {
  const { mesh, details } = site;
  const high = 15.4;
  const [u0, u1] = [-0.4, 4.6];
  around(site, f.rect(u0, u1, M - 4.9, M + 4.9), (face, i) => {
    const l = face.length;
    // The rectangle runs right side, back, left side, front.
    if (i === 1) return face.quad(0, l, y + 10, y + high, 0, WHITE);
    if (i !== 3) {
      face.quad(0, l, y, y + 7.6, 0, WHITE);
      face.bay(0, l, y + 7.6, y + high, WHITE, lancet(1.2, y + 8.5, y + 12.6));
    } else {
      const [a, b] = [l * 0.3, l * 0.7];
      for (const [p, q] of [[0, a], [b, l]] as const) {
        recess(face, p, q, y, y + 7.6, { w: 1.35, head: y + 4.4, depth: 1.5 }, p ? q - 1.75 : 1.75);
        face.bay(p, q, y + 7.6, y + high, WHITE, lancet(1.25, y + 8.5, y + 12.8), p ? q - 1.75 : 1.75);
        face.disc((p + q) / 2, y + 5.3, 0.45, 0.07, LEDGE);
        face.disc((p + q) / 2, y + 5.3, 0.28, 0.1, shade(WHITE, 0.6));
      }
      recess(face, a, b, y, y + 7.6, { w: 2.9, head: y + 5.7, depth: 1.5, border: 0.42 });
      whiteDoor(face, l / 2, y, 2.1, 3.2, -1.5);
      face.quad(a, b, y + 7.6, y + high, 0, WHITE);
      for (const u of [a, b]) face.box(u - 0.26, u + 0.26, y, y + high - 0.3, 0, 0.5, WHITE, undefined, false);
      rose(face, l / 2, y + 10, 1.25);
      // A gilded panel over the rose.
      face.box(l / 2 - 1.45, l / 2 + 1.45, y + 12.1, y + 13.6, 0, 0.12, LEDGE);
      face.quad(l / 2 - 1.3, l / 2 + 1.3, y + 12.25, y + 13.45, 0.15, paint('#c58a45'));
      mesh.box(...face.xz(l / 2, 0.5), face.ux, face.uz, 4.4, 1.2, y - 0.1, y + 0.02, LEAD);
    }
    for (const u of [0.45, l - 0.45]) {
      face.box(u - 0.45, u + 0.45, y, y + 7.4, 0, 0.7, WHITE, undefined, false);
      face.box(u - 0.42, u + 0.42, y + 7.4, y + high, 0, 0.4, WHITE, undefined, false);
    }
    frieze(face, 0.95, l - 0.95, y + 6.5, y + 7.2);
    parapet(face, 0, l, y + high, 0.8);
  });
  const box = f.rect(u0, u1, M - 4.9, M + 4.9);
  sweep(mesh, box, true, band(y + 7.3, 0.4, 0.3), LEDGE);
  sweep(mesh, box, true, band(y + 14, 0.3, 0.2), LEDGE);
  sweep(mesh, box, true, band(y + high - 0.3, 0.4, 0.35), LEDGE);
  mesh.floor(box, y + high, LEAD);
  for (const [u, n] of [[u0 + 0.4, M - 4.5], [u0 + 0.4, M + 4.5], [u1 - 0.4, M - 4.5], [u1 - 0.4, M + 4.5]] as const) pinnacle(site, f.p(u, n), y + high, 0.95, 2.4, 2, f.u);

  // Two stages of tower.
  const middle = 2.3;
  const square = (h: number): Ring => f.rect(middle - h, middle + h, M - h, M + h);
  const louvres = { fill: 'louvres' as const, frame: paint('#a3a5a4', 'plain', 'charcoal') };
  around(site, square(2.6), (face) => {
    face.row(0.55, face.length - 0.55, 2, y + high, y + 20.5, WHITE, lancet(1, y + 16.9, y + 19.7, louvres));
    for (const [a, b] of [[0, 0.55], [face.length - 0.55, face.length]] as const) face.box(a, b, y + high, y + 20.5, 0, 0.14, WHITE, undefined, false);
  });
  sweep(mesh, square(2.6), true, band(y + 20.2, 0.5, 0.3), LEDGE);
  mesh.floor(square(2.6), y + 20.7, LEAD);
  around(site, square(2.3), (face) => {
    face.bay(0, face.length, y + 20.6, y + 24.7, WHITE, lancet(1.15, y + 21.4, y + 23.8, louvres));
    for (const [a, b] of [[0, 0.5], [face.length - 0.5, face.length]] as const) face.box(a, b, y + 20.6, y + 24.7, 0, 0.14, WHITE, undefined, false);
  });
  sweep(mesh, square(2.3), true, band(y + 24.3, 0.6, 0.5), LEDGE);
  mesh.floor(square(2.8), y + 24.85, LEAD);
  around(site, square(2.7), (face) => parapet(face, 0, face.length, y + 24.85, 0.7));
  for (const p of square(2.5)) pinnacle(site, p, y + 24.8, 0.55, 1.3, 1.8, f.u);

  const [cx, cz] = f.p(middle, M);
  const yaw = Math.atan2(f.u[1], f.u[0]) + Math.PI / 8;
  const eight = (r: number): Ring => Array.from({ length: 8 }, (_, i): P => {
    const a = yaw - (i / 8) * Math.PI * 2;
    return [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
  });
  const spire = paint('#c9cbca');
  mesh.loft(eight(2), y + 24.85, eight(0.12), y + 35.4, spire);
  for (const [k, p] of eight(2).entries()) {
    const tip = eight(0.12)[k]!;
    details.tube([[p[0], y + 24.85, p[1]], [tip[0], y + 35.4, tip[1]]], 0.06, 4, WHITE);
  }
  mesh.turned(cx, cz, [[0.22, y + 35.2], [0.07, y + 35.6], [0.05, y + 37]], 6, FRAME);
  mesh.box(cx, cz, ...f.n, 0.95, 0.09, y + 36.2, y + 36.32, FRAME, FRAME, true);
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
  walk(site, f, y, [4.7, 8.7], [-26.8, LEFT - 0.4], [false, true, false, true]);
  walk(site, f, y, [4.7, 8.7], [RIGHT + 0.4, 23.6], [false, true, false, true]);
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
