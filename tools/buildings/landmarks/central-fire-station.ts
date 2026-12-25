/**
 * Central Fire Station on Hill Street, from street photos: red engine doors under striped
 * arches, shutters above them, a white balustrade with finials, and over the middle of the
 * main part a gable between two little domed towers. The watchtower stands behind it.
 */
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import { Face, band } from '../relief.ts';
import type { P, Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { WHITE, groundAt, paint } from './kit.ts';

const BRICK = paint('#8c5545', 'brick');
const STRIPE = paint('#94594b');
const SHADE = paint('#cfccc2');
const FOOT = paint('#8b8780');
const RED = paint('#c01f1c');
const DEEP_RED = paint('#96161a');
const SHUTTER = paint('#d3d1c9');
const LATTICE = paint('#c3a19b');
const SLATS = paint('#b3b1a9');
const GLASS = paint('#39444a', 'curtain', 'white', 5);
const DARK = paint('#33393b');
const COPPER = paint('#6f9483');
const ROOF = paint('#8d8a84');
const FLAG = paint('#c8202c');

/** Heights above the ground: the crown of the arches, the ledge, the upper windows, the cornice and the top of the balustrade. */
const CROWN = 4.1;
const LEDGE = 5;
const HEAD = 7.9;
const EAVES = 8.3;
const RAIL = 9.6;
/** Where the arches begin to curve, and how high the grey foot of the piers is. */
const SPRING = 3;
const PLINTH = 1.25;
/** The main part stands a little taller than the wing with the six doors. */
const TALLER = 0.45;
const PIER = 0.95;

interface Front {
  bays: number;
  /** Dark small-paned windows behind a balcony instead of closed shutters. */
  main?: boolean;
  /** No balustrade over the middle, where the building goes on up. */
  bare?: boolean;
}

/** A flat piece with three corners, anticlockwise seen from the front. */
function corner3({ mesh }: Face, a: V3, b: V3, c: V3, p: Paint): void {
  const i = mesh.vertex(a, [0, 0], p);
  mesh.vertex(b, [1, 0], p);
  mesh.vertex(c, [0.5, 1], p);
  mesh.triangle(i, i + 1, i + 2);
}

/** Bands of brick and white, one above the other. */
function stripes(face: Face, near: Face, u0: number, u1: number, y0: number, y1: number, d0: number, d1: number): void {
  const n = Math.max(1, Math.round((y1 - y0) / 0.4));
  // A brick pier with white bands on it. The bands are blocks of their own only from close by.
  face.post(u0, u1, y0, y1, d0, d1, STRIPE);
  for (let k = 0; k < n; k += 2) {
    const [low, high] = [y0 + ((y1 - y0) * k) / n, y0 + ((y1 - y0) * (k + 1)) / n];
    face.flat(u0, u1, low, high, d1 + 0.04, WHITE);
    near.post(u0 - 0.02, u1 + 0.02, low, high, d0, d1 + 0.05, WHITE);
  }
}

/** A white railing of little balusters between two heights. */
function balustrade(face: Face, near: Face, u0: number, u1: number, y0: number, y1: number, out: number): void {
  face.block(u0, u1, y0, y0 + 0.2, out - 0.3, out, WHITE, true);
  face.block(u0, u1, y1 - 0.2, y1, out - 0.32, out + 0.04, WHITE, true);
  const [l, back] = [face.length, new Face(near.mesh, face.b, face.a)];
  const n = Math.max(2, Math.round((u1 - u0) / 0.4));
  for (let k = 0; k < n; k++) {
    const u = u0 + ((k + 0.5) / n) * (u1 - u0);
    // Only the front and the back: from the street nobody sees how thick they are.
    face.flat(u - 0.09, u + 0.09, y0 + 0.2, y1 - 0.2, out - 0.1, WHITE);
    back.flat(l - u - 0.09, l - u + 0.09, y0 + 0.2, y1 - 0.2, 0.1 - out, WHITE);
  }
}

/** A pointed stone knob on a square foot. */
function finial(face: Face, u: number, y: number, out: number, size = 1): void {
  const [x, z] = face.spot(u, out);
  const { mesh, ux, uz } = face;
  mesh.box(x, z, ux, uz, 0.6 * size, 0.6 * size, y, y + 0.25 * size, WHITE);
  mesh.turned(x, z, [[0.2 * size, y + 0.25 * size], [0.27 * size, y + 0.5 * size], [0.02, y + 1.35 * size]], 4, WHITE);
}

/** The curve over a door: a flat arch, wider than it is high. */
function curve(u0: number, u1: number, y: number, n: number, grow = 0): (k: number) => P {
  const c = (u0 + u1) / 2;
  const [w, h] = [(u1 - u0) / 2 + grow, CROWN - SPRING + grow];
  return (k) => {
    const a = Math.PI * (1 - k / n);
    return [c + Math.cos(a) * w, y + SPRING + Math.sin(a) * h];
  };
}

/** One red folding door in its striped arch. */
function door(face: Face, near: Face, left: number, right: number, y: number, top: number): void {
  const [u0, u1] = [left + PIER / 2, right - PIER / 2];
  const n = 8;
  const [inner, outer] = [curve(u0, u1, y, n), curve(u0, u1, y, n, 0.7)];
  const deep = -0.45;
  const at = ([u, v]: P, d: number): V3 => face.at(u, v, d);
  // The wall over the curve, with one stone in brick and the next in white.
  for (let k = 0; k < n; k++) {
    const [a, b] = [inner(k), inner(k + 1)];
    const [c, d] = [outer(k), outer(k + 1)];
    face.mesh.panel(at(a, 0), at(b, 0), face.at(b[0], y + top), face.at(a[0], y + top), BRICK);
    face.mesh.panel(at(a, deep), at(b, deep), at(b, 0), at(a, 0), SHADE);
    // Two stones to a step, so that the arch reads as striped from the far side of the road.
    const [m, q] = [inner(k + 0.5), outer(k + 0.5)];
    face.mesh.panel(at(a, 0.06), at(m, 0.06), at(q, 0.06), at(c, 0.06), STRIPE);
    face.mesh.panel(at(m, 0.08), at(b, 0.08), at(d, 0.08), at(q, 0.08), WHITE);
  }
  // The sides of the opening.
  for (const [u, s] of [[u0, 1], [u1, -1]] as const) {
    const [p, q] = s > 0 ? [deep, 0] : [0, deep];
    face.mesh.panel(face.at(u, y, q), face.at(u, y, p), face.at(u, y + SPRING, p), face.at(u, y + SPRING, q), SHADE);
  }
  // The leaves: red, with dark panes in the middle and a row of small ones at the top.
  face.flat(u0, u1, y, y + SPRING, deep, RED);
  const c = (u0 + u1) / 2;
  for (let k = 0; k < n; k++) corner3(face, face.at(c, y + SPRING, deep), at(inner(k + 1), deep), at(inner(k), deep), RED);
  const leaves = 4;
  const wide = (u1 - u0) / leaves;
  for (let k = 0; k < leaves; k++) {
    const [a, b] = [u0 + k * wide, u0 + (k + 1) * wide];
    face.flat(a + 0.14, b - 0.14, y + 1.5, y + 2.35, deep + 0.02, DARK);
    const high = k === 0 || k === leaves - 1 ? 3.25 : 3.8;
    face.flat(a + 0.14, b - 0.14, y + 2.65, y + high, deep + 0.02, DARK);
    near.flat(a + 0.14, b - 0.14, y + 0.25, y + 1.25, deep + 0.02, DEEP_RED);
    near.flat((a + b) / 2 - 0.05, (a + b) / 2 + 0.05, y + 1.5, y + high, deep + 0.05, RED);
    for (let r = y + 3.05; r < y + high - 0.1; r += 0.4) near.flat(a + 0.1, b - 0.1, r, r + 0.09, deep + 0.05, RED);
    if (k) near.post(a - 0.04, a + 0.04, y, y + 3.9, deep, deep + 0.09, DEEP_RED);
  }
}

/** The upper floor of one bay: shutters with a row of small panes above, or windows behind a balcony. */
function upper(face: Face, near: Face, left: number, right: number, y: number, lift: number, main: boolean): void {
  const [u0, u1] = [left + PIER / 2, right - PIER / 2];
  const [low, head, eaves] = [y + LEDGE + lift, y + HEAD + lift, y + EAVES + lift];
  const deep = -0.12;
  face.flat(u0, u1, head, eaves, 0, WHITE);
  if (!main) {
    face.flat(u0, u1, low, head, deep, SHUTTER);
    // Slots in the parapet under the shutters.
    const slots = Math.max(4, Math.round((u1 - u0) / 0.28));
    for (let k = 0; k < slots; k++) {
      const u = u0 + ((k + 0.5) / slots) * (u1 - u0);
      near.flat(u - 0.06, u + 0.06, low + 0.25, low + 0.8, deep + 0.02, DARK);
    }
    face.block(u0, u1, low + 0.95, low + 1.07, deep, 0.04, WHITE);
    const leaves = 4;
    const wide = (u1 - u0) / leaves;
    for (let k = 0; k < leaves; k++) {
      const [a, b] = [u0 + k * wide + 0.08, u0 + (k + 1) * wide - 0.08];
      face.flat(a, b, low + 1.17, low + 2.25, deep + 0.02, SLATS);
      near.flat(a, b, low + 1.68, low + 1.76, deep + 0.05, SHUTTER);
      if (k) near.post(u0 + k * wide - 0.04, u0 + k * wide + 0.04, low + 1.07, head, deep, deep + 0.07, WHITE);
    }
    face.glass(u0 + 0.06, u1 - 0.06, low + 2.38, head - 0.06, deep + 0.03, GLASS, [4, 1]);
    return;
  }
  face.flat(u0, u1, low, head, deep, WHITE);
  const lights = Math.max(2, Math.round((u1 - u0) / 0.95));
  const wide = (u1 - u0) / lights;
  for (let k = 0; k < lights; k++) face.glass(u0 + k * wide + 0.09, u0 + (k + 1) * wide - 0.09, low + 1, head - 0.12, deep + 0.03, GLASS, [1, 3]);
}

/** A street front from pier to pier. `y` is the ground. */
function front(site: Site, a: P, b: P, y: number, { bays, main = false, bare = false }: Front): void {
  const face = new Face(site.mesh, a, b);
  const near = face.on(site.details);
  const lift = main ? TALLER : 0;
  const wide = face.length / bays;
  const [ledge, eaves] = [LEDGE + lift, EAVES + lift];
  for (let i = 0; i < bays; i++) {
    door(face, near, i * wide, (i + 1) * wide, y, ledge);
    upper(face, near, i * wide, (i + 1) * wide, y, lift, main);
  }
  for (let i = 0; i <= bays; i++) {
    const c = i * wide;
    const [u0, u1] = [Math.max(0, c - PIER / 2), Math.min(face.length, c + PIER / 2)];
    face.flat(u0, u1, y, y + eaves, 0, BRICK);
    face.block(u0 - 0.04, u1 + 0.04, y - 0.3, y + PLINTH, 0, 0.26, FOOT);
    stripes(face, near, u0, u1, y + PLINTH, y + SPRING + 0.3, 0, 0.18);
    // A bracket carries the pier of the floor above.
    face.block(u0 + 0.12, u1 - 0.12, y + ledge - 0.75, y + ledge, 0, 0.32, WHITE);
    stripes(face, near, u0, u1, y + ledge + 0.2, y + eaves - 0.15, 0, 0.18);
  }
  const l = face.length;
  const out = main ? 0.75 : 0.35;
  face.block(-0.02, l + 0.02, y + ledge - 0.1, y + ledge + 0.2, 0, out, WHITE);
  face.block(-0.1, l + 0.1, y + eaves - 0.15, y + eaves + 0.2, 0, 0.5, WHITE);
  if (main) {
    // The balcony: pink lattice at the sides, white in the middle. Drawn as panels, because thin bars shimmer when one rides past.
    const panel = bare ? SHADE : LATTICE;
    near.block(0, l, y + ledge + 0.95, y + ledge + 1.1, out - 0.18, out - 0.02, WHITE, true);
    near.flat(0, l, y + ledge + 0.2, y + ledge + 0.95, out - 0.08, panel);
    for (let i = 0; i <= bays * 2; i++) {
      const u = Math.max(0.09, Math.min(l - 0.09, (i * wide) / 2));
      near.post(u - 0.09, u + 0.09, y + ledge + 0.2, y + ledge + 0.95, out - 0.16, out - 0.04, WHITE);
    }
  }
  if (bare) return;
  for (let i = 0; i <= bays; i++) {
    const c = Math.max(0.3, Math.min(l - 0.3, i * wide));
    face.block(c - 0.3, c + 0.3, y + eaves + 0.2, y + RAIL + lift + 0.08, -0.35, 0.22, WHITE, true);
    finial(face, c, y + RAIL + lift + 0.08, -0.06);
    if (i < bays) balustrade(face, near, i * wide + 0.3, (i + 1) * wide - 0.3, y + eaves + 0.2, y + RAIL + lift, 0.12);
  }
}

/** The other sides: brick with a white band and white-framed windows. */
function plain(site: Site, a: P, b: P, y: number, top: number): void {
  const face = new Face(site.mesh, a, b);
  const near = face.on(site.details);
  const l = face.length;
  if (l < 0.3) return;
  const bays = Math.floor(l / 4.1);
  const floors: P[] = [[0, LEDGE], [LEDGE, top]];
  for (const [low, high] of floors) {
    if (!bays) {
      face.flat(0, l, y + low, y + high, 0, BRICK);
      continue;
    }
    face.storey(y + low, y + high, { bays, wide: 1.2, low: y + low + 1.1, high: y + low + 2.9, deep: 0.14, wall: BRICK, glass: GLASS, panes: [2, 4] });
    for (let i = 0; i < bays; i++) {
      const u = ((i + 0.5) * l) / bays;
      near.flat(u - 0.75, u + 0.75, y + low + 0.95, y + low + 1.1, 0.06, WHITE);
      near.flat(u - 0.75, u + 0.75, y + low + 2.9, y + low + 3.1, 0.06, WHITE);
    }
  }
  face.flat(0, l, y - 0.3, y, 0, FOOT);
  face.block(0, l, y + top - 0.35, y + top, 0, 0.16, WHITE);
}

/** A little white tower with an arch in each side, a green dome and a spike. */
function cupola(site: Site, [x, z]: P, ux: number, uz: number, y: number): void {
  const { mesh } = site;
  const box = (wide: number, low: number, high: number, p: Paint = WHITE): void => mesh.box(x, z, ux, uz, wide, wide, y + low, y + high, p, p, true);
  box(2.7, 0, 0.35);
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) mesh.box(x + ux * s * 0.88 - uz * t * 0.88, z + uz * s * 0.88 + ux * t * 0.88, ux, uz, 0.55, 0.55, y + 0.35, y + 2.2, WHITE);
  }
  box(1.1, 0.35, 2.2, SHADE);
  box(2.5, 1.95, 2.35);
  box(2.9, 2.35, 2.6);
  mesh.turned(x, z, [[1.15, y + 2.6], [1.15, y + 2.85], [1.02, y + 3.2], [0.68, y + 3.55], [0.12, y + 3.75], [0.05, y + 3.8], [0.04, y + 5.4]], 12, COPPER);
}

