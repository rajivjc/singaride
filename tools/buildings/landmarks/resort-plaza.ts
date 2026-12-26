/**
 * The middle of the resort on Sentosa: the turning globe, the covered shopping streets under
 * glass and white fabric, two stone towers at their south end, the ribbed shells of the
 * oceanarium, and the three stations of the monorail. Checked against photos, except for the
 * oceanarium's far side. No sign carries a real brand: the globe says WONDERLAND.
 */
import { lettering } from '../../hdb/kit.ts';
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import { centroid, contains, orient, tidy, type P, type Ring } from '../shape.ts';
import { belt, lowest, sides, spot } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { LEAVES, STEEL, mix, paint, steps } from './kit.ts';
import { slab, streetBy } from './marina-kit.ts';
import { driveways } from './orchard-kit.ts';
import { PAVING, canopy, fronts, oval, palm, shops, type Part } from './sentosa-kit.ts';

const FORUM = 'e64f2c11';
const WALK = '7d963ee6';
/** The last station stands along the track, just west of the outline that the map gives for the bus stops below it. */
const BEACH: Ring = Array.from({ length: 24 }, (_, i): P => {
  const a = (-i / 24) * Math.PI * 2;
  const [u, v] = [Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.6 * 36, Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.6 * 10];
  return [-57 - 0.51 * u - 0.86 * v, 66 + 0.86 * u - 0.51 * v];
});

const SAND = paint('#c8ad82', 'tiles', 'white', 8);
const SMOOTH = paint('#cdb48c');
const TEAL = paint('#7ea9a4', 'plain', 'turquoise');
const TEAL_PANEL = paint('#8fb5ac', 'metal');
const FABRIC = paint('#dcdedb');
const PANES = paint('#a7bcbd', 'greenhouse', 'aluminium', 5);
const RED = paint('#8f3a31');
const BLUE = paint('#2f6fa3', 'metal');

// --- The globe -----------------------------------------------------------------

/** Land by ten degrees, from the north pole down and from 180 degrees west eastwards. */
const LAND = [
  '............####....................',
  '......#####.#####.......#..####.....',
  '.#########..###....##.##############',
  '.....######.##......#.#############.',
  '......#######......######.########..',
  '......######......#..#####.######.#.',
  '.......##.#.......#########.####....',
  '........##.......##########.##.#....',
  '..........###....#########...###....',
  '..........####.....#####.....#####..',
  '..........####.....####.#......###..',
  '..........####.....####.#....#####..',
  '..........###.......##.......##.##..',
  '..........##...................#..#.',
  '..........#.........................',
  '....................................',
  '....################################',
  '####################################',
];
const land = (lat: number, lon: number): number => {
  const [r, c] = [(90 - lat) / 10 - 0.5, (lon + 180) / 10 - 0.5];
  const [r0, c0] = [Math.floor(r), Math.floor(c)];
  const cell = (i: number, j: number): number => (LAND[Math.max(0, Math.min(17, i))]![(j + 36) % 36] === '#' ? 1 : 0);
  const [a, b] = [r - r0, c - c0];
  return mix(mix(cell(r0, c0), cell(r0, c0 + 1), b), mix(cell(r0 + 1, c0), cell(r0 + 1, c0 + 1), b), a);
};

