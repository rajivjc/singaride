/** The two clubs that close off the Padang: the Cricket Club to the south, the Recreation Club to the north. */
import type { Site } from '../generic.ts';
import { rectangle, type P, type Ring } from '../shape.ts';
import { DIM, Face, Frame, around, band, pitched, put, shade, stone, sweep } from './civic-district/face.ts';
import type { Landmark } from './index.ts';
import { clocks, groundAt, paint } from './kit.ts';

const CREAM = stone('cream');
const WHITE = stone('white');
const CEILING = shade(WHITE, DIM.ceiling);
const TILES = paint('#a45740', 'tiles');
/** The Cricket Club's warmer cream and its near-black green shutters. */
const CLUB = paint('#dcd1b2');
const SHUTTER = paint('#2f4a3c', 'plain', 'green');
const GREEN = paint('#4b6a5a', 'plain', 'green');

/** Open verandahs, storey on storey, in front of a shaded wall with doors. */
function verandah(site: Site, a: P, b: P, y: number, floors: number[], deep: number, bays: number, arches: boolean, paintwork = CREAM): void {
  const { mesh } = site;
  const face = new Face(site, a, b);
  const l = face.length;
  const back = new Face(site, face.xz(0, -deep), face.xz(l, -deep));
  const cover = (n0: number, n1: number): Ring => [face.xz(0, n1), face.xz(l, n1), face.xz(l, n0), face.xz(0, n0)];
  for (let i = 0; i + 1 < floors.length; i++) {
    const [y0, y1] = [y + floors[i]!, y + floors[i + 1]!];
    back.row(0, l, bays, y0, y1, shade(paintwork, DIM.gallery), (k) => ({ w: 1.7, sill: y0 + 0.02, head: y0 + 2.7, fill: k % 2 ? 'louvres' : 'glass', frame: k % 2 ? GREEN : WHITE, bars: [2, 4], border: 0.12, trim: WHITE }));
    mesh.floor(cover(-deep, 0), y0 + 0.03, shade(CREAM, 0.85));
    mesh.floor(cover(-deep, 0), y1 - 0.35, CEILING, [], true);
    if (arches && i === 0) {
      face.row(0, l, bays, y0, y1, paintwork, { w: (l / bays) * 0.72, sill: y0 + 0.01, head: y1 - 0.75, arch: 'round', fill: 'none', depth: 0.45, border: 0.16, hood: 'key', trim: WHITE });
      continue;
    }
    for (let k = 0; k <= bays; k++) {
      const u = Math.min(l - 0.3, Math.max(0.3, (l * k) / bays));
      face.column(u, -0.3, y0, y1 - y0 - 0.35, 'tuscan', 'white');
      if (k < bays && i > 0) face.balustrade(u + 0.3, Math.min(l - 0.3, (l * (k + 1)) / bays) - 0.3, y0 + 0.02, 0.95, -0.3, 'white', 9);
      // Rolled bamboo blinds under the beam.
      if (k < bays) face.slab(u + 0.35, u + l / bays - 0.35, y1 - 1.25 - ((k * 7) % 3) * 0.4, y1 - 0.4, -0.35, 0.07, paint('#4f6b57'), site.details);
    }
    face.box(0, l, y1 - 0.4, y1, -0.6, 0.12, WHITE);
  }
}

