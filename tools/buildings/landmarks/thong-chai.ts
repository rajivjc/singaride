/** The old Thong Chai Medical Institution on Eu Tong Sen Street: three low halls one behind another, with small yards between them. */
import { Place, curvedRoof, tailDragon, type RoofStyle } from '../chinese.ts';
import type { Site } from '../generic.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';

const WHITE = paint('#e9e8e4');
const GREY = paint('#8d8a84');
const WOOD = paint('#3b2a24');
const GOLD = paint('#c29a45');
const BOARD = paint('#2a221f');
const FOOT = paint('#a9a59c');
const ROOF: RoofStyle = { tiles: '#474a4c', ridge: '#3a3d40', under: '#4a3930', gable: '#e9e8e4', edge: '#37302c' };

const EAVES = 5.4;
/** How far back each hall begins, and how deep it is. The rest is guessed from the length of the plot. */
const HALLS: P[] = [[0, 15], [21, 15], [42, 14]];

function thongChai(site: Site): void {
  const { mesh, details } = site;
  const ring = site.city.outline('114_117', '88f27c6e');
  // The front is the short side towards Eu Tong Sen Street, at the south-east end.
  const east = [...ring].sort((p, q) => q[0] + q[1] - p[0] - p[1]);
  const [a, b] = east.slice(0, 2).sort((p, q) => q[1] - p[1]) as [P, P];
  const far = east.at(-1)!;
  const wide = Math.hypot(b[0] - a[0], b[1] - a[1]) - 2.6;
  const [mx, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  // `Place` has its front to the left of u, which has to point away from the far end.
  const [ux, uz] = [b[0] - a[0], b[1] - a[1]];
  const outward = (mx - far[0]) * -uz + (mz - far[1]) * ux > 0 ? 1 : -1;
  // Set in a little, to keep clear of the footpaths round the corner.
  const spot = new Place(mx, mz, groundAt(site, mx, mz), ux * outward, uz * outward).moved(0, -1);

  HALLS.forEach(([from, deep], i) => {
    const porch = i ? 0 : 2.6;
    const middle = -(from + deep / 2);
    spot.box(mesh, 0, -(from + porch + (deep - porch) / 2), wide, deep - porch, -0.3, EAVES + 0.2, WHITE);
    curvedRoof(mesh, spot.moved(0, middle, EAVES), wide + 0.2, deep + 0.8, 3.1, 0.25, { ...ROOF, level: true });
  });
  // Lower walls close the yards, so the sides read as one long wall.
  for (const [i, [from, deep]] of HALLS.slice(0, -1).entries()) {
    const start = from + deep;
    const gap = HALLS[i + 1]![0] - start;
    for (const s of [-1, 1]) spot.box(mesh, s * (wide / 2 - 0.2), -(start + gap / 2), 0.4, gap, -0.3, 3.8, WHITE);
  }

  // The front: white wings at both ends of a porch, two stone columns, the door and its gold board.
  const wing = wide * 0.2;
  for (const s of [-1, 1]) {
    spot.box(mesh, s * (wide / 2 - wing / 2), -1.3, wing, 2.6, -0.3, EAVES + 0.2, WHITE);
    spot.box(mesh, s * wide * 0.13, -0.5, 0.42, 0.42, 0, EAVES, GREY);
    spot.box(mesh, s * wide * 0.13, -0.5, 0.75, 0.75, 0, 0.5, FOOT);
    spot.box(details, s * wide * 0.2, -2.55, 0.9, 0.12, 1.9, 2.8, WOOD);
  }
  spot.box(mesh, 0, -2.5, 2.9, 0.24, 0, 3.4, GREY);
  spot.box(mesh, 0, -2.45, 2.2, 0.28, 0.1, 3.1, WOOD);
  spot.box(mesh, 0, -2.4, 2.9, 0.3, 3.6, 4.6, BOARD);
  spot.box(details, 0, -2.4, 2.7, 0.36, 3.7, 4.5, GOLD);
  spot.box(mesh, 0, -0.5, wide * 0.6, 0.3, EAVES - 0.6, EAVES - 0.25, WOOD);
  // The ceiling of the porch.
  spot.box(mesh, 0, -1.3, wide * 0.62, 2.6, EAVES, EAVES + 0.15, WOOD);
  const top = spot.moved(0, -HALLS[0]![1] / 2, EAVES + 3.3);
  // Stepped gable ends in gold and a carved band along the ridge.
  top.box(details, 0, 0, wide * 0.78, 0.3, 0.2, 1.1, paint('#4f5a52'));
  for (const s of [-1, 1]) tailDragon(details, top.moved(s * wide * 0.43, 0, 0.3), -s, 0.9);
}

export default {
  corrections: { '88f27c6e': { hide: true, why: 'The old Thong Chai Medical Institution is modelled by hand. The map gives its low halls 35 m' } },
  models: [{ name: 'Old Thong Chai Medical Institution', tile: '114_117', build: thongChai }],
} satisfies Landmark;
