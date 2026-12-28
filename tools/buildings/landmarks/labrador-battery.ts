/**
 * What is left of Fort Pasir Panjang, the battery on the hill of Labrador Nature Reserve: the brick walls at its
 * entrance, two gun positions on the crest, the gun on show and its crew, the store of 1892, the lookout, the memorial
 * court with its rows of plaques, and the doors of its two tunnels. One can be ridden through (tools/tunnels), the other is shut.
 *
 * Known from the map: where the paths and steps run, and where the signs about the battery, the guns and the tunnel stand.
 * From photos of 2006: what each piece looks like. Guessed: which piece stands on which path, all
 * sizes, and everything the photos don't show. What the walls are made of today may have changed.
 *
 * Positions are SVY21 metres, east then north.
 */
import { CROWN, DOORS, HALF } from '../../tunnels/labrador.ts';
import { lettering } from '../../hdb/kit.ts';
import type { Site } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { Face, railing } from '../relief.ts';
import { circle, orient, rectangle, type P, type Ring } from '../shape.ts';
import { dir, hillIn, inTile, move, standOn, type Frame } from './hill-frame.ts';
import type { Landmark } from './index.ts';
import { ball, groundAt, mix, paint, steps } from './kit.ts';
import { palm } from './sentosa-kit.ts';

/** Old lime plaster over brick and concrete, black with rain and moss. */
const WALL = paint('#625d52');
const MOSSY = paint('#54563f');
const COPING = paint('#6a665a');
const BARE = paint('#a8a498');
const HOLLOW = paint('#2f2d29');
const TREAD = paint('#5b584f');
const RED_STEP = paint('#7b4a3c');
const BRICK = paint('#94573f', 'brick');
const BRICK_TOP = paint('#a4664c');
const FLOOR = paint('#6b6a66');
const TAN = paint('#a78f7b');
const STONE = paint('#9f917b');
const BRONZE = paint('#6b4334');
const GUN = paint('#3c4043');
const GUN_LIGHT = paint('#555a5d');
const FIGURE = paint('#2f3133');
const WHITE = paint('#dcdbd4');
const BARS = paint('#a6a9a7');
const JOINT = paint('#9a8a68');
const LEAVES = paint('#3f5f2c', 'planting', 'planting');
const IVY = paint('#324f27', 'planting', 'planting');
const LITTER = paint('#6b5139');

const hill = await hillIn(['95_107', '95_108', '96_107', '96_108']);

const stand = standOn(hill);

/** Part of a round band, from one angle to another. An angle of 0 lies along `u`, and they grow to the right. */
const spots = ({ p }: Frame, r: number, from: number, to: number, n: number): P[] => steps(n).map((t) => p(Math.cos(mix(from, to, t)) * r, Math.sin(mix(from, to, t)) * r));
const sector = (f: Frame, r0: number, r1: number, from: number, to: number, n: number): Ring => orient([...spots(f, r0, from, to, n), ...spots(f, r1, from, to, n).reverse()]);

const solid = (site: Site, points: Ring, bottom: number, top: number): void => { site.blockers.rings.push({ points: orient(points), bottom, top }); };

/** A rounded lip along the top of a wall. */
const lip = (mesh: Mesh, line: P[], y: number, r = 0.16, p = COPING): void => mesh.tube(line.map(([x, z]): V3 => [x, y, z]), r, 6, p);

/** A straight stair up along `u` from `at`, closed at its sides. */
function stair(site: Site, at: P, u: P, wide: number, run: number, rise: number, n: number, y: number, p: Paint, side: Paint = WALL): void {
  for (let k = 0; k < n; k++) {
    const c = move(at, u, ((k + 0.5) * run) / n);
    site.mesh.box(...c, ...u, run / n, wide, y - 0.5, y + ((k + 1) * rise) / n, k % 2 ? side : p, p);
  }
}

/** A wall that slopes from one height to another. */
function slopingWall(site: Site, a: P, b: P, bottom: number, ha: number, hb: number, thick: number, p: Paint, cap: Paint): void {
  const f = new Face(site.mesh, a, b);
  const q = (...c: [V3, V3, V3, V3]): void => site.mesh.panel(...c, p);
  const [l, h] = [f.length, thick / 2];
  q(f.at(0, bottom, h), f.at(l, bottom, h), f.at(l, hb, h), f.at(0, ha, h));
  q(f.at(l, bottom, -h), f.at(0, bottom, -h), f.at(0, ha, -h), f.at(l, hb, -h));
  q(f.at(0, bottom, -h), f.at(0, bottom, h), f.at(0, ha, h), f.at(0, ha, -h));
  q(f.at(l, bottom, h), f.at(l, bottom, -h), f.at(l, hb, -h), f.at(l, hb, h));
  const g = h + 0.06;
  site.mesh.panel(f.at(0, ha, g), f.at(l, hb, g), f.at(l, hb, -g), f.at(0, ha, -g), cap);
  for (const s of [g, -g]) {
    const c: [V3, V3, V3, V3] = [f.at(0, ha - 0.14, s), f.at(l, hb - 0.14, s), f.at(l, hb, s), f.at(0, ha, s)];
    site.mesh.panel(...(s > 0 ? c : [c[1], c[0], c[3], c[2]] as typeof c), cap);
  }
  site.blockers.walls.push([...a, ...b, bottom, Math.max(ha, hb)]);
}

/** A wall in short straight pieces with a lip on top. `hollow` says which pieces have a recess for shells, plastered white inside. */
function curvedWall(site: Site, line: P[], y: number, high: number, hollow: readonly number[], bottom = y - 1.2): void {
  for (let i = 0; i + 1 < line.length; i++) {
    const f = new Face(site.mesh, line[i]!, line[i + 1]!);
    if (hollow.includes(i)) {
      f.storey(bottom, y + high, { bays: 1, wide: Math.min(1, f.length - 0.4), low: y + 0.45, high: y + high - 0.45, deep: 0.45, wall: WALL, glass: null, side: HOLLOW });
      f.flat(0, f.length, y + 0.4, y + high - 0.4, -0.45, BARE);
    } else f.flat(0, f.length, bottom, y + high, 0, i % 3 ? WALL : MOSSY);
    site.blockers.walls.push([...f.a, ...f.b, y - 1, y + high]);
  }
  lip(site.mesh, line, y + high);
}

