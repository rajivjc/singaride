/**
 * Ying Fo Fui Kun at Telok Ayer Street and Cross Street: a clan house with a deep porch between
 * white end walls, two tall granite columns under a tiled roof, and a white arch hung between them.
 *
 * Looked at in Wikimedia photos of the front and the corner. The back and heights are estimates.
 * The name on the arch is left out.
 */
import { lantern } from '../chinese.ts';
import { cutWall } from '../cutwall.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { Face } from '../relief.ts';
import type { P } from '../shape.ts';
import { lowest, post } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { LEAVES, ball, paint } from './kit.ts';

const [TILE, ID] = ['115_114', '94ca8db3'];
const WHITE = paint('#d6d4cb');
const GREY = paint('#8e8d88');
const GRANITE = paint('#a5a199');
const TILES = paint('#b0694a', 'tiles');
const TIMBER = paint('#4b2f26');
const DARK = paint('#2c2b2b');
const RED = paint('#8f2320');
const GOLD = paint('#b8923f');

const [A, B]: [P, P] = [[248.7, 11.8], [255.8, 2.4]];
const DEEP = 23;
const PORCH = 3.6;
const EAVES = 7.4;

/** One tiled roof with its ridge along the front, from d0 back to d1. */
function roof(f: Face, g: number, y: number, d0: number, d1: number, rise: number): void {
  const w = f.length;
  const m = (d0 + d1) / 2;
  f.mesh.panel(f.at(-0.1, g + y, d0), f.at(w + 0.1, g + y, d0), f.at(w + 0.1, g + y + rise, m), f.at(-0.1, g + y + rise, m), TILES);
  f.mesh.panel(f.at(w + 0.1, g + y, d1), f.at(-0.1, g + y, d1), f.at(-0.1, g + y + rise, m), f.at(w + 0.1, g + y + rise, m), TILES);
  // What shows from under the eaves.
  f.mesh.sheet([[f.at(0, g + y - 0.3, d0 - 0.1), f.at(w, g + y - 0.3, d0 - 0.1)], [f.at(0, g + y + rise - 0.3, m), f.at(w, g + y + rise - 0.3, m)], [f.at(0, g + y - 0.3, d1), f.at(w, g + y - 0.3, d1)]], TIMBER, [1, 1], true);
  f.block(-0.1, w + 0.1, g + y + rise - 0.1, g + y + rise + 0.3, m - 0.2, m + 0.2, WHITE, true);
  f.block(-0.1, w + 0.1, g + y - 0.16, g + y - 0.01, d0 - 0.1, d0, TIMBER, true);
  // The end walls follow the slope and stand a little above the tiles.
  for (const u of [-0.12, w - 0.14]) {
    const line: P[] = [[d0 - 0.5, 0.12], [m, rise + 0.4], [d1, 0.12]];
    const row = (du: number, up: boolean): V3[] => line.map(([d, h]) => f.at(u + du, up ? g + y + h : g + y - 0.6, d));
    for (const du of [0, 0.26]) f.mesh.sheet([row(du, false), row(du, true)], WHITE, [1, 1], true);
    f.mesh.sheet([row(0, true), row(0.26, true)], WHITE, [1, 1], true);
  }
}

