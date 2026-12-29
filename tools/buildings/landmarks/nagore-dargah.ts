/**
 * Nagore Dargah at Telok Ayer Street and Boon Tat Street: a pale pink shrine with four banded
 * towers, a front of two orders of columns, a row of arched doors along the side, and a pierced
 * wall with gables and small domes above them.
 *
 * Measured from four photos on Wikimedia Commons, with the mapped outline as the scale. They agree to
 * about 0.4 m. The two towers at the back are one storey higher. No photo shows the garden side, which
 * is drawn bare below its pierced wall, or the roof. The flower patterns between the arches and the
 * signs are left out.
 */
import type { Site } from '../generic.ts';
import { type Hole, archTrim, cutWall, spike } from '../cutwall.ts';
import type { Paint, V3 } from '../mesh.ts';
import { Face } from '../relief.ts';
import type { P } from '../shape.ts';
import { lowest } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';

const [TILE, ID] = ['115_114', '6a44a8b9'];
const WALL = paint('#dfcbb6');
const PINK = paint('#cc9a8b');
const NICHE = paint('#b89c86');
const DARK = paint('#3a3230');
const HOLE = paint('#6d5b4f');
const DOOR = paint('#5b4232');
const GATE = paint('#38332f');
const PALE = paint('#e6d8c5');
const GOLD = paint('#c7a24a', 'gold');
const ROOF = paint('#a69c8f', 'roof');

/** Corners on the ground: front left, front right, back right, back left. The front looks at Telok Ayer Street. */
const [A, B, C, D]: [P, P, P, P] = [[185.9, 127.8], [191.9, 117.1], [173, 106.7], [167, 117.3]];
/** The towers' middles stand this far inside the outline, and the walls of the front and of the long sides behind it. */
const [INSET, FRONT, SIDE] = [0.95, -0.85, -0.5];
/** Heights: ledges round the towers' feet, foot and top of the big cornice, coping of the pierced wall. */
const LEDGES = [1.1, 2, 2.87, 3.67, 4.48];
const [BEAM, CORNICE, COPING] = [4.72, 5.32, 7.5];
const STOREY = 0.765;

/** A moulding along a wall, from its profile of [out, height] read upwards. */
function moulding(f: Face, u0: number, u1: number, profile: P[], p: Paint): void {
  profile.slice(1).forEach(([d1, y1], i) => {
    const [d0, y0] = profile[i]!;
    f.mesh.panel(f.at(u0, y0, d0), f.at(u1, y0, d0), f.at(u1, y1, d1), f.at(u0, y1, d1), p);
  });
}