// ---------------------------------------------------------------- The gun

/** One of the figures of the crew, in dark metal. */
function gunner(site: Site, at: P, u: P, y: number, pose: 'stands' | 'carries' | 'kneels'): void {
  const m = site.details;
  const v: P = [-u[1], u[0]];
  const c = (d: number, o: number, h: number): V3 => { const s = move(at, u, d, v, o); return [s[0], y + h, s[1]]; };
  const drop = pose === 'kneels' ? 0.42 : 0;
  for (const s of [-1, 1]) {
    if (pose === 'kneels' && s > 0) m.tube([c(-0.35, 0.12, 0.08), c(0.05, 0.12, 0.1), c(0, 0.1, 0.5)], 0.08, 6, FIGURE);
    else m.tube([c(s * 0.08, s * 0.13, 0.03), c(s * 0.05 + (drop ? 0.25 : 0), s * 0.12, 0.46), c(0, s * 0.09, 0.88 - drop)], (t) => mix(0.07, 0.1, t), 6, FIGURE);
    const hand = pose === 'stands' ? c(0.12, s * 0.25, 0.85) : c(0.42, s * 0.14, 1.12 - drop);
    m.tube([c(0, s * 0.22, 1.42 - drop), c(0.06, s * 0.29, 1.15 - drop), hand], 0.05, 5, FIGURE);
  }
  m.tube([c(0, 0, 0.84 - drop), c(0, 0, 1.15 - drop), c(0.02, 0, 1.42 - drop), c(0.02, 0, 1.52 - drop)], (t) => (t < 0.8 ? mix(0.15, 0.2, t) : 0.07), 8, FIGURE);
  ball(m, c(0.03, 0, 1.63 - drop), [0.1, 0.13, 0.1], FIGURE, 0, 8);
  // A steel helmet with a wide brim.
  m.turned(...move(at, u, 0.03), [[0.21, y + 1.67 - drop], [0.14, y + 1.71 - drop], [0.1, y + 1.79 - drop], [0.01, y + 1.82 - drop]], 10, FIGURE);
  if (pose === 'carries') m.tube([c(0.42, -0.42, 1.12), c(0.42, 0.2, 1.12), c(0.42, 0.36, 1.12)], (t) => (t > 0.9 ? 0.02 : 0.08), 8, GUN_LIGHT);
}

/** The six-inch gun on its mounting. The barrel points along `u`. */
function sixInch(site: Site, f: Frame, y: number): void {
  const { mesh, details, blockers } = site;
  const { p, u, v } = f;
  const tilt = Math.tan(0.07);
  const axis = y + 1.95;
  const c = (d: number, h = 0, o = 0): V3 => { const s = p(d, o); return [s[0], axis + d * tilt + h, s[1]]; };
  mesh.turned(...f.at, [[1.05, y], [1.02, y + 0.25], [0.7, y + 0.35], [0.55, y + 1.1]], 20, GUN);
  mesh.turned(...f.at, [[0.01, y + 1.1], [0.55, y + 1.1]].reverse() as P[], 20, GUN);
  for (const s of [-1, 1]) {
    // The two cheeks that carry it, and the cylinders that take up the recoil.
    const cheek = [[-0.75, y + 0.9], [0.7, y + 0.9], [0.3, axis + 0.18], [-0.3, axis + 0.18]] as const;
    for (const [o, turned] of [[s * 0.62, s < 0], [s * 0.5, s > 0]] as const) {
      const q = cheek.map(([d, h]): V3 => { const w = p(d, o); return [w[0], h, w[1]]; }) as [V3, V3, V3, V3];
      mesh.panel(...(turned ? [q[1], q[0], q[3], q[2]] as typeof q : q), GUN);
    }
    details.tube([c(-1.5, -0.5, s * 0.24), c(0.9, -0.5, s * 0.24)], 0.12, 10, GUN_LIGHT);
    details.tube([c(-1.62, -0.5, s * 0.24), c(-1.5, -0.5, s * 0.24)], 0.05, 6, GUN);
    // Hand wheels.
    const w = c(0.1, 0.1, s * 0.85);
    details.tube(steps(14).map((t): V3 => [w[0] + u[0] * Math.cos(t * Math.PI * 2) * 0.24, w[1] + Math.sin(t * Math.PI * 2) * 0.24, w[2] + u[1] * Math.cos(t * Math.PI * 2) * 0.24]), 0.022, 5, GUN);
    for (let k = 0; k < 3; k++) {
      const [x, h] = [Math.cos((k * Math.PI) / 3) * 0.24, Math.sin((k * Math.PI) / 3) * 0.24];
      details.tube([[w[0] - u[0] * x, w[1] - h, w[2] - u[1] * x], [w[0] + u[0] * x, w[1] + h, w[2] + u[1] * x]], 0.016, 4, GUN);
    }
    details.tube([c(0.1, 0.1, s * 0.55), w], 0.035, 5, GUN);
  }
  const barrel: P[] = [[-1.75, 0.02], [-1.75, 0.33], [-1.15, 0.36], [-1.12, 0.31], [0.75, 0.29], [0.78, 0.24], [2.3, 0.21], [2.33, 0.18], [5.2, 0.125], [5.24, 0.15], [5.42, 0.15], [5.43, 0.076], [5.2, 0.07]];
  mesh.sheet(barrel.map(([d, r]) => Array.from({ length: 17 }, (_, i): V3 => {
    const a = (i / 16) * Math.PI * 2;
    return c(d, Math.sin(a) * r, -Math.cos(a) * r);
  })), GUN);
  details.sheet([[-1.76, 0.17], [-1.5, 0.16], [-1.5, 0.01]].map(([d, r]) => Array.from({ length: 13 }, (_, i): V3 => {
    const a = (i / 12) * Math.PI * 2;
    return c(d!, Math.sin(a) * r!, -Math.cos(a) * r!);
  })), HOLLOW);
  // The sight on its bracket.
  details.tube([c(0.55, 0.2, -0.42), c(0.55, 0.85, -0.42)], 0.035, 6, GUN);
  details.tube([c(0.2, 0.86, -0.42), c(0.95, 0.86, -0.42)], 0.055, 8, GUN);
  // A steel floor round the mounting, with railings and a short stair at the back.
  const deck = y + 0.62;
  for (const s of [-1, 1]) mesh.box(...p(-0.2, s * 1.35), ...u, 3.4, 1.1, deck - 0.08, deck, GUN_LIGHT, GUN_LIGHT, true);
  mesh.box(...p(-1.9, 0), ...v, 3.8, 1, deck - 0.08, deck, GUN_LIGHT, GUN_LIGHT, true);
  const rail = { post: GUN, rail: GUN, gap: 1, high: 0.95, cables: 1 };
  railing(details, [p(-2.35, -1.85), p(1.45, -1.85), p(1.45, -0.85)], deck, rail);
  railing(details, [p(1.45, 0.85), p(1.45, 1.85), p(-2.35, 1.85)], deck, rail);
  railing(details, [p(-2.35, 1.85), p(-2.35, 0.65)], deck, rail);
  railing(details, [p(-2.35, -0.55), p(-2.35, -1.85)], deck, rail);
  for (const [d, o] of [[-2.3, -1.8], [-2.3, 1.8], [1.4, -1.8], [1.4, 1.8]] as const) mesh.box(...p(d, o), ...u, 0.09, 0.09, y, deck, GUN);
  for (let k = 0; k < 3; k++) details.box(...p(-2.55 - k * 0.28, 0.05), ...v, 1.1, 0.28, deck - 0.2 * (k + 1) - 0.05, deck - 0.2 * (k + 1), GUN_LIGHT, GUN_LIGHT, true);
  blockers.circles.push([...f.at, 2.6, y - 1, y + 3]);
}

