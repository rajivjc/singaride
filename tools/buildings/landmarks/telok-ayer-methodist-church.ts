/**
 * Telok Ayer Chinese Methodist Church: white walls with arches, dark red shutters, small slit
 * windows and round ones, red tiled canopies, and a pavilion with a swept Chinese roof on top.
 *
 * Looked at in Wikimedia photos of both street sides and the bare north end. The back and all
 * heights are estimates. The lettering on the front is left out.
 */
import { Place, curvedRoof, type RoofStyle } from '../chinese.ts';
import { type Hole, archTrim, cutWall, roundel } from '../cutwall.ts';
import type { Site } from '../generic.ts';
import type { Paint } from '../mesh.ts';
import { Face } from '../relief.ts';
import type { P } from '../shape.ts';
import { lowest } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';

const [TILE, ID] = ['115_113', '86b01dba'];
const WHITE = paint('#e9e8e2');
const SHADE = paint('#cfcdc2');
const RED = paint('#5e2c2a');
const DIM = paint('#57534d');
const LOUVRE = paint('#6a3733', 'louvred');
const DARK = paint('#2b2727');
const GOLD = paint('#b98534');
const TILES = paint('#b04a35', 'tiles');
const FLAT = paint('#a9a69c', 'roof');
const SWEPT: RoofStyle = { tiles: '#5b3835', ridge: '#6d3f3a', under: '#4a2a28', gable: '#d5d3c8', edge: '#5e2c2a' };

/** Corners on the ground: north-west, south-west, south-east. */
const [NW, SW, SE]: [P, P, P] = [[73.8, 176.4], [75.1, 205.8], [91.2, 206.9]];
const ARCADE = 4.3;

/** A small tiled roof over a door. */
function canopy(f: Face, g: number, u0: number, u1: number, y: number, out: number): void {
  const { mesh } = f;
  const [a, b, c, d] = [f.at(u0 - 0.3, g + y, out), f.at(u1 + 0.3, g + y, out), f.at(u1 - 0.3, g + y + 1, 0), f.at(u0 + 0.3, g + y + 1, 0)];
  mesh.panel(a, b, c, d, TILES);
  mesh.panel(f.at(u0 - 0.3, g + y, 0), a, d, d, TILES);
  mesh.panel(b, f.at(u1 + 0.3, g + y, 0), c, c, TILES);
  f.block(u0 - 0.3, u1 + 0.3, g + y - 0.16, g + y, 0, out, RED);
  for (const u of [u0, u1]) mesh.tube([f.at(u, g + y - 1.1, 0.05), f.at(u, g + y - 0.15, out - 0.25)], 0.09, 4, RED);
}

const grid = (at: number, low: number, columns: number, wide = 0.8, high = 1.25): Hole[] =>
  Array.from({ length: columns * 2 }, (_, i) => ({ at: at + ((i % columns) - (columns - 1) / 2) * (wide + 0.24), wide, low: low + (i < columns ? 0 : high + 0.2), high: low + (i < columns ? 0 : high + 0.2) + high, fill: RED }));
/** One small window over two slits. */
const trio = (at: number, low: number): Hole[] => [
  { at, wide: 0.9, low: low + 1.45, high: low + 2.4, fill: DARK },
  ...[-0.3, 0.3].map((s): Hole => ({ at: at + s, wide: 0.42, low, high: low + 1.15, fill: DARK })),
];

