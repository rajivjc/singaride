/**
 * Cathedral of the Good Shepherd: a cross of plastered walls under one long tiled roof, with a
 * columned porch and a gable at the end of every arm, a small porch on both sides of the nave,
 * and a tower with an eight-sided top and a spire over the end by Victoria Street.
 *
 * Measured from seven photos on Wikimedia Commons, with the mapped outline as the scale. They agree
 * to about 0.3 m, and to about 1 m for the spire. White and cream as since the repairs of 2016.
 * Both long sides are drawn alike, and the porch by Victoria Street is mostly behind trees in the photos.
 */
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import type { P, Ring } from '../shape.ts';
import { Face, Frame, shade, slope, sweep, type Opening } from './civic-district/face.ts';
import type { Landmark } from './index.ts';
import { ball, groundAt, lit, paint } from './kit.ts';

const WALL = paint('#d9cfb8');
const TRIM = paint('#ece9e2');
const TILES = paint('#9c4d35', 'tiles');
const RIDGE = paint('#d8c9b8');
const GLASS = lit(paint('#4d5852'));
const PANE = lit(paint('#5e7a67'));
const SLAT = paint('#a3a798');
const LEAF = paint('#e3dfd3');
const DARK = paint('#3b3732');
const STEP = paint('#c9c3b7');
const FLOOR = paint('#b9b2a5');
const IRON = paint('#4a4541');

/** Half the width of nave and arms, and how far each arm reaches, from the middle of the west front. */
const W = 8.98;
const [FRONT, BACK] = [-0.54, -60.96];
const [ARM0, ARM1, REACH] = [-36.24, -51.06, 17.54];
const [PORCH0, PORCH1, PORCH] = [-19.4, -24.96, 13.53];
/** Heights: the floor, the beam, the frieze, and the cornice with the eaves. */
const [FLOOR_Y, HEAD, FRIEZE, CORNICE, EAVES] = [0.5, 6.97, 7.42, 8.08, 8.55];
const OUT = 0.75;
const RIDGE_Y = 14.35;
const SLOPE = (RIDGE_Y - EAVES) / (W + OUT);
const SPIRE = -56.43;

interface Work {
  site: Site;
  f: Frame;
  y: number;
  fine: boolean;
}

const at3 = ([x, z]: P, y: number): V3 => [x, y, z];

function column({ site, y, fine }: Work, f: Frame, u: number, n: number, low: number): void {
  const { mesh } = site;
  const [x, z] = f.p(u, n);
  const [a, b] = [y + low, y + HEAD];
  mesh.box(x, z, f.u[0], f.u[1], 1.12, 1.12, a - 0.1, a + 0.3, TRIM, TRIM, true);
  const base: P[] = fine ? [[0.53, 0.3], [0.57, 0.38], [0.53, 0.47], [0.47, 0.5]] : [[0.55, 0.3], [0.46, 0.5]];
  const cap: P[] = fine ? [[0.36, 0.72], [0.4, 0.69], [0.4, 0.64], [0.36, 0.61], [0.36, 0.42], [0.41, 0.38], [0.5, 0.22]] : [[0.36, 0.42], [0.5, 0.2]];
  mesh.turned(x, z, [...base.map(([r, h]): P => [r, a + h]), [0.44, a + 0.6], [0.43, a + 2.6], ...cap.map(([r, h]): P => [r, b - h])], fine ? 20 : 8, TRIM);
  mesh.box(x, z, f.u[0], f.u[1], 1.06, 1.06, b - 0.2, b, TRIM, TRIM, true);
}

/** A square pillar, or a flat one against a wall, with the same foot and head. */
function pier({ site, y, fine }: Work, f: Frame, u: number, n: number, long: number, deep: number, low = 0.1): void {
  const [x, z] = f.p(u, n);
  const { mesh, details } = site;
  const box = (more: number, a: number, b: number, into = details): void => into.box(x, z, f.u[0], f.u[1], long + more, deep + more, y + a, y + b, TRIM, TRIM, true);
  mesh.box(x, z, f.u[0], f.u[1], long, deep, y + low, y + HEAD - 0.1, TRIM);
  box(0.2, low - 0.1, low + 0.4, mesh);
  if (fine) box(0.1, low + 0.4, low + 0.52);
  if (fine) box(0.08, HEAD - 0.72, HEAD - 0.63);
  if (fine) box(0.12, HEAD - 0.4, HEAD - 0.22);
  box(0.26, HEAD - 0.22, HEAD, mesh);
}

