/** Victoria Theatre and Concert Hall: two matching halls with a clock tower between them. */
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import type { P } from '../shape.ts';
import { DIM, Face, Frame, around, band, entablature, figure, put, shade, slope, stone, sweep } from './civic-district/face.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';

const WHITE = stone('white');
/** Grooved grey plaster below, a lighter grey above, and white for everything carved. */
const LOW = paint('#8b8a87');
const HIGH = paint('#a3a09d');
const TILES = paint('#b4573a', 'tiles');
const COPPER = paint('#78a898', 'metal');
const FLAT = paint('#8b8c8a', 'roof');
const FRAME = paint('#d9d6cb');
const GLASS = paint('#4a5a56', 'lobby');
const BARS = paint('#3b3f3f');

/*
 * Heights in metres, measured from photos taken from the Padang, Marina Bay Sands and the Stamford hotel, with the
 * mapped outline as the scale and the tower's known 54 m as the height. The two halls mirror each other about MID.
 */
const MID = 37.5;
const LEDGE = 7.7;
const CAPITALS = 17.7;
const TOP = 19.5;
const RAIL = 20.9;
const LOWER_TOP = 16.4;
const FRONT = -7.2;
const REAR = -61;
/** The two ranges across each hall, as [front, back]. */
const RANGES: [P, P] = [[FRONT, -17.1], [-45.7, -55.4]];

/** One of the two halls. `x` counts from its own middle, away from the tower. */
interface Hall { name: [string, number][]; s: 1 | -1; apex: number; gables: P; loggia: boolean }
const HALLS: Hall[] = [
  { name: [['VICTORIA', -3], ['THEATRE', 3.4]], s: -1, apex: 24.5, gables: [-18.5, -43.8], loggia: false },
  { name: [['VICTORIA', -4.1], ['MEMORIAL', 1.7], ['HALL', 6.2]], s: 1, apex: 23.6, gables: [-16.7, -54.2], loggia: true },
];
const CENTRE = 21.1;
/** The outer ends of the ranges, the walls between them and the tall hall behind those. */
const OUTER = 16.4;
const SIDE = { hall: 9.5, loggia: 14.7, inner: 16.3 };

const upper = (y: number): P[] => entablature(y + CAPITALS, TOP - CAPITALS, 0.75);

/** A round light in a white ring with a stone at each quarter. */
function light(face: Face, u: number, y: number): void {
  const { details } = face.work;
  face.disc(u, y, 1.02, 0.1, WHITE);
  face.disc(u, y, 0.58, 0.14, paint('#454b4c'));
  for (const d of [-0.29, 0, 0.29]) {
    face.quad(u + d - 0.02, u + d + 0.02, y - 0.5, y + 0.5, 0.17, FRAME, details);
    face.quad(u - 0.5, u + 0.5, y + d - 0.02, y + d + 0.02, 0.17, FRAME, details);
  }
  face.box(u - 0.2, u + 0.2, y + 0.62, y + 1.2, 0, 0.2, WHITE, details, false);
  face.box(u - 0.2, u + 0.2, y - 1.3, y - 0.62, 0, 0.2, WHITE, details, false);
}

/** The walls of the front: blind arches over the lower windows, round lights over the upper ones. */
function wing(face: Face, y: number, windows: number[], posts: number[]): void {
  const l = face.length;
  const edges = [0, ...windows.slice(1).map((w, i) => (w + windows[i]!) / 2), l];
  windows.forEach((u, i) => {
    const [a, b] = [edges[i]!, edges[i + 1]!];
    face.bay(a, b, y, y + LEDGE - 0.4, LOW, { w: 1.27, sill: y + 1.72, head: y + 4.05, bars: [4, 5], frame: FRAME, border: 0.16, ledge: true, courses: 0.55, trim: WHITE }, u);
    face.bay(a, b, y + LEDGE - 0.4, y + CAPITALS, HIGH, { w: 1.25, sill: y + 8.86, head: y + 12.7, bars: [4, 6], frame: FRAME, border: 0.24, hood: 'triangle', ledge: true, trim: WHITE }, u);
    face.quoins(u - 0.8, u + 0.8, y + 1.75, y + 4.1, WHITE);
    face.quoins(u - 0.87, u + 0.87, y + 8.95, y + 12.8, WHITE);
    face.box(u - 1.25, u + 1.25, y + 4.75, y + 4.95, 0, 0.14, WHITE, face.work.details);
    face.disc(u, y + 4.95, 1.13, 0.08, FRAME, true);
    face.voussoirs(u, y + 4.95, 1.13, 0.5, shade(LOW, 0.9), 9);
    face.box(u - 0.28, u + 0.28, y + 4.1, y + 4.75, 0, 0.2, WHITE, face.work.details);
    face.box(u - 1.25, u + 1.25, y + 8.15, y + 8.6, 0, 0.12, WHITE, face.work.details);
    light(face, u, y + 16.05);
  });
  for (const u of posts) {
    face.box(u - 0.55, u + 0.55, y + LEDGE, y + 9, 0, 0.26, WHITE);
    face.pilaster(u, y + 9, y + CAPITALS, 0.8, WHITE, 'white');
  }
  face.box(0, l, y, y + 1.25, 0, 0.1, shade(LOW, 0.95));
}

/** The big arched gable that closes the end of a range, over the cornice. */
function arched(face: Face, m: number, y: number, r: number, rise: number, deep: number): void {
  const { mesh, details } = face.work;
  const k = 14;
  const at = (j: number, q: number): P => [m - Math.cos((j / k) * Math.PI) * q, y + (Math.sin((j / k) * Math.PI) * rise * q) / r];
  for (let j = 0; j < k; j++) {
    const [a, b] = [at(j, r - 0.4), at(j + 1, r - 0.4)];
    face.rake(...a, ...b, 0.4, -deep, 0.55, WHITE);
    for (const n of [0.1, 0.1 - deep]) {
      const wall = [face.at(a[0], y, n), face.at(b[0], y, n), face.at(b[0], b[1] + 0.05, n), face.at(a[0], a[1] + 0.05, n)] as const;
      if (n > 0) mesh.panel(...wall, WHITE);
      else mesh.panel(wall[1], wall[0], wall[3], wall[2], WHITE);
    }
    const [c, d] = [at(j + 0.5, r - 0.62), 0.12];
    face.box(c[0] - d, c[0] + d, c[1] - d, c[1] + d, 0.1, 0.4, WHITE, details);
  }
  face.disc(m, y + rise * 0.36, 0.6, 0.16, shade(WHITE, 0.92));
  for (const s of [-1, 1]) {
    const swag = [[0.7, 0.42], [1.6, 0.3], [2.5, 0.13]].map(([d, h]) => face.at(m + s * d! * (r / 4.4), y + rise * h!, 0.18));
    details.tube(swag, 0.16, 6, shade(WHITE, 0.92));
  }
}

