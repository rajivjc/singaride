/**
 * Kampong Bahru Road from the warehouses to the hospital, from street photos: the white church with two
 * domed towers behind its green wall, the pale green church centre and the white hotel beside it, the school
 * with yellow top floors and blue columns, two long yellow blocks of flats under old rain trees, low white
 * flats with red roofs, the old people's home and two very tall dark towers.
 * Guessed: the backs and roofs of all buildings, the colour of the church roof, and the south side of the long flats.
 * In real life the church and the school stand on a low hill. Here the land is flat.
 */
import { svy21ToWorld } from '../../../src/world/grid.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { boundingBox, inset, orient, rectangle, tidy, type P, type Ring } from '../shape.ts';
import { ROOF, belt, lowest, roof, sides, spot, type Side } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { mix, paint } from './kit.ts';
import { balconies, patch, slab } from './marina-kit.ts';
import { GREEN, bush } from './sentosa-gateway-beds.ts';
import { hipRoof } from './sentosa-kit.ts';
import { within } from './green-walls.ts';

type Mesh = Site['mesh'];
/** A place on the map in the metres of the tile. */
const local = (site: Site, [e, n]: readonly [number, number]): P => { const { x, z } = svy21ToWorld(e, n); return [x + site.dx, z + site.dz]; };

/** A window or door with a round top on a wall. */
function arch(mesh: Mesh, s: Side, m: number, half: number, low: number, spring: number, out: number, p: ReturnType<typeof paint>, rise = half): void {
  patch(mesh, s, m - half, m + half, low, spring, out, p);
  const at = (k: number): V3 => { const a = (k / 6) * Math.PI; const [x, z] = spot(s, m + Math.cos(a) * half, out); return [x, spring + Math.sin(a) * rise, z]; };
  const [x, z] = spot(s, m, out);
  // The way round depends on which way the wall runs.
  for (let k = 0; k < 6; k++) mesh.quad([x, spring, z], at(k), at(k + 1), [x, spring, z], p, [0, 0, 0.1, 0.1]);
}
/** A flat upright shape on a wall, with corners as metres along and height, anticlockwise from outside. */
function plate(mesh: Mesh, s: Side, corners: P[], out: number, p: ReturnType<typeof paint>): void {
  const at = ([m, y]: P): V3 => { const [x, z] = spot(s, m, out); return [x, y, z]; };
  for (let i = 1; i + 1 < corners.length; i++) mesh.quad(at(corners[0]!), at(corners[i]!), at(corners[i + 1]!), at(corners[0]!), p, [0, 0, 0.5, 0.5]);
}

const WHITE = paint('#e2e2de');
const SHADOW = paint('#a9adad');
const GLASS = paint('#4c5558', 'curtain', 'white');
const SLATE = paint('#a5a39c', 'tiles');

/** A small dome with a lantern and a cross. */
function dome(mesh: Mesh, [x, z]: P, r: number, y: number, tall: number, sidesOf: number): void {
  const curve = Array.from({ length: 7 }, (_, i): P => { const a = (i / 6) * Math.PI * 0.46; return [r * Math.cos(a), y + Math.sin(a) * tall]; });
  mesh.turned(x, z, [[r * 1.12, y - 0.35], [r * 1.12, y], ...curve], sidesOf, WHITE);
  const top = y + tall;
  mesh.turned(x, z, [[r * 0.2, top - 0.1], [r * 0.2, top + r * 0.4], [r * 0.3, top + r * 0.45], [0.02, top + r * 0.95]], 8, WHITE);
  mesh.tube([[x, top + r * 0.9, z], [x, top + r * 0.9 + 1.3, z]], 0.07, 4, WHITE);
}

