/**
 * Changi Airport's Terminal 4 with its car parks, from street photos of 2023 on its public drives:
 * large silver panels over a glass ground floor, a flat roof along the drives, and car parks with
 * white decks and pink flowers along every edge. It is 25 m high and has two storeys. Which parts
 * are lower, and the floors of the car parks, are guesses. Nothing behind security is drawn.
 */
import { Place } from '../chinese.ts';
import type { Street } from '../city.ts';
import type { Site } from '../generic.ts';
import { centroid, contains, inset, signedArea, type P, type Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { LEAVES, groundAt, paint } from './kit.ts';

const SILVER = paint('#c9d0d5', 'metal');
const SEAM = paint('#98a3aa');
const ROOF = paint('#a9afb1');
const GLASS = paint('#6fa9a8', 'curtain', 'white', 8);
const SOFFIT = paint('#c9c5bd');
const COLUMN = paint('#b3b4b1');
const DECK = paint('#dfe1e2');
const DARK = paint('#3b3f42');
const PINK = paint('#c0689b');

const local = (tile: string) => ([e, n]: P): P => {
  const [tx, ty] = tile.split('_').map(Number) as P;
  return [e + 45410 - tx * 256, (ty + 1) * 256 - n - 38032];
};
const closed = (ring: Ring): Ring => (signedArea(ring) > 0 ? [...ring].reverse() : ring);

/** Calls back for every side longer than `least`, with a place in its middle that looks outwards. */
function sides(ring: Ring, y: number, least: number, draw: (at: Place, long: number) => void): void {
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]!;
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (long >= least) draw(new Place((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, y, q[0] - p[0], q[1] - p[1]), long);
  });
}

/** Streets at the ground near an outline, as metres in the tile. */
const waysNear = ({ city, dx, dz }: Site, ring: Ring): Street[] => {
  const c = centroid(ring);
  const reach = Math.max(...ring.map((p) => Math.hypot(p[0] - c[0], p[1] - c[1])));
  return city.streetsNear(c[0] - dx, c[1] - dz, reach).filter((way) => way.level === 0)
    .map((way) => ({ ...way, points: way.points.map(([x, y, z]) => [x + dx, y, z + dz]) }));
};

/** Tells whether a street runs at a point in or beside a building. The map's streets go on under roofs. */
function roadsBy(site: Site, ring: Ring): (x: number, z: number) => boolean {
  const { city, dx, dz } = site;
  const ways = waysNear(site, ring);
  return (x, z) => city.isRoad(x - dx, z - dz) || ways.some((way) => way.points.slice(1).some(([bx, , bz], i) => {
    const [ax, , az] = way.points[i]!;
    const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2 || 1)));
    return Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t) < way.width / 2 + 1.1;
  }));
}

/** The big hall, taller than the piers behind it. Metres east and north of Jewel's middle. */
const HALL: P[] = [[-706, -2276], [-829.6, -2566.6], [-748, -2601], [-661, -2606], [-549.6, -2345.4], [-624, -2310]];

function terminal(site: Site): void {
  const { mesh } = site;
  const whole = closed(site.city.outline('174_139', 'bbfe2aff'));
  const hall = closed(HALL.map(local('174_139')));
  const y = groundAt(site, ...hall[0]!);
  // Glass below, open where a service road goes under the building.
  const nearRoad = roadsBy(site, whole);
  sides(inset(whole, 0.4), y, 0.1, (at, long) => {
    const n = Math.ceil(long);
    let from = 0;
    for (let i = 0; i <= n; i++) {
      if (i < n && !nearRoad(...at.p(((i + 0.5) / n - 0.5) * long, 0))) continue;
      if (i > from) at.patch(mesh, (from / n - 0.5) * long, (i / n - 0.5) * long, -0.2, 6, 0, GLASS);
      from = i + 1;
    }
  });
  // Plain walls beside those roads, so that nobody looks into an empty hall.
  for (const way of waysNear(site, whole)) way.points.slice(1).forEach(([bx, , bz], i) => {
    const [ax, , az] = way.points[i]!;
    const long = Math.hypot(bx - ax, bz - az);
    const n = Math.ceil(long / 2);
    for (const [ux, uz] of [[bx - ax, bz - az], [ax - bx, az - bz]] as P[]) {
      const at = new Place((ax + bx) / 2, (az + bz) / 2, y, ux, uz);
      const off = -(way.width / 2 + 1.2);
      let from = 0;
      for (let k = 0; k <= n; k++) {
        const [x, z] = at.p(((k + 0.5) / n - 0.5) * long, off);
        if (k < n && contains(whole, x, z) && !nearRoad(x, z)) continue;
        if (k > from) at.patch(mesh, (from / n - 0.5) * long, (k / n - 0.5) * long, -0.2, 6, off, COLUMN);
        from = k + 1;
      }
    }
  });
  mesh.prism(whole, y + 6, y + 14, SILVER, ROOF, true);
  mesh.prism(inset(hall, 0.2), y + 14, y + 25, SILVER, ROOF);
  sides(hall, y, 20, (at, long) => {
    // Broad panels with a dark joint between them.
    const n = Math.round(long / 9);
    for (let i = 1; i < n; i++) at.box(mesh, (i / n - 0.5) * long, -0.15, 0.12, 0.2, 14, 25, SEAM);
    for (const h of [14, 17.7, 21.3]) at.box(mesh, 0, -0.15, long, 0.2, h, h + 0.12, SEAM);
    at.box(mesh, 0, -0.3, long, 1.2, 25, 25.7, SEAM);
  });
}