/** The gun on show: a round platform a few steps up from the path, inside a curved parapet towards the sea. */
function gunPlatform(site: Site): void {
  stand(site, '96_107', [24706, 27520.5], [24700.8, 27509.5], (f) => {
    const { mesh } = site;
    const { p, u, v, y } = f;
    mesh.prism(orient(spots(f, 7.7, 0, Math.PI * 2 * (31 / 32), 31)), y - 0.7, y + 0.08, COPING, FLOOR);
    // Wide, shallow steps on the side of the path.
    for (let k = 0; k < 4; k++) mesh.box(...p(-7.2 - k * 0.42, 0), ...v, 9.5, 0.44, y - 1.4, y + 0.08 - (k + 1) * 0.17, COPING, TREAD);
    const [half, inner] = [1.72, 6.1];
    curvedWall(site, spots(f, inner, half, -half, 18), y, 1.45, [3, 14]);
    const outer = spots(f, inner + 1.5, -half, half, 18);
    for (let i = 0; i + 1 < outer.length; i++) mesh.wall(outer[i]!, outer[i + 1]!, y - 4, y + 0.9, MOSSY);
    // The top of the parapet slopes down to the outside.
    const [a, b] = [spots(f, inner, -half, half, 18), outer];
    mesh.sheet([a.map(([x, z]): V3 => [x, y + 1.45, z]), b.map(([x, z]): V3 => [x, y + 0.9, z])], COPING);
    for (const s of [-1, 1]) {
      // A sloping block closes each end.
      const [c, d] = [p(Math.cos(half) * (inner + 0.75), s * Math.sin(half) * (inner + 0.75)), p(Math.cos(half) * (inner + 0.75) - 3.4, s * (Math.sin(half) * (inner + 0.75) + 0.3))];
      slopingWall(site, c, d, y - 1.5, y + 1.6, y + 0.55, 1.5, WALL, COPING);
    }
    sixInch(site, f, y + 0.08);
    gunner(site, p(-3.5, -2.2), u, y + 0.08, 'stands');
    gunner(site, p(-3.9, 0.9), u, y + 0.08, 'carries');
    gunner(site, p(-4.9, 1.7), move([0, 0], u, 0.8, v, -0.6), y + 0.08, 'carries');
    gunner(site, p(-3.1, 2.9), u, y + 0.08, 'kneels');
    for (const [d, o] of [[-3.5, -2.2], [-3.9, 0.9], [-4.9, 1.7], [-3.1, 2.9]] as const) site.blockers.circles.push([...p(d, o), 0.35, y - 1, y + 2]);
    board(site, p(-6.1, 5.3), u, y + 0.08);
  });
}

/** A white board with words about the place, on two legs. */
function board(site: Site, at: P, u: P, y: number): void {
  const v: P = [-u[1], u[0]];
  site.mesh.box(...at, ...v, 1, 0.06, y + 0.8, y + 1.55, WHITE, WHITE, true);
  for (const s of [-1, 1]) site.details.box(...move(at, v, s * 0.42), ...v, 0.06, 0.05, y - 0.3, y + 0.8, GUN);
  const f = new Face(site.details, move(at, v, -0.42, u, -0.04), move(at, v, 0.42, u, -0.04));
  for (let k = 0; k < 6; k++) f.flat(0.06, k % 3 === 2 ? 0.5 : 0.78, y + 1.32 - k * 0.09, y + 1.35 - k * 0.09, 0, GUN_LIGHT);
}

// ---------------------------------------------------------------- Gun positions on the crest