function church(site: Site): void {
  const { mesh, details } = site;
  const [west, east] = [local(site, [27401.7, 28406.6]), local(site, [27449, 28428.2])];
  const long = Math.hypot(east[0] - west[0], east[1] - west[1]);
  // Along the church towards the road, and across it.
  const u: P = [(east[0] - west[0]) / long, (east[1] - west[1]) / long];
  const at = (f: number, s: number): P => [west[0] + u[0] * f - u[1] * s, west[1] + u[1] * f + u[0] * s];
  const box = (f0: number, f1: number, s0: number, s1: number): Ring => orient([at(f0, s0), at(f1, s0), at(f1, s1), at(f0, s1)]);
  const faces = (ring: Ring): Side => sides(ring).find(({ n }) => n[0] * u[0] + n[1] * u[1] > 0.9)!;
  const y = lowest(site, box(0, long, -11, 11));

  // Aisles with a sloping roof against the high nave.
  const low = box(0, long - 5, -11, 11);
  mesh.walls(low, y - 0.2, y + 6.4, WHITE);
  mesh.loft(inset(low, -0.4), y + 6.4, box(0.5, long - 5, -5.6, 5.6), y + 9, SLATE);
  belt(mesh, low, y + 5.9, 0.5, 0.35, WHITE);
  for (const s of sides(low)) {
    if (s.length < 30) continue;
    const n = 9;
    for (let i = 0; i < n; i++) {
      arch(mesh, s, ((i + 0.5) * s.length) / n, 0.75, y + 1.7, y + 4, 0.05, GLASS);
      slab(mesh, s, (i * s.length) / n - 0.3, (i * s.length) / n + 0.3, y - 0.2, y + 5.6, 0, 0.5, WHITE);
    }
  }
  const nave = box(0.5, long - 2, -5.5, 5.5);
  mesh.walls(nave, y + 6, y + 12, WHITE);
  for (const s of sides(nave)) if (s.length > 30) for (let i = 0; i < 9; i++) arch(mesh, s, ((i + 0.5) * s.length) / 9, 0.6, y + 9.4, y + 10.6, 0.05, GLASS);
  const ridge = (f: number, s: number, up: number): V3 => { const [x, z] = at(f, s); return [x, y + up, z]; };
  const [back, front] = [0, long - 0.6];
  mesh.quad(ridge(front, 5.9, 11.9), ridge(front, 0, 15.6), ridge(back, 0, 15.6), ridge(back, 5.9, 11.9), SLATE, [0, 0, 3, 18]);
  mesh.quad(ridge(back, -5.9, 11.9), ridge(back, 0, 15.6), ridge(front, 0, 15.6), ridge(front, -5.9, 11.9), SLATE, [0, 0, 3, 18]);
  mesh.quad(ridge(back, 5.5, 12), ridge(back, 0, 15.5), ridge(back, 0, 15.5), ridge(back, -5.5, 12), WHITE);

  // The big dome over the crossing.
  const c = at(13, 0);
  const arms = box(8, 18, -11.8, 11.8);
  mesh.walls(arms, y - 0.2, y + 11.6, WHITE);
  mesh.floor(arms, y + 11.6, SLATE);
  belt(mesh, arms, y + 11.1, 0.6, 0.4, WHITE);
  mesh.turned(c[0], c[1], [[5.2, y + 11], [5.2, y + 17.2], [5.7, y + 17.4], [5.7, y + 17.9]], 16, WHITE);
  for (let i = 0; i < 16; i++) {
    const a = ((i + 0.5) / 16) * Math.PI * 2;
    const [cx, cz] = [Math.cos(a), Math.sin(a)];
    mesh.box(c[0] + cx * 5.12, c[1] + cz * 5.12, -cz, cx, 0.95, 0.14, y + 13.8, y + 16.4, GLASS);
  }
  dome(mesh, c, 5, y + 17.9, 5.4, 16);

  // The front: a gable between two towers.
  const gable = box(long - 3, long, -5.4, 5.4);
  mesh.walls(gable, y - 0.2, y + 12.6, WHITE);
  const f = faces(gable);
  const m = f.length / 2;
  plate(mesh, f, [[0, y + 12.6], [f.length, y + 12.6], [m, y + 17]], 0, WHITE);
  const rear: Side = { ...f, a: f.b, b: f.a, t: [-f.t[0], -f.t[1]], n: [-f.n[0], -f.n[1]] };
  plate(mesh, rear, [[0, y + 12.6], [f.length, y + 12.6], [m, y + 17]], 3, WHITE);
  for (const [a, b] of [[0, m], [m, f.length]] as const) {
    const h = (v: number): number => y + 12.6 + 4.4 * (1 - Math.abs(v - m) / m);
    const q = (v: number, out: number, up: number): V3 => { const [x, z] = spot(f, v, out); return [x, h(v) + up, z]; };
    mesh.quad(q(a, 0.35, 0.3), q(b, 0.35, 0.3), q(b, -3, 0.3), q(a, -3, 0.3), WHITE);
    mesh.quad(q(a, 0.35, -0.35), q(b, 0.35, -0.35), q(b, 0.35, 0.3), q(a, 0.35, 0.3), WHITE);
    mesh.quad(q(b, 0.35, -0.35), q(a, 0.35, -0.35), q(a, 0, -0.35), q(b, 0, -0.35), SHADOW);
  }
  // Rose window: a ring, dark glass and white petals.
  const disc = (r: number, out: number, p: ReturnType<typeof paint>): void => plate(mesh, f, Array.from({ length: 18 }, (_, i): P => { const a = (i / 18) * Math.PI * 2; return [m + Math.cos(a) * r, y + 11 + Math.sin(a) * r]; }), out, p);
  disc(2.2, 0.1, SHADOW);
  disc(1.95, 0.14, WHITE);
  disc(1.6, 0.18, GLASS);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const [px, pz] = spot(f, m, 0.24);
    const [qx, qz] = spot(f, m + Math.cos(a) * 1.6, 0.24);
    mesh.tube([[px, y + 11, pz], [qx, y + 11 + Math.sin(a) * 1.6, qz]], 0.09, 4, WHITE);
  }
  disc(0.5, 0.34, WHITE);
  const cross = spot(f, m, -0.4);
  mesh.box(cross[0], cross[1], ...f.t, 0.35, 0.35, y + 16.9, y + 19.8, WHITE);
  mesh.box(cross[0], cross[1], ...f.t, 1.8, 0.34, y + 18.5, y + 18.9, WHITE);
  // The porch with its deep round door.
  const porch = box(long, long + 2.4, -3.3, 3.3);
  mesh.walls(porch, y - 0.2, y + 5.6, WHITE);
  const p = faces(porch);
  const pm = p.length / 2;
  arch(mesh, p, pm, 2, y, y + 3, 0.05, SHADOW);
  arch(mesh, p, pm, 1.55, y, y + 3, 0.1, paint('#2f3234'));
  const pa = (v: number, out: number, up: number): V3 => { const [x, z] = spot(p, v, out); return [x, y + up, z]; };
  plate(mesh, p, [[0, y + 5.6], [p.length, y + 5.6], [pm, y + 8]], 0, WHITE);
  mesh.quad(pa(-0.2, 0.25, 5.5), pa(pm, 0.25, 8.15), pa(pm, -2.4, 8.15), pa(-0.2, -2.4, 5.5), WHITE);
  mesh.quad(pa(pm, 0.25, 8.15), pa(p.length + 0.2, 0.25, 5.5), pa(p.length + 0.2, -2.4, 5.5), pa(pm, -2.4, 8.15), WHITE);

  for (const s of [-8.4, 8.4]) {
    const shaft = box(long - 6, long + 0.4, s - 3.1, s + 3.1);
    mesh.walls(shaft, y - 0.2, y + 14.6, WHITE);
    mesh.floor(shaft, y + 14.6, WHITE);
    for (const [up, out, tall] of [[5.9, 0.3, 0.45], [9.2, 0.25, 0.35], [14.1, 0.55, 0.7]] as const) belt(mesh, shaft, y + up, tall, out, WHITE);
    for (const w of sides(shaft)) {
      for (const d of [-0.85, 0.85]) arch(mesh, w, w.length / 2 + d, 0.55, y + 10.2, y + 12.2, 0.06, GLASS);
      if (w === sides(shaft)[0] || w.n[0] * u[0] + w.n[1] * u[1] > -0.5) arch(mesh, w, w.length / 2, 0.7, y + 2, y + 4, 0.06, GLASS);
      for (const v of [0.35, w.length - 0.35]) slab(details, w, v - 0.35, v + 0.35, y - 0.2, y + 14, 0, 0.18, WHITE);
      // Little gables above the cornice.
      plate(mesh, w, [[1.3, y + 14.8], [w.length - 1.3, y + 14.8], [w.length / 2, y + 16.2]], 0.3, WHITE);
    }
    const o = at(long - 2.8, s);
    mesh.turned(o[0], o[1], [[2.35, y + 14.6], [2.35, y + 20.6], [2.75, y + 20.8], [2.75, y + 21.3]], 8, WHITE);
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * Math.PI * 2;
      const [cx, cz] = [Math.cos(a), Math.sin(a)];
      mesh.box(o[0] + cx * 2.14, o[1] + cz * 2.14, -cz, cx, 0.85, 0.14, y + 16.4, y + 19.6, GLASS);
    }
    dome(mesh, o, 2.35, y + 21.3, 4.1, 12);
  }
}