/** A tall round-headed window: a fan above a pale bar, panes, and rows of glass slats below. */
function lights({ site, fine }: Work, face: Face, m: number, w: number, low: number, high: number, n: number, open = 0.6): void {
  const { details } = site;
  const r = w / 2;
  const spring = high - r;
  const bar = (u0: number, u1: number, a: number, b: number): void => face.quad(u0, u1, a, b, n + 0.05, LEAF, details);
  face.quad(m - r, m + r, spring - 0.09, spring + 0.05, n + 0.07, LEAF, details);
  const sash = low + (spring - low) * open;
  face.quad(m - r, m + r, sash, spring - 0.09, n + 0.02, PANE, details);
  bar(m - r, m - r + 0.07, low, spring);
  bar(m + r - 0.07, m + r, low, spring);
  bar(m - 0.03, m + 0.03, sash, spring);
  const rows = 3;
  for (let i = 0; i < rows; i++) bar(m - r, m + r, sash + ((spring - sash) * i) / rows, sash + ((spring - sash) * i) / rows + 0.05);
  const slats = fine ? Math.round((sash - low) / 0.24) : 4;
  for (let i = 0; i < slats; i++) {
    const h = low + ((sash - low) * i) / slats;
    if (!fine) bar(m - r, m + r, h, h + 0.05);
    else details.panel(face.at(m - r, h, n + 0.16), face.at(m + r, h, n + 0.16), face.at(m + r, h + 0.13, n + 0.04), face.at(m - r, h + 0.13, n + 0.04), SLAT);
  }
  // Rays of the fan.
  for (const t of fine ? [30, 60, 90, 120, 150] : [90]) {
    const [c, s] = [Math.cos((t * Math.PI) / 180), Math.sin((t * Math.PI) / 180)];
    const [a, b] = [0.12, r];
    const k = 0.022;
    details.panel(...([[a, -k], [b, -k], [b, k], [a, k]] as P[]).map(([d, e]): V3 => face.at(m + c * d + s * e, spring + s * d - c * e, n + 0.05)) as [V3, V3, V3, V3], LEAF);
  }
}

const arched = (w: number, sill: number, head: number, more: Partial<Opening> = {}): Opening => ({ w, sill, head, arch: 'round', depth: 0.3, fill: 'none', border: 0.4, trim: TRIM, ...more });

/** Wall from the ground to the beam, with one tall window in it. */
function windowBay(work: Work, face: Face, from: number, to: number, m: number): void {
  const { y } = work;
  const [w, sill, head] = [1.62, y + 1.42, y + 6];
  face.bay(from, to, y, y + HEAD + 0.02, WALL, arched(w, sill, head), m);
  pane(face, m, w, sill, head, -0.28, GLASS);
  lights(work, face, m, w, sill, head, -0.28);
  face.box(m - w / 2 - 0.46, m + w / 2 + 0.46, sill - 0.42, sill, 0, 0.14, TRIM);
}

/** Fills a round-headed hole. */
function pane(face: Face, m: number, w: number, low: number, high: number, n: number, p: Paint): void {
  const r = w / 2;
  const spring = high - r;
  face.quad(m - r, m + r, low, spring, n, p);
  for (let i = 0; i < 8; i++) {
    const [a, b] = [Math.PI * (1 - i / 8), Math.PI * (1 - (i + 1) / 8)];
    face.triangle([m, spring], [m + Math.cos(b) * r, spring + Math.sin(b) * r], [m + Math.cos(a) * r, spring + Math.sin(a) * r], n, p);
  }
}

/** Double doors of six panels. */
function leaves({ site, fine }: Work, face: Face, m: number, w: number, low: number, high: number, n: number): void {
  const { mesh, details } = site;
  face.quad(m - w / 2, m + w / 2, low, high, n, LEAF, mesh);
  face.quad(m - 0.02, m + 0.02, low, high, n + 0.02, shade(LEAF, 0.55), details);
  if (!fine) return;
  for (const s of [-1, 1]) for (const [a, b] of [[0.05, 0.27], [0.32, 0.58], [0.63, 0.95]] as P[]) {
    const [l, r] = [m + s * w * 0.25 - w * 0.17, m + s * w * 0.25 + w * 0.17];
    face.quad(l, r, low + (high - low) * a, low + (high - low) * b, n + 0.015, shade(LEAF, 0.84), details);
    face.quad(l + 0.05, r - 0.05, low + (high - low) * a + 0.05, low + (high - low) * b - 0.05, n + 0.03, LEAF, details);
  }
}

