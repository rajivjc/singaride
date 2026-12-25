/** Advertisements on the fronts of shopping centres and other blocks along busy streets. All of them are made up. */
import { POSTERS, facade } from '../../src/modules/buildings/facades.ts';
import type { Block } from './city.ts';
import type { Edge, Site } from './generic.ts';
import { hash, pick } from './look.ts';
import type { Paint } from './mesh.ts';
import { Face } from './relief.ts';

const SHEET = POSTERS.across * POSTERS.up;
const DESIGNS = SHEET * 2;
const SELLS = new Set(['mall', 'shopfront']);
const ACCENTS = ['oxblood', 'turquoise', 'blue', 'ochre', 'coral', 'green', 'mauve'] as const;
const FRAME: Paint = { facade: 'plain', colour: '#6f7476' };

function poster(face: Face, u0: number, u1: number, y0: number, y1: number, out: number, design: number, accent: number): void {
  const n = design % SHEET;
  const [s, t] = [(n % POSTERS.across) / POSTERS.across, Math.floor(n / POSTERS.across) / POSTERS.up];
  face.mesh.quad(
    face.at(u0, y0, out), face.at(u1, y0, out), face.at(u1, y1, out), face.at(u0, y1, out),
    { facade: design % DESIGNS < SHEET ? 'posters' : 'more-posters', colour: '#ffffff', accent: pick(ACCENTS, accent) },
    [s, t, s + 1 / POSTERS.across, t + 1 / POSTERS.up],
  );
}

/** Fills the poster cases of a wall in the `mall` pattern. No pair comes twice on one building. */
export function posterCases(block: Block, face: Face, bottom: number, top: number, edge: number): void {
  const { width, height } = facade('mall');
  const bays = Math.max(1, Math.round(face.length / width));
  const [across, up] = [face.length / bays / width, (top - bottom) / height];
  const h = hash(`${block.feature.id}cases`) + edge * 7;
  for (let bay = 0; bay < bays; bay++) {
    for (const [side, x] of [8.35, 10.15].entries()) {
      const k = bay * 2 + side;
      poster(face, (bay * width + x) * across, (bay * width + x + 1.5) * across, bottom + 0.8 * up, bottom + 3.8 * up, 0.03, h + k * 3 + Math.floor(k / DESIGNS), h + k * 2 + (bay % 3));
    }
  }
}

/** Hangs one to three tall banners on the front between two heights, in a group or spread out. */
export function banners(block: Block, site: Site, fronts: Edge[], from: number, to: number): void {
  const { look, feature } = block;
  const h = hash(`${feature.id}banner`);
  if (look.kind !== 'block' || look.banners === false || !look.street || !SELLS.has(look.street) || to - from < 5.5 || h % 5 === 0) return;
  const edge = [...fronts].sort((a, b) => b.length - a.length)[0];
  if (!edge || edge.length < 16) return;
  const face = new Face(site.mesh, [edge.a[0] + site.dx, edge.a[1] + site.dz], [edge.b[0] + site.dx, edge.b[1] + site.dz]);
  // Twice as tall as wide, as large as fits and no larger than real ones.
  const tall = Math.min(to - from - 1.2, 9);
  const wide = tall / 2;
  const n = Math.min(1 + (h >>> 5) % 3, Math.floor(edge.length / (wide * 2.4)));
  const y = from + Math.min((to - from - tall) / 2, 4);
  const group = (h >>> 8) % 2 === 0;
  for (let i = 0; i < n; i++) {
    const u = group ? edge.length / 2 + (i - (n - 1) / 2) * (wide + 0.35) : (edge.length * (i + 0.5)) / n;
    // A stair tower may stand near either end of the wall, see `dress`.
    if (Math.min(u, edge.length - u) < edge.length * 0.16 + 2.2 + wide / 2) continue;
    const no = ((h >>> 11) + i) % DESIGNS;
    face.block(u - wide / 2 - 0.1, u + wide / 2 + 0.1, y - 0.1, y + tall + 0.1, 0, 0.3, FRAME);
    poster(face, u - wide / 2, u + wide / 2, y, y + tall, 0.32, no, (h >>> 4) % ACCENTS.length + i * 2);
  }
}