const MINT = paint('#b9cdbf');
const MINT_TRIM = paint('#ccd9cf');
const BLUE = paint('#44668a', 'curtain', 'aluminium');
/** The church centre: pale green, a round top full of small panes, and a tall slotted blade behind it. */
function centre(site: Site): void {
  const { mesh, city } = site;
  const ring = tidy(city.outline('106_110', '6eb568e9'), 0.6);
  const y = lowest(site, ring);
  mesh.walls(ring, y - 0.2, y + 12.6, MINT);
  mesh.floor(ring, y + 12.6, ROOF);
  for (const up of [3.8, 8.6, 12.1]) belt(mesh, ring, y + up, 0.55, 0.45, MINT_TRIM);
  for (const s of sides(ring)) {
    if (s.length < 3) continue;
    const n = Math.max(1, Math.round(s.length / 3.4));
    for (let i = 0; i < n; i++) for (const up of [0.9, 5, 9.7]) patch(mesh, s, (i + 0.18) * (s.length / n), (i + 0.82) * (s.length / n), y + up, y + up + 1.9, 0.05, BLUE);
  }
  // The front towards the road.
  const s = sides(ring).filter(({ length, n }) => length > 9 && n[1] > 0.4).sort((a, b) => b.n[1] - a.n[1])[0]!;
  const m = s.length / 2;
  patch(mesh, s, 1.2, s.length - 1.2, y + 4.6, y + 8.4, 0.1, paint('#58809c', 'sheer', 'aluminium'));
  arch(mesh, s, m, 4, y + 12.6, y + 13, 0.1, MINT, 4);
  arch(mesh, s, m, 3.3, y + 12.8, y + 13.1, 0.16, paint('#7f988d', 'honeycomb'), 3.2);
  const rear: Side = { ...s, a: s.b, b: s.a, t: [-s.t[0], -s.t[1]], n: [-s.n[0], -s.n[1]] };
  arch(mesh, rear, m, 4, y + 12.6, y + 13, 0.8, MINT, 4);
  const [x, z] = spot(s, s.length - 2.4, -9);
  for (const d of [-0.95, 0.95]) mesh.box(x + s.t[0] * d, z + s.t[1] * d, ...s.t, 0.6, 1, y + 12, y + 28 + d, MINT);
  for (let up = 14; up < 27; up += 2.2) mesh.box(x, z, ...s.t, 1.5, 0.7, y + up, y + up + 0.35, MINT);
}

