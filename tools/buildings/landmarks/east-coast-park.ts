/**
 * What stands along the beach of East Coast Park: Bedok Jetty, the stone breakwaters, picnic
 * shelters, a skate park, the yellow look-out tower, and the ships at anchor on the horizon. Where the jetty and the breakwaters are comes from the map. Photos show
 * the jetty's red bricks with a strip of concrete down the middle, its green railings, stone benches,
 * lamps and piles, the cable that pulls riders round the lagoon, and the breakwaters as long heaps of grey-brown rock. The size and place of each rock,
 * bench, lamp and ship is made up.
 */
import type { Block, Correction } from '../city.ts';
import type { Site } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { centroid, signedArea, type P, type Ring } from '../shape.ts';
import type { Landmark, Model } from './index.ts';
import { lagoon } from '../../hawker/lagoon.ts';
import { along, groundAt, mix, paint } from './kit.ts';

/** The sea, in metres above the datum that the ground stands 3 m above. */
const SEA = 0.8;

/** Steady numbers from 0 to 1, so a rebuild gives the same rocks. */
const chance = (n: number): number => {
  const s = Math.sin(n * 78.233 + 1.7) * 43758.5453;
  return s - Math.floor(s);
};

/** World metres to those of a tile. */
const into = (tile: string): ((p: P) => P) => {
  const [tx, ty] = tile.split('_').map(Number) as [number, number];
  return ([x, z]) => [x - (tx * 256 - 29952), z - (29952 - (ty + 1) * 256)];
};
const tileAt = ([x, z]: P): string => `${Math.floor((x + 29952) / 256)}_${Math.floor((29952 - z) / 256)}`;

// --- Breakwaters ---------------------------------------------------------------

const ROCKS = ['#8d877a', '#7c766b', '#999284', '#6e6a61', '#867b6a', '#a09a8c'].map((c) => paint(c));
/** Rock that the tide reaches, dark with weed. */
const WET = ['#4f4d45', '#5a564b', '#47463f'].map((c) => paint(c));

/** Lines down the middle of each heap in world metres, and half its width on the map. */
const BREAKWATERS: [half: number, ...line: P[]][] = [
  [6.2, [4409, -426], [4320, -336]], [6.2, [4909, -727], [4837, -678]],
  [6.2, [5891, -1090], [5845, -1077]], [6.2, [6895, -1368], [6853, -1345]], [6.2, [7178, -1492], [7135, -1471]],
  [3.3, [7449, -1596], [7413, -1578]], [3.3, [7889, -1705], [7859, -1698]],
  [6, [8136, -1749], [8113, -1745]], [6, [8374, -1786], [8351, -1781]], [6, [8494, -1812], [8471, -1807]], [6, [8614, -1838], [8591, -1833]],
  [3.3, [8807, -1923], [8781, -1907]], [3.3, [9219, -1975], [9202, -1963]], [3, [9213, -1980], [9218, -2008]],
  [3.3, [9394, -2063], [9369, -2049]], [3.3, [9569, -2119], [9542, -2108]], [3.3, [9804, -2218], [9780, -2201]],
  [3.3, [9920, -2250], [9893, -2240]],
];

/** One rock, with five uneven sides that lean in. The side it lies on is left out. */
function rock(mesh: Mesh, [x, y, z]: V3, size: number, seed: number, p: Paint): void {
  const turn = chance(seed) * Math.PI;
  const [c, s] = [Math.cos(turn), Math.sin(turn)];
  const [wide, deep, high] = [size * mix(0.5, 0.68, chance(seed + 0.1)), size * mix(0.34, 0.55, chance(seed + 0.2)), size * mix(0.4, 0.68, chance(seed + 0.3))];
  const corner = (k: number, up: boolean): V3 => {
    // Clockwise on the map, which is anticlockwise seen from above.
    const a = -((k + mix(-0.3, 0.3, chance(seed + 0.4 + k * 0.07))) * Math.PI * 2) / 5;
    const r = up ? mix(0.45, 0.8, chance(seed + 0.9 + k * 0.05)) : mix(0.85, 1.1, chance(seed + 1.3 + k * 0.05));
    const [u, v] = [Math.cos(a) * wide * r, Math.sin(a) * deep * r];
    return [x + u * c - v * s, y + (up ? high * mix(0.75, 1.1, chance(seed + 1.7 + k * 0.09)) : -high * 0.45), z + u * s + v * c];
  };
  const round = [0, 1, 2, 3, 4];
  const [low, top] = [round.map((k) => corner(k, false)), round.map((k) => corner(k, true))];
  round.forEach((i) => {
    const j = (i + 1) % 5;
    mesh.quad(low[i]!, low[j]!, top[j]!, top[i]!, p);
  });
  mesh.quad(top[0]!, top[1]!, top[2]!, top[3]!, p);
  const [a, b, d] = [top[0]!, top[3]!, top[4]!].map((v) => mesh.vertex(v, [0, 0], p)) as [number, number, number];
  mesh.triangle(a, b, d);
}

