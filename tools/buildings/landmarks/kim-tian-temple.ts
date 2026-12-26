/**
 * Jin Lan Miao, the temple on Kim Tian Road, from street photos of 2022 and 2023:
 * two low white halls side by side under dark green tiles, with red eaves, a lower
 * roof along the street on red columns, and eight-sided windows in the end walls.
 * Its sizes come from the mapped outline and its heights are guesses.
 */
import { Place, curvedRoof, lantern, type RoofStyle } from '../chinese.ts';
import type { Block } from '../city.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { surveyed } from '../survey-walls.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';

const ID = 'af72cabd';
const ROOF: RoofStyle = { tiles: '#434f4c', ridge: '#4e5955', under: '#8f2a22', gable: '#e3ded0', edge: '#b0342a' };
const WALL = paint('#e3ddcf');
const RED = paint('#b0342a');
const DARK = paint('#4a4a45');
const TILES = paint(ROOF.tiles, 'tiles');

/** Eight-sided, with a red frame. */
function window(site: Site, wall: Place, u: number): void {
  const ring = (r: number, out: number): V3[] => Array.from({ length: 9 }, (_, i) => wall.at(u + Math.cos((i + 0.5) * Math.PI / 4) * r, out, 1.7 + Math.sin((i + 0.5) * Math.PI / 4) * r));
  site.details.sheet([ring(0.75, 0.04), ring(0, 0.04)], DARK, [1, 1], true);
  site.details.tube(ring(0.78, 0.06), 0.08, 4, RED);
}

function temple(block: Block, site: Site): void {
  const { mesh, details } = site;
  const [a, b, c] = block.ring as [[number, number], [number, number], [number, number]];
  const [long, deep] = [Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(c[0] - b[0], c[1] - b[1])];
  // The first side of the outline faces the street.
  const at = new Place((a[0] + c[0]) / 2 + site.dx, (a[1] + c[1]) / 2 + site.dz, block.ground, b[0] - a[0], b[1] - a[1]);
  const front = at.p(0, 1)[0] * 0.42 - at.p(0, 1)[1] * 0.9 > at.p(0, 0)[0] * 0.42 - at.p(0, 0)[1] * 0.9 ? at : new Place(at.x, at.z, at.y, -at.ux, -at.uz);

  mesh.walls(front.ring(long, deep), front.y, front.y + 4.2, WALL);
  for (const s of [-1, 1]) {
    const u = (s * long) / 4;
    const hall = front.moved(u, -1.2, 4.2);
    curvedRoof(mesh, hall, long / 2 - 0.2, deep + 0.4, 3, 0.5, ROOF);
    // Doors, half open, between two columns.
    const face = front.moved(u, deep / 2);
    face.box(mesh, 0, 0.04, 3.4, 0.1, 0, 2.7, RED);
    for (const d of [-0.8, 0.8]) face.patch(details, d - 0.65, d + 0.65, 0.1, 2.5, 0.11, paint('#5b2019'));
    for (const d of [-4.4, 4.4]) window(site, face, d);
    // The lower roof along the street.
    const [low, high] = [2.95, 3.95];
    const half = long / 4 - 0.3;
    const edge = (v: number, h: number): V3[] => [face.at(-half, v, h), face.at(half, v, h)];
    for (const under of [false, true]) {
      const rows = [edge(1.7, low), edge(0, high)];
      mesh.sheet(under ? rows.map((r) => [...r].reverse()) : rows, under ? paint(ROOF.under) : TILES, [5, 1], false);
    }
    face.box(mesh, 0, 1.68, half * 2, 0.08, low - 0.2, low + 0.04, RED);
    for (const d of [-half + 0.2, -half / 3, half / 3, half - 0.2]) face.column(mesh, d, 1.5, 0, low, 0.13, RED);
    for (const d of [-2.2, 0, 2.2]) lantern(details, ...face.at(d, 1.2, low - 0.05), 0.24);
  }
  for (const s of [-1, 1]) {
    const end = new Place(...front.p((s * long) / 2, 0), front.y, s * front.uz, -s * front.ux);
    for (const u of [-4.5, 0, 4.5]) window(site, end, u);
  }
}

export default {
  draw(block, site) {
    if (!block.feature.id.startsWith(ID)) return false;
    surveyed(block, site); // the red railing along the street, from the survey
    temple(block, site);
    return true;
  },
} satisfies Landmark;