function cricketClub(site: Site): void {
  const { mesh } = site;
  // Facing the pitch.
  const f = new Frame([134.3, 35.8], [111.7, 24.3]);
  const g = (u: number, n: number): P => f.p(u + 25.4, n);
  const h = new Frame(g(0, 0), g(10, 0));
  const y = groundAt(site, ...h.p(-40, -20));
  const F = [0, 4.6, 9];
  const wall = (face: Face): void => {
    const bays = Math.max(1, Math.round(face.length / 3.6));
    face.row(0, face.length, bays, y, y + 4.6, CLUB, { w: 1.4, sill: y + 0.9, head: y + 3.5, fill: 'louvres', frame: SHUTTER, border: 0.14, hood: 'triangle', ledge: true, trim: WHITE });
    face.row(0, face.length, bays, y + 4.6, y + 9, CLUB, { w: 1.4, sill: y + 5.5, head: y + 7.9, fill: 'louvres', frame: SHUTTER, border: 0.14, ledge: true, trim: WHITE });
    // Brackets under the eaves.
    face.dentils(0, face.length, y + 8.35, 0.24, 0.42, 1.6, WHITE);
  };
  // Two wings of 1922 with the pavilion of 1884 between them.
  const wing = (u0: number, u1: number, n0: number, n1: number): void => {
    const ring = h.rect(u0, u1, n0, n1);
    verandah(site, ring[0]!, ring[1]!, y, F, 3, 5, true, CLUB);
    for (const i of [1, 2, 3]) wall(new Face(site, ring[i]!, ring[(i + 1) % 4]!));
    sweep(mesh, ring, true, band(y + 4.45, 0.35, 0.2), WHITE);
    sweep(mesh, ring, true, band(y + 8.8, 0.5, 0.35), WHITE);
    pitched(site, h, [u0, u1], [n0, n1], y + 9.2, 5.2, TILES, { over: 1, soffit: WHITE });
    // A gable in the middle of the front.
    const m = (u0 + u1) / 2;
    const gable = new Face(site, h.p(m - 3.6, n1 + 0.5), h.p(m + 3.6, n1 + 0.5));
    pitched(site, h, [m - 3.6, m + 3.6], [n1 - 8, n1 + 0.5], y + 9.2, 3.1, TILES, { over: 0.5, hip: [true, false], gable: CLUB, soffit: WHITE });
    gable.bay(2.4, 4.8, y + 9.4, y + 11.2, CLUB, { w: 1.1, sill: y + 9.7, head: y + 11, arch: 'round', fill: 'louvres', frame: GREEN, border: 0.12, trim: WHITE });
    put(site, 'finial', 'white', ...(gable.at(3.6, y + 12.2, 0.2) as [number, number, number]), 0, 1.3);
  };
  wing(-24, 1.5, -18, -0.5);
  wing(-79, -55, -21, -3);
  const mid = h.rect(-55, -24, -31, -9);
  verandah(site, mid[0]!, mid[1]!, y, F, 3.6, 8, false, CLUB);
  for (const i of [1, 2, 3]) wall(new Face(site, mid[i]!, mid[(i + 1) % 4]!));
  sweep(mesh, mid, true, band(y + 8.8, 0.5, 0.35), WHITE);
  pitched(site, h, [-55, -24], [-31, -9], y + 9.2, 7, TILES, { over: 1.2, soffit: WHITE });
  // The clock turret on the ridge.
  const [cx, cz] = h.p(-39.5, -20);
  mesh.box(cx, cz, ...h.u, 3, 3, y + 14.6, y + 19.2, CLUB, WHITE);
  sweep(mesh, h.rect(-41, -38, -21.5, -18.5), true, band(y + 18.9, 0.4, 0.3), WHITE);
  clocks(mesh, cx, cz, ...h.u, 1.5, y + 17.6, 0.85);
  mesh.pyramid(h.rect(-41.5, -37.5, -22, -18), y + 19.3, [cx, y + 22.4, cz], TILES);
  mesh.turned(cx, cz, [[0.06, y + 22.2], [0.03, y + 24.6]], 5, WHITE);
  // The carriage porch on the road side: wide arches with a balcony on top.
  // It keeps 2 m clear of the service road that cuts past its corner.
  const porch = h.rect(-46.5, -37.5, -36.6, -31);
  around(site, porch, (face, i) => {
    if (i === 0) return;
    const l = face.length;
    face.bay(0, l, y, y + 4.3, CLUB, { w: l * 0.52, sill: y + 0.01, head: y + 3.7, arch: 'round', fill: 'none', depth: 0.6, border: 0.2, hood: 'key', courses: 0.6, trim: WHITE });
    for (const u of [0.45, 1.25, l - 1.25, l - 0.45]) face.column(u, 0.3, y + 0.5, 3.8, 'tuscan', 'white');
    for (const u of [0.85, l - 0.85]) {
      face.box(u - 0.85, u + 0.85, y, y + 0.5, 0, 0.6, WHITE);
      face.box(u - 0.85, u + 0.85, y + 4.3, y + 4.75, 0, 0.6, WHITE);
    }
    face.box(0, 0.6, y + 4.7, y + 5.9, -0.6, 0.05, WHITE);
    face.balustrade(0.6, l - 0.6, y + 4.75, 0.95, -0.25, 'white', 9);
  });
  sweep(mesh, porch, true, band(y + 4.3, 0.45, 0.25), WHITE);
  mesh.floor(porch, y + 4.2, CEILING, [], true);
  mesh.floor(porch, y + 4.75, shade(CLUB, 0.85));
  // The terrace where members watch the game, under a long green awning.
  const terrace = new Face(site, h.p(-53, -0.5), h.p(-25, -0.5));
  const l = terrace.length;
  mesh.floor(h.rect(-53, -25, -9, -0.5), y + 0.12, paint('#a9836c', 'brick'));
  terrace.quad(0, l, y, y + 0.12, 0, paint('#8f7060'));
  for (let i = 0; i <= 7; i++) {
    const [x, z] = terrace.xz((l * i) / 7, -1.2);
    mesh.turned(x, z, [[0.07, y], [0.06, y + 3.1]], 6, WHITE);
    site.blockers.circles.push([x, z, 0.08, y, y + 3]);
  }
  mesh.panel(terrace.at(0, y + 3, -0.6), terrace.at(l, y + 3, -0.6), terrace.at(l, y + 4.2, -8.4), terrace.at(0, y + 4.2, -8.4), GREEN);
  mesh.panel(terrace.at(l, y + 2.98, -0.6), terrace.at(0, y + 2.98, -0.6), terrace.at(0, y + 4.18, -8.4), terrace.at(l, y + 4.18, -8.4), shade(GREEN, 0.7));
  terrace.quad(0, l, y + 2.7, y + 3, -0.6, WHITE);
  for (let i = 0; i < 6; i++) table(site, ...terrace.xz((l * (i + 0.5)) / 6, -3.6), y + 0.12);
}

