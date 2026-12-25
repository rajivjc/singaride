/**
 * Toa Payoh Swimming Complex as it was before it closed on 31 October 2023, with its grandstand,
 * clubhouse and diving tower. The water itself is in the `sports` layer: see tools/sports.
 *
 * Positions follow the mapped outlines. Shapes and colours follow photographs. Heights are estimates.
 */
import { CLUBHOUSE, EAST_ROOMS, POOL_LIST, POOL_STAND, TENT, WEST_WING, on, type Plot, type Spot } from '../../../src/modules/sports/layout.ts';
import { lettering } from '../../hdb/kit.ts';
import { BLUE, BRICK, CONCRETE, Frame, GREY, NAVY, PALE, RED, SLATE, STEEL, TAN, WORN, arch, fence, masts } from '../../sports/kit.ts';
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';

const TILE = '116_135';
const SEAT = paint('#3d8fd0');
const SEAT_BACK = paint('#2f78b6');
const BANDS: Paint = { facade: 'louvred', colour: '#cfcdc4', accent: 'olive' };
const TEAL: Paint = { facade: 'curtain', colour: '#4f9a9c' };

/** Rows of the grandstand: how many, how deep and how high each one is, and where the first starts. */
export const ROWS = { count: 12, deep: 0.82, rise: 0.41, first: 1.25, front: 8.2 };
const TOP = ROWS.first + ROWS.count * ROWS.rise;
const HALF = POOL_STAND.long / 2;
const AISLES = [-20.5, -7, 7, 20.5];

function grandstand(site: Site): void {
  const { mesh, details } = site;
  const f = new Frame(site, TILE, POOL_STAND);
  const back = ROWS.front - ROWS.count * ROWS.deep;
  // Steps of seats, drawn as risers and treads only.
  const edge: P[] = [[ROWS.front, 0], [ROWS.front, ROWS.first]];
  for (let r = 0; r < ROWS.count; r++) {
    const y = ROWS.first + r * ROWS.rise;
    const v = ROWS.front - r * ROWS.deep;
    f.block(mesh, [-HALF, HALF], [v - ROWS.deep, v], [r ? y : 0, y + ROWS.rise], r ? SEAT : PALE, SEAT_BACK, false);
    edge.push([v, y + ROWS.rise], [v - ROWS.deep, y + ROWS.rise]);
    // The seat's lip and the pale nosing of the aisles.
    f.block(details, [-HALF + 0.3, HALF - 0.3], [v - 0.34, v + 0.03], [y + ROWS.rise, y + ROWS.rise + 0.05], SEAT);
    for (const u of AISLES) f.block(details, [u - 0.6, u + 0.6], [v - ROWS.deep * 0.6, v + 0.05], [y + ROWS.rise - ROWS.rise / 2, y + ROWS.rise + 0.06], PALE);
  }
  // Pale walls at both ends, a step above the seats.
  for (const u of [-HALF - 0.25, HALF + 0.25]) {
    for (let r = 0; r < ROWS.count; r += 2) {
      const v = ROWS.front + 0.2 - r * ROWS.deep;
      f.block(mesh, [u - 0.25, u + 0.25], [v - ROWS.deep * 2, v], [0, ROWS.first + (r + 2) * ROWS.rise + 0.55], PALE);
    }
  }
  // The walkway behind the seats, its dark red wall, and the columns that carry the roof.
  f.block(mesh, [-HALF, HALF], [-8.4, back], [0.1, TOP], BANDS, CONCRETE, false);
  f.block(mesh, [-HALF, HALF], [-5.2, -4.9], [TOP, TOP + 3.1], BRICK);
  for (let i = 0; i <= 10; i++) {
    const u = -HALF + 0.6 + (i * (POOL_STAND.long - 1.2)) / 10;
    f.block(mesh, [u - 0.18, u + 0.18], [-2.2, -1.75], [TOP, TOP + 3], PALE);
    f.block(details, [u - 0.1, u + 0.1], [-8.2, -2], [TOP + 2.7, TOP + 3], PALE);
  }
  f.block(mesh, [-HALF - 0.4, HALF + 0.4], [-1.75, -1.35], [TOP + 2.75, TOP + 3.55], STEEL);
  f.block(details, [-HALF, HALF], [-1.6, -1.55], [TOP + 0.95, TOP + 1], STEEL);
  for (let u = -HALF; u <= HALF; u += 1.55) f.block(details, [u - 0.02, u + 0.02], [-1.6, -1.55], [TOP, TOP + 1], STEEL);
  // The barrel roof, low towards the other pools.
  f.roof(mesh, [-HALF - 0.6, HALF + 0.6], arch([-9.6, TOP + 0.9], [-1.4, TOP + 3.5], 1.9, 12), SLATE);
  // Three storeys of openings towards the training pool, between pale piers that pass the roof and lean out.
  for (let i = 0; i <= 10; i++) {
    const u = -HALF + 0.3 + (i * (POOL_STAND.long - 0.6)) / 10;
    const blade = (v: number, y: number, wide: number, deep: number): V3[] =>
      ([[-wide, -deep], [wide, -deep], [wide, deep], [-wide, deep], [-wide, -deep]] as const).map(([a, b]) => f.point(u + a, v + b, y)).reverse();
    mesh.sheet([blade(-8.7, 0, 0.22, 0.42), blade(-8.8, TOP + 0.8, 0.22, 0.42), blade(-10.2, TOP + 5.6, 0.16, 0.2), blade(-10.7, TOP + 7, 0.1, 0.06)], PALE, [1, 1], true);
  }
  for (const y of [2.1, 4.2]) f.block(mesh, [-HALF, HALF], [-8.75, -8.4], [y, y + 0.75], PALE);
  // Two flights from the pool's edge up to the fifth row.
  for (const u of [-13.8, 13.8]) {
    f.extrude(mesh, [u - 0.9, u + 0.9], [[ROWS.front - 4.2, ROWS.first + 4.9 * ROWS.rise], [ROWS.front + 0.6, ROWS.first + 1.25], [ROWS.front + 2.6, 0.02], [ROWS.front + 1.9, 0.02], [ROWS.front - 4.2, ROWS.first + 4 * ROWS.rise]], CONCRETE);
    for (const side of [-0.85, 0.85]) details.tube([f.point(u + side, ROWS.front + 2.5, 1), f.point(u + side, ROWS.front + 0.6, ROWS.first + 2.2), f.point(u + side, ROWS.front - 4, ROWS.first + 5 * ROWS.rise + 0.95)], 0.025, 5, STEEL);
  }
}