function clanHouse(site: Site): void {
  const { mesh, details } = site;
  const g = lowest(site, site.city.outline(TILE, ID));
  const f = new Face(mesh, A, B);
  const w = f.length;
  const mid = w / 2;

  // The front wall at the back of the porch: a granite doorway and four dark windows.
  const window = (at: number, low: number, high: number) => ({ at, wide: 1.1, low, high, deep: 0.25, fill: DARK });
  cutWall(f, g, [0.4, w - 0.4], [0, EAVES + 1.65], GREY, [
    { at: mid, wide: 1.8, low: 0.25, high: 3, deep: 0.33, fill: RED },
    ...[1.6, w - 1.6].flatMap((u) => [window(u, 1.3, 2.9), window(u, 4.9, 6.3)]),
  ], { out: -PORCH });
  const near = f.on(details);
  for (const s of [-1, 1]) f.block(mid + s * 1.06 - 0.17, mid + s * 1.06 + 0.17, g, g + 3.1, -PORCH, -PORCH + 0.1, GRANITE);
  f.block(mid - 1.3, mid + 1.3, g + 3.1, g + 3.4, -PORCH, -PORCH + 0.12, GRANITE);
  f.block(mid - 1, mid + 1, g + 3.6, g + 4.35, -PORCH, -PORCH + 0.1, GOLD);
  near.flat(mid - 0.02, mid + 0.02, g + 0.25, g + 3, -PORCH - 0.31, DARK);
  f.block(0.4, w - 0.4, g + 4.05, g + 4.2, -PORCH, -PORCH + 0.06, WHITE);
  f.block(0.4, w - 0.4, g, g + 0.2, -PORCH, 0.3, GRANITE);
  f.block(0.3, w - 0.3, g, g + EAVES - 0.4, -DEEP, -PORCH - 0.36, GREY, true);

  // White end walls that reach out past the porch, with a grey pier at the front of each.
  for (const u of [0, w - 0.45]) {
    f.block(u, u + 0.45, g, g + EAVES - 0.1, -DEEP, 0, WHITE, true);
    f.block(u - 0.06, u + 0.5, g, g + EAVES - 0.1, 0, 0.16, GREY);
  }

  // Two tall granite columns with a beam and dark rafters above.
  const columns = [mid - 2.5, mid + 2.5];
  for (const u of columns) {
    const [x, z] = f.spot(u, -0.35);
    post(site, x, z, g, 0.36, GRANITE);
    mesh.turned(x, z, [[0.52, g], [0.52, g + 0.25], [0.4, g + 0.4], [0.35, g + EAVES - 0.9], [0.5, g + EAVES - 0.75], [0.5, g + EAVES - 0.6]], 14, GRANITE);
    f.block(u - 0.14, u + 0.14, g + EAVES - 0.6, g + EAVES - 0.2, -PORCH, 0.5, TIMBER);
    near.block(u - 0.2, u + 0.2, g + EAVES - 0.95, g + EAVES - 0.6, 0.05, 0.4, GOLD);
    lantern(details, ...f.at(u + (u < mid ? 0.95 : -0.95), g + EAVES - 0.7, -1.2), 0.32);
  }
  f.block(0.45, w - 0.45, g + EAVES - 0.6, g + EAVES - 0.3, -0.5, -0.2, TIMBER, true);
  for (let u = 0.7; u < w - 0.5; u += 0.45) near.block(u - 0.05, u + 0.05, g + EAVES - 0.2, g + EAVES - 0.08, -PORCH, 0.75, TIMBER);

  // The white arch between the columns.
  const arc = (r: number, d: number): V3[] => Array.from({ length: 17 }, (_, i) => {
    const t = (i / 16) * 2 - 1;
    return f.at(mid + t * 2.2, g + 4.15 + r + (1 - t * t) * 1.35, d);
  });
  for (const d of [-0.42, -0.28]) mesh.sheet([arc(0, d), arc(0.85, d)], WHITE, [1, 1], true);
  for (const r of [0, 0.85]) mesh.sheet([arc(r, -0.42), arc(r, -0.28)], WHITE, [1, 1], true);
  details.sheet([arc(0.77, -0.27), arc(0.81, -0.27)], DARK, [1, 1], true);

  // A clipped hedge along the pavement, open in front of the door.
  for (const [u0, u1] of [[0.2, mid - 1.4], [mid + 1.4, w - 0.2]] as const) f.block(u0, u1, g, g + 0.8, 1.6, 2.4, LEAVES, true);

  // Stone lions beside the door.
  for (const s of [-1, 1]) {
    const [x, , z] = f.at(mid + s * 1.9, g, -1.7);
    mesh.box(x, z, f.ux, f.uz, 0.5, 0.7, g + 0.2, g + 0.75, GRANITE);
    ball(details, [x, g + 1.05, z], [0.2, 0.32, 0.26], GRANITE, 0, 8);
    ball(details, [x + f.nx * 0.16, g + 1.4, z + f.nz * 0.16], [0.2, 0.2, 0.2], GRANITE, 0, 8);
  }

  roof(f, g, EAVES, 0.9, -8.6, 2.3);
  roof(f, g, EAVES - 0.5, -9, -DEEP, 2.6);
}

export default {
  models: [{ name: 'Ying Fo Fui Kun', tile: TILE, build: clanHouse }],
  // The outline stays on the map, so that the shophouses beside it keep their party walls and put no back stairs here.
  draw: (block) => block.owner.id.startsWith(ID),
} satisfies Landmark;