function globe(site: Site): void {
  const { mesh, details, blockers } = site;
  const [cx, cz] = [12, 128];
  const y = lowest(site, [[cx, cz], [cx + 6, cz], [cx - 6, cz]]);
  const [R, cy] = [4.7, y + 6.3];
  const tilt = 0.41;
  const at = (lat: number, lon: number, r: number): V3 => {
    const [p, l] = [(lat / 180) * Math.PI, (lon / 180) * Math.PI];
    const [a, b, c] = [Math.cos(p) * Math.cos(l) * r, Math.sin(p) * r, -Math.cos(p) * Math.sin(l) * r];
    return [cx + a * Math.cos(tilt) - b * Math.sin(tilt), cy + a * Math.sin(tilt) + b * Math.cos(tilt), cz + c];
  };
  mesh.sheet(steps(18).map((t) => steps(36).map((u) => at(-90 + t * 180, -180 + u * 360, R - 0.1))), paint('#1f4f86', 'greenhouse', 'blue', 3), [16, 8]);
  for (let lon = -180; lon < 180; lon += 15) details.tube(steps(16).map((t) => at(-80 + t * 160, lon, R)), 0.035, 3, BLUE);
  for (let lat = -75; lat <= 75; lat += 15) details.tube(steps(30).map((t) => at(lat, -180 + t * 360, R)), 0.035, 3, BLUE);
  // Continents of beaten gold stand a little proud of the lattice.
  const gold = paint('#b08a56', 'gold');
  const step = 4;
  for (let lat = -88; lat < 88; lat += step) {
    for (let lon = -180; lon < 180; lon += step) {
      const ragged = 0.5 + 0.09 * Math.sin(lat * 1.7 + lon * 0.9);
      if (land(lat + step / 2, lon + step / 2) < ragged) continue;
      const q = (a: number, b: number): V3 => at(a, b, R + 0.1 + 0.05 * Math.sin(a * 0.9) * Math.cos(b * 0.7));
      mesh.quad(q(lat, lon), q(lat, lon + step), q(lat + step, lon + step), q(lat + step, lon), gold, [lon / 40, lat / 40, (lon + step) / 40, (lat + step) / 40]);
    }
  }
  // Big letters hang in a belt around it, tilted the other way.
  const word = 'WONDERLAND';
  const face = paint('#c09a55', 'plain', 'white');
  [...word].forEach((c, i) => {
    const a = Math.PI * 0.5 + 1.28 * (1 - (2 * i) / (word.length - 1));
    const [nx, nz] = [Math.cos(a), Math.sin(a)];
    const h = cy - 0.2 - (i / (word.length - 1) - 0.5) * 1.6;
    const [x, z] = [cx + nx * (R + 0.95), cz + nz * (R + 0.95)];
    mesh.box(x, z, -nz, nx, 1.15, 0.34, h - 0.85, h + 0.85, face, face, true);
    lettering(mesh, c, x + nx * 0.18, z + nz * 0.18, { nx, nz }, h - 0.7, 1.4, face, 1.1);
    details.tube([[cx + nx * R, h, cz + nz * R], [x, h, z]], 0.08, 4, STEEL);
  });
  mesh.turned(cx, cz, [[1.1, y], [0.7, y + 0.9], [0.5, y + 1.7]], 12, paint('#39424a', 'metal'));
  // A stepped stone basin with water, a rail and low jets of mist.
  mesh.turned(cx, cz, [[9.4, y], [9.4, y + 0.42], [8.6, y + 0.42], [8.6, y + 0.85], [8, y + 0.85], [8, y + 0.4]], 40, paint('#c2b49a', 'granite', 'white', 4), [12, 1]);
  mesh.floor(oval(cx, cz, 8.02, 8.02, 0, 40), y + 0.6, paint('#4f8591', 'sheer', 'aluminium', 3));
  details.tube(steps(40).map((t): V3 => [cx + Math.cos(t * 6.283) * 9, y + 1.25, cz + Math.sin(t * 6.283) * 9]), 0.05, 5, STEEL);
  for (let i = 0; i < 20; i++) { const a = (i / 20) * 6.283; details.turned(cx + Math.cos(a) * 9, cz + Math.sin(a) * 9, [[0.04, y + 0.42], [0.04, y + 1.25]], 5, STEEL); }
  blockers.circles.push([cx, cz, 9.4, y - 0.5, y + 1.2]);
  for (const [x, z] of [[-1, 116], [25, 137], [2, 142], [26, 118]] as const) if (!streetBy(site, [x, z], 0.6)) palm(site, x, z, y, 8.5, x + z);
}

// --- Streets under glass --------------------------------------------------------

