/**
 * Buddha Tooth Relic Temple: red timber, cream walls and green slatted windows in
 * storeys that each have their own eaves. Its front and back halls carry a pavilion
 * at both corners. A gate on South Bridge Road stands between a bell tower and a
 * drum tower.
 */
import { Place, balcony, curvedRoof, hall, lantern, skirt, type HallStyle, type RoofStyle } from '../chinese.ts';
import type { Site } from '../generic.ts';
import { centroid, circle, inset } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';

const [TILE, ID] = ['114_114', '2364a22c'];
const ROOF: RoofStyle = { tiles: '#625c55', ridge: '#857c6e', under: '#74291f', gable: '#d9ccb2', edge: '#c4b182' };
const TIMBER: HallStyle = { wall: '#ddd3bd', timber: '#76302a', panel: '#3b5a49', lattice: '#93a28c', louvre: true };
const LEDGE = '#dcd6c6';
const GRANITE = paint('#c9c4b8');
const GOLD = paint('#c79a3c');
const FLAGS = ['#6d4a94', '#ddd8cc', '#b8342a', '#d9b23c', '#4d8f4a'];

/** A square room on a roof under one low roof that rises to a gold bud. */
function pavilion({ mesh, details }: Site, at: Place, size: number, tall: number): void {
  const ring = at.ring(size, size);
  hall(mesh, details, ring, at.y, at.y + tall, TIMBER, size);
  skirt(mesh, ring, at.y + tall - 0.35, 2, 2.1, 1, ROOF, size / 2 - 0.05);
  const y = at.y + tall + 1.6;
  mesh.turned(at.x, at.z, [[0.4, y], [0.22, y + 0.35], [0.42, y + 0.7], [0.3, y + 1.05], [0.06, y + 1.3], [0, y + 1.8]], 8, GOLD);
}

