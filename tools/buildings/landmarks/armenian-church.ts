/**
 * Armenian Church of St Gregory the Illuminator: a white cross of columned porches with
 * gables, a square base and an eight-sided lantern over the arm on Hill Street, and a spire.
 * On the other side carriages stop under a lean-to of tiles on four columns.
 *
 * Measured from eight photos on Wikimedia Commons, with the mapped outline as the scale. They
 * agree to about 0.2 m. The windows of the arm on Hill Street stand in a curved wall, drawn flat here.
 */
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import type { P, Ring } from '../shape.ts';
import { Face, Frame, put, shade, slope, sweep, type Opening } from './civic-district/face.ts';
import type { Landmark } from './index.ts';
import { ball, groundAt, lit, paint } from './kit.ts';

const WHITE = paint('#e6e4de');
const CEMENT = paint('#cfccc4');
const SHUTTER = paint('#d9d7d0');
const TILES = paint('#8f4838', 'tiles');
const VALANCE = paint('#43291f');
const FLOOR = paint('#8d7c6c');
const STEP = paint('#cbc8c0');
const DARK = paint('#33383a');
/** What shows behind the bars of a window. */
const BEHIND = lit(paint('#3a3a37'));
const IRON = paint('#4a4038');

/** The middle of the side porches, east of the middle of the outline. */
const C = 2.26;
const [PW, PN] = [3.17, 11.9];
/** Half the width of the church, its west front, its east wall, and the arm on Hill Street. */
const [BN, WEST, EAST, END, ARM] = [6.64, -9.55, 9.12, 14.76, 3.63];
/** Where the open west porch ends and the closed part begins. */
const CORE = -4.57;
/** Heights: the porch floors, the foot and head of the columns, the cornice and the parapet. */
const [PORCH, FOOT, HEAD, CORNICE, RAIL] = [0.95, 1.4, 5.7, 6.68, 7.72];
const OUT = 0.38;
/** How far the walls stand back from the piers. */
const SET = 0.2;
const LAWN = 0.2;
/** The middle of the spire. */
const SPIRE = 13.21;

const frame = (): Frame => new Frame([92.94, 109.24], [92.94 + Math.cos((27.5 * Math.PI) / 180), 109.24 + Math.sin((27.5 * Math.PI) / 180)]);

interface Work {
  site: Site;
  f: Frame;
  y: number;
  fine: boolean;
}

/** A round column with a square plate at both ends. */
function column({ site, f, y, fine }: Work, u: number, n: number, low = FOOT, high = HEAD, r = 0.31): void {
  const [x, z] = f.p(u, n);
  const { mesh } = site;
  const [a, b] = [y + low, y + high];
  mesh.box(x, z, f.u[0], f.u[1], r * 2.5, r * 2.5, a, a + r * 0.4, WHITE);
  const k = r / 0.31;
  const base: P[] = fine ? [[0.37, 0.12], [0.39, 0.18], [0.37, 0.24], [0.33, 0.27]] : [[0.37, 0.12], [0.33, 0.27]];
  const cap: P[] = fine ? [[0.255, 0.56], [0.3, 0.53], [0.3, 0.49], [0.255, 0.46], [0.255, 0.3], [0.3, 0.27], [0.37, 0.17]] : [[0.255, 0.3], [0.37, 0.17]];
  mesh.turned(x, z, [...base.map(([q, h]): P => [q * k, a + h * k]), [0.31 * k, a + 0.4 * k], [0.305 * k, a + (b - a) * 0.4], ...cap.map(([q, h]): P => [q * k, b - h * k])], fine ? 16 : 8, WHITE);
  mesh.box(x, z, f.u[0], f.u[1], r * 2.55, r * 2.55, b - r * 0.55, b, WHITE, WHITE, true);
}

/** A square pier, or a flat one against a wall, with the same mouldings. */
function pier({ site, f, y, fine }: Work, u: number, n: number, long: number, deep: number): void {
  const [x, z] = f.p(u, n);
  const { mesh, details } = site;
  const box = (more: number, low: number, high: number, into = details): void => into.box(x, z, f.u[0], f.u[1], long + more, deep + more, y + low, y + high, WHITE, WHITE, true);
  mesh.box(x, z, f.u[0], f.u[1], long, deep, y + FOOT, y + HEAD - 0.15, WHITE);
  box(0.24, FOOT, FOOT + 0.14, mesh);
  if (fine) box(0.16, FOOT + 0.14, FOOT + 0.27);
  if (fine) box(0.08, HEAD - 0.56, HEAD - 0.5);
  if (fine) box(0.12, HEAD - 0.3, HEAD - 0.17);
  box(0.24, HEAD - 0.17, HEAD, mesh);
}

/** A foot of plaster under columns and walls: upright, then a splayed step at the ground. */
function foot({ site, f, y }: Work, u0: number, u1: number, n0: number, n1: number): void {
  const { mesh } = site;
  const k = 0.17;
  mesh.floor(f.rect(u0 - k, u1 + k, n0 - k, n1 + k), y + FOOT, WHITE);
  sweep(mesh, f.rect(u0, u1, n0, n1), true, [[0.36, y - 0.3], [0.34, y + 0.6], [k + 0.05, y + 0.74], [k + 0.03, y + 0.78], [k, y + 0.8], [k, y + FOOT]], WHITE);
}

const louvred = (w: number, sill: number, head: number, more: Partial<Opening> = {}): Opening => ({ w, sill, head, arch: 'round', depth: 0.16, fill: 'none', border: 0.13, ...more });