/** A round position without its gun. A palm grows in the middle now. */
function thirdPosition(site: Site): void {
  stand(site, '95_108', [24497, 27714.5], [24490, 27711], (f) => {
    const { mesh, details } = site;
    const { p, u, v, y } = f;
    mesh.prism(orient(spots(f, 6.4, 0, Math.PI * 2 * (27 / 28), 27)), y - 0.6, y + 0.14, COPING, FLOOR);
    const [half, r, high] = [1.9, 5.6, 1.9];
    curvedWall(site, spots(f, r, half, -half, 18), y, high, [5, 6, 8, 9]);
    const outer = spots(f, r + 1.3, -half, half, 18);
    for (let i = 0; i + 1 < outer.length; i++) mesh.wall(outer[i]!, outer[i + 1]!, y - 3, y + high, MOSSY);
    mesh.floor(sector(f, r, r + 1.3, -half, half, 18), y + high, LITTER);
    // Brick steps up to the top of the wall at one end, beside an arched and louvred opening.
    const at = p(-1.6, 6.2);
    stair(site, move(at, u, -3), u, 1.3, 3, high, 11, y, RED_STEP, BRICK);
    for (const s of [-1, 1]) slopingWall(site, move(at, u, -3.1, v, s * 0.78), move(at, u, 0, v, s * 0.78), y - 1, y + 0.7, y + high + 0.5, 0.24, WALL, COPING);
    const w = new Face(mesh, p(-1.2, -6.9), p(-3.9, -5.6));
    w.block(0, w.length, y - 1, y + 1.95, -1.2, 0, WALL, true);
    lip(mesh, [w.spot(0), w.spot(w.length)], y + 1.95);
    for (let k = 0; k < 9; k++) {
      const h = y + 0.35 + k * 0.13;
      const t = Math.sqrt(Math.max(0, 1 - (Math.max(0, k - 5) / 4.4) ** 2));
      w.on(details).block(w.length / 2 - 0.8 * t, w.length / 2 + 0.8 * t, h, h + 0.08, 0, 0.05, paint('#5d6b45'));
    }
    solid(site, w.b && [w.spot(0), w.spot(w.length), w.spot(w.length, -1.2), w.spot(0, -1.2)], y - 1, y + 2);
    // The bed.
    mesh.turned(...f.at, [[1.75, y], [1.75, y + 0.32], [1.5, y + 0.34], [1.45, y + 0.2]], 20, COPING);
    ball(mesh, [f.at[0], y + 0.25, f.at[1]], [1.6, 0.42, 1.6], LEAVES, 0, 12);
    palm(site, ...f.at, y + 0.2, 4.4, 31);
    palm(site, ...p(0.5, 0.35), y + 0.2, 3.1, 32);
    site.blockers.circles.push([...f.at, 1.8, y - 1, y + 5]);
    board(site, p(-4.6, 3.3), u, y + 0.06);
  });
}

/** The long wall of the fourth position, with three recesses, a rounded string course and steps at its left. */
function fourthPosition(site: Site): void {
  const tile = '95_108';
  stand(site, tile, [24510, 27742], [24538, 27728], (f) => {
    const { mesh, details } = site;
    const { p, u, v, y } = f;
    // `u` runs to the right along the wall, and `v` away from it, to the south-west.
    mesh.floor(rectangle(...p(0, -0.6), ...u, 14.5, 3.6), y + 0.15, FLOOR);
    const wall = new Face(mesh, p(-7, -3.9), p(12, -3.9));
    const [low, high] = [2.45, 3.6];
    const niches: P[] = [[5.2, 6.4], [7.9, 9.1], [10.6, 11.8]];
    let from = 0;
    for (const [a, b] of niches) {
      wall.flat(from, a, y - 0.8, y + low, 0, from ? WALL : MOSSY);
      wall.block(a - 0.14, a, y, y + 2, 0, 0.05, COPING);
      wall.block(b, b + 0.14, y, y + 2, 0, 0.05, COPING);
      wall.flat(a, b, y + 1.95, y + low, 0, WALL);
      wall.flat(a, b, y - 0.8, y + 0.12, 0, WALL);
      wall.flat(a, b, y + 0.12, y + 1.95, -0.5, BARE);
      for (const [c, d] of [[a, 1], [b, -1]] as const) {
        const q: [V3, V3, V3, V3] = [wall.at(c, y + 0.12, -0.5), wall.at(c, y + 0.12, 0), wall.at(c, y + 1.95, 0), wall.at(c, y + 1.95, -0.5)];
        mesh.panel(...(d < 0 ? [q[1], q[0], q[3], q[2]] as typeof q : q), HOLLOW);
      }
      mesh.panel(wall.at(a, y + 1.95, 0), wall.at(a, y + 1.95, -0.5), wall.at(b, y + 1.95, -0.5), wall.at(b, y + 1.95, 0), HOLLOW);
      from = b;
    }
    wall.flat(from, wall.length, y - 0.8, y + low, 0, WALL);
    lip(mesh, [wall.spot(3.4, 0.04), wall.spot(wall.length, 0.04)], y + low, 0.13);
    // The upper wall leans back over the middle.
    wall.block(4, 13, y + low, y + high, -1, -0.12, MOSSY, true);
    wall.block(3.9, 13.1, y + high, y + high + 0.12, -1.05, -0.06, COPING);
    mesh.floor(orient([wall.spot(3.4, 0), wall.spot(wall.length, 0), wall.spot(wall.length, -4.5), wall.spot(3.4, -4.5)]), y + low, LITTER);
    for (const u0 of [13.2, 18.4]) {
      // Sloping buttresses that end in a block.
      const [a, b] = [wall.spot(u0 + 0.25, -0.1), wall.spot(u0 + 0.25, 1.9)];
      slopingWall(site, a, b, y - 0.6, y + low + 0.3, y + 0.95, 0.5, WALL, COPING);
      mesh.box(...wall.spot(u0 + 0.25, 2.1), wall.ux, wall.uz, 0.8, 0.8, y - 0.6, y + 0.85, WALL, COPING);
    }
    // A flight of steps goes up beside it.
    const foot = wall.spot(1.7, 0.6);
    const back: P = [-v[0], -v[1]];
    stair(site, foot, back, 2, 4.6, low, 13, y, TREAD);
    slopingWall(site, move(foot, back, -0.3, u, -1.15), move(foot, back, 4.6, u, -1.15), y - 0.8, y + 0.7, y + low + 0.7, 0.3, WALL, COPING);
    slopingWall(site, move(foot, back, -0.3, u, 1.15), move(foot, back, 4.6, u, 1.15), y - 0.8, y + 0.7, y + low + 0.7, 0.3, WALL, COPING);
    solid(site, [wall.spot(2.9), wall.spot(wall.length), wall.spot(wall.length, -4.5), wall.spot(2.9, -4.5)], y - 1, y + low);
    new Face(mesh, wall.spot(wall.length), wall.spot(wall.length, -4.5)).flat(0, 4.5, y - 2, y + low, 0, WALL);
    // Slots for air, above the recesses.
    for (const [a, b] of niches) wall.on(details).flat((a + b) / 2 - 0.12, (a + b) / 2 + 0.12, y + low + 0.35, y + low + 0.6, -0.1, HOLLOW);
  });
}

