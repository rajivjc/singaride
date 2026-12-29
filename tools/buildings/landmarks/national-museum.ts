/**
 * National Museum: the house of 1887 with its porch, two wings, end pavilions and dome, the long
 * block behind it, and the glass round and hall at the back.
 *
 * Measured from four photos on Wikimedia Commons, with the mapped outline as the scale. They agree
 * to about 0.3 m on the front and 0.5 m on the dome. The coat of arms in the gables is a plain
 * shape. Not seen in any photo: the back of the front house, and the heights of the new hall.
 */
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import { circle, inset, type P, type Ring } from '../shape.ts';
import { Face, Frame, pitched, shade, sweep } from './civic-district/face.ts';
import type { Landmark } from './index.ts';
import { ball, groundAt, lit, paint, someoneIn } from './kit.ts';

const WALL = paint('#b3a797');
const TRIM = paint('#e6e1d7');
const GROOVE = shade(TRIM, 0.72);
const LEAF = paint('#a9b0b4');
const PANE = paint('#4d5456');
const DARK = paint('#33322f');
const TILES = paint('#a4482f', 'tiles');
const ZINC = paint('#969a9e');
const SCALE = paint('#a6aaad');
const PANEL = paint('#8c8152');
const HALL = paint('#6d7174');
const ROUND = paint('#6f8580');
const STEP = paint('#b9b2a5');

/** Walls stand this far inside the mapped outline, which follows the eaves. */
const IN = 1.03;
/** Heights over the street: plinth, foot of the lower beam, ledge between the floors, upper beam, main cornice, balustrade. */
const [PLINTH, BEAM, LEDGE, HEAD, TOP, RAIL] = [0.93, 6.22, 7.42, 12.33, 13.76, 14.86];
/** The main arches spring here, and the dome has its middle here. */
const DOME = 19.95;
const HUB = -17.3;

interface Work {
  site: Site;
  y: number;
  fine: boolean;
}

/** Points on a round arch, from left to right. */
const arc = (m: number, y: number, r: number, count: number): P[] =>
  Array.from({ length: count + 1 }, (_, i): P => [m - Math.cos((i / count) * Math.PI) * r, y + Math.sin((i / count) * Math.PI) * r]);

/** A flat strip in the plane of the wall between two points. */
function strip(face: Face, [a, b]: P, [c, d]: P, wide: number, n: number, p: Paint): void {
  const l = Math.hypot(c - a, d - b) || 1;
  const [dx, dy] = [((d - b) / l) * wide * 0.5, (-(c - a) / l) * wide * 0.5];
  face.work.details.panel(face.at(a + dx, b + dy, n), face.at(c + dx, d + dy, n), face.at(c - dx, d - dy, n), face.at(a - dx, b - dy, n), p);
}

/** Two slatted leaves, or panes, with a fan of glass if the head is round. */
function sash({ site, fine }: Work, face: Face, m: number, w: number, low: number, high: number, round: boolean, n: number, glass = false): void {
  const { mesh, details } = site;
  const r = w / 2;
  const spring = round ? high - r : high;
  const pane = someoneIn(face.at(m, low), 0.55) ? lit(PANE) : PANE;
  face.quad(m - r, m + r, low, spring, n, glass ? pane : LEAF, mesh);
  if (round) {
    const top = arc(m, spring, r, fine ? 12 : 6);
    for (let i = 0; i + 1 < top.length; i++) face.triangle([m, spring], top[i + 1]!, top[i]!, n, pane);
    face.quad(m - r, m + r, spring - 0.05, spring + 0.05, n + 0.05, LEAF, details);
    if (fine) for (const t of [36, 72, 108, 144]) {
      const [c, s] = [Math.cos((t * Math.PI) / 180), Math.sin((t * Math.PI) / 180)];
      strip(face, [m + c * 0.1, spring + s * 0.1], [m + c * r, spring + s * r], 0.035, n + 0.04, LEAF);
    }
  }
  const bar = glass ? LEAF : shade(LEAF, 0.45);
  face.quad(m - (glass ? 0.05 : 0.02), m + (glass ? 0.05 : 0.02), low, spring, n + 0.05, bar, details);
  if (glass) {
    if (fine) for (const u of [m - r + 0.04, m + r - 0.04]) face.quad(u - 0.04, u + 0.04, low, spring, n + 0.05, LEAF, details);
    for (let i = 1; i < 4; i++) face.quad(m - r, m + r, low + ((spring - low) * i) / 4 - 0.03, low + ((spring - low) * i) / 4 + 0.03, n + 0.05, LEAF, details);
  } else if (fine) {
    for (const s of [-1, 1]) for (const [a, b] of [[0.05, 0.47], [0.53, 0.95]] as P[]) {
      const [y0, y1] = [low + (spring - low) * a, low + (spring - low) * b];
      const count = Math.max(3, Math.round((y1 - y0) / 0.17));
      for (let i = 0; i < count; i++) {
        const h = y0 + ((y1 - y0) * i) / count;
        face.quad(m + s * r * 0.52 - r * 0.32, m + s * r * 0.52 + r * 0.32, h, h + 0.05, n + 0.03, shade(LEAF, 0.55), details);
      }
    }
  } else face.quad(m - r, m + r, low + (spring - low) * 0.48, low + (spring - low) * 0.52, n + 0.04, shade(LEAF, 0.6), details);
}

/** A flat pillar of the upper floor, with scrolls at its head. */
function pillar({ site, y, fine }: Work, face: Face, u: number): void {
  const { mesh, details } = site;
  const [a, b] = [y + LEDGE, y + HEAD];
  const h = 0.29;
  face.quad(u - h, u + h, a, b, 0.2, TRIM, mesh);
  details.panel(face.at(u + h, a, 0.2), face.at(u + h, a), face.at(u + h, b), face.at(u + h, b, 0.2), shade(TRIM, 0.82));
  details.panel(face.at(u - h, a), face.at(u - h, a, 0.2), face.at(u - h, b, 0.2), face.at(u - h, b), shade(TRIM, 0.82));
  face.box(u - 0.4, u + 0.4, a, a + 0.26, 0, 0.3, TRIM, details, false);
  if (fine) face.box(u - 0.34, u + 0.34, a + 0.26, a + 0.36, 0, 0.25, TRIM, details, false);
  face.box(u - 0.44, u + 0.44, b - 0.16, b, 0, 0.36, TRIM, details);
  if (!fine) {
    face.box(u - 0.42, u + 0.42, b - 0.5, b - 0.16, 0, 0.27, TRIM, details);
    return;
  }
  face.box(u - 0.33, u + 0.33, b - 0.42, b - 0.16, 0, 0.27, TRIM, details);
  face.box(u - 0.32, u + 0.32, b - 0.66, b - 0.6, 0, 0.23, TRIM, details);
  // A ring in the frieze over it.
  face.disc(u, y + 12.98, 0.2, 0.03, GROOVE);
  face.disc(u, y + 12.98, 0.15, 0.04, TRIM);
  for (const s of [-1, 1]) {
    const c: P = [u + s * 0.32, b - 0.33];
    for (let i = 0; i < 10; i++) {
      const at = (k: number, n: number): V3 => face.at(c[0] + Math.cos((k / 10) * Math.PI * 2) * 0.16, c[1] + Math.sin((k / 10) * Math.PI * 2) * 0.16, n);
      details.panel(at(i, 0.32), at(i, 0), at(i + 1, 0), at(i + 1, 0.32), shade(TRIM, 0.85));
    }
    face.disc(c[0], c[1], 0.16, 0.32, TRIM);
    face.disc(c[0], c[1], 0.07, 0.335, GROOVE);
  }
}

