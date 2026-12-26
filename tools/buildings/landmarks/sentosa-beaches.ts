/**
 * The beach side of Sentosa: the white crescent hotel at the western end, the old fort with its
 * high steel walkway, the vaulted beach pavilions, the lifeguard huts, the jumping tower, the
 * rope bridge with two lookouts at the southern tip, and the other hotels. The pavilions, the
 * lookouts, the bridge and the fort's houses were checked against photos. Guessed: the steel
 * walkway, the jumping tower, and the colours and floor counts of the hotels.
 */
import { lettering } from '../../hdb/kit.ts';
import type { Site } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { centroid, orient, rectangle, tidy, type P, type Ring } from '../shape.ts';
import { belt, lowest, roof, sides, spot, type Side } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { DARK, groundAt, mix, paint, steps } from './kit.ts';
import { HOTEL, balconies, slab, streetBy } from './marina-kit.ts';
import { driveways, withDrives } from './orchard-kit.ts';
import { canopy, shops } from './sentosa-kit.ts';

const WHITE = paint('#dcdad2');
const TIMBER = paint('#7a5c41', 'metal');
const PLANKS = paint('#8d7051', 'metal');
const THATCH = paint('#6e5a45', 'metal');
const ROPE = paint('#b7a583');
const GLASS = paint('#6d8790', 'curtain', 'aluminium', HOTEL);

const seat = (site: Site, [x, z]: P, radius: number, y: number, top: number): void => { site.blockers.circles.push([x, z, radius, y - 0.5, top]); };

/** A tiled or thatched hipped roof over a square, on wide eaves. */
function hat(mesh: Mesh, x: number, z: number, [ux, uz]: P, half: number, y: number, rise: number, p: Paint): void {
  const ring = orient(rectangle(x, z, ux, uz, half, half));
  mesh.floor(ring, y, TIMBER, [], true);
  mesh.walls(ring, y, y + 0.18, p);
  mesh.pyramid(ring, y + 0.18, [x, y + rise, z], p);
}

// --- The rope bridge and the two lookouts ---------------------------------------------

function ropeBridge(site: Site): void {
  const { mesh, details } = site;
  const [a, b]: [P, P] = [[55.5, 222.5], [120.5, 160.7]];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [t, n]: [P, P] = [[(b[0] - a[0]) / l, (b[1] - a[1]) / l], [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]];
  const at = (u: number, v: number): P => [a[0] + t[0] * u + n[0] * v, a[1] + t[1] * u + n[1] * v];
  const deck = (u: number): number => groundAt(site, ...at(u, 0));
  for (const u of [0, l]) for (const v of [-1.75, 1.75]) {
    const p = at(u, v);
    const y = deck(u);
    mesh.box(p[0], p[1], t[0], t[1], 0.42, 0.42, y - 3, y + 4.4, TIMBER);
    seat(site, p, 0.3, y, y + 4);
  }
  for (const u of [0, l]) mesh.box(...at(u, 0), n[0], n[1], 4.4, 0.34, deck(u) + 3.9, deck(u) + 4.25, TIMBER, TIMBER, true);
  for (const v of [-1.62, 1.62]) {
    const cable = (k: number): number => mix(deck(0), deck(l), k) + 1.35 + 2.7 * (2 * k - 1) ** 2;
    mesh.tube(steps(24).map((k): V3 => { const p = at(k * l, v); return [p[0], cable(k), p[1]]; }), 0.07, 5, ROPE);
    const m = Math.round(l / 1.1);
    for (let i = 1; i < m; i++) {
      const [p, q] = [at((i / m) * l, v), at(((i + 0.5) / m) * l, v)];
      details.tube([[p[0], deck((i / m) * l), p[1]], [p[0], cable(i / m), p[1]]], 0.03, 3, ROPE);
      details.tube([[p[0], deck((i / m) * l) + 1.1, p[1]], [q[0], deck((i / m) * l) + 0.1, q[1]]], 0.02, 3, ROPE);
    }
    for (const h of [0.35, 0.7, 1.1]) details.tube(steps(20).map((k): V3 => { const p = at(k * l, v); return [p[0], deck(k * l) + h, p[1]]; }), 0.028, 3, ROPE);
  }
}