/** Short posts with a dark window in every gap, just under the cornice. */
function attic(face: Face, m: number, y: number, gap: number, count: number): void {
  const { details } = face.work;
  for (let i = 0; i < count; i++) face.quad(m + (i - (count - 1) / 2) * gap - 0.4, m + (i - (count - 1) / 2) * gap + 0.4, y + 16.1, y + 17.5, 0.05, shade(FRAME, 0.8));
  for (let i = 0; i <= count; i++) {
    const u = m + (i - count / 2) * gap;
    for (const [w, a, b] of [[0.28, 15.75, 17.7], [0.4, 16.1, 16.4], [0.4, 16.7, 17], [0.4, 17.3, 17.6]] as const) face.box(u - w, u + w, y + a, y + b, 0, w === 0.28 ? 0.2 : 0.3, WHITE, details);
  }
}

/** The narrow end of a range: paired pilasters, a half-round light and an arched gable. */
function pavilion(face: Face, y: number, base = 0): void {
  const l = face.length;
  const m = l / 2;
  if (!base) {
    face.bay(0, l, y, y + LEDGE - 0.4, LOW, { w: 0.8, sill: y + 2.4, head: y + 4.5, bars: [2, 5], frame: FRAME, depth: 0.3, courses: 0.55, trim: LOW });
    for (const s of [-1, 1]) face.quad(m + s * 1.75 - 0.3, m + s * 1.75 + 0.3, y + 2.4, y + 4.5, 0.05, FRAME);
    face.box(0, l, y, y + 1.25, 0, 0.1, shade(LOW, 0.95));
  }
  face.bay(0, l, y + Math.max(base, LEDGE - 0.4), y + CAPITALS, HIGH, base ? undefined : { w: 0.85, sill: y + 9.2, head: y + 12.35, bars: [2, 6], frame: FRAME, border: 0.2, ledge: true, trim: WHITE });
  if (!base) {
    for (const s of [-1, 1]) {
      face.quad(m + s * 1.75 - 0.4, m + s * 1.75 + 0.4, y + 9.2, y + 12.35, 0.05, FRAME);
      face.box(m + s * 0.9 - 0.3, m + s * 0.9 + 0.3, y + 9, y + 12.5, 0, 0.22, WHITE, face.work.details);
      face.box(m + s * 2.45 - 0.2, m + s * 2.45 + 0.2, y + 9, y + 12.5, 0, 0.22, WHITE, face.work.details);
    }
    face.box(m - 2.75, m + 2.75, y + 12.5, y + 13.1, 0, 0.3, WHITE);
    face.disc(m, y + 13.55, 1.25, 0.14, WHITE, true);
    face.disc(m, y + 13.65, 0.78, 0.2, paint('#454b4c'), true);
    face.box(m - 0.22, m + 0.22, y + 14.4, y + 15.1, 0, 0.26, WHITE, face.work.details);
    face.box(0, l, y + LEDGE, y + 8.9, 0, 0.3, WHITE);
  }
  attic(face, m, y, 1.3, 4);
  for (const u of [0.6, 1.8, l - 1.8, l - 0.6]) face.pilaster(u, y + Math.max(base, 8.9), y + CAPITALS, 0.95, WHITE, 'white');
  arched(face, m, y + TOP, m - 0.1, 3.6, 0.8);
}

/** Two stout columns held together by square blocks. */
function twins(face: Face, u: number, n: number, y0: number, y1: number): void {
  const { mesh, details } = face.work;
  face.slab(u - 0.95, u + 0.95, y0, y0 + 0.9, n, 0.9, WHITE);
  for (const s of [-0.42, 0.42]) {
    const [x, z] = face.xz(u + s, n);
    mesh.turned(x, z, [[0.36, y0 + 0.9], [0.33, y1 - 0.35], [0.45, y1 - 0.2], [0.45, y1]], 8, WHITE);
  }
  for (let i = 0; i < 3; i++) {
    const h = y0 + 1.5 + ((y1 - y0 - 1.6) * i) / 3;
    face.slab(u - 0.84, u + 0.84, h, h + 0.42, n, 0.8, WHITE, details);
  }
}

/** Arches with a heavy pier between each two, and what stands over them. */
function arcade(face: Face, y: number, edges: number[], open: boolean): void {
  const { details } = face.work;
  const l = face.length;
  edges.slice(1).forEach((b, i) => {
    const a = edges[i]!;
    const m = (a + b) / 2;
    const w = Math.min(3, b - a - 1.3);
    face.bay(a, b, y, y + LEDGE - 0.4, LOW, { w, sill: y + (open ? 0.5 : 0.1), head: y + 5.3, arch: 'round', fill: open ? 'glass' : 'louvres', depth: 0.9, border: 0.28, bars: [3, 3], frame: open ? BARS : FRAME, trim: WHITE });
    face.box(m - 0.24, m + 0.24, y + 5.2, y + 6.3, 0, 0.3, WHITE, details);
    if (open) {
      face.bay(a, b, y + LEDGE - 0.4, y + 13.4, WHITE, { w: b - a - 0.7, sill: y + LEDGE + 0.1, head: y + 13.3, fill: 'none', depth: 1.1 });
      const back = new Face(face.work, face.xz(a + 0.2, -1), face.xz(b - 0.2, -1));
      back.quad(0, back.length, y + LEDGE, y + 13.4, 0, GLASS);
      for (const t of [0.33, 0.67]) back.box(back.length * t - 0.04, back.length * t + 0.04, y + LEDGE, y + 13.4, 0, 0.08, BARS, details, false);
      face.balustrade(a + 0.9, b - 0.9, y + LEDGE, 0.9, -0.3, 'white', 9);
    } else {
      face.bay(a, b, y + LEDGE - 0.4, y + 13.4, WHITE, { w: 1.7, sill: y + 8.9, head: y + 12.7, bars: [4, 5], frame: FRAME, border: 0.25, hood: 'key', ledge: true, trim: WHITE });
    }
  });
  edges.forEach((u, i) => {
    if (i === 0 || i === edges.length - 1) return;
    face.box(u - 0.95, u + 0.95, y, y + LEDGE - 0.4, 0, 0.3, LOW);
    for (let h = 0.55; h < LEDGE - 1.6; h += 0.55) face.quad(u - 0.95, u + 0.95, y + h, y + h + 0.05, 0.345, shade(LOW, 0.62), details);
    face.disc(u, y + 6.55, 0.42, 0.36, shade(LOW, 1.12));
    twins(face, u, open ? 0 : 0.15, y + LEDGE, y + 13.4);
  });
  sweep(face.work.mesh, [face.xz(0, 0), face.xz(l, 0)], false, entablature(y + 13.4, 1.9, 0.6), WHITE);
  face.slab(0, l, y + 15.3, y + LOWER_TOP, -0.2, 0.45, WHITE);
}