type Hood = 'triangle' | 'segment' | 'none';

/** One window of the upper floor with its frame, sill and hood, and the slot for air over it. */
function upper(work: Work, face: Face, u0: number, u1: number, m: number, round: boolean, hood: Hood, more: { w?: number; glass?: boolean; blank?: boolean } = {}): void {
  const { site, y, fine } = work;
  const { details } = site;
  const { w = round ? 1.14 : 1.36, glass = false } = more;
  const [low, high, mid] = [y + LEDGE, y + HEAD + 0.02, y + 10.95];
  const [sill, head] = [y + 7.9, y + (round ? 10.02 : 10.2)];
  face.bay(u0, u1, low, mid, WALL, { w, sill, head, arch: round ? 'round' : 'flat', depth: 0.22, fill: 'none' }, m);
  sash(work, face, m, w, sill, head, round, -0.2, glass);
  face.bay(u0, u1, mid, high, WALL, { w: 1.2, sill: y + 11.38, head: y + 11.88, arch: 'flat', depth: 0.2, fill: 'dark' }, m);
  // Frame of the slot.
  for (const [a, b, c, d] of [[-0.74, 0.74, 11.88, 12.02], [-0.74, -0.6, 11.38, 11.88], [0.6, 0.74, 11.38, 11.88], [-0.74, 0.74, 11.26, 11.38]] as const) face.quad(m + a, m + b, y + c, y + d, 0.06, TRIM, details);
  if (fine) for (let i = 1; i < 4; i++) face.quad(m - 0.6, m + 0.6, y + 11.38 + i * 0.125 - 0.02, y + 11.38 + i * 0.125 + 0.04, -0.1, shade(LEAF, 0.7), details);

  const h = w / 2;
  const top = y + 10.35;
  // A flat frame, wider at the sides where the brackets are.
  for (const s of [-1, 1]) {
    const [a, b] = s < 0 ? [m - h - 0.36, m - h] : [m + h, m + h + 0.36];
    face.quad(a, b, sill, top, 0.08, TRIM, details);
    if (!fine) continue;
    if (s < 0) details.panel(face.at(a, sill, 0), face.at(a, sill, 0.08), face.at(a, top, 0.08), face.at(a, top, 0), shade(TRIM, 0.8));
    else details.panel(face.at(b, sill, 0.08), face.at(b, sill, 0), face.at(b, top, 0), face.at(b, top, 0.08), shade(TRIM, 0.8));
    if (hood !== 'none') {
      const c = m + s * (h + 0.25);
      face.box(c - 0.1, c + 0.1, top - 0.75, top, 0.08, 0.2, TRIM, details);
      face.box(c - 0.08, c + 0.08, top - 0.95, top - 0.75, 0.08, 0.14, TRIM, details);
    }
  }
  if (round) {
    const spring = head - h;
    const line = arc(m, spring, h, 8);
    line.slice(1).forEach((q, i) => {
      const p = line[i]!;
      details.panel(face.at(...p, 0.08), face.at(...q, 0.08), face.at(q[0], top, 0.08), face.at(p[0], top, 0.08), TRIM);
    });
  } else face.quad(m - h, m + h, head, top, 0.08, TRIM, details);
  face.box(m - h - 0.45, m + h + 0.45, sill - 0.2, sill, 0, 0.24, TRIM, details, fine);
  if (fine) for (const s of [-1, 1]) face.box(m + s * (h + 0.2) - 0.12, m + s * (h + 0.2) + 0.12, sill - 0.42, sill - 0.2, 0, 0.16, TRIM, details);
  const reach = h + 0.56;
  face.box(m - reach, m + reach, top, top + 0.16, 0, 0.32, TRIM, details);
  if (hood === 'none') return;
  const rise = hood === 'triangle' ? 0.5 : 0.42;
  const count = hood === 'triangle' ? 2 : fine ? 10 : 4;
  const p = (i: number): P => {
    const t = (i / count) * 2 - 1;
    return [m + t * reach, top + 0.16 + (hood === 'triangle' ? 1 - Math.abs(t) : 1 - t * t) * rise];
  };
  for (let i = 0; i < count; i++) {
    const [a, b] = [p(i), p(i + 1)];
    details.panel(face.at(a[0], top + 0.16, 0.12), face.at(b[0], top + 0.16, 0.12), face.at(b[0], b[1] + 0.02, 0.12), face.at(a[0], a[1] + 0.02, 0.12), TRIM);
    face.rake(a[0], a[1], b[0], b[1], 0.14, 0, 0.34, TRIM, details);
  }

}

/** White stone of the lower floor: level grooves, and grooves fanned out over an arch. */
function grooves({ site, y, fine }: Work, face: Face, u0: number, u1: number, arch?: { m: number; r: number; spring: number }): void {
  const { details } = site;
  const [low, high] = [y + PLINTH, y + BEAM];
  const step = fine ? 0.44 : 0.88;
  const reach = arch ? arch.r + 0.12 : 0;
  for (let i = 1; low + i * step < high - 0.05; i++) {
    const h = low + i * step;
    if (!arch) face.quad(u0, u1, h - 0.025, h + 0.025, 0.012, GROOVE, details);
    else if (h < arch.spring + 0.1) {
      face.quad(u0, arch.m - reach, h - 0.025, h + 0.025, 0.012, GROOVE, details);
      face.quad(arch.m + reach, u1, h - 0.025, h + 0.025, 0.012, GROOVE, details);
    }
  }
  if (!arch) return;
  const count = Math.round((Math.PI * arch.r) / (fine ? 0.36 : 0.6));
  for (let i = 0; i <= count; i++) {
    const t = (i / count) * Math.PI;
    const [c, s] = [Math.cos(t), Math.sin(t)];
    const far = Math.min(s > 0.01 ? (high - arch.spring) / s : 99, c > 0.01 ? (u1 - arch.m) / c : 99, c < -0.01 ? (arch.m - u0) / -c : 99);
    if (far > reach + 0.1) strip(face, [arch.m + c * reach, arch.spring + s * reach], [arch.m + c * far, arch.spring + s * far], 0.05, 0.012, GROOVE);
  }
}