/** A round table with four chairs. */
function table(site: Site, x: number, z: number, y: number): void {
  const { details, blockers } = site;
  // Chairs and all, since details do not stop the bike by themselves.
  blockers.circles.push([x, z, 1.25, y, y + 0.9]);
  const cane = paint('#7b5a3d');
  details.turned(x, z, [[0.25, y], [0.04, y + 0.06], [0.04, y + 0.7], [0.48, y + 0.71], [0.48, y + 0.75], [0, y + 0.76]], 12, WHITE);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + 0.5;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    details.box(x + c * 0.85, z + s * 0.85, c, s, 0.45, 0.45, y + 0.38, y + 0.45, cane, cane, true);
    details.box(x + c * 1.06, z + s * 1.06, c, s, 0.05, 0.45, y + 0.45, y + 0.88, cane);
    for (const [u, v] of [[-0.2, -0.2], [0.2, -0.2], [0.2, 0.2], [-0.2, 0.2]] as const) details.box(x + c * (0.85 + u) - s * v, z + s * (0.85 + u) + c * v, c, s, 0.04, 0.04, y, y + 0.38, cane);
  }
}

const PALE = paint('#a6aaaa');
const PIER = paint('#c6c9c7');
const BROWN = paint('#9c8375');
const BROWN_DARK = paint('#7d685c');
const TEAL = paint('#2f6f69');
const SLATE = paint('#7d8489', 'tiles');
const GLAZED = paint('#5d7676', 'lobby');

