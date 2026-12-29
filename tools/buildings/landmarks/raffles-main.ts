/**
 * The main building of Raffles Hotel: the front on Beach Road with its gable and iron porch, the two
 * ends that turn towards the road, and the long house with verandas behind.
 *
 * Measured from four photos on Wikimedia Commons, with the mapped outline as the scale. They agree
 * to about 0.3 m on the front. Estimated: the doors behind the porch, which stand in the dark, the
 * ground floor behind the trees, and the long house, whose verandas follow photos of the courts.
 */
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { type P, type Ring } from '../shape.ts';
import { Face, Frame, pitched, shade, slope, sweep } from './civic-district/face.ts';
import { paint } from './kit.ts';

const WHITE = paint('#ecebe8');
const TRIM = paint('#f3f2ef');
const LINE = shade(WHITE, 0.72);
const LEAF = paint('#e6dfc9');
const PANE = paint('#5a5a50');
const GREEN = paint('#2c5346');
const TILES = paint('#b0603f', 'tiles');
const IRON = paint('#939d9d');
const FLOOR = paint('#c9c4ba');
const BLIND = paint('#d9d2c0');

/** Half the width of the front, how far its wall stands behind the mapped line, and the ends that turn forwards. */
const [HALF, SET, END, TURN] = [12.43, -0.52, 5.75, (42 * Math.PI) / 180];
/** Heights over the drive: ledge over the ground floor, cornice between the floors, main cornice, and the top of the low wall. */
const [LEDGE, MIDDLE, CORNICE, TOP] = [5.75, 11.35, 16.55, 17.6];

interface Work {
  site: Site;
  f: Frame;
  y: number;
  fine: boolean;
}

const arc = (m: number, y: number, r: number, count: number): P[] =>
  Array.from({ length: count + 1 }, (_, i): P => [m - Math.cos((i / count) * Math.PI) * r, y + Math.sin((i / count) * Math.PI) * r]);

/** A window of small panes. A round head has a fan of bars. */
function light({ site, fine }: Work, face: Face, m: number, w: number, low: number, high: number, n: number, across: number, up: number, round = false): void {
  const { mesh, details } = site;
  const r = w / 2;
  const spring = round ? high - r : high;
  face.quad(m - r, m + r, low, spring, n, PANE, mesh);
  const bar = (u0: number, u1: number, v0: number, v1: number): void => face.quad(u0, u1, v0, v1, n + 0.05, LEAF, details);
  if (round) {
    const top = arc(m, spring, r, fine ? 12 : 6);
    for (let i = 0; i + 1 < top.length; i++) face.triangle([m, spring], top[i + 1]!, top[i]!, n, PANE);
    bar(m - r, m + r, spring - 0.05, spring + 0.04);
    if (fine) for (let i = 1; i < (w > 1 ? 8 : 4); i++) {
      const t = (i / (w > 1 ? 8 : 4)) * Math.PI;
      const [c, s] = [Math.cos(t), Math.sin(t)];
      details.panel(...([[0.1, -0.018], [r, -0.018], [r, 0.018], [0.1, 0.018]] as P[]).map(([d, e]): V3 => face.at(m + c * d + s * e, spring + s * d - c * e, n + 0.04)) as [V3, V3, V3, V3], LEAF);
    }
    if (fine && w > 1) {
      const [a, b] = [arc(m, spring, r * 0.55, 10), arc(m, spring, r * 0.55 + 0.045, 10)];
      for (let i = 0; i < 10; i++) details.panel(face.at(...a[i]!, n + 0.045), face.at(...a[i + 1]!, n + 0.045), face.at(...b[i + 1]!, n + 0.045), face.at(...b[i]!, n + 0.045), LEAF);
    }
  }
  bar(m - r, m - r + 0.07, low, spring);
  bar(m + r - 0.07, m + r, low, spring);
  bar(m - r, m + r, low, low + 0.08);
  for (let i = 1; i < across; i++) {
    // The middle bar is where the two leaves meet.
    const wide = across % 2 === 0 && i === across / 2 ? 0.05 : 0.025;
    bar(m - r + (w * i) / across - wide, m - r + (w * i) / across + wide, low, spring);
  }
  const rows = fine ? up : Math.ceil(up / 2);
  for (let i = 1; i < rows; i++) bar(m - r, m + r, low + ((spring - low) * i) / rows - 0.022, low + ((spring - low) * i) / rows + 0.022);
}

/** Raised rings round an arch, each a little further out. */
function rings({ site, fine }: Work, face: Face, m: number, spring: number, r: number, bands: P[]): void {
  const { details } = site;
  let from = r;
  const count = fine ? 14 : 6;
  for (const [wide, n] of bands) {
    const [a, b] = [arc(m, spring, from, count), arc(m, spring, from + wide, count)];
    for (let i = 0; i < count; i++) {
      details.panel(face.at(...a[i]!, n), face.at(...a[i + 1]!, n), face.at(...b[i + 1]!, n), face.at(...b[i]!, n), TRIM);
      if (fine) details.panel(face.at(...b[i]!, n), face.at(...b[i + 1]!, n), face.at(...b[i + 1]!, 0), face.at(...b[i]!, 0), shade(TRIM, 0.78));
    }
    from += wide;
  }
}

/** A wall with a round-headed or square hole, and its window. */
function opening(work: Work, face: Face, u0: number, u1: number, y0: number, y1: number, m: number, w: number, sill: number, head: number, round: boolean, across: number, up: number): void {
  face.bay(u0, u1, y0, y1, WHITE, { w, sill, head, arch: round ? 'round' : 'flat', depth: 0.22, fill: 'none' }, m);
  light(work, face, m, w, sill, head, -0.2, across, up, round);
}