/** The round block that carried a gun which turned about its middle. */
function pivot(site: Site): void {
  stand(site, '95_108', [24557.6, 27699], [24552, 27696.2], (f) => {
    const { mesh } = site;
    const { y } = f;
    const ring = orient(spots(f, 2.75, 0, Math.PI * 2 * (9 / 10), 9));
    ring.forEach((a, i) => {
      const w = new Face(mesh, a, ring[(i + 1) % ring.length]!);
      if (i % 2) w.flat(0, w.length, y - 0.6, y + 1.15, 0, WALL);
      else {
        w.storey(y - 0.6, y + 1.15, { bays: 1, wide: 0.85, low: y + 0.15, high: y + 0.95, deep: 0.4, wall: WALL, glass: null, side: HOLLOW });
        w.flat(0.1, w.length - 0.1, y + 0.1, y + 1, -0.4, HOLLOW);
      }
    });
    mesh.prism(orient(spots(f, 2.95, 0, Math.PI * 2 * (15 / 16), 15)), y + 1.15, y + 1.32, COPING, MOSSY, true);
    site.blockers.circles.push([...f.at, 2.9, y - 1, y + 1.4]);
  });
}

/** Two stone seats sunk into the slope, from which the sea was watched. */
function lookout(site: Site): void {
  stand(site, '95_108', [24481.2, 27685.2], [24479, 27692], (f) => {
    const { mesh, blockers } = site;
    const { p, u, v, y } = f;
    // Open towards `u`.
    mesh.floor(rectangle(...p(0, 0), ...u, 1.2, 1.5), y + 0.06, FLOOR);
    mesh.box(...p(-1.25, 0), ...v, 3.4, 0.3, y - 1.6, y + 1.25, WALL, COPING);
    for (const s of [-1, 1]) slopingWall(site, p(-1.3, s * 1.6), p(1.3, s * 1.6), y - 1.2, y + 1.25, y + 0.75, 0.3, MOSSY, COPING);
    mesh.box(...p(-0.95, 0), ...v, 0.3, 0.4, y - 0.3, y + 1.25, WALL, COPING);
    for (const s of [-1, 1]) mesh.box(...p(-0.85, s * 0.8), ...v, 1.3, 0.5, y - 0.3, y + 0.45, WALL, COPING);
    blockers.walls.push([...p(-1.25, -1.7), ...p(-1.25, 1.7), y - 1, y + 1.3]);
  });
}

// ---------------------------------------------------------------- The court

/** A round court with the story of the battery on two bronze leaves. */
function court(site: Site): void {
  stand(site, '95_108', [24512.5, 27702], [24508, 27712], (f) => {
    const { mesh, details, blockers } = site;
    const { p, y } = f;
    // People come from `u`.
    mesh.prism(orient(spots(f, 6.3, 0, Math.PI * 2 * (31 / 32), 31)), y - 0.5, y + 0.06, COPING, TAN);
    mesh.floor(sector(f, 2.4, 6.2, 0.35, Math.PI * 0.62, 12), y + 0.075, FLOOR);
    mesh.floor(sector(f, 2.4, 6.2, -Math.PI * 0.62, -0.35, 12), y + 0.075, FLOOR);
    for (const [r, h] of [[2.35, 0.16], [2.05, 0.32]] as const) mesh.prism(circle(...f.at, r, 28), y, y + h, TAN);
    mesh.prism(circle(...f.at, 1.7, 28), y, y + 0.52, paint('#4b4844'));
    for (const s of [-1, 1]) {
      const [a, b] = [p(-0.1, 0), p(0.12, s * 1.15)];
      const w = dir(a, b);
      const c = move(a, w, 0.58);
      mesh.box(...c, ...w, 1.16, 0.26, y + 0.5, y + 2.35, STONE, STONE);
      const n: P = s > 0 ? [w[1], -w[0]] : [-w[1], w[0]];
      const [l, r] = [move(c, w, s * -0.46, n, 0.135), move(c, w, s * 0.46, n, 0.135)];
      const leaf = new Face(details, s > 0 ? r : l, s > 0 ? l : r);
      leaf.flat(0.02, leaf.length - 0.02, y + 0.8, y + 2.15, 0, BRONZE);
      for (let k = 0; k < 9; k++) if (k < 3 || k > 5 || s < 0) leaf.flat(0.1, leaf.length - (k % 4 === 3 ? 0.35 : 0.1), y + 2 - k * 0.12, y + 2.03 - k * 0.12, 0.006, STONE);
      if (s > 0) leaf.flat(0.12, leaf.length - 0.12, y + 1.32, y + 1.66, 0.006, HOLLOW);
    }
    // Low steps on both sides, up to a curved wall behind.
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) mesh.prism(sector(f, 3.6 + k * 0.42, 5.4, s * 2.05, s * 2.95, 8), y, y + 0.15 * (k + 1), COPING, TREAD);
    const [r, a0] = [5.4, 1.85];
    const line = steps(20).map((t) => { const a = mix(a0, Math.PI * 2 - a0, t); return p(Math.cos(a) * r, Math.sin(a) * r); });
    const outer = steps(20).map((t) => { const a = mix(a0, Math.PI * 2 - a0, t); return p(Math.cos(a) * (r + 0.45), Math.sin(a) * (r + 0.45)); });
    mesh.prism(orient([...line, ...outer.reverse()]), y - 1, y + 0.95, WALL, MOSSY);
    for (let i = 0; i < 20; i += 2) blockers.walls.push([...line[i]!, ...line[i + 2]!, y - 1, y + 1]);
    for (let i = 1; i < 20; i += 2) ball(mesh, [outer[20 - i]![0], y + 0.55, outer[20 - i]![1]], [0.75, 0.6, 0.75], LEAVES, i, 8);
    blockers.circles.push([...f.at, 1.75, y - 1, y + 3]);
  });
}