function buddhaTooth(site: Site): void {
  const { mesh, details, city } = site;
  const body = city.outline(TILE, ID, 4);
  const y = groundAt(site, 35, 118);
  mesh.prism(inset(body, -0.7), y - 0.3, y + 0.6, GRANITE);
  // How far in, floor, top, and whether a balcony runs round it.
  const storeys = [[0, 0.6, 4.6, false], [0.5, 4.9, 8.6, false], [0.9, 9.4, 13.4, true], [1.1, 14.9, 18.8, true]] as const;
  for (const [i, [step, low, high, ledge]] of storeys.entries()) {
    const ring = inset(body, step);
    hall(mesh, details, ring, y + low, y + high, TIMBER, 3.7);
    mesh.floor(ring, y + high + 0.3, GRANITE);
    skirt(mesh, ring, y + high - 0.5, i === 0 ? 1.4 : 2, 1.2, 0.95, ROOF, 0.6);
    if (ledge) {
      mesh.walls(ring, y + storeys[i - 1]![2], y + low, paint(TIMBER.timber));
      balcony(mesh, details, ring, y + low, 0.75, LEDGE, TIMBER.timber);
    }
  }
  const front = new Place(47.75, 123.45, y + 19.2, 12.9, -23.9);
  const back = new Place(15.05, 105.1, y + 19.2, 12.3, -22.3);
  for (const [hallAt, long] of [[front, 25], [back, 23.4]] as const) for (const s of [-1, 1]) pavilion(site, hallAt.moved(s * (long / 2 - 4.4), 0), 5.4, 3);
  // A long low roof between the two halls, broken by the garden and its prayer wheel.
  const link = new Place(31.4, 114.3, y + 19, 32.7, 18.35);
  for (const s of [-1, 1]) curvedRoof(mesh, link.moved(s * 10, 0), 7.5, 13, 2, 0.15, ROOF, 6);
  const [px, pz] = centroid(city.outline(TILE, ID, 5));
  pavilion(site, new Place(px, pz, y + 19.1, link.ux, link.uz), 5, 2.6);

  // Bell tower and drum tower: a closed room over a white balcony, with a lower wall back to the hall.
  for (const [part, wing] of [[0, 1], [2, 3]] as const) {
    const [cx, cz] = centroid(city.outline(TILE, ID, part));
    const tower = new Place(cx, cz, y, front.ux, front.uz);
    mesh.prism(tower.ring(6.6, 6.6), y - 0.3, y + 0.5, GRANITE);
    mesh.walls(tower.ring(5.6, 5.6), y + 0.5, y + 4.2, paint(TIMBER.wall));
    for (const u of [-2.8, 2.8]) for (const v of [-2.8, 2.8]) tower.column(mesh, u, v, 0.5, 4.2, 0.24, paint(TIMBER.timber));
    skirt(mesh, tower.ring(5.6, 5.6), y + 3.8, 1.3, 0.9, 0.7, ROOF, 0.5);
    balcony(mesh, details, tower.ring(4.9, 4.9), y + 5.4, 0.7, LEDGE, TIMBER.timber);
    hall(mesh, details, tower.ring(4.6, 4.6), y + 5.4, y + 8.2, TIMBER, 4.6);
    skirt(mesh, tower.ring(4.6, 4.6), y + 7.9, 1.7, 1.5, 0.9, ROOF, 0.9);
    // Its upper roof has a small gable on the road side.
    curvedRoof(mesh, tower.moved(0, 0, 9.3), 3.6, 3.4, 1.3, 0.4, { ...ROOF, gable: TIMBER.timber }, 6);
    const low = city.outline(TILE, ID, wing);
    mesh.walls(low, y, y + 3.4, paint(TIMBER.wall));
    skirt(mesh, low, y + 3.2, 0.7, 1, 0.3, ROOF, 1.2);
  }

  // The gate, with three pairs of red doors studded with gold.
  const gate = new Place(60.05, 129.4, y, front.ux, front.uz);
  const facing = gate.p(0, 1);
  const outwards = Math.hypot(facing[0] - 31, facing[1] - 114) > Math.hypot(gate.x - 31, gate.z - 114) ? 1 : -1;
  mesh.prism(gate.ring(10.6, 6), y - 0.3, y + 0.45, GRANITE);
  for (let i = 0; i < 2; i++) gate.box(mesh, 0, outwards * (3.2 + i * 0.4), 8, 0.42, 0, 0.3 - i * 0.15, GRANITE);
  hall(mesh, details, gate.ring(9.6, 3.4), y + 0.45, y + 5, { ...TIMBER, panel: '#33211c', lattice: '#a8803a', louvre: false }, 3.2, () => true);
  curvedRoof(mesh, gate.moved(0, 0, 4.9), 11.8, 6.2, 2.5, 0.9, ROOF);
  // Gold fish tails curl up at the ends of the ridge.
  for (const s of [-1, 1]) details.tube([[0, 0], [0.12, 0.45], [-0.1, 0.9], [-0.55, 1.15]].map(([u, h]) => gate.at(s * (5.1 + u!), 0, 7.9 + h!)), (t) => 0.34 - t * 0.24, 6, GOLD);
  // Flags in the five Buddhist colours, strung across the front.
  for (let i = 0; i < 15; i++) gate.patch(details, -4.5 + i * 0.6, -3.9 + i * 0.6, 3.15, 4.05, outwards * 2.02, paint(FLAGS[i % 5]!));
  gate.box(details, 0, outwards * 1.95, 3, 0.14, 4, 4.7, paint('#24302c'), GOLD);
  for (const u of [-4.9, -3.4, 3.4, 4.9]) {
    const [x, z] = gate.p(u, outwards * 2.5);
    lantern(details, x, y + 4.7, z, 0.36);
  }
  // Stone lions on plinths either side of the steps.
  for (const u of [-5.6, 5.6]) lion(site, gate.moved(u, outwards * 3.4), outwards);
}

function lion({ mesh, details }: Site, at: Place, facing: number): void {
  const stone = paint('#a9a69c');
  at.box(mesh, 0, 0, 0.9, 1.3, 0, 0.9, GRANITE);
  at.box(details, 0, -facing * 0.15, 0.55, 0.7, 0.9, 1.5, stone);
  at.box(details, 0, facing * 0.25, 0.5, 0.3, 0.9, 1.7, stone);
  const [x, z] = at.p(0, facing * 0.25);
  details.turned(x, z, [[0.2, at.y + 1.6], [0.36, at.y + 1.8], [0.34, at.y + 2.1], [0.12, at.y + 2.3], [0, at.y + 2.3]], 8, stone);
  details.prism(circle(...at.p(0, facing * 0.55), 0.14, 6), at.y + 1.75, at.y + 1.98, stone);
}

export default {
  models: [{ name: 'Buddha Tooth Relic Temple', tile: TILE, build: buddhaTooth }],
  corrections: { [ID]: { hide: true, why: 'Buddha Tooth Relic Temple is modelled by hand' } },
} satisfies Landmark;