/** A moulded ring round an arch and down its sides. */
function rim({ site, fine }: Work, face: Face, m: number, r: number, spring: number, low: number, wide: number, n: number): void {
  const { details } = site;
  const [inner, outer] = [arc(m, spring, r, fine ? 14 : 6), arc(m, spring, r + wide, fine ? 14 : 6)];
  for (let i = 0; i + 1 < inner.length; i++) {
    details.panel(face.at(...inner[i]!, n), face.at(...inner[i + 1]!, n), face.at(...outer[i + 1]!, n), face.at(...outer[i]!, n), TRIM);
    if (fine) details.panel(face.at(...outer[i]!, n), face.at(...outer[i + 1]!, n), face.at(...outer[i + 1]!, 0), face.at(...outer[i]!, 0), shade(TRIM, 0.8));
  }
  if (low >= spring) return;
  face.quad(m - r - wide, m - r, low, spring, n, TRIM, details);
  face.quad(m + r, m + r + wide, low, spring, n, TRIM, details);
}

/** A window of the lower floor: in an arcade of white stone, or in a grey wall with stones round it. */
function lower(work: Work, face: Face, u0: number, u1: number, m: number, style: 'arcade' | 'stones' | 'plain', glass = false): void {
  const { site, y, fine } = work;
  const { details } = site;
  const [w, sill, head] = [1.4, y + 2.05, y + 4.95];
  const [r, spring] = [w / 2, head - w / 2];
  face.bay(u0, u1, y - 0.3, y + BEAM + 0.02, style === 'arcade' ? TRIM : WALL, { w, sill, head, arch: 'round', depth: 0.3, fill: 'none' }, m);
  sash(work, face, m, w, sill, head, true, -0.28, glass);
  if (style === 'arcade') {
    grooves(work, face, u0, u1, { m, r: r + 0.2, spring });
    rim(work, face, m, r, spring, sill, 0.2, 0.06);
    // Balusters under the window.
    face.quad(m - r - 0.2, m + r + 0.2, y + 1.05, sill - 0.14, 0.015, GROOVE, details);
    if (fine) for (let i = 0; i < 6; i++) {
      const [x, z] = face.xz(m + (i - 2.5) * 0.28, 0.06);
      details.turned(x, z, [[0.05, y + 1.05], [0.1, y + 1.3], [0.05, y + 1.62], [0.08, y + 1.9]], 6, TRIM);
    }
  } else if (style === 'stones') {
    // Long and short stones by turns, up the sides and round the arch.
    const count = 6;
    const gap = (spring - sill) / count;
    for (let i = 0; i < count; i++) for (const s of [-1, 1]) {
      const reach = r + (i % 2 ? 0.24 : 0.48);
      const [a, b] = s < 0 ? [m - reach, m - r] : [m + r, m + reach];
      if (fine) face.box(a, b, sill + gap * i, sill + gap * (i + 1) - 0.03, 0, 0.12, TRIM, details, false);
      else face.quad(a, b, sill + gap * i, sill + gap * (i + 1) - 0.03, 0.05, TRIM, details);
    }
    face.voussoirs(m, spring, r, 0.46, TRIM, fine ? 13 : 7);
  } else {
    rim(work, face, m, r, spring, sill, 0.26, 0.1);
    face.box(m - 0.16, m + 0.16, head - 0.1, head + 0.42, 0, 0.2, TRIM, details);
  }
  face.box(m - r - 0.32, m + r + 0.32, sill - 0.18, sill, 0, 0.2, TRIM, details, fine);
}

/** A pillar of the lower floor, built of level courses. */
function stack({ site, y, fine }: Work, face: Face, u: number, wide: number): void {
  const { mesh, details } = site;
  const [a, b] = [y + PLINTH, y + BEAM];
  face.box(u - wide / 2, u + wide / 2, a, b, 0, 0.14, TRIM, mesh, false);
  for (let i = 1; a + i * 0.44 < b - 0.05; i += fine ? 1 : 2) face.quad(u - wide / 2, u + wide / 2, a + i * 0.44 - 0.025, a + i * 0.44 + 0.025, 0.152, GROOVE, details);
}

interface Wall {
  bays: number;
  /** Clear wall before the first and after the last bay. */
  edge?: number;
  below: 'arcade' | 'stones' | 'plain' | 'none';
  round?: boolean;
  hoods: Hood[];
  /** Pillars at both ends, doubled on corners. */
  ends?: number[];
  glass?: boolean;
}

/** Both floors of a stretch of wall. */
function wall(work: Work, a: P, b: P, w: Wall): Face {
  const { site, y } = work;
  const face = new Face(site, a, b);
  const l = face.length;
  const { bays, edge = 0.45, below, round = false, hoods, glass = false } = w;
  if (!bays) {
    if (below !== 'none') face.quad(0, l, y - 0.3, y + BEAM + 0.02, 0, below === 'arcade' ? TRIM : WALL);
    face.quad(0, l, y + LEDGE, y + HEAD + 0.02, 0, WALL);
    return face;
  }
  const gap = (l - edge * 2) / bays;
  for (let i = 0; i < bays; i++) {
    const [u0, u1, m] = [i ? edge + gap * i : 0, i + 1 < bays ? edge + gap * (i + 1) : l, edge + gap * (i + 0.5)];
    if (below !== 'none') lower(work, face, u0, u1, m, below, glass);
    upper(work, face, u0, u1, m, round, hoods[i % hoods.length]!, { glass });
  }
  const posts = [...Array.from({ length: bays - 1 }, (_, i) => edge + gap * (i + 1)), ...(w.ends ?? [edge, l - edge])];
  for (const u of posts) {
    pillar(work, face, u);
    if (below === 'stones' || below === 'plain') stack(work, face, u, below === 'stones' ? 0.9 : 0.7);
  }
  return face;
}

/** Beams, ledges and cornice round a whole house, with its balustrade. `gaps` are walls that end in a gable, and `count` walls from
 * `first` on stand on arches or columns. */