function lookouts(site: Site): void {
  const { mesh, details } = site;
  const towers: P[] = [[36.5, 229], [53, 237.5]];
  const dir: P = [0.79, 0.61];
  const [ex, ez]: P = [-dir[1], dir[0]];
  const y = lowest(site, towers);
  const floors = [4.2, 8, 11.8];
  for (const [x, z] of towers) {
    const at = (a: number, b: number): P => [x + dir[0] * a + ex * b, z + dir[1] * a + ez * b];
    for (const a of [-2.9, 2.9]) for (const b of [-2.9, 2.9]) {
      const p = at(a, b);
      mesh.box(p[0], p[1], dir[0], dir[1], 0.4, 0.4, y - 0.4, y + 15, TIMBER);
      seat(site, p, 0.3, y, y + 15);
    }
    for (const h of floors) {
      mesh.box(x, z, dir[0], dir[1], 7.2, 7.2, y + h - 0.3, y + h, PLANKS, PLANKS, true);
      const ring = orient(rectangle(x, z, dir[0], dir[1], 3.5, 3.5));
      for (const s of sides(ring)) {
        slab(mesh, s, 0, s.length, y + h + 1, y + h + 1.12, -0.12, 0.06, TIMBER);
        for (let u = 0.2; u < s.length; u += 0.26) slab(details, s, u, u + 0.06, y + h, y + h + 1, -0.06, 0, PLANKS);
      }
    }
    // Two roofs, one above the other, with a gap for the breeze.
    hat(mesh, x, z, dir, 4.6, y + 14.6, 2.6, THATCH);
    mesh.box(x, z, dir[0], dir[1], 3, 3, y + 15.6, y + 17.4, TIMBER);
    hat(mesh, x, z, dir, 2.6, y + 17.3, 2.2, THATCH);
    // Stairs zigzag up the middle.
    for (const [i, h] of [0, ...floors.slice(0, -1)].entries()) {
      const up = floors[i]! - h;
      const flip = i % 2 ? -1 : 1;
      for (let k = 0; k < 14; k++) { const p = at(flip * (-2.2 + k * 0.33), i % 2 ? 0.7 : -0.7); details.box(p[0], p[1], dir[0], dir[1], 0.34, 1.2, y + h + ((k + 0.6) / 14) * up, y + h + ((k + 1) / 14) * up, PLANKS); }
    }
  }
  // Bridges join them on two floors.
  const [p, q] = [towers[0]!, towers[1]!];
  const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const [ux, uz] = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
  for (const h of floors.slice(1)) {
    const [mx, mz] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    mesh.box(mx, mz, ux, uz, l - 6.6, 1.8, y + h - 0.24, y + h, PLANKS, PLANKS, true);
    for (const v of [-0.85, 0.85]) mesh.box(mx - uz * v, mz + ux * v, ux, uz, l - 6.6, 0.1, y + h + 0.3, y + h + 1.1, PLANKS);
  }
}

// --- Beach pavilions ----------------------------------------------------------------------