/** Two rows of white desks with plaques on each side of the way to the court. */
function plaques(site: Site): void {
  const tile = '95_108';
  const here = inTile(tile);
  const [a, b] = [here([24511, 27714]), here([24534, 27714.9])];
  const u = dir(a, b);
  const v: P = [-u[1], u[0]];
  for (const s of [-1, 1]) for (let k = 0; k < 10; k++) {
    const tall = k < 5;
    const at = move(a, u, tall ? 2 + k * 4 : 6 + (k - 5) * 2.2, v, s * (tall ? 4.1 : 3.3));
    hill.rigid(site, tile, at, () => {
      const y = groundAt(site, ...at);
      // The top slopes towards the way.
      const [w, d, h] = tall ? [0.52, 0.42, 1.15] : [0.42, 0.3, 0.55];
      const c = (x: number, z: number, up: number): V3 => { const q = move(at, u, x * w * 0.5, v, z * s * d * 0.5); return [q[0], up, q[1]]; };
      const quad = (...q: [V3, V3, V3, V3]): void => site.mesh.panel(...(s > 0 ? q : [q[1], q[0], q[3], q[2]] as typeof q), WHITE);
      const [near, far] = [y + h * 0.86, y + h];
      quad(c(1, -1, y - 0.4), c(-1, -1, y - 0.4), c(-1, -1, near), c(1, -1, near));
      quad(c(-1, 1, y - 0.4), c(1, 1, y - 0.4), c(1, 1, far), c(-1, 1, far));
      quad(c(1, 1, y - 0.4), c(1, -1, y - 0.4), c(1, -1, near), c(1, 1, far));
      quad(c(-1, -1, y - 0.4), c(-1, 1, y - 0.4), c(-1, 1, far), c(-1, -1, near));
      quad(c(1, -1, near), c(-1, -1, near), c(-1, 1, far), c(1, 1, far));
      site.blockers.circles.push([...at, 0.25, y - 1, y + h]);
    });
  }
}

// ---------------------------------------------------------------- The entrance, the store and the tunnels

/** The way into the fort: tall brick walls on both sides that slope down at their ends, overgrown at the back. */
function entrance(site: Site): void {
  const tile = '96_108';
  const here = inTile(tile);
  const [a, b] = [here([24584.5, 27701.4]), here([24608, 27694.6])];
  const u = dir(a, b);
  const v: P = [-u[1], u[0]];
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const heights = [0.5, 2.4, 3.3, 3.4, 3.3, 3, 2.4, 0.9];
  const n = heights.length - 1;
  for (const s of [-1, 1]) for (let k = 0; k < n; k++) {
    const [p, q] = [k, k + 1].map((i) => move(a, u, (i / n) * long, v, s * 3.7)) as [P, P];
    const c: P = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    const base = (m: P): number => groundAt(site, ...m) + (hill.slope(tile)?.ground(...move(m, v, -s * 3)) ?? 0) - hill.liftAt(tile, c);
    hill.rigid(site, tile, c, () => {
      const [y0, y1] = [base(p) + heights[k]!, base(q) + heights[k + 1]!];
      const low = Math.min(base(p), base(q));
      slopingWall(site, p, q, low - 1, y0, y1, 0.4, BRICK, BRICK_TOP);
      // The bank that it holds back, with a hedge along the edge.
      const [p1, q1] = [move(p, v, s * 2.8), move(q, v, s * 2.8)];
      const top: [V3, V3, V3, V3] = [[p[0], y0 - 0.15, p[1]], [q[0], y1 - 0.15, q[1]], [q1[0], low - 1, q1[1]], [p1[0], low - 1, p1[1]]];
      site.mesh.panel(...(s > 0 ? [top[1], top[0], top[3], top[2]] as typeof top : top), LEAVES);
      if (s < 0 && k >= 2 && k < 5) {
        const ivy = new Face(site.details, move(q, v, 0.24), move(p, v, 0.24));
        ivy.flat(0, ivy.length, low, Math.min(y0, y1) + 0.12, 0, IVY);
      }
      ball(site.details, [mix(p[0], q[0], 0.5) + v[0] * s * 0.6, (y0 + y1) / 2 - 0.1, mix(p[1], q[1], 0.5) + v[1] * s * 0.6], [1.7, 0.45, 0.6], LEAVES, 0, 10);
    });
  }
}