/** What rises over the middle of the main part: two striped towers and a gable with a half-round window between them. */
function crown(site: Site, a: P, b: P, y: number): void {
  const { mesh } = site;
  const face = new Face(mesh, a, b);
  const near = face.on(site.details);
  const l = face.length;
  const [low, high] = [y + EAVES + TALLER + 0.2, y + 14];
  const deep = -7;
  const tower = 3.1;
  // The storey itself.
  const back = new Face(mesh, face.spot(l, deep), face.spot(0, deep));
  back.flat(0, l, low, high, 0, BRICK);
  for (const [p, q] of [[face.spot(0, deep), a], [b, face.spot(l, deep)]] as const) {
    const side = new Face(mesh, p, q);
    side.flat(0, side.length, low, high, 0, BRICK);
    stripes(side, side.on(site.details), 0, side.length, low + 1.2, high - 0.7, 0, 0.05);
    side.block(0, side.length, high - 0.35, high, 0, 0.4, WHITE);
  }
  mesh.floor([a, b, face.spot(l, deep), face.spot(0, deep)], high, ROOF);
  face.flat(0, l, low, high, 0, WHITE);
  for (const from of [0, l - tower]) {
    const [u0, u1] = [from, from + tower];
    const mid = (u0 + u1) / 2;
    stripes(face, near, u0, u1, low + 1.2, high - 0.7, 0, 0.3);
    // The window: a low arch with stones that spread out like a fan.
    const stones = 9;
    const at = (k: number, r: number): V3 => {
      const t = Math.PI * (1 - k / stones);
      return face.at(mid + Math.cos(t) * r, low + 2.3 + Math.sin(t) * r * 0.75, 0.42);
    };
    for (let k = 0; k < stones; k++) mesh.panel(at(k, 0.85), at(k + 1, 0.85), at(k + 1, 1.45), at(k, 1.45), k % 2 ? WHITE : STRIPE);
    face.block(u0 + 0.25, u1 - 0.25, low + 1, low + 2.3, 0.3, 0.4, WHITE);
    for (let k = 0; k < stones; k++) corner3(face, face.at(mid, low + 2.3, 0.42), at(k + 1, 0.85), at(k, 0.85), DARK);
    face.glass(mid - 0.85, mid + 0.85, low + 1.1, low + 2.3, 0.42, GLASS, [3, 2]);
    // The balcony in front, on a heavy ledge.
    face.block(u0 - 0.15, u1 + 0.15, low - 0.15, low + 0.15, 0, 1.25, WHITE);
    face.block(u0 + 0.3, u0 + 0.7, low - 0.9, low - 0.15, 0, 0.9, WHITE);
    face.block(u1 - 0.7, u1 - 0.3, low - 0.9, low - 0.15, 0, 0.9, WHITE);
    balustrade(face, near, u0 - 0.1, u1 + 0.1, low + 0.15, low + 1.05, 1.2);
    face.block(u0 - 0.15, u1 + 0.15, high - 0.7, high - 0.45, 0, 0.45, WHITE);
    face.block(u0 - 0.25, u1 + 0.25, high - 0.3, high + 0.05, 0, 0.6, WHITE);
    cupola(site, face.spot(mid, -tower / 2 + 0.3), face.ux, face.uz, high);
  }
  // The gable between the towers, with scrolls falling to both sides.
  const c = l / 2;
  const half = l / 2 - tower;
  const line: P[] = [[-half, 0.5], [-half * 0.72, 0.75], [-half * 0.5, 1.3], [0, 1.95], [half * 0.5, 1.3], [half * 0.72, 0.75], [half, 0.5]];
  for (let k = 0; k + 1 < line.length; k++) {
    const [[p, h], [q, i]] = [line[k]!, line[k + 1]!];
    const y0 = high - 1.2;
    mesh.panel(face.at(c + p, y0, 0.12), face.at(c + q, y0, 0.12), face.at(c + q, y0 + i, 0.12), face.at(c + p, y0 + h, 0.12), WHITE);
    mesh.panel(face.at(c + p, y0 + h - 0.16, 0.34), face.at(c + q, y0 + i - 0.16, 0.34), face.at(c + q, y0 + i + 0.06, 0.34), face.at(c + p, y0 + h + 0.06, 0.34), WHITE);
    mesh.panel(face.at(c + p, y0 + h + 0.06, 0.34), face.at(c + q, y0 + i + 0.06, 0.34), face.at(c + q, y0 + i + 0.06, -0.3), face.at(c + p, y0 + h + 0.06, -0.3), WHITE);
  }
  const fan = 10;
  const round = (k: number, r: number, out: number): V3 => {
    const t = Math.PI * (1 - k / fan);
    return face.at(c + Math.cos(t) * r, low + 1.75 + Math.sin(t) * r, out);
  };
  for (let k = 0; k < fan; k++) {
    mesh.panel(round(k, 1.3, 0.2), round(k + 1, 1.3, 0.2), round(k + 1, 1.62, 0.2), round(k, 1.62, 0.2), SHADE);
    corner3(face, face.at(c, low + 1.75, 0.16), round(k + 1, 1.3, 0.16), round(k, 1.3, 0.16), DARK);
    if (k % 2) near.mesh.tube([round(k, 0.1, 0.19), round(k, 1.3, 0.19)], 0.035, 4, WHITE);
  }
  face.block(c - 1.7, c + 1.7, low + 1.5, low + 1.75, 0, 0.3, WHITE);
  // The round shield under the window.
  const [sx, sy] = [c, low + 0.85];
  for (let k = 0; k < 12; k++) {
    const p = (j: number): V3 => face.at(sx + Math.cos((j / 12) * Math.PI * 2) * 0.5, sy + Math.sin((j / 12) * Math.PI * 2) * 0.5, 0.14);
    corner3(face, face.at(sx, sy, 0.14), p(k), p(k + 1), SHADE);
  }
}

