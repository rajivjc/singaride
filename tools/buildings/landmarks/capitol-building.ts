/** The Capitol Building at Stamford Road and North Bridge Road. Its walls and windows come from surveys/stamford-road.json. */
import { Place } from '../chinese.ts';
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import { Face } from '../relief.ts';
import { orient, type P, type Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { ball, groundAt, paint } from './kit.ts';

const WHITE = paint('#e4e3de');
const SHADE = paint('#d2d1cb');
const HEDGE = paint('#547d3e', 'planting', 'planting');
const CONE = paint('#30502f', 'planting', 'planting');
const BOARD = paint('#2b2d2e');
const FLAGS = ['#3b4168', '#a79d98', '#41474f'].map((colour) => paint(colour));
const POT = paint('#8b6f4c');

/** Heights over the pavement: the band over the first floor, the big cornice, and the roof edge. */
const [BAND, CORNICE, ROOF] = [9.6, 13.7, 18.3];

/** Mouldings along one wall, stretched a little at both ends so that corners close. */
function mouldings(face: Face, y: number): void {
  const line = (y0: number, y1: number, out: number, p: Paint = WHITE): void => face.block(-out * 0.6, face.length + out * 0.6, y + y0, y + y1, 0, out, p);
  line(BAND, BAND + 0.25, 0.3);
  line(BAND + 0.25, BAND + 0.5, 0.45);
  line(CORNICE, CORNICE + 0.35, 0.75, SHADE);
  line(CORNICE + 0.35, CORNICE + 0.7, 1.15);
  line(CORNICE + 0.7, CORNICE + 0.95, 1.4);
  line(ROOF - 0.6, ROOF - 0.3, 0.55, SHADE);
  line(ROOF - 0.3, ROOF + 0.1, 0.95);
}

/** The long fronts: flat pilasters through two storeys, balustrades between them, and plants on the cornice. */
function wing(site: Site, a: P, b: P, y: number): void {
  const face = new Face(site.mesh, a, b);
  const near = face.on(site.details);
  const bays = Math.round(face.length / 5);
  const wide = face.length / bays;
  for (let i = 0; i <= bays; i++) {
    const u = Math.max(0.6, Math.min(face.length - 0.6, i * wide));
    face.post(u - 0.6, u + 0.6, y - 0.2, y + BAND, 0, 0.4, WHITE);
    near.block(u - 0.7, u + 0.7, y + BAND - 0.7, y + BAND - 0.35, 0, 0.52, WHITE);
    face.block(u - 0.45, u + 0.45, y + CORNICE - 0.75, y + CORNICE, 0, 0.95, WHITE);
    if (i === bays) break;
    const [l, r] = [u + 0.6, Math.min(face.length - 0.6, (i + 1) * wide) - 0.6];
    face.block(l, r, y + 4.9, y + 5.25, 0, 0.3, WHITE);
    near.block(l, r, y + 5.95, y + 6.1, 0.08, 0.3, WHITE);
    const n = 5;
    for (let k = 0; k < n; k++) {
      const [s, t] = [l + ((r - l) * k) / n, l + ((r - l) * (k + 1)) / n];
      near.mesh.tube([near.at(s, y + 5.28, 0.2), near.at(t, y + 5.95, 0.2)], 0.035, 3, WHITE);
      near.mesh.tube([near.at(s, y + 5.95, 0.2), near.at(t, y + 5.28, 0.2)], 0.035, 3, WHITE);
    }
    // A thin dark board over the glass, without a name, and tall plain flags on every other pilaster.
    near.block(l + 0.1, r - 0.1, y + 3.75, y + 4.25, 0.05, 0.16, BOARD);
    if (i && i % 2 === 0) near.block(u - 0.03, u + 0.03, y + 5.6, y + 9, 0.42, 1.25, FLAGS[(i / 2) % FLAGS.length]!);
    if (i && i < bays - 1) face.block(l - 0.4, r + 0.4, y + CORNICE + 0.9, y + CORNICE + 1.55, 0.35, 1.15, HEDGE);
  }
}

/** A conifer, clipped but loose: rings of branches that hang over each other, on a short stem. */
function tree(site: Site, x: number, z: number, y: number, tall: number, wide: number): void {
  const tiers = 10;
  for (let i = 0; i < tiers; i++) {
    const [low, high] = [(i / tiers) ** 0.95, Math.min(1, (i + 2.4) / tiers)];
    const r = wide * (1 - low) ** 0.8 + 0.05;
    const sides = 7;
    const ring = Array.from({ length: sides }, (_, k): P => {
      const t = ((k + (i % 2) / 2) / sides) * Math.PI * 2;
      const reach = r * (0.86 + 0.28 * Math.abs(Math.sin(k * 2.3 + i * 1.7 + x)));
      return [x + Math.cos(t) * reach, z + Math.sin(t) * reach];
    });
    site.mesh.pyramid(orient(ring), y + low * tall, [x, y + high * tall, z], CONE);
  }
}

/** A tree in a pot. */
function potted(site: Site, [x, z]: P, tall: number, wide: number): void {
  const y = groundAt(site, x, z);
  site.mesh.turned(x, z, [[wide * 0.6, y - 0.2], [wide * 0.8, y + 0.75]], 10, POT);
  tree(site, x, z, y + 0.7, tall, wide);
}

function capitol(site: Site): void {
  const { mesh, details } = site;
  const all = site.city.outline('117_119', '35801b54');
  const at = (x: number, z: number): P => [x + site.dx, z + site.dz];
  const nearest = ([x, z]: P): number => all.reduce((best, p, i) => (Math.hypot(p[0] - x, p[1] - z) < Math.hypot(all[best]![0] - x, all[best]![1] - z) ? i : best), 0);
  const from = nearest(at(89, -661));
  const to = nearest(at(41, -762));
  // Everything on the two roads: North Bridge Road, the hollow corner, Stamford Road.
  const line: Ring = [];
  for (let i = from; ; i = (i + 1) % all.length) { line.push(all[i]!); if (i === to) break; }
  const [left, right] = [line[1]!, line.at(-2)!];
  const middle: P = [(left[0] + right[0]) / 2, (left[1] + right[1]) / 2];
  const y = groundAt(site, ...middle);
  const corner = new Place(middle[0], middle[1], y, right[0] - left[0], right[1] - left[1]);

  line.slice(1).forEach((b, i) => {
    const a = line[i]!;
    const face = new Face(mesh, a, b);
    mouldings(face, y);
    if (i === 0 || i === line.length - 2) return wing(site, a, b, y);
    // The hollow corner carries on above the roof, and its stone is grooved.
    face.flat(0, face.length, y + ROOF, y + 21.2, 0.02, WHITE);
    face.block(-0.2, face.length + 0.2, y + 20.8, y + 21.25, -0.8, 0.4, WHITE);
    face.block(-0.1, face.length + 0.1, y + 19, y + 19.15, 0, 0.12, SHADE);
    mesh.panel(face.at(face.length, y + ROOF, -0.8), face.at(0, y + ROOF, -0.8), face.at(0, y + 21.2, -0.8), face.at(face.length, y + 21.2, -0.8), SHADE);
    if (i === 1 || i === line.length - 3) for (let h = 0.5; h < CORNICE; h += 0.62) face.on(details).block(0.1, face.length - 0.1, y + h, y + h + 0.1, 0, 0.09, SHADE);
  });

  // The crest over the middle, and four stone baskets of fruit on the cornice.
  const deepest = Math.min(...line.slice(1, -1).map(([x, z]) => (x - middle[0]) * -corner.uz + (z - middle[1]) * corner.ux));
  const back = (u: number): number => deepest * Math.max(0, 1 - Math.abs(u / 11) ** 2.4);
  const crest = back(0) - 0.1;
  for (const [wide, h0, h1] of [[8.4, 21, 21.7], [6.6, 21.7, 23], [7.2, 23, 23.3], [3, 23.3, 23.8]] as const) corner.box(mesh, 0, crest, wide, 0.9, h0, h1, WHITE);
  // Scrolls at both ends of the crest and on its front, and a shield between them.
  const scroll = (u: number, h: number, size: number, turn: number, v: number, thick: number): void => {
    const path = Array.from({ length: 15 }, (_, k): V3 => {
      const [a, r] = [k * 0.62, size * (1 - k / 16)];
      return corner.at(u + turn * Math.cos(a) * r, v, h + Math.sin(a) * r);
    });
    details.tube(path, thick, 5, WHITE);
  };
  for (const s of [-1, 1]) {
    corner.box(mesh, s * 4.1, crest, 1.5, 0.7, 21.6, 22.1, WHITE);
    scroll(s * 3.9, 22.4, 0.6, s, crest + 0.1, 0.17);
    scroll(s * 1.75, 22.3, 0.42, s, crest + 0.5, 0.09);
    scroll(s * 0.95, 22.55, 0.28, -s, crest + 0.5, 0.07);
    details.tube([corner.at(s * 2.9, crest + 0.5, 21.95), corner.at(s * 2.3, crest + 0.5, 22), corner.at(s * 1.5, crest + 0.5, 21.88), corner.at(s * 0.4, crest + 0.5, 22)], 0.07, 4, WHITE);
  }
  ball(details, corner.at(0, crest + 0.45, 22.4), [0.42, 0.5, 0.16], SHADE, Math.atan2(corner.uz, corner.ux), 10);
  ball(details, corner.at(0, crest + 0.55, 22.4), [0.28, 0.34, 0.14], WHITE, Math.atan2(corner.uz, corner.ux), 10);
  for (const u of [-5.4, -1.9, 1.9, 5.4]) {
    const v = back(u) + 0.75;
    corner.box(mesh, u, v, 1.3, 0.8, CORNICE + 0.9, CORNICE + 1.5, WHITE);
    corner.box(mesh, u, v, 1.7, 0.95, CORNICE + 1.5, CORNICE + 2.1, SHADE);
    ball(mesh, corner.at(u, v, CORNICE + 2.5), [0.75, 0.6, 0.45], WHITE, Math.atan2(corner.uz, corner.ux), 8);
    for (let k = 0; k < 6; k++) ball(details, corner.at(u + (k % 3 - 1) * 0.5, v + 0.35, CORNICE + 1.75 + Math.floor(k / 3) * 0.65), [0.26, 0.26, 0.2], WHITE, 0, 6);
  }

  // The rounded porch on square piers, and the board over it. The board is left empty.
  const reach = (u: number): number => 1.6 - (u / 7) ** 2 * 3.2;
  const us = Array.from({ length: 9 }, (_, i) => -7 + (i * 14) / 8);
  const deck: Ring = orient([...us.map((u) => corner.p(u, reach(u))), ...[...us].reverse().map((u) => corner.p(u, back(u) - 0.2))]);
  mesh.prism(deck, y + 4.7, y + 6.3, WHITE, SHADE, true);
  const rim = (h0: number, h1: number, out: number): void => us.slice(1).forEach((u, i) => new Face(mesh, corner.p(us[i]!, reach(us[i]!)), corner.p(u, reach(u))).block(-0.05, 1.82, y + h0, y + h1, 0, out, WHITE));
  rim(5.2, 5.4, 0.2);
  rim(6.3, 6.6, 0.3);
  for (const u of [-6.1, -2.1, 2.1, 6.1]) {
    corner.box(mesh, u, reach(u) - 0.75, 1.25, 1.1, -0.2, 4.7, WHITE);
    corner.box(details, u, reach(u) - 0.75, 1.4, 1.25, -0.1, 0.4, SHADE);
  }
  const board = (wide: number, h0: number, h1: number, v: number, deep: number, p: Paint): void => corner.box(mesh, 0, v, wide, deep, h0, h1, p);
  board(9.4, 6.5, 7.3, 1.0, 0.6, WHITE);
  board(7.4, 7.3, 9.0, 1.0, 0.6, WHITE);
  board(8, 9.0, 9.3, 1.0, 0.9, WHITE);
  corner.box(details, 0, 1.32, 6.6, 0.06, 7.0, 8.8, paint('#bcbab2'));
  corner.box(details, 0, 1.36, 6.3, 0.06, 7.15, 8.65, WHITE);
  for (const s of [-1, 1]) {
    corner.box(mesh, s * 5.2, 0.5, 0.6, 0.6, 6.5, 7.9, WHITE);
    ball(details, corner.at(s * 5.2, 0.5, 8.2), [0.3, 0.4, 0.3], WHITE, 0, 8);
    potted(site, corner.p(s * 8.3, back(8.3) + 1.6), 7.5, 0.85);
  }

  // Clipped trees between the shops on Stamford Road, in a low bed of dark red and green.
  const road = new Face(mesh, right, line.at(-1)!);
  const bed = (y0: number, y1: number, d0: number, d1: number, p: Paint): void => road.block(4, road.length - 34, y + y0, y + y1, d0, d1, p, true);
  bed(-0.2, 0.75, 1.9, 2.8, HEDGE);
  bed(-0.2, 0.45, 2.8, 3.4, paint('#8a3d45', 'planting', 'planting'));
  for (let u = 7; u < road.length - 36; u += 5) {
    const [x, , z]: V3 = road.at(u, 0, 2.35);
    tree(site, x, z, y + 0.6, 5.6 + ((u * 7) % 3) * 0.3, 1.15);
  }
}

export default {
  models: [{ name: 'Capitol Building', tile: '117_119', build: capitol }],
} satisfies Landmark;