/** A small store sunk into the slope, with the year 1892 over its door. */
function store(site: Site): void {
  stand(site, '96_107', [24627.6, 27642.8], [24634, 27645.6], (f) => {
    const { mesh, details, blockers } = site;
    const { p, v, y } = f;
    // Looking out along `u`: the door is behind, between two walls that slope down to the path.
    const front = new Face(mesh, p(0, 1.25), p(0, -1.25));
    front.flat(0, 0.6, y - 1, y + 2.15, 0, MOSSY);
    front.flat(1.9, 2.5, y - 1, y + 2.15, 0, MOSSY);
    front.flat(0.6, 1.9, y - 1, y + 1.9, -0.18, paint('#403d38'));
    const arch = steps(8);
    for (let i = 0; i < 8; i++) {
      const [t0, t1] = [arch[i]!, arch[i + 1]!];
      const lift = (t: number): number => y + 1.75 + Math.sin(t * Math.PI) * 0.22;
      mesh.panel(front.at(mix(0.6, 1.9, t0), lift(t0)), front.at(mix(0.6, 1.9, t1), lift(t1)), front.at(mix(0.6, 1.9, t1), y + 2.2), front.at(mix(0.6, 1.9, t0), y + 2.2), COPING);
    }
    for (const [c, turned] of [[0.6, false], [1.9, true]] as const) {
      const q: [V3, V3, V3, V3] = [front.at(c, y, -0.18), front.at(c, y, 0), front.at(c, y + 1.95, 0), front.at(c, y + 1.95, -0.18)];
      mesh.panel(...(turned ? [q[1], q[0], q[3], q[2]] as typeof q : q), HOLLOW);
    }
    for (let i = 0; i < 6; i++) {
      const [t0, t1] = [i / 6, (i + 1) / 6];
      const top = (t: number): number => y + 2.35 + Math.sin(t * Math.PI) * 0.4;
      mesh.panel(front.at(t0 * 2.5, y + 2.15), front.at(t1 * 2.5, y + 2.15), front.at(t1 * 2.5, top(t1)), front.at(t0 * 2.5, top(t0)), COPING);
      mesh.panel(front.at(t0 * 2.5, top(t0)), front.at(t1 * 2.5, top(t1)), front.at(t1 * 2.5, top(t1) - 0.6, -2.4), front.at(t0 * 2.5, top(t0) - 0.6, -2.4), LITTER);
    }
    const sign = front.spot(1.25 + 0.36, 0.02);
    lettering(details, '1892', ...sign, front, y + 2.28, 0.26, STONE);
    for (const s of [-1, 1]) slopingWall(site, p(0, s * 1.15), p(2.2, s * 1.35), y - 1, y + 2.2, y + 0.4, 0.35, MOSSY, COPING);
    mesh.box(...p(1.1, 0), ...v, 2.2, 2.2, y - 0.4, y + 0.12, COPING, TREAD);
    blockers.walls.push([...p(0, -1.3), ...p(0, 1.3), y - 1, y + 3]);
  }, [24631.5, 27644.5]);
}

/** The second tunnel: a barred gate at the end of a sunken path between curved walls. It is shut. */
function secondTunnel(site: Site): void {
  stand(site, '96_108', [24626, 27701.6], [24627.6, 27692], (f) => {
    const { mesh, details, blockers } = site;
    const { p, y } = f;
    const front = new Face(mesh, p(0, 1.5), p(0, -1.5));
    front.storey(y - 1, y + 2.75, { bays: 1, wide: 1.3, low: y - 0.9, high: y + 2.2, deep: 0.6, wall: WALL, glass: null, arch: true });
    front.flat(0.7, 2.3, y - 1, y + 2.4, -2, HOLLOW);
    front.block(-0.1, 3.1, y + 2.6, y + 2.85, -0.4, 0.12, COPING);
    const bars = front.on(details);
    for (let k = 0; k <= 8; k++) {
      const c = 0.87 + (k * 1.26) / 8;
      bars.block(c - 0.018, c + 0.018, y + 0.05, y + 1.55 + Math.sqrt(Math.max(0, 0.42 - (c - 1.5) ** 2)), -0.25, -0.21, BARS);
    }
    for (const h of [0.08, 0.5, 0.95, 1.4]) bars.block(0.86, 2.14, y + h, y + h + 0.05, -0.27, -0.2, BARS);
    for (const s of [-1, 1]) {
      const line = [p(0, s * 1.4), p(1.6, s * 1.45), p(3.2, s * 1.7), p(4.6, s * 2.4), p(5.4, s * 3.3)];
      const tops = [2.5, 2.1, 1.6, 1.1, 0.6];
      for (let i = 0; i < 4; i++) slopingWall(site, line[i]!, line[i + 1]!, y - 1, y + tops[i]!, y + tops[i + 1]!, 0.35, MOSSY, COPING);
    }
    mesh.box(...p(2.4, 0), ...f.u, 4.8, 2.7, y - 0.5, y + 0.06, FLOOR);
    blockers.walls.push([...p(0, -1.5), ...p(0, 1.5), y - 1, y + 3]);
  });
}

