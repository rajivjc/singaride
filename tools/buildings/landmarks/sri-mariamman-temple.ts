/**
 * Sri Mariamman Temple: the gate tower on South Bridge Road, painted gods on a base
 * of dark granite, the pillared hall behind it, four domed shrines, and the compound wall
 * along Pagoda Street with its row of resting cows.
 */
import { Place } from '../chinese.ts';
import type { Site } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { circle, type P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';

const [TILE, ID] = ['114_115', 'bc29b43b'];
const CREAM = paint('#e6d9b8');
const WALL = paint('#d8d3c5');
const STONE = paint('#676d72');
const PALE_STONE = paint('#7b8185');
const COPING = paint('#a5452f');
const COLUMN = paint('#b0503a');
const BLUE = paint('#6fa3b8');
const GREEN = paint('#5f9a80');
const PINK = paint('#cf8f86');
const GOLD = paint('#cfa23a');
const WOOD = paint('#5b3524');
const COW = paint('#ddd9cf');
const SKIN = ['#5f8fc0', '#d9a878', '#c98a5e', '#6f9f7a', '#d9a878', '#c77f86'];
const CLOTH = ['#c8412f', '#e0b23c', '#3f8f6a', '#d2703c', '#7a5aa0', '#d65f86', '#2f7fa3', '#e6dcc0'];
const pick = <T>(list: T[], n: number): T => list[((n % list.length) + list.length) % list.length]!;

/** A small painted god, standing or seated, with a tall crown. */
function figure(mesh: Mesh, at: Place, u: number, v: number, h: number, tall: number, n: number, sides = 5): void {
  const [x, z] = at.p(u, v);
  const y = at.y + h;
  const cloth = paint(pick(CLOTH, n * 5 + 1));
  const skin = paint(pick(SKIN, n * 7));
  const r = tall * 0.17;
  mesh.turned(x, z, [[r * 1.15, y], [r * 0.85, y + tall * 0.3], [r * 0.7, y + tall * 0.42]], sides, cloth);
  mesh.turned(x, z, [[r * 0.7, y + tall * 0.42], [r * 1.05, y + tall * 0.6], [r * 0.35, y + tall * 0.68], [r * 0.55, y + tall * 0.75], [r * 0.4, y + tall * 0.84]], sides, skin);
  mesh.pyramid(circle(x, z, r * 0.5, sides), y + tall * 0.82, [x, y + tall, z], GOLD);
  // One arm raised and one lowered. Which is which goes by turns.
  const side = Math.sign(v) || 1;
  for (const s of [-1, 1]) {
    const up = (n + (s > 0 ? 1 : 0)) % 2 ? 0.74 : 0.42;
    const [a, b] = [at.at(u + s * r * 0.8, v, h + tall * 0.6), at.at(u + s * r * 2, v + side * r * 0.5, h + tall * up)];
    const t = tall * 0.05;
    for (const [p, q] of [[a, b], [b, a]] as const) mesh.quad(p, q, [q[0], q[1] + t, q[2]], [p[0], p[1] + t, p[2]], skin);
  }
}

/** A lying cow, white, with a garland. Its head points along u. */
function cow(mesh: Mesh, at: Place, k = 1): void {
  const line = (list: [number, number][]): V3[] => list.map(([u, h]) => at.at(u * k, 0, h * k));
  const round = (radii: number[]) => (t: number): number => {
    const i = Math.min(radii.length - 2, Math.floor(t * (radii.length - 1)));
    return (radii[i]! + (radii[i + 1]! - radii[i]!) * (t * (radii.length - 1) - i)) * k;
  };
  mesh.tube(line([[-0.62, 0.24], [-0.52, 0.27], [-0.15, 0.29], [0.2, 0.33], [0.42, 0.42], [0.5, 0.6], [0.56, 0.76]]), round([0.05, 0.25, 0.29, 0.28, 0.22, 0.15, 0.1]), 7, COW);
  mesh.tube(line([[0.46, 0.84], [0.56, 0.84], [0.74, 0.74], [0.86, 0.67]]), round([0.03, 0.14, 0.11, 0.07]), 6, COW);
  mesh.tube(line([[0.84, 0.68], [0.89, 0.655]]), 0.072 * k, 6, paint('#8d7468'));
  mesh.tube(line([[0.38, 0.47], [0.47, 0.44]]), 0.235 * k, 8, paint('#d08a2c'));
  // The hump, folded legs, horns and ears.
  mesh.tube(line([[0.06, 0.5], [0.16, 0.66], [0.26, 0.56]]), round([0.06, 0.1, 0.05]), 5, COW);
  for (const s of [-1, 1]) {
    mesh.tube([at.at(0.42 * k, s * 0.17 * k, 0.09 * k), at.at(0.72 * k, s * 0.2 * k, 0.07 * k)], 0.07 * k, 5, COW);
    mesh.tube([at.at(-0.45 * k, s * 0.24 * k, 0.12 * k), at.at(-0.08 * k, s * 0.3 * k, 0.07 * k)], round([0.13, 0.07]), 5, COW);
    mesh.tube([at.at(0.5 * k, s * 0.07 * k, 0.92 * k), at.at(0.48 * k, s * 0.13 * k, 1.04 * k), at.at(0.53 * k, s * 0.1 * k, 1.16 * k)], round([0.035, 0.025, 0.006]), 3, GOLD);
    mesh.tube([at.at(0.48 * k, s * 0.1 * k, 0.86 * k), at.at(0.43 * k, s * 0.27 * k, 0.83 * k)], round([0.05, 0.015]), 3, COW);
  }
}

/** Mouldings run round a rectangle: [height from, height to, how far out, paint]. */
function bands(mesh: Mesh, at: Place, long: number, deep: number, list: [number, number, number, Paint][]): void {
  for (const [low, high, out, p] of list) at.box(mesh, 0, 0, long + out * 2, deep + out * 2, low, high, p);
}

/** The gate tower. The front is v > 0. */
function gopuram(site: Site, at: Place): void {
  const { mesh, details } = site;
  const [long, deep] = [6.6, 4.6];
  const base = 5.5;
  at.box(mesh, 0, 0, long, deep, 0, base, STONE);
  bands(mesh, at, long, deep, [[0, 0.5, 0.16, PALE_STONE], [base - 0.75, base - 0.6, 0.1, PALE_STONE], [base - 0.5, base - 0.28, 0.2, PALE_STONE], [base - 0.28, base, 0.38, STONE]]);
  for (const v of [1, -1]) {
    // The tall timber doors with their brass bells, under a painted lintel.
    const face = v > 0 ? at.moved(0, deep / 2) : new Place(...at.p(0, -deep / 2), at.y, -at.ux, -at.uz);
    face.box(mesh, 0, 0.06, 3, 0.12, 0, 4.4, PALE_STONE);
    face.box(mesh, 0, 0.1, 2.3, 0.12, 0, 4.1, WOOD);
    for (let i = 0; i < 6; i++) for (let k = 0; k < 9; k++) {
      const u = (i - 2.5) * 0.36 + (i > 2 ? 0.04 : -0.04);
      face.box(details, u, 0.18, 0.09, 0.06, 0.4 + k * 0.4, 0.49 + k * 0.4, GOLD);
    }
    face.patch(details, -0.02, 0.02, 0, 4.1, 0.17, paint('#2b1a12'));
    // Mango leaves strung over the door.
    for (let i = 0; i < 12; i++) face.patch(details, -1.15 + i * 0.195, -1.02 + i * 0.195, 3.92 - (i % 2) * 0.06, 4.22, 0.2, paint('#4f7f3a'));
    for (const s of [-1, 1]) {
      // Granite pilasters, plain below and stepped at the head.
      for (const u of [1.85, 3.05]) {
        face.box(mesh, s * u, 0.08, 0.36, 0.2, 0.5, base - 0.75, PALE_STONE);
        for (const [k, h] of [0.9, 2.6, base - 1.1].entries()) face.box(details, s * u, 0.12, 0.48, 0.24, h, h + (k ? 0.22 : 0.5), STONE);
      }
    }
  }
  // Tiers of gods, each smaller than the one below.
  const tiers = 6;
  let h = base;
  for (let t = 0; t < tiers; t++) {
    const k = 1 - t * 0.115;
    const [w, d] = [long * k * 0.9, deep * k * 0.84];
    const tall = 1.95 - t * 0.14;
    // The upper ones are far above the street.
    const sides = t < 2 ? 5 : 4;
    at.box(mesh, 0, 0, w - 0.5, d - 0.5, h, h + tall, paint(pick(['#4f7f96', '#6b8f7c', '#a8705f', '#5f8aa0', '#7f9a78'], t)));
    bands(mesh, at.moved(0, 0, h), w, d, [[0, 0.12, 0.05, CREAM], [tall - 0.3, tall - 0.16, 0.12, t % 2 ? paint('#a8705f') : GREEN], [tall - 0.16, tall, 0.26, paint('#b59a86')]]);
    const n = 10 - t;
    for (const side of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) / n - 0.5) * (w - 0.2);
        const middle = Math.abs(u) < 0.95 * k;
        // The window in the middle stays clear, with a guard on each side of it.
        if (Math.abs(u) < 0.36 * k) continue;
        figure(details, at, u, side * (d / 2 - 0.06), h + 0.12, middle ? tall * 0.98 : tall * (0.76 + (i % 3) * 0.07), i * 3 + t * 5 + side, sides);
      }
      // A niche with a rounded top in the middle of each side.
      at.box(mesh, 0, side * (d / 2 - 0.2), 1.1 * k, 0.3, h, h + tall * 0.92, paint('#b8543f'));
      at.box(mesh, 0, side * (d / 2 - 0.02), 0.62 * k, 0.1, h + 0.12, h + tall * 0.74, paint('#22303a'));
      for (let i = 0; i < 4; i++) figure(details, at, side * (w / 2 - 0.05), ((i + 0.5) / 4 - 0.5) * (d - 0.3), h + 0.12, tall * 0.7, i * 5 + t + 2, sides);
      // Little domed shrines along the ledge.
      for (let i = 0; i < n - 2; i++) {
        const [x, z] = at.p(((i + 0.5) / (n - 2) - 0.5) * w, side * (d / 2 + 0.1));
        details.turned(x, z, [[0.17, at.y + h + tall], [0.2, at.y + h + tall + 0.1], [0.1, at.y + h + tall + 0.24], [0, at.y + h + tall + 0.32]], 5, pick([GOLD, BLUE, PINK], i + t));
      }
    }
    h += tall;
  }
  // The barrel on top, with a fan at each end and a row of gold pots.
  const [w, d] = [long * 0.46, deep * 0.4];
  const rows = Array.from({ length: 9 }, (_, i) => {
    const a = (i / 8) * Math.PI;
    return Array.from({ length: 2 }, (_, k): V3 => at.at((k - 0.5) * w, Math.cos(a) * d * 0.62, h + Math.sin(a) ** 0.8 * 1.75));
  });
  mesh.sheet(rows, paint('#c98f3c'), [1, 1], true);
  for (const s of [-1, 1]) {
    const rim = rows.map((row) => row[s < 0 ? 0 : 1]!);
    mesh.sheet([rim.map((): V3 => at.at((s * w) / 2, 0, h)), rim], paint('#b8543f'), [1, 1], true);
    details.tube(rim.map(([x, y, z]): V3 => [x, y, z]), 0.12, 5, GREEN);
    figure(details, at, s * (w / 2 + 0.1), 0, h, 1.5, 4 + s);
  }
  for (let i = 0; i < 6; i++) {
    const [x, z] = at.p(((i + 0.5) / 6 - 0.5) * w * 0.94, 0);
    const y = at.y + h + 1.7;
    mesh.turned(x, z, [[0.06, y], [0.15, y + 0.16], [0.1, y + 0.32], [0.04, y + 0.4], [0.05, y + 0.5], [0, y + 0.78]], 6, GOLD);
  }
}