/** An open hall under a barrel roof, with its rounded gable over the way in. */
function vault(site: Site, tile: string, id: string, colour: string, name: string): void {
  const { mesh, details } = site;
  const outline = tidy(site.city.outline(tile, id), 1);
  const [cx, cz] = centroid(outline);
  const y = lowest(site, outline);
  const long = sides(outline).reduce((a, b) => (b.length > a.length ? b : a));
  const [t, n] = [long.t, long.n];
  const cover = paint(colour, 'metal');
  const at = (u: number, v: number): P => [cx + t[0] * u + n[0] * v, cz + t[1] * u + n[1] * v];
  const [half, wide] = [Math.min(18, long.length / 2), 7.5];
  // Low tiled aisles on both sides of the vault.
  canopy(site, orient([at(-half, -wide - 6), at(half, -wide - 6), at(half, wide + 6), at(-half, wide + 6)]), y + 3.6, 0.35, paint('#8d5a48', 'tiles'),
    [-1, -0.5, 0, 0.5, 1].flatMap((u): P[] => [at(u * (half - 1), -wide - 5), at(u * (half - 1), wide + 5)]), y, paint('#c9c4b6'), 0.24);
  const line = (k: number): [number, number] => { const a = Math.PI * k; return [-Math.cos(a) * wide, y + 3.9 + Math.sin(a) * 5]; };
  mesh.sheet([half + 1, 0, -half - 1].map((u) => steps(12).map((k): V3 => { const [v, h] = line(k); const p = at(u, v); return [p[0], h, p[1]]; })), cover, [8, 6], true);
  for (const e of [-1, 1]) {
    const u = e * (half + 0.4);
    // The gable is filled, with a dark arch and the name along it.
    const middle = at(u, 0);
    for (let k = 0; k < 12; k++) {
      const [[v0, h0], [v1, h1]] = [line(k / 12), line((k + 1) / 12)];
      const [p, q] = [at(u, v0), at(u, v1)];
      const c: V3 = [middle[0], y + 3.9, middle[1]];
      for (const [f, g] of [[p, q], [q, p]] as const) mesh.quad([f[0], f === p ? h0 : h1, f[1]], [g[0], g === q ? h1 : h0, g[1]], c, c, paint('#c9c0ae'), [0, 0, 1, 1]);
    }
    mesh.tube(steps(14).map((k): V3 => { const [v, h] = line(k); const p = at(u + e * 0.3, v); return [p[0], h, p[1]]; }), 0.4, 5, cover);
    const [x, z] = at(u + e * 0.12, 0);
    const face = { nx: t[0] * e, nz: t[1] * e };
    lettering(mesh, name, x, z, face, y + 4.9, 1.25, paint('#4a3f36'), wide * 1.7);
    for (const v of [-wide + 0.5, wide - 0.5]) { const p = at(u, v); if (streetBy(site, p, 0.7)) continue; mesh.box(p[0], p[1], t[0], t[1], 0.9, 0.9, y - 0.2, y + 4, paint('#c4bdab')); seat(site, p, 0.6, y, y + 4); }
  }
  // Counters and stools inside.
  for (const u of [-0.55, 0.05, 0.6]) {
    const p = at(u * half, 0);
    if (streetBy(site, p, 3.4)) continue;
    mesh.box(p[0], p[1], t[0], t[1], 5.5, 3.4, y, y + 2.9, paint('#b89b74', 'metal'), WHITE);
    seat(site, p, 2.7, y, y + 2.9);
    details.box(p[0], p[1], t[0], t[1], 5.7, 3.6, y + 1, y + 1.12, DARK);
  }
}

/** A lifeguard's hut on tall legs. */
function lifeguard(site: Site, x: number, z: number, turn: number): void {
  const { mesh, details } = site;
  const y = groundAt(site, x, z);
  const [ux, uz] = [Math.cos(turn), Math.sin(turn)];
  const at = (a: number, b: number): P => [x + ux * a - uz * b, z + uz * a + ux * b];
  for (const a of [-1.1, 1.1]) for (const b of [-1.1, 1.1]) mesh.box(...at(a, b), ux, uz, 0.18, 0.18, y - 0.4, y + 5.4, WHITE);
  seat(site, [x, z], 1.7, y, y + 5);
  mesh.box(x, z, ux, uz, 3, 3, y + 2.9, y + 3.05, WHITE, WHITE, true);
  mesh.box(x, z, ux, uz, 2.6, 2.6, y + 3.05, y + 4, paint('#a8412f'));
  hat(mesh, x, z, [ux, uz], 2, y + 5.3, 1.3, paint('#a8412f', 'metal'));
  for (let i = 0; i < 9; i++) details.box(...at(1.6 + i * 0.12, 0), ux, uz, 0.1, 0.9, y + 2.7 - i * 0.32, y + 2.76 - i * 0.32, WHITE);
}