/** A flat roof over a drive, on round columns where there is no road. */
const canopy = (id: string, high: number) => (site: Site): void => {
  const { mesh, city, dx, dz } = site;
  const ring = closed(site.city.outline('174_139', id));
  const y = groundAt(site, ...ring[0]!);
  mesh.prism(ring, y + high, y + high + 0.7, SOFFIT, ROOF, true);
  sides(ring, y, 12, (at, long) => {
    const n = Math.round(long / 9);
    for (let i = 0; i <= n; i++) {
      const u = (i / n - 0.5) * (long - 2);
      const clear = [[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].every(([a, b]) => {
        const [x, z] = at.p(u + a!, -1.2 + b!);
        return !city.isRoad(x - dx, z - dz);
      });
      if (!clear) continue;
      at.column(mesh, u, -1.2, 0, high, 0.4, COLUMN, 10);
      const [x, z] = at.p(u, -1.2);
      site.blockers.circles.push([x, z, 0.45, y, y + high]);
    }
  });
};

/** Open decks behind white parapets, with flowers hanging over them. The ground floor is open to the roads that run in. */
const carPark = (tile: string, id: string, floors: number) => (site: Site): void => {
  const { mesh, details, city } = site;
  const ring = closed(city.outline(tile, id));
  const nearRoad = roadsBy(site, ring);
  const y = groundAt(site, ...ring[0]!);
  const storey = 3.1;
  mesh.walls(inset(ring, 1.4), y + storey, y + floors * storey, DARK);
  for (let f = 1; f <= floors; f++) mesh.prism(ring, y + f * storey - 0.55, y + f * storey + 0.55, DECK, ROOF, true);
  // Columns in rows of 9 m hold the deck over the ground floor.
  const inner = inset(ring, 4);
  const [xs, zs] = [inner.map((p) => p[0]), inner.map((p) => p[1])];
  for (let x = Math.min(...xs); x < Math.max(...xs); x += 9) for (let z = Math.min(...zs); z < Math.max(...zs); z += 9) {
    if (contains(inner, x, z) && !nearRoad(x, z)) new Place(x, z, y, 1, 0).box(mesh, 0, 0, 0.6, 0.6, 0, storey - 0.5, COLUMN);
  }
  sides(ring, y, 8, (at, long) => {
    const n = Math.round(long / 7.5);
    for (let i = 0; i <= n; i++) {
      const u = (i / n - 0.5) * (long - 0.8);
      at.box(mesh, u, -0.5, 0.8, 0.8, nearRoad(...at.p(u, -0.5)) ? storey : 0, floors * storey, DECK);
    }
    for (let f = 1; f <= floors; f++) {
      const h = f * storey;
      at.box(mesh, 0, -0.1, long, 0.06, h + 1.02, h + 1.1, DECK);
      for (let u = -long / 2; u < long / 2; u += 0.6) at.patch(details, u, u + 0.12, h + 0.55, h + 1.02, -0.08, DECK);
      // Clumps of flowers, with gaps.
      for (let i = 0; i < Math.floor(long / 3); i++) {
        const luck = Math.abs(Math.sin(i * 12.9 + f * 78.2 + long)) % 1;
        if (luck < 0.3) continue;
        const [u, wide, low] = [(i + 0.5) * 3 - long / 2, 1.4 + luck * 1.4, h + 0.05 - luck * 0.3];
        at.box(details, u, 0.14, wide, 0.35, low, h + 0.62, LEAVES);
        for (let k = 0; k < 7; k++) {
          const [left, foot] = [u - wide / 2 + ((k + luck * 0.6) / 7.6) * wide, low + ((k * 0.618 + luck) % 1) * (h + 0.4 - low)];
          at.patch(details, left, left + 0.26, foot, foot + 0.2, 0.33, PINK);
        }
      }
    }
  });
};

export default {
  models: [
    { name: 'Changi Airport Terminal 4', tile: '174_139', build: terminal },
    { name: 'Terminal 4 roof over the drive', tile: '174_139', build: canopy('f8c37988', 6.4) },
    { name: 'Terminal 4 pick-up roof', tile: '174_139', build: canopy('72d75262', 4.6) },
    { name: 'Terminal 4 car park B', tile: '174_139', build: carPark('174_139', '8d74e915', 3) },
    { name: 'Terminal 4 car park A', tile: '174_138', build: carPark('174_138', 'f5a8f086', 5) },
  ],
  corrections: {
    ...Object.fromEntries(['bbfe2aff', 'f8c37988', '72d75262', '8d74e915', 'f5a8f086'].map((id) => [id, { hide: true, why: 'Terminal 4 is modelled by hand' }])),
    ecde255f: { height: 14, look: { kind: 'block', wall: 'plain', colour: '#c9d0d5', roof: 'flat', roofColour: '#a9afb1', street: null, banners: false }, why: 'Part of Terminal 4' },
  },
} satisfies Landmark;