/** The first tunnel: two doors in a tall wall covered in creepers, beside the road. In the app they stand open, and tools/tunnels makes what is behind them. */
function firstTunnel(site: Site): void {
  stand(site, '96_107', [24654, 27628], [24660.9, 27632], (f) => {
    const { mesh, details } = site;
    const { p, y } = f;
    const [half, high] = [10, 5];
    const front = new Face(mesh, p(0, half), p(0, -half));
    // Where this wall is in the numbers of the tunnel behind it.
    const doors = DOORS.map(({ along, wide, high: tall }) => [half + along, wide, tall] as const);
    const shutters: P[] = [[7.6, 1.1], [13.2, 0.7]];
    const above = (c: number, s: number): number => hill.above(site, '96_107', f.at, front.spot(c, -s)) - y;
    // The road beside it falls, and the doors with it.
    const foot = (c: number): number => above(c, -0.1);
    const holes = [...doors.map(([c, w, tall]) => [c - w / 2, c + w / 2, foot(c), foot(c) + tall, true] as const), ...shutters.map(([c, w]) => [c - w / 2, c + w / 2, foot(c) + 1.05, foot(c) + 1.95, false] as const)].sort((a, b) => a[0] - b[0]);
    let from = 0;
    for (const [a, b, low, top, door] of holes) {
      front.flat(from, a, y - 3, y + high, 0, IVY);
      front.flat(a, b, y - 3, y + low, 0, IVY);
      front.flat(a, b, y + top, y + high, 0, IVY);
      if (!door) {
        front.flat(a, b, y + low, y + top, -0.12, paint('#6b5840'));
        for (let k = 0; k < 7; k++) details.box(...front.spot((a + b) / 2, -0.09), front.ux, front.uz, b - a, 0.05, y + low + 0.03 + k * 0.127, y + low + 0.1 + k * 0.127, paint('#8a7354'));
      }
      for (const [c, turned] of [[a, true], [b, false]] as const) {
        const q: [V3, V3, V3, V3] = [front.at(c, y + low, -0.4), front.at(c, y + low, 0), front.at(c, y + top, 0), front.at(c, y + top, -0.4)];
        mesh.panel(...(turned ? [q[1], q[0], q[3], q[2]] as typeof q : q), MOSSY);
      }
      mesh.panel(front.at(b, y + top, 0), front.at(b, y + top, -0.4), front.at(a, y + top, -0.4), front.at(a, y + top, 0), MOSSY);
      from = b;
    }
    front.flat(from, front.length, y - 3, y + high, 0, IVY);
    // Buttresses under the leaves, and the top of the bank.
    for (const c of [2.2, 9.6, 14.25, 18.9]) {
      front.block(c - 0.65, c + 0.65, y - 3, y + high - 0.3, 0, 0.55, IVY);
      ball(details, front.at(c, y + high - 0.3, 0.3), [0.95, 0.45, 0.6], IVY, c, 9);
    }
    const top = orient([front.spot(0), front.spot(front.length), front.spot(front.length, -4), front.spot(0, -4)]);
    mesh.floor(top, y + high, LEAVES);
    // Behind, it slopes down to the lawn, and covers the hole that the tunnel leaves in the hill.
    const BACK = 8.6;
    const lawn = (c: number): number => above(c, BACK) - 0.25;
    const pieces = 8;
    for (let k = 0; k < pieces; k++) {
      const [a, b] = [(front.length * k) / pieces, (front.length * (k + 1)) / pieces];
      mesh.panel(front.at(a, y + high, -4), front.at(b, y + high, -4), front.at(b, y + lawn(b), -BACK), front.at(a, y + lawn(a), -BACK), LEAVES);
    }
    for (const c of [0, front.length]) {
      const q: [V3, V3, V3, V3] = [front.at(c, y - 3, 0), front.at(c, y - 3, -4), front.at(c, y + high, -4), front.at(c, y + high, 0)];
      const back: [V3, V3, V3, V3] = [front.at(c, y - 3, -4), front.at(c, y - 3, -BACK), front.at(c, y + lawn(c), -BACK), front.at(c, y + high, -4)];
      for (const [q0, q1, q2, q3] of [q, back]) mesh.panel(...((c ? [q0, q1, q2, q3] : [q1, q0, q3, q2]) as typeof q), IVY);
    }
    for (let k = 0; k < 14; k++) {
      const c = 0.8 + k * 1.42;
      ball(mesh, front.at(c, y + high, -0.4), [1, 0.4, 0.7], LEAVES, k, 8);
      if (!doors.some(([d]) => Math.abs(d - c) < 1.2)) ball(details, front.at(c, y + foot(c) + 0.1, 1.1), [0.85, 0.45, 0.6], LEAVES, k + 20, 9);
    }
    // Solid on either side of the two passages, and over them.
    const piece = (a: number, b: number, bottom: number): void => solid(site, [front.spot(a), front.spot(b), front.spot(b, -7.2), front.spot(a, -7.2)], bottom, y + high);
    let side = 0;
    for (const [c] of doors) {
      piece(side, c - HALF - 0.1, y - 3);
      piece(c - HALF - 0.1, c + HALF + 0.1, y + foot(c) + CROWN);
      side = c + HALF + 0.1;
    }
    piece(side, front.length, y - 3);
  });
  // Broken slabs, laid in a pattern of their own on the ground as it falls.
  const here = inTile('96_107');
  const [at, to] = [here([24654, 27628]), here([24660.9, 27632])];
  const u = dir(at, to);
  const v: P = [-u[1], u[0]];
  const p = (d: number, o: number): P => move(at, u, d, v, o);
  for (let i = 0; i < 8; i++) site.mesh.floor(rectangle(...p(3, -8.4 + i * 2.4), ...v, 1.2, 2.9), groundAt(site, ...at) + 0.1, JOINT);
  for (let i = 0; i < 15; i++) for (let j = 0; j < 5; j++) {
    const r = (k: number): number => { const s = Math.sin(i * 12.9898 + j * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s) - 0.5; };
    const c = p(0.75 + j * 1.13 + r(1) * 0.25, -8.75 + i * 1.25 + r(2) * 0.3);
    const stone = orient(steps(4).map((t, k): P => { const a = t * Math.PI * 2 * 0.83 + r(3); return move(c, u, Math.cos(a) * (0.55 + r(4 + k) * 0.2), v, Math.sin(a) * (0.62 + r(9 + k) * 0.2)); }));
    site.details.floor(stone, groundAt(site, ...c) + 0.17, paint(['#c9ba96', '#bba67c', '#cfc4a8', '#b89f78'][Math.floor((r(14) + 0.5) * 3.99)]!));
  }
  const sign = p(5.4, -7.6);
  hill.rigid(site, '96_107', sign, () => {
    board(site, sign, [-u[0], -u[1]], groundAt(site, ...sign));
    solid(site, rectangle(...sign, ...v, 1, 0.1), groundAt(site, ...sign) - 0.5, groundAt(site, ...sign) + 1.55);
  });
  // Air for the tunnel comes in through a small round roof on the lawn above.
  stand(site, '96_107', [24628.5, 27631], [24635, 27635], ({ at, u, y }) => {
    site.mesh.box(...at, ...u, 0.95, 0.95, y - 0.5, y + 0.75, BARE);
    site.mesh.turned(...at, [[0.36, y + 0.75], [0.36, y + 0.95], [0.52, y + 0.96], [0.5, y + 1.12], [0.34, y + 1.28], [0.01, y + 1.34]], 14, WHITE);
    site.blockers.circles.push([...at, 0.65, y - 3, y + 1.4]);
  });
}

const model = (name: string, tile: string, build: (site: Site) => void) => ({ name: `Labrador, ${name}`, tile, build });

export default {
  models: [
    model('the six-inch gun', '96_107', gunPlatform),
    model('third gun position', '95_108', thirdPosition),
    model('fourth gun position', '95_108', fourthPosition),
    model('pivot of a second gun', '95_108', pivot),
    model('lookout', '95_108', lookout),
    model('memorial court', '95_108', court),
    model('rows of plaques', '95_108', plaques),
    model('entrance of the old fort', '96_108', entrance),
    model('store of 1892', '96_107', store),
    { ...model('first tunnel', '96_107', firstTunnel), under: true },
    model('second tunnel, shut', '96_108', secondTunnel),
  ],
} satisfies Landmark;