const HOOD = paint('#4e4643');
/** The white hotel with columns of blue windows under dark hoods. */
function hotel(site: Site): void {
  const { mesh, details, city } = site;
  const ring = orient(tidy(city.outline('106_110', '118d9f1b')));
  const y = lowest(site, ring);
  const storey = 3.15;
  const top = y + 4 + storey * 9;
  mesh.walls(ring, y - 0.2, top, WHITE);
  for (const s of sides(ring)) {
    const n = Math.max(3, Math.round(s.length / 3.6));
    const wide = s.length / n;
    for (let i = 0; i < n; i++) {
      const big = i % 3 !== 0;
      const half = big ? 1.25 : 0.55;
      const c = (i + 0.5) * wide;
      for (let f = 0; f < 9; f++) {
        const low = y + 4.8 + f * storey;
        patch(mesh, s, c - half, c + half, low, low + 1.55, 0.06, BLUE);
        slab(details, s, c - half - 0.15, c + half + 0.15, low - 0.28, low - 0.08, 0, 0.35, WHITE);
        if (f % 3 === 2) slab(mesh, s, c - half - 0.4, c + half + 0.4, low + 1.75, low + 1.95, 0, 0.9, HOOD);
      }
      if (i) slab(mesh, s, i * wide - 0.25, i * wide + 0.25, y - 0.2, top, 0, 0.35, WHITE);
    }
    patch(mesh, s, 0.8, s.length - 0.8, y + 0.4, y + 3.2, 0.06, paint('#565d60', 'foyer', 'aluminium', 3));
    slab(mesh, s, 0, s.length, y + 3.6, y + 3.9, 0, 0.8, HOOD);
  }
  roof(mesh, ring, top, WHITE, { parapet: 1.1, plant: 2.6 });
}

const DOOR = paint('#5a6770', 'metal');
/** Small white houses for pumps and power. */
function sheds(site: Site, tile: string, list: readonly (readonly [string, number])[]): void {
  for (const [id, tall] of list) {
    const ring = orient(tidy(site.city.outline(tile, id)));
    const y = lowest(site, ring);
    site.mesh.walls(ring, y - 0.2, y + tall, WHITE);
    site.mesh.floor(ring, y + tall, ROOF);
    belt(site.mesh, ring, y + tall - 0.15, 0.3, 0.3, WHITE);
    for (const s of sides(ring)) if (s.length > 2.6) {
      patch(site.mesh, s, s.length / 2 - 1, s.length / 2 + 1, y, y + 2.4, 0.04, DOOR);
      patch(site.details, s, 0.4, s.length - 0.4, y + tall - 1.1, y + tall - 0.5, 0.05, paint('#8f9794', 'louvred'));
    }
  }
}

const ROUND = ['0e151fa1', '318c0a9c', '5c732421', '7e79d795', '82b7e7c9', 'bcbda8a9', 'cfe86dd3', 'edd012af'];
/** Round white shelters with roofs of green tiles, whose edges make one wavy line above the hedge. */
function shelters(site: Site): void {
  const { mesh } = site;
  const tiles = paint('#4f8a72', 'tiles');
  for (const id of ROUND) {
    const { cx, cz } = boundingBox(site.city.outline('107_111', id));
    const y = lowest(site, [[cx, cz]]);
    mesh.turned(cx, cz, [[1.5, y - 0.2], [1.5, y + 2.7]], 12, WHITE);
    mesh.turned(cx, cz, [[1.4, y + 2.55], [2.3, y + 2.6], [2.35, y + 2.8], [1.2, y + 3.5], [0.02, y + 3.9]], 14, tiles, [6, 1.5]);
  }
}