/** Sloping boards in an opening, as real slats close by. With `glow`, a lit room shows between them after dark. */
function slats(face: Face, m: number, w: number, low: number, high: number, n: number, fine: boolean, round = false, glow = false): void {
  const back = fine ? shade(SHUTTER, 0.75) : SHUTTER;
  face.quad(m - w / 2, m + w / 2, low, high, n, glow ? lit(back) : back);
  if (!fine) {
    const boards = glow ? Math.round((high - low) / 0.3) : 0;
    for (let i = 0; i < boards; i++) {
      const a = low + ((high - low) * i) / boards;
      face.quad(m - w / 2, m + w / 2, a, a + 0.17, n + 0.03, SHUTTER, face.work.details);
    }
    return;
  }
  const count = Math.round((high - low) / 0.115);
  for (let i = 0; i < count; i++) {
    const a = low + ((high - low) * i) / count;
    const spring = high - w / 2;
    const half = round && a > spring ? Math.sqrt(Math.max(0, (w / 2) ** 2 - (a - spring + 0.05) ** 2)) : w / 2;
    if (half < 0.05) continue;
    face.work.details.panel(face.at(m - half, a, n + 0.1), face.at(m + half, a, n + 0.1), face.at(m + half, a + 0.1, n + 0.02), face.at(m - half, a + 0.1, n + 0.02), SHUTTER);
  }
}

/** One closed bay: an arch below, blind or with a louvred window, and a grille above. */
function bay({ y, fine }: Work, face: Face, from: number, to: number, m: number, window: boolean): void {
  const grille = [4.72, 5.38] as const;
  const [sill, head] = window ? [2.05, 3.82] : [FOOT + 0.02, 3.86];
  const w = window ? 0.84 : 0.98;
  face.bay(from, to, y + FOOT, y + 4.5, WHITE, louvred(w, y + sill, y + head, window ? {} : { depth: 0.2 }), m);
  if (window) slats(face, m, w, y + sill, y + head, -0.15, fine, true, true);
  else {
    // Plastered over behind the arch.
    face.quad(m - w / 2, m + w / 2, y + sill, y + head, -0.2, WHITE);
  }
  if (window) face.box(m - w / 2 - 0.15, m + w / 2 + 0.15, y + sill - 0.1, y + sill, 0, 0.12, WHITE, face.work.details);
  for (const s of [-1, 1]) face.box(m + s * (w / 2 + 0.23) - 0.2, m + s * (w / 2 + 0.23) + 0.2, y + 3.24, y + 3.44, 0, 0.08, WHITE, face.work.details);
  face.bay(from, to, y + 4.5, y + HEAD, WHITE, { w: 0.98, sill: y + grille[0], head: y + grille[1], arch: 'flat', depth: 0.14, fill: 'none' }, m);
  slats(face, m, 0.98, y + grille[0], y + grille[1], -0.13, fine, false, true);
}

/** Beam and cornice: nearly plain, with a fine line where the beam ends. */
const cornice = (y: number): P[] => [
  [-0.6, y], [0, y], [0, y + 0.3], [0.05, y + 0.33], [0.05, y + 0.39], [0, y + 0.41], [0, y + 0.66], [0.06, y + 0.68], [0.09, y + 0.75],
  [OUT * 0.8, y + 0.79], [OUT * 0.8, y + 0.87], [OUT, y + 0.93], [OUT, y + 0.98], [-0.5, y + 1.01],
];

/** Low gable with a moulded edge. `half` is measured to the end of the cornice. */
function gable({ site, y }: Work, face: Face, half: number, peak: number): void {
  const m = face.length / 2;
  const low = y + CORNICE;
  const top = y + peak;
  const slant = (top - low) / half;
  // The panel stands back from the edge mouldings.
  face.triangle([m - half + 0.3, low], [m + half - 0.3, low], [m, top - 0.3 * slant], 0.03, WHITE);
  for (const [thick, down, n] of [[0.1, 0.1, OUT], [0.1, 0.2, OUT * 0.75], [0.07, 0.27, OUT * 0.3]] as const) for (const s of [-1, 1]) {
    const [a, b] = [m + s * half, m];
    const [ya, yb] = [low - 0.02 - down + 0.1, top - down];
    if (s < 0) face.rake(a, ya, b, yb, thick, -0.35, n, WHITE, n < OUT ? site.details : site.mesh);
    else face.rake(b, yb, a, ya, thick, -0.35, n, WHITE, n < OUT ? site.details : site.mesh);
  }
}

/** Two slopes of cement behind a gable, `long` deep. */
function saddle({ site }: Work, face: Face, half: number, low: number, peak: number, long: number, p: Paint): void {
  const m = face.length / 2;
  const e: P = [face.nx, face.nz];
  slope(site.mesh, [face.at(m + half, low, 0), face.at(m + half, low, -long), face.at(m, peak, -long), face.at(m, peak, 0)], e, p);
  slope(site.mesh, [face.at(m - half, low, -long), face.at(m - half, low, 0), face.at(m, peak, 0), face.at(m, peak, -long)], e, p);
}

/** Parapet along one side: solid blocks, and balusters between them. Pairs are the solid parts. */
function parapet({ site, y, fine }: Work, face: Face, solid: P[]): void {
  const n = 0.02;
  const [low, high] = [y + CORNICE, y + RAIL];
  face.slab(0, face.length, low, low + 0.26, n, 0.36, WHITE);
  for (const [a, b] of solid) {
    face.slab(a, b, low + 0.26, high - 0.1, n, 0.32, WHITE);
    face.slab(a, b, high - 0.12, high + 0.02, n, 0.46, WHITE);
  }
  solid.slice(1).forEach(([to], i) => {
    const from = solid[i]![1];
    face.slab(from, to, high - 0.16, high - 0.04, n, 0.36, WHITE);
    const count = Math.max(1, Math.round((to - from) / 0.31));
    for (let j = 0; j < count; j++) {
      const [x, z] = face.xz(from + ((to - from) * (j + 0.5)) / count, n);
      const h = high - 0.16 - low - 0.26;
      if (!fine) put(site, 'baluster', 'white', x, low + 0.26, z, face.yaw, h);
      else site.details.turned(x, z, ([[0.085, 0], [0.085, 0.08], [0.05, 0.12], [0.1, 0.3], [0.105, 0.42], [0.05, 0.74], [0.085, 0.86], [0.085, 1]] as P[]).map(([r, t]): P => [r, low + 0.26 + t * h]), 8, WHITE);
    }
  });
}

