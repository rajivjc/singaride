/**
 * Sri Veeramakaliamman Temple on Serangoon Road: the gate tower crowded with painted figures,
 * walls of grey tiles over red and white stripes, a parapet of little shrines and lions, and
 * the arched canopy over the entrance. A working place of worship, so its doors stay closed.
 */
import { Place } from '../chinese.ts';
import type { Site } from '../generic.ts';
import { lettering } from '../../hdb/kit.ts';
import type { V3 } from '../mesh.ts';
import { circle, type P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint, steps } from './kit.ts';
import { barrel, BLUE, CREAM, dome, figure, GOLD, GREEN, horseshoe, lion, MAUVE, miniature, PINK, pick, pot, ROSE, small, TEAL } from './little-india/temple-kit.ts';

const GREY = paint('#a19c93');
const DARK_GREY = paint('#6c6a67');
const WHITE = paint('#cbc6ba');
const RED = paint('#96302f');
const WOOD = paint('#4a2a1c');
const BRASS = paint('#b98f3a', 'gold');
const IRON = paint('#26282a');
const PALE = paint('#cfc9b8');

/** Heights above the ground. */
const [STRIPES, WALL] = [4.7, 7];
/** The walls in the model's own directions: u runs north along the front, v comes out of it. */
const RING: P[] = [
  [11.6, 0], [-11.6, 0], [-13.4, -2.5], [-13.2, -26.8], [-12.7, -46.4], [-7, -51.2], [6, -48.1], [5.6, -26.1], [5.2, -7.9], [11.7, -7.7],
];

