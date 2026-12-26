/**
 * Round Jewel at Changi Airport: the control tower, and the terminals' looks. Jewel itself is
 * drawn by src/modules/jewel, because its glass can be seen through and riders can go inside.
 * For that one, this file only takes away the mapped outlines.
 */
import type { Site } from '../generic.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, mast, paint } from './kit.ts';

/** Turned by this much, so that a flat side of the shaft faces Jewel. */
const TURN = 0.44;

function controlTower(site: Site): void {
  const { mesh, details } = site;
  const [x, z] = [50.8, 227.9];
  const y = groundAt(site, x, z);
  const concrete = paint('#cfcdc5');
  const rim = paint('#dcdad3');
  const glass = paint('#24464c', 'sheer');
  const [ux, uz] = [Math.cos(TURN), Math.sin(TURN)];
  const at = (a: number, b: number): P => [x + ux * a - uz * b, z + uz * a + ux * b];
  // The shaft: square with its corners cut off, and a strip of dark windows up each side.
  const [half, cut] = [3.9, 1.1];
  const shaft: P[] = [[half, half - cut], [half - cut, half], [cut - half, half], [-half, half - cut], [-half, cut - half], [cut - half, -half], [half - cut, -half], [half, cut - half]].map(([a, b]) => at(a!, b!));
  mesh.prism(shaft, y - 0.2, y + 60, concrete);
  for (const [a, b] of [[1, 0], [0, 1], [-1, 0], [0, -1]] as const) {
    const [cx, cz] = at(a * (half + 0.02), b * (half + 0.02));
    const [wx, wz] = [ux * b - uz * a, uz * b + ux * a];
    mesh.box(cx, cz, wx, wz, 1.5, 0.12, y + 5, y + 57, glass);
    for (let h = 9; h < 56; h += 4) {
      const [dx, dz] = at(a * (half + 0.1), b * (half + 0.1));
      details.box(dx, dz, wx, wz, 1.6, 0.14, y + h, y + h + 0.3, rim);
    }
  }
  // The head, widest at the upper row of windows, which lean out over the lower one.
  const ring = (profile: P[], p = rim): void => mesh.turned(x, z, profile.map(([r, h]): P => [r, y + h]), 20, p, [16, 1]);
  ring([[3.6, 56.2], [8.4, 58], [9.3, 59.4]], concrete);
  ring([[9.3, 59.4], [9.5, 59.4], [9.8, 60.2], [9.4, 60.2]]);
  ring([[9.4, 60.2], [11.1, 63]], glass);
  ring([[11.1, 63], [11.7, 63], [12.1, 63.9], [11.6, 63.9]]);
  ring([[11.6, 63.9], [12.9, 66.8]], glass);
  ring([[12.9, 66.8], [13.4, 66.8], [13.3, 67.7], [11.4, 69.3], [6.4, 70.2]]);
  ring([[6.0, 70.2], [6.9, 74]], glass);
  ring([[6.9, 74], [7.5, 74], [7.5, 74.7], [6.2, 75.6], [2.2, 76.2]]);
  // A pale gold ball for the weather radar on top.
  ring(Array.from({ length: 9 }, (_, i): P => [Math.max(0.01, Math.sin((i / 8) * Math.PI) * 2.7), 78.6 - Math.cos((i / 8) * Math.PI) * 2.7]), paint('#d9b98c'));
  // Bars between the windows, sloping with them.
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const on = (r: number, h: number): [number, number, number] => [x + Math.cos(a) * r, y + h, z - Math.sin(a) * r];
    details.tube([on(9.45, 60.2), on(11.15, 63)], 0.1, 4, rim);
    details.tube([on(11.65, 63.9), on(12.95, 66.8)], 0.1, 4, rim);
  }
  for (let i = 0; i < 6; i++) mast(details, x + Math.cos(i * 1.05) * 6.4, z - Math.sin(i * 1.05) * 6.4, y + 74.7, 3.6, 0.06, rim);
}

export default {
  models: [{ name: 'Changi control tower', tile: '177_148', build: controlTower }],
  corrections: {
    de7ce044: { hide: true, why: 'The control tower is modelled by hand' },
    '5fed1e33': { look: { wall: 'fins', colour: '#8d8a84', roof: 'flat' }, why: 'The hotel by Terminal 3. Its white lattice is in changi-terminals.ts' },
    '478708c0': { hide: true, why: 'Jewel is drawn by the jewel module' },
    fa6c3573: { hide: true, why: 'The basement of Jewel, which is under the ground' },
    '301e45fa': { hide: true, why: 'A shop inside Jewel' },
    '43a35818': { hide: true, why: 'A shop inside Jewel' },
    '8d31de04': { hide: true, why: 'A shop inside Jewel' },
    '425df787': { hide: true, why: 'Terminal 1 together with the roads in front of it. dbcb2c69 is the building alone' },
  },
} satisfies Landmark;