/** The long white clubhouse: open below, blue-green glass above, and an arch in the middle. */
function clubhouse(site: Site): void {
  const { mesh, details } = site;
  const f = new Frame(site, TILE, CLUBHOUSE);
  const FLOOR = 3.9;
  const [NORTH, SOUTH] = [-9.5, 11];
  // Ground floor, with a way through from the road to the pools.
  const WAY: P = [-26, -18];
  for (const [u0, u1] of [[-29.5, WAY[0]], [WAY[1], 50]] as P[]) {
    f.block(mesh, [u0, u1], [NORTH, 6.5], [0, FLOOR], { facade: 'lobby', colour: '#8d93a6', accent: 'blue' }, CONCRETE, false);
  }
  f.block(mesh, [-29.8, 50.4], [NORTH - 0.4, SOUTH], [FLOOR - 0.5, FLOOR + 0.15], PALE, CONCRETE, true);
  for (let i = 0; i <= 16; i++) {
    const u = -29 + i * 4.9;
    if (Math.abs(u - (WAY[0] + WAY[1]) / 2) < 3.6) continue;
    f.block(mesh, [u - 0.17, u + 0.17], [SOUTH - 0.75, SOUTH - 0.4], [0, FLOOR - 0.5], PALE);
  }
  // Turnstiles beside the way in, and the counter.
  f.block(mesh, [WAY[0] + 0.3, WAY[0] + 1.6], [-4, 0], [0, 1.05], NAVY);
  for (const v of [-3.2, -1.8, -0.4]) f.block(details, [WAY[0] + 1.6, WAY[0] + 2.2], [v - 0.03, v + 0.03], [0.8, 0.86], STEEL);
  // Upper floor.
  const UP = FLOOR + 3.3;
  f.block(mesh, [-29, 43], [-6, 7], [FLOOR, UP], TEAL, PALE, false);
  f.block(mesh, [-29, 43], [7, 7.25], [FLOOR, FLOOR + 0.95], PALE);
  f.block(mesh, [-29, 43], [6.9, 7.5], [UP - 0.5, UP + 0.1], PALE);
  for (let i = 0; i <= 18; i++) f.block(mesh, [-29.1 + i * 4, -28.85 + i * 4], [7, 7.3], [FLOOR + 0.95, UP - 0.5], PALE);
  // Rail along the terrace in front of it.
  for (const y of [0.55, 1.05]) f.block(details, [-29.6, 50.2], [SOUTH - 0.15, SOUTH - 0.1], [FLOOR + 0.12 + y, FLOOR + 0.16 + y], STEEL);
  for (let u = -29.6; u <= 50.2; u += 1.9) f.block(details, [u - 0.025, u + 0.025], [SOUTH - 0.15, SOUTH - 0.1], [FLOOR + 0.1, FLOOR + 1.2], STEEL);
  // The barrel roof between two pavilions with hipped roofs.
  f.roof(mesh, [-20, 34], arch([-7.4, UP + 0.5], [6.6, UP + 0.5], 2.3, 12), TAN);
  for (const [u0, u1] of [[-29.6, -20], [34, 43.6]] as P[]) {
    f.block(mesh, [u0, u1], [-7.4, 8.4], [FLOOR + 0.1, UP + 0.3], { facade: 'punched', colour: '#d9d7d0' }, PALE, false);
    const [x, y, z] = f.point((u0 + u1) / 2, 0.5, UP + 3.2);
    mesh.pyramid(f.ring(u0 - 0.5, u1 + 0.5, -7.9, 8.9), f.y + UP + 0.3, [x, y, z], TAN);
  }
  // The half-round bay over the pools, with its arched gable.
  const bay = f.at(6.3, 7);
  const round = (r: number): P[] => Array.from({ length: 17 }, (_, i): P => {
    const a = (i / 16) * Math.PI;
    const [cu, cv] = [Math.cos(a) * r, Math.sin(a) * r];
    return [bay[0] + f.along[0] * cu + f.right[0] * cv, bay[1] + f.along[1] * cu + f.right[1] * cv];
  }).reverse();
  mesh.prism(round(6.6), f.y + FLOOR - 0.5, f.y + FLOOR + 0.15, PALE, CONCRETE, true);
  mesh.prism(round(4.2), f.y + FLOOR, f.y + UP + 0.1, TEAL, PALE);
  const gable: P[] = [];
  for (let i = 0; i <= 14; i++) {
    const a = (i / 14) * Math.PI;
    gable.push([-Math.cos(a) * 4.4, UP + Math.sin(a) * 3]);
  }
  // Seen from the pools: a thick white arch around a fan of glass.
  mesh.sheet([gable.map(([d, y]) => f.point(6.3 + d, 7.5, y)), gable.map(([d, y]) => f.point(6.3 + d * 0.72, 7.5, UP + (y - UP) * 0.72))], PALE, [1, 1], true);
  mesh.sheet([gable.map(([d, y]) => f.point(6.3 + d, 0, y)), gable.map(([d, y]) => f.point(6.3 + d, 7.5, y))], TAN, [4, 2], true);
  mesh.sheet([gable.map(([d, y]) => f.point(6.3 + d * 0.72, 7.3, UP + (y - UP) * 0.72)), gable.map(() => f.point(6.3, 7.3, UP))], { facade: 'curtain', colour: '#3a4a52' }, [1, 1], true);
  const [lx, lz] = f.at(-22, NORTH - 0.45);
  lettering(details, 'SWIMMING COMPLEX', lx, lz, { nx: -f.right[0], nz: -f.right[1] }, f.y + FLOOR - 0.42, 0.5, { ...PALE, accent: 'blue' });
}