/** A square tower: plain blocks between ledges, then storeys with three niches a side, a pierced top and a dome. */
function tower({ mesh, details }: Site, f: Face, u: number, g: number, storeys: number, fine: boolean): void {
  const [x, z] = f.spot(u, -INSET);
  const box = (into: Site['mesh'], wide: number, y0: number, y1: number, p: Paint): void => into.box(x, z, f.ux, f.uz, wide, wide, g + y0, g + y1, p, p, true);
  const ledge = (wide: number, y: number): void => {
    box(mesh, wide + 0.26, y - 0.05, y + 0.05, PINK);
    if (fine) box(details, wide + 0.14, y - 0.11, y - 0.05, PINK);
    if (fine) box(details, wide + 0.12, y + 0.05, y + 0.11, PINK);
  };
  const faces = (wide: number): Face[] => [[f.ux, f.uz], [-f.uz, f.ux], [-f.ux, -f.uz], [f.uz, -f.ux]].map(([ux, uz]) => {
    const [mx, mz] = [x - uz! * (wide / 2), z + ux! * (wide / 2)];
    return new Face(details, [mx - (ux! * wide) / 2, mz - (uz! * wide) / 2], [mx + (ux! * wide) / 2, mz + (uz! * wide) / 2]);
  });
  box(mesh, 1.3, 0, LEDGES[4]!, WALL);
  for (const y of LEDGES) ledge(1.3, y);
  const foot = LEDGES[4]!;
  for (let k = 0; k < storeys; k++) {
    const wide = 1.25 - (k / storeys) * 0.2;
    const y = foot + k * STOREY;
    box(mesh, wide, y, y + STOREY, WALL);
    ledge(wide, y + STOREY);
    for (const face of faces(wide)) for (const s of [-1, 0, 1]) {
      const m = wide / 2 + s * wide * 0.29;
      face.flat(m - 0.1, m + 0.1, g + y + 0.2, g + y + 0.58, 0.012, NICHE);
      face.flat(m - 0.02, m + 0.08, g + y + 0.22, g + y + 0.48, 0.02, DARK);
    }
  }
  const top = foot + storeys * STOREY;
  box(mesh, 1.1, top + 0.05, top + 0.86, WALL);
  box(mesh, 1.2, top + 0.14, top + 0.22, PINK);
  // The lattice: dark diamonds in rows that are set half a step apart.
  for (const face of faces(1.1)) for (let row = 0; row < 5; row++) for (let i = 0; i < (row % 2 ? 3 : 4); i++) {
    const [m, y] = [0.55 + (i - (row % 2 ? 1 : 1.5)) * 0.19, g + top + 0.35 + row * 0.095];
    details.panel(face.at(m, y - 0.075, 0.015), face.at(m + 0.075, y, 0.015), face.at(m, y + 0.075, 0.015), face.at(m - 0.075, y, 0.015), DARK);
  }
  box(mesh, 1.36, top + 0.84, top + 0.92, PINK);
  box(mesh, 1.18, top + 0.92, top + 0.98, PINK);
  const sides = fine ? 20 : 10;
  const y = g + top + 0.98;
  mesh.turned(x, z, [[0.54, y], [0.58, y + 0.14], [0.52, y + 0.3], [0.37, y + 0.44], [0.4, y + 0.48], [0.27, y + 0.56], [0.12, y + 0.66]], sides, PINK);
  mesh.turned(x, z, [[0.12, y + 0.64], [0.13, y + 0.72], [0.06, y + 0.77], [0.12, y + 0.84], [0.05, y + 0.9], [0.09, y + 0.95], [0.02, y + 1.02], [0, y + 1.12]], fine ? 12 : 6, GOLD);
}

interface Crown {
  from: number;
  to: number;
  /** How far out the wall stands. */
  out: number;
  /** Where the flat pillars with small domes stand, measured from the middle, on both sides. */
  domes: number[];
  gables: number[];
}