/** The jumping tower on the beach: a white lattice with a lift, a deck on top and a cantilever over the pool. */
function jump(site: Site): void {
  const { mesh, details } = site;
  const outline = site.city.outline('100_103', '24480fe4');
  const [cx, cz] = centroid(outline);
  const y = lowest(site, outline);
  const steel = paint('#c9ccca', 'metal');
  const [t, n]: [P, P] = [[0.72, 0.69], [-0.69, 0.72]];
  const at = (a: number, b: number): P => [cx + t[0] * a + n[0] * b, cz + t[1] * a + n[1] * b];
  const v3 = (p: P, h: number): V3 => [p[0], h, p[1]];
  const corners = [at(-3, -3), at(3, -3), at(3, 3), at(-3, 3)];
  for (const [i, c] of corners.entries()) {
    mesh.box(c[0], c[1], t[0], t[1], 0.45, 0.45, y - 0.3, y + 46, steel);
    seat(site, c, 0.4, y, y + 40);
    const d = corners[(i + 1) % 4]!;
    for (let k = 0; k < 9; k++) {
      const [h0, h1] = [y + k * 5, y + (k + 1) * 5];
      mesh.tube([v3(k % 2 ? c : d, h0), v3(k % 2 ? d : c, h1)], 0.12, 4, steel);
      details.tube([v3(c, h1), v3(d, h1)], 0.1, 4, steel);
    }
  }
  mesh.box(cx, cz, t[0], t[1], 2.2, 2.2, y, y + 45, paint('#6f8c94', 'curtain', 'aluminium', 4));
  mesh.box(...at(4.5, 0), t[0], t[1], 19, 6.8, y + 42, y + 42.4, steel, PLANKS, true);
  mesh.box(...at(4.5, 0), t[0], t[1], 18, 6, y + 45.6, y + 46.1, paint('#b2402f', 'metal'), WHITE, true);
  for (const b of [-3.4, 3.4]) mesh.box(...at(4.5, b), t[0], t[1], 19, 0.08, y + 42.4, y + 43.5, paint('#8ba5ab', 'sheer', 'aluminium', 3));
  mesh.box(...at(-2, 8), t[0], t[1], 12, 7, y - 0.1, y + 3.6, paint('#b7a27d', 'metal'), WHITE);
  seat(site, at(-2, 8), 4.6, y, y + 3.6);
}

/** The indoor flying hall: a white box with a tall glass chamber looking out over the beach. */
function flying(site: Site): void {
  const { mesh } = site;
  const ring = tidy(site.city.outline('102_101', 'd28e2a88'), 1);
  const y = lowest(site, ring);
  shops(site, [...ring, ring[0]!], y, y + 5, 'flying', { rooms: ['cloth', 'cafe', 'lobby'], bay: 8, stone: '#d0d0cb', drives: driveways(site, ring, y), names: true });
  mesh.walls(ring, y + 5, y + 11, paint('#cfd2d1', 'metal'));
  belt(mesh, ring, y + 5, 0.7, 0.9, paint('#3f87a0', 'metal'));
  roof(mesh, ring, y + 11, WHITE, { parapet: 0.8, plant: 2 });
  const long = sides(ring).reduce((a, b) => (b.length > a.length ? b : a));
  const [x, z] = centroid(ring);
  const at = (a: number, b: number): P => [x + long.t[0] * a + long.n[0] * b, z + long.t[1] * a + long.n[1] * b];
  const chamber: Ring = orient(rectangle(...at(-6, 2), long.t[0], long.t[1], 6.5, 6.5));
  mesh.walls(chamber, y + 11, y + 20, paint('#5c8c9c', 'curtain', 'aluminium', 5));
  belt(mesh, chamber, y + 19.4, 1, 0.5, paint('#3f87a0', 'metal'));
  mesh.floor(chamber, y + 20.2, WHITE);
  mesh.turned(...at(-6, 2), [[3.4, y + 20], [3.2, y + 22], [0, y + 22.6]], 18, paint('#cfd2d1', 'metal'));
}

// --- Hotels ---------------------------------------------------------------------------------

interface Hotel { floors: number; ground: number; storey?: number; wall?: Paint; glass?: Paint; bay?: number; stone: string; slope?: boolean; /** A closed ground floor instead of shop windows. */ base?: Paint; /** Windows with six corners, shifted from floor to floor. */ waves?: boolean }