/** Arched roofs over the strips a covered street is mapped in. Each strip gets one arch between its long edges. */
function arches(site: Site, quads: Ring[], y: (k: number) => number, rise: number, cover: Paint, rib: Paint, o: { legs?: number; each?: number } = {}): void {
  const { mesh, details, blockers } = site;
  quads.forEach((quad, k) => {
    const [cx, cz] = centroid(quad);
    // Its long way is across the street.
    const long = sides(quad).filter((s) => s.length > 0.5).reduce((a, b) => (b.length > a.length ? b : a));
    const [ux, uz] = long.t;
    const us = quad.map(([x, z]) => (x - cx) * ux + (z - cz) * uz);
    const [lo, hi] = [Math.min(...us), Math.max(...us)];
    // The strip's two edges at a share of its length, found from the outline so that bends stay closed.
    const edge = (u: number): [P, P] => {
      const at = lo + 0.02 + (hi - lo - 0.04) * u;
      const hits: number[] = [];
      quad.forEach((p, i) => {
        const q = quad[(i + 1) % quad.length]!;
        const [a, b] = [(p[0] - cx) * ux + (p[1] - cz) * uz - at, (q[0] - cx) * ux + (q[1] - cz) * uz - at];
        if (a * b > 0 || a === b) return;
        const t = a / (a - b);
        hits.push(-(mix(p[0], q[0], t) - cx) * uz + (mix(p[1], q[1], t) - cz) * ux);
      });
      const [m, n] = [Math.min(...hits, 0), Math.max(...hits, 0)];
      return [[cx + ux * at - uz * n, cz + uz * at + ux * n], [cx + ux * at - uz * m, cz + uz * at + ux * m]];
    };
    const n = 10;
    const base = y(k);
    const point = (u: number, side: number, lift = 0): V3 => {
      const [a, b] = edge(u);
      const h = base + Math.sin(Math.PI * u) ** 0.75 * rise + Math.sin(Math.PI * side) * rise * 0.16 + lift;
      return [mix(a[0], b[0], side), h, mix(a[1], b[1], side)];
    };
    mesh.sheet([1, 0.5, 0].map((side) => steps(n).map((u) => point(u, side))), cover, [Math.max(1, Math.round((hi - lo) / 6)), 1], true);
    for (const side of k % (o.each ?? 1) ? [] : [0, 1]) mesh.tube(steps(n).map((u) => point(u, side)), 0.2, 4, rib);
    details.tube(steps(n).map((u) => point(u, 0.5, -0.15)), 0.1, 3, rib);
    if (!o.legs) return;
    for (const u of [0.03, 0.97]) {
      if (k % 2) continue;
      const p = point(u, 0.5);
      if (streetBy(site, [p[0], p[2]], 0.6)) continue;
      const g = lowest(site, [[p[0], p[2]]]);
      mesh.turned(p[0], p[2], [[0.3, g - 0.2], [0.26, base + 0.1]], 8, rib);
      blockers.circles.push([p[0], p[2], 0.32, g - 0.5, base]);
      for (const side of [0, 1]) { const q = point(u < 0.5 ? 0.16 : 0.84, side); mesh.tube([[p[0], base - 2.4, p[2]], q], 0.1, 4, rib); }
    }
  });
}

/** Stone fronts two floors high, with green panels, planted ledges and red signs. */
function stoneFront(site: Site, parts: Part[], y: number, key: string): void {
  const { mesh, details } = site;
  // Streets run on from one part into the next.
  const drives = driveways(site, parts[0]!.ring, y, parts.slice(1).map((p) => p.ring));
  parts.forEach((part, k) => {
    fronts(parts, part, 0).forEach((f, i) => {
      if (f.foot > 0) return;
      shops(site, f.line, y, y + 5, `${key}/${k}/${i}`, { rooms: ['cloth', 'jewels', 'gallery', 'lounge'], bay: 6, stone: '#c8ad82', drives, names: true });
      for (const s of sides(f.line).slice(0, -1)) {
        mesh.wall(s.a, s.b, y + 5, y + part.top, TEAL_PANEL);
        slab(mesh, s, -0.2, s.length + 0.2, y + 5, y + 5.7, -0.1, 0.7, SMOOTH);
        slab(mesh, s, -0.2, s.length + 0.2, y + part.top - 0.9, y + part.top + 0.2, -0.1, 0.6, SMOOTH);
        const n = Math.max(1, Math.round(s.length / 7));
        for (let q = 0; q <= n; q++) {
          const u = Math.min(s.length - 0.5, Math.max(0.5, (s.length * q) / n));
          if (s.length > 2 && !streetBy(site, spot(s, u, 0.4), 0.6)) slab(mesh, s, u - 0.5, u + 0.5, y - 0.2, y + part.top, 0, 0.5, SAND);
          if (q < n && s.length > 5) {
            slab(details, s, u + 1.2, u + s.length / n - 1.2, y + 5.7, y + 6.3, 0.05, 0.7, SMOOTH);
            slab(details, s, u + 1.3, u + s.length / n - 1.3, y + 5.4, y + 6.8, 0.15, 0.95, LEAVES);
          }
        }
      }
    });
    mesh.floor(part.ring, y + part.top - 0.2, PAVING);
  });
}