/** The outer walls. Each stretch is drawn from a Place on it that faces out. */
function walls(site: Site, at: Place): void {
  const { mesh, details } = site;
  mesh.floor(RING.map(([u, v]) => at.p(u, v)).reverse(), at.y + WALL, paint('#a39d90', 'roof'));
  RING.forEach((from, i) => {
    const to = RING[(i + 1) % RING.length]!;
    const [a, b] = [at.p(...to), at.p(...from)];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const face = new Place((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, at.y, b[0] - a[0], b[1] - a[1]);
    const front = i === 0;
    const band = (h0: number, h1: number, p: typeof GREY, out = 0): void => face.patch(mesh, -length / 2, length / 2, h0, h1, out, p);
    band(-0.2, 0.6, DARK_GREY);
    band(0.6, STRIPES, WHITE);
    band(STRIPES, WALL, GREY);
    // Red stripes, except where the gate stands.
    const n = Math.max(1, Math.round(length / 0.76));
    for (let k = 0; k < n; k++) {
      const u = ((k + 0.5) / n - 0.5) * length;
      if (front && Math.abs(u) < 4.1) continue;
      const half = (length / n) * 0.25;
      face.patch(mesh, u - half, u + half, 0.6, STRIPES, 0.03, RED);
    }
    face.box(mesh, 0, 0, length + 0.1, 0.24, STRIPES, STRIPES + 0.14, DARK_GREY);
    // A stepped cornice.
    face.box(mesh, 0, 0, length + 0.16, 0.4, WALL - 0.34, WALL - 0.18, PALE);
    face.box(mesh, 0, 0, length + 0.3, 0.66, WALL - 0.18, WALL + 0.06, PALE);
    // The joints between the grey tiles.
    for (let h = STRIPES + 0.62; h < WALL - 0.5; h += 0.48) face.patch(details, -length / 2, length / 2, h, h + 0.035, 0.02, DARK_GREY);
  });
}

/** What stands on the wall: shrines with a figure in each, standing figures between them, and lions at the corners. */
function parapet(site: Site, at: Place): void {
  const { mesh, details } = site;
  const run = (from: P, to: P, shrines: number, n0: number, rich: boolean): void => {
    const [a, b] = [at.p(...from), at.p(...to)];
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const face = new Place((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, at.y + WALL + 0.06, b[0] - a[0], b[1] - a[1]);
    const step = length / shrines;
    for (let i = 0; i < shrines; i++) {
      const u = (i + 0.5) * step - length / 2;
      if (rich || i % 2 === 0) miniature(mesh, details, face.moved(u, -0.2), 1.62, 2.15, n0 + i);
      else {
        // Further back along the side, a resting lion takes the place of every second shrine.
        face.box(mesh, u, -0.2, 2, 0.7, 0, 0.3, pick([PINK, GREEN], i));
        lion(details, face.moved(u, -0.2, 0.3), 1.8, i % 4 === 1);
      }
      if (i < shrines - 1 && rich) {
        face.box(mesh, u + step / 2, -0.15, 0.62, 0.6, 0, 0.22, CREAM);
        figure(details, face.moved(u + step / 2, -0.1, 0.22), 1.5, { n: n0 + i * 2 });
      }
    }
  };
  run([-8.6, -0.1], [-4.2, -0.1], 2, 0, true);
  run([4.2, -0.1], [8.6, -0.1], 2, 3, true);
  run([-13.3, -25], [-13.4, -4.6], 7, 1, false);
  run([11.6, -1.9], [11.6, -7.4], 2, 2, true);
  run([5.3, -10], [5.6, -26], 5, 4, false);
  // A guardian with a staff at each front corner, between two lions.
  for (const s of [-1, 1]) {
    const corner = at.moved(s * 10.95, -0.75, WALL + 0.06);
    corner.box(mesh, 0, 0, 1.3, 1.2, 0, 0.55, MAUVE);
    corner.box(mesh, 0, 0, 1.44, 1.34, 0.55, 0.68, CREAM);
    figure(details, corner.moved(0, 0.12, 0.68), 1.75, { n: s > 0 ? 3 : 8, seated: true, sides: 8, staff: true });
    lion(details, at.moved(s * 9.35, -0.45, WALL + 0.06), 1.75, s > 0);
    lion(details, new Place(...at.p(s * (s < 0 ? 12.6 : 11.3), -2.4), at.y + WALL + 0.12, s * at.uz, -s * at.ux), 1.9, s > 0);
  }
}

/** One storey of the tower: a painted body, a ledge, and figures standing all round it. `t` picks its colours. */
export function storey(site: Site, at: Place, t: number, wide: number, deep: number, tall: number): void {
  const { mesh, details } = site;
  const body = pick([BLUE, ROSE, TEAL, MAUVE, ROSE], t);
  const ledge = tall * 0.17;
  at.box(mesh, 0, 0, wide - 0.7, deep - 0.7, 0, tall, body);
  at.box(mesh, 0, 0, wide, deep, 0, 0.08, CREAM);
  at.box(mesh, 0, 0, wide - 0.3, deep - 0.3, tall - ledge, tall - ledge * 0.5, pick([PINK, GREEN, PINK], t));
  at.box(mesh, 0, 0, wide - 0.02, deep - 0.02, tall - ledge * 0.5, tall, pick([CREAM, GREEN, CREAM, BLUE], t));
  const faces: [Place, number, number][] = [
    [at.moved(0, deep / 2), wide, 13 - t * 2], [new Place(...at.p(0, -deep / 2), at.y, -at.ux, -at.uz), wide, 7 - t],
    [new Place(...at.p(wide / 2, 0), at.y, at.uz, -at.ux), deep, 6 - t], [new Place(...at.p(-wide / 2, 0), at.y, -at.uz, at.ux), deep, 6 - t],
  ];
  faces.forEach(([face, long, m], f) => {
    const gated = f < 2;
    const window = [0.85, 0.75, 0.66, 0.58, 0.5][t]!;
    for (let i = 0; i < m; i++) {
      const u = ((i + 0.5) / m - 0.5) * (long - 0.2);
      if (gated && Math.abs(u) < window / 2 + 0.05) continue;
      // Painted piers behind the figures keep the tower lively from far away.
      face.box(mesh, u, -0.26, (long / m) * 0.46, 0.2, 0.08, tall - ledge, pick([PINK, CREAM, CREAM, GREEN, CREAM, GOLD, BLUE], i * 3 + t * 2));
      const guard = f === 0 && Math.abs(u) < window / 2 + 0.75;
      if (guard) figure(details, face.moved(u, 0.02, 0.08), tall * 0.98, { n: i * 3 + t * 5, staff: t % 2 === 0 });
      // A tall row at the back and a shorter one in front, shoulder to shoulder.
      else small(details, face.moved(u, i % 2 ? -0.06 : 0.04, i % 2 ? 0.2 : 0.08), tall * (i % 4 === 2 ? 0.6 : 0.78 + ((i * 5 + t) % 3) * 0.05), i * 3 + t * 5 + f, i % 4 === 2);
    }
    if (gated) {
      // The dark window in the middle, in a gilded frame under a horseshoe.
      const h = tall * 0.68;
      face.box(mesh, 0, -0.16, window + 0.3, 0.4, 0.08, h + 0.1, pick([ROSE, GREEN, MAUVE], t));
      face.patch(mesh, -window / 2, window / 2, 0.12, h, 0.055, paint('#17191c'));
      for (const s of [-1, 1]) face.box(details, s * (window / 2 + 0.06), 0.07, 0.08, 0.08, 0.08, h, GOLD);
      horseshoe(details, face, 0, 0.1, h, window * 0.56, 0.06, GOLD, 8);
    }
    // A row of small horseshoe gables along the ledge, each with a point on top.
    const gables = Math.round(long / 0.44);
    for (let i = 0; i < gables; i++) {
      const u = ((i + 0.5) / gables - 0.5) * (long - 0.1);
      const p = pick([GOLD, PINK, CREAM, GREEN, BLUE], i * 2 + t);
      const [x, z] = face.p(u, 0.02);
      details.pyramid(circle(x, z, 0.17, 4), face.y + tall - 0.02, [x, face.y + tall + 0.27, z], p);
      if (f !== 1) details.pyramid([face.p(u - 0.15, 0), face.p(u + 0.15, 0), face.p(u, -0.12)].reverse() as P[], face.y + tall - ledge * 0.55, face.at(u, 0.16, tall - 0.03), p);
    }
  });
}

/** The gate and its tower. The front stands a little proud of the wall. */
function tower(site: Site, at: Place): void {
  const { mesh, details } = site;
  const base = WALL + 0.25;
  const gate = at.moved(0, -1.9);
  const [wide, deep] = [8, 4.6];
  gate.box(mesh, 0, 0, wide, deep, -0.2, base, PALE);
  gate.box(mesh, 0, 0, wide + 0.3, deep + 0.3, -0.2, 0.55, DARK_GREY);
  gate.box(mesh, 0, 0, wide + 0.5, deep + 0.5, base - 0.4, base - 0.22, ROSE);
  gate.box(mesh, 0, 0, wide + 0.8, deep + 0.8, base - 0.22, base, CREAM);

  // Tall timber doors with a brass bell in every panel, in a frame of dark stone.
  const door = gate.moved(0, deep / 2);
  const [w, h] = [3.4, 4.3];
  for (const s of [-1, 1]) {
    door.box(mesh, s * (w / 2 + 0.3), 0.12, 0.6, 0.36, 0, h + 0.5, DARK_GREY);
    door.box(mesh, s * 3.2, 0.1, 0.5, 0.32, 0.55, base - 0.4, DARK_GREY);
    for (const [foot, high] of [[0.55, 0.45], [2.4, 0.3], [base - 1, 0.4]] as const) door.box(details, s * 3.2, 0.14, 0.66, 0.44, foot, foot + high, PALE);
    // A tall brass oil lamp on each side, with a small flame on its bowl.
    const [x, z] = door.p(s * 2.62, 0.7);
    const foot = door.y;
    mesh.turned(x, z, [[0.24, foot], [0.22, foot + 0.12], [0.07, foot + 0.24], [0.05, foot + 0.6]], 8, BRASS);
    details.turned(x, z, [[0.05, foot + 0.55], [0.1, foot + 0.68], [0.045, foot + 0.8], [0.04, foot + 1.15], [0.09, foot + 1.24], [0.04, foot + 1.34], [0.05, foot + 1.44], [0.25, foot + 1.5], [0.27, foot + 1.55], [0.04, foot + 1.53], [0.06, foot + 1.68], [0.02, foot + 1.86]], 10, BRASS);
    for (let i = 0; i < 5; i++) {
      const [a, b] = [x + Math.cos(i * 1.257) * 0.23, z + Math.sin(i * 1.257) * 0.23];
      details.pyramid(circle(a, b, 0.022, 4), foot + 1.56, [a, foot + 1.66, b], paint('#ffc36b', 'plain', 'lamp'));
    }
  }
  door.box(mesh, 0, 0.12, w + 1.2, 0.36, h, h + 0.6, DARK_GREY);
  door.box(mesh, 0, 0.05, w, 0.16, 0, h, WOOD);
  const [across, up] = [6, 7];
  for (let i = 0; i <= across; i++) door.box(details, (i / across - 0.5) * (w - 0.1), 0.15, 0.09, 0.05, 0.05, h, GOLD);
  for (let k = 0; k <= up; k++) door.box(details, 0, 0.15, w, 0.06, 0.06 + (k / up) * (h - 0.16), 0.15 + (k / up) * (h - 0.16), GOLD);
  for (let i = 0; i < across; i++) for (let k = 0; k < up; k++) {
    const [u, y] = [((i + 0.5) / across - 0.5) * (w - 0.1), 0.1 + ((k + 0.5) / up) * (h - 0.16)];
    const [x, z] = door.p(u, 0.18);
    details.pyramid(circle(x, z, 0.085, 5), door.y + y - 0.1, [x, door.y + y + 0.08, z], GOLD);
  }
  door.patch(details, -0.025, 0.025, 0.05, h, 0.19, paint('#1f130d'));
  // Two broad steps of red tiles.
  door.box(mesh, 0, 0.75, 5.6, 1.4, -0.1, 0.16, paint('#8f4536'));
  door.box(mesh, 0, 0.55, 5, 0.9, 0.16, 0.32, paint('#9a4d3c'));

  let y = base;
  const talls = [1.62, 1.46, 1.32, 1.16, 1.02];
  talls.forEach((tall, t) => {
    storey(site, gate.moved(0, 0, y), t, 7.6 - t * 0.78, 4.3 - t * 0.44, tall);
    y += tall;
  });
  // The barrel on top, with a horned face at each end and a row of gold pots.
  const top = gate.moved(0, 0, y);
  const [long, across2] = [3.9, 1.9];
  top.box(mesh, 0, 0, long, across2 * 0.86, 0, 0.34, ROSE);
  top.box(mesh, 0, 0, long + 0.3, across2 + 0.1, 0.34, 0.46, CREAM);
  barrel(mesh, top.moved(0, 0, 0.46), long, across2, 1.05, TEAL, ROSE, 0, 10);
  for (let i = 0; i < 7; i++) pot(mesh, top.at((i / 6 - 0.5) * long * 0.86, 0, 1.45), 0.75, 6);
  for (const side of [1, -1]) {
    const face = side > 0 ? top.moved(0, across2 / 2) : new Place(...top.p(0, -across2 / 2), top.y, -top.ux, -top.uz);
    for (const [u, r] of [[0, 0.5], [-1.15, 0.36], [1.15, 0.36]] as const) {
      horseshoe(details, face, u, 0.05, 0.72, r, 0.07, GOLD);
      horseshoe(details, face, u, 0.03, 0.72, r - 0.12, 0.07, PINK, 8);
      small(details, face.moved(u, 0.02, 0.44), r * 1.6, Math.round(u * 3) + 7, true);
    }
  }
  for (const s of [-1, 1]) {
    const end = new Place(...top.p((s * long) / 2, 0), top.y, s * top.uz, -s * top.ux);
    horseshoe(details, end, 0, 0.06, 0.98, 0.72, 0.1, GOLD, 12, 5);
    horseshoe(details, end, 0, 0.05, 0.98, 0.52, 0.1, GREEN, 10);
    figure(details, end.moved(0, 0.06, 0.5), 1, { n: 5 + s, seated: true, sides: 6 });
    // Horns that curl up and out.
    mesh.tube([top.at(s * (long / 2 - 0.1), 0, 1.3), top.at(s * (long / 2 + 0.16), 0, 1.75), top.at(s * (long / 2 + 0.1), 0, 2.15), top.at(s * (long / 2 - 0.12), 0, 2.3)], (t) => 0.17 - t * 0.13, 6, GOLD);
  }
}

/** The arched canopy between the street and the door, with its steel ribs and hanging leaves. */
function canopy(site: Site, at: Place): void {
  const { mesh, details } = site;
  const [half, spring, rise] = [3.4, 3, 2.75];
  const [near, far] = [8.9, 1.1];
  const cloth = paint('#cfcabc');
  const steel = paint('#c9c8c2');
  const arc = (v: number, k = 1): V3[] => steps(14).map((t) => {
    const a = Math.PI * t;
    return at.at(Math.cos(a) * half * k, v, spring + Math.sin(a) * rise * k);
  });
  mesh.sheet([arc(near), arc(far)], cloth, [1, 1], true);
  const ribs = 6;
  for (let i = 0; i <= ribs; i++) {
    const v = far + ((near - far) * i) / ribs;
    (i % ribs ? details : mesh).tube(arc(v, i % ribs ? 0.985 : 1.01), i % ribs ? 0.035 : 0.075, 5, steel);
    if (i % 2) continue;
    for (const s of [-1, 1]) {
      at.column(mesh, s * half, v, 0, spring, 0.06, steel, 6);
      // The builder skips sides under 8 cm, so posts this thin say for themselves that they stop the bike.
      site.blockers.circles.push([...at.p(s * half, v), 0.08, at.y - 0.3, at.y + spring]);
    }
    // The tie across, and struts up to the arch.
    details.tube([at.at(-half, v, spring), at.at(half, v, spring)], 0.03, 4, steel);
  }
  for (const s of [-1, 1]) mesh.tube([at.at(s * half, near, spring), at.at(s * half, far, spring)], 0.05, 5, steel);
  for (const k of [0.25, 0.5, 0.75]) {
    const a = Math.PI * k;
    details.tube([near, far].map((v) => at.at(Math.cos(a) * half * 0.985, v, spring + Math.sin(a) * rise * 0.985)), 0.03, 4, steel);
  }
  // Mango leaves strung along the arch, and a banana plant tied to each front post.
  const leaf = [paint('#5d8a3a'), paint('#7a9a44'), paint('#48742f')];
  for (let i = 0; i < 46; i++) {
    const a = Math.PI * ((i + 0.5) / 46);
    const [u, h] = [Math.cos(a) * half, spring + Math.sin(a) * rise];
    const drop = 0.3 + (i % 3) * 0.05;
    for (const [q, r] of [[-0.05, 0.05], [0.05, -0.05]] as const) details.quad(at.at(u + q, near + 0.09, h - drop), at.at(u + r, near + 0.09, h - drop), at.at(u + r * 1.4, near + 0.1, h - 0.05), at.at(u + q * 1.4, near + 0.1, h - 0.05), pick(leaf, i));
  }
  for (const s of [-1, 1]) {
    const foot = at.moved(s * (half - 0.35), near - 0.1);
    details.tube([foot.at(0, 0, 0), foot.at(0.02, 0, 1.5), foot.at(-s * 0.04, 0, 2.5)], (t) => 0.11 - t * 0.05, 6, paint('#8fa05a'));
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2 + s;
      const reach = 1.05 + (i % 3) * 0.22;
      const point = (t: number, w: number): V3 => {
        const out = reach * t;
        return foot.at(Math.cos(a) * out - Math.sin(a) * w, Math.sin(a) * out * 0.8 + Math.cos(a) * w, 2.45 + 1.1 * t - 1.35 * t * t);
      };
      const rows = [0, 0.2, 0.5, 0.8, 1].map((t, j) => [-1, 0, 1].map((w) => point(t, w * [0.03, 0.15, 0.2, 0.14, 0.01][j]!)));
      details.sheet(rows, pick(leaf, i), [1, 1], true);
    }
  }
  // A brass lamp on a chain inside.
  const [lx, ly, lz] = at.at(0, 5.2, 0);
  details.tube([at.at(0, 5.2, spring + rise), at.at(0, 5.2, spring + 1)], 0.015, 3, GOLD);
  details.turned(lx, lz, [[0.02, ly + spring + 0.4], [0.24, ly + spring + 0.62], [0.05, ly + spring + 0.72], [0.14, ly + spring + 1]], 8, paint('#c99a35', 'plain', 'lamp'));
}

/** The black railing by the footpath, the hedge behind it, the name board, and the shelters. */
function forecourt(site: Site, at: Place): void {
  const { mesh, details } = site;
  const rail = (u0: number, u1: number, v: number): void => {
    const [mid, long] = [(u0 + u1) / 2, u1 - u0];
    at.box(mesh, mid, v - 0.5, long, 0.6, 0, 0.95, paint('#54733a', 'planting', 'planting'));
    at.box(mesh, mid, v - 0.5, long + 0.16, 0.76, 0, 0.3, PALE);
    for (const h of [0.12, 1.28]) at.box(details, mid, v, long, 0.05, h, h + 0.05, IRON);
    const n = Math.round(long / 0.2);
    for (let i = 0; i <= n; i++) {
      // Thin square bars, drawn without their ends.
      const [x, z] = at.p(u0 + (i / n) * long, v);
      details.walls(circle(x, z, 0.018, 4), at.y + 0.12, at.y + 1.45, IRON);
    }
    for (let i = 0; i <= 3; i++) at.box(mesh, u0 + (i / 3) * long, v, 0.09, 0.09, 0, 1.55, IRON);
    site.blockers.walls.push([...at.p(u0, v), ...at.p(u1, v), at.y - 0.3, at.y + 1.45]);
  };
  rail(-11.2, -4.3, 9.4);
  rail(4.3, 11.2, 9.4);
  // The name board stands on two posts behind the railing.
  const board = at.moved(7.6, 8.6);
  for (const s of [-1, 1]) board.box(mesh, s * 2.35, 0, 0.1, 0.1, 0, 3.4, IRON);
  board.box(mesh, 0, 0, 4.6, 0.12, 2.35, 3.35, paint('#d8c98f'));
  board.box(details, 0, 0, 4.72, 0.16, 3.35, 3.42, RED);
  board.box(details, 0, 0, 4.72, 0.16, 2.28, 2.35, RED);
  const [bx, bz] = board.p(0, 0.07);
  const facing = { nx: -at.uz, nz: at.ux };
  const ink = paint('#d8c98f', 'plain', 'oxblood');
  lettering(details, 'SRI VEERAMAKALIAMMAN', bx, bz, facing, at.y + 2.88, 0.36, ink, 4.3);
  lettering(details, 'TEMPLE', bx, bz, facing, at.y + 2.46, 0.34, ink);
  // Two small shelters with mauve roofs stand on the left, where shoes are left.
  for (const u of [-8.3, -5.6]) {
    const tent = at.moved(u + 0.6, 6.3);
    for (const a of [-1.2, 1.2]) for (const b of [-1.2, 1.2]) {
      tent.column(mesh, a, b, 0, 2.4, 0.035, paint('#b9bcbc'), 5);
      site.blockers.circles.push([...tent.p(a, b), 0.06, at.y - 0.3, at.y + 2.4]);
    }
    // The shoe rack is a stack of thin shelves.
    site.blockers.rings.push({ points: tent.moved(0, -0.9).ring(2, 0.35), bottom: at.y - 0.3, top: at.y + 1.2 });
    const cloth = paint('#7d6a94');
    const ring = tent.ring(2.7, 2.7);
    mesh.walls(ring, tent.y + 2.2, tent.y + 2.45, cloth);
    mesh.pyramid(ring, tent.y + 2.45, tent.at(0, 0, 3.3), cloth);
    mesh.floor(ring, tent.y + 2.2, cloth, [], true);
    for (const h of [0.35, 0.75, 1.15]) tent.box(mesh, 0, -0.9, 2, 0.35, h, h + 0.05, paint('#8c8f90'));
    for (let i = 0; i < 14; i++) tent.box(details, ((i % 7) / 6 - 0.5) * 1.8, -0.88, 0.1, 0.26, i < 7 ? 0.4 : 0.8, i < 7 ? 0.48 : 0.88, pick([WOOD, IRON, RED, paint('#3f5f86')], i * 5));
  }
}

/** The halls behind the walls: only their roofs show from the street. */
function halls(site: Site, at: Place): void {
  const { mesh, details } = site;
  const top = at.y + WALL;
  at.box(mesh, -3.6, -15, 9.5, 14, WALL, WALL + 1.4, CREAM, paint('#a39d90', 'roof'));
  for (const [u, v, r, n] of [[-3.8, -33, 2.5, 0], [-9.2, -36, 1.7, 1], [1.6, -36, 1.7, 2]] as const) {
    const [x, z] = at.p(u, v);
    at.box(mesh, u, v, r * 2.3, r * 2.3, WALL, WALL + 0.9, pick([PINK, GREEN, BLUE], n));
    at.box(mesh, u, v, r * 2.5, r * 2.5, WALL + 0.9, WALL + 1.1, CREAM);
    dome(mesh, details, [x, top + 1.1, z], r, n);
  }
}

function temple(site: Site): void {
  // The middle of the front wall, in metres from the tile's corner.
  const [x, z]: P = [183.41, 10];
  const at = new Place(x, z, groundAt(site, x + 5, z + 3), 0.5168, -0.8561);
  walls(site, at);
  parapet(site, at);
  tower(site, at);
  halls(site, at);
  canopy(site, at);
  forecourt(site, at);
}

const why = 'Sri Veeramakaliamman Temple is modelled by hand';

export default {
  models: [{ name: 'Sri Veeramakaliamman Temple', tile: '117_125', build: temple }],
  corrections: {
    fb8002a2: { hide: true, why },
    '74b50eb2': { hide: true, why },
    a68c817e: { hide: true, why: 'Shelters in front of the temple, in its model' },
    '9c27dfde': {
      polygons: [[[151.78, 36.34, 153.82, 37.68, 155.77, 34.73, 157.73, 31.73, 160.61, 27.34, 158.51, 26]]],
      why: 'The outline covers half of the back lane off Belilios Road, so 1.5 m is taken off that side. How far it really reaches is a guess',
    },
  },
} satisfies Landmark;