function crown(work: Work, ring: Ring, gaps: number[], [first, count]: P, solid: number[] = []): void {
  const { site, y, fine } = work;
  const { mesh, details } = site;
  const s = (profile: P[], p = TRIM, into = mesh): void => sweep(into, ring, true, profile.map(([out, h]): P => [out, y + h]), p);
  // The plinth runs from one open side round to the next.
  const path = Array.from({ length: ring.length - count + 1 }, (_, i) => ring[(first + count + i) % ring.length]!);
  sweep(mesh, path, false, [[0.1, y - 0.3], [0.1, y + PLINTH - 0.08], [0, y + PLINTH]], TRIM);
  mesh.walls(ring, y + 6.6, y + LEDGE, WALL);
  mesh.walls(ring, y + HEAD, y + TOP, TRIM);
  s([[0, BEAM], [0.16, BEAM + 0.02], [0.16, 6.55], [0, 6.62]]);
  s([[0, 7], [0.32, 7.03], [0.32, 7.12], [0.45, 7.24], [0.45, 7.32], [0, LEDGE]]);
  s([[0, HEAD], [0.22, HEAD + 0.02], [0.22, HEAD + 0.36], [0.27, HEAD + 0.42], [0, HEAD + 0.46]]);
  s([[0, 13.22], [0.22, 13.25], [0.22, 13.46], [0.55, 13.48], [0.55, 13.57], [0.74, 13.7], [0.74, TOP], [-0.45, TOP + 0.03]]);
  mesh.floor(inset(ring, 0.3), y + TOP + 0.02, shade(TRIM, 0.8));
  ring.forEach((a, i) => {
    const face = new Face(site, a, ring[(i + 1) % ring.length]!);
    const l = face.length;
    if (fine) {
      face.dentils(-0.2, l + 0.2, y + 13.27, 0.18, 0.2, 0.36, TRIM, 0.32);
      face.dentils(0, l, y + 6.68, 0.32, 0, 0.2, TRIM, 0.72);
      // The ring of the frieze over each pillar is left to the walls.
    }
    if (gaps.includes(i)) return;
    // Balustrade: posts with a ball, a rail, and balusters.
    const n = -0.2;
    const count = Math.max(1, Math.round(l / 3.1));
    const gap = l / count;
    const from = solid.includes(i) ? l * 0.31 : 0;
    face.slab(0, l, y + TOP, y + TOP + 0.2, n, 0.34, TRIM);
    face.slab(0, l, y + RAIL - 0.16, y + RAIL, n, 0.36, TRIM);
    if (from) {
      face.slab(from, l - from, y + TOP, y + RAIL + 0.16, n + 0.04, 0.5, TRIM);
      face.slab(from - 0.1, l - from + 0.1, y + RAIL + 0.16, y + RAIL + 0.3, n + 0.04, 0.66, TRIM);
    }
    for (let k = 0; k <= count; k++) {
      const u = gap * k;
      if (from && k && k < count) continue;
      const m = k ? k < count ? u : l - 0.24 : 0.24;
      // Corner posts belong to the wall that starts there.
      if (k === count) continue;
      face.slab(m - 0.24, m + 0.24, y + TOP, y + RAIL + 0.06, n, 0.46, TRIM);
      const [x, z] = face.xz(m, n);
      if (fine) details.turned(x, z, [[0.16, y + RAIL + 0.04], [0.1, y + RAIL + 0.16], [0.22, y + RAIL + 0.3], [0.24, y + RAIL + 0.4], [0.19, y + RAIL + 0.5], [0.02, y + RAIL + 0.58]], 10, TRIM);
      else details.turned(x, z, [[0.12, y + RAIL + 0.05], [0.25, y + RAIL + 0.32], [0.02, y + RAIL + 0.58]], 5, TRIM);
    }
    if (!fine) face.quad(0, l, y + TOP + 0.2, y + RAIL - 0.16, n - 0.05, shade(TRIM, 0.7), details);
    else for (let u = 0.6; u < l - 0.4; u += 0.31) {
      if (from && u > from - 0.1 && u < l - from + 0.1) continue;
      const [x, z] = face.xz(u, n);
      details.turned(x, z, [[0.06, y + TOP + 0.2], [0.105, y + TOP + 0.42], [0.05, y + RAIL - 0.3], [0.09, y + RAIL - 0.16]], 5, TRIM);
    }
  });
}

/** A gable over a pavilion, thick enough to stand by itself. */
function gable(work: Work, a: P, b: P, peak: number, field: 'shield' | 'eye' | 'eyes'): void {
  const { site, y, fine } = work;
  const { mesh, details } = site;
  const face = new Face(site, a, b);
  const [m, out, foot, top] = [face.length / 2, 0.74, y + TOP, y + peak];
  const h = m + out;
  face.triangle([m - h + 0.1, foot], [m + h - 0.1, foot], [m, top - 0.1], 0.02, field === 'shield' ? TRIM : WALL);
  const back = (u: number, v: number): V3 => face.at(u, v, -1.1);
  const tri = mesh.vertex(back(m + h - 0.1, foot), [0, 0], TRIM);
  mesh.vertex(back(m - h + 0.1, foot), [1, 0], TRIM);
  mesh.vertex(back(m, top - 0.1), [0, 1], TRIM);
  mesh.triangle(tri, tri + 1, tri + 2);
  for (const [thick, down, n] of [[0.2, 0.2, out], [0.16, 0.36, 0.5], [0.2, 0.62, 0.2]] as const) {
    const [low, high] = [foot - down + 0.2, top - down];
    const into = n === out ? mesh : details;
    face.rake(m - h, low, m, high, thick, -1.15, n, TRIM, into);
    face.rake(m, high, m + h, low, thick, -1.15, n, TRIM, into);
  }
  if (fine) {
    // Teeth along both slopes.
    const slant = (top - foot) / h;
    const count = Math.floor(h / 0.34);
    for (const s of [-1, 1]) for (let i = 1; i < count; i++) {
      const u = m + s * i * (h / count);
      const v = top - 0.52 - Math.abs(u - m) * slant;
      if (v > foot + 0.1) face.box(u - 0.09, u + 0.09, v - 0.02, v + 0.16, 0.02, 0.36, TRIM, details);
    }
  }
  if (field === 'shield') {
    // A plain shield with scrolls stands in for the carving.
    const c = foot + 1.05;
    face.disc(m, c, 0.56, 0.1, GROOVE);
    face.disc(m, c, 0.48, 0.14, TRIM);
    face.disc(m, c, 0.3, 0.16, GROOVE);
    face.disc(m, c, 0.24, 0.18, TRIM);
    face.box(m - 0.24, m + 0.24, c + 0.5, c + 0.78, 0, 0.14, TRIM, details);
    for (const s of [-1, 1]) {
      for (const [d, e, q] of [[0.88, -0.05, 0.3], [1.36, -0.3, 0.22]] as const) {
        face.disc(m + s * d, c + e, q, 0.08, GROOVE);
        face.disc(m + s * d, c + e, q - 0.07, 0.1, TRIM);
      }
    }
    face.box(m - 1.2, m + 1.2, c - 0.66, c - 0.54, 0, 0.08, TRIM, details);
    return;
  }
  const eyes: P[] = field === 'eye' ? [[m, foot + 1.35]] : [[m, foot + 1.65], [m - 1.35, foot + 0.95], [m + 1.35, foot + 0.95]];
  for (const [u, v] of eyes) {
    face.disc(u, v, 0.52, 0.06, TRIM);
    face.disc(u, v, 0.38, 0.08, PANE);
    if (fine) for (let i = -2; i <= 2; i++) face.quad(u - Math.sqrt(0.144 - (i * 0.14) ** 2), u + Math.sqrt(0.144 - (i * 0.14) ** 2), v + i * 0.14, v + i * 0.14 + 0.04, 0.09, LEAF, details);
  }
}