/** The wall over the cornice: rows of openings between ledges, flat pillars, gables and small domes. */
function crown({ mesh, details }: Site, f: Face, g: number, { from, to, out, domes, gables }: Crown, fine: boolean): void {
  const mid = f.length / 2;
  const small = f.on(details);
  f.block(from, to, g + CORNICE, g + COPING, out - 0.35, out, WALL, true);
  for (const y of [5.38, 5.74, 5.99, 6.3, 6.92]) f.block(from, to, g + y, g + y + 0.07, out, out + 0.07, PINK);
  moulding(f, from, to, ([[0, 7.3], [0.09, 7.34], [0.09, 7.4], [0.17, 7.44], [0.17, COPING], [-0.4, COPING]] as P[]).map(([d, y]): P => [out + d, g + y]), PINK);
  const row = (y0: number, y1: number, step: number, wide: number, shift = 0): void => {
    const n = Math.floor((to - from) / step);
    for (let i = 0; i < n; i++) {
      const u = from + (i + 0.5 + shift) * ((to - from) / n);
      if (domes.some((d) => Math.abs(Math.abs(u - mid) - d) < 0.28) || (Math.abs(u - mid) < 0.34 && y1 < 6.9) || u > to - 0.1) continue;
      small.flat(u - wide / 2, u + wide / 2, g + y0, g + y1, out + 0.012, HOLE);
    }
  };
  row(5.47, 5.71, 0.34, 0.15);
  row(6.08, 6.26, 0.26, 0.14);
  row(6.52, 6.74, 0.26, 0.08);
  if (fine) {
    row(5.83, 5.92, 0.22, 0.08);
    row(7.02, 7.09, 0.2, 0.07);
    row(7.17, 7.24, 0.2, 0.07, 0.5);
  }
  // An arched opening in the middle.
  f.block(mid - 0.3, mid + 0.3, g + 5.45, g + 6.75, out, out + 0.08, PALE);
  small.flat(mid - 0.2, mid + 0.2, g + 5.5, g + 6.35, out + 0.09, DARK);
  small.flat(mid - 0.13, mid + 0.13, g + 6.35, g + 6.5, out + 0.09, DARK);

  for (const d of domes) for (const s of [-1, 1]) {
    const u = mid + s * d;
    f.block(u - 0.2, u + 0.2, g + CORNICE, g + 7.32, out, out + 0.1, WALL);
    const [x, z] = f.spot(u, out - 0.14);
    const y = g + COPING;
    mesh.turned(x, z, [[0.3, y], [0.3, y + 0.1], [0.19, y + 0.16], [0.33, y + 0.32], [0.32, y + 0.45], [0.18, y + 0.6], [0.2, y + 0.64], [0.08, y + 0.72]], fine ? 16 : 8, PINK);
    details.turned(x, z, [[0.07, y + 0.7], [0.08, y + 0.78], [0.03, y + 0.82], [0.07, y + 0.88], [0.02, y + 0.96], [0, y + 1.12]], fine ? 10 : 5, GOLD);
  }
  const gable = (u: number, half: number, high: number): void => {
    const y = g + COPING;
    spike(f, u - half, u + half, y, y + high, out - 0.36, out + 0.04, PINK);
    const k = 0.8;
    const [low, top] = [y + 0.03, y + 0.03 + high * k];
    for (const [d, s] of [[out + 0.05, 1], [out - 0.37, -1]] as const) {
      const i = details.vertex(f.at(u - s * half * k, low, d), [0, 0], WALL);
      details.vertex(f.at(u + s * half * k, low, d), [1, 0], WALL);
      details.vertex(f.at(u, top, d), [0.5, 1], WALL);
      details.triangle(i, i + 1, i + 2);
    }
    if (!fine) return;
    for (let r = 0; r * 0.15 < high * k - 0.2; r++) {
      const reach = half * k * (1 - (r * 0.15 + 0.12) / (high * k)) - 0.06;
      const n = Math.floor((reach * 2) / 0.17);
      for (let i = 0; i <= n; i++) small.flat(u + (i - n / 2) * 0.17 - 0.03, u + (i - n / 2) * 0.17 + 0.03, low + 0.07 + r * 0.15, low + 0.13 + r * 0.15, out + 0.06, HOLE);
    }
  };
  gable(mid, 0.78, 1.22);
  for (const d of gables) for (const s of [-1, 1]) gable(mid + s * d, 0.5, 0.78);
}

/** The deep cornice under the pierced wall. */
const cornice = (f: Face, g: number, from: number, to: number, out: number, reach: number): void =>
  moulding(f, from, to, ([[0, BEAM - 0.04], [0.08, BEAM], [0.08, BEAM + 0.08], [0.04, BEAM + 0.1], [reach * 0.35, BEAM + 0.2], [reach * 0.75, BEAM + 0.4], [reach, BEAM + 0.46], [reach, CORNICE - 0.03], [0, CORNICE + 0.06]] as P[]).map(([d, y]): P => [out + d, g + y]), PINK);

