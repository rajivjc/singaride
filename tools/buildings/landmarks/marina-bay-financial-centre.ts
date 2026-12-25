/** Marina Bay Financial Centre: three office towers and two blocks of flats, cut like crystals, round a square under a deep canopy. */
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import { centroid, contains, inset, orient, type P, type Ring } from '../shape.ts';
import { ROOF, around, belts, fins, lobby, lowest, sides, sloped, spot, type Side } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { DARK, paint } from './kit.ts';

const BAND = paint('#8fa9bd', 'metal');

interface Crystal {
  ring: Ring;
  /** Heights of the roof at its lowest and highest edge. */
  low: number;
  high: number;
  /** Which way the roof climbs, in degrees clockwise from north. */
  climbs: number;
  glass: Paint;
  /** Wall height at which one side starts to lean in, and by how much. */
  fold?: { from: number; by: number };
  flats?: boolean;
}

/** A glass shaft that leans in along its upper part and ends in a slanting roof with an open rim. */
export function crystal(site: Site, o: Crystal): void {
  const { mesh, details } = site;
  const { ring } = o;
  const ground = lowest(site, ring);
  const foot = lobby(site, ring, { height: o.flats ? 9 : 13, back: 3, stone: '#d6cbb6', gap: 9.5, radius: 0.7, doors: o.flats ? 1 : 2, canopy: '#aab2b5' });
  const [ux, uz] = [Math.sin((o.climbs * Math.PI) / 180), -Math.cos((o.climbs * Math.PI) / 180)];
  const c = centroid(ring);
  const across = ring.map(([x, z]) => (x - c[0]) * ux + (z - c[1]) * uz);
  const [near, far] = [Math.min(...across), Math.max(...across)];
  const level = (x: number, z: number): number => {
    const t = ((x - c[0]) * ux + (z - c[1]) * uz - near) / (far - near);
    return ground + o.low + (o.high - o.low) * Math.max(0, Math.min(1, t));
  };
  const fold = o.fold ?? { from: o.low * 0.6, by: 0 };
  const knee = ground + fold.from;
  mesh.walls(ring, foot, knee, o.glass);
  // Only the low side leans, which turns the flat sides into facets.
  const upper: Ring = ring.map(([x, z]) => {
    const t = ((x - c[0]) * ux + (z - c[1]) * uz - near) / (far - near);
    const k = fold.by * (1 - t);
    return [x + ux * k, z + uz * k];
  });
  const shoulder = ground + o.low - 14;
  mesh.loft(ring, knee, upper, shoulder, o.glass);
  sloped(mesh, upper, shoulder, level, o.glass, { ...o.glass, facade: 'metal' });
  // The rim is glass on both sides, with the machines hidden below it.
  const inner = inset(upper, 1);
  mesh.floor(inner, (x, z) => level(x, z) + 0.05, ROOF);
  const room = inset(upper, 7);
  mesh.prism(room, ground + o.low - 7, level(...c) + 0.5, DARK, ROOF);
  if (o.flats) belts(details, ring, foot, knee, 3.4, 0.3, 0.9, paint('#d5d8d6'));
  else {
    fins(details, ring, foot, knee, 3, 0.35, BAND, 0.12);
    belts(details, ring, foot, knee, 4, 0.14, 0.2, BAND);
  }
  // Bright edges where two facets meet.
  for (const s of sides(ring)) {
    const i = ring.indexOf(s.a);
    const p = upper[i]!;
    if (s.length > 8) mesh.tube([[s.a[0], foot, s.a[1]], [s.a[0], knee, s.a[1]], [p[0], shoulder, p[1]], [p[0], level(...p), p[1]]], 0.22, 4, BAND);
  }
}

/** Strong blue by day, as in every photo of these towers. */
const BLUE: Paint = paint('#6496c2', 'sheer', 'blue', 71);
const DEEP: Paint = paint('#5a89b8', 'sheer', 'blue', 72);

/** Glass shops under the canopy, in tile metres. */
const SHOPS: Ring[] = [
  [[48, 84], [40, 98], [105, 140], [109, 112], [92, 104]],
  [[155, 1], [150, 24], [189, 53], [210, 44], [219, 38]],
];
/** Where the canopy opens to the sky, over the trees. */
const SKY: Ring = [[124, 46], [114, 92], [150, 97], [153, 78], [184, 46], [150, 39]];