/** A flat pillar with grooves, a foot and a head. */
function pillar({ site, fine }: Work, face: Face, u: number, y0: number, y1: number, w = 0.5, n = 0.12): void {
  const { mesh, details } = site;
  face.box(u - w / 2, u + w / 2, y0, y1, 0, n, TRIM, mesh, false);
  face.box(u - w / 2 - 0.07, u + w / 2 + 0.07, y0, y0 + 0.24, 0, n + 0.07, TRIM, details, false);
  face.box(u - w / 2 - 0.08, u + w / 2 + 0.08, y1 - 0.1, y1, 0, n + 0.12, TRIM, details);
  face.box(u - w / 2 - 0.04, u + w / 2 + 0.04, y1 - 0.38, y1 - 0.14, 0, n + 0.06, TRIM, details);
  if (fine) for (const d of [-0.12, 0, 0.12]) {
    face.quad(u + d - 0.02, u + d + 0.02, y0 + 0.35, y1 - 0.5, n + 0.01, LINE, details);
    face.quad(u + d - 0.03, u + d + 0.03, y1 - 0.34, y1 - 0.18, n + 0.075, LINE, details);
  }
}

/** Three round-headed windows side by side, with little pillars between them and stones over their crowns. */
function trio(work: Work, face: Face, u0: number, u1: number, mids: number[]): void {
  const { site, y, fine } = work;
  const { details } = site;
  const [w, low, high] = [0.7, y + 12.2, y + 14.2];
  const spring = high - w / 2;
  mids.forEach((m, i) => {
    const [a, b] = [i ? (mids[i - 1]! + m) / 2 : u0, i + 1 < mids.length ? (m + mids[i + 1]!) / 2 : u1];
    opening(work, face, a, b, y + MIDDLE, y + 15.32, m, w, low, high, true, 2, 6);
    rings(work, face, m, spring, w / 2 + 0.03, [[0.12, 0.07], [0.13, 0.13]]);
    face.box(m - 0.1, m + 0.1, spring + 0.48, spring + 0.86, 0, 0.2, TRIM, details);
    if (fine) face.box(m - 0.2, m + 0.2, spring + 0.86, spring + 0.96, 0, 0.24, TRIM, details);
    // Half pillars at both sides, with a head where the arch starts.
    for (const s of [-1, 1]) {
      const c = m + s * (w / 2 + 0.15);
      face.box(c - 0.1, c + 0.1, low, spring - 0.12, 0, 0.1, TRIM, details, false);
      face.box(c - 0.14, c + 0.14, spring - 0.14, spring, 0, 0.16, TRIM, details);
      if (fine) face.box(c - 0.13, c + 0.13, low, low + 0.14, 0, 0.13, TRIM, details, false);
    }
  });
  const [l, r] = [mids[0]! - 0.75, mids.at(-1)! + 0.75];
  face.box(l, r, low - 0.18, low, 0, 0.16, TRIM, details);
}

/** The broad arched window of the first floor between two slim ones, with small square panes in the corners. */
function grand(work: Work, face: Face, u0: number, u1: number, m: number): void {
  const { site, y, fine } = work;
  const { details } = site;
  const [low, high] = [y + 6.96, y + 9.68];
  const [w, side] = [1.4, 1.34];
  const spring = high - w / 2;
  const [y0, y1] = [y + LEDGE, y + 10.5];
  opening(work, face, m - 1, m + 1, y0, y1, m, w, low, high, true, 4, 6);
  for (const s of [-1, 1]) {
    const c = m + s * side;
    const [a, b] = s < 0 ? [u0, m - 1] : [m + 1, u1];
    opening(work, face, a, b, y0, y + 8.9, c, 0.46, low, y + 8.56, false, 2, 5);
    opening(work, face, a, b, y + 8.9, y1, c + s * 0.02, 0.56, y + 9.3, y + 9.95, false, 4, 4);
    // Flat pillars on both sides of the slim window, and a ledge over it.
    for (const d of [-0.36, 0.36]) {
      face.box(c + d - 0.07, c + d + 0.07, low, y + 8.68, 0, 0.09, TRIM, details, false);
      if (fine) face.box(c + d - 0.1, c + d + 0.1, y + 8.56, y + 8.68, 0, 0.13, TRIM, details);
    }
    const [p, q] = s < 0 ? [c - 0.5, m - w / 2] : [m + w / 2, c + 0.5];
    face.box(p, q, y + 8.72, y + 8.84, 0, 0.2, TRIM, details);
    face.box(p, q, y + 8.84, y + 8.94, 0, 0.12, TRIM, details);
    // A frame round the panes in the corner.
    face.quad(c + s * 0.02 - 0.4, c + s * 0.02 + 0.4, y + 9.95, y + 10.07, 0.05, TRIM, details);
    face.quad(c + s * 0.02 - 0.4, c + s * 0.02 + 0.4, y + 9.18, y + 9.3, 0.05, TRIM, details);
  }
  rings(work, face, m, spring, w / 2 + 0.03, [[0.14, 0.08], [0.16, 0.15], [0.12, 0.22]]);
  face.box(m - 0.14, m + 0.14, high + 0.02, high + 0.62, 0, 0.3, TRIM, details);
  face.box(m - 1.9, m + 1.9, low - 0.16, low, 0, 0.16, TRIM, details);
}