function covered(site: Site): void {
  const { mesh, city } = site;
  const y = lowest(site, [[160, 40], [150, 180]]);
  const cut = (id: string, i: number, soft = 0.4): Ring => tidy(city.outline('103_103', id, i), soft);
  // The bigger hall: thirteen glass shells over stone fronts.
  const forum: Part[] = [{ ring: tidy(city.outline('103_103', FORUM), 1.5), top: 11 }];
  stoneFront(site, forum, y, 'forum');
  arches(site, Array.from({ length: 13 }, (_, i) => cut(FORUM, i)), (k) => y + 11.6 + (k % 2) * 0.5, 7, PANES, TEAL);
  // The walk between the hotels, under white fabric.
  const strips = [0, 1, 35, 36, 2, 3, 7];
  const walk: Part[] = strips.map((i) => ({ ring: cut(WALK, i), top: 9 }));
  stoneFront(site, walk, y, 'walk');
  arches(site, walk.map((p) => p.ring), (k) => y + 9.6 + (k % 2) * 0.4, 6.5, FABRIC, TEAL);
  // Lighter glass over the ways around the pool, open below.
  const open = [4, 5, 6, 8, 9, 12, 14, 16, 19, 25, 27, 29, 32, 34, 37, 39, 40, 41, 42, 43, 44, 33, 30, 28, 26, 11, 13, 15, 17, 18, 22, 24, 20].map((i) => cut(WALK, i, 0.15));
  arches(site, open, (k) => y + 7 + (k % 2) * 0.05, 1.6, PANES, TEAL, { legs: 1, each: 2 });

  // The round dome where they meet.
  const hub = cut(WALK, 31, 0.6);
  const [hx, hz] = centroid(hub);
  mesh.turned(hx, hz, [[9.8, y + 9], [9, y + 12], [6.5, y + 14.6], [3, y + 16], [0, y + 16.4]], 20, PANES, [10, 3]);
  mesh.turned(hx, hz, [[0, y + 16.35], [6.4, y + 14.5], [9.7, y + 9]], 20, PANES, [10, 3]);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * 6.283;
    mesh.tube([[9.8, 9], [9.1, 12], [6.6, 14.7], [3, 16.1], [0, 16.5]].map(([r, h]): V3 => [hx + Math.cos(a) * r!, y + h!, hz + Math.sin(a) * r!]), 0.16, 4, TEAL);
    if (i % 2 || streetBy(site, [hx + Math.cos(a) * 9.6, hz + Math.sin(a) * 9.6], 0.6)) continue;
    mesh.turned(hx + Math.cos(a) * 9.6, hz + Math.sin(a) * 9.6, [[0.3, y - 0.2], [0.26, y + 9.1]], 8, TEAL);
    site.blockers.circles.push([hx + Math.cos(a) * 9.6, hz + Math.sin(a) * 9.6, 0.32, y - 0.5, y + 9]);
  }

  // Two stone towers with fans of green fins, at the end towards the road.
  for (const [x, z] of [[108, 226], [149, 247]] as const) {
    const [t, n]: [P, P] = [[0.87, 0.5], [-0.5, 0.87]];
    mesh.box(x, z, t[0], t[1], 10.5, 10.5, y - 0.2, y + 22, SAND);
    for (const k of [-3.2, 0, 3.2]) for (const s of [-1, 1]) {
      mesh.box(x + t[0] * k + n[0] * 5.3 * s, z + t[1] * k + n[1] * 5.3 * s, t[0], t[1], 1.5, 0.3, y + 4, y + 19.5, paint('#4e6a6a', 'curtain', 'aluminium', 9));
      mesh.box(x + n[0] * k + t[0] * 5.3 * s, z + n[1] * k + t[1] * 5.3 * s, n[0], n[1], 1.5, 0.3, y + 4, y + 19.5, paint('#4e6a6a', 'curtain', 'aluminium', 9));
    }
    for (const h of [5.4, 20.6]) mesh.box(x, z, t[0], t[1], 11.3, 11.3, y + h, y + h + 0.7, SMOOTH, SMOOTH, true);
    mesh.turned(x, z, [[2.6, y + 22], [2.4, y + 24.5], [3.8, y + 26.6], [4.9, y + 27.4], [4.9, y + 27.8], [0, y + 28.2]], 14, TEAL);
    for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; mesh.tube([[x + Math.cos(a) * 3, y + 22, z + Math.sin(a) * 3], [x + Math.cos(a) * 2.9, y + 25, z + Math.sin(a) * 2.9], [x + Math.cos(a) * 4.8, y + 27.5, z + Math.sin(a) * 4.8]], 0.15, 4, FABRIC); }
  }
}