/** The square between the towers: pale paving under a deep louvred canopy, with young trees where it opens. */
function square(site: Site): void {
  const { mesh, details, city } = site;
  const ring = city.outline('118_113', '11919861');
  const ground = lowest(site, ring);
  const [under, top] = [ground + 11.6, ground + 13.4];
  const towers = ['67b625ee', 'b9a82cb7', 'ed45631a', 'b9bf1e7c'].map((id) => inset(city.outline('118_113', id), -1.2));
  const shops = SHOPS.map((s) => orient(s));
  const sky = orient(SKY);
  const taken = (x: number, z: number, among: Ring[]): boolean => among.some((r) => contains(r, x, z));
  mesh.floor(inset(ring, -1.4), ground + 0.12, paint('#c9c5ba', 'roof'));

  const pale = paint('#c2c6c5', 'metal');
  const hole = [...sky].reverse();
  mesh.floor(ring, top, paint('#b4b7b5', 'roof'), [hole]);
  mesh.floor(ring, under, pale, [hole], true);
  mesh.walls(ring, under, top, pale);
  mesh.walls(hole, under, top, pale);
  // Slats across the opening.
  for (const s of sides(sky)) if (s.length > 20) for (const k of [0.6, 1.4, 2.2]) mesh.tube([[...at3(s, 4, -k, under + 0.9)], [...at3(s, s.length - 4, -k, under + 0.9)]], 0.12, 4, pale);
  for (const { at: [x, z] } of around(inset(ring, 2), 13)) {
    if (!taken(x, z, [...towers, ...shops])) mesh.turned(x, z, [[0.4, ground], [0.4, under]], 10, paint('#aeb4b5', 'metal'));
  }
  for (const { at: [x, z] } of around(inset(sky, -1.6), 13)) {
    if (!taken(x, z, [...towers, ...shops])) mesh.turned(x, z, [[0.4, ground], [0.4, under]], 10, paint('#aeb4b5', 'metal'));
  }
  shops.forEach((shop, i) => {
    mesh.walls(shop, ground, ground + 5.5, paint('#b9b2a4', 'mall', 'aluminium', 40 + i));
    mesh.walls(inset(shop, 0.4), ground + 5.5, under, paint('#8fb0c8', 'curtain', 'aluminium', 42 + i));
    belts(mesh, shop, ground + 5.2, ground + 5.8, 1, 0.5, 1.2, pale);
  });
  // Lamps in the ceiling.
  for (let x = 30; x < 250; x += 7) {
    for (let z = -24; z < 170; z += 7) {
      if (!contains(ring, x, z) || taken(x, z, [...towers, ...shops, inset(sky, -1)])) continue;
      details.floor([[x - 0.3, z - 0.3], [x - 0.3, z + 0.3], [x + 0.3, z + 0.3], [x + 0.3, z - 0.3]], under - 0.03, paint('#f2e3bd'), [], true);
    }
  }
  // Round planters wide enough to sit on. The trees in them are in data/trees/placed/marina-bay-financial-centre.json.
  const places: P[] = [[126, 56], [122, 72], [119, 86], [136, 88], [138, 50], [140, 70], [155, 48], [152, 64], [170, 49]];
  places.forEach(([x, z]) => {
    mesh.turned(x, z, [[1.3, ground], [1.3, ground + 0.5], [1, ground + 0.52], [0, ground + 0.5]], 12, paint('#a9a69c'));
  });
}

const at3 = (s: Side, along: number, out: number, y: number): V3 => {
  const [x, z] = spot(s, along, out);
  return [x, y, z];
};

const HIDE = (name: string): { hide: true; why: string } => ({ hide: true, why: `${name} is modelled by hand` });
export default {
  models: [
    { name: 'Marina Bay Financial Centre square', tile: '118_113', build: square },
    { name: 'Marina Bay Financial Centre Tower 1', tile: '118_113', build: (site) => crystal(site, { ring: site.city.outline('118_113', '67b625ee'), low: 172, high: 186, climbs: 20, glass: BLUE, fold: { from: 96, by: 6 } }) },
    { name: 'Marina Bay Financial Centre Tower 2', tile: '118_113', build: (site) => crystal(site, { ring: site.city.outline('118_113', 'b9a82cb7'), low: 226, high: 245, climbs: 33, glass: DEEP, fold: { from: 130, by: 6 } }) },
    { name: 'Marina Bay Financial Centre Tower 3', tile: '118_113', build: (site) => crystal(site, { ring: [[116, 105], [111, 144], [118, 145], [117, 158], [133, 166], [171, 171], [174, 150], [177, 131], [179, 114], [156, 111]], low: 222, high: 239, climbs: 98, glass: BLUE, fold: { from: 140, by: 7 } }) },
    { name: 'Marina Bay Residences', tile: '118_113', build: (site) => crystal(site, { ring: site.city.outline('118_113', 'b9bf1e7c'), low: 206, high: 227, climbs: 60, glass: paint('#6d7f92', 'spandrel', 'charcoal', 74), fold: { from: 120, by: 5 }, flats: true }) },
    { name: 'Marina Bay Suites', tile: '117_114', build: (site) => crystal(site, { ring: site.city.outline('117_114', '8c288a31'), low: 212, high: 227, climbs: 0, glass: paint('#7690a6', 'spandrel', 'aluminium', 75), fold: { from: 130, by: 3 }, flats: true }) },
  ],
  corrections: {
    '67b625ee': HIDE('Marina Bay Financial Centre Tower 1'),
    b9a82cb7: HIDE('Marina Bay Financial Centre Tower 2'),
    ed45631a: HIDE('Marina Bay Financial Centre Tower 3'),
    b9bf1e7c: HIDE('Marina Bay Residences'),
    '8c288a31': HIDE('Marina Bay Suites'),
    '11919861': HIDE('The canopy round the square'),
    c18877d2: HIDE('A covered way, now part of the canopy'),
  },
} satisfies Landmark;