/** The low wing over the way in, and the arched canopy in front of it. */
function entrance(site: Site): void {
  const { mesh, details } = site;
  const f = new Frame(site, TILE, WEST_WING);
  // Changing rooms, below a broad tan roof.
  f.block(mesh, [-30, 24], [2, 12], [0, 3.3], { facade: 'breeze', colour: '#cfc9ba' }, CONCRETE, false);
  f.extrude(mesh, [-31, 25], [[0.6, 3.3], [7, 4.7], [13.4, 3.3], [13.4, 3.1], [0.6, 3.1]], TAN);
  f.block(mesh, [-30, -4], [-12, 0], [0, 3.6], { facade: 'breeze', colour: '#cfc9ba' }, CONCRETE, false);
  f.block(mesh, [-30.6, -3.4], [-12.6, 0.6], [3.6, 3.95], PALE);
  // Yellow-grey columns under a barrel of dark sheet on open trusses.
  const c: Plot = { middle: on(WEST_WING, 37, -6), along: WEST_WING.along, long: 26, wide: 13 };
  const g = new Frame(site, TILE, c);
  const arc = arch([-7, 5.4], [7, 5.4], 3.1, 14);
  g.roof(mesh, [-13, 13], arc, SLATE, STEEL, 0.16);
  for (const u of [-10, 0, 10]) {
    for (const v of [-5, 5]) g.post(mesh, u, v, 0, 6.6, 0.26, paint('#cdbb72'), 12);
    const lower = arc.map(([v, y]): P => [v * 0.98, y - 0.75]);
    details.tube(arc.map(([v, y]) => g.point(u, v, y - 0.04)), 0.05, 5, STEEL);
    details.tube(lower.map(([v, y]) => g.point(u, v, y)), 0.05, 5, STEEL);
    arc.forEach(([v, y], i) => {
      const next = lower[Math.min(i + 1, lower.length - 1)]!;
      details.tube([g.point(u, v, y - 0.04), g.point(u, next[0], next[1])], 0.03, 4, STEEL);
      details.tube([g.point(u, v, y - 0.04), g.point(u, lower[i]![0], lower[i]![1])], 0.03, 4, STEEL);
    });
  }
  const [lx, lz] = g.at(0, -7.05);
  g.block(mesh, [-7.6, 7.6], [-7.1, -6.95], [4.35, 5.35], NAVY);
  lettering(details, 'TOA PAYOH SWIMMING COMPLEX', lx - g.right[0] * 0.06, lz - g.right[1] * 0.06, { nx: -g.right[0], nz: -g.right[1] }, g.y + 4.55, 0.6, { ...NAVY, accent: 'white' }, 14);
}

