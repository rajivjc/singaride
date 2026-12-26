/**
 * What stands on the lawns of Changi Beach Park: shelters with brown hipped roofs, and stone
 * tables round barbecue pits. Three of the shelters are mapped. The photos show what the
 * others and the tables look like, but not where they stand, so those places are made up.
 */
import { Place } from '../chinese.ts';
import type { Site } from '../generic.ts';
import { centroid, type P } from '../shape.ts';
import { shelter } from './changi-village.ts';
import type { Landmark, Model } from './index.ts';
import { groundAt, paint } from './kit.ts';

const GRANITE = paint('#a9a8a4');
const SLAB = paint('#bab7ae');
const SOOT = paint('#2f2d2b');
const GRILLE = paint('#6b6c6c', 'metal');
const TIMBER = paint('#5b4a3c');

/** A stone slab on three legs, to eat at or to lay things out on. */
function table({ mesh }: Site, at: Place, long: number): void {
  at.box(mesh, 0, 0, long, 0.85, 0.7, 0.82, GRANITE);
  for (const u of [-long / 2 + 0.22, 0, long / 2 - 0.22]) at.box(mesh, u, 0, 0.24, 0.68, 0, 0.7, GRANITE);
}

/** Paving with a barbecue pit in the middle, a table on both sides, and benches along them. */
function barbecue(site: Site, at: Place): void {
  const { mesh, details, seats } = site;
  at.box(mesh, 0, 0, 5.2, 7.4, -0.2, 0.05, SLAB);
  const pit = at.moved(0, 0, 0.05);
  for (const u of [-0.62, 0.62]) pit.box(mesh, u, 0, 0.2, 0.95, 0, 0.86, GRANITE);
  pit.box(mesh, 0, 0, 1.04, 0.95, 0, 0.6, GRANITE, SOOT);
  for (let i = 0; i < 9; i++) pit.box(details, (i / 8 - 0.5) * 0.96, 0, 0.025, 0.9, 0.78, 0.8, GRILLE);
  for (const s of [-1, 1]) {
    table(site, pit.moved(0, s * 1.9), 2.3);
    pit.box(mesh, 0, s * 2.85, 2.1, 0.36, 0.36, 0.45, GRANITE);
    for (const u of [-0.75, 0.75]) pit.box(mesh, u, s * 2.85, 0.22, 0.3, 0, 0.36, GRANITE);
    for (const u of [-0.5, 0.45]) {
      const [x, y, z] = pit.at(u, s * 2.85, 0.45);
      if ((Math.round(x * 7 + z) + (u > 0 ? 1 : 0)) % 3 === 0) seats?.push(x, y, z, Math.atan2(-at.uz * s * -1, at.ux * s));
    }
  }
}

/** The park's name board: dark planks between two posts, left blank. */
function board({ mesh }: Site, at: Place): void {
  for (const u of [-1.5, 1.5]) at.box(mesh, u, 0, 0.26, 0.26, -0.2, 1.75, TIMBER);
  for (let i = 0; i < 4; i++) at.box(mesh, 0, 0, 2.76, 0.12, 0.45 + i * 0.29, 0.71 + i * 0.29, TIMBER);
}

type Thing = [kind: 'shelter' | 'barbecue' | 'board', x: number, z: number, front: P];

/** Where things stand on each tile, and which way they look: towards the path. */
const THINGS: Record<string, Thing[]> = {
  '176_162': [['barbecue', 33, 70.4, [-0.61, 0.79]], ['shelter', 228.6, 133.4, [-0.96, 0.29]], ['barbecue', 88.1, 98.7, [0.41, -0.91]], ['shelter', 152.8, 114.1, [-0.08, -1]]],
  '177_161': [['barbecue', 250.2, 8, [-0.98, -0.2]]],
  '177_162': [['barbecue', 22.4, 134.8, [-0.56, 0.83]], ['shelter', 57, 178.9, [0.37, -0.93]], ['barbecue', 98.9, 195.6, [0.48, -0.88]], ['shelter', 148.5, 218.2, [0.42, 0.91]], ['board', 195, 220.6, [-0.6, 0.8]]],
  '178_161': [['barbecue', 152.3, 58.4, [0.9, 0.43]], ['barbecue', 191.4, 96.2, [-0.99, -0.14]], ['shelter', 241.2, 102.8, [-0.81, -0.59]]],
  '178_162': [['shelter', 43.6, 250.1, [-0.25, 0.97]]],
  '179_161': [['barbecue', 32, 110.8, [-0.89, -0.45]]],
};

/** The shelters on the map, all in one tile. */
const MAPPED = { tile: '178_161', ids: ['23528058', '98902d9a', 'ef7236e2'] };

function mapped(site: Site): void {
  for (const id of MAPPED.ids) {
    const ring = site.city.outline(MAPPED.tile, id);
    const [x, z] = centroid(ring);
    const [a, b] = ring.map((p, i): [P, P] => [p, ring[(i + 1) % ring.length]!]).sort(([a, b], [c, d]) => Math.hypot(d[0] - c[0], d[1] - c[1]) - Math.hypot(b[0] - a[0], b[1] - a[1]))[0]!;
    shelter(site, new Place(x, z, groundAt(site, x, z), b[0] - a[0], b[1] - a[1]), 6.4, 5.2, 2.7);
  }
}

const build = (things: Thing[]) => (site: Site): void => {
  for (const [kind, x, z, [fx, fz]] of things) {
    const at = new Place(x, z, groundAt(site, x, z), fz, -fx);
    if (kind === 'shelter') shelter(site, at, 6, 5, 2.7);
    else if (kind === 'barbecue') barbecue(site, at);
    else board(site, at);
  }
};

export default {
  models: [
    ...Object.entries(THINGS).map(([tile, things]): Model => ({ name: `Changi Beach Park ${tile}`, tile, build: build(things) })),
    { name: 'Changi Beach Park shelters', tile: MAPPED.tile, build: mapped },
  ],
  corrections: Object.fromEntries(MAPPED.ids.map((id) => [id, { hide: true, why: 'A shelter, modelled by hand' }])),
} satisfies Landmark;
