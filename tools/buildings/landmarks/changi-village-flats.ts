/**
 * Changi Village from street photos of 2023: the four-storey flats with their pink and white
 * panels, awnings and lift towers, the hotel with its green glass and coloured boxes, the club
 * behind orange ribs and the chequered car park. The walls and shops of the flats come from
 * surveys/changi-village-road.json. Heights, the backs and which shop has which awning are guesses.
 */
import { Place } from '../chinese.ts';
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import { inset, signedArea, type P, type Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { LEAVES, groundAt, paint } from './kit.ts';

const WHITE = paint('#dcdad4');
const PINK = paint('#b57a7a', 'brick');
const BRICK = paint('#a0595d', 'brick');
const TILES = paint('#a5423c', 'roof');
const RIB = paint('#c9cac8');
const TOWER = paint('#d5d5d1');
const FOOT = paint('#a3706c', 'tiles');
const POST = paint('#54504c', 'metal');
const GREEN = paint('#4fb5a8', 'curtain', 'white', 5);
const STRIP = paint('#5cb8ab', 'mullions', 'white', 3);
const PLAIN = paint('#e0e1de');
const DARK = paint('#34383b');
const MESH = paint('#6b6865', 'breeze');
const ORANGE = [paint('#cc6a3c'), paint('#b65a34')];
const SLATE = paint('#7f8a90');
const SLAB = paint('#6f7a80');
const RED = paint('#a83f3c');
const CREAM = paint('#d6d6d2');
const OLIVE = paint('#8d8064');
const EAVES = paint('#3d4b4c');

/** Metres east and north of Jewel's middle, as metres in a tile. */
const local = (tile: string) => ([e, n]: P): P => {
  const [tx, ty] = tile.split('_').map(Number) as P;
  return [e + 45410 - tx * 256, (ty + 1) * 256 - n - 38032];
};

/** An outline that shows its walls to the outside. */
const closed = (ring: Ring): Ring => (signedArea(ring) > 0 ? [...ring].reverse() : ring);

const front = (site: Site, a: P, b: P): Place => {
  const [x, z] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return new Place(x, z, groundAt(site, x, z), b[0] - a[0], b[1] - a[1]);
};

const EAVE = 13.2;
const SHOPS = 4.2;
const FLOOR = (EAVE - SHOPS) / 3;

/** Two colours make stripes. */
const AWNINGS: [string, string?][] = [
  ['#5b3a34'], ['#2f8f7c', '#c9d6cf'], ['#4a3b36'], ['#c58a4e', '#d9cfb8'], ['#6b2f2e'], ['#3f6ea5', '#d5d8da'], ['#2e7f76'], ['#4b4643'], ['#b3a184'],
];

interface Row {
  a: P;
  b: P;
  deep: number;
  /** Middles of the lift towers, as metres north. */
  lifts?: number[];
  /** No awnings where a wall or another block is close by. */
  bare?: boolean;
  /** The end walls that stand free: at a, at b. */
  gables: [boolean, boolean];
}

const ROWS: Record<string, Row[]> = {
  '176_161': [
    { a: [-307.4, 3140.3], b: [-350.8, 3278.1], deep: 16, lifts: [3253], gables: [false, true] },
    { a: [-276.8, 3233.1], b: [-252.7, 3154.6], deep: 17.3, gables: [true, false] },
    { a: [-241.8, 3154.8], b: [-191.9, 3169.9], deep: 13, bare: true, gables: [false, true] },
  ],
  '176_160': [
    { a: [-304.6, 3055.4], b: [-307.4, 3140.3], deep: 17, lifts: [3127, 3073], gables: [true, false] },
    { a: [-245.7, 3131.4], b: [-241, 3036.3], deep: 17.5, gables: [false, true] },
    { a: [-136.7, 3166.2], b: [-230.1, 3138], deep: 18, bare: true, gables: [true, false] },
  ],
};

/** A sloping cloth on thin posts in front of a shop. */
function awning(site: Site, at: Place, u0: number, u1: number, [colour, other]: [string, string?]): void {
  const { mesh } = site;
  const [high, low, out] = [3.95, 2.95, 5.2];
  const n = other ? Math.round((u1 - u0) / 0.7) : 1;
  const cloths = [paint(colour), paint(other ?? colour)];
  for (let i = 0; i < n; i++) {
    const [p, q] = [u0 + ((u1 - u0) * i) / n, u0 + ((u1 - u0) * (i + 1)) / n];
    const cloth = cloths[i % 2]!;
    mesh.quad(at.at(p, out, low), at.at(q, out, low), at.at(q, 0.1, high), at.at(p, 0.1, high), cloth);
    at.patch(mesh, p, q, low - 0.3, low, out, cloth);
  }
  // The underside, and the hanging edge from behind.
  const shade = paint(colour);
  mesh.quad(at.at(u1, out, low), at.at(u0, out, low), at.at(u0, 0.1, high), at.at(u1, 0.1, high), shade);
  mesh.quad(at.at(u1, out, low - 0.3), at.at(u0, out, low - 0.3), at.at(u0, out, low), at.at(u1, out, low), shade);
  const posts = Math.max(1, Math.round((u1 - u0) / 4.5));
  for (let i = 0; i <= posts; i++) at.box(mesh, u0 + 0.1 + ((u1 - u0 - 0.2) * i) / posts, out - 0.1, 0.08, 0.08, 0, low, POST);
}

function row(site: Site, tile: string, { a, b, deep, lifts = [], bare, gables }: Row, seed: number): void {
  const { mesh, details } = site;
  const at = front(site, local(tile)(a), local(tile)(b));
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const towers = lifts.map((n) => ((n - a[1]) / (b[1] - a[1]) - 0.5) * long);
  const clear = (u: number, by: number): boolean => towers.every((t) => Math.abs(t - u) > by);
  const bays = Math.round(long / 6.4);
  const bay = long / bays;
  const out = 0.75;
  for (let i = 0; i < bays; i++) {
    const u = (i + 0.5) * bay - long / 2;
    if (!clear(u, 2)) continue;
    const wide = bay - 1.7;
    for (let f = 0; f < 3; f++) {
      const y = SHOPS + f * FLOOR;
      at.box(mesh, u, out / 2, wide, out, y, y + 1.05, PINK, WHITE);
      at.box(mesh, u, out / 2, wide, out, y + 2, y + FLOOR, WHITE);
      // The balcony between two flats.
      const gap = u + bay / 2;
      if (i === bays - 1) continue;
      at.box(mesh, gap, 0.3, 1.2, 0.6, y - 0.12, y + 0.08, WHITE);
      at.box(mesh, gap, 0.56, 1.2, 0.05, y + 0.95, y + 1.02, WHITE);
      for (let k = -4; k <= 4; k++) at.box(details, gap + k * 0.13, 0.56, 0.025, 0.025, y + 0.08, y + 0.95, WHITE);
    }
    for (const s of [-1, 1]) at.box(mesh, u + s * (wide / 2 + 0.11), 0.48, 0.22, 0.96, SHOPS - 0.3, EAVE, RIB);
  }
  // Red tiles on both sides of a ridge, with a white wall at each free end.
  const [e0, e1] = [-long / 2 - (gables[0] ? 0.6 : 0), long / 2 + (gables[1] ? 0.6 : 0)];
  const [ridge, eave, lip] = [EAVE + 2.6, EAVE + 0.15, 1.1];
  mesh.panel(at.at(e0, lip, eave), at.at(e1, lip, eave), at.at(e1, -deep / 2, ridge), at.at(e0, -deep / 2, ridge), TILES);
  mesh.panel(at.at(e1, -deep - 0.5, eave), at.at(e0, -deep - 0.5, eave), at.at(e0, -deep / 2, ridge), at.at(e1, -deep / 2, ridge), TILES);
  at.box(mesh, (e0 + e1) / 2, lip / 2, e1 - e0, lip, EAVE - 0.12, eave - 0.01, paint('#8e3b37'));
  gables.forEach((free, i) => {
    if (!free) return;
    const s = i ? 1 : -1;
    const [u, w] = [(s * long) / 2 + s * 0.45, (s * long) / 2 - s * 0.1];
    const shape = (k: number): V3[] => [at.at(k, lip, EAVE - 0.5), at.at(k, -deep - 0.5, EAVE - 0.5), at.at(k, -deep - 0.5, EAVE + 0.1), at.at(k, -deep / 2, ridge - 0.04), at.at(k, lip, EAVE + 0.1)];
    const fan = (points: V3[]): void => {
      for (let k = 1; k + 1 < points.length; k++) mesh.triangle(...[points[0]!, points[k]!, points[k + 1]!].map((p) => mesh.vertex(p, [0, 0], WHITE)) as [number, number, number]);
    };
    const [outer, inner] = [shape(u), shape(w)];
    fan(s > 0 ? outer : [...outer].reverse());
    // Its lower edge, seen from below.
    const lower = [inner[0]!, inner[1]!, outer[1]!, outer[0]!] as const;
    if (s > 0) mesh.quad(lower[3], lower[2], lower[1], lower[0], WHITE);
    else mesh.quad(lower[0], lower[1], lower[2], lower[3], WHITE);
  });
  for (const t of towers) {
    at.box(mesh, t, 1.75, 3.7, 3.5, SHOPS, EAVE + 2.4, TOWER, WHITE);
    at.box(mesh, t, 1.75, 3.7, 3.5, 0, SHOPS, FOOT);
    at.box(mesh, t, 1.75, 4, 3.9, EAVE + 2.4, EAVE + 2.65, WHITE);
    at.patch(mesh, t - 0.6, t + 0.6, 0.05, 2.2, 3.52, DARK);
  }
  // The backs: white bands, and narrow kitchen wings with a small window on each floor.
  const back = -deep;
  for (let f = 0; f < 3; f++) at.box(mesh, 0, back, long, 0.4, SHOPS + f * FLOOR - 0.2, SHOPS + f * FLOOR + 0.15, WHITE);
  for (let i = 0; i < Math.floor(long / 13); i++) {
    const u = (i + 0.5) * 13 - Math.floor(long / 13) * 6.5;
    at.box(mesh, u, back - 0.9, 4.4, 1.8, 0, EAVE + 0.2, BRICK, WHITE);
    for (let f = 0; f < 4; f++) {
      const y = f * 3.2;
      if (f) at.box(mesh, u, back - 0.92, 4.5, 1.9, y + 0.8, y + 1.15, WHITE);
      for (const s of [-1, 1]) mesh.quad(at.at(u + s * 1 + 0.6, back - 1.83, y + 2), at.at(u + s * 1 - 0.6, back - 1.83, y + 2), at.at(u + s * 1 - 0.6, back - 1.83, y + 2.6), at.at(u + s * 1 + 0.6, back - 1.83, y + 2.6), DARK);
    }
  }
  if (bare) return;
  let u = -long / 2 + 2;
  for (let i = seed; u < long / 2 - 8; i++) {
    const wide = [9.5, 13, 7, 11][i % 4]!;
    const end = Math.min(long / 2 - 1, u + wide);
    if (clear((u + end) / 2, wide / 2 + 2.2)) awning(site, at, u, end, AWNINGS[i % AWNINGS.length]!);
    u = end + (i % 3 === 0 ? 1.6 : 0.25);
  }
}

const rows = (tile: string) => (site: Site): void => ROWS[tile]!.forEach((r, i) => row(site, tile, r, i * 4 + (tile === '176_160' ? 2 : 0)));

const BOXES = ['#b5455a', '#c5813a', '#3d86a8', '#3a9b6d', '#a9b566', '#5f7fa6'].map((colour) => paint(colour, 'metal'));

/** White bands and strips of green glass, round at the ends. */
function hotel(site: Site): void {
  const { mesh } = site;
  const at = front(site, local('175_161')([-362.4, 3322.6]), local('175_161')([-446.9, 3385.2]));
  // Its long north-east front is where the map has it. The back is a guess.
  const plan = (grow: number): Ring => {
    const points: P[] = [[-52 - grow, grow]];
    const bend = (cu: number, cv: number, r: number, from: number, to: number): void => {
      for (let i = 0; i <= 5; i++) {
        const t = ((from + ((to - from) * i) / 5) * Math.PI) / 180;
        points.push([cu + Math.cos(t) * (r + grow), cv + Math.sin(t) * (r + grow)]);
      }
    };
    bend(48, -4, 4, 90, -60);
    bend(20, -16, 4, -70, -90);
    points.push([-52 - grow, -20 - grow]);
    return closed(points.map(([u, v]) => at.p(-u, v)));
  };
  const [outer, glass] = [plan(0), plan(-0.35)];
  const y = at.y;
  const [base, storey, floors] = [8.2, 3.05, 6];
  mesh.walls(glass, y - 0.2, y + base, GREEN);
  for (const [h0, h1] of [[4.5, 6.6]] as const) at.box(mesh, 11.5, -0.25, 81, 0.7, h0, h1, PLAIN);
  for (let f = 0; f < floors; f++) {
    const h = base + f * storey;
    mesh.prism(outer, y + h, y + h + 1.75, PLAIN, PLAIN, true);
    mesh.walls(glass, y + h + 1.75, y + h + storey, STRIP);
  }
  const top = base + floors * storey;
  mesh.prism(outer, y + top, y + top + 1.7, PLAIN, paint('#a9aaa6'), true);
  // Glass boxes along the top row, and coloured ones that step down away from the corner.
  for (let i = 0; i < 9; i++) {
    const u = i * 9.5 - 40;
    at.box(mesh, u, 0.65, 3.2, 1.3, top - 2.1, top + 0.5, STRIP, PLAIN);
    for (let f = 1; f < floors - 1; f++) if ((i + f) % 2) at.box(mesh, u - 5 + (f % 3) * 2.5, 0.55, 3, 1.1, base + f * storey + 0.75, base + f * storey + 2.4, BOXES[(i * 2 + f * 5) % 6]!);
  }
  // A glass room on the roof under open white frames, and a long curved sail.
  at.box(mesh, -38, -6, 14, 7, top + 1.7, top + 4.6, STRIP, PLAIN);
  for (const u of [-33.5, -38, -42.5]) at.box(mesh, u, -5.5, 3.2, 9.5, top + 5, top + 5.25, PLAIN);
  const sail = [-3, 1.6].map((v) => Array.from({ length: 13 }, (_, i): V3 => at.at(-20 + i * 4.4, v, top + 1.9 + Math.sin((i / 12) * Math.PI) * 2.6)));
  mesh.sheet(sail, PLAIN, [1, 1], true);
  // The flat roof over the way in.
  at.box(mesh, 14, 6, 18, 12, 4.6, 5.1, paint('#4a4f50'));
  for (const u of [21, 7]) at.box(mesh, u, 11, 0.5, 0.5, 0, 4.6, PLAIN);
}

/** Orange ribs along the two sides by the road, over a dark mesh, under a wide grey roof. */
function club(site: Site): void {
  const { mesh, details } = site;
  const ring = closed(site.city.outline('176_161', '4701ef52'));
  const y = groundAt(site, ...ring[0]!);
  const [low, inner, wide] = [inset(ring, 1.5), inset(ring, 2.2), inset(ring, -0.5)];
  mesh.walls(low, y - 0.2, y + 4, MESH);
  mesh.floor(ring, y + 3.6, DARK, [], true);
  mesh.floor(ring, y + 7.9, DARK);
  mesh.walls(inner, y + 7.9, y + 9.7, DARK);
  mesh.prism(wide, y + 9.7, y + 10.6, SLAB, paint('#8b8e8c'), true);
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]!;
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (long < 0.3) return;
    const at = new Place((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, y, q[0] - p[0], q[1] - p[1]);
    // Faces west and south are orange. The others are plain blue-grey walls down to the ground.
    const [e, s] = [-at.uz, at.ux];
    const orange = s > 0.5 || e < -0.5;
    if (!orange) {
      at.box(mesh, 0, 0, long, 0.3, 0, 9.7, SLATE);
      return;
    }
    const n = Math.max(1, Math.round(long / 1.2));
    for (let k = 0; k < n; k++) {
      const [u0, u1, u2] = [k, k + 0.7, k + 1].map((t) => (t / n - 0.5) * long) as [number, number, number];
      const [flat, side] = ORANGE as [Paint, Paint];
      mesh.quad(at.at(u0, 0.1, 3.5), at.at(u1, 0.45, 3.5), at.at(u1, 0.6, 8), at.at(u0, 0.25, 8), flat);
      mesh.quad(at.at(u1, 0.45, 3.5), at.at(u2, 0.1, 3.5), at.at(u2, 0.25, 8), at.at(u1, 0.6, 8), side);
    }
    at.box(mesh, 0, 0.45, long, 0.06, 10.6, 11.5, RED);
    for (let u = -long / 2; u <= long / 2; u += 4) at.box(details, u, 0.2, 0.07, 0.07, 10.6, 14.5, POST);
    // Plants in the gap under the roof.
    for (let u = -long / 2 + 1; u < long / 2 - 1; u += 2.1) at.box(details, u, -0.2, 1.5, 0.7, 7.9, 8.5 + ((u * 7.3) % 1) * 0.3, LEAVES);
  });
}