/** Dark windows with six corners in a pale wall, each floor half a bay on from the one below. */
function waves({ mesh }: Site, s: Side, y: number, floors: number, storey: number, wall: Paint): void {
  mesh.wall(s.a, s.b, y, y + floors * storey, wall);
  const n = Math.round(s.length / 3.4);
  const w = s.length / n;
  const v = (u: number, up: number): V3 => { const [x, z] = spot(s, u, 0.05); return [x, up, z]; };
  for (let f = 0; f < floors; f++) for (let i = 0; i < n - (f % 2); i++) {
    const m = (i + 0.5 + (f % 2) / 2) * w;
    const [low, middle, high] = [0.25, 0.5, 0.95].map((k) => y + (f + k) * storey) as [number, number, number];
    mesh.panel(v(m - 0.45, low), v(m + 0.45, low), v(m + 1.15, middle), v(m - 1.15, middle), GLASS);
    mesh.panel(v(m - 1.15, middle), v(m + 1.15, middle), v(m + 0.45, high), v(m - 0.45, high), GLASS);
  }
}

/** A hotel with a balcony to every room, over a glazed ground floor. */
function hotel(site: Site, outline: Ring, key: string, o: Hotel): void {
  const { mesh } = site;
  const ring = tidy(outline, 0.6);
  const y = lowest(site, ring);
  const storey = o.storey ?? 3.3;
  const top = y + o.ground + o.floors * storey;
  const drives = driveways(site, ring, y);
  if (o.base) sides(ring).forEach((s) => withDrives(site, s, y, y + o.ground, drives, o.base!, (c) => mesh.wall(c.a, c.b, y - 0.3, y + o.ground, o.base!)));
  else shops(site, [...ring, ring[0]!], y, y + o.ground, key, { rooms: ['lounge', 'lobby', 'cafe'], bay: 7, deep: 6, stone: o.stone, drives });
  const wall = o.wall ?? WHITE;
  mesh.floor(ring, y + o.ground, wall);
  for (const s of sides(ring)) {
    // Short sides stay plain, with one row of windows.
    if (s.length < 9) { mesh.wall(s.a, s.b, y + o.ground, top, { ...wall, facade: 'punched', seed: HOTEL }); continue; }
    if (o.waves) { waves(site, s, y + o.ground, o.floors, storey, wall); continue; }
    const edge: P[] = [spot(s, 0.4), spot(s, s.length - 0.4)];
    balconies(mesh, edge, y + o.ground, top, { deep: 1.5, white: wall, glass: o.glass ?? GLASS, bay: o.bay ?? 4.2 }, storey);
    for (const [a, b] of [[0.04, 0.42], [s.length - 0.42, s.length - 0.04]] as const) slab(mesh, s, a, b, y + o.ground, top, -1.6, 0, wall);
  }
  roof(mesh, ring, top, wall, { parapet: 1, plant: 2 });
  belt(mesh, ring, top - 0.3, 0.6, 0.35, wall);
}

function crescent(site: Site): void {
  hotel(site, site.city.outline('99_104', '725ee9c9'), 'rasa', { floors: 9, ground: 4.6, stone: '#d8d4ca', storey: 3.1 });
}

// --- The fort --------------------------------------------------------------------------------