function breakwater(site: Site, half: number, line: P[], seed: number): void {
  const { mesh } = site;
  const [a, b] = [line[0]!, line.at(-1)!];
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  const top = groundAt(site, ...along(a, b, 0.5)) + 0.75;
  const foot = half + 2.4;
  /** How high the heap is `d` metres along and `s` metres to the side. It is round at both ends. */
  const height = (d: number, s: number): number => {
    const past = Math.max(0, -d, d - length);
    const t = Math.min(1, Math.hypot(past, s) / foot);
    return mix(top, SEA - 0.7, Math.max(0, (t - 0.25) / 0.75) ** 1.15);
  };
  const place = (d: number, s: number): P => [a[0] + ux * d - uz * s, a[1] + uz * d + ux * s];
  // A plain mound, so that nothing shows between the rocks.
  const [rows, columns] = [Math.max(6, Math.round((length + foot * 2) / 4)), 6];
  const grid = Array.from({ length: columns + 1 }, (_, j) => Array.from({ length: rows + 1 }, (_, i): V3 => {
    const [d, s] = [mix(-foot, length + foot, i / rows), mix(foot, -foot, j / columns)];
    const [x, z] = place(d, s);
    return [x, height(d, s) - 0.35, z];
  }));
  mesh.sheet(grid, WET[0]!);
  const step = 1.4;
  let n = seed * 1000;
  for (let d = -foot + 0.4; d < length + foot; d += step) {
    for (let s = -foot + 0.4; s < foot; s += step) {
      n += 3;
      const [e, f] = [d + (chance(n) - 0.5) * 0.9, s + (chance(n + 1) - 0.5) * 0.9];
      const y = height(e, f);
      if (y < SEA - 0.45) continue;
      const [x, z] = place(e, f);
      const paints = y < SEA + 0.55 ? WET : ROCKS;
      rock(mesh, [x, y - 0.25, z], mix(1.4, 2.3, chance(n + 2)), n, paints[Math.floor(chance(n + 0.5) * paints.length)]!);
    }
  }
}

// --- Bedok Jetty ---------------------------------------------------------------

const RED = ['#7b443b', '#733e36'].map((c) => paint(c));
const STRIP = paint('#aaa093');
const DECK = paint('#aaa79d');
const PILE = paint('#8d8a80');
const GLOOM = paint('#2f322f');
const RAIL = paint('#2c6350', 'metal');
const POST = paint('#2b3230', 'metal');
const LIGHT = paint('#f2e3bd', 'plain', 'lamp');
const SLAB = paint('#b4b1a6');

/** The outline of the deck, in world metres, from the map. */
const JETTY: Ring = [
  [10036.6, -2348.5], [10053.6, -2301.1], [10161.9, -2012.6], [10156.4, -2003.3], [10140, -1997.4], [10143.3, -1988.5],
  [10200.5, -2009.8], [10197, -2019], [10179.8, -2012.4], [10170.9, -2015.9], [10062.8, -2305.2], [10045.5, -2351.5],
];
/** Where the walk leaves the beach. Before this the deck lies on land. */
const SHORE = -2322;
/** The two ends of the line down the middle of the walk, and of the platform at its head. */
const WALK: [P, P] = [[10041, -2350], [10166.2, -2014.2]];
const HEAD: [P, P] = [[10141.7, -1993], [10198.7, -2014.4]];

/** A green railing with thin bars, and a post about every two metres. */
function railing(site: Site, a: P, b: P, y: number): void {
  const { mesh, details } = site;
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  const [cx, cz] = along(a, b, 0.5);
  mesh.box(cx, cz, ux, uz, length, 0.05, y + 1.03, y + 1.08, RAIL, RAIL, true);
  mesh.box(cx, cz, ux, uz, length, 0.04, y + 0.14, y + 0.18, RAIL, RAIL, true);
  const n = Math.max(1, Math.round(length / 2.1));
  for (let i = 0; i <= n; i++) {
    const [x, z] = along(a, b, i / n);
    mesh.box(x, z, ux, uz, 0.06, 0.06, y - 0.05, y + 1.03, RAIL);
    if (i === n) break;
    for (let k = 1; k < 8; k++) {
      const [p, q] = along(a, b, (i + k / 8) / n);
      details.box(p, q, ux, uz, 0.032, 0.032, y + 0.18, y + 1.03, RAIL);
    }
  }
}