/** The wall at the back of a porch: three arched doorways between two blind ones, and windows above. */
function doors(work: Work, face: Face): void {
  const { y, fine } = work;
  const m = face.length / 2;
  const [floor, middle] = [y + 1.3, y + 4.18];
  for (const i of [-2, -1, 0, 1, 2]) {
    const at = m + i * 1.27;
    const [from, to] = [i === -2 ? 0 : at - 0.635, i === 2 ? face.length : at + 0.635];
    const blind = Math.abs(i) === 2;
    face.bay(from, to, y + PORCH, middle, WHITE, louvred(0.86, floor, y + 3.82, { depth: 0.24, fill: blind ? 'none' : 'dark', border: 0.1 }), at);
    if (blind) face.quad(at - 0.43, at + 0.43, floor, y + 3.82, -0.22, WHITE);
    else if (fine) {
      // White leaves stand open on both sides of each doorway.
      for (const s of [-1, 1]) {
        const p: V3[] = [[0.42, 0], [0.62, 0.36]].flatMap(([u, n]) => [face.at(at + s * u!, floor, n), face.at(at + s * u!, y + 3.5, n)]);
        face.work.details.panel(p[0]!, p[2]!, p[3]!, p[1]!, WHITE);
        face.work.details.panel(p[2]!, p[0]!, p[1]!, p[3]!, shade(WHITE, 0.9));
      }
    }
    if (blind) face.quad(from, to, middle, y + HEAD, 0, WHITE);
    else face.bay(from, to, middle, y + HEAD, WHITE, louvred(0.84, y + 4.3, y + 5.5, { depth: 0.2, fill: 'dark', behind: BEHIND, border: 0.1 }), at);
  }
}

/** A porch on the north or south side. `s` is 1 to the south. */
function sidePorch(work: Work, s: number): void {
  const { site, f, y } = work;
  const { mesh } = site;
  const n = (v: number): number => s * v;
  const strip = (a: number, b: number): P => (s > 0 ? [a, b] : [-b, -a]);
  const face = s > 0 ? new Face(site, f.p(C - PW, PN), f.p(C + PW, PN)) : new Face(site, f.p(C + PW, -PN), f.p(C - PW, -PN));
  foot(work, C - PW, C + PW, ...strip(PN - 0.62, PN));
  for (const k of [-1, 1]) {
    const u = C + k * (PW - 0.31);
    foot(work, u - 0.31, u + 0.31, ...strip(PN - 1.35, PN - 0.6));
    foot(work, u - 0.31, u + 0.31, ...strip(BN - 0.4, BN + 0.98));
    pier(work, C + k * (PW - 0.27), n(PN - 0.28), 0.54, 0.56);
    column(work, C + k * (PW - 0.33), n(PN - 0.95));
    column(work, C + k * (PW - 0.33), n(BN + 0.62));
    // The wall ends in a flat pier behind the column.
    pier(work, C + k * (PW - 0.24), n(BN + 0.08), 0.48, 0.3);
    // Steps between the two feet, with a sloping cheek beside the outer one.
    const side = k * s > 0 ? new Face(site, f.p(C + k * PW, n(PN - 1.35)), f.p(C + k * PW, n(BN + 0.98))) : new Face(site, f.p(C + k * PW, n(BN + 0.98)), f.p(C + k * PW, n(PN - 1.35)));
    side.steps(0, side.length, y + LAWN, y + PORCH, 0.1, 1.45, STEP);
    const cheek = k * s > 0 ? [-0.1, 0.24] as const : [side.length - 0.24, side.length + 0.1] as const;
    for (const [q, d] of [[cheek[0], -1], [cheek[1], 1]] as const) {
      const p: V3[] = [side.at(q, y - 0.1, 1.75), side.at(q, y + 0.2, 1.75), side.at(q, y + PORCH + 0.1, 0.1), side.at(q, y - 0.1, 0.1)];
      if (d < 0) mesh.panel(p[3]!, p[0]!, p[1]!, p[2]!, WHITE);
      else mesh.panel(p[0]!, p[3]!, p[2]!, p[1]!, WHITE);
    }
    mesh.panel(side.at(cheek[0], y - 0.1, 1.75), side.at(cheek[1], y - 0.1, 1.75), side.at(cheek[1], y + 0.2, 1.75), side.at(cheek[0], y + 0.2, 1.75), WHITE);
    mesh.panel(side.at(cheek[0], y + 0.2, 1.75), side.at(cheek[1], y + 0.2, 1.75), side.at(cheek[1], y + PORCH + 0.1, 0.1), side.at(cheek[0], y + PORCH + 0.1, 0.1), WHITE);
  }
  for (const u of [-2.15, -0.73, 0.73, 2.15]) column(work, C + u, n(PN - 0.33));
  const [n0, n1] = strip(BN - 1, PN - 0.3);
  mesh.floor(f.rect(C - PW, C + PW, n0, n1), y + PORCH, FLOOR);
  mesh.floor(f.rect(C - PW, C + PW, n0, n1), y + HEAD + 0.02, shade(WHITE, 0.72), [], true);
  // The back wall lies one metre in, with two steps before it.
  const back = s > 0 ? new Face(site, f.p(C - PW + 0.3, BN - 1), f.p(C + PW - 0.3, BN - 1)) : new Face(site, f.p(C + PW - 0.3, 1 - BN), f.p(C - PW + 0.3, 1 - BN));
  back.steps(0, back.length, y + PORCH, y + 1.3, 0.25, 0.85, STEP);
  doors(work, back);
  for (const k of [-1, 1]) {
    const [a, b] = [f.p(C + k * (PW - 0.3), n(BN)), f.p(C + k * (PW - 0.3), n(BN - 1))];
    const inward = k * s > 0 ? new Face(site, b, a) : new Face(site, a, b);
    inward.quad(0, 1, y + PORCH, y + HEAD, 0, shade(WHITE, 0.92));
  }
  gable(work, face, PW + OUT, 8.27);
  saddle(work, face, PW, y + CORNICE + 0.05, y + 8.05, PN - BN + 0.2, CEMENT);
  for (const k of [-1, 1]) {
    const edge = k * s > 0 ? new Face(site, f.p(C + k * PW, n(PN)), f.p(C + k * PW, n(BN))) : new Face(site, f.p(C + k * PW, n(BN)), f.p(C + k * PW, n(PN)));
    const l = edge.length;
    parapet(work, edge, k * s > 0 ? [[0.25, 1.2], [l - 0.9, l]] : [[0, 0.9], [l - 1.2, l - 0.25]]);
  }
}