/** Boards and platforms at the south end of the diving pool. */
function divingTower(site: Site): void {
  const { mesh, details } = site;
  const pool = POOL_LIST.find((p) => p.name === 'diving')!;
  const f = new Frame(site, TILE, pool);
  const end = -pool.long / 2;
  const WHITE = paint('#dcdad3');
  // Two shafts, with platforms at 3, 5, 7.5 and 10 m that reach out over the water.
  for (const v of [2.3, 5.9]) f.block(mesh, [end - 4.2, end - 3], [v - 0.32, v + 0.32], [0, 10], WHITE);
  for (const [y, reach, v0, v1] of [[10, 1.6, 2.4, 5.8], [7.5, 1.6, 4.4, 7], [5, 1.4, 1.4, 4], [3, 1.4, 4.6, 6.6]] as const) {
    f.block(mesh, [end - 5.4, end + reach], [v0, v1], [y - 0.3, y], WHITE, { ...CONCRETE, colour: '#5f8fb0' }, true);
    for (const v of [v0 + 0.05, v1 - 0.05]) {
      for (const h of [0.55, 1.05]) details.tube([f.point(end - 5.3, v, y + h), f.point(end + reach - 0.9, v, y + h)], 0.022, 5, STEEL);
      for (let u = end - 5.3; u < end + reach - 0.8; u += 1.1) details.tube([f.point(u, v, y), f.point(u, v, y + 1.05)], 0.02, 4, STEEL);
    }
  }
  // Ladders up the back.
  for (const [v, y] of [[3.6, 5], [5, 10]] as const) {
    for (const s of [-0.28, 0.28]) details.tube([f.point(end - 5.5, v + s, 0), f.point(end - 5.5, v + s, y + 1)], 0.025, 5, STEEL);
    for (let h = 0.3; h < y; h += 0.3) details.tube([f.point(end - 5.5, v - 0.28, h), f.point(end - 5.5, v + 0.28, h)], 0.015, 4, STEEL);
  }
  // Springboards at 1 and 3 m.
  for (const [v, y] of [[-7, 1], [-4.6, 1], [-1.8, 3]] as const) {
    f.block(mesh, [end - 3.8, end - 1], [v - 0.35, v + 0.35], [0, y - 0.15], WHITE);
    f.block(mesh, [end - 4, end + 1.5], [v - 0.25, v + 0.25], [y - 0.05, y], paint('#7fb3cf'), paint('#8fc0d8'), true);
    for (const s of [-0.34, 0.34]) details.tube([f.point(end - 4, v + s, y - 0.1), f.point(end - 4, v + s, y + 0.95), f.point(end - 1.2, v + s, y + 0.95), f.point(end - 1.2, v + s, y - 0.1)], 0.022, 5, STEEL);
  }
}