/** A temple front: paired columns at the ends, one more between each two bays, and a gable over them. */
function porch(site: Site, f: Frame, hall: Hall, y: number): void {
  const { mesh, details } = site;
  const c = MID + hall.s * CENTRE;
  const [u0, u1, front] = [c - 8.2, c + 8.2, -0.3];
  const foot = 8.6;
  const sides: [P, P][] = [[f.p(u0, front), f.p(u1, front)], [f.p(u1, front), f.p(u1, FRONT)], [f.p(u0, FRONT), f.p(u0, front)]];
  for (const [i, [a, b]] of sides.entries()) {
    const face = new Face(site, a, b);
    const l = face.length;
    const w = i ? 3 : 2.5;
    const middles = i ? [l / 2] : [l / 2 - 4.45, l / 2, l / 2 + 4.45];
    const edges = i ? [0, l] : [0, l / 2 - 2.22, l / 2 + 2.22, l];
    middles.forEach((u, k) => {
      face.bay(edges[k]!, edges[k + 1]!, y, y + LEDGE - 0.4, LOW, { w, sill: y + 0.05, head: y + 5, arch: 'round', fill: 'none', depth: 0.8, border: 0.3, courses: 0.55, trim: WHITE }, u);
      face.box(u - 0.28, u + 0.28, y + 5, y + 6.05, 0, 0.3, WHITE, details);
      if (i) face.voussoirs(u, y + 5 - w / 2, w / 2 + 0.3, 0.6, WHITE, 5);
      else {
        // Railings with a crest of curled iron, over a low balustrade.
        face.balustrade(u - w / 2, u + w / 2, y + 0.1, 1, -0.4, 'white', 9);
        for (let q = 1; q < 14; q++) {
          const d = (q / 14 - 0.5) * w;
          face.quad(u + d - 0.025, u + d + 0.025, y + 1.1, y + 3.75 + Math.cos((d / w) * Math.PI) * 0.4, -0.4, BARS, details);
        }
        for (const h of [1.2, 2.5, 3.6]) face.quad(u - w / 2, u + w / 2, y + h, y + h + 0.06, -0.39, BARS, details);
        details.tube([[0, 3.9], [0.22, 4.15], [0, 4.45], [-0.22, 4.15], [0, 3.9]].map(([d, h]) => face.at(u + d!, y + h!, -0.38)), 0.03, 4, BARS);
      }
    });
    // Garlands under the balcony.
    const swags = Math.round(l / 1.85);
    for (let k = 0; k < swags; k++) {
      const u = (l * (k + 0.5)) / swags;
      details.tube([-0.75, -0.38, 0, 0.38, 0.75].map((d) => face.at(u + d, y + 6.95 - (0.56 - d * d) * 0.55, 0.05)), 0.08, 4, shade(LOW, 1.12));
      if (k) face.disc((l * k) / swags, y + 6.8, 0.2, 0.1, shade(LOW, 1.12));
    }
    const glass = new Face(site, face.xz(i ? 0 : 1, -1.1), face.xz(i ? l : l - 1, -1.1));
    glass.quad(0, glass.length, y + LEDGE, y + CAPITALS, 0, GLASS);
    for (const u of i ? [l / 2] : [l / 2 - 6.2, l / 2 - 3.15, l / 2 - 1.9, l / 2 + 1.5, l / 2 + 3.2, l / 2 + 6.2]) glass.box(u - 1.05, u - 0.95, y + LEDGE, y + CAPITALS, 0, 0.12, FRAME, details, false);
    for (const h of [10.9, 14.3]) glass.box(0, glass.length, y + h - 0.04, y + h + 0.04, 0, 0.1, BARS, details, false);
    const posts = i ? [0.45, 1.55, l - 0.5] : [1.6, l / 2 - 2.2, l / 2 + 2.2, l - 1.6];
    // Square pillars hold the corners.
    if (i === 0) for (const u of [0.45, l - 0.45]) {
      face.slab(u - 0.45, u + 0.45, y + foot, y + CAPITALS, -0.45, 0.9, WHITE);
      face.pilaster(u, y + foot, y + CAPITALS, 0.86, WHITE, 'white');
    }
    for (const u of posts) {
      face.slab(u - 0.6, u + 0.6, y + LEDGE, y + foot, -0.45, 1.1, WHITE);
      if (i !== 1 || u > 1) face.column(u, -0.45, y + foot, CAPITALS - foot, 'corinthian', 'white');
    }
    const rails: P[] = i ? [[2.1, l - 1.1]] : posts.slice(1).map((p, k): P => [posts[k]! + 0.6, p - 0.6]);
    for (const [p, q] of rails) face.balustrade(p, q, y + LEDGE - 0.1, foot - LEDGE + 0.1, -0.4, 'white', 9);
    face.dentils(0, l, y + 19.02, 0.2, 0.2, 0.5, WHITE);
    face.box(0, l, y, y + 1.1, 0, 0.1, shade(LOW, 0.95), details);
  }
  const face = new Face(site, sides[0]![0], sides[0]![1]);
  const m = face.length / 2;
  for (const [word, u] of hall.name) face.letters(word, m + u, y + 18.2, 0.5, 0.1, BARS);
  gable(face, face.length, y + TOP + 0.1, hall.apex - TOP - 0.65);
  // The coat of arms, held by two beasts.
  face.disc(m, y + TOP + 1.7, 0.6, -0.55, shade(WHITE, 0.93));
  for (const s of [-1, 1]) figure(site, face, m + s * 1.05, y + TOP + 0.75, -0.6, 1.75, 0, -s, shade(WHITE, 0.93));
  details.tube([-1.3, -0.6, 0, 0.6, 1.3].map((d) => face.at(m + d, y + TOP + 0.75 + d * d * 0.12, -0.58)), 0.1, 5, shade(WHITE, 0.93));

  const floor = f.rect(u0, u1, FRONT, front);
  mesh.floor(floor, y + 6.9, shade(HIGH, DIM.ceiling), [], true);
  mesh.floor(floor, y + LEDGE, HIGH);
  mesh.floor(floor, y + CAPITALS, shade(WHITE, DIM.ceiling), [], true);
  details.floor(f.rect(u0 + 0.7, u1 - 0.7, FRONT, front - 0.7), y + 0.1, paint('#a39d90'));
}

/** The gable of a temple front, with a sloping white cornice on each side. */
function gable(face: Face, l: number, y: number, rise: number): void {
  const [k, m] = [0.55, l / 2];
  face.triangle([-k, y - 0.05], [l + k, y - 0.05], [m, y + rise + 0.05], -0.7, WHITE);
  for (const [a, ya, b, yb] of [[-k, y - 0.05, m, y + rise], [m, y + rise, l + k, y - 0.05]] as const) {
    face.rake(a, ya, b, yb, 0.3, -0.75, 0.25, WHITE);
    face.rake(a, ya + 0.3, b, yb + 0.3, 0.28, -0.75, 0.6, WHITE);
  }
}