/** A round-arched walk on the ground floor, with a dark wall behind, and balusters for `rail`. `cut` shortens that wall at a corner. */
function walk(work: Work, face: Face, u0: number, u1: number, m: number, w: number, head: number, rail: boolean, deep = 2.2, cut: P = [0, 0]): void {
  const { site, y, fine } = work;
  const { mesh, details } = site;
  const floor = y + 0.45;
  face.bay(u0, u1, y - 0.3, y + LEDGE, WHITE, { w, sill: floor, head: y + head, arch: 'round', depth: 0.6, fill: 'none' }, m);
  const spring = y + head - w / 2;
  rings(work, face, m, spring, w / 2, [[0.16, 0.06], [0.16, 0.12]]);
  face.box(m - 0.16, m + 0.16, y + head - 0.06, y + head + 0.46, 0, 0.22, TRIM, details);
  for (const s of [-1, 1]) {
    const c = m + s * (w / 2 + 0.25);
    face.box(c - 0.25, c + 0.25, spring - 0.24, spring, 0, 0.16, TRIM, details);
    face.box(c - 0.25, c + 0.25, y - 0.2, y + 0.95, 0, 0.1, TRIM, details, false);
  }
  // Behind it: a floor, a wall and a pair of glazed doors.
  mesh.floor([face.xz(u0, -deep), face.xz(u0, 0), face.xz(u1, 0), face.xz(u1, -deep)].reverse(), floor, FLOOR);
  face.quad(u0 + cut[0], u1 - cut[1], floor, y + LEDGE, -deep, shade(WHITE, 0.72), mesh);
  light(work, face, m, 1.7, floor, y + 3.7, -deep + 0.06, 4, 6, true);
  if (!rail) return;
  face.slab(m - w / 2, m + w / 2, floor, floor + 0.14, -0.3, 0.3, TRIM, details);
  face.slab(m - w / 2, m + w / 2, floor + 0.86, floor + 1, -0.3, 0.34, TRIM, details);
  const count = Math.round(w / 0.3);
  if (fine) for (let i = 0; i < count; i++) {
    const [x, z] = face.xz(m - w / 2 + ((i + 0.5) * w) / count, -0.3);
    details.turned(x, z, [[0.06, floor + 0.14], [0.11, floor + 0.36], [0.05, floor + 0.62], [0.09, floor + 0.86]], 6, TRIM);
  } else face.quad(m - w / 2, m + w / 2, floor + 0.14, floor + 0.86, -0.3, LINE, details);
}

/** Ledges and cornices round the whole of the front. The path runs from left to right. */
function bands({ site, y, fine }: Work, path: Ring): void {
  const { mesh, details } = site;
  const s = (profile: P[], into = mesh): void => sweep(into, path, false, profile.map(([out, h]): P => [out, y + h]), TRIM);
  s([[0, LEDGE - 0.12], [0.3, LEDGE - 0.02], [0.3, LEDGE + 0.12], [0.1, LEDGE + 0.2], [0, LEDGE + 0.4]]);
  s([[0, 10.42], [0.1, 10.44], [0.1, 10.56], [0, 10.6]]);
  s([[0, 10.86], [0.12, 10.9], [0.12, 11.02], [0.48, 11.06], [0.48, 11.16], [0.6, 11.3], [0.6, MIDDLE], [0.06, MIDDLE + 0.04], [0.06, 11.7], [0, 11.74]]);
  s([[0, 15.3], [0.08, 15.32], [0.08, 15.44], [0, 15.48]]);
  s([[0, 15.88], [0.12, 15.92], [0.12, 16.1], [0.44, 16.14], [0.44, 16.26], [0.62, 16.48], [0.62, CORNICE], [0.05, CORNICE + 0.05]]);
  mesh.sheet([10.5, MIDDLE].map((h) => path.map(([x, z]): V3 => [x, y + h, z])), WHITE);
  mesh.sheet([15.3, 17.04].map((h) => path.map(([x, z]): V3 => [x, y + h, z])), WHITE);
  s([[0, 17.4], [0.1, 17.43], [0.1, TOP], [-0.3, TOP + 0.02], [-0.3, 17.4], [0, 17.4]]);
  s([[0, 17.02], [-0.3, 17.04]]);
  path.slice(1).forEach((b, i) => {
    const face = new Face(site, path[i]!, b);
    const l = face.length;
    if (fine) {
      face.dentils(0, l, y + 11.03, 0.13, 0.12, 0.3, TRIM, 0.24);
      face.dentils(0, l, y + 16.1, 0.13, 0.12, 0.28, TRIM, 0.24);
    }
    // Solid posts in the low wall, and squat green balusters between them.
    const gaps = Math.max(1, Math.round(l / 6));
    for (let k = 0; k <= gaps; k++) {
      const m = Math.min(l - 0.3, Math.max(0.3, (l * k) / gaps));
      face.box(m - 0.3, m + 0.3, y + 17.02, y + TOP + 0.05, -0.36, 0.06, TRIM, mesh);
    }
    face.quad(0, l, y + 17.04, y + 17.42, -0.24, GREEN, mesh);
    if (fine) for (let u = 0.75; u < l - 0.7; u += 0.29) {
      if (gaps > 1 && Array.from({ length: gaps }, (_, k) => (l * k) / gaps).some((m) => Math.abs(u - m) < 0.38)) continue;
      const [x, z] = face.xz(u, -0.1);
      details.turned(x, z, [[0.06, y + 17.04], [0.1, y + 17.16], [0.05, y + 17.28], [0.09, y + 17.42]], 5, GREEN);
    }
  });
}