function jetty(site: Site): void {
  const { mesh, details, seats } = site;
  const at = into('156_125');
  const ring = JETTY.map(at);
  const outer = signedArea(ring) > 0 ? [...ring].reverse() : ring;
  const y = groundAt(site, ...at(along(...WALK, 0.6))) + 0.15;
  // The concrete lies below, and hides the ground's own boards. The paving lies on it.
  mesh.floor(outer, y, DECK);
  const path = ([a, b]: [P, P], half: number): void => {
    const [p, q] = [at(a), at(b)];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const [ux, uz] = [(q[0] - p[0]) / length, (q[1] - p[1]) / length];
    const spot = (d: number, s: number): V3 => [p[0] + ux * d - uz * s, y + 0.02, p[1] + uz * d + ux * s];
    const n = Math.round(length / 6);
    for (let i = 0; i < n; i++) {
      const [d, e] = [(i / n) * length, ((i + 1) / n) * length];
      for (const [s, t, colour] of [[-half, -1.9, RED[i % 2]!], [-1.9, 1.9, STRIP], [1.9, half, RED[(i + 1) % 2]!]] as const) {
        mesh.panel(spot(d, t), spot(e, t), spot(e, s), spot(d, s), colour);
      }
    }
  };
  path([WALK[0], along(...WALK, 0.985)], 4.2);
  path([along(...HEAD, 0.01), along(...HEAD, 0.99)], 4.3);

  // The edge: a deep beam, and dark between the piles, where the ground has a solid side.
  outer.forEach((p, i) => {
    const q = outer[(i + 1) % outer.length]!;
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const [ux, uz] = [(q[0] - p[0]) / length, (q[1] - p[1]) / length];
    const [nx, nz] = [-uz, ux];
    const off = (t: number, out: number): P => [mix(p[0], q[0], t) + nx * out, mix(p[1], q[1], t) + nz * out];
    const shore = at([0, SHORE])[1];
    // The share of this side that stands over the water.
    const crosses = (p[1] < shore) !== (q[1] < shore);
    const t = crosses ? (shore - p[1]) / (q[1] - p[1]) : 0;
    const [from, to] = p[1] < shore && q[1] < shore ? [0, 0] : !crosses ? [0, 1] : p[1] < shore ? [t, 1] : [0, t];
    if (to <= from) return;
    const [a, b] = [off(from, 0.12), off(to, 0.12)];
    mesh.wall(a, b, SEA - 0.6, y - 0.75, GLOOM);
    const [c, d] = [off(from, 0.3), off(to, 0.3)];
    const middle = along(c, d, 0.5);
    mesh.box(...middle, ux, uz, (to - from) * length + 0.3, 0.5, y - 0.8, y + 0.04, DECK, DECK, true);
    // Each row of piles carries a short beam across.
    const n = Math.max(1, Math.round(((to - from) * length) / 6));
    for (let k = 0; k < n; k++) {
      const s = mix(from, to, (k + 0.5) / n);
      mesh.box(...off(s, 0.42), ux, uz, 1, 0.7, y - 1.25, y - 0.8, DECK, DECK, true);
      mesh.turned(...off(s, 0.44), [[0.3, SEA - 0.8], [0.3, y - 1.25]], 7, PILE);
    }
    railing(site, off(from, -0.18), off(to, -0.18), y);
  });

  // Stone benches without backs, and lamps, in turn down both sides.
  const [p, q] = [at(WALK[0]), at(WALK[1])];
  const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const [ux, uz] = [(q[0] - p[0]) / length, (q[1] - p[1]) / length];
  const spot = (d: number, s: number): P => [p[0] + ux * d - uz * s, p[1] + uz * d + ux * s];
  for (let i = 0, d = 38; d < length - 12; i++, d += 13) {
    const side = i % 2 ? 1 : -1;
    const [x, z] = spot(d, side * 3.35);
    mesh.box(x, z, ux, uz, 1.8, 0.5, y + 0.34, y + 0.46, SLAB, SLAB, true);
    for (const k of [-0.6, 0.6]) details.box(x + ux * k, z + uz * k, ux, uz, 0.3, 0.42, y, y + 0.34, SLAB);
    if (chance(i + 60) < 0.5) seats?.push(x, y + 0.46, z, Math.atan2(uz * side, -ux * side));
    // src/modules/night/east-coast.ts has the light of these lamps.
    if (i % 2 === 0) lamp(site, spot(d + 6.5, side * 3.9), y);
  }
  // At the head they stand on the side of the sea, clear of the line that people ride.
  const [f, g] = [at(HEAD[0]), at(HEAD[1])];
  const wide = Math.hypot(g[0] - f[0], g[1] - f[1]);
  for (const t of [0.12, 0.88]) {
    const [x, z] = along(f, g, t);
    lamp(site, [x - ((g[1] - f[1]) / wide) * 3.7, z + ((g[0] - f[0]) / wide) * 3.7], y);
  }
}