/** A round shrine under a ribbed dome. */
function shrine({ mesh, details }: Site, [x, z]: P, y: number, radius: number, dome: string, n: number): void {
  const at = new Place(x, z, y, 1, 0);
  mesh.walls(circle(x, z, radius, 8), y, y + 4.2, CREAM);
  mesh.prism(circle(x, z, radius * 1.16, 8), y + 4.2, y + 4.5, GREEN, CREAM, true);
  mesh.prism(circle(x, z, radius * 0.82, 8), y + 4.5, y + 5.8, paint('#d9b877'), CREAM);
  mesh.prism(circle(x, z, radius * 0.96, 8), y + 5.8, y + 6, CREAM, CREAM, true);
  const r = radius * 0.8;
  mesh.turned(x, z, [[r * 0.9, y + 6], [r * 1.06, y + 6.5], [r, y + 7.1], [r * 0.7, y + 7.8], [r * 0.34, y + 8.2], [r * 0.4, y + 8.35], [0.16, y + 8.55], [0.24, y + 8.85], [0.06, y + 9.1], [0, y + 9.6]], 16, paint(dome));
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.5) / 8) * Math.PI * 2;
    const out = (m: number, h: number): V3 => [x + Math.cos(a) * m, y + h, z + Math.sin(a) * m];
    details.tube([out(r * 0.95, 6.05), out(r * 1.1, 6.5), out(r * 1.03, 7.1), out(r * 0.73, 7.8), out(r * 0.37, 8.2)], 0.06, 4, GOLD);
    const spot = new Place(x + Math.cos(a) * radius * 0.92, z + Math.sin(a) * radius * 0.92, y, -Math.sin(a), Math.cos(a));
    figure(details, spot, 0, 0, 4.5, 1.25, i * 3 + n);
    if (i % 2) cow(details, at.moved(Math.cos(a) * radius * 1.0, Math.sin(a) * radius * 1.0, 4.5), 0.55);
  }
}