/** A fluted column with a leafy head, half in the wall. */
function column(site: Site, f: Face, u: number, r: number, low: number, high: number, foot: number, fine: boolean): void {
  const { mesh } = site;
  const [x, z] = f.spot(u, FRONT + 0.1);
  const head = 0.55;
  mesh.box(x, z, f.ux, f.uz, r * 2.9, r * 2.9, low, low + foot * 0.45, PINK, PINK, true);
  mesh.turned(x, z, [[r * 1.35, low + foot * 0.45], [r * 1.35, low + foot * 0.7], [r * 1.12, low + foot * 0.8], [r * 1.2, low + foot * 0.92], [r, low + foot]], fine ? 20 : 8, PINK);
  const sides = fine ? 32 : 8;
  const ring = (k: number, y: number): V3[] => Array.from({ length: sides + 1 }, (_, i): V3 => {
    const a = (i / sides) * Math.PI * 2;
    const q = r * k * (i % 2 && fine ? 0.88 : 1);
    return [x + Math.cos(a) * q, y, z - Math.sin(a) * q];
  });
  mesh.sheet([ring(1, low + foot), ring(0.92, high - head)], PALE);
  mesh.turned(x, z, [[r, high - head], [r * 1.12, high - head + 0.03], [r * 0.98, high - head + 0.07], [r * 1.02, high - 0.36], [r * 1.25, high - 0.31], [r * 1.05, high - 0.29], [r * 1.12, high - 0.16], [r * 1.5, high - 0.08]], fine ? 16 : 8, PINK);
  mesh.box(x, z, f.ux, f.uz, r * 3, r * 3, high - 0.08, high, PINK, PINK, true);
}

/** Two arched windows with fans above their grilles, and a gate with a scalloped arch between them. */
function front(site: Site, f: Face, g: number, fine: boolean): void {
  const mid = f.length / 2;
  const small = f.on(site.details);
  const window = (at: number): Hole => ({ at, wide: 1.5, low: 0.6, high: 3.68, arch: true, deep: 0.35, fill: DARK });
  const gate: Hole = { at: mid, wide: 1.66, low: 0.14, high: 3.62, arch: true, deep: 0.45, fill: DARK };
  const windows = [window(mid - 2.5), window(mid + 2.5)];
  cutWall(f, g, [1.5, f.length - 1.5], [0, CORNICE], WALL, [...windows, gate], { out: FRONT, side: PALE, steps: fine ? 20 : 8 });
  const arc = (u: number, half: number, foot: number, top: number, r: number): void => {
    const rise = top - foot;
    const R = (half * half + rise * rise) / (2 * rise);
    const a = Math.asin(half / R);
    const n = fine ? 14 : 6;
    f.mesh.tube(Array.from({ length: n + 1 }, (_, i): V3 => {
      const t = a * ((2 * i) / n - 1);
      return f.at(u + Math.sin(t) * R, g + top - R + Math.cos(t) * R, FRONT + 0.03);
    }), r, 5, PINK);
  };
  for (const w of windows) {
    archTrim(f, g, { ...w, wide: 1.78, high: 3.88 }, 0.15, FRONT + 0.03, PINK);
    arc(w.at, 1.02, 4.18, 4.55, 0.05);
    for (const s of [-1, 1]) f.block(w.at + s * 0.94 - 0.13, w.at + s * 0.94 + 0.13, g + 2.88, g + 3, FRONT, FRONT + 0.14, PINK);
    const back = FRONT - 0.3;
    small.block(w.at - 0.75, w.at + 0.75, g + 2.8, g + 2.94, back - 0.05, back + 0.08, PALE);
    const bars = fine ? 11 : 6;
    for (let i = 0; i <= bars; i++) small.flat(w.at - 0.7 + (i * 1.4) / bars - 0.018, w.at - 0.7 + (i * 1.4) / bars + 0.018, g + 0.62, g + 2.8, back, GATE);
    for (let k = 1; k < 6; k++) {
      const a = (k / 6) * Math.PI;
      site.details.tube([f.at(w.at, g + 2.94, back), f.at(w.at + Math.cos(a) * 0.74, g + 2.94 + Math.sin(a) * 0.72, back)], 0.022, 3, PALE);
    }
  }
  archTrim(f, g, { ...gate, wide: 1.72, high: 3.92 }, 0.12, FRONT + 0.03, PINK);
  arc(mid, 0.86, 4.22, 4.55, 0.05);
  // Seven round bites in the arch of the gate, and its leaves.
  const spring = gate.high - gate.wide / 2;
  const n = fine ? 56 : 28;
  const edge = (k: number, r: number): V3 => {
    const a = Math.PI * (1 - k / n);
    return f.at(mid + Math.cos(a) * r, g + spring + Math.sin(a) * r, FRONT - 0.12);
  };
  const bite = (k: number): number => 0.6 + 0.17 * Math.abs(Math.sin((k / n) * Math.PI * 7));
  for (let k = 0; k < n; k++) site.details.panel(edge(k, bite(k)), edge(k + 1, bite(k + 1)), edge(k + 1, 0.84), edge(k, 0.84), PALE);
  const leaves = fine ? 16 : 8;
  for (let i = 0; i <= leaves; i++) small.flat(mid - 0.8 + (i * 1.6) / leaves - 0.015, mid - 0.8 + (i * 1.6) / leaves + 0.015, g + 0.16, g + (Math.abs(i - leaves / 2) < leaves * 0.36 ? 3.1 : 2.5), FRONT - 0.36, NICHE);
  for (const y of [0.18, 1.2, 2.3]) small.flat(mid - 0.82, mid + 0.82, g + y, g + y + 0.06, FRONT - 0.35, NICHE);
  f.block(mid - 0.95, mid + 0.95, g - 0.05, g + 0.14, FRONT - 0.4, FRONT + 0.35, PALE);

  for (const u of [mid - 3.95, mid - 1.2, mid + 1.2, mid + 3.95]) {
    f.block(u - 0.38, u + 0.38, g, g + 0.1, FRONT, FRONT + 0.52, PALE);
    column(site, f, u, 0.225, g + 0.1, g + 2.9, 0.54, fine);
    column(site, f, u, 0.19, g + 2.9, g + BEAM, 0.36, fine);
  }
  cornice(f, g, 1.5, f.length - 1.5, FRONT, 0.85);
}