/** The glass arcade at the start of the studio park, with its stone gate. */
function studioStreet(site: Site): void {
  const { mesh, details, city } = site;
  const y = lowest(site, [[60, 95], [120, 130]]);
  const quads = [24, 27, 28, 29, 30, 26, 25, 23, 22, 21, 20, 19, 18, 17, 16, 15, 13, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((i) => tidy(city.outline('104_103', 'def3ed74', i), 0.2));
  arches(site, quads, (k) => y + 16 + (k % 2) * 0.12, 5, PANES, FABRIC, { legs: 1, each: 2 });
  // Two white piers and a lintel, with red louvres above.
  const s = sides([[43, 112], [30, 97]])[0]!;
  const gate = paint('#d8d3c6');
  for (const u of [-8, s.length + 8]) {
    const p = spot(s, u);
    if (streetBy(site, p, 3)) continue;
    mesh.box(...p, s.t[0], s.t[1], 5, 5, y - 0.2, y + 17, gate);
    for (let h = 4; h < 17; h += 3) mesh.box(...p, s.t[0], s.t[1], 5.5, 5.5, y + h, y + h + 0.35, gate, gate, true);
    mesh.turned(p[0], p[1], [[1.6, y + 17], [1.6, y + 19], [3, y + 20.2], [3, y + 20.7], [0, y + 21]], 12, STEEL);
  }
  slab(mesh, s, -6, s.length + 6, y + 9.5, y + 15.5, -1.2, 1.2, gate);
  slab(mesh, s, -7, s.length + 7, y + 15.5, y + 16.4, -1.7, 1.7, gate);
  for (let u = -5; u < s.length + 5; u += 1.1) slab(details, s, u, u + 0.5, y + 16.4, y + 19.4, -0.4, 0.4, RED);
  slab(mesh, s, -7, s.length + 7, y + 19.4, y + 19.9, -1.6, 1.6, paint('#9c4a3c', 'metal'));
  const [x, z] = spot(s, s.length / 2, 1.24);
  lettering(mesh, 'STUDIOS', x, z, { nx: s.n[0], nz: s.n[1] }, y + 11.4, 2.1, paint('#d8d3c6', 'plain', 'charcoal'), s.length + 6);
}

// --- The oceanarium ---------------------------------------------------------------

function oceanarium(site: Site): void {
  const { mesh, details, city } = site;
  const ring = tidy(city.outline('103_104', 'c1af974e'), 1);
  const y = lowest(site, ring);
  const drives = driveways(site, ring, y);
  shops(site, [...ring, ring[0]!], y, y + 6, 'ocean', { rooms: ['lobby', 'gallery'], bay: 9, stone: '#b9b2a4', metal: '#2f4a52', drives });
  mesh.walls(ring, y + 6, y + 9, paint('#5a8791', 'sheer', 'turquoise', 5));
  belt(mesh, ring, y + 5.8, 0.6, 1.6, FABRIC);
  mesh.floor(ring, y + 9, PAVING);
  // Pointed shells, each a little lower than the one before, from the entrance to the sea.
  const [from, to]: [P, P] = [[224, 160], [186, 58]];
  const l = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const [t, n]: [P, P] = [[(to[0] - from[0]) / l, (to[1] - from[1]) / l], [-(to[1] - from[1]) / l, (to[0] - from[0]) / l]];
  const reach = (d: number, side: number): number => {
    const [x, z] = [from[0] + t[0] * d, from[1] + t[1] * d];
    let r = 4;
    while (r < 60 && contains(ring, x + n[0] * r * side, z + n[1] * r * side)) r += 1;
    return r;
  };
  const count = 7;
  const blue = paint('#4f8c98', 'metal', 'turquoise');
  const [N, M] = [14, 5];
  for (let k = 0; k < count; k++) {
    const [d0, d1] = [(k / count) * l - 3, ((k + 1.25) / count) * l];
    const tall = 24 - k * 1.7;
    const point = (u: number, v: number, lift = 0): V3 => {
      const d = mix(d0, d1, v);
      const [a, b] = [reach(Math.min(l - 2, Math.max(2, d)), 1) + 2, reach(Math.min(l - 2, Math.max(2, d)), -1) + 2];
      const across = mix(a, -b, u);
      // A pointed arch, highest at the front of each shell.
      const curve = (1 - Math.abs(2 * u - 1) ** 1.7) ** 0.72;
      const h = y + 5 + curve * (tall * (1 - v * 0.34)) + lift;
      return [from[0] + t[0] * d + n[0] * across, h, from[1] + t[1] * d + n[1] * across];
    };
    mesh.sheet(steps(M).map((v) => steps(N).map((u) => point(u, v))), k % 2 ? paint('#d3d9d8', 'metal') : blue, [12, 3], true);
    mesh.tube(steps(N).map((u) => point(u, 0)), k ? 0.42 : 0.85, 6, FABRIC);
    for (let i = 1; i < N; i++) (i % 2 ? details : mesh).tube(steps(3).map((v) => point(i / N, v, 0.08)), 0.14, 4, k % 2 ? blue : FABRIC);
    if (k) continue;
    // The tall mouth over the plaza is glazed, set back a little.
    for (let i = 0; i < N; i++) {
      const [a, b] = [point(i / N, 0.35, -0.4), point((i + 1) / N, 0.35, -0.4)];
      const g = paint('#37707c', 'sheer', 'turquoise', 11);
      const f = y + 6;
      if (Math.max(a[1], b[1]) < f + 0.2) continue;
      const q: [V3, V3, V3, V3] = [[a[0], f, a[2]], [b[0], f, b[2]], [b[0], Math.max(f, b[1]), b[2]], [a[0], Math.max(f, a[1]), a[2]]];
      mesh.quad(...q, g, [i / 4, 0, i / 4 + 0.25, (a[1] - f) / 8]);
      mesh.quad(q[1], q[0], q[3], q[2], g, [i / 4, 0, i / 4 + 0.25, (a[1] - f) / 8]);
    }
  }
}

// --- Stations ----------------------------------------------------------------------

/** A station on legs: a deck level with the train's floor under a white shell on blue columns. */
function station(site: Site, outline: Ring, beam: number): void {
  const { mesh, details, blockers } = site;
  const ring = tidy(outline, 0.8);
  const y = lowest(site, ring);
  const deck = beam + 0.2;
  const long = sides(ring).reduce((a, b) => (b.length > a.length ? b : a));
  const [t, n] = [long.t, long.n];
  const [cx, cz] = centroid(ring);
  const edge = (k: number, side: number): number => { let r = 0; while (r < 40 && contains(ring, cx + t[0] * k + n[0] * r * side, cz + t[1] * k + n[1] * r * side)) r += 0.5; return r; };
  const us = ring.map(([x, z]) => (x - cx) * t[0] + (z - cz) * t[1]);
  const [lo, hi] = [Math.min(...us), Math.max(...us)];
  // Two platforms either side of the tracks, which stay open in the middle.
  for (const side of [-1, 1]) {
    const m = 18;
    const rows = steps(m).map((u) => { const k = mix(lo + 0.5, hi - 0.5, u); return [k, Math.max(4.4, edge(k, side))] as const; });
    const at = (k: number, r: number): P => [cx + t[0] * k + n[0] * r * side, cz + t[1] * k + n[1] * r * side];
    for (let i = 0; i < m; i++) {
      const [[k0, r0], [k1, r1]] = [rows[i]!, rows[i + 1]!];
      const quad: Ring = [at(k0, 3.9), at(k1, 3.9), at(k1, r1), at(k0, r0)];
      const o = side > 0 ? quad : [...quad].reverse();
      const flip = (o[1]![0] - o[0]![0]) * (o[2]![1] - o[1]![1]) - (o[1]![1] - o[0]![1]) * (o[2]![0] - o[1]![0]) > 0 ? [...o].reverse() : o;
      if (r0 - 3.9 > 0.3 || r1 - 3.9 > 0.3) {
        mesh.floor(flip, deck, PAVING);
        mesh.floor(flip, deck - 0.9, paint('#b9b6ad'), [], true);
      }
      const [a, b] = side > 0 ? [at(k0, r0), at(k1, r1)] : [at(k1, r1), at(k0, r0)];
      for (const [p, q] of [[a, b], [b, a]] as const) mesh.wall(p, q, deck - 0.9, deck + 0.1, paint('#c6c3ba'));
      const [e, f] = [at(k0, 3.9), at(k1, 3.9)];
      for (const [p, q] of [[e, f], [f, e]] as const) mesh.wall(p, q, deck - 0.9, deck + 1.2, paint('#a5b3b5', 'sheer', 'aluminium', 9));
      details.tube([[a[0], deck + 1.2, a[1]], [b[0], deck + 1.2, b[1]]], 0.05, 4, STEEL);
      if (i % 3 !== 1) continue;
      const r = Math.max(4.6, (r0 + r1) / 2 - 1);
      const p = at((k0 + k1) / 2, r);
      if (!streetBy(site, p, 0.8)) { mesh.turned(...p, [[0.5, y - 0.2], [0.5, deck - 0.8]], 10, paint('#c6c3ba')); blockers.circles.push([...p, 0.52, y - 0.5, deck]); }
      mesh.turned(...p, [[0.2, deck], [0.2, deck + 5.4]], 8, BLUE);
      for (const [du, dr] of [[-2.6, 1.4], [2.6, 1.4], [0, -2.8]] as const) { const q = at((k0 + k1) / 2 + du, r + dr); mesh.tube([[p[0], deck + 3.8, p[1]], [q[0], deck + 5.9 + (dr < 0 ? 0.6 : 0), q[1]]], 0.1, 5, BLUE); }
    }
  }
  // The roof: one long shell with raised ends.
  const m = 20;
  const cover = (u: number, v: number, lift: number): V3 => {
    const k = mix(lo - 2.5, hi + 2.5, u);
    const inner = Math.max(lo + 1, Math.min(hi - 1, k));
    const taper = Math.min(1, 0.35 + 4 * Math.min(u, 1 - u));
    const r = mix(-(Math.max(4.4, edge(inner, -1)) + 1.8), Math.max(4.4, edge(inner, 1)) + 1.8, v) * taper;
    const h = deck + 5.5 + Math.sin(v * Math.PI) * 2.5 + Math.abs(2 * u - 1) ** 2.4 * 1.8 + lift;
    return [cx + t[0] * k + n[0] * r, h, cz + t[1] * k + n[1] * r];
  };
  const rows = steps(6);
  const up = rows.map((v) => steps(m).map((u) => cover(u, 1 - v, 0.25)));
  mesh.sheet(up, paint('#d3d6d3', 'metal'), [12, 4]);
  mesh.sheet([...rows].reverse().map((v) => steps(m).map((u) => cover(u, 1 - v, 0))), FABRIC, [6, 2]);
  for (const v of [0, 1]) mesh.tube(steps(m).map((u) => cover(u, v, 0.12)), 0.2, 5, FABRIC);
  // Stairs and a lift down to the street at one end, where no road runs.
  for (const end of [lo + 5, hi - 5]) {
    const r = edge(end, 1) + 1.6;
    const p: P = [cx + t[0] * end + n[0] * r, cz + t[1] * end + n[1] * r];
    if (streetBy(site, p, 2.2)) continue;
    mesh.box(...p, t[0], t[1], 2.8, 2.8, y - 0.2, deck + 3.4, paint('#8fa6ac', 'curtain', 'aluminium', 7), FABRIC);
    break;
  }
}

/** The bus stands beside the beach station: glass roofs on blue columns, and a pale stone tower. */
function busStands(site: Site): void {
  const { mesh } = site;
  const ring = tidy(site.city.outline('103_101', 'df0828af'), 1);
  const y = lowest(site, ring);
  const strips: [P, P][] = [[[-34, 46], [18, 52]], [[-38, 66], [46, 72]], [[-38, 88], [46, 94]]];
  for (const [a, b] of strips) {
    const roof: Ring = [[a[0], a[1] - 4], [a[0], a[1] + 7], [b[0], b[1] + 7], [b[0], b[1] - 4]];
    const legs: P[] = [];
    for (let k = 0.06; k < 1; k += 0.11) for (const v of [-2.5, 5.5]) { const p: P = [mix(a[0], b[0], k), mix(a[1], b[1], k) + v]; if (!streetBy(site, p, 0.8)) legs.push(p); }
    canopy(site, orient(roof), y + 5.4, 0.3, FABRIC, legs, y, BLUE, 0.2);
    for (const v of [-4, 7]) mesh.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + v, 1, (b[1] - a[1]) / (b[0] - a[0]), b[0] - a[0], 0.25, y + 5.3, y + 5.9, TEAL_PANEL);
  }
  const tower: P = [-46, 44];
  if (streetBy(site, tower, 5)) return;
  mesh.box(...tower, 0.51, 0.86, 7, 6, y - 0.2, y + 17, SAND, SMOOTH);
  mesh.box(...tower, 0.51, 0.86, 7.8, 6.8, y + 17, y + 17.6, FABRIC, FABRIC, true);
}