/** Gable over a beam: a set-back field with a ringed eye, and mouldings along the slopes. */
function gable({ site, y, fine }: Work, face: Face, half: number, peak: number): void {
  const m = face.length / 2;
  const [low, top] = [y + EAVES, y + peak];
  const slant = (top - low) / (half + OUT);
  const h = half + OUT;
  face.triangle([m - h + 0.2, low - 0.05], [m + h - 0.2, low - 0.05], [m, top - 0.15], 0.02, WALL);
  for (const [thick, down, n] of [[0.16, 0.16, OUT], [0.14, 0.3, OUT * 0.72], [0.12, 0.42, OUT * 0.4], [0.16, 0.62, 0.14]] as const) {
    if (!fine && n === OUT * 0.4) continue;
    const into = n === OUT ? site.mesh : site.details;
    face.rake(m - h, low - down + 0.16, m, top - down, thick, -0.3, n, TRIM, into);
    face.rake(m, top - down, m + h, low - down + 0.16, thick, -0.3, n, TRIM, into);
  }
  // The eye sits a little below the middle of the field.
  const [r, c] = [half > 5 ? 0.42 : 0.3, low + slant * h * 0.42];
  const count = fine ? 20 : 10;
  for (let i = 0; i < count; i++) {
    const [a, b] = [(i / count) * Math.PI * 2, ((i + 1) / count) * Math.PI * 2];
    const p = (t: number, d: number, n: number): V3 => face.at(m + Math.cos(t) * d, c + Math.sin(t) * d, n);
    const [r1, r2] = [r * 1.35, r * 1.75];
    site.details.panel(p(a, r, 0.12), p(a, r2, 0.12), p(b, r2, 0.12), p(b, r, 0.12), TRIM);
    site.details.panel(p(a, r2, 0.12), p(a, r2, 0.02), p(b, r2, 0.02), p(b, r2, 0.12), shade(TRIM, 0.85));
    if (fine) site.details.panel(p(a, r1 - 0.03, 0.13), p(a, r1, 0.13), p(b, r1, 0.13), p(b, r1 - 0.03, 0.13), shade(TRIM, 0.75));
    face.triangle([m, c], [m + Math.cos(a) * r, c + Math.sin(a) * r], [m + Math.cos(b) * r, c + Math.sin(b) * r], 0.05, half > 5 ? shade(WALL, 0.85) : DARK, site.details);
  }
}

/** Groups of three upright grooves along a frieze. */
function grooves({ site, y }: Work, face: Face, count: number): void {
  const l = face.length;
  for (let i = 0; i < count; i++) {
    const m = 0.42 + ((l - 0.84) * i) / (count - 1);
    face.quad(m - 0.26, m + 0.26, y + FRIEZE + 0.05, y + CORNICE - 0.02, 0.05, TRIM, site.details);
    for (const d of [-0.16, 0, 0.16]) face.quad(m + d - 0.028, m + d + 0.028, y + FRIEZE + 0.08, y + CORNICE - 0.1, 0.065, shade(TRIM, 0.55), site.details);
  }
}

/** Two slopes of tiles behind a gable that run into the roof of the nave, with a pale band at the gable. */
function armRoof({ site, y }: Work, f: Frame, half: number, peak: number, deep: number): void {
  const { mesh } = site;
  const h = half + OUT;
  // Where the ridge meets the nave: the slope of the nave is as high there.
  const meet = W + OUT - (peak - EAVES) / SLOPE;
  const end = -(deep - meet + W);
  const eave = OUT;
  for (const s of [-1, 1]) {
    const line = (n: number, k: number): V3 => at3(f.p(s * h * (1 - k), n), y + EAVES + (peak - EAVES) * k);
    const points = [line(eave, 0), line(-deep + OUT, 0), line(end, 1), line(eave, 1)];
    slope(mesh, s > 0 ? points : points.reverse(), f.n, TILES);
    rib(site, f, s, h, peak, y, eave, 1.35);
  }
}

/** A raised band across the roof, on one side of the ridge. */
function rib(site: Site, f: Frame, s: number, h: number, peak: number, y: number, n: number, wide: number, thick = 0.13): void {
  const p = (k: number, m: number, up: number): V3 => at3(f.p(s * h * (1 - k), m), y + EAVES + (peak - EAVES) * k + up);
  const into = site.mesh;
  const top: [V3, V3, V3, V3] = [p(0, n, thick), p(0, n - wide, thick), p(1, n - wide, thick), p(1, n, thick)];
  const back: [V3, V3, V3, V3] = [p(0, n - wide, 0), p(1, n - wide, 0), p(1, n - wide, thick), p(0, n - wide, thick)];
  const front: [V3, V3, V3, V3] = [p(1, n, -0.02), p(0, n, -0.02), p(0, n, thick), p(1, n, thick)];
  const low: [V3, V3, V3, V3] = [p(0, n - wide, -0.02), p(0, n - wide, thick), p(0, n, thick), p(0, n, -0.02)];
  for (const q of [top, back, front, low]) into.panel(...(s > 0 ? q : [...q].reverse() as typeof q), RIDGE);
}

/** Cross on a gable. */
function cross({ site, y }: Work, f: Frame, n: number, foot: number, tall: number): void {
  const [x, z] = f.p(0, n);
  const box = (wide: number, a: number, b: number): void => site.mesh.box(x, z, f.u[0], f.u[1], wide, 0.2, y + a, y + b, TRIM, TRIM, true);
  box(0.6, foot - 0.4, foot + 0.12);
  box(0.24, foot + 0.12, foot + tall);
  box(tall * 0.62, foot + tall * 0.58, foot + tall * 0.58 + 0.24);
}

