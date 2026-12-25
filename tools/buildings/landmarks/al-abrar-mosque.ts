/**
 * Al-Abrar Mosque on Telok Ayer Street: a cream front between shophouses, with a columned porch,
 * two slim tapering towers with crescents, a balcony with little battlements, and a red tiled roof.
 *
 * Looked at in Wikimedia photos of the street front. The back and all heights are estimates.
 * The mosque's name on the front is left out.
 */
import { type Hole, cutWall } from '../cutwall.ts';
import type { Site } from '../generic.ts';
import { Face } from '../relief.ts';
import type { P } from '../shape.ts';
import { lowest, post } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';

const [TILE, ID] = ['115_114', 'c1268738'];
const CREAM = paint('#e4e2d8');
const YELLOW = paint('#dcd3b4');
const GOLD = paint('#c4a24e');
const DARK = paint('#2a3038');
const BLUE = paint('#5a86a3');
const TILES = paint('#a03a30', 'tiles');
const SHADE = paint('#c9c0a5');

/** The street front, from its left end to its right end. */
const [A, B]: [P, P] = [[119.6, 257], [126.5, 242.8]];
const DEEP = 25;
const PORCH = 2.6;
const [BEAM, FLOOR, WALL] = [3.6, 5.1, 8.1];

function mosque(site: Site): void {
  const { mesh, details } = site;
  const g = lowest(site, site.city.outline(TILE, ID));
  const f = new Face(mesh, A, B);
  const w = f.length;
  const near = f.on(details);
  const towers = [4.9, w - 4.9];
  const block = (u0: number, u1: number, y0: number, y1: number, d0: number, d1: number, p = CREAM, back = false): void => f.block(u0, u1, g + y0, g + y1, d0, d1, p, back);

  // Behind the porch: three arched doors edged in blue, with plain walls at the sides.
  const doors = [-1.75, 0, 1.75].map((s): Hole => ({ at: w / 2 + s, wide: s ? 1.1 : 1.5, low: 0.2, high: s ? 2.9 : 3.2, arch: true, deep: 0.3, fill: DARK }));
  cutWall(f, g, [0.3, w - 0.3], [0, BEAM], YELLOW, doors, { out: -PORCH, side: BLUE });
  block(0.02, w - 0.02, 0, FLOOR, -DEEP, -PORCH - 0.36, SHADE, true);
  for (const u of [0.15, w - 0.15]) block(u - 0.15, u + 0.15, 0, BEAM, -PORCH - 0.36, 0, CREAM, true);
  f.block(0.3, w - 0.3, g, g + 0.14, -PORCH, -0.2, SHADE);

  // The deep front beam with its mouldings and three long panels.
  block(0, w, BEAM, FLOOR, -PORCH - 0.36, 0);
  for (const [y, out] of [[BEAM + 0.42, 0.12], [FLOOR - 0.24, 0.2]] as const) block(0, w, y, y + 0.14, 0, out);
  for (const [u0, u1] of [[0.5, towers[0]! - 0.8], [towers[0]! + 0.8, towers[1]! - 0.8], [towers[1]! + 0.8, w - 0.5]] as const) {
    near.block(u0, u1, g + BEAM + 0.62, g + BEAM + 1.2, 0, 0.05, YELLOW);
    near.block(u0, u1, g + BEAM + 0.56, g + BEAM + 0.62, 0, 0.09, GOLD);
    // The balcony: thin balusters, a rail and pointed battlements.
    block(u0 - 0.3, u1 + 0.3, FLOOR + 0.5, FLOOR + 0.62, -0.24, 0.02, CREAM, true);
    const n = Math.round((u1 - u0) / 0.24);
    for (let i = 0; i <= n; i++) {
      const u = u0 + (i * (u1 - u0)) / n;
      if (i % 9 === 0) block(u - 0.12, u + 0.12, FLOOR, FLOOR + 0.8, -0.26, 0.04, CREAM, true);
      else near.block(u - 0.045, u + 0.045, g + FLOOR, g + FLOOR + 0.5, -0.15, -0.06, CREAM, true);
      if (i % 2) near.block(u - 0.1, u + 0.1, g + FLOOR + 0.62, g + FLOOR + 0.84, -0.18, -0.06, CREAM, true);
    }
  }
  // Two round columns and square piers under the beam.
  for (const s of [-1.05, 1.05]) {
    const [x, z] = f.spot(w / 2 + s, -0.35);
    post(site, x, z, g, 0.24, CREAM);
    mesh.turned(x, z, [[0.36, g], [0.36, g + 0.5], [0.26, g + 0.6], [0.24, g + BEAM - 0.3], [0.38, g + BEAM - 0.1], [0.38, g + BEAM]], 12, CREAM);
  }

  // The towers: square to the balcony, then eight-sided and tapering, with a crescent on top.
  for (const u of towers) {
    block(u - 0.46, u + 0.46, 0, FLOOR + 0.1, -0.9, 0.28, CREAM, true);
    block(u - 0.55, u + 0.55, BEAM + 0.42, BEAM + 0.58, -0.9, 0.38, GOLD, true);
    const [x, z] = f.spot(u, -0.31);
    const y = g + FLOOR + 0.1;
    mesh.turned(x, z, [[0.47, y], [0.42, y + 2.7]], 8, CREAM);
    mesh.turned(x, z, [[0.5, y + 2.7], [0.5, y + 2.86]], 8, GOLD);
    mesh.turned(x, z, [[0.39, y + 2.86], [0.2, y + 6]], 8, CREAM);
    mesh.turned(x, z, [[0.27, y + 6], [0.29, y + 6.12], [0.14, y + 6.3], [0.05, y + 6.6], [0, y + 6.62]], 8, GOLD);
    // The crescent is open at the top.
    mesh.tube(Array.from({ length: 10 }, (_, i) => { const a = Math.PI * (0.62 + (i / 9) * 1.76); return f.at(u + Math.cos(a) * 0.26, y + 6.9 + Math.sin(a) * 0.26, -0.31); }), (t) => 0.02 + Math.sin(t * Math.PI) * 0.05, 5, GOLD);
  }

  // The upper wall stands back behind the balcony, with round-topped windows, under the tiled roof.
  const windows = [1.6, 3.3, w / 2 - 1.9, w / 2, w / 2 + 1.9, w - 3.3, w - 1.6].map((at): Hole => ({ at, wide: 1.15, low: FLOOR + 0.7, high: FLOOR + 2.75, arch: true, deep: 0.25, fill: DARK }));
  cutWall(f, g, [0, w], [FLOOR, WALL], CREAM, windows, { out: -PORCH });
  block(0, w, FLOOR, WALL, -DEEP, -PORCH - 0.7, CREAM, true);
  const [ridge, rise] = [-6.6, 4.1];
  for (const [from, to, sign] of [[-PORCH + 0.7, ridge, 1], [-13, ridge, -1]] as const) {
    const [a, b, c, d] = [f.at(0, g + WALL - 0.1, from), f.at(w, g + WALL - 0.1, from), f.at(w, g + WALL + rise, to), f.at(0, g + WALL + rise, to)];
    if (sign > 0) mesh.panel(a, b, c, d, TILES);
    else mesh.panel(b, a, d, c, TILES);
  }
  f.block(0, w, g + WALL - 0.24, g + WALL - 0.1, -PORCH, -PORCH + 0.7, CREAM);
  for (const u of [0, w]) {
    // Gable walls, seen over the neighbours.
    const p = [f.at(u, g + WALL - 0.2, -PORCH), f.at(u, g + WALL - 0.2, -13), f.at(u, g + WALL + rise - 0.05, ridge)] as const;
    mesh.sheet([[p[0], p[1]], [p[2], p[2]]], CREAM, [1, 1], true);
  }
}

export default {
  models: [{ name: 'Al-Abrar Mosque', tile: TILE, build: mosque }],
  // The outline stays on the map, so that the shophouses beside it keep their party walls and put no back stairs here.
  draw: (block) => block.owner.id.startsWith(ID),
} satisfies Landmark;