/** White and brown panels in steps, all the way round. */
function carPark(site: Site): void {
  const { mesh } = site;
  const ring = closed(site.city.outline('176_160', '05ecc6a7'));
  const y = groundAt(site, ...ring[0]!);
  const high = 13.6;
  mesh.prism(ring, y - 0.2, y + high, CREAM, paint('#8f918d'));
  mesh.prism(inset(ring, -0.5), y + high, y + high + 0.4, EAVES, EAVES, true);
  ring.forEach((p, i) => {
    const q = ring[(i + 1) % ring.length]!;
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (long < 8) return;
    const at = new Place((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, y, q[0] - p[0], q[1] - p[1]);
    const across = Math.round((long - 1.6) / 2.1);
    const w = (long - 1.6) / across;
    for (let r = 0; r < 6; r++) for (let k = -3; k < across; k++) {
      if ((((k + r) % 4) + 4) % 4 !== 0) continue;
      const [u0, u1] = [Math.max(0, k), Math.min(across, k + 2)].map((t) => t * w - long / 2 + 0.8) as P;
      if (u1 > u0) at.patch(mesh, u0, u1, 0.8 + r * 2.1, 2.9 + r * 2.1, 0.04, OLIVE);
    }
    if (long > 40) at.box(mesh, -long / 4, 0.2, long / 2, 0.4, 11, 12.4, DARK);
  });
}

export default {
  models: [
    ...Object.keys(ROWS).map((tile) => ({ name: `Changi Village flats ${tile}`, tile, build: rows(tile) })),
    { name: 'Changi Village hotel', tile: '175_161', build: hotel },
    { name: 'Changi Village club', tile: '176_161', build: club },
    { name: 'Changi Village car park', tile: '176_160', build: carPark },
  ],
  corrections: {
    eb742fd5: { hide: true, why: 'The hotel is modelled by hand' },
    '4701ef52': { hide: true, why: 'The club is modelled by hand' },
    '7095d429': { hide: true, why: 'Photos show a lawn here' },
    '05ecc6a7': { hide: true, why: 'The car park is modelled by hand' },
  },
} satisfies Landmark;