/** Starting blocks, ladders, lifeguards' chairs, umbrellas and benches. */
function poolside(site: Site): void {
  const { mesh, details } = site;
  for (const pool of POOL_LIST) {
    const f = new Frame(site, TILE, pool);
    const [l, w] = [pool.long / 2, pool.wide / 2];
    if (pool.name === 'competition') {
      for (let i = 0; i < pool.lanes; i++) {
        const v = (i + 0.5 - pool.lanes / 2) * (pool.wide / pool.lanes);
        for (const end of [1, -1]) {
          f.extrude(details, [end * (l + 0.35), end * (l + 0.95)].sort((a, b) => a - b) as P, [[v - 0.26, 0.12], [v - 0.26, 0.8], [v + 0.26, 0.8], [v + 0.26, 0.12]], PALE);
          f.block(details, [end * (l + 0.33), end * (l + 0.97)].sort((a, b) => a - b) as P, [v - 0.28, v + 0.28], [0.8, 0.86], NAVY);
        }
      }
    }
    // Ladders at the corners.
    for (const u of [-l + 3, l - 3]) {
      for (const side of [-1, 1]) {
        for (const d of [-0.25, 0.25]) {
          details.tube([f.point(u + d, side * (w - 0.12), -0.6), f.point(u + d, side * (w - 0.12), 0.75), f.point(u + d, side * (w + 0.12), 0.95), f.point(u + d, side * (w + 0.5), 0.75), f.point(u + d, side * (w + 0.55), 0.1)], 0.02, 6, STEEL);
        }
      }
    }
  }
  // Lifeguards' chairs beside the two pools for the public, and by the competition pool.
  const chairs: [number, number, number, number][] = [[0, 0, 11.2, -1], [0, -14, 11.2, -1], [1, 14, 9.6, -1], [2, 6, 11.4, -1]];
  for (const [n, u, v, way] of chairs) {
    const f = new Frame(site, TILE, POOL_LIST[n]!);
    for (const a of [-0.4, 0.4]) for (const b of [-0.4, 0.4]) mesh.tube([f.point(u + a * 1.4, v + b * 1.4, 0.05), f.point(u + a, v + b, 1.8)], 0.035, 5, STEEL);
    f.block(details, [u - 0.42, u + 0.42], [v - 0.42, v + 0.42], [1.76, 1.84], RED);
    f.block(details, [u - 0.42, u + 0.42], way < 0 ? [v + 0.36, v + 0.42] : [v - 0.42, v - 0.36], [1.84, 2.5], RED);
    for (const h of [0.5, 0.95, 1.4]) details.tube([f.point(u - 0.5, v + 0.5, h), f.point(u + 0.5, v + 0.5, h)], 0.02, 4, STEEL);
  }
  // Blue umbrellas and loungers between the training and the teaching pool.
  const t = new Frame(site, TILE, POOL_LIST[1]!);
  for (const [i, u] of [-20, -11, -2, 7, 21].entries()) {
    const v = -t.plot.wide / 2 - 3.1;
    t.post(mesh, u, v, 0.1, 2.35, 0.035, STEEL, 6);
    const [x, z] = t.at(u, v);
    site.blockers.walls.push([...t.at(u - 1.2, v + 0.2), ...t.at(u + 1.2, v + 0.2), t.y - 1, t.y + 1]);
    const cap = i % 3 === 1 ? paint('#d9d4c4') : BLUE;
    details.turned(x, z, [[1.75, t.y + 2.15], [0.9, t.y + 2.55], [0.04, t.y + 2.85]], 8, cap);
    details.turned(x, z, [[0.04, t.y + 2.8], [0.9, t.y + 2.5], [1.75, t.y + 2.12]], 8, cap);
    for (const s of [-0.9, 0.9]) {
      t.block(details, [u + s - 0.3, u + s + 0.3], [v - 0.5, v + 0.95], [0.42, 0.48], PALE);
      t.extrude(details, [u + s - 0.3, u + s + 0.3], [[v - 0.95, 0.9], [v - 0.5, 0.5], [v - 0.5, 0.43], [v - 0.98, 0.84]], PALE);
      for (const [a, b] of [[-0.26, -0.4], [0.26, -0.4], [-0.26, 0.85], [0.26, 0.85]] as const) t.block(details, [u + s + a - 0.02, u + s + a + 0.02], [v + b - 0.02, v + b + 0.02], [0.1, 0.42], STEEL);
    }
  }
}