/** A round column of brown stone, ringed near the top. */
function drum(site: Site, x: number, z: number, y: number, high: number, r: number): void {
  site.mesh.turned(x, z, [[r * 1.35, y], [r * 1.35, y + 0.5], [r, y + 0.6], [r, y + high - 0.9], [r * 1.18, y + high - 0.85], [r * 1.18, y + high - 0.6], [r, y + high - 0.55], [r * 1.3, y + high - 0.15], [r * 1.3, y + high]], 14, BROWN);
}

/** The Recreation Club of 1997: grey wings either side of a tall glass hall on a brown stone base. */
function recreationClub(site: Site): void {
  const { mesh, details } = site;
  const f = new Frame([18.8, 214.2], [101.5, 255.5]);
  const y = groundAt(site, ...f.p(46, -10));
  const eaves = (ring: Ring, h: number): void => {
    sweep(mesh, ring, true, [[0, y + h - 0.9], [0.18, y + h - 0.9], [0.18, y + h - 0.6], [0, y + h - 0.6]], TEAL);
    sweep(mesh, ring, true, [[0, y + h - 0.1], [0.75, y + h], [0.75, y + h + 0.35], [0, y + h + 0.35]], TEAL);
  };

  // Wings: two rows of square windows, each deep in its own frame, between broad piers.
  const wing = (u0: number, u1: number, n0: number, n1: number, high: number): void => {
    const ring = f.rect(u0, u1, n0, n1);
    around(site, ring, (face) => {
      const l = face.length;
      const bays = Math.max(1, Math.round(l / 4.4));
      face.quad(0, l, y, y + 0.9, 0.08, BROWN);
      for (const [low, top] of [[0.9, 4.6], [4.6, high]] as const) {
        face.row(0, l, bays, y + low, y + top, PALE, { w: 1.9, sill: y + low + 0.8, head: y + low + 2.7, bars: [2, 2], frame: paint('#4c5f5e'), depth: 0.5, border: 0.32, trim: PIER });
      }
      for (let i = 0; i <= bays; i++) {
        const u = Math.min(l - 0.55, Math.max(0.55, (l * i) / bays));
        face.box(u - 0.55, u + 0.55, y, y + high - 0.9, 0, 0.35, PIER, undefined, false);
        face.box(u - 0.62, u + 0.62, y, y + 0.95, 0, 0.42, BROWN, details);
      }
      face.box(0, l, y + 4.4, y + 4.75, 0, 0.42, PIER);
    });
    eaves(ring, high);
    pitched(site, f, [u0, u1], [n0, n1], y + high + 0.35, 3.2, SLATE, { over: 0.85, soffit: PIER });
  };
  wing(0, 27, -19, -1, 8.6);
  wing(65.4, 92.4, -19, -1, 8.6);

  // The hall: a stone base, then a gallery of thick columns in front of tall glass.
  const [L, R, BASE, TOP] = [25, 67.4, 4.4, 11.6];
  const [back, front] = [-24, 0];
  const hall = f.rect(L, R, back, front);
  around(site, hall, (face, i) => {
    const l = face.length;
    const long = i % 2 === 0;
    const bays = long ? 7 : 3;
    face.row(0, l, bays, y, y + BASE, BROWN, (k) => (long && (i === 0 || k !== 3) ? { w: 3.4, sill: y + (k === 3 ? 0.02 : 0.9), head: y + 3.4, bars: [3, 2], frame: BROWN_DARK, depth: 0.7, courses: 1.1 } : { w: 1.6, sill: y + 1, head: y + 3, bars: [2, 2], frame: BROWN_DARK, courses: 1.1 }));
    const glass = new Face(site, face.xz(long ? 2.6 : 0, long ? -2.6 : -2.6), face.xz(long ? l - 2.6 : l, -2.6));
    glass.quad(0, glass.length, y + BASE, y + TOP, 0, GLAZED);
    const lines = Math.round(glass.length / 1.5);
    for (let k = 0; k <= lines; k++) glass.box((glass.length * k) / lines - 0.05, (glass.length * k) / lines + 0.05, y + BASE, y + TOP, 0, 0.12, TEAL, details, false);
    for (const h of [6.7, 9.2]) glass.box(0, glass.length, y + h, y + h + 0.1, 0, 0.12, TEAL, details, false);
    for (let k = long ? 0 : 1; k <= (long ? bays : bays - 1); k++) {
      const u = Math.min(l - 0.9, Math.max(0.9, (l * k) / bays));
      drum(site, ...face.xz(u, -0.95), y + BASE, TOP - BASE - 0.7, 0.6);
    }
    face.slab(0, l, y + TOP - 0.7, y + TOP, -0.95, 1.6, BROWN);
    // A low rail between the columns.
    for (const h of [0.5, 1]) face.box(1.5, l - 1.5, y + BASE + h, y + BASE + h + 0.06, -0.8, -0.74, TEAL, details);
    face.box(0, l, y + BASE - 0.45, y + BASE, 0, 0.22, BROWN_DARK);
  });
  mesh.floor(hall, y + BASE, shade(BROWN, 0.9));
  mesh.floor(hall, y + TOP - 0.1, shade(PALE, DIM.ceiling), [], true);
  eaves(hall, TOP);
  pitched(site, f, [L, R], [back, front], y + TOP + 0.35, 5, SLATE, { over: 1.1, soffit: PIER });

  // A small gable edged in blue-green stands forward on both long sides.
  const middle = (L + R) / 2;
  for (const side of [1, -1]) {
    const reach = side > 0 ? front + 2.6 : back - 2.6;
    const inner = side > 0 ? front : back;
    const at = (u: number): P => f.p(middle + side * u, reach);
    const gable = new Face(site, at(-4.4), at(4.4));
    for (const u of [0.8, 8]) drum(site, ...gable.xz(u, -0.7), y + (side > 0 ? 0.6 : 5.6), side > 0 ? TOP - 1.3 : TOP - 6.3, 0.6);
    gable.slab(0, 8.8, y + TOP - 0.7, y + TOP, -0.7, 1.4, BROWN);
    gable.triangle([0, y + TOP], [8.8, y + TOP], [4.4, y + TOP + 3.1], -0.15, PALE);
    gable.disc(4.4, y + TOP + 1.15, 0.62, -0.08, BROWN);
    gable.rake(-0.5, y + TOP - 0.1, 4.4, y + TOP + 3.3, 0.4, -0.5, 0.35, TEAL);
    gable.rake(4.4, y + TOP + 3.3, 9.3, y + TOP - 0.1, 0.4, -0.5, 0.35, TEAL);
    const [n0, n1] = side > 0 ? [inner - 7, reach] : [reach, inner + 7];
    pitched(site, f, [middle - 4.4, middle + 4.4], [n0, n1], y + TOP + 0.05, 3.2, SLATE, { over: 0.35, hip: [false, false], gable: PALE, soffit: PIER });
  }
  // Steps to the lawn.
  const lawn = new Face(site, f.p(middle - 7, front), f.p(middle + 7, front));
  lawn.steps(0, 14, y, y + 0.66, 0, 3.4, shade(BROWN, 0.95));

  // The road side has a heavy stone porch that cars drive through.
  const porch = f.rect(middle - 7.5, middle + 7.5, back - 8, back);
  around(site, porch, (face, i) => {
    if (i === 0) return;
    const l = face.length;
    const open = i === 2 ? 3 : 1;
    for (let k = 0; k <= open; k++) {
      const u = Math.min(l - 0.8, Math.max(0.8, (l * k) / open));
      face.slab(u - 0.8, u + 0.8, y, y + 4.2, -0.8, 1.6, BROWN);
      for (let h = 1; h < 4; h += 1) face.quad(u - 0.8, u + 0.8, y + h, y + h + 0.05, 0.03, BROWN_DARK, details);
    }
    face.slab(0, l, y + 4.2, y + 5.6, -0.8, 1.6, BROWN);
    face.box(0, l, y + 5.3, y + 5.6, 0, 0.25, BROWN_DARK);
  });
  mesh.floor(porch, y + 4.25, shade(BROWN, DIM.ceiling), [], true);
  mesh.floor(porch, y + 5.6, paint('#9b9690', 'roof'));
}

