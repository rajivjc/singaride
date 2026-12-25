/**
 * The white corner tower of Bugis Junction on North Bridge Road, with golden ships, a
 * blue ring and a white funnel on top. Read from street photos of August 2022; the
 * map has only the house it stands on.
 */
import { faces } from '../arches.ts';
import type { Site } from '../generic.ts';
import { circle, type P, type Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';

const WHITE = paint('#e4e4e2');
const PLINTH = paint('#77777a');
const GLASS = paint('#2c6660');
const FRAME = paint('#1f4f4b');
const BLUE = paint('#2f7da6');
const GOLD = paint('#c7a24a', 'gold');
const ROOF = paint('#8b938e');
const FUNNEL = paint('#dcdedd');

/** The corner of the house, in tile metres, and the way North Bridge Road runs. */
const CORNER: P = [0.08, 20.73];
const ROAD: P = [0.615, -0.788];
const WIDE = 6.2;
const OUT = 0.3;

function tower(site: Site): void {
  const { mesh, details } = site;
  const at = (s: number, deep: number): P => [CORNER[0] + ROAD[0] * s + ROAD[1] * deep, CORNER[1] + ROAD[1] * s - ROAD[0] * deep];
  const ring: Ring = [at(-OUT, -OUT), at(WIDE - OUT, -OUT), at(WIDE - OUT, WIDE - OUT), at(-OUT, WIDE - OUT)];
  const middle = at(WIDE / 2 - OUT, WIDE / 2 - OUT);
  const y = groundAt(site, ...middle);
  const walls = faces(ring, y);

  walls.forEach((face, i) => {
    const street = i === 0 || i === 3;
    const piers = [[0, 0.85], [WIDE - 0.85, WIDE]] as const;
    if (street) {
      for (const [a, b] of piers) {
        face.block(mesh, a, b, -0.3, 13, 0, WHITE, -0.85);
        face.block(mesh, a - 0.04, b + 0.04, -0.3, 0.6, 0.05, PLINTH, -0.9);
      }
      face.block(mesh, 0.85, WIDE - 0.85, 4.3, 5, -0.05, WHITE, -0.5);
      face.block(mesh, -0.12, WIDE + 0.12, 5, 5.2, 0.14, WHITE, -0.4);
      // Green windows between two slim piers.
      face.block(mesh, 0.85, WIDE - 0.85, 5.2, 5.9, -0.2, WHITE, -0.6);
      face.block(mesh, 0.85, WIDE - 0.85, 5.9, 8.4, -0.45, GLASS, -0.6);
      face.block(mesh, 0.85, WIDE - 0.85, 8.4, 9.9, -0.12, WHITE, -0.6);
      for (const s of [2.05, 4.15]) face.block(mesh, s - 0.17, s + 0.17, 5.2, 12, -0.12, WHITE, -0.5);
      for (const [a, b] of [[0.85, 1.88], [2.22, 3.98], [4.32, WIDE - 0.85]] as const) {
        face.frame(details, a, b, 5.9, 8.4, 0.09, FRAME, -0.36);
        face.block(details, a, b, 7.6, 7.68, -0.38, FRAME, -0.44);
        if (b - a > 1.5) face.block(details, 3.06, 3.14, 5.9, 8.4, -0.38, FRAME, -0.44);
      }
      face.block(details, 0.85, WIDE - 0.85, 10.6, 10.68, -0.25, paint('#c9a7a3'), -0.32);
    } else {
      face.block(mesh, 0, WIDE, 9, 9.9, 0, WHITE, -0.4);
      for (const s of [2.05, 4.15]) face.block(mesh, s - 0.17, s + 0.17, 9.9, 12, -0.12, WHITE, -0.5);
    }
    face.block(mesh, 0, 0.85, 9, 13, -0.01, WHITE, -0.86);
    face.block(mesh, 0, WIDE, 12.2, 13, 0.02, WHITE, -0.6);
    if (street) ship(face, 3.1, 12.3);
  });

  // Round posts carry a thin roof, with the funnel standing on its back half.
  const post = 0.75;
  for (const [s, d] of [[post, post], [WIDE - post, post], [WIDE - post, WIDE - post], [post, WIDE - post]] as const) {
    mesh.prism(circle(...at(s - OUT, d - OUT), 0.34, 10), y + 13, y + 16.2, WHITE);
  }
  mesh.box(...middle, ...ROAD, WIDE + 0.5, WIDE + 0.5, y + 16.2, y + 16.45, ROOF, ROOF, true);
  const [fx, fz] = at(WIDE / 2 - OUT - 0.3, WIDE / 2 + 0.3);
  mesh.turned(fx, fz, [[2.05, y + 16.4], [2.3, y + 18.4], [2.6, y + 20.4]], 20, FUNNEL);
  mesh.floor(circle(fx, fz, 2.59, 20), y + 20.35, FUNNEL);

  // The blue ring, of two rails with a lighter one between, broken by short posts.
  const round = (radius: number, h: number): [number, number, number][] => Array.from({ length: 33 }, (_, i) => {
    const a = (i / 32) * Math.PI * 2;
    return [middle[0] + Math.cos(a) * radius, y + h, middle[1] - Math.sin(a) * radius];
  });
  mesh.tube(round(4.15, 15.7), 0.11, 5, BLUE);
  mesh.tube(round(4.15, 14.6), 0.11, 5, BLUE);
  details.tube(round(4.15, 15.2), 0.06, 4, BLUE);
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.5) / 12) * Math.PI * 2;
    const [x, z] = [middle[0] + Math.cos(a) * 4.15, middle[1] - Math.sin(a) * 4.15];
    mesh.box(x, z, 1, 0, 0.16, 0.16, y + 14.5, y + 15.8, BLUE, BLUE, true);
  }

  /** A hull and three full sails, cut from sheet metal. */
  function ship(face: (typeof walls)[number], s: number, foot: number): void {
    const shapes: P[][] = [
      [[-1.5, 0], [-1.3, 0.22], [1.45, 0.3], [1.1, 0]],
      [[-1.75, 0.5], [-1.0, 1.25], [-0.55, 1.6], [-0.62, 0.55]],
      [[-0.55, 0.5], [-0.35, 1.7], [0.02, 2.75], [0.3, 1.7], [0.28, 0.5]],
      [[0.42, 0.5], [0.45, 1.5], [0.78, 2.6], [1.2, 1.6], [1.3, 0.55]],
    ];
    for (const shape of shapes) face.cutout(mesh, shape.map(([x, h]): P => [s + x, foot + h]), 0.75, 0.83, GOLD);
    face.block(details, s - 0.05, s + 0.05, foot - 0.3, foot + 2.4, 0.75, WHITE, 0.6);
  }
}

export default {
  models: [{ name: 'Bugis Junction tower', tile: '119_121', build: tower }],
} satisfies Landmark;