/** The open porch across the whole west end. */
function westPorch(work: Work): void {
  const { site, f, y } = work;
  const { mesh } = site;
  const face = new Face(site, f.p(WEST, -BN), f.p(WEST, BN));
  for (const s of [-1, 1]) {
    const strip = (a: number, b: number): P => (s > 0 ? [a, b] : [-b, -a]);
    foot(work, WEST, WEST + 0.62, ...strip(3.2, BN));
    foot(work, WEST + 0.5, WEST + 1.4, ...strip(BN - 0.62, BN));
    pier(work, WEST + 0.28, s * (BN - 0.25), 0.56, 0.5);
    column(work, WEST + 1, s * (BN - 0.32));
    for (const n of [5.77, 3.6]) column(work, WEST + 0.33, s * n);
    const side = s > 0 ? new Face(site, f.p(WEST + 1.4, BN), f.p(CORE - 0.1, BN)) : new Face(site, f.p(CORE - 0.1, -BN), f.p(WEST + 1.4, -BN));
    side.steps(0, side.length, y + LAWN, y + PORCH, 0.1, 1.2, STEP);
    // The closed part ends in a broad pier, with a flat one beside it on both faces.
    pier(work, CORE + 0.31, s * (BN - 0.27), 0.66, 0.66);
    pier(work, CORE + 0.05, s * (BN - 0.95), 0.32, 0.5);
    const wall = s > 0 ? new Face(site, f.p(CORE + SET, 2.2), f.p(CORE + SET, BN)) : new Face(site, f.p(CORE + SET, -BN), f.p(CORE + SET, -2.2));
    bay(work, wall, 0, wall.length, s > 0 ? 1.9 : wall.length - 1.9, false);
    wall.quad(0, wall.length, y + PORCH, y + FOOT, 0, WHITE);
    pier(work, CORE + 0.05, s * 2.47, 0.36, 0.5);
    const [a, b] = [f.p(CORE, s * 2.2), f.p(CORE + 1.15, s * 2.2)];
    const inner = s > 0 ? new Face(site, b, a) : new Face(site, a, b);
    inner.quad(0, inner.length, y + PORCH, y + HEAD, 0, shade(WHITE, 0.92));
  }
  mesh.floor(f.rect(WEST + 0.2, CORE + 1.15, -BN + 0.2, BN - 0.2), y + PORCH, FLOOR);
  mesh.floor(f.rect(WEST, CORE + 1.15, -BN, BN), y + HEAD + 0.02, shade(WHITE, 0.72), [], true);
  // The main doorway, with a round hood that carries a cross, and three windows above.
  const back = new Face(site, f.p(CORE + 1.15, -2.2), f.p(CORE + 1.15, 2.2));
  const [m, sill] = [2.2, y + 1.3];
  back.steps(0, 4.4, y + PORCH, sill, 0.3, 1.3, STEP);
  back.bay(0, 4.4, y + PORCH, y + 4.2, WHITE, { w: 1.5, sill, head: y + 3.5, arch: 'flat', depth: 0.3, fill: 'dark', behind: BEHIND, border: 0.1 });
  for (const s of [-1, 1]) {
    const [a, b] = [m + s * 0.8, m + s * 1.45];
    back.box(Math.min(a, b), Math.max(a, b), sill, y + 3.42, 0.04, 0.1, WHITE, site.details);
    for (const [low, high] of [[0.15, 0.95], [1.1, 2]] as const) back.quad(Math.min(a, b) + 0.12, Math.max(a, b) - 0.12, sill + low, sill + high, 0.105, shade(WHITE, 0.88), site.details);
  }
  back.box(m - 1.1, m + 1.1, y + 3.6, y + 3.68, 0, 0.18, WHITE, site.details);
  for (let i = 0; i < 8; i++) {
    const p = (k: number): P => [m - Math.cos((k / 8) * Math.PI) * 0.85, y + 3.68 + Math.sin((k / 8) * Math.PI) * 0.4];
    const [a, b] = [p(i), p(i + 1)];
    back.rake(a[0], a[1], b[0], b[1], 0.07, 0, 0.15, WHITE, site.details);
  }
  back.quad(m - 0.02, m + 0.02, y + 3.74, y + 3.96, 0.02, DARK, site.details);
  back.quad(m - 0.07, m + 0.07, y + 3.86, y + 3.9, 0.02, DARK, site.details);
  for (const i of [-1, 0, 1]) {
    const at = m + i * 1.55;
    back.bay(i < 0 ? 0 : at - 0.775, i > 0 ? 4.4 : at + 0.775, y + 4.2, y + HEAD, WHITE, louvred(0.82, y + 4.3, y + 5.52, { fill: 'dark', behind: BEHIND, border: 0.12 }), at);
  }
  // Steps down to the drive.
  face.steps(BN - 2.15, BN + 2.15, y + LAWN, y + PORCH, 0, 1.15, STEP);
  gable(work, face, BN + OUT, 10.43);
}

