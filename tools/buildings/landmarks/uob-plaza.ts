/** UOB Plaza: two towers of squares and octagons turned against each other, over an open plaza. */
import type { Site } from '../generic.ts';
import type { Paint } from '../mesh.ts';
import { centroid, circle, inset, orient, type P, type Ring } from '../shape.ts';
import { ROOF, belt, fins, hull, lobby, lowest, roof } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { DARK, LEAVES, mast, paint } from './kit.ts';

const STONE: Paint = paint('#c9ccca', 'granite', 'aluminium', 17);
const EDGE = paint('#d3d5d2');

/** One stage of a tower: an outline with a pale band around its top. */
function stage(site: Site, points: P[], ground: number, from: number, to: number): Ring {
  const ring = hull(points);
  const { mesh } = site;
  mesh.walls(ring, ground + from, ground + to - 1.6, STONE);
  mesh.walls(ring, ground + to - 1.6, ground + to, EDGE);
  belt(mesh, ring, ground + to - 0.7, 0.7, 0.3, EDGE);
  mesh.floor(ring, ground + to, ROOF);
  fins(site.details, ring, ground + from, ground + to - 1.6, 1.5, 0.22, EDGE, 0.2);
  return ring;
}

function one(site: Site): void {
  const { mesh } = site;
  const star = [[172, 203], [174, 206], [191, 207], [193, 205], [202, 198], [205, 196], [206, 179], [204, 176], [196, 167], [194, 164], [177, 163], [175, 165], [166, 173], [163, 175], [162, 192], [164, 194]] as P[];
  const square = [[202, 170], [169, 167], [166, 200], [199, 203]] as P[];
  const ground = lowest(site, hull(star));
  const foot = lobby(site, hull(star), { height: 14, back: 3.2, stone: '#b9b2a4', gap: 11, radius: 0.9, square: true, column: EDGE, doors: 3 }) - ground;
  stage(site, square, ground, foot, 226);
  stage(site, star, ground, foot, 190);
  stage(site, [[181, 207], [189, 203], [161, 184], [168, 177], [184, 163], [192, 169], [207, 187], [200, 194]], ground, 190, 255);
  // The head is one octagon, nearly as wide as the squares below it, with its top edge cut back.
  const head = stage(site, [[199, 172], [171, 169], [169, 197], [197, 200], [182, 204], [164, 183], [185, 166], [203, 187]], ground, 226, 273);
  const cap = inset(head, 2.6);
  mesh.walls(cap, ground + 273, ground + 279, STONE);
  roof(mesh, cap, ground + 279, EDGE, { parapet: 1.4, plant: 3, shrink: 4 });
  mast(mesh, 184, 185, ground + 283, 9, 0.3, DARK);
}

function two(site: Site): void {
  const { mesh } = site;
  const base = [[45, 174], [38, 172], [25, 178], [18, 183], [17, 196], [27, 208], [34, 210], [41, 210], [53, 200], [54, 186]] as P[];
  const ground = lowest(site, hull(base));
  const foot = lobby(site, hull(base), { height: 14, back: 3, stone: '#b9b2a4', gap: 10, radius: 0.8, square: true, column: EDGE }) - ground;
  stage(site, base, ground, foot, 128);
  stage(site, [[34, 210], [54, 193], [37, 172], [17, 189]], ground, 128, 140);
  stage(site, [[46, 204], [48, 180], [25, 178], [23, 201]], ground, 128, 148);
  const top = stage(site, [[34, 205], [50, 192], [36, 176], [20, 189]], ground, 140, 162);
  roof(mesh, inset(top, 3), ground + 162, EDGE, { parapet: 3, plant: 5, shrink: 4 });
}

/** The banking hall hangs over a plaza that people walk through to reach the river. */
function hall(site: Site): void {
  const { mesh, details } = site;
  const ring = site.city.outline('116_116', 'a6cab6d6');
  const y = lowest(site, ring);
  const under = y + 15;
  mesh.walls(ring, under, y + 31.6, STONE);
  mesh.floor(ring, under, paint('#9c9a92', 'metal'), [], true);
  // Granite underfoot, with long benches round square planters.
  mesh.floor(ring, y + 0.12, paint('#b5b1a8', 'roof'));
  for (const [x, z] of [[238, 184], [234, 203]] as P[]) {
    mesh.box(x, z, 0.996, 0.09, 6.4, 2.6, y, y + 0.5, paint('#8f9391'), paint('#7a5a3c', 'plain'));
    mesh.box(x, z, 0.996, 0.09, 4.6, 1.1, y + 0.5, y + 0.8, paint('#8f9391'), paint('#5a4a3a'));
    details.box(x, z, 0.996, 0.09, 4.3, 0.9, y + 0.8, y + 1.5, LEAVES);
  }
  belt(mesh, ring, under, 1.4, 0.35, EDGE);
  belt(mesh, ring, y + 30.4, 1.2, 0.35, EDGE);
  roof(mesh, ring, y + 31.6, EDGE, { parapet: 1.4, plant: 0 });
  const garden = inset(ring, 5);
  mesh.prism(garden, y + 31.6, y + 33, paint('#4f7a3c', 'planting', 'planting'));
  for (const [x, z] of [[218, 176], [262, 180], [215, 209], [258, 214]] as P[]) {
    mesh.box(x, z, 0.996, 0.09, 3.2, 3.2, y, under, paint('#bfc2c0', 'plain'));
    details.box(x, z, 0.996, 0.09, 3.5, 3.5, y, y + 0.5, DARK);
  }
  // Lamps set into the underside.
  const [cx, cz] = centroid(ring);
  for (let i = -3; i <= 3; i++) {
    for (let j = -2; j <= 2; j++) details.floor(orient(circle(cx + i * 7, cz + j * 7 + i * 0.7, 0.6, 8)), under - 0.03, paint('#f2e3bd'), [], true);
  }
}

export default {
  models: [
    { name: 'UOB Plaza One', tile: '116_116', build: one },
    { name: 'UOB Plaza Two', tile: '117_116', build: two },
    { name: 'UOB Plaza podium', tile: '116_116', build: hall },
  ],
  corrections: {
    '43d2ac74': { hide: true, why: 'UOB Plaza One is modelled by hand' },
    '3b787d97': { hide: true, why: 'UOB Plaza Two is modelled by hand' },
    a6cab6d6: { hide: true, why: 'The UOB Plaza podium is raised over an open plaza' },
    '1d73873e': { height: 5.4, look: { kind: 'block', wall: 'curtain', street: null, colour: '#8ea2ab', accent: 'aluminium', roof: 'flat' }, why: 'The glass lift lobby under the UOB Plaza podium. The map guesses 15 m' },
    bd925034: { height: 31, look: { kind: 'block', wall: 'granite', street: 'lobby', colour: '#c9ccca', accent: 'aluminium' }, why: 'Foot of UOB Plaza Two. The map guesses 179 m from the tower' },
  },
} satisfies Landmark;