/** The park's own lamp: a dark post with a head that widens upwards under a flat cap. */
function lamp(site: Site, [x, z]: P, y: number): void {
  site.mesh.turned(x, z, [[0.13, y], [0.13, y + 0.6], [0.06, y + 0.7], [0.05, y + 4.1]], 8, POST);
  site.mesh.turned(x, z, [[0.1, y + 4.1], [0.24, y + 4.5]], 10, LIGHT);
  site.mesh.turned(x, z, [[0.3, y + 4.5], [0.3, y + 4.56], [0.06, y + 4.68], [0, y + 4.68]], 10, POST);
}

// --- The lagoon ----------------------------------------------------------------

const STEEL = paint('#c3c8c8', 'metal');
const RAMP = paint('#dfe1dc');

/** The middle of the lagoon in world metres, and half its length and width. */
const LAGOON = { at: [9120, -2136] as P, half: [160, 88] as P };

/** Leaning lattice masts round the lagoon with the cable that pulls riders, and white ramps. Where each one stands is a guess. */
function cableSki(site: Site): void {
  const { mesh } = site;
  const [cx, cz] = into('152_125')(LAGOON.at);
  const on = (t: number, r: number): P => [cx + Math.cos(t * Math.PI * 2) * LAGOON.half[0] * r, cz + Math.sin(t * Math.PI * 2) * LAGOON.half[1] * r];
  const tips = [0.03, 0.2, 0.31, 0.53, 0.7, 0.81].map((t): V3 => {
    const [[x, z], [a, b]] = [on(t, 0.88), on(t, 0.8)];
    const l = Math.hypot(a - x, b - z);
    const [ux, uz] = [(a - x) / l, (b - z) / l];
    const tip: V3 = [x + ux * 2.4, SEA + 10, z + uz * 2.4];
    const foot = (u: number, v: number): V3 => [x + ux * u - uz * v, SEA - 0.8, z + uz * u + ux * v];
    const feet = [foot(0, -0.8), foot(0, 0.8), foot(1.4, 0)];
    for (const f of feet) mesh.tube([f, tip], 0.07, 5, STEEL);
    // The zigzag between the three legs.
    mesh.tube(Array.from({ length: 13 }, (_, k): V3 => {
      const f = feet[k % 3]!;
      const h = k / 13;
      return [mix(f[0], tip[0], h), mix(f[1], tip[1], h), mix(f[2], tip[2], h)];
    }), 0.035, 4, STEEL);
    mesh.tube([tip, [x - ux * 7, SEA - 0.6, z - uz * 7]], 0.025, 3, POST);
    return tip;
  });
  tips.forEach((a, i) => {
    const b = tips[(i + 1) % tips.length]!;
    mesh.tube([a, [(a[0] + b[0]) / 2, a[1] - 0.8, (a[2] + b[2]) / 2], b], 0.025, 3, POST);
  });
  for (const [t, r, long] of [[0.12, 0.6, 9], [0.4, 0.66, 12], [0.62, 0.62, 8], [0.9, 0.58, 14]] as const) {
    const [x, z] = on(t, r);
    const p = (u: number, v: number, h: number): V3 => [x + u, SEA + h, z + v];
    // A long low wedge with a flat top.
    const [half, wide] = [long / 2, 1.3];
    mesh.panel(p(-half, wide, -0.1), p(-half * 0.3, wide, 0.9), p(-half * 0.3, -wide, 0.9), p(-half, -wide, -0.1), RAMP);
    mesh.panel(p(-half * 0.3, wide, 0.9), p(half, wide, 0.9), p(half, -wide, 0.9), p(-half * 0.3, -wide, 0.9), RAMP);
    for (const v of [wide, -wide]) {
      const [a, b, c, d] = [p(-half, v, -0.1), p(half, v, -0.1), p(half, v, 0.9), p(-half * 0.3, v, 0.9)];
      if (v > 0) mesh.quad(a, b, c, d, RAMP);
      else mesh.quad(d, c, b, a, RAMP);
    }
    mesh.wall([x + half, z + wide], [x + half, z - wide], SEA - 0.1, SEA + 0.9, RAMP);
  }
}