/** The two bays under the gable, with columns through each floor. */
function portico(work: Work, face: Face): void {
  const { site, y, fine } = work;
  const { mesh, details } = site;
  const m = face.length / 2;
  const reach = 4.72;
  for (const s of [-1, 1]) {
    const c = m + s * 2.15;
    const [a, b] = s < 0 ? [m - reach, m] : [m, m + reach];
    for (const [y0, y1, low, high] of [[y + LEDGE, y + 10.5, y + 6.96, y + 8.9], [y + MIDDLE, y + 15.32, y + 12.2, y + 14.05]] as const) {
      opening(work, face, c - 0.95, c + 0.95, y0, y1, c, 1.2, low, high, false, 4, 6);
      for (const t of [-1, 1]) {
        const e = c + t * 1.3;
        const [p, q] = t < 0 ? [a, c - 0.95] : [c + 0.95, b];
        opening(work, face, p, q, y0, y1, e, 0.36, low, high, false, 2, 6);
        for (const d of [-0.31, 0.31]) face.box(e + d - 0.07, e + d + 0.07, low, high + 0.12, 0, 0.09, TRIM, details, false);
      }
      face.box(c - 1.75, c + 1.75, low - 0.16, low, 0, 0.14, TRIM, details);
      face.box(c - 1.75, c + 1.75, high + 0.2, high + 0.32, 0, 0.1, TRIM, details);
      // A ledge on small teeth, with a flat gable over the middle.
      const ledge = high + 0.62;
      face.box(c - 1.85, c + 1.85, ledge, ledge + 0.12, 0, 0.26, TRIM, details);
      if (fine) face.dentils(c - 1.8, c + 1.8, ledge - 0.11, 0.1, 0, 0.14, TRIM, 0.2);
      face.triangle([c - 0.95, ledge + 0.12], [c + 0.95, ledge + 0.12], [c, ledge + 0.55], 0.06, TRIM, details);
      face.rake(c - 1.05, ledge + 0.1, c, ledge + 0.55, 0.09, 0, 0.2, TRIM, details);
      face.rake(c, ledge + 0.55, c + 1.05, ledge + 0.1, 0.09, 0, 0.2, TRIM, details);
      if (fine) face.triangle([c - 0.28, ledge + 0.2], [c + 0.28, ledge + 0.2], [c, ledge + 0.36], 0.08, LINE, details);
    }
  }
  // Pedestals and columns. The outer ones stand against square pillars.
  for (const d of [-4.4, 0, 4.4]) {
    const u = m + d;
    for (const [low, foot, head] of [[y + LEDGE + 0.3, y + 6.85, y + 10.36], [y + MIDDLE, y + 12.05, y + 15.38]] as const) {
      face.box(u - 0.42, u + 0.42, low, foot, 0, 0.82, TRIM, mesh);
      face.box(u - 0.46, u + 0.46, foot - 0.12, foot, 0, 0.88, TRIM, details);
      if (d) face.box(u - 0.3, u + 0.3, foot, head, 0, 0.16, TRIM, mesh, false);
      const [x, z] = face.xz(u, 0.42);
      mesh.turned(x, z, [[0.36, foot], [0.36, foot + 0.1], [0.29, foot + 0.2], [0.28, foot + 1.2], [0.235, head - 0.5], [0.25, head - 0.46], [0.25, head - 0.4], [0.36, head - 0.12]], fine ? 18 : 8, TRIM);
      if (fine) for (let i = 0; i < 8; i++) {
        // Curled leaves at the head.
        const t = (i / 8) * Math.PI * 2 + Math.PI / 8;
        const [cx, cz] = [x + Math.cos(t) * 0.33, z + Math.sin(t) * 0.33];
        details.box(cx, cz, -Math.sin(t), Math.cos(t), 0.12, 0.09, head - 0.34, head - 0.12, TRIM, TRIM, true);
      }
      face.box(u - 0.4, u + 0.4, head - 0.12, head, 0.02, 0.82, TRIM, details);
    }
  }
  const [l, r] = [m - reach - 0.1, m + reach + 0.1];
  // The beam over each pair of floors.
  face.box(l, r, y + 10.36, y + 10.95, 0, 0.8, WHITE, mesh);
  face.box(l - 0.08, r + 0.08, y + 10.62, y + 10.72, 0, 0.86, TRIM, details);
  face.box(l - 0.35, r + 0.35, y + 11.06, y + 11.18, 0, 1.18, TRIM, details);
  face.box(l - 0.45, r + 0.45, y + 11.18, y + MIDDLE, 0, 1.32, TRIM, mesh);
  face.box(l, r, y + 15.38, y + 16.3, 0, 0.8, WHITE, mesh);
  face.box(l - 0.08, r + 0.08, y + 15.38, y + 15.56, 0, 0.86, TRIM, details);
  face.box(l - 0.3, r + 0.3, y + 16.3, y + 16.42, 0, 1.12, TRIM, details);
  face.box(l - 0.45, r + 0.45, y + 16.42, y + 16.62, 0, 1.3, TRIM, mesh);
  if (fine) {
    face.dentils(l, r, y + 10.94, 0.13, 0.8, 0.96, TRIM, 0.24);
    face.dentils(l, r, y + 16.18, 0.13, 0.8, 0.96, TRIM, 0.24);
  }
  // The gable, with a sunk field. The name that stands under it is left out.
  const [foot, tip, half] = [y + 16.62, y + 19.05, reach + 0.55];
  face.triangle([m - half + 0.1, foot], [m + half - 0.1, foot], [m, tip - 0.08], 0.78, WHITE);
  for (const [thick, down, n] of [[0.16, 0.16, 1.3], [0.12, 0.28, 1.1], [0.1, 0.46, 0.9]] as const) {
    const into = n > 1.2 ? mesh : details;
    face.rake(m - half, foot - down + 0.16, m, tip - down, thick, -1.2, n, TRIM, into);
    face.rake(m, tip - down, m + half, foot - down + 0.16, thick, -1.2, n, TRIM, into);
  }
  const back = (u: number, v: number): V3 => face.at(u, v, -1.2);
  const t = mesh.vertex(back(m + half - 0.1, foot), [0, 0], WHITE);
  mesh.vertex(back(m - half + 0.1, foot), [1, 0], WHITE);
  mesh.vertex(back(m, tip - 0.08), [0, 1], WHITE);
  mesh.triangle(t, t + 1, t + 2);
  const [x, z] = face.xz(m, -1);
  mesh.turned(x, z, [[0.09, y + 18.6], [0.04, y + 25]], 6, TRIM);
}