/** A tiled roof with a gable at each end. `along` is 'u' for a ridge across the front. */
function gabled(site: Site, f: Frame, along: 'u' | 'n', [s0, s1]: P, middle: number, half: number, eave: number, ridge: number): void {
  const at = (s: number, t: number, h: number): V3 => {
    const [x, z] = along === 'u' ? f.p(s, middle + t) : f.p(middle + t, s);
    return [x, h, z];
  };
  for (const t of [half, -half]) {
    const points = [at(s0, t, eave), at(s1, t, eave), at(s1, 0, ridge), at(s0, 0, ridge)];
    slope(site.mesh, (along === 'u') === t > 0 ? points : [points[1]!, points[0]!, points[3]!, points[2]!], along === 'u' ? f.u : f.n, TILES);
  }
  site.details.tube([at(s0, 0, ridge), at(s1, 0, ridge)], 0.14, 5, { ...shade(TILES, 0.85), facade: 'plain' });
}

/** The white gable that stands up at each end of the tall roof. */
function parapet(site: Site, f: Frame, c: number, n: number, half: number, y: number): void {
  const face = new Face(site, f.p(c - half, n + 0.25), f.p(c + half, n + 0.25));
  const [foot, apex] = [y + 20.7, y + 24.95];
  const m = half;
  for (const back of [0, -0.5]) {
    const [a, b]: [P, P] = back ? [[m * 2, y + TOP], [0, y + TOP]] : [[0, y + TOP], [m * 2, y + TOP]];
    site.mesh.panel(face.at(...a, back), face.at(...b, back), face.at(b[0], foot, back), face.at(a[0], foot, back), WHITE);
    face.triangle([a[0], foot], [b[0], foot], [m, apex], back, WHITE);
  }
  face.rake(0, foot, m, apex, 0.25, -0.65, 0.15, WHITE);
  face.rake(m, apex, m * 2, foot, 0.25, -0.65, 0.15, WHITE);
}

/** Everything of one hall except its porch. */
function hallOf(site: Site, f: Frame, hall: Hall, y: number): void {
  const { mesh } = site;
  const c = MID + hall.s * CENTRE;
  // From the hall's own middle to the building's axes, and a wall between two such points.
  const at = (x: number, n: number): P => f.p(c + hall.s * x, n);
  const wall = (a: P, b: P): Face => (hall.s > 0 ? new Face(site, at(...a), at(...b)) : new Face(site, at(...b), at(...a)));
  /** Along a wall, counted from its left end. */
  const along = (l: number, list: number[]): number[] => (hall.s > 0 ? list : list.map((u) => l - u)).sort((a, b) => a - b);
  const block = (x0: number, x1: number, n0: number, n1: number): P[] => f.rect(Math.min(c + hall.s * x0, c + hall.s * x1), Math.max(c + hall.s * x0, c + hall.s * x1), n0, n1);

  // The front, on both sides of the porch.
  const inner = wall([-CENTRE + 5, FRONT], [-8.2, FRONT]);
  wing(inner, y, along(inner.length, [CENTRE - 5 - 14.3, CENTRE - 5 - 10]), along(inner.length, [CENTRE - 5 - 12.05, inner.length - 0.35, 0.35]));
  const outer = wall([8.2, FRONT], [OUTER, FRONT]);
  wing(outer, y, along(outer.length, [1.8, 5.75]), along(outer.length, [3.8, outer.length - 0.45]));
  const behind = new Face(site, f.p(c - 8.2, FRONT), f.p(c + 8.2, FRONT));
  behind.quad(0, 16.4, y, y + LEDGE, 0, shade(LOW, DIM.gallery));
  porch(site, f, hall, y);

  // The ends of the two ranges, outside and over the roofs between the halls.
  const [[f0, f1], [r0, r1]] = RANGES;
  pavilion(wall([OUTER, f0], [OUTER, f1]), y);
  pavilion(wall([OUTER, r0], [OUTER, r1]), y);
  pavilion(wall([-SIDE.inner, r1], [-SIDE.inner, r0]), y, LOWER_TOP - 0.4);
  for (const [n, x0, x1, base] of [[f1, OUTER, SIDE.hall, 0], [r0, SIDE.hall, OUTER, 0], [r1, OUTER, 8, 0], [f1, -SIDE.hall, -CENTRE + 4, LOWER_TOP - 0.4], [r0, -SIDE.inner, -SIDE.hall, LOWER_TOP - 0.4], [r1, -8, -SIDE.inner, LOWER_TOP - 0.4]] as const) {
    const side = wall([x0, n], [x1, n]);
    side.quad(0, side.length, y + Math.max(base, 0), y + CAPITALS, 0, base ? HIGH : shade(HIGH, 0.98));
    if (side.length > 4) light(side, side.length / 2, y + (n === f1 || n === r0 ? 16.6 : 17) - 0.5);
  }

  // The arcade along the street, a storey lower than the rest, and the wall of the tall hall behind it.
  const street = hall.loggia ? SIDE.loggia : 13.1;
  const low = wall([street, f1], [street, r0]);
  const edges = [0, 4.4, 9.3, 14.2, 19.1, 24, low.length];
  arcade(low, y, edges, hall.loggia);
  mesh.floor(block(SIDE.hall, street, r0, f1), y + LOWER_TOP - 0.3, FLAT);
  for (const [x, a, b] of [[SIDE.hall, f1, r0], [-SIDE.hall, r0, f1]] as const) {
    const tall = wall([x, a], [x, b]);
    const l = tall.length;
    tall.quad(0, l, y + LOWER_TOP - 0.4, y + CAPITALS, 0, HIGH);
    const count = 6;
    for (let i = 0; i < count; i++) {
      const u = (l * (i + 0.5)) / count;
      if (hall.loggia || x < 0) for (const d of [-1.3, 0, 1.3]) tall.box(u + d - 0.4, u + d + 0.4, y + LOWER_TOP, y + CAPITALS - 0.1, 0, 0.12, WHITE, site.details, false);
      else for (const d of [-0.75, 0.75]) tall.quad(u + d - 0.4, u + d + 0.4, y + 17.9, y + 19.1, 0.12, shade(FRAME, 0.62));
    }
    if (!hall.loggia && x > 0) {
      tall.slab(0, l, y + CAPITALS, y + RAIL - 0.2, -0.15, 0.4, WHITE);
      continue;
    }
    sweep(mesh, [tall.xz(0, 0), tall.xz(l, 0)], false, entablature(y + CAPITALS, TOP - CAPITALS, 0.5), WHITE);
    tall.balustrade(0.4, l - 0.4, y + TOP, RAIL - TOP, -0.35, 'white', 4.9);
  }

  // The cornice runs round both ranges, and a balustrade stands on it.
  const front: P[] = [at(-CENTRE + 5, FRONT), at(-8.2, FRONT), at(-8.2, -0.3), at(8.2, -0.3), at(8.2, FRONT), at(OUTER, f0), at(OUTER, f1), at(SIDE.hall, f1)];
  const rest: P[][] = [[at(SIDE.hall, r0), at(OUTER, r0), at(OUTER, r1), at(8.2, r1)], [at(-8.2, r1), at(-SIDE.inner, r1), at(-SIDE.inner, r0), at(-SIDE.hall, r0)], [at(-SIDE.hall, f1), at(-CENTRE + 4, f1)]];
  const way = (path: P[]): P[] => (hall.s > 0 ? path : [...path].reverse());
  sweep(mesh, way(front), false, upper(y), WHITE);
  for (const path of rest) sweep(mesh, way(path), false, upper(y), WHITE);
  sweep(mesh, way(front.slice(0, -1)), false, band(y + LEDGE - 0.55, 0.6, 0.35), shade(LOW, 1.08));
  sweep(mesh, way([at(OUTER, r0), at(OUTER, REAR)]), false, band(y + LEDGE - 0.55, 0.6, 0.35), shade(LOW, 1.08));
  sweep(mesh, [low.xz(0, 0), low.xz(low.length, 0)], false, band(y + LEDGE - 0.55, 0.6, 0.5), shade(LOW, 1.08));
  for (const [n, x0, x1] of [[f0, -CENTRE + 5, -8.6], [f0, 8.6, OUTER], [f1, OUTER, SIDE.hall], [r0, SIDE.hall, OUTER], [r1, OUTER, 8.6], [r0, -SIDE.inner, -SIDE.hall], [r1, -8.6, -SIDE.inner], [f1, -SIDE.hall, -CENTRE + 4]] as const) {
    const side = wall([x0, n], [x1, n]);
    side.balustrade(0.1, side.length - 0.1, y + TOP, RAIL - TOP, -0.35, 'white', 4);
  }
  for (const [n0, n1] of RANGES) mesh.floor(block(-SIDE.inner, OUTER, n1, n0), y + TOP - 0.05, FLAT);

  // Roofs: one across each range, one over each temple front, and the tall one between two white gables.
  const ends = (x0: number, x1: number): P => [Math.min(c + hall.s * x0, c + hall.s * x1), Math.max(c + hall.s * x0, c + hall.s * x1)];
  gabled(site, f, 'u', ends(-CENTRE + 4.2, OUTER - 0.7), (f0 + f1) / 2, 4.3, y + 20, y + 22);
  gabled(site, f, 'u', ends(-SIDE.inner + 0.7, OUTER - 0.7), (r0 + r1) / 2, 4.3, y + 20, y + 22);
  const [g0, g1] = hall.gables;
  gabled(site, f, 'n', [g0, -1.05], c, 8.75, y + TOP + 0.63, y + hall.apex + 0.03);
  gabled(site, f, 'n', [REAR + 0.75, g1], c, 8.75, y + TOP + 0.63, y + 23.2);
  gabled(site, f, 'n', [g1, g0], c, SIDE.hall - 0.7, y + 20.1, y + 24.8);
  for (const n of hall.gables) parapet(site, f, c, n, SIDE.hall - 0.6, y);
  rear(site, f, hall, y);
}