// --- Ships ---------------------------------------------------------------------

const HULLS = ['#3a4652', '#6b3a34', '#2f3a36', '#4a4d52', '#7a4a3c', '#34424f'];
const HOUSE = paint('#d9d8d0');
const DECKS = ['#7c5b4c', '#6d7a72', '#8a6a4f'];

/**
 * Ships at anchor, in world metres, with the way the bow points in degrees. They lie several
 * kilometres out, further than the app draws, so these are small ones nearer by.
 */
const SHIPS: [x: number, z: number, heading: number, long: number][] = [
  [5150, -120, 82, 74], [5560, -40, 74, 92], [6060, -230, 88, 66], [6480, -330, 79, 88], [6930, -420, 71, 70], [7330, -620, 85, 94],
  [7820, -700, 76, 72], [8260, -820, 90, 86], [8690, -860, 80, 64], [9120, -1010, 73, 92], [9560, -1090, 86, 76], [9960, -1060, 78, 88],
];

function ship(site: Site, [x, z]: P, heading: number, long: number, seed: number): void {
  const { mesh } = site;
  const a = (heading * Math.PI) / 180;
  const [ux, uz] = [Math.sin(a), -Math.cos(a)];
  const at = (d: number, s: number): P => [x + ux * d - uz * s, z + uz * d + ux * s];
  const half = long * 0.075;
  const hull: Ring = [[-0.5, -0.8], [-0.47, -1], [0.38, -1], [0.45, -0.6], [0.5, 0], [0.45, 0.6], [0.38, 1], [-0.47, 1], [-0.5, 0.8]].map(([d, s]) => at(d! * long, s! * half));
  const ring = signedArea(hull) > 0 ? [...hull].reverse() : hull;
  const top = SEA + long * 0.055;
  mesh.prism(ring, SEA - 1, SEA + long * 0.012, paint('#7a3b32'), paint('#7a3b32'));
  mesh.prism(ring, SEA + long * 0.012, top, paint(HULLS[seed % HULLS.length]!), paint(DECKS[seed % DECKS.length]!));
  // The bridge stands at the stern, with a funnel behind it.
  mesh.box(...at(-long * 0.4, 0), ux, uz, long * 0.07, half * 1.7, top, top + long * 0.085, HOUSE);
  mesh.box(...at(-long * 0.385, 0), ux, uz, long * 0.035, half * 2, top + long * 0.085, top + long * 0.1, HOUSE);
  mesh.box(...at(-long * 0.455, 0), ux, uz, long * 0.025, half * 0.5, top, top + long * 0.1, paint(HULLS[(seed + 1) % HULLS.length]!));
  // Hatches with cranes between them, or the pipes of a tanker.
  if (seed % 3) for (let k = 0; k < 4; k++) mesh.box(...at(long * (-0.27 + k * 0.17), 0), ux, uz, long * 0.12, half * 1.3, top, top + long * 0.016, paint('#77746a'));
  else mesh.box(...at(long * 0.03, 0), ux, uz, long * 0.7, half * 0.25, top, top + long * 0.015, paint('#8d6f5d'));
  for (const d of seed % 3 ? [-0.18, 0, 0.17, 0.42] : [0.42]) mesh.box(...at(long * d, 0), ux, uz, long * 0.008, long * 0.008, top, top + long * 0.09, HOUSE);
}

// --- Shelters and other small buildings ----------------------------------------