/** The columned porch across the west front. Cars drive through it, and steps lead up at the back. */
function westPorch(work: Work, f: Frame): void {
  const { site, y, fine } = work;
  const { mesh, details } = site;
  const back = -7.86;
  for (const s of [-1, 1]) {
    pier(work, f, s * (W - 0.48), -0.48, 0.92, 0.92);
    for (const u of [7.1, 3.42, 2.08]) column(work, f, s * u, -0.52, 0.1);
    pier(work, f, s * (W - 0.44), back + 0.5, 0.92, 1, FLOOR_Y);
    pier(work, f, s * 2.75, back + 0.1, 0.62, 0.3, FLOOR_Y);
  }
  const wall = new Face(site, f.p(-W, back), f.p(W, back));
  // Three doors: the middle one under a niche, the others under windows.
  for (const i of [-1, 0, 1]) {
    const m = W + i * 5.45;
    const [a, b] = [i < 0 ? 0 : W + i * 2.75 - (i > 0 ? 0 : 2.75), i > 0 ? W * 2 : W + (i < 0 ? -2.75 : 2.75)];
    const [low, mid] = [y + FLOOR_Y, y + 4.02];
    wall.bay(a, b, low, mid, WALL, { w: 1.7, sill: low, head: y + 3.35, arch: 'flat', depth: 0.3, fill: 'dark', border: 0.28, trim: TRIM }, m);
    if (i) leaves(work, wall, m, 1.7, low, y + 3.35, -0.26);
    else for (const s of [-1, 1]) wall.quad(m + s * 1.2 - 0.36, m + s * 1.2 + 0.36, low, y + 3.3, 0.14, LEAF, details);
    wall.box(m - 1.25, m + 1.25, y + 3.63, y + 3.76, 0, 0.18, TRIM, details);
    const [w, sill, head] = [1.5, y + 4.2, y + 6.35];
    wall.bay(a, b, mid, y + HEAD, WALL, arched(w, sill, head, { depth: i ? 0.2 : 0.45, border: 0.3 }), m);
    pane(wall, m, w, sill, head, i ? -0.18 : -0.42, i ? GLASS : TRIM);
    if (i) lights(work, wall, m, w, sill, head, -0.18, 0.02);
  }
  wall.box(0, W * 2, y + 3.98, y + 4.12, 0, 0.1, TRIM, details);
  const stage = new Face(site, f.p(-W + 0.1, back), f.p(W - 0.1, back));
  mesh.floor(f.rect(-W + 0.1, W - 0.1, back, back + 1.3), y + FLOOR_Y, FLOOR);
  stage.steps(0, stage.length, y, y + FLOOR_Y, 1.3, 2.2, STEP);
  mesh.floor(f.rect(-W, W, back, -0.2), y + HEAD + 0.02, shade(LEAF, 0.72), [], true);
  const beam = new Face(site, f.p(W, -0.96), f.p(-W, -0.96));
  beam.quad(0, W * 2, y + HEAD - 0.01, y + HEAD + 0.03, 0, TRIM);
  const face = new Face(site, f.p(-W, 0), f.p(W, 0));
  gable(work, face, W, RIDGE_Y);
  if (fine) grooves(work, face, 13);
  cross(work, f, OUT - 0.4, RIDGE_Y + 0.2, 1.45);
}

/** The shallow porch of an arm, on a floor four steps up. `inner` holds the wall behind it. */
function armPorch(work: Work, f: Frame, half: number, us: number[], deep: number, steps: boolean): void {
  const { site, y, fine } = work;
  const { mesh } = site;
  for (const s of [-1, 1]) {
    pier(work, f, s * (half - 0.48), -0.48, 0.92, 0.92, FLOOR_Y);
    for (const u of us) column(work, f, s * u, -0.52, FLOOR_Y);
    pier(work, f, s * (half - 0.44), -deep + 0.35, 0.92, 1, FLOOR_Y);
  }
  const wall = new Face(site, f.p(-half, -deep), f.p(half, -deep));
  const l = wall.length;
  const m = l / 2;
  const [low, mid] = [y + FLOOR_Y, y + 4.02];
  const gap = us[1]! + 1.35;
  // A doorway with a plain window over it, between two tall windows.
  wall.bay(m - 1.7, m + 1.7, low, mid, WALL, { w: 1.6, sill: low, head: y + 3.4, arch: 'flat', depth: 0.3, fill: 'none', border: 0.26, trim: TRIM }, m);
  leaves(work, wall, m, 1.6, low, y + 3.4, -0.28);
  wall.bay(m - 1.7, m + 1.7, mid, y + HEAD, WALL, { w: 1.2, sill: y + 4.35, head: y + 5.9, arch: 'flat', depth: 0.25, fill: 'dark', border: 0.24, trim: TRIM }, m);
  for (const s of [-1, 1]) {
    const [a, b] = s < 0 ? [0, m - 1.7] : [m + 1.7, l];
    windowBay(work, wall, a, b, m + s * gap);
  }
  mesh.floor(f.rect(-half, half, -deep, 0.1), y + FLOOR_Y, FLOOR);
  mesh.floor(f.rect(-half, half, -deep, -0.2), y + HEAD + 0.02, shade(LEAF, 0.72), [], true);
  const face = new Face(site, f.p(-half, 0), f.p(half, 0));
  if (steps) face.steps(0, l, y, y + FLOOR_Y, 0.1, 1.45, STEP);
  else face.quad(0, l, y - 0.3, y + FLOOR_Y, 0.1, TRIM);
  for (const s of [-1, 1]) {
    const e = s > 0 ? new Face(site, f.p(half, 0.1), f.p(half, -deep)) : new Face(site, f.p(-half, -deep), f.p(-half, 0.1));
    e.quad(0, e.length, y - 0.3, y + FLOOR_Y, 0.02, TRIM);
  }
  if (fine) grooves(work, face, Math.round(half * 1.45));
}