/** The back on the street side: another temple front, with lower blocks on both sides of it. */
function rear(site: Site, f: Frame, hall: Hall, y: number): void {
  const { mesh } = site;
  const c = MID + hall.s * CENTRE;
  const face = new Face(site, f.p(c + 8.2, REAR), f.p(c - 8.2, REAR));
  const l = face.length;
  const m = l / 2;
  const middles = [m - 4.4, m, m + 4.4];
  const edges = [0, m - 2.2, m + 2.2, l];
  middles.forEach((u, i) => {
    const [a, b] = [edges[i]!, edges[i + 1]!];
    face.bay(a, b, y, y + LEDGE - 0.4, LOW, { w: 1.7, sill: y + 0.6, head: y + 4.7, arch: 'round', fill: 'louvres', frame: FRAME, border: 0.35, courses: 0.55, trim: WHITE }, u);
    face.box(u - 0.2, u + 0.2, y + 4.7, y + 5.8, 0, 0.26, WHITE, site.details);
    face.bay(a, b, y + LEDGE - 0.4, y + CAPITALS, HIGH, { w: 1.25, sill: y + 8.9, head: y + 12.7, fill: 'louvres', frame: FRAME, border: 0.24, hood: 'triangle', ledge: true, trim: WHITE }, u);
    light(face, u, y + 16.05);
    face.balustrade(u - 1.5, u + 1.5, y + LEDGE, 0.9, 0.35, 'white', 9);
  });
  for (const u of [0.5, l - 0.5]) face.pilaster(u, y + 8.7, y + CAPITALS, 0.95, WHITE, 'white');
  for (const u of [1.7, m - 2.2, m + 2.2, l - 1.7]) {
    face.slab(u - 0.55, u + 0.55, y + LEDGE, y + 8.7, 0.35, 0.9, WHITE);
    face.column(u, 0.3, y + 8.7, CAPITALS - 8.7, 'corinthian', 'white');
  }
  for (let k = 0; k < 7; k++) site.details.tube([-0.8, -0.4, 0, 0.4, 0.8].map((d) => face.at(m + (k - 3) * 1.9 + d, y + 6.9 - (0.64 - d * d) * 0.55, 0.05)), 0.08, 4, shade(LOW, 1.12));
  const back: P[] = [f.p(c + 8.2, RANGES[1][1]), f.p(c + 8.2, REAR), f.p(c - 8.2, REAR), f.p(c - 8.2, RANGES[1][1])];
  sweep(mesh, back, false, upper(y), WHITE);
  for (const [a, b] of [[back[0]!, back[1]!], [back[2]!, back[3]!]] as const) new Face(site, a, b).quad(0, RANGES[1][1] - REAR, y + LOWER_TOP - 0.4, y + CAPITALS, 0, HIGH);
  gable(face, l, y + TOP + 0.1, 3.02);
  light(face, m, y + 20.95);

  // The lower blocks. Between the halls they run on to the middle, a step further in.
  const low = (from: P, to: P, windows: number): void => {
    const side = new Face(site, from, to);
    const w = side.length / windows;
    side.row(0, side.length, windows, y, y + LEDGE - 0.4, LOW, { w: 1.1, sill: y + 0.1, head: y + 3.1, fill: 'louvres', frame: FRAME, courses: 0.55, trim: LOW });
    side.row(0, side.length, windows, y + LEDGE - 0.4, y + 13.4, HIGH, { w: 1.05, sill: y + 8.9, head: y + 12, fill: 'louvres', frame: FRAME, border: 0.24, hood: 'triangle', ledge: true, trim: WHITE });
    for (let i = 0; i <= windows; i++) twins(side, Math.min(side.length - 0.95, Math.max(0.95, w * i)), 0.3, y + LEDGE, y + 13.4);
    sweep(mesh, [from, to], false, band(y + LEDGE - 0.55, 0.6, 0.35), shade(LOW, 1.08));
    sweep(mesh, [from, to], false, entablature(y + 13.4, 1.9, 0.7), WHITE);
    side.slab(0, side.length, y + 15.3, y + LOWER_TOP, -0.2, 0.45, WHITE);
  };
  const [out, step] = [c + hall.s * OUTER, REAR + 0.7];
  const [near, link] = [c - hall.s * 15.4, MID];
  if (hall.s > 0) {
    low(f.p(out, RANGES[1][1]), f.p(out, REAR), 1);
    low(f.p(out, REAR), f.p(c + 8.2, REAR), 2);
    low(f.p(c - 8.2, REAR), f.p(near, REAR), 2);
    low(f.p(near + 0.01, step), f.p(75 - near - 0.01, step), 3);
    for (const u of [near, 75 - near]) {
      const side = u === near ? new Face(site, f.p(u, REAR), f.p(u, step)) : new Face(site, f.p(u, step), f.p(u, REAR));
      side.quad(0, side.length, y, y + LEDGE, 0, LOW);
      side.quad(0, side.length, y + LEDGE, y + LOWER_TOP, 0, HIGH);
    }
  } else {
    low(f.p(out, REAR), f.p(out, RANGES[1][1]), 1);
    low(f.p(c - 8.2, REAR), f.p(out, REAR), 2);
    low(f.p(near, REAR), f.p(c + 8.2, REAR), 2);
  }
  sweep(mesh, [f.p(c + 8.2, REAR), f.p(c - 8.2, REAR)], false, band(y + LEDGE - 0.55, 0.6, 0.35), shade(LOW, 1.08));
  mesh.floor(f.rect(Math.min(out, link), Math.max(out, link), REAR + 0.3, RANGES[1][1]), y + LOWER_TOP - 0.3, FLAT);
}