const YELLOW = paint('#dcc169');
const COLUMN = paint('#3f78b5');
const SCHOOL = paint('#d9dcd9');
const PANES = paint('#5e7480', 'ribbon', 'white');
const BLACK = paint('#3b4042');
/** The school: a wing with open floors below and yellow ones on top between blue columns, and a white block with a round yellow end. */
function school(site: Site): void {
  const { mesh, details, city } = site;
  const all = orient(city.outline('107_111', '0934b8a1'));
  const y = lowest(site, all);
  const corner = (e: number, n: number): P => local(site, [e, n]);
  const wing = orient([corner(27428.6, 28524.3), corner(27435.1, 28532.1), corner(27430.3, 28535.9), corner(27409.4, 28570.1), corner(27393.9, 28571), corner(27393.7, 28563.8)]);
  const [open, top] = [y + 14.4, y + 23.4];
  mesh.walls(wing, y - 0.2, open, SCHOOL);
  mesh.walls(wing, open, top, YELLOW);
  mesh.floor(wing, top, ROOF);
  // The roof is thin and reaches far over the walls.
  mesh.prism(inset(wing, -1.7), top + 0.5, top + 0.85, paint('#5a7f9e', 'metal'), paint('#8d979b', 'metal'), true);
  for (const s of sides(wing)) {
    if (s.length < 4) continue;
    for (let f = 0; f < 4; f++) {
      patch(mesh, s, 0.8, s.length - 0.8, y + 1.2 + f * 3.6, y + 3.2 + f * 3.6, 0.04, BLACK);
      slab(mesh, s, 0, s.length, y + f * 3.6 + 0.1, y + f * 3.6 + 1.2, 0, 0.7, SCHOOL);
    }
    const n = Math.max(1, Math.round(s.length / 7.5));
    const wide = s.length / n;
    for (let i = 0; i <= n; i++) {
      const c = Math.min(s.length - 0.55, Math.max(0.55, i * wide));
      slab(mesh, s, c - 0.55, c + 0.55, y - 0.2, top + 0.4, 0, 1.25, COLUMN);
    }
    for (let i = 0; i < n; i++) for (const up of [15.4, 19.4]) for (const d of [0.32, 0.68]) patch(mesh, s, (i + d) * wide - 1, (i + d) * wide + 1, y + up, y + up + 1.7, 0.05, PANES);
    slab(mesh, s, 0, s.length, open - 0.3, open + 0.1, 0, 0.5, SCHOOL);
  }
  const main = orient(tidy([[27421.5, 28567.3], [27425.1, 28584.8], [27445.1, 28580.1], [27446.6, 28589.5], [27445.7, 28597], [27443.9, 28603.2], [27440.6, 28609], [27435, 28614.5], [27435.7, 28621.5], [27433.6, 28626.9], [27428.2, 28631.5], [27422.7, 28633.3], [27423.6, 28637.1], [27386.9, 28644.4], [27387.9, 28649.6], [27377.5, 28651.9], [27363, 28583.4], [27393.9, 28571]].map(([e, n]) => corner(e!, n!)), 0.3));
  const storey = 3.7;
  const high = y + storey * 6;
  mesh.walls(main, y - 0.2, high, SCHOOL);
  roof(mesh, main, high, SCHOOL, { parapet: 1.1, plant: 0 });
  // The round end looks to the north-east.
  const end = corner(27430, 28600);
  for (const s of sides(main)) {
    const [x, z] = spot(s, s.length / 2);
    const round = Math.hypot(x - end[0], z - end[1]) < 26 && s.n[0] > 0.25 && s.length < 12;
    if (s.length < 2) continue;
    for (let f = 0; f < 6; f++) {
      const low = y + f * storey;
      if (round && f > 3) patch(mesh, s, 0, s.length, low - 0.1, low + storey + (f === 5 ? 1 : 0), 0.05, YELLOW);
      patch(mesh, s, round ? 0 : 0.9, round ? s.length : s.length - 0.9, low + 1.1, low + 2.7, 0.09, f === 0 ? BLACK : PANES);
      if (!round && s.length > 14) slab(mesh, s, 0.5, s.length - 0.5, low + storey - 0.35, low + storey + 0.7, 0, 0.8, SCHOOL);
      else slab(details, s, 0, s.length, low + 0.8, low + 1.05, 0, 0.3, SCHOOL);
    }
  }
}