/** The open ground floor of the entrance, where cars stop, and the doors behind it. */
function porch(work: Work, f: Frame): void {
  const { site, y, fine } = work;
  const { mesh, details } = site;
  const [half, front, back] = [7.37 - IN, -IN, -6.65 - IN];
  const deep = 0.95;
  const top = y + BEAM + 0.02;
  const holes = (face: Face, list: { m: number; w: number; head: number }[], inside: boolean): void => {
    const cuts = list.map(({ m }, i) => (i ? (m + list[i - 1]!.m) / 2 : 0));
    list.forEach(({ m, w, head }, i) => {
      const [u0, u1] = [cuts[i]!, cuts[i + 1] ?? face.length];
      face.bay(u0, u1, y - 0.3, top, TRIM, { w, sill: y - 0.29, head: y + head, arch: 'round', depth: inside ? 0.02 : deep, fill: 'none' }, m);
      if (inside) return;
      const spring = y + head - w / 2;
      grooves(work, face, u0, u1, { m, r: w / 2 + 0.22, spring });
      rim(work, face, m, w / 2, spring, y + PLINTH, 0.22, 0.07);
      // Feet of the pillars on both sides.
      face.box(i ? u0 : -0.1, m - w / 2, y - 0.3, y + PLINTH, 0, 0.1, TRIM);
      face.box(m + w / 2, i + 1 < list.length ? u1 : u1 + 0.1, y - 0.3, y + PLINTH, 0, 0.1, TRIM);
    });
  };
  const arches = [-3.95, 0, 3.95].map((u) => ({ m: half + u, w: 2.5, head: 5.35 }));
  holes(new Face(site, f.p(-half, front), f.p(half, front)), arches, false);
  holes(new Face(site, f.p(half, front - deep), f.p(-half, front - deep)), arches, true);
  const long = front - back;
  const side = { m: long / 2, w: 3.6, head: 5.3 };
  for (const s of [-1, 1]) {
    const [p, q, i, j] = [f.p(s * half, front), f.p(s * half, back), f.p(s * (half - deep), front), f.p(s * (half - deep), back)];
    holes(s > 0 ? new Face(site, p, q) : new Face(site, q, p), [side], false);
    holes(s > 0 ? new Face(site, j, i) : new Face(site, i, j), [side], true);
  }
  mesh.floor(f.rect(-half, half, back, front), y + 5.9, shade(TRIM, 0.78), [], true);
  // Three doorways at the back, on a floor three steps up.
  const doors = new Face(site, f.p(-half, back), f.p(half, back));
  const floor = y + 0.5;
  [-3.95, 0, 3.95].forEach((u, i) => {
    const [m, w, head] = [half + u, u ? 1.7 : 2.2, y + 4.6];
    doors.bay(i ? half + u - 1.975 : 0, i < 2 ? half + u + 1.975 : half * 2, floor, y + 5.95, WALL, { w, sill: floor, head, arch: 'round', depth: 0.3, fill: 'none' }, m);
    sash(work, doors, m, w, floor, head, true, -0.28, true);
    rim(work, doors, m, w / 2, head - w / 2, floor, 0.22, 0.08);
  });
  mesh.floor(f.rect(-half, half, back, back + 0.9), floor, STEP);
  doors.steps(0, half * 2, y, floor, 0.9, 1.8, STEP);
  // A lantern under the ceiling.
  const [x, z] = f.p(0, (front + back) / 2);
  if (fine) details.turned(x, z, [[0.02, y + 4.3], [0.24, y + 4.45], [0.3, y + 5.1], [0.03, y + 5.3], [0.03, y + 5.9]], 8, DARK);
}