/** Small square buildings by the beach. One is mapped as a shelter, the rest have its size. */
const SHELTERS = `
  4e26444c 2c3045a9 718909af 102e0a49 eb73e0e3 ff68f2ff 32198f8f e4a82266 931d84fb 9214c8c5 80ac3a3e 557c249b 14a72e8a 55a56708
  9cc1532e ccc16e30 4dc8a39f b522b5ad b26a19f3 28839c5a f62c9f50 108ebd73 744daea1 efe2036d e26bfcc9 e9dbc3c8 342b6d55 732eefd7
  c0b215a9 2473855b 755a66ae c4ad658e 2d7db8fe 01e447ec f0e8bcb8 7f168168 37eeb966
`.trim().split(/\s+/);
/** Buildings that the map gives no height, and that would come out as tall as the flats across the expressway. */
const LOW = `
  d92036f9 d71d6d1c 5e197bdc 45ac6f06 29eb0a4a 0d571db3 c001b8db aaf82f62 e9673ba5 a97e6a40 eec2fc59 b451f115 9e7615dd 8771988a
  677a641c c317d412 787041e7 5dae1d8f daa2504a 1c530f59 20f16894 e75aaacd 85a82dad 03718d41 4fa42340 b8ff7879 8c51af8c f7d7c5c9
  ce8ae8a0 fe9c1d9a 6649cbf9 4c433b2a 6c0e27ee b5e14ff9 db50a56b 7b0dff82 95fe9d16 fb9c6182 80cc4f61 67bce7c8 a159f0d9
  1104c919 133072b0 99e2bebb bf3ff053 a101ae69 141204b2 9aa61fe1 6d599334 76e78652 99869887 9a9be7ba 9c77d5e8 a019ff19
  78516a8d 5b3630fe 33f92f89 0193e338 7ab42f43 6963d7a7 0cec5b06 c5fd914e 43d06c90
  6bfb7ecc ffeb8d16 71f08a85 70cb552d 67b42165 56261399 df231414
  6aa074d3 5360d0bf be175683 edf48822 23d9d676 f7f342bc dcc11cf4 28823693
`.trim().split(/\s+/);

const TILES = paint('#7a4a39', 'roof');
const TIMBER = paint('#7b5a40');
const PLINTH = paint('#b5b0a4');

/** A picnic shelter: a tiled roof with four sides on four posts, and a table with benches under it. */
function shelter({ ring, ground, feature }: Block, site: Site): void {
  const { mesh, details, blockers, seats, dx, dz } = site;
  const here = (r: Ring): Ring => r.map(([x, z]) => [x + dx, z + dz]);
  const own = here(ring);
  const [cx, cz] = centroid(own);
  const y = ground + 0.12;
  mesh.prism(own, ground - 0.3, y, PLINTH);
  // The longest side gives the direction.
  let [ux, uz, long] = [1, 0, 0];
  own.forEach((a, i) => {
    const b = own[(i + 1) % own.length]!;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length > long) [ux, uz, long] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length, length];
  });
  const reach = (vx: number, vz: number): number => Math.max(...own.map(([x, z]) => Math.abs((x - cx) * vx + (z - cz) * vz)));
  const [half, side] = [reach(ux, uz), reach(-uz, ux)];
  const at = (u: number, v: number): P => [cx + ux * u - uz * v, cz + uz * u + ux * v];
  const eaves = y + 2.6;
  const box = (h: number, w: number): Ring => {
    const r: Ring = [at(-h, -w), at(h, -w), at(h, w), at(-h, w)];
    return signedArea(r) > 0 ? r.reverse() : r;
  };
  const edge = box(half + 0.5, side + 0.5);
  mesh.floor(edge, eaves, TIMBER, [], true);
  mesh.walls(edge, eaves, eaves + 0.16, TIMBER);
  mesh.pyramid(edge, eaves + 0.16, [cx, eaves + 0.5 + side * 0.62, cz], TILES);
  for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as P[]) {
    const [x, z] = at(u * (half - 0.45), v * (side - 0.45));
    mesh.box(x, z, ux, uz, 0.24, 0.24, y - 0.05, eaves + 0.05, PLINTH);
    blockers.circles.push([x, z, 0.17, ground - 0.5, eaves]);
  }
  mesh.box(cx, cz, ux, uz, 1.9, 0.8, y + 0.68, y + 0.75, TIMBER, TIMBER, true);
  details.box(cx, cz, ux, uz, 1.2, 0.16, y, y + 0.68, PLINTH);
  blockers.circles.push([...at(-0.55, 0), 0.45, ground - 0.5, y + 0.75], [...at(0.55, 0), 0.45, ground - 0.5, y + 0.75]);
  for (const k of [-1, 1]) {
    const [x, z] = at(0, k * 0.85);
    mesh.box(x, z, ux, uz, 1.9, 0.34, y + 0.38, y + 0.45, TIMBER, TIMBER, true);
    for (const e of [-0.6, 0.6]) details.box(...at(e, k * 0.85), ux, uz, 0.14, 0.24, y, y + 0.38, PLINTH);
    if (parseInt(feature.id.slice(0, 2), 16) % 3 === k + 1) seats?.push(...([x, y + 0.45, z] as V3), Math.atan2(-uz * k, ux * k));
  }
}