/** Points of a wall or fence. Pieces that would block a road or path are left out. */
function pieces(site: Site, tx: number, ty: number, line: readonly (readonly [number, number])[], step: number, draw: (at: P, t: P, y: number, long: number, k: number) => void): void {
  const { city } = site;
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [svy21ToWorld(...line[i]!), svy21ToWorld(...line[i + 1]!)];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const t: P = [(b.x - a.x) / length, (b.z - a.z) / length];
    const n = Math.max(1, Math.round(length / step));
    for (let k = 0; k < n; k++) {
      const spotAt = (v: number): P => [mix(a.x, b.x, (k + v) / n), mix(a.z, b.z, (k + v) / n)];
      const middle = spotAt(0.5);
      if (!within(tx, ty, middle) || ![0, 0.25, 0.5, 0.75, 1].every((v) => city.isOpenGround(...spotAt(v)))) continue;
      draw([middle[0] + site.dx, middle[1] + site.dz], t, city.groundAt(...middle), length / n, k + i * 100);
    }
  }
}

/** The low white wall of the school with a loose hedge above it. */
const SCHOOL_WALL = [[27465.2, 28486.5], [27462, 28497], [27457.4, 28518.6], [27455.3, 28534.3], [27455.8, 28545.7], [27459.6, 28558.6], [27458.4, 28588.6], [27457.8, 28595.5]] as const;
function schoolWall(site: Site, tx: number, ty: number): void {
  pieces(site, tx, ty, SCHOOL_WALL, 3, (at, t, y, long, k) => {
    site.mesh.box(...at, ...t, long + 0.1, 0.3, y - 0.2, y + 1.15, WHITE);
    bush(site, ...at, y + 1, t, long + 0.5, 1.1, 1.35 + (k % 3) * 0.12, 4, GREEN);
  });
}

const FENCE = paint('#2f7a55', 'metal');
const POST = paint('#2b2f2f', 'metal');
/** Green pickets between black posts, along the lawn of the yellow flats. The street layer has the ones between the lanes. */
const FENCES = [
  [[27618, 28690.6], [27637, 28701.6], [27659, 28708.4], [27683, 28712.3]],
  [[27688, 28713], [27711, 28717], [27750, 28722.3], [27786, 28727]],
] as const;
function fences(site: Site, tx: number, ty: number): void {
  const { mesh, details, blockers } = site;
  const fence = ([x, z]: P, t: P, y: number, long: number): void => {
    const at = (d: number, up: number): V3 => [x + t[0] * d, y + up, z + t[1] * d];
    const [[ax, , az], [bx, , bz]] = [at(-long / 2, 0), at(long / 2, 0)];
    blockers.walls.push([ax, az, bx, bz, y - 0.2, y + 1.15]);
    for (const up of [0.2, 0.95]) mesh.tube([at(-long / 2, up), at(long / 2, up)], 0.03, 4, FENCE);
    mesh.tube([at(-long / 2, -0.1), at(-long / 2, 1.2)], 0.05, 4, POST);
    for (let d = -long / 2 + 0.2; d < long / 2; d += 0.2) details.tube([at(d, 0.1), at(d, 1.12)], 0.016, 3, FENCE);
  };
  for (const line of FENCES) pieces(site, tx, ty, line, 2.4, fence);
}

const CREAM = paint('#dedbc6');
const FLAT_YELLOW = paint('#d8c25a');
const REAR = paint('#c9b65c', 'hdb-corridor', 'white');
/** Long flats of nine floors: white parapets along the open corridors, with yellow ends. */
function longFlats(site: Site, tile: string, id: string): void {
  const { mesh, city } = site;
  const ring = orient(tidy(city.outline(tile, id), 2.6));
  const y = lowest(site, ring);
  const storey = 2.75;
  const floors = 9;
  const top = y + 0.4 + storey * floors;
  for (const s of sides(ring)) {
    if (s.length > 16) {
      const line: P[] = [spot(s, 0), spot(s, s.length)];
      mesh.wall(spot(s, 0, -1.3), spot(s, s.length, -1.3), y - 0.2, y + 0.4, FLAT_YELLOW);
      balconies(mesh, line, y + 0.4, top, { deep: 1.3, parapet: 1.15, white: CREAM, glass: REAR }, storey);
    } else {
      mesh.wall(s.a, s.b, y - 0.2, top, FLAT_YELLOW);
      const n = Math.max(1, Math.round(s.length / 4.2));
      if (s.length > 4) for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) {
        patch(mesh, s, ((i + 0.2) * s.length) / n, ((i + 0.8) * s.length) / n, y + 1.3 + f * storey, y + 2.6 + f * storey, 0.05, PANES);
      }
    }
  }
  roof(mesh, ring, top, CREAM, { parapet: 0.9, plant: 2.4 });
}