/** Drum, cornice and dome. */
function dome(work: Work, f: Frame): void {
  const { site, y, fine } = work;
  const { mesh, details } = site;
  const [cx, cz] = f.p(0, HUB);
  const turn = Math.atan2(f.n[1], f.n[0]);
  const at = (t: number, r: number): P => [cx + Math.cos(turn + t) * r, cz + Math.sin(turn + t) * r];
  const R = 6.42;
  const [low, high] = [y + TOP, y + 18];
  const eighth = Math.PI / 4;
  const h = 0.165;
  // Seen from outside, the wall runs against the turn.
  for (let i = 0; i < 8; i++) {
    const t = -i * eighth;
    const face = new Face(site, at(t + h, R), at(t - h, R));
    const m = face.length / 2;
    const [w, sill, head] = [1.24, y + 15, y + 17.15];
    face.bay(0, face.length, low, high, WALL, { w, sill, head, arch: 'round', depth: 0.2, fill: 'none' }, m);
    sash(work, face, m, w, sill, head, true, -0.18);
    rim(work, face, m, w / 2, head - w / 2, sill, 0.26, 0.1);
    face.box(m - 0.16, m + 0.16, head - 0.05, head + 0.42, 0, 0.2, TRIM, details);
    face.box(m - 1, m + 1, sill - 0.2, sill, 0, 0.2, TRIM, details);
    const parts = 4;
    const wide = (eighth - h * 2) / parts;
    for (let k = 0; k < parts; k++) new Face(site, at(t - h - wide * k, R), at(t - h - wide * (k + 1), R)).bay(0, 2 * R * Math.sin(wide / 2), low, high, WALL);
    // A pair of flat pillars, and a pair of small finials above them.
    for (const s of [-1, 1]) {
      const c = t - eighth / 2 + s * 0.062;
      const d = 0.036;
      const post = new Face(site, at(c + d, R - 0.03), at(c - d, R - 0.03));
      post.box(0, post.length, low, high, 0, 0.2, TRIM, mesh, false);
      post.box(-0.07, post.length + 0.07, high - 0.5, high - 0.08, 0, 0.28, TRIM, details);
      const [x, z] = at(t - eighth / 2 + s * 0.05, 6.75);
      details.turned(x, z, [[0.2, y + 19.3], [0.2, y + 19.62], [0.1, y + 19.72], [0.2, y + 19.92], [0.16, y + 20.1], [0.03, y + 20.32]], fine ? 10 : 6, TRIM);
    }
  }
  const sides = fine ? 64 : 24;
  const ring = (profile: P[], p: Paint, into = mesh): void => into.turned(cx, cz, profile.map(([r, v]): P => [r, y + v]), sides, p);
  ring([[6.7, TOP], [6.7, TOP + 0.5], [6.45, TOP + 0.6]], TRIM);
  ring([[6.42, 17.9], [6.66, 17.95], [6.66, 18.2], [6.5, 18.25], [6.5, 18.5], [6.62, 18.55], [6.62, 18.72], [6.95, 18.76], [6.95, 18.88], [7.14, 19.08], [7.14, 19.24], [6.62, 19.3], [6.62, 19.72], [6.7, 19.76], [6.7, 19.9], [6.15, 20]], TRIM);
  if (fine) for (let i = 0; i < 120; i++) {
    const t = (i / 120) * Math.PI * 2;
    const [x, z] = at(t, 6.75);
    details.box(x, z, -Math.sin(turn + t), Math.cos(turn + t), 0.18, 0.24, y + 18.58, y + 18.74, TRIM, TRIM, true);
  }
  // The dome: a band of zinc scales, a ribbed band of panels, and a zinc cap.
  const S = 6.12;
  const p = (deg: number, r = S): P => [Math.cos((deg * Math.PI) / 180) * r, DOME + Math.sin((deg * Math.PI) / 180) * r];
  ring([0, 5, 10, 15, 20, 26].map((d) => p(d)), SCALE);
  ring([26, 32, 38, 44, 49].map((d) => p(d, S - 0.04)), PANEL);
  ring([49, 57, 65, 73, 81, 87, 90].map((d) => p(d)), ZINC);
  for (const d of [26, 49]) ring([p(d - 0.9, S), p(d - 0.7, S + 0.09), p(d + 0.7, S + 0.09), p(d + 0.9, S)], ZINC, details);
  const patch = (t: number, d0: number, d1: number, half: number, lift: number, paintHere: Paint): void => {
    const q = (s: number, d: number, r: number): V3 => {
      const [r0, v] = p(d, r);
      const [x, z] = at(t + (s * half) / r0, r0);
      return [x, y + v, z];
    };
    details.panel(q(1, d0, S + lift), q(-1, d0, S + lift), q(-1, d1, S + lift), q(1, d1, S + lift), paintHere);
    if (paintHere !== ZINC) return;
    details.panel(q(1, d0, S - 0.05), q(1, d0, S + lift), q(1, d1, S + lift), q(1, d1, S - 0.05), shade(ZINC, 0.8));
    details.panel(q(-1, d0, S + lift), q(-1, d0, S - 0.05), q(-1, d1, S - 0.05), q(-1, d1, S + lift), shade(ZINC, 0.8));
  };
  const ribs = 40;
  for (let i = 0; i < ribs; i++) for (const [a, b] of fine ? [[26, 34], [34, 42], [42, 49]] as P[] : [[26, 38], [38, 49]] as P[]) patch((i / ribs) * Math.PI * 2, a, b, 0.075, 0.08, ZINC);
  if (fine) {
    // Every other scale a shade darker, in shifted rows.
    const [rows, count] = [12, 72];
    for (let r = 0; r < rows; r++) for (let i = 0; i < count; i++) {
      const d = 1.5 + r * 2;
      patch(((i + (r % 2) / 2) / count) * Math.PI * 2, d, d + 1.75, 0.17, 0.02, shade(SCALE, (i * 7 + r * 5) % 3 ? 1.07 : 0.93));
    }
  }
  ball(mesh, [cx, y + DOME + S + 0.68, cz], [0.42, 0.42, 0.42], ZINC);
  ring([[0.5, DOME + S - 0.06], [0.42, DOME + S + 0.12], [0.18, DOME + S + 0.32]], ZINC);
  mesh.turned(cx, cz, [[0.05, y + DOME + S + 1], [0.03, y + 28.7]], 6, ZINC);
}

/** Tiled roof with a raised lid along its ridge that lets the warm air out. */
function lidded(work: Work, f: Frame, u: P, n: P, rise: number): void {
  const { site, y } = work;
  const over = { over: 0.05, gable: TILES };
  pitched(site, f, u, n, y + TOP + 0.05, rise, TILES, over);
  const [half, k] = [(n[1] - n[0]) / 2, 0.42];
  const lid = half * k;
  const m = (n[0] + n[1]) / 2;
  const from = y + TOP + 0.05 + rise * (1 - k);
  const [u0, u1] = [u[0] + half - lid * 0.4, u[1] - half + lid * 0.4];
  site.mesh.walls(f.rect(u0 + 0.3, u1 - 0.3, m - lid + 0.35, m + lid - 0.35), from - 0.2, from + 0.75, DARK);
  pitched(site, f, [u0, u1], [m - lid, m + lid], from + 0.5, rise * k, TILES, over);
}