/** The porch on the drive: iron columns in pairs with curved brackets, under a hipped roof of tiles. */
function porch(work: Work, f: Frame): void {
  const { site, y, fine } = work;
  const { mesh, details } = site;
  const [half, out, gutter] = [9.1, 5.1, 4.28];
  // Flat iron eaves, then tiles up to the wall.
  mesh.floor(f.rect(-half, half, SET, out), y + gutter, shade(IRON, 0.8), [], true);
  const edge = [f.p(-half, SET), f.p(-half, out), f.p(half, out), f.p(half, SET)];
  sweep(mesh, edge, false, [[0, y + gutter], [0.12, y + gutter + 0.05], [0.12, y + gutter + 0.2], [0, y + gutter + 0.24]], IRON);
  mesh.floor(f.rect(-half, half, SET, out), y + gutter + 0.22, IRON);
  const at = (u: number, n: number, h: number): V3 => {
    const [x, z] = f.p(u, n);
    return [x, y + h, z];
  };
  const [u0, u1, n1, low, high] = [8.5, 5.9, 4.5, 4.55, 5.72];
  slope(mesh, [at(-u0, n1, low), at(u0, n1, low), at(u1, SET + 0.25, high), at(-u1, SET + 0.25, high)], f.u, TILES);
  slope(mesh, [at(u0, n1, low), at(u0, SET, low), at(u1, SET, high), at(u1, SET + 0.25, high)], [-f.n[0], -f.n[1]], TILES);
  slope(mesh, [at(-u0, SET, low), at(-u0, n1, low), at(-u1, SET + 0.25, high), at(-u1, SET, high)], f.n, TILES);
  // Iron lace along the eaves.
  const lace = (face: Face, from: number, to: number): void => {
    const bottom = y + gutter + 0.24;
    face.quad(from, to, bottom, bottom + 0.05, 0, IRON, details);
    face.quad(from, to, bottom + 0.38, bottom + 0.42, 0, IRON, details);
    const step = fine ? 0.2 : 0.6;
    const count = Math.max(1, Math.round((to - from) / step));
    for (let i = 0; i < count; i++) {
      const [a, b] = [from + ((to - from) * i) / count, from + ((to - from) * (i + 1)) / count];
      const m = (a + b) / 2;
      const thick = fine ? 0.022 : 0.05;
      details.panel(face.at(a, bottom + 0.05, 0), face.at(a + thick * 2, bottom + 0.05, 0), face.at(b, bottom + 0.38, 0), face.at(b - thick * 2, bottom + 0.38, 0), IRON);
      details.panel(face.at(b - thick * 2, bottom + 0.05, 0), face.at(b, bottom + 0.05, 0), face.at(a + thick * 2, bottom + 0.38, 0), face.at(a, bottom + 0.38, 0), IRON);
      if (fine) face.triangle([m - 0.06, bottom + 0.42], [m + 0.06, bottom + 0.42], [m, bottom + 0.54], 0, IRON, details);
    }
  };
  const front = new Face(site, f.p(-half, out), f.p(half, out));
  lace(front, 0, half * 2);
  const [right, left] = [new Face(site, f.p(half, out), f.p(half, SET)), new Face(site, f.p(-half, SET), f.p(-half, out))];
  for (const side of [right, left]) lace(side, 0, side.length);

  const post = (u: number, n: number): void => {
    const [x, z] = f.p(u, n);
    mesh.turned(x, z, [[0.15, y - 0.1], [0.15, y + 0.12], [0.1, y + 0.2], [0.1, y + 0.8], [0.07, y + 0.86], [0.065, y + 2.95], [0.1, y + 3], [0.1, y + 3.1], [0.06, y + 3.16], [0.06, y + gutter]], fine ? 10 : 6, IRON);
  };
  /** A quarter ring from a column up to the eaves, with a ring in its corner. */
  const bracket = (u: number, n: number, du: number, dn: number, reach: number): void => {
    const p = (k: number, h: number, w: number): V3 => at(u + du * k + dn * w, n + dn * k - du * w, h);
    const steps = fine ? 8 : 4;
    for (let i = 0; i < steps; i++) {
      const [a, b] = [(i / steps) * (Math.PI / 2), ((i + 1) / steps) * (Math.PI / 2)];
      const q = (t: number, r: number): P => [reach * (1 - Math.cos(t)) - (r ? 0.08 * Math.cos(t) : 0) + 0.06, 3.12 + (gutter - 3.12) * Math.sin(t) + (r ? 0.08 * Math.sin(t) : 0) - 0.02];
      const [c0, c1, d0, d1] = [q(a, 0), q(b, 0), q(a, 1), q(b, 1)];
      for (const w of [0.03]) details.panel(p(...c0, w), p(...c1, w), p(...d1, w), p(...d0, w), IRON);
      if (fine) details.panel(p(...c0, -0.03), p(...c0, 0.03), p(...c1, 0.03), p(...c1, -0.03), shade(IRON, 0.8));
    }
    if (!fine) return;
    const [ck, ch, r] = [reach * 0.72, gutter - 0.2, 0.15];
    for (let i = 0; i < 12; i++) {
      const [a, b] = [(i / 12) * Math.PI * 2, ((i + 1) / 12) * Math.PI * 2];
      details.panel(p(ck + Math.cos(a) * r, ch + Math.sin(a) * r, 0.03), p(ck + Math.cos(b) * r, ch + Math.sin(b) * r, 0.03), p(ck + Math.cos(b) * (r - 0.05), ch + Math.sin(b) * (r - 0.05), 0.03), p(ck + Math.cos(a) * (r - 0.05), ch + Math.sin(a) * (r - 0.05), 0.03), IRON);
    }
    for (let k = 1; k < 4; k++) {
      const c = (reach * k) / 6;
      details.panel(p(c, 3.5 + k * 0.16, 0.02), p(c + 0.03, 3.5 + k * 0.16, 0.02), p(c + 0.16, gutter, 0.02), p(c + 0.13, gutter, 0.02), IRON);
    }
  };
  const urn = (u: number, n: number): void => {
    const [x, z] = f.p(u, n);
    const h = y + gutter + 0.22;
    mesh.box(x, z, f.u[0], f.u[1], 0.5, 0.5, h, h + 0.34, IRON, IRON, true);
    mesh.turned(x, z, [[0.14, h + 0.34], [0.08, h + 0.42], [0.24, h + 0.62], [0.28, h + 0.72], [0.05, h + 0.76]], fine ? 12 : 6, IRON);
  };
  const row = 4.26;
  for (const u of [-6.25, -2.26, 2.26, 6.25]) {
    for (const d of [-0.24, 0.24]) post(u + d, row);
    // The pair stands on one pierced pedestal.
    const pedestal = new Face(site, f.p(u - 0.3, row + 0.06), f.p(u + 0.3, row + 0.06));
    pedestal.slab(-0.04, 0.64, y + 0.76, y + 0.84, -0.06, 0.3, IRON, details);
    for (const h of [0.14, 0.44]) pedestal.quad(0.06, 0.54, y + h, y + h + 0.05, 0, IRON, details);
    for (const c of [0.22, 0.38]) pedestal.quad(c - 0.025, c + 0.025, y + 0.1, y + 0.76, 0, IRON, details);
    for (const s of [-1, 1]) {
      bracket(u + s * 0.24, row, s, 0, 1.15);
      bracket(u + s * 0.24, row, 0, 1, 0.75);
    }
    urn(u, 4.75);
    const [x, z] = f.p(u, row);
    site.blockers.circles.push([x, z, 0.4, y - 0.5, y + 4]);
  }
  for (const s of [-1, 1]) for (const n of [0.35, 0.85]) {
    post(s * 8.5, n);
    bracket(s * 8.5, n, 0, n > 0.5 ? 1 : -1, n > 0.5 ? 1.1 : 0.5);
    if (n > 0.5) {
      bracket(s * 8.5, n, -s, 0, 1.1);
      urn(s * 8.75, n - 0.25);
      const [x, z] = f.p(s * 8.5, 0.6);
      site.blockers.circles.push([x, z, 0.4, y - 0.5, y + 4]);
    }
  }
}