/** The mown square in the middle of the Padang, with a wicket at each end. */
function pitch(site: Site): void {
  const { mesh, details } = site;
  const [cx, cz] = [196.9, 211.8];
  const u: P = [0.471, -0.882];
  const y = groundAt(site, cx, cz);
  mesh.floor(rectangle(cx, cz, ...u, 10.9, 1.5), y + 0.05, paint('#b7a878'));
  for (const s of [-1, 1]) {
    const at = (along: number, across: number): P => [cx + u[0] * (s * 10.06 + along) - u[1] * across, cz + u[1] * (s * 10.06 + along) + u[0] * across];
    for (const k of [-0.11, 0, 0.11]) details.turned(...at(0, k), [[0.02, y], [0.02, y + 0.71]], 6, paint('#c9a873'));
    details.box(...at(0, 0), -u[1], u[0], 0.26, 0.03, y + 0.71, y + 0.735, paint('#c9a873'));
    details.floor(rectangle(...at(-s * 1.22, 0), -u[1], u[0], 1.8, 0.03), y + 0.1, WHITE);
    details.floor(rectangle(...at(0, 0), -u[1], u[0], 1.32, 0.03), y + 0.1, WHITE);
  }
}

export default {
  models: [
    { name: 'Singapore Cricket Club', tile: '117_117', build: cricketClub },
    { name: 'Singapore Recreation Club', tile: '118_119', build: recreationClub },
    { name: 'Cricket pitch', tile: '117_118', build: pitch },
  ],
  corrections: {
    a659e8c4: { hide: true, why: 'The Cricket Club is modelled by hand' },
    '447ef084': { hide: true, why: "The Cricket Club's terrace, part of its model" },
    e66e7807: { hide: true, why: 'A lawn at the Cricket Club, not a building' },
    aa42b73f: { hide: true, why: 'A lawn at the Cricket Club, not a building' },
    '279d12ea': { hide: true, why: 'A lawn at the Cricket Club, not a building' },
    '39e17730': { hide: true, why: 'A lawn at the Cricket Club, not a building' },
    ce3a5e1e: { hide: true, why: 'The cricket square on the Padang, not a building' },
    '784c0310': { hide: true, why: 'Practice ground on the Padang, not a building' },
    '35a35fd2': { hide: true, why: 'Seating on the Padang, mapped 1 m high' },
    '42bd0048': { hide: true, why: 'Seating on the Padang, mapped 1 m high' },
    '5b9749b5': { hide: true, why: 'Seating on the Padang, mapped 1 m high' },
    c7d74e3d: { hide: true, why: 'Seating on the Padang, mapped 1 m high' },
    '8168b946': { hide: true, why: 'Seating on the Padang, mapped 1 m high' },
    '6691d907': { hide: true, why: 'Beside the Padang, mapped 1 m high' },
    '76eaebae': { hide: true, why: 'Beside the Padang, mapped 1 m high' },
    '02a01b6a': { hide: true, why: 'Beside the Padang, mapped 1 m high' },
    '88802073': { hide: true, why: 'Beside the Padang, mapped 1 m high' },
    a9c8e5bb: { hide: true, why: 'Beside the Padang, mapped 1 m high' },
    b3d92a68: { hide: true, why: 'Beside the Padang, mapped 1 m high' },
    d518b11e: { hide: true, why: 'The Recreation Club is modelled by hand' },
  },
} satisfies Landmark;