/** The small porch on a side of the nave: two pillars and one arched doorway. */
function sideDoor(work: Work, f: Frame, half: number, deep: number): void {
  const { site, y, fine } = work;
  const { mesh, details } = site;
  for (const s of [-1, 1]) {
    pier(work, f, s * (half - 0.45), -0.45, 0.9, 0.9);
    pier(work, f, s * (half - 0.38), -deep + 0.08, 0.76, 0.32);
  }
  const wall = new Face(site, f.p(-half, -deep), f.p(half, -deep));
  const m = half;
  const low = y + FLOOR_Y;
  const [w, head] = [1.42, y + 5.25];
  wall.bay(0, half * 2, y, y + HEAD, WALL, arched(w, low, head, { border: 0.36 }), m);
  const spring = head - w / 2;
  leaves(work, wall, m, w, low, spring - 0.1, -0.28);
  pane(wall, m, w, spring - 0.1, head, -0.29, GLASS);
  wall.quad(m - w / 2, m + w / 2, spring - 0.12, spring, -0.2, TRIM, details);
  if (fine) for (let i = 1; i < 6; i++) {
    const t = (i / 6) * Math.PI;
    const [c, s] = [Math.cos(t), Math.sin(t)];
    details.panel(...([[0.1, -0.02], [w / 2, -0.02], [w / 2, 0.02], [0.1, 0.02]] as P[]).map(([d, e]): V3 => wall.at(m + c * d + s * e, spring + s * d - c * e, -0.24)) as [V3, V3, V3, V3], LEAF);
  }
  wall.steps(m - 1.35, m + 1.35, y, low, 0.35, 1.3, STEP);
  mesh.floor(f.rect(-1.35, 1.35, -deep, -deep + 0.35), low, STEP);
  mesh.floor(f.rect(-half, half, -deep, -0.2), y + HEAD + 0.02, shade(LEAF, 0.72), [], true);
  const face = new Face(site, f.p(-half, 0), f.p(half, 0));
  if (fine) grooves(work, face, 6);
  gable(work, face, half, 11.05);
  cross(work, f, OUT - 0.7, 11.2, 1.35);
}