/** The covered walk along the west side, low rooms in the east, the tent, and the wall towards the expressway. */
function edges(site: Site): void {
  const { mesh, details } = site;
  const west: Plot = { middle: [29802.5, 34700], along: POOL_STAND.along, long: 62, wide: 4 };
  const f = new Frame(site, TILE, west);
  f.block(mesh, [-31, 31], [-2, 1.8], [2.75, 2.95], PALE, { facade: 'metal', colour: '#9fa3a3' }, true);
  for (let u = -30; u <= 30.1; u += 5) for (const v of [-1.6, 1.4]) f.post(mesh, u, v, 0, 2.75, 0.07, PALE, 8);
  for (let u = -27; u <= 27; u += 9) {
    f.block(mesh, [u - 1.6, u + 1.6], [-1.3, -0.85], [0.42, 0.5], BLUE, BLUE, true);
    for (const s of [-1.3, 1.3]) f.block(mesh, [u + s - 0.05, u + s + 0.05], [-1.25, -0.9], [0, 0.42], GREY);
  }
  const e = new Frame(site, TILE, EAST_ROOMS);
  e.block(mesh, [-26, 26], [-4.6, 4.6], [0, 3.2], { facade: 'slots', colour: '#d3cdbd' }, CONCRETE, false);
  e.extrude(mesh, [-26.6, 26.6], [[-5.6, 3.1], [0, 4.4], [5.6, 3.1], [5.6, 2.95], [-5.6, 2.95]], TAN);
  const t = new Frame(site, TILE, TENT);
  t.roof(mesh, [-6, 6], [...arch([-4.6, 0], [4.6, 0], 0, 1).slice(0, 1), [-4.6, 2.2], ...arch([-4.6, 2.2], [4.6, 2.2], 2.6, 10).slice(1, -1), [4.6, 2.2], [4.6, 0]], paint('#dedcd4'), paint('#dedcd4'), 0.05);
  for (let u = -6; u <= 6; u += 3) details.tube([[-4.6, 0], ...arch([-4.6, 2.2], [4.6, 2.2], 2.6, 12), [4.6, 0]].map(([v, y]) => t.point(u, v!, y! + 0.06)), 0.05, 5, GREY);
  // The brick-red wall along the south.
  const wall: Spot[] = [[29806.6, 34671.5], [29878, 34664], [29980.5, 34656.6]];
  const to = f.to;
  wall.slice(1).forEach((b, i) => {
    const [p, q] = [to(wall[i]!), to(b)];
    const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
    mesh.box((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (q[0] - p[0]) / long, (q[1] - p[1]) / long, long, 0.2, f.y - 0.1, f.y + 1.9, BRICK, WORN);
  });
  fence(site, TILE, [[29813, 34741], [29799, 34733], [29797.6, 34671.5], [29806.6, 34671.5]], { height: 2.1, p: PALE });
  fence(site, TILE, [[29980.4, 34656.6], [29981, 34664]], { height: 2.1, p: PALE });
}

export default {
  models: [{
    name: 'Toa Payoh Swimming Complex', tile: TILE,
    build(site) {
      grandstand(site);
      clubhouse(site);
      entrance(site);
      divingTower(site);
      poolside(site);
      edges(site);
      masts(site, TILE, false);
    },
  }],
  corrections: Object.fromEntries([
    'e4bdcbc8', '352e5aed', '32668c15', 'c24e1361', '594177ae', '4c4d9a04', '620a347d', '8bf52a75', '67447c27', '72c2b462', 'c33c0257', '8e944df2',
    '047aa686', '90a95598', '14ff2c6f', '4a2c8525', '9937a2f4', 'ccfff9f2', '2d7b48de',
  ].map((id) => [id, { hide: true, why: 'Modelled by hand, or part of the building site that replaced the pools' }])),
} satisfies Landmark;