function church(site: Site): void {
  const { mesh, details } = site;
  const g = lowest(site, site.city.outline(TILE, ID));
  const west = new Face(mesh, NW, SW);
  const south = new Face(mesh, SW, SE);
  const back = 17.2;
  const volume = (u0: number, u1: number, d0: number, d1: number, y0: number, y1: number, p: Paint = WHITE): void => {
    west.block(u0, u1, g + y0, g + y1, d0, d1, p, true);
    west.block(u0 + 0.25, u1 - 0.25, g + y1, g + y1 + 0.02, d0 + 0.25, d1 - 0.25, FLAT);
  };
  const L = west.length;
  const [north, tower] = [9.6, 20.6];
  const [tall, body, corner] = [15.8, 12.4, 16.4];
  // Behind the walls. The ground floor stands back behind the arcade.
  volume(0.02, north, -back, -0.75, 0, tall - 0.4);
  volume(north, tower, -back, -2.2, 0, ARCADE - 0.2, DIM);
  volume(north, tower, -back, -0.75, ARCADE - 0.2, body);
  volume(tower, L - 0.75, -4.6, -0.75, 0, corner - 0.4);
  volume(tower, L - 0.75, -12, -4.6, 0, body);
  volume(tower, L - 0.75, -back + 1.1, -12, 0, corner - 1.4);

  // The north end on the street: an arch with a tall shuttered window over it, then the first tower.
  const upper: Hole = { at: 1.9, wide: 1.9, low: 5.4, high: 9.2, arch: true, fill: LOUVRE };
  const lower: Hole = { at: 1.9, wide: 1.9, low: 0, high: 3.7, arch: true, deep: 0.33, fill: DARK };
  const doorway = (at: number): Hole => ({ at, wide: 3, low: 0, high: 2.9, deep: 0.33, fill: DARK });
  cutWall(west, g, [0, 3.7], [0, tall - 0.5], WHITE, [lower, upper, ...grid(1.9, 10.8, 2)]);
  cutWall(west, g, [3.7, north], [0, tall], WHITE, [doorway(6.7), ...trio(5.1, 5), ...trio(8.3, 5), ...grid(6.7, 10.6, 3)]);
  // Three wide bays: a pair of arches below, and a big arch over three windows above.
  const bay = (tower - north) / 3;
  for (let i = 0; i < 3; i++) {
    const [u0, u1, m] = [north + i * bay, north + (i + 1) * bay, north + (i + 0.5) * bay];
    const arches = [-0.25, 0.25].map((s): Hole => ({ at: m + s * bay, wide: bay / 2 - 0.3, low: 0, high: 3.75, arch: true, deep: 0.45 }));
    const big: Hole = { at: m, wide: 2.9, low: 5, high: 9, arch: true, deep: 0.3, fill: SHADE };
    cutWall(west, g, [u0, u1], [0, 10.1], WHITE, [...arches, big]);
    for (const [s, high] of [[-0.88, 7.9], [0, 8.6], [0.88, 7.9]] as const) {
      cutWall(west, g, [m + s - 0.4, m + s + 0.4], [5.9, high + 0.1], WHITE, [{ at: m + s, wide: 0.62, low: 5.95, high, arch: true, deep: 0.1, fill: RED }], { out: -0.16, thick: 0.1, steps: 6 });
    }
    archTrim(west, g, big, 0.12, 0.02, SHADE);
    west.block(m - 1.6, m + 1.6, g + 5.82, g + 5.95, -0.3, 0.12, RED);
    west.block(m - 1.6, m + 1.6, g + 4.9, g + 5.02, -0.3, 0.12, RED);
    for (let k = 0; k < 6; k++) west.on(details).block(m - 1.35 + k * 0.54 - 0.1, m - 1.35 + k * 0.54 + 0.1, g + 5.02, g + 5.82, -0.1, 0.02, WHITE);
    for (const u of [u0, m]) {
      mesh.turned(...west.spot(u, 0.02), [[0.36, g], [0.3, g + 0.3], [0.25, g + 2.2], [0.4, g + 2.5]], 10, WHITE);
      if (u === u0) mesh.turned(...west.spot(u, 0.05), [[0.06, g + 8.6], [0.26, g + 9.1], [0.34, g + 9.5]], 8, WHITE);
    }
    // Timber louvres under the eaves.
    west.block(u0, u1, g + 10.1, g + 10.3, -0.5, 0.1, SHADE);
    west.flat(u0 + 0.25, u1 - 0.25, g + 10.3, g + 11.9, -0.2, LOUVRE);
    for (const u of [u0 + 0.12, u1 - 0.12]) west.block(u - 0.13, u + 0.13, g + 10.3, g + 11.9, -0.34, 0, WHITE);
  }
  // Eaves over the bays, dark red and slightly sloping.
  mesh.panel(west.at(north, g + 11.95, 0.75), west.at(tower, g + 11.95, 0.75), west.at(tower, g + 13, -2.2), west.at(north, g + 13, -2.2), paint(SWEPT.tiles, 'tiles'));
  west.block(north, tower, g + 11.8, g + 11.95, -0.34, 0.75, RED);
  // The tower at the corner.
  cutWall(west, g, [tower, L], [0, corner], WHITE, [doorway(23.4), ...trio(22, 5), ...trio(24.9, 5), ...grid(23.4, 11, 3)]);

  // The south front: the corner, the red doors under the pavilion, and a lower tower on the right.
  const W = south.length;
  const [left, right] = [4.6, 12];
  const slots = [0, 1, 2, 3, 4].map((i): Hole => ({ at: left + 1.3 + i * 1.2, wide: 0.46, low: 5.1, high: 7.3, fill: DARK }));
  const lights = [0, 1, 2, 3].map((i): Hole => ({ at: left + 1.75 + i * 1.3, wide: 0.72, low: 7.75, high: 9.2, arch: true, fill: GOLD }));
  const leaves = [0, 1, 2, 3].map((i): Hole => ({ at: left + 1.15 + i * 1.7, wide: 1.1, low: 0, high: 3.2, fill: RED }));
  cutWall(south, g, [0, left], [0, corner], WHITE, [{ at: 1.7, wide: 1.9, low: 0, high: 2.9, deep: 0.33, fill: SHADE }, { at: 3.7, wide: 0.7, low: 1.6, high: 3.2, fill: RED }, ...grid(2.4, 11, 2)]);
  cutWall(south, g, [left, right], [0, 10.4], WHITE, [...leaves, ...slots, ...lights], { out: -0.1, thick: 0.24 });
  cutWall(south, g, [right, W], [0, corner - 1.4], WHITE, [{ at: right + 1.6, wide: 0.7, low: 1.6, high: 3, fill: RED }, ...grid(right + 2.1, 10.2, 2, 0.6)]);
  south.flat(left, right, g + 10.4, g + body, -0.3, LOUVRE);
  south.block(left, right, g + body, g + body + 0.16, -1.4, 0.5, RED);
  const holes = south.on(details);
  for (let i = 0; i < 12; i++) holes.flat(left + 0.5 + i * 0.56, left + 0.72 + i * 0.56, g + 9.95, g + 10.17, -0.08, RED);
  // Small square holes near the tops of the towers.
  for (const [f, m, y, n] of [[west, 6.7, tall, 5], [west, 23.4, corner, 5], [south, 2.4, corner, 3], [south, right + 2.1, corner - 1.4, 3]] as const) {
    for (let i = 0; i < n * 2; i++) f.on(details).flat(m + ((i % n) - (n - 1) / 2) * 0.5 - 0.11, m + ((i % n) - (n - 1) / 2) * 0.5 + 0.11, g + y - 1.05 + (i < n ? 0 : 0.42), g + y - 0.83 + (i < n ? 0 : 0.42), 0.015, RED);
  }
  // Round windows, and the round cross over the door in the north tower.
  for (const [f, u, y, r] of [[west, 23.4, 8.9, 0.8], [south, 2.4, 8.9, 0.9], [south, right + 2.1, 8.4, 0.75]] as const) {
    const near = f.on(details);
    roundel(near, u, g + y, r, 0.03, RED);
    roundel(near, u, g + y, r * 0.68, 0.05, GOLD);
    f.mesh.tube(Array.from({ length: 17 }, (_, i) => f.at(u + Math.cos((i / 8) * Math.PI) * r, g + y + Math.sin((i / 8) * Math.PI) * r, 0.04)), 0.07, 4, RED);
  }
  const cross = west.on(details);
  roundel(cross, 6.7, g + 9.2, 0.95, 0.03, RED);
  cross.flat(5.95, 7.45, g + 9.08, g + 9.32, 0.05, WHITE);
  cross.flat(6.58, 6.82, g + 8.45, g + 9.95, 0.05, WHITE);

  canopy(west, g, 4.9, 8.5, 3.1, 1.5);
  canopy(west, g, 21.6, 25.2, 3.1, 1.5);
  canopy(south, g, left + 0.3, right - 0.3, 3.6, 1.3);

  // The pavilion over the south doors, and a lower roof over the north end.
  const [px, pz] = south.spot((left + right) / 2, -4);
  const room = new Place(px, pz, g + body, south.ux, south.uz);
  room.box(mesh, 0, 0, right - left - 0.8, 5, 0.1, 3.3, WHITE);
  const f = new Face(mesh, room.p(-(right - left) / 2 + 0.4, 2.52), room.p((right - left) / 2 - 0.4, 2.52));
  for (const u of [1.6, 3.3, 5]) cutWall(f, g + body, [u - 0.62, u + 0.62], [0.3, 3], WHITE, [{ at: u, wide: 0.95, low: 0.4, high: 2.85, arch: true, deep: 0.1, fill: RED }], { out: 0.12, thick: 0.12 });
  curvedRoof(mesh, room.moved(0, 0, 3.3), right - left + 1.4, 7, 1.7, 0.7, SWEPT, 8);
  const [nx, nz] = west.spot(5.2, -6);
  curvedRoof(mesh, new Place(nx, nz, g + tall - 0.4, west.ux, west.uz), 8, 6, 1.4, 0.5, SWEPT, 8);
}

export default {
  models: [{ name: 'Telok Ayer Chinese Methodist Church', tile: TILE, build: church }],
  corrections: { [ID]: { hide: true, why: 'Modelled by hand' } },
} satisfies Landmark;
