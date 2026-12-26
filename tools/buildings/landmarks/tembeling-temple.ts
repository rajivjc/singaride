/**
 * The small Chinese temple on Tembeling Road: a hall and two wings of one storey under red
 * tiles, with ridges that sweep up, behind a dark blue wall with white pierced openings and
 * a yellow arch over the gate, which stands open here. After photographs of August 2023, all taken from the
 * road, so its back and its depth are guesses. The board over the gate has no name on it.
 */
import { curvedRoof, Place, type RoofStyle } from '../chinese.ts';
import type { Site } from '../generic.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';

const ROOF: RoofStyle = { tiles: '#a34a34', ridge: '#d8d4c6', under: '#8a7560', gable: '#dcd8cc', edge: '#a8322a' };
const WALL = paint('#dcd8cc');
const BLUE = paint('#4c5a68');
const WHITE = paint('#e8e8e4');
const YELLOW = paint('#e0a02c');
const RED = paint('#b03a34');
const DARK = paint('#4a3a34');

/** The middle of the temple in the world, and the way along its front. */
const MIDDLE = { x: 5428.6, z: -2968, ux: 0.988, uz: -0.155 };
/** Hall and wings: middle, width, depth, height of the eaves and rise of the roof. */
const HALLS = [
  { u: 0, long: 12.5, deep: 11.5, eaves: 3.3, rise: 2.7 },
  { u: -10.2, long: 7.6, deep: 9.5, eaves: 3, rise: 2.1 },
  { u: 10.2, long: 7.6, deep: 9.5, eaves: 3, rise: 2.1 },
];
/** From the middle of the temple to its garden wall. */
const FRONT = 10.2;
const [LONG, HIGH, GATE] = [31, 2.1, 3.6];

function build(site: Site): void {
  const { mesh, details } = site;
  const [x, z] = [MIDDLE.x + site.dx, MIDDLE.z + site.dz];
  const at = new Place(x, z, groundAt(site, x, z), MIDDLE.ux, MIDDLE.uz);

  for (const { u, long, deep, eaves, rise } of HALLS) {
    at.box(mesh, u, 0, long - 0.8, deep - 2.4, 0, eaves + 0.3, WALL);
    curvedRoof(mesh, at.moved(u, 0, eaves), long, deep, rise, 0.7, ROOF, 8);
    const face = deep / 2 - 1.2;
    for (const s of [-0.28, 0.28]) {
      at.patch(details, u + s * long - 1.1, u + s * long + 1.1, 1, 2.3, face + 0.03, DARK);
      for (let i = 0; i < 6; i++) at.box(details, u + s * long - 0.9 + i * 0.36, face + 0.05, 0.06, 0.05, 1, 2.3, WALL);
    }
    // Curled dragons at the ends of the ridge, too far up to see more than their shape.
    for (const s of [-1, 1]) at.box(details, u + s * (long / 2 - 0.1), 0, 0.35, 0.16, eaves + rise + 1.3, eaves + rise + 1.9, RED);
  }
  for (const u of [-5.2, -1.8, 1.8, 5.2]) at.column(mesh, u, 5.4, 0, 3.4, 0.16, WALL, 6);
  at.box(details, 0, 0, 0.5, 0.3, 6.6, 7.3, RED);

  // The wall along the pavement, with a gate a little right of the middle. The mapped footpath goes round
  // the left end of the wall and out through the gate, so both are open.
  const gate = 1.5;
  for (const [u0, u1] of [[-9.4, gate - GATE / 2], [gate + GATE / 2, LONG / 2]] as const) {
    const [middle, long] = [(u0 + u1) / 2, u1 - u0];
    at.box(mesh, middle, FRONT, long, 0.2, 0, HIGH, BLUE);
    at.box(mesh, middle, FRONT, long + 0.1, 0.34, HIGH, HIGH + 0.12, BLUE);
    const n = Math.floor(long / 1.35);
    for (let i = 0; i < n; i++) {
      const u = u0 + (long * (i + 0.5)) / n;
      at.patch(details, u - 0.42, u + 0.42, 1.25, 1.85, FRONT + 0.115, WHITE);
      for (let k = 0; k < 4; k++) at.patch(details, u - 0.33 + k * 0.18, u - 0.24 + k * 0.18, 1.32, 1.78, FRONT + 0.125, DARK);
    }
  }
  at.box(mesh, gate, FRONT + 0.05, GATE + 0.3, 0.16, 2.6, 3.7, YELLOW);
  for (const s of [-1, 1]) at.box(mesh, gate + s * (GATE / 2 + 0.05), FRONT + 0.05, 0.3, 0.3, 0, 3.7, BLUE);
  at.box(details, gate, FRONT + 0.3, GATE + 1.4, 0.9, 3.7, 3.76, WALL);
}

export default {
  models: [{ name: 'Tembeling Road temple', tile: '138_128', build }],
} satisfies Landmark;