/** Tower over the east end: a square stage with louvred arches and gables, an eight-sided one, and the spire. */
function tower(work: Work): void {
  const { site, f, y, fine } = work;
  const { mesh, details } = site;
  const rect = (half: number): Ring => f.rect(-half, half, SPIRE - half, SPIRE + half);
  mesh.walls(rect(3.2), y + 9.5, y + 14.2, WALL);
  sweep(mesh, rect(3.2), true, [[0, y + 14], [0.18, y + 14.12], [0.18, y + 14.22], [0.45, y + 14.34], [0.45, y + 14.52], [-0.6, y + 14.6]], TRIM);
  const body = 2.62;
  const [low, head] = [14.56, 20.55];
  const ring = rect(body);
  ring.forEach((a, i) => {
    const face = new Face(site, a, ring[(i + 1) % 4]!);
    const m = body;
    face.bay(0, body * 2, y + low, y + head, WALL, arched(1.72, y + 15.1, y + 19.35, { depth: 0.25, border: 0.36 }), m);
    pane(face, m, 1.72, y + 15.1, y + 19.35, -0.22, shade(LEAF, 0.8));
    // Louvred leaves with a post between them.
    const spring = y + 18.49;
    face.quad(m - 0.05, m + 0.05, y + 15.1, y + 19.3, -0.12, LEAF, details);
    face.quad(m - 0.86, m + 0.86, spring - 0.05, spring + 0.07, -0.12, LEAF, details);
    if (fine) for (let k = 0; k < 24; k++) {
      const h = y + 15.15 + k * 0.138;
      for (const s of [-1, 1]) details.panel(face.at(m + s * 0.45 - 0.37, h, -0.08), face.at(m + s * 0.45 + 0.37, h, -0.08), face.at(m + s * 0.45 + 0.37, h + 0.11, -0.19), face.at(m + s * 0.45 - 0.37, h + 0.11, -0.19), LEAF);
    }
    // Two slender columns at each end.
    for (const u of [0.22, 0.72, body * 2 - 0.72, body * 2 - 0.22]) {
      const [x, z] = face.xz(u, 0.12);
      mesh.turned(x, z, [[0.25, y + low], [0.25, y + low + 0.2], [0.19, y + low + 0.32], [0.165, y + head - 0.42], ...(fine ? [[0.21, y + head - 0.4], [0.165, y + head - 0.34]] as P[] : []), [0.25, y + head - 0.12]], fine ? 12 : 6, TRIM);
      details.box(x, z, face.ux, face.uz, 0.54, 0.5, y + head - 0.13, y + head, TRIM, TRIM, true);
    }
    // The gable over this side.
    const [g0, g1, reach] = [y + 21.65, y + 23.05, body + 0.38];
    face.triangle([m - reach, g0], [m + reach, g0], [m, g1], 0.16, WALL);
    for (const [thick, down, n] of [[0.14, 0.14, 0.38], [0.1, 0.26, 0.28]] as const) {
      face.rake(m - reach, g0 - down + 0.14, m, g1 - down + 0.14, thick, 0, n, TRIM, details);
      face.rake(m, g1 - down + 0.14, m + reach, g0 - down + 0.14, thick, 0, n, TRIM, details);
    }
    const eye = g0 + 0.52;
    for (let k = 0; k < 10; k++) {
      const [p, q] = [(k / 10) * Math.PI * 2, ((k + 1) / 10) * Math.PI * 2];
      face.triangle([m, eye], [m + Math.cos(p) * 0.3, eye + Math.sin(p) * 0.3], [m + Math.cos(q) * 0.3, eye + Math.sin(q) * 0.3], 0.19, TRIM, details);
      face.triangle([m, eye], [m + Math.cos(p) * 0.17, eye + Math.sin(p) * 0.17], [m + Math.cos(q) * 0.17, eye + Math.sin(q) * 0.17], 0.21, DARK, details);
    }
  });
  const h = y + head;
  sweep(mesh, ring, true, [[-0.4, h], [0.3, h], [0.3, h + 0.22], [0.34, h + 0.24], [0.34, h + 0.3], [0.22, h + 0.32], [0.22, h + 0.7], [0.38, h + 0.85], [0.38, h + 1.1], [-0.05, h + 1.12]], TRIM);
  mesh.walls(rect(body + 0.1), y + 21.6, y + 23.9, TRIM);
  sweep(mesh, rect(body + 0.1), true, [[0, y + 23.75], [0.15, y + 23.82], [0.15, y + 23.98], [-0.4, y + 24.06]], TRIM);
  mesh.floor(rect(body - 0.2), y + 24.05, TRIM);

  const [cx, cz] = f.p(0, SPIRE);
  const turn = Math.atan2(f.u[1], f.u[0]) + Math.PI / 8;
  const eight = (r: number): Ring => Array.from({ length: 8 }, (_, i): P => {
    const a = turn - (i / 8) * Math.PI * 2;
    return [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
  });
  const drum = eight(2.55);
  drum.forEach((a, i) => {
    const side = new Face(site, a, drum[(i + 1) % 8]!);
    const [l, m] = [side.length, side.length / 2];
    side.bay(0, l, y + 24, y + 29.4, WALL, { w: 0.72, sill: y + 24.9, head: y + 28.2, arch: 'flat', depth: 0.16, fill: 'none', border: 0.14, trim: TRIM });
    side.quad(m - 0.36, m + 0.36, y + 24.9, y + 28.2, -0.15, shade(LEAF, 0.85));
    side.box(m - 0.55, m + 0.55, y + 28.42, y + 28.56, 0, 0.2, TRIM, details);
    if (fine) for (let k = 0; k < 24; k++) {
      const q = y + 24.94 + k * 0.136;
      details.panel(side.at(m - 0.34, q, -0.04), side.at(m + 0.34, q, -0.04), side.at(m + 0.34, q + 0.11, -0.13), side.at(m - 0.34, q + 0.11, -0.13), LEAF);
    }
    // A flat pillar on every corner.
    const k = 2.6 / 2.55;
    const [x, z] = [cx + (a[0] - cx) * k, cz + (a[1] - cz) * k];
    const [tx, tz] = [-(a[1] - cz) / 2.55, (a[0] - cx) / 2.55];
    mesh.box(x, z, tx, tz, 0.3, 0.2, y + 24, y + 29.3, TRIM);
    details.box(x, z, tx, tz, 0.44, 0.34, y + 28.95, y + 29.35, TRIM, TRIM, true);
  });
  sweep(mesh, drum, true, [[0, y + 29.3], [0.1, y + 29.34], [0.1, y + 29.62], [0.14, y + 29.64], [0.14, y + 29.86], [0.42, y + 30.08], [0.42, y + 30.42], [-0.5, y + 30.5]], TRIM);
  // A small gable stands on each side, at the foot of the spire.
  drum.forEach((a, i) => {
    const side = new Face(site, a, drum[(i + 1) % 8]!);
    const [l, m, foot] = [side.length, side.length / 2, y + 30.42];
    const top = foot + 0.95;
    side.triangle([-0.1, foot], [l + 0.1, foot], [m, top], 0.3, TRIM);
    const [p, q, t]: V3[] = [side.at(-0.1, foot, 0.3), side.at(l + 0.1, foot, 0.3), side.at(m, top, 0.3)];
    const peak = side.at(m, top, -0.55);
    for (const [e, g, k] of [[p, t, peak], [t, q, peak]] as [V3, V3, V3][]) {
      const v = mesh.vertex(e, [0, 0], RIDGE);
      mesh.vertex(k, [1, 0], RIDGE);
      mesh.vertex(g, [1, 1], RIDGE);
      mesh.triangle(v, v + 2, v + 1);
    }
  });
  mesh.loft(eight(2.05), y + 30.4, eight(0.5), y + 39.05, WALL);
  sweep(mesh, eight(0.5), true, [[0, y + 38.95], [0.12, y + 39.05], [0.12, y + 39.2], [0, y + 39.28]], TRIM);
  mesh.loft(eight(0.47), y + 39.2, eight(0.24), y + 40.35, WALL);
  mesh.floor(eight(0.24), y + 40.35, WALL);
  ball(mesh, [cx, y + 40.55, cz], [0.27, 0.27, 0.27], IRON);
  const iron = (n: number, up: number, wide: number, tall: number): void => mesh.box(...f.p(0, SPIRE + n), f.u[0], f.u[1], 0.07, wide, y + up, y + up + tall, IRON, IRON, true);
  // The cross shows its broad side to the long sides of the church.
  iron(0, 40.7, 0.09, 2.95);
  iron(0, 42.55, 1.5, 0.09);
  for (const s of [-1, 1]) iron(s * 0.72, 42.45, 0.07, 0.28);
}

/** The long roof: tiles up to a slit for air on both sides, and a lid of tiles above it. */
function naveRoof(work: Work): void {
  const { site, f, y } = work;
  const { mesh } = site;
  const [h, up] = [W + OUT, (k: number): number => y + EAVES + SLOPE * k];
  const west = new Frame(f.p(0, FRONT), f.p(1, FRONT));
  const [slit, from, to] = [6.35, -8.6, SPIRE + 3.1];
  for (const s of [-1, 1]) {
    const sheet = (n0: number, n1: number, k0: number, k1: number, lift: number): void => {
      const p = (n: number, k: number): V3 => at3(f.p(s * (h - k), n), up(k) + lift);
      const points = [p(n0, k0), p(n1, k0), p(n1, k1), p(n0, k1)];
      slope(mesh, s > 0 ? points : points.reverse(), f.n, TILES);
    };
    sheet(FRONT + OUT, from, 0, h, 0);
    sheet(from, to, 0, slit, 0);
    sheet(to, BACK - OUT, 0, h, 0);
    // The lid reaches a little over the slit.
    sheet(from, to, slit - 0.55, h, 0.62);
    const side = s > 0 ? new Face(site, f.p(h - slit, from), f.p(h - slit, to)) : new Face(site, f.p(slit - h, to), f.p(slit - h, from));
    side.quad(0, side.length, up(slit), up(slit) + 0.62, 0, DARK);
    const edge = s > 0 ? new Face(site, f.p(h - slit + 0.55, from), f.p(h - slit + 0.55, to)) : new Face(site, f.p(slit - 0.55 - h, to), f.p(slit - 0.55 - h, from));
    edge.quad(0, edge.length, up(slit - 0.55) + 0.44, up(slit - 0.55) + 0.62, 0.02, shade(RIDGE, 0.62));
    mesh.panel(...((q: V3[]) => (s > 0 ? q : q.reverse()))([at3(f.p(s * (h - slit), from), up(slit) + 0.45), at3(f.p(s * (h - slit), to), up(slit) + 0.45), at3(f.p(s * (h - slit + 0.55), to), up(slit - 0.55) + 0.45), at3(f.p(s * (h - slit + 0.55), from), up(slit - 0.55) + 0.45)]) as [V3, V3, V3, V3], DARK);
    rib(site, west, s, h, RIDGE_Y, y, OUT, 1.35);
    rib(site, west, s, h, RIDGE_Y, y, from - FRONT + 0.5, 0.9, 0.7);
    rib(site, new Frame(f.p(0, BACK), f.p(-1, BACK)), s, h, RIDGE_Y, y, OUT, 1.35);
  }
}

/** The cathedral. `fine` draws every slat, ray and groove, for the export. */
export function goodShepherd(site: Site, fine = false): void {
  const f = new Frame([14.27, 20.03], [8.5, 27.59]);
  const y = groundAt(site, ...f.p(0, -30));
  const work: Work = { site, f, y, fine };
  const { mesh } = site;
  /** Axes for the end of an arm, looking at it from outside. */
  const end = (u: number, n: number, along: P): Frame => new Frame(f.p(u, n), f.p(u + along[0], n + along[1]));
  const west = end(0, FRONT, [1, 0]);
  const east = end(0, BACK, [-1, 0]);
  const middle = (ARM0 + ARM1) / 2;
  const half = (ARM0 - ARM1) / 2;
  const [door, wide] = [(PORCH0 + PORCH1) / 2, (PORCH0 - PORCH1) / 2];

  westPorch(work, west);
  armPorch(work, east, W, [7.1, 3.42, 2.08], 3.1, false);
  gable(work, new Face(site, east.p(-W, 0), east.p(W, 0)), W, RIDGE_Y);
  for (const s of [-1, 1]) {
    const arm = end(s * REACH, middle, [0, -s]);
    armPorch(work, arm, half, [5.75, 3.05, 1.6], 2.75, true);
    gable(work, new Face(site, arm.p(-half, 0), arm.p(half, 0)), half, 12.85);
    armRoof(work, arm, half, 12.85, REACH - W);
    const side = end(s * PORCH, door, [0, -s]);
    sideDoor(work, side, wide, PORCH - W);
    armRoof(work, side, wide, 11.05, PORCH - W);

    // A stretch of wall along the nave or an arm, given from left to right as seen from outside.
    const wall = (a: P, b: P, windows: number[]): void => {
      const face = s > 0 ? new Face(site, f.p(s * a[0], a[1]), f.p(s * b[0], b[1])) : new Face(site, f.p(s * b[0], b[1]), f.p(s * a[0], a[1]));
      const l = face.length;
      const list = (s > 0 ? windows : windows.map((v) => l - v).reverse());
      list.forEach((m, i) => windowBay(work, face, i ? (list[i - 1]! + m) / 2 : 0, i + 1 < list.length ? (m + list[i + 1]!) / 2 : l, m));
      face.quad(0, l, y - 0.3, y + 0.5, 0.07, TRIM);
      face.box(0, l, y + 0.5, y + 0.56, 0, 0.07, TRIM, site.details, false);
    };
    const start = FRONT - 7.86;
    wall([W, start], [W, PORCH0], [11.12 + start, 16.85 + start]);
    pier(work, f, s * (W - 0.05), -13.95, 0.3, 0.88);
    wall([W, PORCH1], [W, ARM0], [2.75, 8.55]);
    pier(work, f, s * (W - 0.05), -30.6, 0.3, 0.88);
    wall([W, ARM0], [REACH - 2.75, ARM0], [2.95]);
    wall([REACH - 2.75, ARM1], [W, ARM1], [REACH - 2.75 - W - 2.95]);
    wall([W, ARM1], [W, BACK + 3.1], [3.4]);
    for (const n of [ARM0 + 0.1, ARM1 - 0.1]) pier(work, f, s * (W + 0.06), n, 0.3, 0.3);
  }

  // Beam, frieze and cornice run round the whole cross.
  const right: P[] = [[W, FRONT], [W, PORCH0], [PORCH, PORCH0], [PORCH, PORCH1], [W, PORCH1], [W, ARM0], [REACH, ARM0], [REACH, ARM1], [W, ARM1], [W, BACK]];
  const ring = [...right, ...right.map(([u, n]): P => [-u, n]).reverse()].map(([u, n]) => f.p(u, n));
  sweep(mesh, ring, true, [[-0.95, y + HEAD], [0, y + HEAD], [0, y + HEAD + 0.16], [0.04, y + HEAD + 0.17], [0.04, y + HEAD + 0.34], [0.1, y + HEAD + 0.36], [0.1, y + FRIEZE], [0.01, y + FRIEZE + 0.02]], TRIM);
  mesh.walls(ring, y + FRIEZE, y + CORNICE, WALL);
  sweep(mesh, ring, true, [[0, y + CORNICE - 0.06], [0.1, y + CORNICE], [0.1, y + CORNICE + 0.05], [0.5, y + CORNICE + 0.12], [0.5, y + CORNICE + 0.2], [OUT, y + CORNICE + 0.3], [OUT, y + EAVES]], TRIM);
  naveRoof(work);
  tower(work);

  // What stops the bike: the closed walls, and the pillars of the porches.
  const block = (points: P[]): void => points.forEach((q, i) => {
    if (i) site.blockers.walls.push([...f.p(...points[i - 1]!), ...f.p(...q), y - 0.5, y + HEAD]);
  });
  const post = (frame: Frame, u: number, n = -0.5): void => void site.blockers.circles.push([...frame.p(u, n), 0.55, y - 0.5, y + HEAD]);
  for (const s of [-1, 1]) {
    block(([[0, FRONT - 7.4], [W, FRONT - 7.4], [W, ARM0], [REACH, ARM0], [REACH, ARM1], [W, ARM1], [W, BACK], [0, BACK]] as P[]).map(([u, n]): P => [s * u, n]));
    for (const u of [W - 0.48, 7.1, 3.42, 2.08]) post(west, s * u);
    const side = end(s * PORCH, door, [0, -s]);
    for (const k of [-1, 1]) post(side, k * (wide - 0.45));
  }
}

export default {
  models: [{ name: 'Cathedral of the Good Shepherd', tile: '117_120', build: goodShepherd }],
  corrections: { '70c1db00': { hide: true, why: 'The Cathedral of the Good Shepherd is modelled by hand' } },
} satisfies Landmark;