const RED_TILES = paint('#a4523f', 'tiles');
const LOW_HOMES = [['107_112', '50ac2de6'], ['107_112', '706f3e47'], ['107_112', '74b24805'], ['107_112', 'd3101f35'], ['108_112', 'cb487cbd']] as const;
/** Old flats of four floors, white with balconies and a long red roof. */
function lowFlats(site: Site, tile: string, id: string): void {
  const { mesh, details, city } = site;
  const b = boundingBox(tidy(city.outline(tile, id), 0.4));
  const ring = orient(rectangle(b.cx, b.cz, b.ux, b.uz, b.along - 0.4, b.across - 0.8));
  const y = lowest(site, ring);
  const storey = 3.1;
  const top = y + 0.5 + storey * 4;
  mesh.walls(ring, y - 0.2, top, WHITE);
  for (const s of sides(ring)) {
    const n = Math.max(2, Math.round(s.length / 4));
    const wide = s.length / n;
    for (let f = 0; f < 4; f++) for (let i = 0; i < n; i++) {
      const low = y + 0.5 + f * storey;
      const deep = s.length > 15 && i % 3 === 1;
      patch(mesh, s, (i + 0.14) * wide, (i + 0.86) * wide, low + (deep ? 0.1 : 0.9), low + 2.5, 0.05, deep ? BLACK : PANES);
      if (deep) slab(mesh, s, i * wide, (i + 1) * wide, low - 0.15, low + 0.95, 0, 1.1, WHITE);
      else slab(details, s, (i + 0.08) * wide, (i + 0.92) * wide, low + 2.6, low + 2.72, 0, 0.6, WHITE);
    }
  }
  hipRoof(mesh, ring, top, 0.5, 0.9, RED_TILES);
}

const PANEL = paint('#dfc65f');
/** The old people's home: two floors in white with yellow panels between the windows, under red tiles. */
function oldHome(site: Site): void {
  const { mesh, details, city } = site;
  const ring = orient(tidy(city.outline('108_112', '7362fa8a')));
  const y = lowest(site, ring) + 0.3;
  const eaves = y + 7.4;
  mesh.walls(ring, y - 0.5, eaves, WHITE);
  for (const [j, s] of sides(ring).entries()) {
    if (s.length < 3) continue;
    const n = Math.max(1, Math.round(s.length / 2.7));
    const wide = s.length / n;
    for (let i = 0; i < n; i++) {
      const yellow = (i + j) % 4 === 0;
      for (const up of [0.8, 4.4]) {
        patch(mesh, s, i * wide + 0.2, (i + 1) * wide - 0.2, y + up, y + up + 2.3, 0.04, yellow ? PANEL : paint('#3a4246', 'curtain', 'white'));
        if (!yellow) slab(details, s, (i + 0.5) * wide - 0.04, (i + 0.5) * wide + 0.04, y + up, y + up + 2.3, 0.04, 0.1, WHITE);
      }
      slab(mesh, s, i * wide - 0.17, i * wide + 0.17, y - 0.5, eaves, 0, 0.4, WHITE);
    }
    slab(mesh, s, 0, s.length, y + 3.5, y + 3.85, 0, 0.45, WHITE);
  }
  const wide = inset(ring, -0.9);
  const ridge = inset(ring, 3.4);
  mesh.loft(wide, eaves, ridge, eaves + 2.3, RED_TILES);
  mesh.floor(ridge, eaves + 2.3, RED_TILES);
  mesh.floor(wide, eaves - 0.05, WHITE, [], true);
}
/** Its garden wall of old concrete, a hedge, and a wall of red brick behind. */
const HOME_WALL = [[27712.5, 28746.6], [27745, 28753], [27782, 28759.5]] as const;
function homeWall(site: Site, tx: number, ty: number): void {
  pieces(site, tx, ty, HOME_WALL, 3, (at, t, y, long, k) => {
    site.mesh.box(...at, ...t, long + 0.05, 0.3, y - 0.2, y + 0.95, paint('#a39d92', 'roof'));
    if (k % 100 > 3) bush(site, at[0] + t[1] * 0.9, at[1] - t[0] * 0.9, y, t, long + 0.4, 1.1, 1.5, 4, GREEN);
  });
}

/** An old railway house on the lawn: pale pink walls and a red roof. */
function railwayHouse(site: Site): void {
  const { mesh, city } = site;
  const ring = orient(tidy(city.outline('108_112', 'ca0e6105')));
  const y = lowest(site, ring);
  const pink = paint('#d9bcae');
  mesh.walls(ring, y - 0.2, y + 6.6, pink);
  for (const s of sides(ring)) {
    if (s.length < 3) continue;
    const n = Math.max(1, Math.round(s.length / 2.8));
    for (let i = 0; i < n; i++) for (const up of [0.9, 4]) patch(mesh, s, ((i + 0.2) * s.length) / n, ((i + 0.8) * s.length) / n, y + up, y + up + 1.7, 0.05, PANES);
  }
  belt(mesh, ring, y + 3.3, 0.25, 0.2, WHITE);
  const wide = inset(ring, -0.8);
  const { cx, cz } = boundingBox(ring);
  mesh.floor(wide, y + 6.55, WHITE, [], true);
  mesh.pyramid(wide, y + 6.6, [cx, y + 10.6, cz], RED_TILES);
}