/** A steel walkway at the height of the tree tops, reached by a lift tower. It is for looking at; the paths below it are for riding. */
function skywalk(site: Site): void {
  const { mesh, details } = site;
  const line: P[] = [[148, 141], [123, 133], [104, 126], [80, 116], [60, 106], [37, 93], [16, 86], [-7, 85], [-32, 92]];
  const y = lowest(site, line);
  const h = y + 27;
  const steel = paint('#6f7a70', 'metal');
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i]!, line[i + 1]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const [mx, mz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    mesh.box(mx, mz, ux, uz, l + 0.6, 2.4, h - 0.3, h, steel, PLANKS, true);
    for (const v of [-1.2, 1.2]) {
      const p = (u: number, up: number): V3 => [a[0] + ux * u - uz * v, h + up, a[1] + uz * u + ux * v];
      mesh.tube([p(0, 1.25), p(l, 1.25)], 0.07, 4, steel);
      mesh.tube([p(0, -1.5), p(l, -1.5)], 0.13, 4, steel);
      const m = Math.round(l / 2.4);
      for (let k = 0; k < m; k++) {
        details.tube([p((k / m) * l, k % 2 ? -1.5 : -0.2), p(((k + 1) / m) * l, k % 2 ? -0.2 : -1.5)], 0.06, 4, steel);
        details.tube([p((k / m) * l, 0), p((k / m) * l, 1.25)], 0.04, 4, steel);
      }
      details.tube([p(0, 0.65), p(l, 0.65)], 0.03, 3, steel);
    }
    if (i % 2 === 0 || streetBy(site, a, 1.4)) continue;
    // Trestles stand on spread feet.
    for (const v of [-1, 1]) {
      const foot: P = [a[0] - uz * 3 * v, a[1] + ux * 3 * v];
      mesh.tube([[foot[0], y - 0.3, foot[1]], [a[0] - uz * v, h - 1.5, a[1] + ux * v]], 0.26, 6, steel);
      seat(site, foot, 0.5, y, y + 5);
    }
    for (const k of [0.25, 0.5, 0.75]) { const w = mix(3, 1, k); mesh.tube([[a[0] - uz * w, mix(y, h - 1.5, k), a[1] + ux * w], [a[0] + uz * w, mix(y, h - 1.5, k), a[1] - ux * w]], 0.12, 4, steel); }
  }
  // The lift tower and the stair wound round it.
  const [x, z] = [152, 143];
  mesh.box(x, z, 0.95, 0.31, 3.4, 3.4, y - 0.2, h + 4, paint('#8fa3a3', 'curtain', 'aluminium', 9), WHITE);
  seat(site, [x, z], 3.8, y, h);
  const N = 11 * 4;
  for (let i = 0; i < N; i++) {
    const corner = (k: number): V3 => { const a = (k * Math.PI) / 2 + 0.31 + Math.PI / 4; return [x + Math.cos(a) * 4.6, y + (k / N) * (h - y), z + Math.sin(a) * 4.6]; };
    const [p, q] = [corner(i), corner(i + 1)];
    mesh.tube([p, q], 0.16, 4, steel);
    details.tube([[p[0], p[1] + 1.1, p[2]], [q[0], q[1] + 1.1, q[2]]], 0.05, 4, steel);
  }
  for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2 + 0.31 + Math.PI / 4; mesh.box(x + Math.cos(a) * 4.6, z + Math.sin(a) * 4.6, 1, 0, 0.3, 0.3, y - 0.2, h, steel); }
}

const GUN: P = [234.5, 247];
/** A black gun on a white pedestal, in a ring of red brick. */
function gun(site: Site): void {
  const { mesh } = site;
  const [x, z] = GUN;
  const y = groundAt(site, x, z);
  mesh.turned(x, z, [[3.3, y - 0.1], [3.3, y + 0.16], [2.3, y + 0.16]], 24, paint('#8f5040', 'brick', 'white', 3), [8, 1]);
  mesh.turned(x, z, [[2.3, y], [2.3, y + 0.55], [1.7, y + 0.6], [1.2, y + 1.1], [0.8, y + 2.1], [0, y + 2.1]], 20, paint('#c9c6bc'));
  const black = paint('#33373a', 'metal');
  const [ux, uz] = [-0.8, -0.6];
  mesh.tube([[x - ux * 1.7, y + 2.35, z - uz * 1.7], [x - ux * 1.5, y + 2.4, z - uz * 1.5], [x + ux * 2.6, y + 3, z + uz * 2.6]], (k) => 0.42 - k * 0.2, 12, black);
  mesh.box(x, z, ux, uz, 1.3, 0.9, y + 2, y + 2.5, black);
  seat(site, [x, z], 2.4, y, y + 2);
}

/** Letters taller than a person, standing in the sand. */
function letters(site: Site): void {
  const { mesh } = site;
  const word = 'SILOSO';
  const colours = ['#b5483a', '#c98a3a', '#6f9a4a', '#4a86a8', '#8a5f9a', '#b5483a'];
  const [ox, oz]: P = [150, 122];
  const [t, n]: [P, P] = [[0.75, 0.66], [-0.66, 0.75]];
  [...word].forEach((c, i) => {
    const [x, z] = [ox + t[0] * i * 2.5, oz + t[1] * i * 2.5];
    if (streetBy(site, [x, z], 1.4)) return;
    const y = groundAt(site, x, z);
    const p = paint(colours[i]!, 'plain', 'white');
    mesh.box(x, z, t[0], t[1], 2.1, 0.7, y - 0.1, y + 2.6, p);
    for (const s of [-1, 1]) lettering(mesh, c, x + n[0] * 0.36 * s, z + n[1] * 0.36 * s, { nx: n[0] * s, nz: n[1] * s }, y + 0.3, 2, p, 1.9);
    seat(site, [x, z], 1.1, y, y + 2.6);
  });
}