const why = 'Modelled by hand in resort-plaza.ts';
export default {
  models: [
    { name: 'Resort: globe', tile: '104_103', build: globe },
    { name: 'Resort: covered streets', tile: '103_103', build: covered },
    { name: 'Resort: studio street', tile: '104_103', build: studioStreet },
    { name: 'Resort: oceanarium', tile: '103_104', build: oceanarium },
    { name: 'Resort World station', tile: '104_103', build: (site) => station(site, site.city.outline('104_103', '30b8d55e'), lowest(site, [[0, 170]]) + 7.6) },
    { name: 'Imbiah station', tile: '103_102', build: (site) => station(site, site.city.outline('103_102', '31d4fff2'), lowest(site, [[345, 90]]) + 7.6) },
    { name: 'Beach station bus stands', tile: '103_101', build: busStands },
    { name: 'Beach station', tile: '103_101', build: (site) => station(site, orient(BEACH), lowest(site, [[-57, 66]]) + 7.6) },
  ],
  corrections: {
    [FORUM]: { hide: true, why },
    [WALK]: { hide: true, why },
    def3ed74: { hide: true, why },
    c1af974e: { hide: true, why },
    df0828af: { hide: true, why },
    '30b8d55e': { hide: true, why },
    '31d4fff2': { hide: true, why },
  },
} satisfies Landmark;
