/**
 * The top of Mount Faber: the cable car station with its restaurants, and the low shops
 * with cream walls and red tiles beside the plaza of red brick. The shops follow photos.
 * Guessed: the station and the restaurants, from their outlines and from the cable's height.
 */
import type { Site } from '../generic.ts';
import type { P, Ring } from '../shape.ts';
import { inset, orient, tidy } from '../shape.ts';
import { lowest, sides, spot } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { DARK, LEAVES, STEEL, paint } from './kit.ts';
import { slab, streetBy } from './marina-kit.ts';
import { driveways } from './orchard-kit.ts';
import { DECK, PAVING, canopy, shops } from './sentosa-kit.ts';
import { shellRoof } from './sentosa-imbiah.ts';

const TILE = '103_110';
const PEAK = '5755da28';
const WHITE = paint('#d9d9d3');
const GLASS = paint('#5d757b', 'curtain', 'aluminium', 23);

/** Where the cabins come in, at the south end of the building. */
const HALL: Ring = orient([[65.6, 219.5], [97, 218.4], [94.7, 236.6], [92.7, 252], [73.6, 249.5], [75.5, 234.6], [63.8, 233.2]]);

/** Two floors of glass under thin white roofs that reach far out over the terraces. */
function restaurants(site: Site): void {
  const { mesh, details } = site;
  const ring: Ring = orient([[62.2, 202.8], [98.4, 207.4], [96.9, 218.4], [65.6, 219.5], [60.1, 218.8]]);
  const y = lowest(site, ring);
  shops(site, [...ring, ring[0]!], y, y + 4, 'faber/hall', { rooms: ['cafe', 'lounge', 'lobby'], bay: 5, stone: '#cfc7b4', drives: driveways(site, ring, y) });
  const deck = inset(ring, -1.6);
  mesh.prism(deck, y + 4, y + 4.45, WHITE, DECK, true);
  for (const s of sides(deck)) {
    slab(details, s, 0, s.length, y + 5.45, y + 5.52, -0.12, -0.05, STEEL);
    for (let u = 0.2; u < s.length; u += 1.2) slab(details, s, u, u + 0.05, y + 4.45, y + 5.5, -0.11, -0.06, STEEL);
    slab(details, s, 0.4, s.length - 0.4, y + 4.45, y + 5, -0.7, -0.2, LEAVES);
  }
  const upper = inset(ring, 2.4);
  mesh.walls(upper, y + 4.45, y + 8, GLASS);
  const cover = inset(ring, -1.2);
  mesh.prism(cover, y + 8, y + 8.35, WHITE, PAVING, true);
  for (const s of sides(cover)) for (const u of [0.6, s.length - 0.6]) {
    const [x, z] = spot(s, u, -0.7);
    mesh.turned(x, z, [[0.11, y + 4.4], [0.11, y + 8.05]], 7, DARK);
  }
}

/** The dining terrace that looks over the harbour, under a row of white shades. */
function terrace(site: Site): void {
  const outline = tidy(site.city.outline(TILE, PEAK), 0.4);
  const y = lowest(site, [[125, 240]]);
  const [from, to]: [P, P] = [[104, 235.5], [140, 243.5]];
  for (let i = 0; i < 5; i++) {
    const at = (t: number): P => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
    const [x, z] = at((i + 0.5) / 5);
    if (streetBy(site, [x, z], 2)) continue;
    const ring: Ring = [[-3.2, -3.4], [3.2, -3.4], [3.2, 3.4], [-3.2, 3.4]].map(([u, v]): P => [x + u! * 0.97 - v! * 0.24, z + u! * 0.24 + v! * 0.97]);
    canopy(site, ring, y + 3.1, 0.12, WHITE, inset(orient(ring), 0.4), y, DARK, 0.06);
    // Two tables with benches in the shade.
    for (const k of [-1.5, 1.5]) {
      const [a, b] = [x + k * 0.97, z + k * 0.24];
      site.mesh.box(a, b, 0.24, -0.97, 2, 0.8, y + 0.68, y + 0.75, DECK, DECK, true);
      site.mesh.box(a, b, 0.24, -0.97, 1.4, 0.1, y - 0.1, y + 0.7, DARK);
      site.blockers.circles.push([a, b, 0.7, y - 0.5, y + 0.8]);
    }
  }
  // A planted edge along the drop.
  for (const s of sides(outline)) {
    if (s.a[0] < 98 && s.b[0] < 98) continue;
    for (let u = 0.6; u + 2.4 < s.length; u += 3) if (!streetBy(site, spot(s, u + 1.1, -0.5), 1.4)) {
      slab(site.mesh, s, u, u + 2.4, y - 0.1, y + 0.55, -0.9, -0.2, paint('#a99f8c', 'granite', 'white', 3));
      slab(site.details, s, u + 0.1, u + 2.3, y + 0.5, y + 1.05, -0.85, -0.25, LEAVES);
    }
  }
}

const why = 'Photos of the hilltop: low houses with cream walls and red tiles';
const shop = (id: string, height: number): [string, NonNullable<Landmark['corrections']>[string]] =>
  [id, { height, look: { kind: 'block', wall: 'punched', colour: '#d6c7a4', accent: 'white', street: null, roof: 'hip', roofColour: '#a9523c', banners: false }, why }];
export default {
  models: [
    { name: 'Faber Peak: restaurants', tile: TILE, build: restaurants },
    { name: 'Faber Peak: cable car station', tile: TILE, build: (site) => shellRoof(site, HALL, 10.4, 7, 5, [-0.116, 0.993]) },
    { name: 'Faber Peak: terrace', tile: TILE, build: terrace },
  ],
  corrections: {
    [PEAK]: { hide: true, why: 'Modelled by hand in faber-peak.ts' },
    '416d5520': { hide: true, why: 'The outline of the small statue on its lawn, not of a building' },
    ...Object.fromEntries([shop('3fb47c27', 4.6), shop('86e865a8', 4.6), shop('39b2f37f', 4.8)]),
  },
} satisfies Landmark;