/** The tower stands on a grand doorway of its own. */
function tower(site: Site, f: Frame, y: number): void {
  const { mesh, details } = site;
  const n = -10.55;
  const [cx, cz] = f.p(MID, n);
  const square = (half: number): P[] => f.rect(MID - half, MID + half, n - half, n + half);
  const stage = (half: number, draw: (face: Face, i: number) => void): void => around(site, square(half), draw);
  const H = 5.05;
  const block = f.rect(MID - H, MID + H, FRONT - 0.5, n + H);
  around(site, block, (face, i) => {
    if (i === 2) return;
    const m = face.length / 2;
    if (i) {
      face.quad(0, face.length, y, y + LEDGE, 0, LOW);
      face.quad(0, face.length, y + LEDGE, y + CAPITALS, 0, HIGH);
      return;
    }
    face.bay(0, H * 2, y, y + LEDGE - 0.4, LOW, { w: 4.2, sill: y + 0.05, head: y + 5.05, arch: 'round', fill: 'glass', depth: 1.6, border: 0.42, bars: [4, 2], frame: BARS, courses: 0.55, trim: WHITE });
    face.box(m - 0.4, m + 0.4, y + 4.95, y + 6.5, 0, 0.45, WHITE, details);
    for (const a of [0.12, 0.3, 0.7, 0.88]) {
      const t = a * Math.PI;
      const c = (d: number, r: number, out: number): V3 => face.at(m + Math.cos(t) * r - Math.sin(t) * d, y + 2.95 + Math.sin(t) * r + Math.cos(t) * d, out);
      details.panel(c(-0.2, 2.5, 0.2), c(-0.27, 3.3, 0.2), c(0.27, 3.3, 0.2), c(0.2, 2.5, 0.2), WHITE);
    }
    face.box(m - 2.9, m + 2.9, y + LEDGE - 0.4, y + LEDGE, 0, 0.9, shade(LOW, 1.08));
    for (const d of [-1.9, 0, 1.9]) face.box(m + d - 0.28, m + d + 0.28, y + 6.35, y + LEDGE - 0.4, 0, 0.6, shade(LOW, 1.05), details);
    face.quad(0, H * 2, y + LEDGE - 0.4, y + CAPITALS, 0, HIGH);
    // A bay window with a light in each side, under an arched hood.
    const bay = [[-2.15, 0], [-1.05, 0.85], [1.05, 0.85], [2.15, 0]].map(([d, o]) => face.xz(m + d!, o!));
    for (let k = 0; k < 3; k++) {
      const side = new Face(site, bay[k]!, bay[k + 1]!);
      side.bay(0, side.length, y + LEDGE, y + 13.4, WHITE, { w: k === 1 ? 1.35 : 0.7, sill: y + 8.95, head: y + 12.75, bars: k === 1 ? [4, 6] : [2, 6], frame: FRAME, depth: 0.2, trim: WHITE });
      if (k === 1) side.quoins(side.length / 2 - 0.72, side.length / 2 + 0.72, y + 8.95, y + 12.75, WHITE);
    }
    sweep(mesh, bay, false, band(y + 13.3, 0.55, 0.3), WHITE);
    mesh.prism(bay, y + 13.8, y + 14.5, WHITE);
    face.disc(m, y + 14, 1.5, 0.95, WHITE, true);
    face.box(m - 0.25, m + 0.25, y + 12.8, y + 13.7, 0.85, 1.2, WHITE, details);
    attic(face, m, y, 1.35, 3);
    for (const [k, p] of [0.45, 1.65, 2.75, H * 2 - 2.75, H * 2 - 1.65, H * 2 - 0.45].entries()) {
      face.pilaster(p, y + 9, y + CAPITALS, k === 2 || k === 3 ? 0.8 : 1.05, WHITE, 'white');
      face.box(p - 0.6, p + 0.6, y + LEDGE, y + 9, 0, 0.38, WHITE);
    }
    arched(face, m, y + TOP, 4.1, 3.05, 1);
  });
  const three = [block[3]!, block[0]!, block[1]!, block[2]!];
  sweep(mesh, three, false, band(y + LEDGE - 0.55, 0.6, 0.36), shade(LOW, 1.08));
  sweep(mesh, three, false, upper(y), WHITE);
  mesh.floor(f.rect(MID - H, MID + H, n - H, n + H), y + TOP - 0.03, FLAT);
  // A stout post at each corner flares out at its foot and carries a scroll.
  for (const p of square(3.95)) {
    const ring = (half: number): P[] => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([a, b]): P => [p[0] + f.u[0] * a! * half + f.n[0] * b! * half, p[1] + f.u[1] * a! * half + f.n[1] * b! * half]);
    for (const [a, h0, b, h1] of [[1.1, TOP, 1.05, 20.4], [1.05, 20.4, 0.82, 21.6], [0.82, 21.6, 0.78, 25]] as const) mesh.loft(ring(a), y + h0, ring(b), y + h1, WHITE);
    sweep(mesh, ring(0.78), true, band(y + 25, 0.95, 0.3), WHITE);
    mesh.floor(ring(0.78), y + 25.95, WHITE);
    details.tube([-0.62, 0.62].map((d): V3 => [p[0] + f.u[0] * d, y + 26.35, p[1] + f.u[1] * d]), 0.42, 9, WHITE);
    mesh.box(...p, ...f.u, 0.6, 0.6, y + 25.9, y + 27.1, WHITE);
    put(site, 'urn', 'white', p[0], y + 26.7, p[1], f.yaw, 0.8);
  }
  // The plain shaft, scored all the way up like boards.
  stage(3.75, (face) => {
    face.bay(0, 7.5, y + TOP, y + 39, WHITE, { w: 0.85, sill: y + 24.8, head: y + 27.8, bars: [2, 6], frame: FRAME, depth: 0.3, courses: 0.55, trim: WHITE });
    face.box(3.25, 4.25, y + 27.8, y + 28.6, 0, 0.12, WHITE, details);
    face.quad(3.67, 3.83, y + 32.4, y + 33.6, 0.05, BARS, details);
    // Brackets under the cornice, and a small gable of the same curve over the clock.
    for (const u of [0.5, 1.2, 6.3, 7]) face.box(u - 0.2, u + 0.2, y + 38.1, y + 39.1, 0, 0.45, WHITE, details);
    face.quad(0, 7.5, y + 39, y + 40.4, 0, WHITE);
    const ring = (t: number, r: number, out: number): V3 => face.at(3.75 + Math.cos(t) * r, y + 38.65 + Math.sin(t) * r, out);
    for (let i = 0; i < 24; i++) {
      const [a, b] = [(i / 24) * Math.PI * 2, ((i + 1) / 24) * Math.PI * 2];
      mesh.panel(ring(a, 1.56, 0.2), ring(a, 1.95, 0.2), ring(b, 1.95, 0.2), ring(b, 1.56, 0.2), WHITE);
      if (i < 12) {
        mesh.panel(ring(a, 1.95, 0.6), ring(a, 2.45, 0.7), ring(b, 2.45, 0.7), ring(b, 1.95, 0.6), WHITE);
        mesh.panel(ring(a, 2.45, 0.7), ring(a, 2.45, -0.6), ring(b, 2.45, -0.6), ring(b, 2.45, 0.7), WHITE);
        mesh.panel(ring(a, 1.95, 0), ring(a, 1.95, 0.6), ring(b, 1.95, 0.6), ring(b, 1.95, 0), shade(WHITE, DIM.under));
      }
    }
    // Black numerals on an openwork face.
    const dark = paint('#2b2d2e');
    face.disc(3.75, y + 38.65, 1.56, 0.12, dark, false, mesh);
    face.disc(3.75, y + 38.65, 1.02, 0.15, paint('#8d9190'));
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      details.panel(ring(a - 0.13, 1.08, 0.16), ring(a - 0.11, 1.42, 0.16), ring(a + 0.11, 1.42, 0.16), ring(a + 0.13, 1.08, 0.16), paint('#8d9190'));
      details.panel(ring(a - 0.012, 1.08, 0.17), ring(a - 0.012, 1.42, 0.17), ring(a + 0.012, 1.42, 0.17), ring(a + 0.012, 1.08, 0.17), dark);
    }
    for (const [t, long, wide] of [[0.52, 1.3, 0.07], [2.62, 0.85, 0.1]] as const) {
      const tip = (r: number, d: number): V3 => face.at(3.75 + Math.cos(t) * r - Math.sin(t) * d, y + 38.65 + Math.sin(t) * r + Math.cos(t) * d, 0.2);
      mesh.quad(tip(-0.25, -wide), tip(long, -wide * 0.4), tip(long, wide * 0.4), tip(-0.25, wide), dark);
    }
  });
  // The cornice stops at each clock.
  stage(3.75, (face) => {
    for (const [a, b] of [[-0.6, 1.45], [6.05, 8.1]] as const) {
      face.box(a + 0.3, b, y + 39.1, y + 39.8, 0, 0.35, WHITE);
      face.box(a, b, y + 39.8, y + 40.5, 0, 0.75, WHITE);
    }
  });
  mesh.floor(square(3.75), y + 40.4, FLAT);
  // The open belfry: a pier at each corner, and columns held by blocks on a round floor between them.
  for (const p of square(2.75)) {
    mesh.box(...p, ...f.u, 1.75, 1.75, y + 40.4, y + 44.8, WHITE);
    for (let i = 0; i < 6; i++) details.box(...p, ...f.u, 1.86, 1.86, y + 41.3 + i * 0.58, y + 41.7 + i * 0.58, WHITE, WHITE, true);
    mesh.box(...p, ...f.u, 2.05, 2.05, y + 44.8, y + 45.2, WHITE, WHITE, true);
    mesh.box(...p, ...f.u, 2.5, 2.5, y + 45.2, y + 46.1, WHITE, WHITE, true);
    mesh.box(...p, ...f.u, 1.9, 1.9, y + 46.1, y + 46.8, WHITE);
  }
  mesh.turned(cx, cz, [[2.95, y + 40.4], [2.95, y + 41.2], [0.02, y + 41.2]], 24, WHITE);
  for (const [nx, nz] of [f.n, f.u, [-f.n[0], -f.n[1]], [-f.u[0], -f.u[1]]] as P[]) {
    for (const d of [-1.15, 0, 1.15]) {
      const out = d ? 2.45 : 2.75;
      const [x, z] = [cx + nx * out - nz * d, cz + nz * out + nx * d];
      mesh.turned(x, z, [[0.27, y + 41.2], [0.25, y + 44.3]], 7, WHITE);
      for (const h of [41.7, 42.5, 43.3]) details.box(x, z, nx, nz, 0.62, 0.62, y + h, y + h + 0.42, WHITE, WHITE, true);
    }
  }
  // The bells hang in the dark.
  mesh.turned(cx, cz, [[1.5, y + 41.2], [1.5, y + 44.2]], 10, paint('#45433f'));
  mesh.turned(cx, cz, [[0.02, y + 44.15], [2.3, y + 44.2], [3.1, y + 44.3], [3.1, y + 45.4], [3.35, y + 45.6], [3.35, y + 46], [2.9, y + 46.2], [2.75, y + 46.9], [2.75, y + 48.4], [3.2, y + 48.7], [3.2, y + 48.95], [2.6, y + 49.05]], 28, WHITE);
  for (let i = 0; i < 16; i++) {
    // Scrolls hold the ring under the dome.
    const a = ((i + 0.5) / 16) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    details.tube([[3.05, 46.3], [3.2, 46.75], [2.95, 47.4], [3.05, 48.1], [3.15, 48.6]].map(([r, h]): V3 => [cx + c * r!, y + h!, cz + s * r!]), 0.17, 6, WHITE);
  }
  const dome = Array.from({ length: 10 }, (_, i): P => {
    const t = (i / 9) * 1.44;
    return [Math.cos(t) ** 0.85 * 2.6, y + 49.1 + Math.sin(t) * 3.75];
  });
  mesh.turned(cx, cz, [[2.72, y + 49], ...dome, [0.02, y + 52.87]], 28, COPPER);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    details.tube(dome.map(([r, h]): V3 => [cx + Math.cos(a) * r, h, cz + Math.sin(a) * r]), 0.055, 4, shade(COPPER, 1.12));
  }
  // An open crown on top.
  mesh.turned(cx, cz, [[0.55, y + 52.75], [0.55, y + 52.95], [0.3, y + 53]], 12, COPPER);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    details.tube([[0.36, 52.95], [0.55, 53.35], [0.3, 53.65], [0.03, 53.7]].map(([r, h]): V3 => [cx + Math.cos(a) * r!, y + h!, cz + Math.sin(a) * r!]), 0.06, 4, COPPER);
  }
  mesh.turned(cx, cz, [[0.14, y + 52.9], [0.1, y + 53.6], [0.13, y + 53.75], [0.02, y + 54]], 6, COPPER);
}