/** The lean-to where cars stop: tiles on four columns, with louvres and scalloped boards. */
function canopy(work: Work): void {
  const { site, f, y, fine } = work;
  const { mesh, details } = site;
  // It stands a little south of the middle of the church.
  const [outer, inner, n, mid] = [-15.15, -10.62, 2.27, 0.1];
  for (const s of [-1, 1]) {
    for (const u of [outer, inner]) {
      const [x, z] = f.p(u, mid + s * n);
      mesh.box(x, z, f.u[0], f.u[1], 0.72, 0.72, y - 0.2, y + 1, WHITE);
      details.box(x, z, f.u[0], f.u[1], 0.88, 0.88, y - 0.2, y + 0.24, WHITE);
      mesh.box(x, z, f.u[0], f.u[1], 0.86, 0.86, y + 0.88, y + 1.04, WHITE, WHITE, true);
      column(work, u, mid + s * n, 1.04, 4.4, 0.25);
    }
  }
  const [low, high] = [4.92, 6.3];
  const [u0, u1, wide] = [-16, -9.85, 2.93];
  const top = (u: number): number => y + low + ((high - low) * (u - u0)) / (u1 - u0);
  const at = (u: number, v: number, h = 0): V3 => {
    const [x, z] = f.p(u, mid + v);
    return [x, top(u) + h, z];
  };
  slope(mesh, [at(u0, -wide), at(u0, wide), at(u1, wide), at(u1, -wide)], f.n, TILES);
  mesh.panel(at(u1, -wide, -0.1), at(u1, wide, -0.1), at(u0, wide, -0.1), at(u0, -wide, -0.1), shade(WHITE, 0.7));
  // Boards along the eaves, cut in scallops, and a second row under the beams.
  const board = (a: P, b: P, ya: number, yb: number, tall: number): void => {
    const face = new Face(site, a, b);
    const l = face.length;
    const count = fine ? Math.round(l / 0.17) : 1;
    for (let i = 0; i < count; i++) {
      const [p, q] = [(l * i) / count, (l * (i + 1)) / count];
      const h = (u: number): number => ya + ((yb - ya) * u) / l;
      const drop: P[] = fine ? [[p, 0.78], [p + (q - p) * 0.2, 0.93], [(p + q) / 2, 1], [q - (q - p) * 0.2, 0.93], [q, 0.78]] : [[p, 0.9], [q, 0.9]];
      for (let k = 0; k + 1 < drop.length; k++) {
        const [c, d] = [drop[k]!, drop[k + 1]!];
        details.panel(face.at(c[0], h(c[0]) - tall * c[1], 0.03), face.at(d[0], h(d[0]) - tall * d[1], 0.03), face.at(d[0], h(d[0]), 0.03), face.at(c[0], h(c[0]), 0.03), VALANCE);
        details.panel(face.at(d[0], h(d[0]) - tall * d[1], 0), face.at(c[0], h(c[0]) - tall * c[1], 0), face.at(c[0], h(c[0]), 0), face.at(d[0], h(d[0]), 0), shade(VALANCE, 0.8));
      }
    }
  };
  board(f.p(u0, mid - wide), f.p(u0, mid + wide), y + low - 0.02, y + low - 0.02, 0.36);
  board(f.p(u0, mid + wide), f.p(u1, mid + wide), y + low - 0.02, y + high - 0.02, 0.36);
  board(f.p(u1, mid - wide), f.p(u0, mid - wide), y + high - 0.02, y + low - 0.02, 0.36);
  board(f.p(outer, mid - n), f.p(outer, mid + n), y + 4.4, y + 4.4, 0.32);
  for (const s of [-1, 1]) {
    // A beam from column to column, and slats up to the slope of the roof.
    const [a, b] = [f.p(outer - 0.3, mid + s * n), f.p(u1, mid + s * n)];
    const face = s > 0 ? new Face(site, a, b) : new Face(site, b, a);
    const l = face.length;
    face.slab(0, l, y + 4.4, y + 4.62, 0, 0.24, WHITE);
    board(...(s > 0 ? [a, b] : [b, a]) as [P, P], y + 4.4, y + 4.4, 0.3);
    const roof = (u: number): number => top(s > 0 ? outer - 0.3 + u : u1 - u) - 0.12;
    const back = shade(WHITE, fine ? 0.55 : 0.85);
    for (const [p, q] of [[face, 1], [new Face(site, face.xz(l, 0), face.xz(0, 0)), -1]] as const) {
      const h = (u: number): number => roof(q > 0 ? u : l - u);
      p.work.mesh.panel(p.at(0, y + 4.62, 0.01), p.at(l, y + 4.62, 0.01), p.at(l, h(l), 0.01), p.at(0, h(0), 0.01), back);
      if (!fine) continue;
      for (let i = 0; i < 12; i++) {
        const t = (y0: number): number => y + 4.66 + ((i + y0) / 12) * 1.55;
        // Each slat runs until the roof cuts it off.
        const [e0, e1] = q > 0 ? [0, l] : [0, l];
        const cut = (k: number): boolean => h(k) > t(0.8);
        const from = cut(e0) ? e0 : null;
        const to = cut(e1) ? e1 : null;
        if (from === null && to === null) continue;
        const x = (h(l) - h(0)) === 0 ? 0 : ((t(0.8) - h(0)) / (h(l) - h(0))) * l;
        details.panel(p.at(from ?? x, t(0), 0.08), p.at(to ?? x, t(0), 0.08), p.at(to ?? x, t(0.75), 0.03), p.at(from ?? x, t(0.75), 0.03), WHITE);
      }
      for (let i = 0; i <= 4; i++) details.panel(...([[0, y + 4.62], [0.09, y + 4.62], [0.09, 0], [0, 0]] as P[]).map(([d, v]): V3 => p.at((i / 4) * (l - 0.09) + d, v || h((i / 4) * (l - 0.09)), 0.1)) as [V3, V3, V3, V3], WHITE);
    }
  }
  const beam = new Face(site, f.p(outer, mid - n), f.p(outer, mid + n));
  beam.slab(0, beam.length, y + 4.4, y + 4.85, 0, 0.24, WHITE);
  mesh.floor(f.rect(u0 - 0.2, WEST - 1.1, -1.95, 1.95), y + LAWN + 0.04, paint('#a39e94'));
}