/** The house by the lawn. */
function front(work: Work, f: Frame): void {
  const { site, y } = work;
  const right: P[] = [[7.37, 0], [7.37, -6.65], [11.05, -6.65], [11.05, -11.25], [24.6, -11.25], [24.6, -9.85], [36.65, -9.85], [36.65, -24.9], [24.6, -24.9], [24.6, -23.5], [11, -23.5], [11, -28.45]];
  const ring = inset([...right, ...right.map(([u, n]): P => [-u, n]).reverse()].map(([u, n]) => f.p(u, n)), IN);
  const n = ring.length;
  const styles: Wall[] = [
    // Down the right side, from the porch.
    { bays: 0, below: 'none', hoods: [] },
    { bays: 1, edge: 0.4, below: 'stones', hoods: ['segment'], ends: [3.3] },
    { bays: 1, edge: 0.35, below: 'stones', hoods: ['triangle'], ends: [0.4] },
    { bays: 5, edge: 0.05, below: 'arcade', round: true, hoods: ['triangle'], ends: [0.32, 15.3], glass: true },
    { bays: 0, below: 'arcade', hoods: [] },
    { bays: 3, edge: 0.42, below: 'stones', hoods: ['segment', 'triangle', 'segment'], glass: true },
    { bays: 3, edge: 0.42, below: 'stones', hoods: ['triangle', 'segment', 'triangle'] },
    { bays: 3, edge: 0.42, below: 'stones', hoods: ['none'] },
    { bays: 0, below: 'plain', hoods: [] },
    { bays: 5, edge: 0.05, below: 'plain', hoods: ['none'], ends: [] },
    { bays: 1, edge: 0.4, below: 'plain', hoods: ['none'], ends: [] },
  ];
  styles.forEach((style, i) => {
    wall(work, ring[i]!, ring[i + 1]!, style);
    const l = style.ends && { ...style, hoods: [...style.hoods].reverse() };
    const [a, b] = [ring[(2 * n - 2 - i) % n]!, ring[(2 * n - 1 - i) % n]!];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    wall(work, a, b, l ? { ...l, ends: style.ends!.map((u) => long - u) } : style);
  });
  // Back of the middle, over the passage.
  wall(work, ring[11]!, ring[12]!, { bays: 5, edge: 0.42, below: 'plain', hoods: ['none'] });

  // The entrance: three round-headed windows over three arches, and triple windows on the sides.
  const half = 7.37 - IN;
  const face = new Face(site, ring[23]!, ring[0]!);
  (['segment', 'triangle', 'segment'] as const).forEach((hood, i) => upper(work, face, i ? half + (i - 1) * 3.95 - 1.975 : 0, i < 2 ? half + (i - 1) * 3.95 + 1.975 : half * 2, half + (i - 1) * 3.95, true, hood));
  for (const u of [-5.97, -1.98, 1.98, 5.97]) pillar(work, face, half + u);
  for (const s of [-1, 1]) {
    const side = s > 0 ? new Face(site, ring[0]!, ring[1]!) : new Face(site, ring[22]!, ring[23]!);
    const m = side.length / 2;
    const at = (u: number): number => (s > 0 ? u : side.length - u);
    const { details } = site;
    const [low, high] = [y + 7.9, y + 10.2];
    for (const [d, w] of [[0, 1.2], [-1.25, 0.62], [1.25, 0.62]] as P[]) {
      sash(work, side, m + d, w, low, high, false, 0.03);
      for (const e of [-1, 1]) side.box(m + d + e * (w / 2 + 0.11) - 0.11, m + d + e * (w / 2 + 0.11) + 0.11, low, high, 0, 0.12, TRIM, details);
    }
    side.box(m - 1.9, m + 1.9, high, high + 0.32, 0, 0.16, TRIM, details);
    side.box(m - 2.05, m + 2.05, high + 0.32, high + 0.46, 0, 0.32, TRIM, details);
    side.box(m - 2, m + 2, low - 0.2, low, 0, 0.24, TRIM, details);
    for (let i = 0; i < 8; i++) {
      const q = (k: number): P => [m - 0.95 + (k / 8) * 1.9, high + 0.46 + (1 - ((k / 8) * 2 - 1) ** 2) * 0.42];
      const [a, b] = [q(i), q(i + 1)];
      details.panel(side.at(a[0], high + 0.46, 0.12), side.at(b[0], high + 0.46, 0.12), side.at(b[0], b[1] + 0.02, 0.12), side.at(a[0], a[1] + 0.02, 0.12), TRIM);
      side.rake(a[0], a[1], b[0], b[1], 0.13, 0, 0.32, TRIM, details);
    }
    for (const u of [0.36, 1.1, 6.3]) pillar(work, side, at(u));
  }
  porch(work, f);
  crown(work, ring, [5, n - 7], [n - 2, 3], [n - 1]);
  gable(work, ring[5]!, ring[6]!, 16.85, 'shield');
  gable(work, ring[n - 7]!, ring[n - 6]!, 16.85, 'shield');

  const [base, over] = [y + TOP + 0.05, { over: 0.05 }];
  for (const s of [-1, 1]) {
    const span = (a: number, b: number): P => (s > 0 ? [a, b] : [-b, -a]);
    pitched(site, f, span(7.2, 30), [-22, -12.9], base, 2.65, TILES, over);
    pitched(site, f, span(26.1, 35.1), [-23.3, -12.1], base, 2.6, TILES, over);
    // Flagpoles stand behind the front corners of the porch.
    const [x, z] = f.p(s * 5.85, -IN - 0.55);
    site.mesh.turned(x, z, [[0.07, y + TOP], [0.04, y + 20.5]], 6, TRIM);
    ball(site.details, [x, y + 20.6, z], [0.13, 0.13, 0.13], TRIM);
  }
  pitched(site, f, [-5.1, 5.1], [-9.5, -2.1], base, 1.5, TILES, over);
  pitched(site, f, [-8.8, 8.8], [-26.4, -21.5], base, 1.5, TILES, over);
  dome(work, f);

}

/** The long house behind. */
function rear(work: Work, f: Frame): void {
  const { site, y } = work;
  const { mesh, details } = site;
  const outline: P[] = [
    [-83, -37.6], [-71.4, -37.6], [-71.4, -39.1], [-36.6, -39.1], [-36.6, -37.6], [-24.6, -37.6], [-24.6, -39.1], [48.7, -39.1], [48.7, -31.9], [60.3, -31.9], [60.3, -39.1], [71.6, -39.1], [71.6, -37.6], [83.7, -37.6],
    [83.7, -52.3], [-83, -52.3],
  ];
  const ring = inset(outline.map(([u, n]) => f.p(u, n)), IN);
  const long = (bays: number): Wall => ({ bays, edge: 0.1, below: 'plain', hoods: ['none'], ends: [], glass: true });
  const pavilion: Wall = { bays: 3, edge: 0.42, below: 'stones', hoods: ['segment'] };
  const blank: Wall = { bays: 0, below: 'plain', hoods: [] };
  const end: Wall = { bays: 4, edge: 0.42, below: 'plain', hoods: ['triangle'], ends: [0.42, 1.1, 11.54, 12.22] };
  const styles: (Wall | undefined)[] = [pavilion, blank, long(11), blank, pavilion, blank, undefined, undefined, undefined, undefined, long(4), blank, pavilion, end, undefined, end];
  styles.forEach((style, i) => {
    if (style) wall(work, ring[i]!, ring[(i + 1) % ring.length]!, style);
  });
  // The wall that the passage meets, and the long side at the back, partly behind the new hall.
  const [a, b] = [-24.6 + IN, 48.7 + IN];
  const w = -39.1 - IN;
  wall(work, f.p(a, w), f.p(-4.5, w), long(6));
  wall(work, f.p(-4.5, w), f.p(4.7, w), blank);
  wall(work, f.p(4.7, w), f.p(b, w), long(14));
  const back = -52.3 + IN;
  wall(work, f.p(83.7 - IN, back), f.p(37, back), long(15));
  wall(work, f.p(37, back), f.p(-35.9, back), blank);
  wall(work, f.p(-35.9, back), f.p(-83 + IN, back), long(15));

  // The second entrance: a room on columns, with three round eyes in its gable.
  const [l, r, tip] = [48.7 + IN, 60.3 - IN, -31.9 - IN];
  const lean: Wall = { bays: 3, edge: 0.42, below: 'none', round: true, hoods: ['none'], ends: [0.36, 1.3, 8.24, 9.18] };
  wall(work, f.p(l, tip), f.p(r, tip), lean);
  for (const s of [0, 1]) {
    const [p, q] = s ? [f.p(r, tip), f.p(r, w)] : [f.p(l, w), f.p(l, tip)];
    wall(work, p, q, { bays: 2, edge: 0.4, below: 'none', round: true, hoods: ['none'] });
  }
  wall(work, f.p(l, w), f.p(r, w), { ...long(3), edge: 0.3 });
  mesh.floor(f.rect(l, r, w, tip), y + BEAM - 0.1, shade(TRIM, 0.78), [], true);
  for (const [u, n] of [[l + 0.36, tip - 0.36], [l + 1.35, tip - 0.36], [l + 3.4, tip - 0.36], [r - 3.4, tip - 0.36], [r - 1.35, tip - 0.36], [r - 0.36, tip - 0.36], [l + 0.36, tip - 3.6], [r - 0.36, tip - 3.6]] as P[]) {
    const [x, z] = f.p(u, n);
    mesh.box(x, z, f.u[0], f.u[1], 0.86, 0.86, y - 0.2, y + 0.5, TRIM);
    mesh.turned(x, z, [[0.4, y + 0.5], [0.34, y + 0.66], [0.32, y + 2.4], [0.27, y + BEAM - 0.5], [0.36, y + BEAM - 0.24]], work.fine ? 16 : 8, TRIM);
    details.box(x, z, f.u[0], f.u[1], 0.8, 0.8, y + BEAM - 0.25, y + BEAM, TRIM, TRIM, true);
    site.blockers.circles.push([x, z, 0.45, y - 0.5, y + BEAM]);
  }
  crown(work, ring, [0, 4, 8, 12], [7, 3]);
  for (const [i, field] of [[0, 'eye'], [4, 'eye'], [8, 'eyes'], [12, 'eye']] as const) gable(work, ring[i]!, ring[i + 1]!, field === 'eyes' ? 17.1 : 16.7, field);
  lidded(work, f, [-81.4, 82.1], [-50.9, -40.6], 3.1);
  for (const [u, n] of [[-77.2, -39.8], [-30.6, -39.8], [77.6, -39.8], [54.5, -34.2]] as P[]) pitched(site, f, [u - 4.4, u + 4.4], [-45.7, n], y + TOP + 0.05, 2.5, TILES, { over: 0.05, hip: [true, false], gable: TILES });
}