/** The two halls and the tower, without what stands on the lawn. */
export function halls(site: Site, f: Frame, y: number): void {
  for (const hall of HALLS) hallOf(site, f, hall, y);
  // A flat roof now joins the halls, with a long skylight on it.
  site.mesh.floor(f.rect(MID - 11.8, MID + 11.8, REAR, -17.1), y + LOWER_TOP - 0.3, FLAT);
  site.mesh.prism(f.rect(MID - 4, MID + 4, -56, -20), y + LOWER_TOP - 0.3, y + 18.6, paint('#93a2a3', 'curtain'), paint('#8fa5a6', 'greenhouse'));
  tower(site, f, y);
}

export function victoria(site: Site, lawn = true): void {
  const f = new Frame([86, 172.2], [128.2, 110.1]);
  const y = groundAt(site, ...f.p(MID, -8));
  halls(site, f, y);
  if (!lawn) return;
  raffles(site, f);
  fountain(site, f);
}

/** The dark bronze of Raffles on the lawn in front, arms folded. */
function raffles(site: Site, f: Frame): void {
  const { mesh } = site;
  const [x, z] = f.p(37.5, 13);
  const ground = groundAt(site, x, z);
  const granite = WHITE;
  const bronze = paint('#3b3a34');
  mesh.box(x, z, ...f.u, 3.4, 3.4, ground, ground + 0.45, granite);
  mesh.box(x, z, ...f.u, 2.4, 2.4, ground + 0.45, ground + 0.8, granite);
  mesh.box(x, z, ...f.u, 1.7, 1.7, ground + 0.8, ground + 2.9, granite);
  mesh.box(x, z, ...f.u, 2, 2, ground + 2.9, ground + 3.15, granite, granite, true);
  const h = ground + 3.15;
  const at = (a: number, up: number, b: number): [number, number, number] => {
    const [px, pz] = f.p(37.5 + a, 13 + b);
    return [px, h + up, pz];
  };
  for (const s of [-1, 1]) mesh.tube([at(s * 0.17, 0, s * 0.12), at(s * 0.16, 0.55, s * 0.06), at(s * 0.13, 1.15, 0)], (t) => 0.13 + t * 0.05, 8, bronze);
  mesh.tube([at(0, 0.95, -0.02), at(0, 1.35, 0), at(0, 1.75, 0), at(0, 2.02, -0.02)], (t) => 0.3 - Math.abs(t - 0.55) * 0.18, 10, bronze);
  mesh.tube([at(-0.25, 1.9, 0), at(-0.36, 1.58, 0.1), at(0.08, 1.6, 0.3)], 0.095, 7, bronze);
  mesh.tube([at(0.25, 1.9, 0), at(0.36, 1.54, 0.1), at(-0.08, 1.52, 0.3)], 0.095, 7, bronze);
  mesh.turned(...f.p(37.5, 13.02), [[0.09, h + 1.98], [0.1, h + 2.1], [0.15, h + 2.2], [0.17, h + 2.33], [0.13, h + 2.46], [0.01, h + 2.52]], 10, bronze);
}