/** Figures on a grid 4 wide and 6 tall. */
const DIGITS: Record<string, number[]> = {
  1: [0.8, 4.6, 2.2, 6, 2.2, 0], 8: [1, 3.2, 0, 4.4, 0.6, 5.6, 2, 6, 3.4, 5.6, 4, 4.4, 3, 3.2, 1, 3.2, 0, 1.6, 0.8, 0.3, 2, 0, 3.2, 0.3, 4, 1.6, 3, 3.2],
  3: [0, 5, 1, 6, 3, 6, 4, 5, 4, 4, 2.6, 3.2, 4, 2.2, 4, 1, 3, 0, 1, 0, 0, 1], 5: [4, 6, 0.6, 6, 0.3, 3.2, 2.4, 3.7, 4, 2.8, 4, 1, 2.8, 0, 1, 0, 0, 0.9],
};

/** The arm on Hill Street, which carries the spire. */
function eastArm(work: Work): void {
  const { site, f, y, fine } = work;
  const { mesh, details } = site;
  foot(work, EAST, END, -ARM, ARM);
  const solid = 1.87;
  const back = 12.5;
  for (const s of [-1, 1]) {
    pier(work, END - 0.28, s * (ARM - 0.27), 0.56, 0.54);
    column(work, END - 0.95, s * (ARM - 0.33));
    column(work, END - 0.33, s * 2.67);
    column(work, 11.87, s * (ARM - 0.33));
    column(work, 11.18, s * (ARM - 0.33));
    // Two tall windows with bars and shutters, and a blind panel below each.
    const n = ARM - 0.62;
    const side = s > 0 ? new Face(site, f.p(EAST, n), f.p(back, n)) : new Face(site, f.p(back, -n), f.p(EAST, -n));
    for (const [from, to, m] of [[EAST, 10.6, 9.85], [10.6, back, 11.53]] as const) {
      const [a, b, c] = s > 0 ? [from - EAST, to - EAST, m - EAST] : [back - to, back - from, back - m];
      side.bay(a, b, y + 3.25, y + HEAD, WHITE, { w: 0.86, sill: y + 3.47, head: y + 5.2, arch: 'round', depth: 0.25, fill: 'dark', behind: BEHIND, border: 0.12, ledge: true }, c);
      side.bay(a, b, y + FOOT, y + 3.25, WHITE, { w: 0.86, sill: y + 1.95, head: y + 3.05, arch: 'flat', depth: 0.08, fill: 'none', border: 0.06 }, c);
      slats(side, c, 0.86, y + 1.95, y + 3.05, -0.07, fine);
      if (fine) {
        for (let i = 1; i < 6; i++) side.quad(c - 0.43 + i * 0.143 - 0.012, c - 0.43 + i * 0.143 + 0.012, y + 3.47, y + 5.05, -0.12, WHITE, details);
        for (const h of [4.1, 4.77]) side.quad(c - 0.43, c + 0.43, y + h, y + h + 0.05, -0.1, WHITE, details);
        for (const k of [-1, 1]) side.box(c + k * 0.64 - 0.2, c + k * 0.64 + 0.2, y + 3.47, y + 4.75, 0.02, 0.07, SHUTTER, details);
      }
    }
    const nook = s > 0 ? new Face(site, f.p(back, ARM - 0.62), f.p(back, solid)) : new Face(site, f.p(back, -solid), f.p(back, 0.62 - ARM));
    nook.quad(0, nook.length, y + FOOT, y + HEAD, 0, WHITE);
    const cheek = s > 0 ? new Face(site, f.p(back, solid), f.p(END, solid)) : new Face(site, f.p(END, -solid), f.p(back, -solid));
    cheek.quad(0, cheek.length, y + FOOT, y + HEAD, 0, WHITE);
  }
  const front = new Face(site, f.p(END - 0.06, solid), f.p(END - 0.06, -solid));
  bay(work, front, 0, solid * 2, solid, true);
  for (const s of [-1, 1]) pier(work, END - 0.09, s * (solid - 0.33), 0.34, 0.62);
  mesh.floor(f.rect(EAST, END, -ARM, ARM), y + HEAD + 0.02, shade(WHITE, 0.72), [], true);
  const face = new Face(site, f.p(END, ARM), f.p(END, -ARM));
  // The year on the beam.
  [...'1835'].forEach((d, i) => {
    const [size, left] = [0.36 / 6, ARM - 0.56 + i * 0.29];
    const line = DIGITS[d]!;
    for (let k = 0; k + 3 < line.length; k += 2) {
      const [a, b] = [[line[k]!, line[k + 1]!], [line[k + 2]!, line[k + 3]!]] as [P, P];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [px, py] = [(-(b[1] - a[1]) / l) * 0.62, ((b[0] - a[0]) / l) * 0.62];
      const q = ([x, h]: P, m: number): V3 => face.at(left + (x + px * m) * size * 0.95, y + 5.92 + (h + py * m) * size, 0.05);
      details.panel(q(a, -1), q(b, -1), q(b, 1), q(a, 1), DARK);
    }
  });
  gable(work, face, ARM + OUT, 8.9);
  saddle(work, face, ARM, y + CORNICE + 0.05, y + 8.65, END - EAST, CEMENT);
  for (const s of [-1, 1]) {
    const edge = s > 0 ? new Face(site, f.p(EAST, ARM), f.p(END, ARM)) : new Face(site, f.p(END, -ARM), f.p(EAST, -ARM));
    const l = edge.length;
    const list: P[] = [[0, 0.55], [2.3, 3.2], [l - 0.95, l - 0.2]];
    parapet(work, edge, s > 0 ? list : list.map(([a, b]): P => [l - b, l - a]).reverse());
  }

  // The square base, the lantern and the spire.
  const rect = (half: number): Ring => f.rect(SPIRE - half, SPIRE + half, -half, half);
  mesh.walls(rect(1.52), y + 6.7, y + 9.1, WHITE);
  sweep(mesh, rect(1.52), true, [[0, y + 8.95], [0.08, y + 9], [0.08, y + 9.12], [0.2, y + 9.2], [0.2, y + 9.28], [0.36, y + 9.36], [0.36, y + 9.44], [-0.2, y + 9.5]], WHITE);
  mesh.floor(rect(1.4), y + 9.5, WHITE);
  const [cx, cz] = f.p(SPIRE, 0);
  // Its corners point along the walls of the church.
  const turn = Math.atan2(f.u[1], f.u[0]);
  const eight = (r: number): Ring => Array.from({ length: 8 }, (_, i): P => {
    const a = turn - (i / 8) * Math.PI * 2;
    return [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
  });
  const body = eight(1.36);
  sweep(mesh, body, true, [[0.1, y + 9.5], [0.1, y + 9.72], [0, y + 9.8]], WHITE);
  body.forEach((a, i) => {
    const side = new Face(site, a, body[(i + 1) % 8]!);
    const [l, m] = [side.length, side.length / 2];
    side.bay(0, l, y + 9.7, y + 13.2, WHITE, { w: 0.46, sill: y + 10.15, head: y + 12.45, arch: 'flat', depth: 0.1, fill: 'none', border: 0.05 });
    slats(side, m, 0.46, y + 10.15, y + 12.45, -0.09, fine);
    // A half column on every corner.
    const k = 1.42 / 1.36;
    const [x, z] = [cx + (a[0] - cx) * k, cz + (a[1] - cz) * k];
    mesh.turned(x, z, [[0.17, y + 9.6], [0.17, y + 9.72], [0.13, y + 9.76], [0.12, y + 12.88], ...(fine ? [[0.15, y + 12.9], [0.13, y + 12.98]] as P[] : []), [0.19, y + 13.08]], fine ? 10 : 6, WHITE);
    mesh.box(x, z, side.ux, side.uz, 0.4, 0.4, y + 13.06, y + 13.17, WHITE, WHITE, true);
  });
  sweep(mesh, body, true, [[0.08, y + 13.12], [0.13, y + 13.17], [0.13, y + 13.4], [0.1, y + 13.43], [0.1, y + 13.6], [0.24, y + 13.74], [0.24, y + 13.86], [-0.3, y + 13.98]], WHITE);
  // A small gable stands on each side, at the foot of the spire.
  body.forEach((a, i) => {
    const side = new Face(site, a, body[(i + 1) % 8]!);
    const [l, m, low] = [side.length, side.length / 2, y + 13.9];
    side.triangle([0.02, low], [l - 0.02, low], [m, low + 0.55], 0.12, WHITE);
    const [p, q, t]: V3[] = [side.at(0.02, low, 0.12), side.at(l - 0.02, low, 0.12), side.at(m, low + 0.55, 0.12)];
    const peak = side.at(m, low + 0.55, -0.35);
    for (const [e, g, h] of [[p, t, peak], [t, q, peak]] as [V3, V3, V3][]) {
      const v = mesh.vertex(e, [0, 0], WHITE);
      mesh.vertex(h, [1, 0], WHITE);
      mesh.vertex(g, [1, 1], WHITE);
      mesh.triangle(v, v + 2, v + 1);
    }
  });
  const bands: P[] = [[1.12, 13.85], [0.91, 15.35], [0.73, 16.75], [0.54, 18.15], [0.36, 19.55], [0.13, 21.35]];
  bands.slice(1).forEach(([r1, h1], i) => {
    const [r0, h0] = bands[i]!;
    mesh.loft(eight(r0), y + h0, eight(r1), y + h1, WHITE);
    if (i < 4) sweep(details, eight(r1), true, [[0, y + h1 - 0.07], [0.035, y + h1 - 0.03], [0.035, y + h1 + 0.02], [0, y + h1 + 0.03]], WHITE);
  });
  mesh.turned(cx, cz, [[0.13, y + 21.3], [0.19, y + 21.36], [0.13, y + 21.42]], 8, WHITE);
  ball(mesh, [cx, y + 21.65, cz], [0.25, 0.25, 0.25], WHITE);
  // The cross faces the street.
  const cross = (n: number, up: number, wide: number, tall: number): void => mesh.box(...f.p(SPIRE, n), f.u[0], f.u[1], 0.05, wide, y + up, y + up + tall, IRON, IRON, true);
  cross(0, 21.85, 0.06, 1.35);
  cross(0, 22.62, 0.86, 0.06);
  for (const s of [-1, 1]) cross(s * 0.4, 22.55, 0.05, 0.2);
  cross(0, 23.05, 0.2, 0.05);
}

/** The church. `fine` draws every slat, moulding and scallop, for the export. */
export function armenianChurch(site: Site, fine = false): void {
  const f = frame();
  // The lawn lies a little higher than the level the photos were measured from.
  const y = groundAt(site, ...f.p(C, 0)) - LAWN;
  const work: Work = { site, f, y, fine };
  const { mesh } = site;
  westPorch(work);
  canopy(work);
  for (const s of [-1, 1]) sidePorch(work, s);
  eastArm(work);

  for (const s of [-1, 1]) {
    // The closed bays west and east of the side porches.
    const across = (a: number, b: number, n = BN): Face => (s > 0 ? new Face(site, f.p(a, n), f.p(b, n)) : new Face(site, f.p(b, -n), f.p(a, -n)));
    const m = (u: number, a: number, b: number): number => (s > 0 ? u - a : b - u);
    const west = across(CORE, C - PW, BN - SET);
    bay(work, west, 0, west.length, m(-2.47, CORE, C - PW), false);
    for (const [u, w] of [[-1.4, 0.56], [-3.5, 0.46]] as const) pier(work, u, s * (BN - 0.14), w, 0.36);
    const east = across(C + PW, EAST, BN - SET);
    bay(work, east, 0, east.length, m(7.1, C + PW, EAST), true);
    for (const [u, w] of [[5.92, 0.6], [7.95, 0.44]] as const) pier(work, u, s * (BN - 0.14), w, 0.36);
    pier(work, EAST - 0.42, s * (BN - 0.42), 0.98, 0.98);
    const end = s > 0 ? new Face(site, f.p(EAST, BN), f.p(EAST, ARM)) : new Face(site, f.p(EAST, -ARM), f.p(EAST, -BN));
    const [near, far] = [ARM - 0.7, BN - SET];
    const wall = s > 0 ? new Face(site, f.p(EAST - SET, far), f.p(EAST - SET, near)) : new Face(site, f.p(EAST - SET, -near), f.p(EAST - SET, -far));
    bay(work, wall, 0, wall.length, s > 0 ? far - 4.95 : 4.95 - near, true);
    pier(work, EAST - 0.14, s * 5.68, 0.32, 0.36);
    pier(work, EAST - 0.14, s * (ARM + 0.32), 0.32, 0.4);
    const strip = (a: number, b: number): P => (s > 0 ? [a, b] : [-b, -a]);
    foot(work, CORE, C - PW, ...strip(BN - 0.6, BN));
    foot(work, C + PW, EAST, ...strip(BN - 0.6, BN));
    foot(work, EAST - 0.6, EAST, ...strip(ARM, BN));

    const top = across(WEST, C - PW);
    const flip = (face: Face, list: P[]): P[] => (s > 0 ? list : list.map(([a, b]): P => [face.length - b, face.length - a]).reverse());
    parapet(work, top, flip(top, [[0.15, 1.25], [5.05, 6.2], [top.length - 0.75, top.length]]));
    const short = across(C + PW, EAST);
    parapet(work, short, flip(short, [[0, 0.75], [short.length - 1.15, short.length + 0.2]]));
    parapet(work, end, s > 0 ? [[-0.2, 1.15], [end.length - 0.65, end.length]] : [[0, 0.65], [end.length - 1.15, end.length + 0.2]]);
  }
  const [a, b, c, d] = [C - PW, C + PW, EAST, END];
  const line: P[] = [[WEST, BN], [a, BN], [a, PN], [b, PN], [b, BN], [c, BN], [c, ARM], [d, ARM], [d, -ARM], [c, -ARM], [c, -BN], [b, -BN], [b, -PN], [a, -PN], [a, -BN], [WEST, -BN]];
  const ring = line.map(([u, n]) => f.p(u, n));
  sweep(mesh, ring, true, cornice(y + HEAD), WHITE);
  mesh.floor(ring, y + CORNICE + 0.02, CEMENT);
  // Red tiles over the porch and the round hall, hipped at the far end.
  const [half, low, high] = [6.2, y + CORNICE + 0.25, y + 10.2];
  const p = (u: number, n: number, h: number): V3 => {
    const [x, z] = f.p(u, n);
    return [x, h, z];
  };
  const [from, ridge, to] = [WEST + 0.3, 3.4, 8.7];
  slope(mesh, [p(from, half, low), p(to, half, low), p(ridge, 0, high), p(from, 0, high)], f.u, TILES);
  slope(mesh, [p(to, -half, low), p(from, -half, low), p(from, 0, high), p(ridge, 0, high)], f.u, TILES);
  slope(mesh, [p(to, half, low), p(to, -half, low), p(ridge, 0, high)], f.n, TILES);

  // What stops the bike: the feet and walls all round, and the four columns of the lean-to.
  ring.forEach((q, i) => {
    const next = ring[(i + 1) % ring.length]!;
    site.blockers.walls.push([...q, ...next, y - 0.5, y + CORNICE]);
  });
  for (const u of [-15.15, -10.62]) for (const s of [-1, 1]) site.blockers.circles.push([...f.p(u, 0.1 + s * 2.27), 0.4, y - 0.5, y + 4.4]);
}

export default {
  models: [{ name: 'Armenian Church', tile: '116_119', build: armenianChurch }],
  corrections: { ac92433c: { hide: true, why: 'The Armenian Church is modelled by hand' } },
} satisfies Landmark;