/** The posts of the roof over the service lane, clear of the lane itself. */
const LANE_POSTS: P[] = [45.7, 53, 60.3].flatMap((u): P[] => [[u, -98.3], [u, -93.2]]);

/** What was added in 2006, kept plain: a passage, a low hall and a round of glass. */
function added({ site, y, fine }: Work, f: Frame): void {
  const { mesh, details } = site;
  const ring = (points: P[]): Ring => points.map(([u, n]) => f.p(u, n));
  const passage = f.rect(-4.3, 4.6, -40.1, -27.4);
  mesh.prism(passage, y - 0.3, y + 10.2, ROUND, ZINC);
  const hall = ring([[-34, -51.3], [37, -51.3], [37, -65.5], [70.4, -65.5], [70.4, -84.9], [10.6, -85.3], [10.6, -80.8], [-34, -80.8]]);
  mesh.prism(hall, y - 0.3, y + 11.6, HALL, shade(HALL, 1.1));
  // A one-storey roof behind the hall, open below, where the service lane runs through.
  mesh.prism(f.rect(45.3, 60.7, -98.7, -85.2), y + 4.2, y + 4.8, ZINC, shade(HALL, 1.1), true);
  for (const [u, n] of LANE_POSTS) mesh.box(...f.p(u, n), ...f.u, 0.35, 0.35, y - 0.3, y + 4.2, ZINC);
  const [x, z] = f.p(-35.4, -73.4);
  const [r, tall] = [12.4, 15];
  mesh.prism(circle(x, z, r, 40), y - 0.3, y + tall, ROUND, shade(ROUND, 0.9));
  mesh.turned(x, z, [[r + 0.02, y + tall - 0.5], [r + 0.14, y + tall - 0.45], [r + 0.14, y + tall], [r - 0.3, y + tall + 0.02]], 40, ZINC);
  if (fine) for (let i = 0; i < 40; i++) {
    const t = (i / 40) * Math.PI * 2;
    details.box(x + Math.cos(t) * r, z + Math.sin(t) * r, -Math.sin(t), Math.cos(t), 0.12, 0.16, y - 0.3, y + tall, ZINC);
  }
}

/** The museum. `fine` draws every slat, baluster and scale, for the export. */
export function museum(site: Site, fine = false): void {
  // The front of the porch, from its left corner to its right one.
  const f = new Frame([284.93, 210.635], [280.21, 204.98]);
  const y = groundAt(site, ...f.p(0, -15));
  const work: Work = { site, y, fine };
  front(work, f);
  rear(work, f);
  added(work, f);

  // What stops the bike: the walls, and the pillars of the entrance.
  const block = (points: P[]): void => points.forEach((q, i) => {
    if (i) site.blockers.walls.push([...f.p(...points[i - 1]!), ...f.p(...q), y - 0.5, y + 7]);
  });
  const right: P[] = [[0, -7.7], [10, -7.7], [10, -12.3], [25.6, -12.3], [25.6, -10.9], [35.6, -10.9], [35.6, -23.9], [10, -23.9], [10, -27.4], [4.6, -27.4], [4.6, -40.1]];
  block(right);
  block(right.map(([u, n]): P => [-u, n]));
  block([[-4.6, -40.1], [-82, -40.1], [-82, -51.3], [-35, -51.3], [-47.6, -66], [-47.6, -81], [-35, -86], [10.6, -85.5], [70.4, -85.1], [70.4, -65.5], [37, -65.5], [37, -51.3], [82.7, -51.3], [82.7, -38.6], [72.6, -38.6], [72.6, -40.1], [4.6, -40.1]]);
  for (const u of [-5.8, -1.98, 1.98, 5.8]) site.blockers.circles.push([...f.p(u, -1.5), 0.6, y - 0.5, y + 6]);
  for (const [u, n] of LANE_POSTS) site.blockers.circles.push([...f.p(u, n), 0.35, y - 0.5, y + 4.2]);
  for (const u of [-5.85, 5.85]) site.blockers.circles.push([...f.p(u, -6.9), 0.6, y - 0.5, y + 6]);

}

export default {
  models: [{ name: 'National Museum', tile: '115_121', build: museum }],
  corrections: {
    '13905bc1': { hide: true, why: 'The National Museum is modelled by hand' },
    '03f29d63': { hide: true, why: 'The dome of the National Museum is modelled by hand' },
  },
} satisfies Landmark;