/** The long low pool that bows out in front of the statue, with a wide bowl at each end. */
function fountain(site: Site, f: Frame): void {
  const { mesh } = site;
  const ground = groundAt(site, ...f.p(37.5, 17));
  const rim = (grow: number): P[] => [
    ...Array.from({ length: 13 }, (_, i): P => {
      const s = i / 6 - 1;
      return f.p(37.5 + s * (9 + grow), 18.6 + grow - s * s * 1.8);
    }),
    ...Array.from({ length: 13 }, (_, i): P => {
      const s = 1 - i / 6;
      return f.p(37.5 + s * (9 + grow), 15.9 - grow - s * s * 0.5);
    }),
  ].reverse();
  const edge = paint('#c9c3b2');
  sweep(mesh, rim(0), true, [[0.3, ground - 0.1], [0.3, ground + 0.15], [0.16, ground + 0.22], [0.16, ground + 0.4], [0.26, ground + 0.46], [0.26, ground + 0.58], [-0.2, ground + 0.58], [-0.2, ground + 0.3]], edge);
  mesh.floor(rim(-0.2), ground + 0.42, paint('#7f9a8c', 'lobby'));
  for (const s of [-1, 1]) {
    const [x, z] = f.p(37.5 + s * 5.8, 17);
    mesh.turned(x, z, [[0.4, ground + 0.3], [0.32, ground + 0.6], [0.9, ground + 0.72], [1.55, ground + 1], [1.6, ground + 1.08], [1.45, ground + 1.08], [0.02, ground + 1]], 20, paint('#b3b795'));
    // Water jumping from the middle of each bowl.
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const r = i ? 0.35 : 0.04;
      const top = i ? 0.75 : 1.25;
      site.details.tube([0, 0.5, 1].map((t) => [x + Math.cos(a) * r * t, ground + 1 + top * (1 - (1.6 * t - 1) ** 2) , z + Math.sin(a) * r * t]), 0.035, 4, paint('#d3dcda'));
    }
  }
}

export default {
  models: [{ name: 'Victoria Theatre and Concert Hall', tile: '117_117', build: (site) => victoria(site) }],
  corrections: {
    d9849935: { hide: true, ignoreParts: true, why: 'Victoria Theatre and Concert Hall are modelled by hand' },
    '5a8e7ff9': { hide: true, why: 'Part of the Victoria Theatre model' },
  },
} satisfies Landmark;