const why = 'Modelled by hand in sentosa-beaches.ts';
const house = (id: string, height: number, wall: string, tiles: string): [string, NonNullable<Landmark['corrections']>[string]] =>
  [id, { height, look: { kind: 'block', wall: 'punched', colour: wall, accent: 'white', street: null, roof: 'hip', roofColour: tiles, banners: false }, why: 'Low houses under red tiles, seen from the air in photos' }];
const VILLAGE: Hotel = { floors: 6, ground: 5, stone: '#c8b89c', wall: paint('#d3cbb9') };
export default {
  models: [
    { name: 'Palawan: rope bridge', tile: '104_100', build: ropeBridge },
    { name: 'Palawan: lookout towers', tile: '104_100', build: lookouts },
    { name: 'Siloso: red vaulted pavilion', tile: '100_103', build: (site) => vault(site, '100_103', 'd062c066', '#7d463c', 'BEACH KITCHEN') },
    { name: 'Siloso: green vaulted pavilion', tile: '101_102', build: (site) => vault(site, '101_102', '04f4a1c5', '#547a5c', 'BEACH MARKET') },
    { name: 'Siloso: lifeguard huts west', tile: '100_103', build: (site) => lifeguard(site, 51, 206, 2.2) },
    { name: 'Siloso: lifeguard huts middle', tile: '100_102', build: (site) => lifeguard(site, 206, 92.5, 2.2) },
    { name: 'Siloso: lifeguard huts east', tile: '101_102', build: (site) => lifeguard(site, 101, 232, 2.2) },
    { name: 'Siloso: jumping tower', tile: '100_103', build: jump },
    { name: 'Siloso: standing letters', tile: '100_103', build: letters },
    { name: 'Beach: flying hall', tile: '102_101', build: flying },
    { name: 'Siloso: crescent hotel', tile: '99_104', build: crescent },
    { name: 'Fort: high walkway', tile: '99_104', build: skywalk },
    { name: 'Fort: gun on its pedestal', tile: '98_105', build: gun },
    { name: 'Imbiah: family hotel', tile: '103_101', build: (site) => hotel(site, site.city.outline('103_101', '1791347a'), 'village', { ...VILLAGE, wall: paint('#d9dad6'), base: paint('#5c5f62'), waves: true }) },
    { name: 'Imbiah: long hotel', tile: '103_102', build: (site) => hotel(site, site.city.outline('103_102', 'a121bc35'), 'long', { ...VILLAGE, floors: 4, wall: paint('#b9a78b') }) },
  ],
  corrections: {
    '35edb5e4': { hide: true, why }, d062c066: { hide: true, why }, '04f4a1c5': { hide: true, why }, '24480fe4': { hide: true, why },
    '725ee9c9': { hide: true, why }, '1791347a': { hide: true, why }, c4495e87: { hide: true, why }, a121bc35: { hide: true, why },
    d28e2a88: { hide: true, why }, '7a9579e5': { hide: true, why }, '28bcd3ab': { hide: true, why }, fa166211: { hide: true, why },
    ...Object.fromEntries([
      house('ab69467f', 7, '#dcdad0', '#7d7f7a'), house('4b77ff74', 6, '#dcdad0', '#6f7a5e'), house('90d2a818', 7, '#dcdad0', '#6f7a5e'), house('c6ef5041', 5, '#dcdad0', '#6f7a5e'),
      house('75d75eb1', 10, '#dedbd0', '#a5533d'), house('836d18bb', 10, '#c9b79c', '#96523f'), house('a4057672', 10, '#c9b79c', '#96523f'), house('2a04b91e', 9, '#c9b79c', '#96523f'),
    ]),
  },
} satisfies Landmark;