/** A white wall with a red coping, seen from both sides, with cows along the top. */
function compoundWall({ mesh, details }: Site, a: P, b: P, y: number, height: number, cows: number): void {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const at = new Place((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, y, b[0] - a[0], b[1] - a[1]);
  at.box(mesh, 0, 0, length, 0.36, 0, height, WALL);
  at.box(mesh, 0, 0, length, 0.46, 0, 0.3, paint('#a8a59a'));
  // A sloping red coping with a white plinth on it, where the cows lie.
  at.box(mesh, 0, 0, length, 0.95, height - 0.34, height - 0.18, COPING);
  at.box(mesh, 0, 0, length, 0.72, height - 0.18, height, COPING);
  at.box(mesh, 0, 0, length, 0.56, height, height + 0.16, CREAM);
  for (let i = 0; i < cows; i++) cow(details, at.moved(((i + 0.5) / cows - 0.5) * (length - 1), 0, height + 0.16), 1.15);
}

function sriMariamman(site: Site): void {
  const { mesh, details } = site;
  const y = groundAt(site, 145, 238);
  // The gate faces the road, with the hall running back from it.
  const gate = new Place(161.3, 244.6, y, 0.146, -0.989);
  const front = gate.p(0, 1)[0] > gate.x ? gate : new Place(gate.x, gate.z, y, -0.146, 0.989);
  gopuram(site, front.moved(0, -1.2));

  mesh.floor([[164, 233.6], [126.2, 211.8], [116, 229.8], [116, 252], [158, 252]], y + 0.05, paint('#b3a48d'));
  // An open hall on painted pillars, its flat roof edged with gods and cows.
  const deep = 30;
  const hall = front.moved(0, -3.6 - deep / 2);
  mesh.floor(hall.ring(9.4, deep), y + 0.16, paint('#b7a58c'));
  const roof = 4.7;
  hall.box(mesh, 0, 0, 10.2, deep, roof, roof + 0.35, CREAM);
  hall.box(mesh, 0, 0, 10.5, deep + 0.3, roof + 0.35, roof + 0.5, COPING);
  hall.box(mesh, 0, 0, 4.6, deep - 1, roof + 0.5, roof + 1.7, paint('#d9c79c'));
  hall.box(mesh, 0, 0, 5.6, deep, roof + 1.7, roof + 1.95, paint('#a9573a', 'tiles'));
  const posts = 8;
  for (let i = 0; i < posts; i++) {
    const v = ((i + 0.5) / posts - 0.5) * (deep - 1);
    for (const u of [-4.3, -1.9, 1.9, 4.3]) {
      hall.column(mesh, u, v, 0.16, roof, 0.24, COLUMN, 8);
      for (const [h, r, p] of [[0.16, 0.36, PINK], [roof - 0.6, 0.34, GOLD]] as const) hall.box(details, u, v, r * 2, r * 2, h, h + 0.3, p);
    }
    for (const s of [-1, 1]) {
      if (i % 2) figure(details, hall.turned().moved(0, 0), v, s * -4.7, roof + 0.5, 1.35, i * 3 + s);
      else cow(details, hall.turned().moved(v, s * -4.7, roof + 0.5), 1);
    }
  }
  // The inner shrine at the far end, seen between the pillars.
  hall.box(mesh, 0, -deep / 2 + 2.6, 5.2, 4.6, 0.16, roof, paint('#cf9a86'));
  hall.box(details, 0, -deep / 2 + 4.95, 1.9, 0.1, 0.16, 2.9, GOLD);

  const domes: [number, number, number, string][] = [[117.5, 238.8, 2.6, '#c9a14a'], [121.8, 234.3, 2.2, '#6fa3b8'], [123, 228.4, 2.2, '#7fb0a0'], [120.9, 248.6, 2, '#6fa3b8']];
  domes.forEach(([x, z, r, colour], i) => shrine(site, [x, z], y, r, colour, i));

  // Walls along South Bridge Road, Pagoda Street and the back.
  const high = 2.5;
  const [north, south]: P[] = [[164.6, 233.4], [158.4, 252.4]];
  const ends = [-3.5, 3.5].map((u) => front.p(u, 0.5));
  const [upper, lower] = ends[0]![1] < ends[1]![1] ? ends : [ends[1], ends[0]];
  compoundWall(site, upper!, north!, y, high + 0.4, 3);
  compoundWall(site, south!, lower!, y, high + 0.4, 1);
  compoundWall(site, north!, [126, 211.4], y, high, 13);
  compoundWall(site, [126, 211.4], [115.6, 229.8], y, high, 3);
}

export default {
  models: [{ name: 'Sri Mariamman Temple', tile: TILE, build: sriMariamman }],
  corrections: { [ID]: { hide: true, why: 'Sri Mariamman Temple is modelled by hand' } },
} satisfies Landmark;