// --- Skate park ----------------------------------------------------------------

/** What the map calls buildings in the skate park are its ramps. */
const RAMPS = ['0b8bd185', 'b8bf74a1', '79bf3d3b', 'b72667ba'];
const CONCRETE = paint('#b99b7d');
const COPING = paint('#8e9596', 'metal');

/** A raised deck with curved ramps down its long sides. One photo shows them, from a distance, tan and about as high as a person. */
function ramp({ ring, ground }: Block, site: Site): void {
  const { mesh, blockers, dx, dz } = site;
  const own = ring.map(([x, z]): P => [x + dx, z + dz]);
  const high = 1.5;
  const [low, top] = [ground + 0.12, ground + 0.12 + high];
  mesh.prism(own, ground - 0.2, top, CONCRETE);
  own.forEach((a, i) => {
    const b = own[(i + 1) % own.length]!;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const solid = (p: P, q: P): void => void blockers.walls.push([...p, ...q, ground - 0.5, top]);
    if (length < 8) return solid(a, b);
    const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const at = (d: number, out: number, y: number): V3 => [a[0] + ux * d - uz * out, y, a[1] + uz * d + ux * out];
    // A quarter of a circle, flattened: steep at the deck and level at the foot.
    const curve = Array.from({ length: 7 }, (_, k): P => {
      const t = (k / 6) * (Math.PI / 2);
      return [2.6 * (1 - Math.cos(t)), top - high * Math.sin(t)];
    });
    const [from, to] = [0.3, length - 0.3];
    for (let k = 0; k < 6; k++) {
      const [[near, up], [far, down]] = [curve[k]!, curve[k + 1]!];
      mesh.panel(at(from, far, down), at(to, far, down), at(to, near, up), at(from, near, up), CONCRETE);
      mesh.quad(at(from, near, low), at(from, far, low), at(from, far, down), at(from, near, up), CONCRETE);
      mesh.quad(at(to, far, low), at(to, near, low), at(to, near, up), at(to, far, down), CONCRETE);
    }
    mesh.tube([at(from, 0.02, top), at(to, 0.02, top)], 0.05, 5, COPING);
    // A bike stops where the curve is too steep and high for its wheel.
    const face = [[0, 0], [0, 1], [length, 1], [length, 0]].map(([d, out]): P => { const [x, , z] = at(d!, out!, 0); return [x, z]; });
    for (let k = 0; k < 3; k++) solid(face[k]!, face[k + 1]!);
  });
}

// --- Amber Beacon Tower --------------------------------------------------------

const YELLOW = paint('#d9a520', 'metal');

/** The yellow look-out tower on the beach: two stairs that wind up round a post. Its measurements are guesses. */
function beacon(site: Site): void {
  const { mesh, details } = site;
  const tile = '140_121';
  const [x, z] = into(tile)([6113, -1184]);
  const y = groundAt(site, x, z);
  const [high, half] = [7.2, 3.1];
  mesh.turned(x, z, [[half + 0.6, y - 0.2], [half + 0.6, y + 0.1], [0, y + 0.1]], 20, PLINTH);
  mesh.turned(x, z, [[0.4, y], [0.4, y + high + 3.4]], 12, YELLOW);
  const n = 40;
  for (const start of [0, Math.PI]) {
    const on = (t: number, r: number, up: number): V3 => {
      const a = start + t * Math.PI * 1.75;
      return [x + Math.cos(a) * r, y + 0.1 + t * high + up, z + Math.sin(a) * r];
    };
    for (let i = 0; i < n; i++) {
      const [s, t] = [i / n, (i + 1) / n];
      const flat = (a: V3): V3 => [a[0], y + 0.1 + t * high, a[2]];
      const [a, b, c, d] = [flat(on(s, 0.4, 0)), flat(on(t, 0.4, 0)), flat(on(t, half, 0)), flat(on(s, half, 0))];
      mesh.quad(a, b, c, d, YELLOW);
      mesh.quad(d, c, b, a, YELLOW);
    }
    for (const up of [0, 0.55, 1.05]) mesh.tube(Array.from({ length: n / 2 + 1 }, (_, i) => on((i * 2) / n, half, up)), up ? 0.03 : 0.09, 5, YELLOW);
    for (let i = 1; i <= n; i += 1) details.tube([on(i / n, half, 0), on(i / n, half, 1.05)], 0.02, 4, YELLOW);
  }
  // The platform at the top with its rail and a round roof.
  const top = y + 0.1 + high;
  mesh.turned(x, z, [[0.4, top - 0.12], [half + 0.1, top - 0.12], [half + 0.1, top], [0.4, top]], 24, YELLOW);
  const round = (r: number, up: number): V3[] => Array.from({ length: 25 }, (_, i) => [x + Math.cos((i / 12) * Math.PI) * r, top + up, z + Math.sin((i / 12) * Math.PI) * r]);
  for (const up of [0.55, 1.05]) mesh.tube(round(half, up), 0.03, 5, YELLOW);
  mesh.turned(x, z, [[0.3, top + 2.75], [half + 0.3, top + 2.75], [half + 0.3, top + 2.85], [0.3, top + 3.4], [0, top + 3.4]], 24, YELLOW);
  site.blockers.circles.push([x, z, half * 0.8, y - 0.5, top + 3]);
}