/** The lookout tower: brick, striped higher up, with a white open room on top and a flag. */
function watchtower(site: Site, [x, z]: P, ux: number, uz: number, y: number): void {
  const { mesh, details } = site;
  const box = (wide: number, low: number, high: number, p: Paint, cap = p, under = false): void => mesh.box(x, z, ux, uz, wide, wide, y + low, y + high, p, cap, under);
  const wide = 5;
  box(wide, EAVES, 17, BRICK);
  const n = 13;
  for (let k = 0; k < n; k++) {
    const [low, high] = [17 + (k * 6.5) / n, 17 + ((k + 1) * 6.5) / n];
    box(k % 2 ? wide : wide + 0.1, low, high, k % 2 ? STRIPE : WHITE);
  }
  box(wide + 0.9, 23.5, 24, WHITE, WHITE, true);
  box(3.4, 24, 27.6, SHADE);
  for (const s of [-1, 0, 1]) {
    for (const t of [-1, 0, 1]) {
      if (s || t) mesh.box(x + (ux * s - uz * t) * 1.95, z + (uz * s + ux * t) * 1.95, ux, uz, s && t ? 0.8 : 0.4, s && t ? 0.8 : 0.4, y + 24, y + 27.2, WHITE);
    }
  }
  box(4.8, 27.2, 27.7, WHITE, WHITE, true);
  box(5.4, 27.7, 28, WHITE, WHITE, true);
  box(3.4, 28, 29.1, WHITE);
  mesh.turned(x, z, [[1.5, y + 29.1], [1.4, y + 29.5], [0.9, y + 30.1], [0.1, y + 30.4]], 10, COPPER);
  details.tube([[x, y + 30.3, z], [x, y + 34.5, z]], 0.05, 5, WHITE);
  const flag = new Face(details, [x, z], [x + 1.7, z + 0.5]);
  for (const f of [flag, new Face(details, [x + 1.7, z + 0.5], [x, z])]) {
    f.flat(0, f.length, y + 33.9, y + 34.4, 0, FLAG);
    f.flat(0, f.length, y + 33.4, y + 33.9, 0, WHITE);
  }
}