/** The long side: nine arched doors between sloping piers, and pairs of thin pilasters above. */
function side(site: Site, f: Face, g: number, fine: boolean): void {
  const mid = f.length / 2;
  const small = f.on(site.details);
  const bay = 2.16;
  const doors = Array.from({ length: 9 }, (_, i): Hole => ({ at: mid + (i - 4) * bay, wide: 1.12, low: 0.12, high: 3.3, arch: true, deep: 0.32, fill: DOOR }));
  cutWall(f, g, [1.5, f.length - 1.5], [0, CORNICE], WALL, doors, { out: SIDE, side: PALE, steps: fine ? 16 : 8 });
  const back = SIDE - 0.3;
  for (const h of doors) {
    archTrim(f, g, h, 0.17, SIDE + 0.04, PINK);
    small.block(h.at - 0.56, h.at + 0.56, g + 2.62, g + 2.74, back - 0.05, back + 0.08, PALE);
    // Panels of the two leaves, then the fan.
    for (const s of [-1, 1]) for (const [y0, y1] of fine ? [[0.35, 0.95], [1.1, 1.85], [2, 2.5]] as const : [[0.35, 2.5]] as const) {
      small.flat(h.at + s * 0.28 - 0.17, h.at + s * 0.28 + 0.17, g + y0, g + y1, back + 0.01, GATE);
      if (fine) small.flat(h.at + s * 0.28 - 0.13, h.at + s * 0.28 + 0.13, g + y0 + 0.05, g + y1 - 0.05, back + 0.02, DOOR);
    }
    const n = fine ? 12 : 6;
    const at = (k: number): V3 => {
      const a = Math.PI * (1 - k / n);
      return f.at(h.at + Math.cos(a) * 0.55, g + 2.74 + Math.sin(a) * 0.55, back + 0.02);
    };
    for (let k = 0; k < n; k++) {
      const i = site.details.vertex(f.at(h.at, g + 2.74, back + 0.02), [0, 0], DARK);
      site.details.vertex(at(k), [1, 0], DARK);
      site.details.vertex(at(k + 1), [1, 1], DARK);
      site.details.triangle(i, i + 2, i + 1);
    }
    if (fine) for (let k = 1; k < 6; k++) {
      const a = (k / 6) * Math.PI;
      site.details.tube([f.at(h.at, g + 2.74, back + 0.03), f.at(h.at + Math.cos(a) * 0.55, g + 2.74 + Math.sin(a) * 0.55, back + 0.03)], 0.018, 3, PALE);
    }
  }
  for (let i = 0; i <= 9; i++) {
    const u = mid + (i - 4.5) * bay;
    // The last piers disappear in the towers.
    const [l, r] = [Math.max(u - 0.38, 1.5), Math.min(u + 0.38, f.length - 1.5)];
    if (r - l < 0.1) continue;
    const [a, b, c, d] = [f.at(l, g, SIDE + 0.24), f.at(r, g, SIDE + 0.24), f.at(r, g + 2.68, SIDE + 0.08), f.at(l, g + 2.68, SIDE + 0.08)];
    f.mesh.panel(a, b, c, d, PALE);
    f.mesh.panel(f.at(l, g, SIDE), a, d, f.at(l, g + 2.68, SIDE), PALE);
    f.mesh.panel(b, f.at(r, g, SIDE), f.at(r, g + 2.68, SIDE), c, PALE);
    f.block(l - 0.06, r + 0.06, g + 2.66, g + 2.76, SIDE, SIDE + 0.17, PINK);
    f.block(l - 0.02, r + 0.02, g + 2.58, g + 2.66, SIDE, SIDE + 0.12, PINK);
    for (const s of [-0.17, 0.17]) if (u + s > 1.6 && u + s < f.length - 1.6) f.block(u + s - 0.1, u + s + 0.1, g + 2.76, g + BEAM, SIDE, SIDE + 0.09, PALE);
  }
  cornice(f, g, 1.5, f.length - 1.5, SIDE, 0.6);
}