/** A hipped roof on a plain attic wall, with a carved board under its eaves and iron lace along the ridge. */
function attic(work: Work, f: Frame, [u0, u1]: P, [n0, n1]: P, eave: number, rise: number): void {
  const { site, y, fine } = work;
  const { mesh, details } = site;
  mesh.walls(f.rect(u0 + 0.7, u1 - 0.7, n0 + 0.7, n1 - 0.7), y + 16.6, y + eave + 0.2, paint('#8b8579'));
  pitched(site, f, [u0 + 0.05, u1 - 0.05], [n0 + 0.05, n1 - 0.05], y + eave, rise, TILES, { over: 0.05 });
  mesh.floor(f.rect(u0, u1, n0, n1), y + eave - 0.01, shade(TRIM, 0.7), [], true);
  const ring = f.rect(u0, u1, n0, n1);
  ring.forEach((a, i) => {
    const face = new Face(site, a, ring[(i + 1) % 4]!);
    face.quad(0, face.length, y + eave - 0.2, y + eave + 0.03, 0, TRIM, details);
    const step = fine ? 0.26 : 0.8;
    const count = Math.round(face.length / step);
    for (let k = 0; k < count; k++) {
      const c = ((k + 0.5) * face.length) / count;
      face.triangle([c, y + eave - 0.4], [c + face.length / count / 2, y + eave - 0.2], [c - face.length / count / 2, y + eave - 0.2], 0, TRIM, details);
    }
  });
  const long = u1 - u0 > n1 - n0;
  const half = Math.min(u1 - u0, n1 - n0) / 2;
  const m: P = [(u0 + u1) / 2, (n0 + n1) / 2];
  const [a, b] = long ? [f.p(u0 + half, m[1]), f.p(u1 - half, m[1])] : [f.p(m[0], n1 - half), f.p(m[0], n0 + half)];
  const top = y + eave + rise;
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  // A finial at both ends, and one alone on a small roof.
  for (const [x, z] of l > 1 ? [a, b] : [[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as P]) {
    details.turned(x, z, [[0.06, top - 0.1], [0.05, top + 0.5], [0.12, top + 0.6], [0.04, top + 0.72], [0.02, top + 1.25]], 6, IRON);
    details.box(x, z, f.u[0], f.u[1], 0.5, 0.04, top + 0.85, top + 0.9, IRON);
  }
  if (l < 1) return;
  const face = new Face(site, a, b);
  for (const h of [0.08, 0.5]) face.quad(0, l, top + h, top + h + 0.035, 0, IRON, details);
  const step = fine ? 0.34 : 1.4;
  for (let u = step / 2; u < l; u += step) {
    face.quad(u - 0.018, u + 0.018, top, top + 0.62, 0, IRON, details);
    if (fine) face.quad(u + step / 2 - 0.05, u + step / 2 + 0.05, top + 0.24, top + 0.34, 0, IRON, details);
  }
}

/** Two floors of open verandas over a round-arched walk. */
function veranda(work: Work, a: P, b: P, eave: number): void {
  const { site, y, fine } = work;
  const { mesh, details } = site;
  const face = new Face(site, a, b);
  const l = face.length;
  const count = Math.max(1, Math.round(l / 4.6));
  const gap = l / count;
  const storey = (eave - LEDGE) / 2;
  const deep = 2;
  for (let i = 0; i < count; i++) {
    const [u0, u1] = [gap * i, gap * (i + 1)];
    const m = (u0 + u1) / 2;
    walk(work, face, u0, u1, m, Math.min(3.1, gap - 1), 4.75, false, deep);
    for (let k = 0; k < 2; k++) {
      const [low, high] = [y + LEDGE + storey * k, y + LEDGE + storey * (k + 1)];
      const [p, q, beam] = [u0 + 0.32, u1 - 0.32, high - 0.75];
      face.quad(u0, u1, beam, high, 0, WHITE);
      face.quad(u0, u1, low, beam, -deep, shade(WHITE, 0.72));
      mesh.panel(face.at(u0, low + 0.05, 0), face.at(u1, low + 0.05, 0), face.at(u1, low + 0.05, -deep), face.at(u0, low + 0.05, -deep), FLOOR);
      mesh.panel(face.at(u0, beam, -deep), face.at(u1, beam, -deep), face.at(u1, beam, 0), face.at(u0, beam, 0), shade(WHITE, 0.6));
      light(work, face, m, 1.5, low + 0.05, low + 2.6, -deep + 0.05, 4, 5, true);
      // Green balusters under a white rail, and slats across the top.
      face.quad(p, q, low, low + 0.2, 0.02, TRIM, details);
      face.slab(p, q, low + 0.86, low + 1, -0.1, 0.24, TRIM, details);
      const n = Math.round((q - p) / 0.26);
      if (fine) for (let j = 0; j < n; j++) {
        const [x, z] = face.xz(p + ((j + 0.5) * (q - p)) / n, -0.1);
        details.turned(x, z, [[0.05, low + 0.2], [0.1, low + 0.42], [0.045, low + 0.68], [0.08, low + 0.86]], 5, GREEN);
      } else face.quad(p, q, low + 0.2, low + 0.86, -0.1, GREEN, details);
      face.quad(p, q, beam - 0.62, beam, -0.14, BLIND, details);
      if (fine) for (let j = 1; j < 5; j++) face.quad(p, q, beam - 0.62 + j * 0.124 - 0.015, beam - 0.62 + j * 0.124 + 0.015, -0.12, shade(BLIND, 0.55), details);
    }
  }
  for (let i = 0; i <= count; i++) {
    const u = Math.min(l - 0.32, Math.max(0.32, gap * i));
    for (let k = 0; k < 2; k++) {
      const low = y + LEDGE + storey * k;
      face.box(u - 0.32, u + 0.32, low, low + storey - 0.7, -0.3, 0.06, TRIM, mesh, false);
      face.box(u - 0.38, u + 0.38, low + storey - 0.95, low + storey - 0.78, -0.3, 0.13, TRIM, details);
    }
    face.box(u - 0.26, u + 0.26, y - 0.2, y + LEDGE - 0.3, 0, 0.1, TRIM, details, false);
  }
  for (const h of [LEDGE - 0.1, LEDGE + storey - 0.1]) face.box(0, l, y + h - 0.1, y + h + 0.1, 0, 0.22, TRIM, mesh);
}

/** The whole building. `fine` draws every baluster and glazing bar, for the export. */
export function rafflesMain(site: Site, y: number, fine = false): void {
  // The middle of the front on Beach Road, and its right corner.
  const f = new Frame([169.27, 192.67], [176.31, 182.33]);
  const work: Work = { site, f, y, fine };
  const { mesh } = site;
  const [c, s] = [Math.cos(TURN), Math.sin(TURN)];
  const corner: P = [HALF, SET];
  const tip: P = [HALF + END * c, SET + END * s];
  const far: P = [tip[0] + 7.6 * s, tip[1] - 7.6 * c];
  const side = 16.5;
  const k = (far[0] - side) / c;
  const inner: P = [side, far[1] - k * s];
  const right = [corner, tip, far, inner];
  const path = [...right.map(([u, n]): P => [-u, n]).reverse(), ...right].map(([u, n]) => f.p(u, n));

  // The front: two bays, the gable, two bays.
  const face = new Face(site, f.p(-HALF, SET), f.p(HALF, SET));
  const m = HALF;
  for (const w of [-1, 1]) {
    const range = (a: number, b: number): P => (w < 0 ? [m - b, m - a] : [m + a, m + b]);
    grand(work, face, ...range(4.72, 8.6), m + w * 6.44);
    grand(work, face, ...range(8.6, HALF), m + w * 10.72);
    const order = (list: number[]): number[] => list.map((u) => m + w * u).sort((p, q) => p - q);
    trio(work, face, ...range(4.72, 8.6), order([5.1, 6.38, 7.62]));
    trio(work, face, ...range(8.6, HALF), order([9.36, 10.62, 11.86]));
    for (const u of [8.58, HALF - 0.14]) {
      pillar(work, face, m + w * u, y + LEDGE + 0.4, y + 10.44, u > 9 ? 0.26 : 0.48);
      pillar(work, face, m + w * u, y + 11.74, y + 15.32, u > 9 ? 0.26 : 0.48);
    }
  }
  portico(work, face);
  // The walk on the ground floor, behind the porch.
  const arches = [-10.72, -6.45, -2.15, 2.15, 6.45, 10.72];
  arches.forEach((u, i) => {
    const [a, b] = [i ? (u + arches[i - 1]!) / 2 : -HALF, i < 5 ? (u + arches[i + 1]!) / 2 : HALF];
    walk(work, face, m + a, m + b, m + u, Math.min(3, (b - a) - 0.9), 4.7, Math.abs(u) > 9);
  });
  face.steps(m - 8.5, m + 8.5, y, y + 0.45, 0.1, 0.9, FLOOR);

  // The two ends, on the three sides that show.
  for (const w of [-1, 1]) {
    const at = ([u, n]: P): P => f.p(w * u, n);
    const wall = (a: P, b: P): Face => (w > 0 ? new Face(site, at(a), at(b)) : new Face(site, at(b), at(a)));
    const [near, end, back] = [wall(corner, tip), wall(tip, far), wall(far, inner)];
    const flip = (t: Face, list: number[]): number[] => (w > 0 ? list : list.map((u) => t.length - u).reverse());
    const { details } = site;
    for (const [t, squares, slim, posts] of [
      [near, [1.95, 4.05], [1.5, 2.74, 3.98], [0.16, 5.2, 5.55]],
      [end, [1.75, 3.8, 5.85], [2.55, 3.8, 5.05], [0.25, 0.75, 6.85, 7.35]],
      [back, [1.9, k - 1.9], [k / 2 - 1.25, k / 2, k / 2 + 1.25], [0.25, k - 0.25]],
    ] as const) {
      const l = t.length;
      const list = flip(t, [...squares]);
      list.forEach((u, i) => {
        const [a, b] = [i ? (u + list[i - 1]!) / 2 : 0, i + 1 < list.length ? (u + list[i + 1]!) / 2 : l];
        opening(work, t, a, b, y + LEDGE, y + 10.5, u, 1.3, y + 6.96, y + 9.42, false, 4, 7);
        t.quad(u - 0.65, u + 0.65, y + 8.88, y + 8.98, -0.1, LEAF, details);
        // Two frames, one round the other.
        for (const [d, n] of [[0.12, 0.1], [0.3, 0.05]] as P[]) {
          for (const e of [-1, 1]) t.box(u + e * (0.65 + d) - 0.06, u + e * (0.65 + d) + 0.06, y + 6.96, y + 9.42 + d, 0, n, TRIM, details, false);
          t.box(u - 0.71 - d, u + 0.71 + d, y + 9.36 + d, y + 9.48 + d, 0, n, TRIM, details);
        }
        t.box(u - 0.95, u + 0.95, y + 6.78, y + 6.96, 0, 0.18, TRIM, details);
      });
      trio(work, t, 0, l, flip(t, [...slim]));
      for (const u of flip(t, [...posts])) {
        pillar(work, t, u, y + LEDGE + 0.4, y + 10.44, 0.3);
        pillar(work, t, u, y + 11.74, y + 15.32, 0.3);
      }
      const bays = l > 7 ? 2 : 1;
      // The rooms behind turn the corner too.
      const turns: P = t === near ? [0, 1.4] : t === end ? [1.4, 1.4] : [1.4, 0];
      const cut: P = w > 0 ? turns : [turns[1], turns[0]];
      for (let i = 0; i < bays; i++) walk(work, t, (l * i) / bays, (l * (i + 1)) / bays, (l * (i + 0.5)) / bays, Math.min(3, l / bays - 1.2), 4.7, true, 1.4, [i ? 0 : cut[0], i + 1 < bays ? 0 : cut[1]]);
    }
    // A small roof over each end.
    const [cu, cn] = [(corner[0] + far[0]) / 2 + 0.6, (corner[1] + far[1]) / 2 - 0.5];
    const g = new Frame(f.p(w * cu, cn), f.p(w * cu + c, cn + w * s));
    attic(work, g, [-2.3, 2.3], [-3.1, 3.1], 18.45, 1.5);
  }
  bands(work, path);
  mesh.floor(path, y + 16.75, paint('#b9b4a9'));
  attic(work, f, [-12, 12], [-7.9, -2.6], 18.65, 1.35);
  porch(work, f);

  // The long house, with verandas on every side, and a court near its far end.
  const [eave, back, step, wide, narrow] = [15.2, -111.8, -61.7, 16.5, 14.3];
  const start = inner[1];
  const outline: P[] = [[wide, start], [wide, step], [narrow, step], [narrow, back], [-narrow, back], [-narrow, step], [-wide, step], [-wide, start]];
  outline.slice(1).forEach((q, i) => {
    const p = outline[i]!;
    if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 4) veranda(work, f.p(...p), f.p(...q), eave);
    else new Face(site, f.p(...p), f.p(...q)).quad(0, 2.2, y - 0.3, y + eave, 0, WHITE);
  });
  const house = outline.map(([u, n]) => f.p(u, n));
  const court = f.rect(-4.6, 3.4, -95.7, -75.9);
  sweep(mesh, house, false, [[0, y + eave - 0.5], [0.12, y + eave - 0.46], [0.12, y + eave - 0.3], [0.5, y + eave - 0.2], [0.5, y + eave], [-0.4, y + eave + 0.04]], TRIM);
  mesh.walls([...court].reverse(), y, y + eave, WHITE);
  mesh.floor(house, y + eave, paint('#b9b4a9'), [court]);
  mesh.floor(court, y + 0.1, FLOOR);
  const roof = (u: P, n: P, rise: number): void => pitched(site, f, u, n, y + eave + 0.02, rise, TILES, { over: 0.35, gable: WHITE });
  roof([-wide, -5.2], [step, start - 1], 3.2);
  roof([5.2, wide], [step, start - 1], 3.2);
  roof([-5.2, 5.2], [step + 0.4, start - 1.5], 2.8);
  roof([-narrow, -4.7], [back, step - 0.4], 2.9);
  roof([3.5, narrow], [back, step - 0.4], 2.9);
  roof([-6, 5], [-75.8, step - 0.4], 3);
  roof([-6, 5], [back, -95.8], 3);
}