/** Corners of the map outline: where the main part and its middle, and the wing with six doors, begin and end. */
const [MAIN, MIDDLE, RIGHT, WING] = [11, 13, 15, 17];

function fireStation(site: Site): void {
  const ring = site.city.outline('116_119', '4f0049cc');
  const corner = (i: number): P => ring[i]!;
  const y = groundAt(site, ...corner(WING));
  const fronts: Record<number, Front> = { [MAIN]: { bays: 2, main: true }, [MIDDLE]: { bays: 3, main: true, bare: true }, [RIGHT]: { bays: 2, main: true }, [WING]: { bays: 6 } };
  const top = EAVES + 0.2;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const made = fronts[i];
    if (made) {
      // Set back, so that the feet of the piers stay on the outline and off the footpath.
      const line = new Face(site.mesh, a, b);
      front(site, line.spot(0, -0.27), line.spot(line.length, -0.27), y, made);
    } else plain(site, a, b, y, i >= 10 && i <= 16 ? top + TALLER : top);
  });
  site.mesh.floor(ring as Ring, y + top, ROOF);
  band(site.mesh, [corner(18), corner(19), corner(20), corner(21)], y + top, y + RAIL, 0.1, WHITE, false);
  const [a, b] = [corner(MIDDLE), corner(MIDDLE + 1)];
  crown(site, a, b, y);
  const face = new Face(site.mesh, a, b);
  // Behind the middle of the main part: from two photos it stands about 16 m back from the doors.
  watchtower(site, face.spot(6.2, -14.2), face.ux, face.uz, y);
}

export default {
  models: [{ name: 'Central Fire Station', tile: '116_119', build: fireStation }],
  corrections: {
    '4f0049cc': { hide: true, why: 'Central Fire Station is modelled by hand' },
  },
} satisfies Landmark;
