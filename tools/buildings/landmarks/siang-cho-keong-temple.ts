/**
 * Siang Cho Keong Temple at the south end of Amoy Street: a low temple with yellow walls, a dark
 * red canopy over its entrance, and dragons on a small swept roof.
 *
 * Looked at in one clear Wikimedia photo from the street and one of the entrance. The rest is estimated.
 */
import { Place, curvedRoof, lantern, tailDragon, type RoofStyle } from '../chinese.ts';
import { cutWall } from '../cutwall.ts';
import type { Site } from '../generic.ts';
import { Face } from '../relief.ts';
import type { P } from '../shape.ts';
import { lowest, post } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { ball, paint } from './kit.ts';

const [TILE, ID] = ['115_113', '12657df1'];
const YELLOW = paint('#d3a93c');
const RED = paint('#8c2a26');
const GREEN = paint('#2f6b4c');
const DARK = paint('#2b2422');
const STONE = paint('#a7a298');
const GOLD = paint('#c69a3c');
const ROOF: RoofStyle = { tiles: '#b5653b', ridge: '#8d9a8f', under: '#6a2a20', gable: '#c9a84e', edge: '#2f6b4c' };

/** The front on Amoy Street, left to right. */
const [A, B]: [P, P] = [[39.9, 38.8], [44.4, 30.6]];
const DEEP = 14.4;

function temple(site: Site): void {
  const { mesh, details } = site;
  const g = lowest(site, site.city.outline(TILE, ID));
  const f = new Face(mesh, A, B);
  const w = f.length;
  const tall = 3.7;
  // One wide dark opening across the front, with the altar's red and gold inside it.
  cutWall(f, g, [2.6, w], [0, tall], RED, [{ at: (w + 2.6) / 2, wide: w - 3.6, low: 0.15, high: 2.8, deep: 0.36, fill: DARK }], { out: -2 });
  f.block(2.6, w, g, g + tall, -DEEP, -2.4, YELLOW, true);
  f.block(0, w, g + tall, g + tall + 0.12, -DEEP, -2, STONE, true);
  const near = f.on(details);
  const middle = (w + 2.6) / 2;
  near.block(middle - 1.1, middle + 1.1, g + 0.3, g + 1.5, -2.35, -2.2, RED);
  near.block(middle - 0.9, middle + 0.9, g + 1.6, g + 2.5, -2.35, -2.25, GOLD);
  f.block(middle - 1.3, middle + 1.3, g + 2.95, g + 3.5, -2, -1.9, GOLD);
  near.flat(middle - 1.15, middle + 1.15, g + 3.05, g + 3.4, -1.88, RED);

  // The annexe on the left: yellow below, a green grille, and a green awning.
  f.block(0, 2.55, g, g + 3.1, -DEEP, 0, YELLOW, true);
  f.flat(0.25, 2.3, g + 1.1, g + 2.3, 0.02, DARK);
  for (let k = 0; k <= 9; k++) near.flat(0.25 + k * 0.22, 0.31 + k * 0.22, g + 1.1, g + 2.3, 0.05, GREEN);
  for (const y of [1.08, 1.7, 2.28]) near.flat(0.2, 2.35, g + y, g + y + 0.06, 0.06, GREEN);
  mesh.sheet([[f.at(-0.1, g + 2.5, 1.1), f.at(2.6, g + 2.5, 1.1)], [f.at(-0.1, g + 3.1, 0), f.at(2.6, g + 3.1, 0)]], GREEN, [1, 1], true);

  // The canopy on thin posts.
  mesh.sheet([[f.at(2.6, g + 2.85, 0.6), f.at(w + 0.1, g + 2.85, 0.6)], [f.at(2.6, g + 3.6, -2), f.at(w + 0.1, g + 3.6, -2)]], RED, [1, 1], true);
  f.block(2.6, w + 0.1, g + 2.5, g + 2.85, 0.54, 0.6, RED, true);
  for (const u of [2.75, w - 0.1]) { const [x, z] = f.spot(u, 0.1); post(site, x, z, g, 0.06, GREEN); mesh.turned(x, z, [[0.06, g], [0.06, g + 2.85]], 6, GREEN); }
  // The big urn for incense, and lanterns.
  const [ux, uz] = f.spot(middle, -0.7);
  mesh.turned(ux, uz, [[0.3, g], [0.18, g + 0.35], [0.42, g + 0.6], [0.45, g + 0.9], [0.5, g + 0.95], [0.1, g + 0.96]], 10, GOLD);
  for (const u of [middle - 1.6, middle + 1.6]) lantern(details, ...f.at(u, g + 3, -1), 0.28);

  // The front roof in three steps, the middle one highest, with dragons and flowers all along the ridges.
  const [x, z] = f.spot(middle - 0.5, -4.2);
  const at = new Place(x, z, g + tall + 0.15, f.ux, f.uz);
  curvedRoof(mesh, at, w - 1, 4.2, 1.1, 0.7, ROOF, 8);
  curvedRoof(mesh, at.moved(0, 0, 1.15), w * 0.5, 2.6, 0.9, 0.75, ROOF, 8);
  for (const s of [-1, 1]) {
    tailDragon(details, at.moved(s * 1.1, 0, 2.5), -s, 0.85);
    tailDragon(details, at.moved(s * 1.95, 0, 2.7), s, 0.6);
    tailDragon(details, at.moved(s * 3.4, 0, 1.75), -s, 0.7);
    tailDragon(details, at.moved(s * 2.8, 0.9, 0.9), s, 0.55);
  }
  for (let i = -7; i <= 7; i++) {
    const p = at.moved(i * 0.45, 0.12, Math.abs(i) < 5 ? 2.55 : 1.7);
    ball(details, [p.x, p.y, p.z], [0.16, 0.16, 0.12], paint(['#b8372c', '#d8a63a', '#2f7d8c', '#c9657a', '#3f8a55'][(i + 7) % 5]!), 0, 6);
  }
  const [bx, bz] = f.spot(w / 2, -10.6);
  curvedRoof(mesh, new Place(bx, bz, g + tall + 0.35, f.ux, f.uz), w - 0.8, 6, 1.5, 0.6, ROOF, 8);
}

export default {
  models: [{ name: 'Siang Cho Keong Temple', tile: TILE, build: temple }],
  corrections: { [ID]: { hide: true, why: 'Modelled by hand' } },
} satisfies Landmark;