const shelters = new Set(SHELTERS);

/** One model for each tile that something in a list stands in. */
function byTile<T>(name: string, list: T[], where: (item: T) => P, draw: (site: Site, item: T, at: (p: P) => P, i: number) => void): Model[] {
  return [...new Set(list.map((item) => tileAt(where(item))))].map((tile) => ({
    name: `${name} in ${tile}`,
    tile,
    build: (site) => list.forEach((item, i) => {
      if (tileAt(where(item)) === tile) draw(site, item, into(tile), i);
    }),
  }));
}

export default {
  draw(block, site) {
    const id = block.feature.id.slice(0, 8);
    if (shelters.has(id)) shelter(block, site);
    else if (RAMPS.includes(id)) ramp(block, site);
    else return false;
    return 'open';
  },
  corrections: {
    ...Object.fromEntries(SHELTERS.map((id): [string, Correction] => [id, { height: 3.4, look: { kind: 'canopy' }, why: 'A picnic shelter in East Coast Park, drawn in east-coast-park.ts' }])),
    ...Object.fromEntries(LOW.map((id): [string, Correction] => [id, { height: 4.2, why: 'Nothing but low buildings stands in East Coast Park. A guess' }])),
    '07c093b3': { height: 8, floors: 2, why: 'A beach resort of two storeys. A guess' },
    'cb6a2a1f': { height: 5, look: { colour: '#d9d8d2', accent: 'coral', roofColour: '#a93a32' }, why: 'The wake park by the lagoon, white with a red roof in photos of 2023' },
    ...Object.fromEntries(RAMPS.map((id): [string, Correction] => [id, { height: 1.7, look: { kind: 'canopy' }, why: 'A ramp in the skate park, drawn in east-coast-park.ts' }])),
    // Under the two long roofs of the food village.
    ...Object.fromEntries(['b64e2ecd', '0cbbe9f4', 'dbfc4f94', '0d4a34f7'].map((id): [string, Correction] => [id, { hide: true, why: 'The food village by the lagoon, drawn in tools/hawker/lagoon.ts' }])),
    ...Object.fromEntries(['d642bbb9', 'a015ad0d', 'bfddfc9a'].map((id): [string, Correction] => [id, { height: 6, floors: 1, look: { kind: 'house', colour: '#d9cdb8', roof: 'hip', roofColour: '#a5493a' }, why: 'Cream, with red tiles behind the trees, beside the food village in photos of 2023' }])),
    '82d2dad6': { hide: true, why: 'Amber Beacon Tower, drawn in east-coast-park.ts' },
  },
  models: [
    { name: 'Lagoon food village', tile: tileAt([9377, -2174]), build: (site) => lagoon(site, into(tileAt([9377, -2174]))) },
    { name: 'Cable in the lagoon', tile: '152_125', build: cableSki },
    { name: 'Amber Beacon Tower', tile: '140_121', build: beacon },
    { name: 'Bedok Jetty', tile: '156_125', build: jetty },
    ...byTile('Breakwater', BREAKWATERS, ([, ...line]) => along(line[0]!, line.at(-1)!, 0.5), (site, [half, ...line], at, i) => breakwater(site, half, line.map(at), i)),
    ...byTile('Ship', SHIPS, ([x, z]) => [x, z], (site, [x, z, heading, long], at, i) => ship(site, at([x, z]), heading, long, i)),
  ],
} satisfies Landmark;