const DARK_GLASS = paint('#39434a', 'shelves', 'white');
/** Two towers of 56 floors: dark glass behind thin balconies, with white lines from bottom to top. */
function tallTower(site: Site, id: string): void {
  const { mesh, details, city } = site;
  const ring = orient(tidy(city.outline('107_112', id), 1.4));
  const y = lowest(site, ring);
  const top = y + 192;
  mesh.walls(ring, y - 0.2, top, DARK_GLASS);
  const line = paint('#c9ced0', 'metal');
  const grey = paint('#6c757a', 'metal');
  for (const s of sides(ring)) {
    if (s.length < 3) continue;
    const n = Math.max(1, Math.round(s.length / 6));
    for (let i = 0; i <= n; i++) {
      const c = Math.min(s.length - 0.2, Math.max(0.2, (i * s.length) / n));
      slab(mesh, s, c - 0.16, c + 0.16, y - 0.2, top + 3, 0, 0.75, line);
    }
    // Further up nobody sees them.
    for (let f = 1; f < 22; f++) slab(details, s, 0, s.length, y + f * 3.43 - 0.15, y + f * 3.43 + 0.1, 0, 0.5, grey);
  }
  roof(mesh, ring, top, grey, { parapet: 1.4, plant: 5 });
}

const TOWERS = ['9d49dbaf', 'b530c101'];
const why = 'Modelled by hand in kampong-bahru-north.ts';
const HIDDEN = ['89aeba38', '6eb568e9', '118d9f1b', '66c5d44b', 'ab9dd136', '9d6e9783', '9acc647d', '7b3e51b5', 'fa6c70e1', '4f3f96db', ...ROUND, '0934b8a1', '0062648d', '540104e4', '7362fa8a', 'ca0e6105', ...TOWERS, ...LOW_HOMES.map(([, id]) => id)];
const each = (name: string, tiles: string[], build: (site: Site, tx: number, ty: number) => void): NonNullable<Landmark['models']> => tiles.map((tile) => {
  const [tx, ty] = tile.split('_').map(Number) as [number, number];
  return { name: `Kampong Bahru Road: ${name} in ${tile}`, tile, build: (site) => build(site, tx, ty) };
});
export default {
  models: [
    { name: 'Kampong Bahru Road: white church with two towers', tile: '107_110', build: church },
    { name: 'Kampong Bahru Road: church centre', tile: '106_110', build: centre },
    { name: 'Kampong Bahru Road: white hotel', tile: '106_110', build: hotel },
    { name: 'Kampong Bahru Road: small white houses', tile: '107_110', build: (site) => sheds(site, '107_110', [['ab9dd136', 4.2], ['66c5d44b', 3.6], ['9d6e9783', 6.2], ['9acc647d', 2.8], ['7b3e51b5', 3.4], ['fa6c70e1', 3], ['4f3f96db', 3]]) },
    { name: 'Kampong Bahru Road: round shelters with green roofs', tile: '107_111', build: shelters },
    { name: 'Kampong Bahru Road: school with blue columns', tile: '107_111', build: school },
    ...each('school wall and hedge', ['107_111'], schoolWall),
    ...each('green fences', ['107_111', '107_112', '108_112'], fences),
    { name: 'Kampong Bahru Road: long yellow flats, north', tile: '108_112', build: (site) => longFlats(site, '108_112', '0062648d') },
    { name: 'Kampong Bahru Road: long yellow flats, south', tile: '108_111', build: (site) => longFlats(site, '108_111', '540104e4') },
    ...LOW_HOMES.map(([tile, id]) => ({ name: `Kampong Bahru Road: low flats with a red roof ${id}`, tile, build: (site: Site) => lowFlats(site, tile, id) })),
    { name: "Kampong Bahru Road: old people's home", tile: '108_112', build: oldHome },
    ...each("wall of the old people's home", ['108_112'], homeWall),
    { name: 'Kampong Bahru Road: railway house', tile: '108_112', build: railwayHouse },
    ...TOWERS.map((id) => ({ name: `Kampong Bahru Road: tall dark tower ${id}`, tile: '107_112', build: (site: Site) => tallTower(site, id) })),
  ],
  corrections: {
    ...Object.fromEntries(HIDDEN.map((id) => [id, { hide: true as const, why }])),
    // The map guesses 43 metres for these low halls.
    '23e91064': { height: 8, why: 'A low temple hall' }, ed06a2da: { height: 11, why: 'A low house beside the church' },
  },
} satisfies Landmark;