export function dargah(site: Site, fine = false, ground?: number): void {
  const { mesh } = site;
  const g = ground ?? lowest(site, site.city.outline(TILE, ID));
  const [street, long, back, garden] = [new Face(mesh, A, B), new Face(mesh, B, C), new Face(mesh, C, D), new Face(mesh, D, A)];
  const short = (f: Face, out: number): Crown => ({ from: 1.45, to: f.length - 1.45, out, domes: [1.2, 4.25], gables: [2.15, 3.25] });
  const wide = (f: Face): Crown => ({ from: 1.45, to: f.length - 1.45, out: SIDE + 0.04, domes: [1.08, 3.24, 5.4, 7.56, 9], gables: [1.68, 2.66, 3.84, 4.82, 6, 6.98, 8.28] });
  front(site, street, g, fine);
  crown(site, street, g, short(street, FRONT + 0.1), fine);
  side(site, long, g, fine);
  crown(site, long, g, wide(long), fine);
  // The back is bare and level with the towers. The garden side is drawn the same way.
  cutWall(back, g, [0.6, back.length - 0.6], [0, CORNICE], WALL, [], { out: -0.4 });
  cutWall(garden, g, [0.6, garden.length - 0.6], [0, CORNICE], WALL, [], { out: -0.4 });
  crown(site, back, g, short(back, -0.45), fine);
  crown(site, garden, g, wide(garden), fine);
  mesh.floor([A, B, C, D].map(([x, z], _i, all): P => {
    const [mx, mz] = [(all[0]![0] + all[2]![0]) / 2, (all[0]![1] + all[2]![1]) / 2];
    return [mx + (x - mx) * 0.93, mz + (z - mz) * 0.93];
  }).reverse(), g + CORNICE + 0.1, ROOF);

  tower(site, street, INSET, g, 8, fine);
  tower(site, street, street.length - INSET, g, 8, fine);
  tower(site, back, INSET, g, 9, fine);
  tower(site, back, back.length - INSET, g, 9, fine);
}

export default {
  models: [{ name: 'Nagore Dargah', tile: TILE, build: (site) => dargah(site) }],
  corrections: { [ID]: { hide: true, why: 'Modelled by hand. The map says it is 1 m high' } },
} satisfies Landmark;
