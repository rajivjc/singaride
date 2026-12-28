/**
 * Fort Canning Park: Fort Canning Centre, Fort Gate and its wall, the Gothic Gates and the old cemetery's brick walls,
 * the cupolas, the Napier memorial, the cannons, the shrine of Iskandar Shah, the archaeological dig, the Spice Garden,
 * Raffles House, the lighthouse, the flagstaff, the stage on the Green, and the steps on every slope.
 *
 * Where things stand and how wide they are comes from the map. From photos of 2008 to 2022: the Centre,
 * its terrace and the open lawn before it, and Sang Nila Utama Garden with its brick gates, planters and jars. Known from written descriptions: the shrine is a wooden pavilion on 20 pillars, 12 m square, with a tiled roof in two tiers.
 * Guessed: heights, colours and all finer shapes, the walls beside the northern gate, the stage, the spring, the shelters and
 * where in the Spice Garden the beds lie.
 *
 * The hill itself is added when the app reads a tile (src/world/hills.ts), so everything here is drawn on flat land.
 * `rigid` makes sure that a thing on a slope still comes out upright and level.
 * Positions are SVY21 metres, east then north.
 */
import { slopeIn, type Slope } from '../../../src/world/hills.ts';
import { lettering } from '../../hdb/kit.ts';
import type { Site } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { band, Face, railing } from '../relief.ts';
import { circle, orient, rectangle, type P, type Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { ball, groundAt, mix, paint, pediment, steps } from './kit.ts';

/** The old plaster of the gate, weathered to grey and pink. */
const GATE_WALL = paint('#a08a7c', 'plaster');
const PLASTER = paint('#d9d4c6', 'plaster');
const TRIM = paint('#ece8dc');
const STAINED = paint('#c3bcab', 'plaster');
const GRANITE = paint('#8d8a82');
const PAVING = paint('#a9a396');
const TERRACOTTA = paint('#8c4a36', 'tiles');
const BROWN_TILES = paint('#5d4437', 'tiles');
const TIMBER = paint('#4a3426');
const DARK_TIMBER = paint('#33271f');
const BRICK = paint('#8c5744', 'brick');
const IRON = paint('#25282a');
const WHITE = paint('#e4e3dd');
const GREY_STEEL = paint('#8b9194');
const SHADE = paint('#5a564d');
const LANTERN = paint('#b9c9cc');
const RED = paint('#a03a30');
const SOIL = paint('#5b4637');
const HERBS = ['#5d7a3a', '#7f9447', '#3f6134', '#9aa857', '#6b5a74', '#8c6a3a'].map((c) => paint(c, 'planting', 'planting'));
const CONCRETE = paint('#a7a49b');

type Here = (p: P) => P;
const inTile = (tile: string): Here => {
  const [tx, ty] = tile.split('_').map(Number) as P;
  return ([e, n]) => [e - tx * 256, (ty + 1) * 256 - n];
};

const slopes = new Map<string, Slope | null>();
for (const tile of ['114_119', '114_120', '115_118', '115_119', '115_120', '115_121']) {
  const [tx, ty] = tile.split('_').map(Number) as P;
  slopes.set(tile, await slopeIn(tx, ty));
}

/** What the app will add to the height of something at this place. */
const liftAt = (tile: string, [x, z]: P): number => slopes.get(tile)?.thing(x, z) ?? 0;

/** Draws something that has to stay level: the hill lifts all of it by what it is at `at`. */
function rigid(site: Site, tile: string, at: P, draw: () => void, up = 0): void {
  const meshes = [site.mesh, site.details];
  const from = meshes.map((m) => m.position.length);
  draw();
  const want = liftAt(tile, at) + up;
  meshes.forEach((m, k) => {
    for (let i = from[k]!; i < m.position.length; i += 3) m.position[i + 1]! += want - liftAt(tile, [m.position[i]!, m.position[i + 2]!]);
  });
}

const dir = (a: P, b: P): P => {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
};
const move = ([x, z]: P, [ux, uz]: P, d: number, [vx, vz]: P = [0, 0], o = 0): P => [x + ux * d + vx * o, z + uz * d + vz * o];

/** A roof that slopes in from all four sides to a ridge, with a flat underside. */
function hip(mesh: Mesh, at: P, [ux, uz]: P, long: number, wide: number, low: number, high: number, tiles: Paint, under: Paint, edge = 0.2): void {
  const eaves = rectangle(...at, ux, uz, long / 2, wide / 2);
  const ridge = rectangle(...at, ux, uz, Math.max(0.05, (long - wide) / 2), 0.05);
  mesh.walls(eaves, low - edge, low, under);
  mesh.loft(eaves, low, ridge, high, tiles);
  mesh.floor(eaves, low - edge, under, [], true);
}

const chance = (n: number): number => {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return s - Math.floor(s);
};

// ---------------------------------------------------------------- Fort Canning Centre

/** A railing of crossed laths between two rails, as on the corridors and the terrace. */
function crosses(f: Face, u0: number, u1: number, low: number, out: number, p: Paint, rise = 0): void {
  const h = (u: number): number => low + (rise * (u - u0)) / (u1 - u0);
  const n = Math.max(1, Math.round((u1 - u0) / 0.95));
  const bar = (a: number, ya: number, b: number, yb: number, thick: number): void => {
    for (const [d, turned] of [[out, false], [out - 0.1, true]] as const) {
      const c = [f.at(a, ya, d), f.at(b, yb, d), f.at(b, yb + thick, d), f.at(a, ya + thick, d)] as [V3, V3, V3, V3];
      if (turned) f.mesh.quad(c[1], c[0], c[3], c[2], p);
      else f.mesh.quad(...c, p);
    }
  };
  for (let i = 0; i < n; i++) {
    const [a, b] = [mix(u0, u1, i / n), mix(u0, u1, (i + 1) / n)];
    bar(a, h(a) + 0.12, b, h(b) + 0.76, 0.1);
    bar(a, h(a) + 0.76, b, h(b) + 0.12, 0.1);
    if (i) bar(a - 0.05, h(a) + 0.1, a + 0.05, h(a) + 0.1, 0.78);
  }
}

/** The barracks of 1926. The road is a storey higher than the Green, so there are two floors on one side and three on the other. */
function centre(site: Site): void {
  const { mesh, details, blockers } = site;
  const here = inTile('115_120');
  const [sw, se, ne, nw] = [[29498.6, 30795.0], [29518.3, 30798.9], [29499.1, 30891.6], [29479.4, 30887.6]].map((p) => here(p as P)) as [P, P, P, P];
  const main = groundAt(site, ...se);
  const [low, upper, eaves] = [main - 3.8, main + 4.5, main + 8.5];
  const WALL = paint('#e4d6ac');
  const INSIDE = paint('#b9977f');
  const PANES = paint('#4d6a58', 'colonial');
  const GREEN = paint('#38584a');
  const [from, to] = [39.4, 57.2];

  /** A tall window in a green frame. */
  const window = (f: Face, u: number, wide: number, y0: number, y1: number, panes: P): void => {
    f.glass(u - wide / 2, u + wide / 2, y0, y1, 0.02, PANES, panes);
    const fine = f.on(details);
    for (const [a, b] of [[u - wide / 2 - 0.09, u - wide / 2], [u + wide / 2, u + wide / 2 + 0.09]] as const) fine.block(a, b, y0, y1, 0, 0.08, TRIM);
    fine.block(u - wide / 2 - 0.09, u + wide / 2 + 0.09, y0 - 0.14, y0, 0, 0.12, TRIM);
    fine.flat(u - 0.025, u + 0.025, y0, y1, 0.04, GREEN);
  };
  /** Grooves along the lowest floor. */
  const grooves = (f: Face, u0: number, u1: number, y0: number, y1: number, out = 0.012): void => {
    for (let h = y0; h < y1; h += 0.6) f.on(details).flat(u0, u1, h, h + 0.06, out, SHADE);
  };

  const wing = (f: Face, u0: number, u1: number, bays: number): void => {
    const fine = f.on(details);
    const bay = (u1 - u0) / bays;
    f.flat(u0, u1, low - 3, main - 0.25, 0, WALL);
    grooves(f, u0, u1, low + 0.4, main - 0.5);
    for (let i = 0; i < bays; i++) window(f, u0 + (i + 0.5) * bay, 0.9, low + 1.6, low + 2.6, [1, 1]);
    f.block(u0, u1, main - 0.25, main + 0.02, -2.6, 0.16, TRIM);
    for (const [y0, y1] of [[main, upper], [upper, eaves]] as const) {
      f.storey(y0, y1, { from: u0, to: u1, bays, wide: bay - 0.75, low: y0 + 0.02, high: y1 - 0.7, deep: 0.5, wall: WALL, glass: null });
      f.flat(u0, u1, y0, y1, -2.6, INSIDE);
      f.block(u0, u1, y1 - 0.3, y1, -2.6, -0.5, TRIM);
      for (let i = 0; i < bays; i++) {
        const [a, b] = [u0 + i * bay + 0.38, u0 + (i + 1) * bay - 0.38];
        // Doors to the rooms.
        fine.block((a + b) / 2 - 0.65, (a + b) / 2 + 0.65, y0, y0 + 2.7, -2.6, -2.53, TRIM);
        fine.flat((a + b) / 2 - 0.55, (a + b) / 2 + 0.55, y0, y0 + 2.6, -2.52, GREEN);
        f.block(a, b, y0 + 0.88, y0 + 1.02, -0.34, -0.1, TRIM, true);
        crosses(fine, a, b, y0, -0.17, TRIM);
      }
    }
    for (let i = 0; i <= bays; i++) {
      const [a, b] = [Math.max(u0, u0 + i * bay - 0.38), Math.min(u1, u0 + i * bay + 0.38)];
      f.block(a, b, main, eaves - 0.65, 0, 0.12, TRIM);
      for (const y of [upper - 0.95, eaves - 0.95]) fine.block(a - 0.05, b + 0.05, y, y + 0.2, 0, 0.2, TRIM);
      fine.block(a - 0.05, b + 0.05, main, main + 0.3, 0, 0.2, TRIM);
    }
    f.block(u0, u1, eaves - 0.45, eaves, 0, 0.2, TRIM);
  };

  const box: P[] = [];
  for (const [a, b, out] of [[se, ne, 2.6], [nw, sw, 3.7]] as const) {
    const east = a === se;
    const f = new Face(mesh, a, b);
    // The map gives the middle part by its distance from the south end.
    const [u0, u1] = east ? [from, to] : [f.length - to, f.length - from];
    wing(f, 0, u0, 10);
    wing(f, u1, f.length, 10);
    const m = new Face(mesh, f.spot(u0, out), f.spot(u1, out));
    const fine = m.on(details);
    box.push(m.a, m.b);
    const [cornice, parapet] = [main + 8.3, main + 10.4];
    m.flat(0, m.length, low - 3, parapet, 0, WALL);
    const bay = m.length / 5;
    for (let i = 0; i < 5; i++) {
      const u = (i + 0.5) * bay;
      if (!east && i > 0 && i < 4) {
        // Three tall doors to the road.
        m.block(u - 0.95, u + 0.95, main, main + 4.4, 0, 0.1, TRIM);
        m.glass(u - 0.75, u + 0.75, main + 0.02, main + 3.1, 0.12, paint('#3b4844', 'louvred'), [1, 1]);
        m.glass(u - 0.75, u + 0.75, main + 3.2, main + 4.2, 0.12, PANES, [2, 1]);
      } else for (const o of [-0.62, 0.62]) window(m, u + o, 0.95, main + 1, main + 4.1, [1, 2]);
      for (const o of [-0.62, 0.62]) window(m, u + o, 0.8, main + 5.5, main + 6.6, [1, 1]);
      if (east) window(m, u, 1, low + 1.5, low + 2.6, [1, 1]);
    }
    for (let i = 0; i <= 5; i++) {
      const [c, d] = [Math.max(0, i * bay - 0.36), Math.min(m.length, i * bay + 0.36)];
      m.block(c, d, main + 0.1, cornice - 0.5, 0, 0.18, TRIM);
      fine.block(c - 0.07, d + 0.07, cornice - 1, cornice - 0.7, 0, 0.27, TRIM);
      fine.block(c - 0.07, d + 0.07, main + 0.1, main + 0.6, 0, 0.27, TRIM);
    }
    grooves(m, 0, m.length, low + 0.4, main - 0.4);
    m.block(-0.15, m.length + 0.15, main - 0.25, main + 0.1, 0, 0.25, TRIM);
    m.block(-0.2, m.length + 0.2, cornice - 0.5, cornice - 0.2, 0, 0.3, TRIM);
    m.block(-0.7, m.length + 0.7, cornice - 0.2, cornice + 0.12, 0, 0.8, TRIM);
    m.block(-0.05, m.length + 0.05, parapet - 0.25, parapet, 0, 0.12, TRIM);
    // The parapet steps up over the middle.
    m.block(bay, m.length - bay, parapet, parapet + 0.7, -1, 0.05, WALL, true);
    fine.block(bay - 0.05, m.length - bay + 0.05, parapet + 0.6, parapet + 0.78, -1, 0.14, TRIM, true);
  }
  const [e0, e1, w0, w1] = box as [P, P, P, P];
  mesh.wall(w1, e0, low - 3, main + 10.4, WALL);
  mesh.wall(e1, w0, low - 3, main + 10.4, WALL);
  mesh.floor(orient([e0, e1, w0, w1]), main + 9.9, CONCRETE);
  const mid: P = [(e0[0] + w0[0]) / 2, (e0[1] + w0[1]) / 2];
  mesh.turned(...mid, [[0.09, main + 9.9], [0.05, main + 18]], 8, WHITE);

  for (const [a, b] of [[sw, se], [ne, nw]] as const) {
    const f = new Face(mesh, a, b);
    f.flat(0, f.length, low - 3, eaves, 0, WALL);
    grooves(f, 0, f.length, low + 0.4, main - 0.5);
    for (let i = 0; i < 5; i++) for (const y of [main, upper]) window(f, (i + 0.5) * (f.length / 5), 1.2, y + 0.9, y + 2.9, [1, 2]);
    f.block(0, f.length, main - 0.25, main + 0.02, 0, 0.16, TRIM);
    f.block(0, f.length, eaves - 0.45, eaves, 0, 0.2, TRIM);
  }
  // A long tiled roof over each wing, which runs into the middle part.
  const north = dir(se, ne);
  const across: P = dir(sw, se);
  for (const s of [-1, 1]) {
    const inner = s < 0 ? from : to;
    const outer = s < 0 ? -1.5 : 96.2;
    const c = (u: number, o: number): P => move(se, north, u, across, o);
    const [high, y0] = [eaves + 3.5, eaves + 0.2];
    const v = (p: P, y: number): V3 => [p[0], y, p[1]];
    const [a, b, d, e] = [c(inner, 1.5), c(outer, 1.5), c(outer, -21.6), c(inner, -21.6)];
    const [r0, r1] = [c(inner, -10.05), c(outer - s * 9, -10.05)];
    const slope = (...q: [V3, V3, V3, V3]): void => mesh.panel(...(s < 0 ? q : ([q[1], q[0], q[3], q[2]] as [V3, V3, V3, V3])), paint('#a4533b', 'tiles'));
    slope(v(b, y0), v(a, y0), v(r0, high), v(r1, high));
    slope(v(e, y0), v(d, y0), v(r1, high), v(r0, high));
    slope(v(d, y0), v(b, y0), v(r1, high), v(r1, high));
    const ring = orient([a, b, d, e]);
    mesh.walls(ring, y0 - 0.22, y0, paint('#6b4a3c'));
    mesh.floor(ring, y0 - 0.22, TRIM, [], true);
  }

  // The terrace towards the Green, with a stair down each side of its front.
  const f = new Face(mesh, move(se, north, 36.5, across, 8.2), move(se, north, 60.1, across, 8.2));
  const back = -5.7;
  const ring = orient([f.spot(0, back), f.spot(0), f.spot(f.length), f.spot(f.length, back)]);
  mesh.prism(ring, low - 3, main, TRIM, PAVING);
  for (const [a, b] of [[f.spot(0, back), f.spot(0)], [f.spot(0), f.spot(f.length)], [f.spot(f.length), f.spot(f.length, back)]] as const) {
    const g = new Face(mesh, a, b);
    grooves(g, 0, g.length, low - 0.2, main - 0.3);
    g.block(0, g.length, main - 0.12, main + 0.1, 0, 0.14, TRIM);
    const gaps: [number, number][] = g.length > 10 ? [[0.3, g.length / 2 - 2], [g.length / 2 + 2, g.length - 0.3]] : [[0.3, g.length - 0.3]];
    for (const [u0, u1] of gaps) {
      crosses(g.on(details), u0, u1, main + 0.1, -0.1, TRIM);
      g.block(u0, u1, main + 0.96, main + 1.12, -0.28, -0.02, TRIM, true);
      const n = Math.max(1, Math.round((u1 - u0) / 3.2));
      for (let i = 0; i <= n; i++) {
        const p = g.spot(mix(u0, u1, i / n), -0.15);
        mesh.box(...p, g.ux, g.uz, 0.44, 0.44, main, main + 1.25, TRIM);
        mesh.pyramid(rectangle(...p, g.ux, g.uz, 0.3, 0.3), main + 1.25, [p[0], main + 1.45, p[1]], TRIM);
      }
    }
    blockers.walls.push([...a, ...b, low - 3, main + 1.1]);
  }
  const [wide, run, middle] = [1.9, 0.36, f.length / 2];
  mesh.box(...f.spot(middle, wide / 2), f.ux, f.uz, 4, wide, low - 3, main, TRIM, PAVING);
  const treads = 22;
  for (const s of [-1, 1]) {
    const c = (k: number): number => middle + s * (2 + k * run);
    for (let k = 0; k < treads; k++) mesh.box(...f.spot((c(k) + c(k + 1)) / 2, wide / 2), f.ux, f.uz, run, wide, low - 1, main - ((k + 1) * 3.8) / (treads + 1), TRIM, PAVING);
    // Its front wall slopes with it.
    const g = new Face(mesh, s > 0 ? f.spot(c(0), wide) : f.spot(c(treads), wide), s > 0 ? f.spot(c(treads), wide) : f.spot(c(0), wide));
    const [y0, y1] = s > 0 ? [main, low] : [low, main];
    mesh.wall(g.a, g.b, low - 3, Math.min(y0, y1), TRIM, { rise: s > 0 ? [main - low, 0] : [0, main - low] });
    crosses(g.on(details), 0, g.length, y0 + 0.05, 0, TRIM, y1 - y0);
    for (const d of [0, 0.2]) mesh.panel(...((d ? [g.at(g.length, y1 + 0.9, -0.2), g.at(0, y0 + 0.9, -0.2), g.at(0, y0 + 1.06, -0.2), g.at(g.length, y1 + 1.06, -0.2)] : [g.at(0, y0 + 0.9), g.at(g.length, y1 + 0.9), g.at(g.length, y1 + 1.06), g.at(0, y0 + 1.06)]) as [V3, V3, V3, V3]), TRIM);
    mesh.panel(g.at(0, y0 + 1.06), g.at(g.length, y1 + 1.06), g.at(g.length, y1 + 1.06, -0.2), g.at(0, y0 + 1.06, -0.2), TRIM);
    const end = f.spot(c(treads) + s * 0.1, wide - 0.1);
    mesh.box(...end, f.ux, f.uz, 0.5, 0.5, low - 1, low + 1.3, TRIM);
    mesh.pyramid(rectangle(...end, f.ux, f.uz, 0.34, 0.34), low + 1.3, [end[0], low + 1.55, end[1]], TRIM);
  }
  const foot = f.spot(0, wide);
  const far = f.spot(f.length, wide);
  blockers.walls.push([...foot, ...far, low - 3, main + 1]);
  blockers.rings.push({ points: [[29498.6, 30795.0], [29518.3, 30798.9], [29510.4, 30837.6], [29513.0, 30838.2], [29509.5, 30855.4], [29506.7, 30854.8], [29499.1, 30891.6], [29479.4, 30887.6], [29486.8, 30851.2], [29483.2, 30850.5], [29486.7, 30833.2], [29490.6, 30834.0]].map((p) => here(p as P)), bottom: low - 3, top: eaves + 5 });

  // The sign by the road: standing letters on a green copper block.
  const sign = here([29475.4, 30885]);
  rigid(site, '115_120', sign, () => {
    const y = groundAt(site, ...sign);
    mesh.box(...sign, ...across, 2.3, 0.7, y - 0.6, y + 1.15, paint('#6fa39a'));
    const s = new Face(details, move(sign, across, 1.1, north, 0.1), move(sign, across, -1.1, north, 0.1));
    ['FORT', 'CANNING', 'CENTRE'].forEach((word, i) => lettering(details, word, ...s.spot(1.1), { nx: s.nx, nz: s.nz }, y + 2.05 - i * 0.44, 0.42, paint('#4f8a82')));
    blockers.circles.push([...sign, 1.1, y - 1, y + 2]);
  });
}

// ---------------------------------------------------------------- The old fort

/** A massive plastered gate, 13 m deep, that the path goes through. */
function fortGate(site: Site): void {
  const { mesh, details, blockers } = site;
  const tile = '114_120';
  const here = inTile(tile);
  const [w, e] = [here([29388.6, 30818.7]), here([29401.8, 30815.5])];
  const at: P = [(w[0] + e[0]) / 2, (w[1] + e[1]) / 2];
  rigid(site, tile, at, () => {
    const y = groundAt(site, ...at);
    const u = dir(w, e);
    const n: P = [-u[1], u[0]];
    const [half, long, open, top] = [4.1, 13.2, 1.75, y + 7.2];
    const p = (d: number, o: number): P => move(at, u, d, n, o);
    const spring = y + 3.1;
    for (const s of [-1, 1]) {
      // One face to the east and one to the west, each with a round arch between pairs of pilasters.
      const [a, b] = s > 0 ? [p(long / 2, half), p(long / 2, -half)] : [p(-long / 2, -half), p(-long / 2, half)];
      const f = new Face(mesh, a, b);
      const fine = f.on(details);
      f.storey(y - 1.5, top, { bays: 1, from: half - open - 0.3, to: half + open + 0.3, wide: open * 2, low: y - 1.4, high: spring + open, deep: 0.6, wall: GATE_WALL, glass: null, arch: true });
      f.flat(0, half - open - 0.3, y - 1.5, top, 0, GATE_WALL);
      f.flat(half + open + 0.3, half * 2, y - 1.5, top, 0, GATE_WALL);
      // The wall stands forward on both sides of the arch, up to a moulding below the parapet.
      for (const [from, to] of [[0, half - open - 0.45], [half + open + 0.45, half * 2]] as const) {
        f.block(from, to, y - 1.5, top, 0, 0.38, GATE_WALL);
        f.block(from - 0.08, to + 0.08, y + 2.5, y + 2.68, 0, 0.5, PLASTER);
        f.block(from - 0.12, to + 0.12, y + 5.3, y + 5.62, 0, 0.62, PLASTER);
        f.block(from - 0.08, to + 0.08, top - 0.16, top + 0.12, 0, 0.5, PLASTER);
        for (const t of [0.3, 0.7]) fine.block(mix(from, to, t) - 0.07, mix(from, to, t) + 0.07, y + 6.05, y + 6.6, 0.3, 0.39, IRON);
      }
      f.block(half - open - 0.45, half + open + 0.45, top - 0.16, top + 0.1, 0, 0.14, PLASTER);
      for (let k = 0; k < 6; k++) fine.block(half - 1.65 + k * 0.66 - 0.07, half - 1.65 + k * 0.66 + 0.07, y + 6.05, y + 6.6, -0.05, 0.02, IRON);
      fine.block(half - 0.32, half + 0.32, spring + open + 0.05, spring + open + 0.95, 0, 0.12, PLASTER);
      // Low stones with rounded tops line the way in.
      for (const o of [-1, 1]) for (let k = 0; k < 4; k++) {
        const c = p(s * (long / 2 + 0.9 + k * 0.78), o * (open + 0.4 + k * 0.22));
        const g = groundAt(site, ...c);
        mesh.prism(rectangle(...c, ...u, 0.34, 0.26), g - 1, g + 1.02, GATE_WALL);
        mesh.prism(rectangle(...c, ...u, 0.22, 0.16), g + 1.02, g + 1.2, GATE_WALL);
        blockers.circles.push([...c, 0.4, g - 1, g + 1.2]);
      }
      // Stones round the arch.
      for (let k = 0; k < 11; k++) {
        const [t0, t1] = [Math.PI * (k / 11), Math.PI * ((k + 0.93) / 11)];
        const c = (r: number, t: number): V3 => f.at(half - Math.cos(t) * r, spring + Math.sin(t) * r, 0.07);
        details.panel(c(open, t0), c(open + 0.5, t0), c(open + 0.5, t1), c(open, t1), PLASTER);
      }
      // Heavy wooden doors, folded back against the passage.
      for (const o of [-1, 1]) {
        const c = p(s * (long / 2 - 1.8), o * (open - 0.12));
        mesh.box(...c, ...u, 1.7, 0.14, y + 0.05, spring + 0.9, DARK_TIMBER);
        for (let k = 0; k < 4; k++) details.box(...p(s * (long / 2 - 1.8), o * (open - 0.2)), ...u, 1.6, 0.05, y + 0.5 + k * 0.95, y + 0.62 + k * 0.95, IRON);
      }
    }
    for (const s of [-1, 1]) {
      const [a, b] = s > 0 ? [p(-long / 2, half), p(long / 2, half)] : [p(long / 2, -half), p(-long / 2, -half)];
      new Face(mesh, a, b).flat(0, long, y - 1.5, top, 0, GATE_WALL);
      band(mesh, [a, b], y + 5.85, y + 6.15, 0.3, PLASTER, false);
      // Inside the passage.
      const [c, d] = s > 0 ? [p(long / 2, open), p(-long / 2, open)] : [p(-long / 2, -open), p(long / 2, -open)];
      new Face(mesh, c, d).flat(0, long, y - 1, spring + 0.3, 0, PLASTER);
      const solid = orient([p(-long / 2, s * open), p(long / 2, s * open), p(long / 2, s * half), p(-long / 2, s * half)]);
      blockers.rings.push({ points: solid, bottom: y - 1, top });
    }
    const vault = steps(10).map((t): P => [Math.cos(Math.PI * t) * (open + 0.09), Math.sin(Math.PI * t) * (open + 0.09)]);
    for (let i = 0; i < 10; i++) {
      const [a, b] = [vault[i]!, vault[i + 1]!];
      const v = (d: number, [o, h]: P): V3 => [...[p(d, o)[0], spring + h, p(d, o)[1]]] as V3;
      mesh.panel(v(long / 2 - 0.05, b), v(long / 2 - 0.05, a), v(-long / 2 + 0.05, a), v(-long / 2 + 0.05, b), PLASTER);
    }
    mesh.floor(rectangle(...at, ...u, long / 2, half), top, CONCRETE);
  });
}

/** The storeys of METT that show only on the side where the hill falls away. */
function hotelFoot(site: Site): void {
  const here = inTile('114_120');
  const ring = orient([[29366.3, 30973.4], [29324.5, 30943.3], [29278.3, 30904.4], [29288.2, 30891.7], [29385.3, 30952.0], [29405.4, 30967.5], [29398.7, 30976.1], [29390.4, 30969.7], [29380.6, 30982.4]].map((p) => here(p as P)));
  const at = here([29330, 30925]);
  rigid(site, '114_120', at, () => {
    const y = groundAt(site, ...at);
    site.mesh.walls(ring, y - 8, y + 0.1, paint('#d8d5cc', 'colonial'));
    site.mesh.walls(ring, y - 14, y - 8, GRANITE);
  });
}

/** What is left of the fort's wall, on the edge of the slope west of the gate. */
function fortWall(site: Site): void {
  const tile = '114_120';
  const here = inTile(tile);
  const [a, b] = [here([29350.6, 30859.4]), here([29373.6, 30866])];
  for (let k = 0; k < 6; k++) {
    const [p, q] = [k, k + 1].map((i): P => [mix(a[0], b[0], i / 6), mix(a[1], b[1], i / 6)]) as [P, P];
    const c: P = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    rigid(site, tile, c, () => {
      const y = groundAt(site, ...c);
      site.mesh.box(...c, ...dir(a, b), Math.hypot(q[0] - p[0], q[1] - p[1]) + 0.02, 1.6, y - 4, y + 1.5 + 0.12 * chance(k), STAINED, CONCRETE);
      site.mesh.box(...c, ...dir(a, b), Math.hypot(q[0] - p[0], q[1] - p[1]) + 0.02, 1.9, y + 0.9, y + 1.1, PLASTER);
    });
  }
  site.blockers.walls.push([...a, ...b, groundAt(site, ...a) - 1, groundAt(site, ...a) + 2]);
}

function cannon(site: Site, tile: string, place: P): void {
  const at = inTile(tile)(place);
  rigid(site, tile, at, () => {
    const { mesh, details } = site;
    const y = groundAt(site, ...at);
    const u = dir([0, 0], [1, 0.35]);
    const v: P = [-u[1], u[0]];
    mesh.box(...at, ...u, 3.4, 2, y - 0.8, y + 0.25, GRANITE);
    const c = (d: number, h: number): V3 => [at[0] + u[0] * d, y + h, at[1] + u[1] * d];
    mesh.tube([c(-1.2, 0.98), c(-1.05, 1), c(-0.9, 1), c(1.5, 1.24), c(1.62, 1.26)], (t) => mix(0.24, 0.15, t) + (t > 0.95 ? 0.05 : 0), 12, IRON);
    ball(mesh, c(-1.33, 0.97), [0.12, 0.12, 0.12], IRON, 0, 8);
    for (const s of [-1, 1]) {
      mesh.box(...move(at, u, -0.35, v, s * 0.33), ...u, 1.9, 0.14, y + 0.42, y + 0.85, DARK_TIMBER);
      mesh.box(...move(at, u, 0.1, v, s * 0.33), ...u, 0.7, 0.14, y + 0.85, y + 1.08, DARK_TIMBER);
      for (const d of [-0.95, 0.35]) {
        const w = move(at, u, d, v, s * 0.5);
        details.tube([[w[0] - v[0] * 0.05, y + 0.45, w[1] - v[1] * 0.05], [w[0] + v[0] * 0.05, y + 0.45, w[1] + v[1] * 0.05]], 0.2, 12, IRON);
      }
    }
    site.blockers.circles.push([...at, 1.6, y - 1, y + 2]);
  });
}

// ---------------------------------------------------------------- The Green and the old cemetery

/** A white gate in the Gothic manner of 1846, with brick walls on both sides that hold the old gravestones. */
function gothicGate(site: Site, a: P, b: P, reach: [number, number]): void {
  const tile = '115_120';
  const here = inTile(tile);
  const { mesh, details, blockers } = site;
  const [p, q] = [here(a), here(b)];
  const at: P = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  const u = dir(p, q);
  const v: P = [-u[1], u[0]];
  const y = groundAt(site, ...at);
  rigid(site, tile, at, () => {
    const [half, open, deep] = [2.7, 1.45, 0.62];
    const spring = y + 2.7;
    const peak = 2.1;
    // A pointed arch is two arcs that meet: here as heights along the opening.
    const arch = (o: number): number => {
      const r = (open * open + peak * peak) / (2 * open);
      return Math.sqrt(Math.max(0, r * r - (Math.abs(o) + r - open) ** 2));
    };
    for (const s of [-1, 1]) {
      const [c, d] = s > 0 ? [move(at, u, -half, v, deep), move(at, u, half, v, deep)] : [move(at, u, half, v, -deep), move(at, u, -half, v, -deep)];
      const f = new Face(mesh, c, d);
      const fine = f.on(details);
      f.flat(0, half - open, y - 1.5, y + 5.9, 0, WHITE);
      f.flat(half + open, half * 2, y - 1.5, y + 5.9, 0, WHITE);
      const n = 12;
      for (let k = 0; k < n; k++) {
        const [o0, o1] = [mix(-open, open, k / n), mix(-open, open, (k + 1) / n)];
        const [h0, h1] = [spring + arch(o0), spring + arch(o1)];
        mesh.panel(f.at(half + o0, h0), f.at(half + o1, h1), f.at(half + o1, y + 5.9), f.at(half + o0, y + 5.9), WHITE);
        if (s > 0) mesh.panel(f.at(half + o0, h0, -deep * 2), f.at(half + o1, h1, -deep * 2), f.at(half + o1, h1), f.at(half + o0, h0), WHITE);
        // A raised edge that follows the arch.
        const [e0, e1] = [0.22, 0.22];
        details.panel(f.at(half + o0, h0 + 0.02, 0.07), f.at(half + o1, h1 + 0.02, 0.07), f.at(half + o1, h1 + e1, 0.07), f.at(half + o0, h0 + e0, 0.07), TRIM);
      }
      f.block(0, half * 2, y + 5.25, y + 5.42, 0, 0.1, TRIM);
      // Letters over the arch, as on the real gates.
      const l = f.spot(half, 0.03);
      if (s > 0) lettering(details, 'IHS', l[0], l[1], { nx: f.nx, nz: f.nz }, y + 5.48, 0.36, paint('#77746b'));
      for (const c0 of [0.28, 0.82]) for (const o of [c0, half * 2 - c0]) fine.block(o - 0.13, o + 0.13, y + 0.9, y + 4.4, -0.02, 0.05, TRIM);
    }
    for (const s of [-1, 1]) {
      new Face(mesh, move(at, u, s * open, v, s * deep), move(at, u, s * open, v, -s * deep)).flat(0, deep * 2, y - 1.5, spring, 0, WHITE);
      // Eight-sided piers with little spires.
      const c = move(at, u, s * (half + 0.35));
      mesh.prism(circle(...c, 0.62, 8), y - 2, y + 6.2, WHITE);
      mesh.prism(circle(...c, 0.76, 8), y + 6.2, y + 6.45, TRIM, TRIM, true);
      mesh.pyramid(circle(...c, 0.6, 8), y + 6.45, [c[0], y + 8.2, c[1]], WHITE);
      details.prism(circle(...c, 0.72, 8), y - 1, y + 0.6, TRIM);
      details.prism(circle(...c, 0.7, 8), y + 3.4, y + 3.55, TRIM, TRIM, true);
      blockers.rings.push({ points: orient(rectangle(...move(at, u, s * (open + half + 0.9) / 2), ...u, (half + 0.95 - open) / 2, 0.7)), bottom: y - 1, top: y + 6 });
    }
    // Battlements.
    mesh.box(...at, ...u, half * 2, deep * 2, y + 5.9, y + 6.15, WHITE);
    for (let k = 0; k < 5; k++) mesh.box(...move(at, u, -2.1 + k * 1.05), ...u, 0.6, deep * 2, y + 6.15, y + 6.65, WHITE);
  });
  cemeteryWall(site, tile, move(at, u, 3.9), u, reach[0], 1);
  cemeteryWall(site, tile, move(at, u, -3.9), [-u[0], -u[1]], reach[1], 2);
}

/** Old red brick with gravestones let into both sides. It steps down with the ground. */
function cemeteryWall(site: Site, tile: string, from: P, u: P, long: number, seed: number): void {
  const { mesh, details, blockers } = site;
  if (long < 1) return;
  const n = Math.max(1, Math.round(long / 3.2));
  const piece = long / n;
  for (let k = 0; k < n; k++) {
    const c = move(from, u, (k + 0.5) * piece);
    rigid(site, tile, c, () => {
      const y = groundAt(site, ...c);
      mesh.box(...c, ...u, piece + 0.02, 0.5, y - 1.4, y + 2.1, BRICK);
      mesh.box(...c, ...u, piece + 0.06, 0.66, y + 2.1, y + 2.24, STAINED, STAINED, true);
      const v: P = [-u[1], u[0]];
      for (const s of [-1, 1]) for (let j = 0; j < 2; j++) {
        const r = chance(seed * 31 + k * 7 + j * 3 + s);
        const o = (j - 0.5) * piece * 0.48;
        const [wide, tall, low] = [0.62 + r * 0.4, 0.75 + chance(k + j * 5 + seed) * 0.6, 0.5 + r * 0.2];
        const a = move(c, u, s > 0 ? o - wide / 2 : o + wide / 2, v, s * 0.26);
        const b = move(c, u, s > 0 ? o + wide / 2 : o - wide / 2, v, s * 0.26);
        new Face(details, a, b).block(0, wide, y + low, y + low + tall, 0, 0.05, [STAINED, CONCRETE, GRANITE][Math.floor(r * 3)]!);
      }
    });
    const [a, b] = [move(from, u, k * piece), move(from, u, (k + 1) * piece)];
    blockers.walls.push([...a, ...b, groundAt(site, ...c) - 1, groundAt(site, ...c) + 2.2]);
  }
}

/** The wall along the south side of the Green, from the Centre to the road, as it is mapped. It stops for the gate. */
function oldWall(site: Site): void {
  const here = inTile('115_120');
  const line: P[] = [[29527.4, 30800.6], [29538.4, 30802.6], [29563.4, 30806.6], [29574.4, 30808.8], [29602.4, 30816.2], [29625.3, 30824.2]];
  const beyond: P[] = [[29633.3, 30827], [29657, 30835.3]];
  let seed = 3;
  for (const part of [line, beyond]) for (let i = 0; i + 1 < part.length; i++) {
    const [a, b] = [here(part[i]!), here(part[i + 1]!)];
    cemeteryWall(site, '115_120', a, dir(a, b), Math.hypot(b[0] - a[0], b[1] - a[1]), seed++);
  }
}

/** The two cupolas: round white shelters with a dome. */
function cupolas(site: Site): void {
  const tile = '115_120';
  for (const p of [[29589.2, 30823.6], [29594.1, 30825.2]] as P[]) {
    const at = inTile(tile)(p);
    rigid(site, tile, at, () => {
      const { mesh, details } = site;
      const y = groundAt(site, ...at);
      mesh.turned(...at, [[2.5, y - 1.2], [2.5, y + 0.16], [2.2, y + 0.18], [2.2, y + 0.34], [0.01, y + 0.35]], 32, PAVING);
      // Four openings between curved pieces of wall.
      const [r, floor, head, rim] = [1.95, y + 0.34, y + 2.75, y + 3.5];
      const curve = (q: number, h: number, t0: number, t1: number, n = 6): V3[] => steps(n).map((t): V3 => [at[0] + Math.cos(mix(t0, t1, t)) * q, h, at[1] - Math.sin(mix(t0, t1, t)) * q]);
      for (let k = 0; k < 4; k++) {
        const mid = (k + 0.5) * (Math.PI / 2);
        const [t0, t1] = [mid - 0.24, mid + 0.24];
        mesh.sheet([curve(r, floor, t0, t1), curve(r, rim, t0, t1)], WHITE);
        mesh.sheet([curve(r - 0.32, floor, t1, t0), curve(r - 0.32, rim, t1, t0)], WHITE);
        for (const t of [t0, t1]) {
          const c = (q: number, h: number): V3 => curve(q, h, t, t, 1)[0]!;
          if (t === t0) mesh.panel(c(r - 0.32, floor), c(r, floor), c(r, rim), c(r - 0.32, rim), WHITE);
          else mesh.panel(c(r, floor), c(r - 0.32, floor), c(r - 0.32, rim), c(r, rim), WHITE);
          const post = [at[0] + Math.cos(t + (t === t0 ? 0.09 : -0.09)) * (r + 0.06), at[1] - Math.sin(t + (t === t0 ? 0.09 : -0.09)) * (r + 0.06)] as P;
          mesh.turned(...post, [[0.17, floor], [0.15, rim - 0.3], [0.22, rim - 0.2], [0.22, rim]], 8, TRIM);
          site.blockers.circles.push([...post, 0.4, y - 1, rim]);
        }
        // The head of the opening is a round arch.
        const [o0, o1] = [t1, t0 + Math.PI / 2];
        const n = 8;
        const h = (i: number): number => head - 0.62 + 0.62 * Math.sqrt(Math.max(0, 1 - ((i / n) * 2 - 1) ** 2));
        for (const [q, flip] of [[r, false], [r - 0.32, true]] as const) {
          const low = steps(n).map((t, i): V3 => [at[0] + Math.cos(mix(o0, o1, t)) * q, h(i), at[1] - Math.sin(mix(o0, o1, t)) * q]);
          const high = curve(q, rim, o0, o1, n);
          mesh.sheet(flip ? [low.reverse(), high.reverse()] : [low, high], WHITE);
        }
      }
      mesh.turned(...at, [[r, rim], [r + 0.3, rim + 0.08], [r + 0.3, rim + 0.26], [r + 0.05, rim + 0.34], [r + 0.02, rim + 0.6]], 32, TRIM);
      mesh.turned(...at, steps(8).map((t): P => [Math.max(0.02, Math.cos((t * Math.PI) / 2) * r), rim + 0.6 + Math.sin((t * Math.PI) / 2) * 1.55]), 32, WHITE);
      details.turned(...at, [[0.2, rim + 2.1], [0.24, rim + 2.25], [0.08, rim + 2.4], [0.12, rim + 2.55], [0.01, rim + 2.85]], 12, TRIM);
      mesh.floor(circle(...at, r - 0.3, 24), rim - 0.02, TRIM, [], true);
    });
  }
}

/** The tall memorial to James Brooke Napier, a child who died in 1848. */
function napier(site: Site): void {
  const tile = '115_120';
  const at = inTile(tile)([29526.8, 30808.6]);
  rigid(site, tile, at, () => {
    const { mesh, details } = site;
    const y = groundAt(site, ...at);
    const u = dir([0, 0], [0.2, -0.98]);
    mesh.box(...at, ...u, 5.2, 4.6, y - 1.5, y + 0.2, PAVING);
    mesh.box(...at, ...u, 3.9, 2.5, y + 0.2, y + 0.55, STAINED);
    mesh.box(...at, ...u, 3.3, 1.9, y + 0.55, y + 3.9, PLASTER);
    band(mesh, orient(rectangle(...at, ...u, 1.65, 0.95)), y + 3.6, y + 3.9, 0.22, TRIM);
    const f = (s: number): Face => {
      const v: P = [-u[1], u[0]];
      return s > 0 ? new Face(mesh, move(at, u, -1.65, v, 0.95), move(at, u, 1.65, v, 0.95)) : new Face(mesh, move(at, u, 1.65, v, -0.95), move(at, u, -1.65, v, -0.95));
    };
    for (const s of [-1, 1]) {
      const g = f(s);
      for (const o of [0, 2.75]) g.block(o, o + 0.55, y + 0.55, y + 3.6, 0, 0.18, TRIM);
      g.on(details).block(0.95, 2.35, y + 1.2, y + 3.1, 0, 0.08, paint('#b9b4a8'));
      for (let k = 0; k < 7; k++) g.on(details).flat(1.12, 2.18, y + 2.75 - k * 0.2, y + 2.8 - k * 0.2, 0.085, SHADE);
      pediment(mesh, g.spot(-0.2, 0.2), g.spot(3.5, 0.2), 1.15, y + 3.9, 1.1, PLASTER, STAINED);
    }
    site.blockers.rings.push({ points: orient(rectangle(...at, ...u, 1.95, 1.25)), bottom: y - 1, top: y + 5 });
  });
}

/** The stage at the foot of the Green, with its roof. */
function stage(site: Site): void {
  const tile = '115_120';
  const here = inTile(tile);
  const { mesh, details, blockers } = site;
  const ring = [[29582.2, 30862.3], [29596.8, 30864.8], [29593.5, 30884.2], [29578.9, 30881.8]].map((p) => here(p as P));
  const back = [[29597.3, 30861.5], [29601.0, 30862.2], [29597.1, 30884.7], [29593.5, 30884.1]].map((p) => here(p as P));
  const at: P = here([29588, 30873]);
  rigid(site, tile, at, () => {
    const y = groundAt(site, ...at);
    const deck = y + 1.0;
    mesh.prism(orient(ring), y - 3, deck, GRANITE, paint('#6c6258'));
    mesh.prism(orient(back), y - 3, deck + 2.9, paint('#6f6354', 'slots'), CONCRETE);
    const u = dir(ring[0]!, ring[3]!);
    const v = dir(ring[0]!, ring[1]!);
    // Steel masts hold a light roof that rises towards the lawn.
    for (const d of [1.2, 9.8, 18.4]) {
      const [p, q] = [move(ring[0]!, u, d, v, 1.2), move(ring[0]!, u, d, v, 14)];
      mesh.turned(...p, [[0.14, deck], [0.14, deck + 7.6]], 8, GREY_STEEL);
      mesh.turned(...q, [[0.14, deck], [0.14, deck + 5.4]], 8, GREY_STEEL);
      mesh.tube([[p[0] - v[0] * 1.8, deck + 7.95, p[1] - v[1] * 1.8], [q[0] + v[0] * 1, deck + 5.25, q[1] + v[1] * 1]], 0.11, 6, GREY_STEEL);
    }
    const r = (d: number, o: number, h: number): V3 => {
      const c = move(ring[0]!, u, d, v, o);
      return [c[0], h, c[1]];
    };
    const [a, b, c, d] = [r(-0.6, -1.2, deck + 8.1), r(20.2, -1.2, deck + 8.1), r(20.2, 15.2, deck + 5.35), r(-0.6, 15.2, deck + 5.35)];
    mesh.panel(d, c, b, a, WHITE);
    mesh.panel(a, b, c, d, WHITE);
    for (let k = 0; k < 3; k++) details.box(...move(ring[0]!, u, 9.8, v, -0.2 - k * 0.32), ...u, 4, 0.34, y - 1, deck - (k + 1) * 0.25, GRANITE);
    blockers.rings.push({ points: orient([...ring.slice(0, 2), ...ring.slice(2)]), bottom: y - 3, top: deck });
    blockers.rings.push({ points: orient(back), bottom: y - 3, top: deck + 3 });
  });
}

// ---------------------------------------------------------------- The shrine, the dig and the Spice Garden

/** Keramat Iskandar Shah: 20 carved wooden pillars in five rows of four, under a roof in two tiers. */
function keramat(site: Site): void {
  const { mesh, details, blockers } = site;
  const tile = '115_120';
  const at = inTile(tile)([29557.75, 30750.7]);
  const y = groundAt(site, ...at);
  const floor = y + 0.45;
  mesh.box(...at, 1, 0, 12.6, 12.6, y - 1.8, floor, GRANITE, PAVING);
  const eave = floor + 2.9;
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) {
    const c: P = [at[0] - 4.8 + i * 2.4, at[1] - 4.8 + j * 3.2];
    const inner = i > 0 && i < 4 && j > 0 && j < 3;
    const top = inner ? floor + 4.6 : eave + 0.35;
    details.box(...c, 1, 0, 0.42, 0.42, floor, floor + 0.35, GRANITE);
    mesh.box(...c, 1, 0, 0.24, 0.24, floor, top, TIMBER);
    // Carved brackets.
    details.pyramid(rectangle(...c, 1, 0, 0.32, 0.32).reverse(), top - 0.25, [c[0], top - 0.95, c[1]], TIMBER);
    details.box(...c, 1, 0, 0.32, 0.32, floor + 1.15, floor + 1.3, TIMBER);
    blockers.circles.push([...c, 0.25, y - 1, top]);
  }
  const lower = (r: number): Ring => orient(rectangle(...at, 1, 0, r, r));
  mesh.loft(lower(6.5), eave, lower(3.1), eave + 1.75, BROWN_TILES);
  mesh.walls(lower(6.5), eave - 0.18, eave, TIMBER);
  mesh.loft([...lower(3.1)].reverse(), eave + 1.65, [...lower(6.4)].reverse(), eave - 0.1, TIMBER);
  mesh.walls(lower(2.75), eave + 1.6, eave + 2.35, TIMBER);
  for (const f of lower(2.78).map((p, i, all) => new Face(details, p, all[(i + 1) % 4]!))) for (let k = 0; k < 14; k++) f.block((k + 0.3) * f.length / 14, (k + 0.7) * f.length / 14, eave + 1.75, eave + 2.25, 0, 0.06, paint('#7a5638'));
  mesh.walls(lower(3.7), eave + 2.17, eave + 2.35, TIMBER);
  mesh.floor(lower(3.7), eave + 2.17, TIMBER, [], true);
  mesh.loft(lower(3.7), eave + 2.35, lower(0.2), eave + 5.2, BROWN_TILES);
  mesh.turned(...at, [[0.2, eave + 5.1], [0.28, eave + 5.35], [0.1, eave + 5.6], [0.02, eave + 6.1]], 8, TIMBER);
  // The grave, under yellow cloth, with a low rail round it.
  mesh.box(...at, 0, 1, 2.9, 1.5, floor, floor + 0.55, GRANITE);
  mesh.box(...at, 0, 1, 2.5, 1.1, floor + 0.55, floor + 0.8, paint('#c79a35'));
  for (const s of [-1, 1]) mesh.turned(at[0], at[1] + s * 0.95, [[0.1, floor + 0.8], [0.13, floor + 1.2], [0.03, floor + 1.35]], 8, STAINED);
  railing(details, [...lower(2.1), lower(2.1)[0]!], floor, { post: TIMBER, rail: TIMBER, gap: 1.05, high: 0.75, cables: 2 });
  // Low rails between the outer pillars, open in the middle of the side towards the path.
  const edge = lower(4.85);
  edge.forEach((a, i) => {
    const f = new Face(details, a, edge[(i + 1) % 4]!);
    for (const [u0, u1] of [[0.1, f.length * 0.38], [f.length * 0.62, f.length - 0.1]] as const) {
      for (const h of [0.35, 0.72]) f.block(u0, u1, floor + h, floor + h + 0.09, -0.05, 0.05, TIMBER, true);
      blockers.walls.push([...f.spot(u0), ...f.spot(u1), y - 1, floor + 0.9]);
    }
  });
}

/** An open roof over the trench where archaeologists found the 14th-century workshop floor. */
function dig(site: Site): void {
  const { mesh, details, blockers } = site;
  const tile = '115_120';
  const here = inTile(tile);
  const at = here([29587.5, 30776]);
  rigid(site, tile, at, () => {
    const y = groundAt(site, ...at);
    const u = dir(here([29589.6, 30785.7]), here([29591.5, 30766.9]));
    const v: P = [-u[1], u[0]];
    // Paths run through the shelter on both sides of the trench.
    const pit = at;
    mesh.box(...at, ...u, 19.2, 14.8, y - 3, y + 0.15, GRANITE, PAVING);
    mesh.floor(orient(rectangle(...pit, ...u, 5.2, 1.7)), y + 0.16, SOIL);
    for (let k = 0; k < 7; k++) details.box(...move(at, u, (chance(k) - 0.5) * 9.4, v, (chance(k + 9) - 0.5) * 2.6), ...u, 0.5 + chance(k + 3), 0.4 + chance(k + 5) * 0.5, y + 0.1, y + 0.3, STAINED);
    railing(details, [...rectangle(...pit, ...u, 5.4, 1.9), rectangle(...pit, ...u, 5.4, 1.9)[0]!], y + 0.15, { post: GREY_STEEL, rail: TIMBER, gap: 2, high: 1, cables: 3 });
    for (const d of [-8.6, -2.9, 2.9, 8.6]) for (const o of [-6.9, 6.9]) {
      const c = move(at, u, d, v, o);
      mesh.box(...c, ...u, 0.26, 0.26, y, y + 3.7, WHITE);
      blockers.circles.push([...c, 0.3, y - 1, y + 3.7]);
    }
    hip(mesh, at, u, 20.4, 16, y + 3.9, y + 6.4, TERRACOTTA, WHITE, 0.22);
    blockers.rings.push({ points: orient(rectangle(...pit, ...u, 5.4, 1.9)), bottom: y - 1, top: y + 1.2 });
  });
}

/** Beds of herbs and spices in low stone walls along the path. */
function spiceGarden(site: Site): void {
  const tile = '115_120';
  const here = inTile(tile);
  const beds: [number, number, number, number, number][] = [
    [29612, 30800, 7, 2.2, 0], [29613, 30788.5, 6, 2, 0.5], [29612, 30812.5, 8, 2, 0.1], [29622, 30804, 6, 2.2, 0.2], [29637, 30798, 5, 2.4, 1.2],
    [29632.5, 30785, 6, 2.2, 1.5], [29621.5, 30784, 5, 2.4, 1.4], [29618, 30818, 6, 1.8, 0.3], [29594.5, 30800, 5, 2.2, 0.3],
  ];
  beds.forEach(([e, n, long, wide, yaw], i) => {
    const at = here([e, n]);
    rigid(site, tile, at, () => {
      const { mesh, details, blockers } = site;
      const y = groundAt(site, ...at);
      const u: P = [Math.cos(yaw), -Math.sin(yaw)];
      const v: P = [-u[1], u[0]];
      mesh.box(...at, ...u, long, wide, y - 1.4, y + 0.42, BRICK, SOIL);
      for (let k = 0; k < 4; k++) {
        const c = move(at, u, ((k + 0.5) / 4 - 0.5) * (long - 0.5));
        ball(mesh, [c[0], y + 0.55, c[1]], [long / 8.4, 0.3 + chance(i * 5 + k) * 0.35, wide * 0.4], HERBS[Math.floor(chance(i * 3 + k * 1.7) * HERBS.length)]!, -yaw, 8);
        const s = move(c, v, wide / 2 - 0.12);
        details.box(...s, ...u, 0.26, 0.03, y + 0.5, y + 0.72, paint('#2f4a35'));
        details.box(...s, ...u, 0.03, 0.03, y + 0.3, y + 0.55, GREY_STEEL);
      }
      blockers.rings.push({ points: orient(rectangle(...at, ...u, long / 2, wide / 2)), bottom: y - 1, top: y + 0.9 });
    });
  });
}

/** The round shelter on the northern lawn, open on all sides. */
function roundShelter(site: Site): void {
  const tile = '115_120';
  const at = inTile(tile)([29557.2, 30929.7]);
  rigid(site, tile, at, () => {
    const { mesh, details, blockers } = site;
    const y = groundAt(site, ...at);
    mesh.prism(circle(...at, 4.6, 24), y - 2.4, y + 0.2, GRANITE, PAVING);
    for (let k = 0; k < 8; k++) {
      const a = ((k + 0.5) / 8) * Math.PI * 2;
      const c: P = [at[0] + Math.cos(a) * 3.8, at[1] - Math.sin(a) * 3.8];
      mesh.turned(...c, [[0.16, y + 0.2], [0.14, y + 3]], 8, WHITE);
      blockers.circles.push([...c, 0.25, y - 1, y + 3]);
      if (k % 2) details.box(at[0] + Math.cos(a) * 2.7, at[1] - Math.sin(a) * 2.7, Math.sin(a), Math.cos(a), 1.6, 0.42, y + 0.2, y + 0.62, TIMBER);
    }
    mesh.turned(...at, [[4.75, y + 2.85], [4.75, y + 3.05]], 16, WHITE);
    mesh.turned(...at, [[4.75, y + 3.05], [2, y + 4.3], [0.12, y + 5.3], [0.02, y + 5.9]], 16, TERRACOTTA, [12, 2]);
    mesh.floor(circle(...at, 4.75, 16), y + 2.85, TIMBER, [], true);
  });
}

// ---------------------------------------------------------------- Sang Nila Utama Garden and the spring

const RED_BRICK = paint('#9a4a38', 'brick');
const LEAVES = ['#4d7a35', '#5f8a3c', '#3d6630', '#6f9440'].map((c) => paint(c, 'planting', 'planting'));
const CORDYLINE = paint('#6e2740', 'planting', 'planting');

/** A gate cut in two halves, as in the old Javanese kingdoms: sheer inside, stepped outside. */
function splitGate(site: Site, tile: string, at: P, u: P, tall: number): void {
  const v: P = [-u[1], u[0]];
  rigid(site, tile, at, () => {
    const { mesh, details, blockers } = site;
    const y = groundAt(site, ...at);
    const tiers = 9;
    for (const s of [-1, 1]) {
      for (let k = 0; k < tiers; k++) {
        const t = k / (tiers - 1);
        const wide = mix(2, 0.5, t ** 0.8) + (k === 5 ? 0.3 : 0);
        const deep = mix(1.25, 0.55, t);
        const [y0, y1] = [k ? y + tall * (0.3 + 0.7 * ((k - 1) / (tiers - 1))) : y - 1, y + tall * (0.3 + 0.7 * (k / (tiers - 1)))];
        const c = move(at, v, s * (1.5 + wide / 2));
        mesh.box(...c, ...u, deep, wide, y0, y1, RED_BRICK, STAINED);
        details.box(...move(c, v, s * 0.04), ...u, deep + 0.14, wide + 0.08, y1 - 0.12, y1, RED_BRICK, STAINED, true);
      }
      // Ferns and red leaves at its feet, and a stone guardian.
      for (let k = 0; k < 4; k++) {
        const c = move(at, v, s * (1.9 + (k % 2) * 1.3), u, k < 2 ? 1 : -1);
        ball(mesh, [c[0], y + 0.45, c[1]], [0.55, 0.75, 0.55], k === 1 ? CORDYLINE : LEAVES[k]!, k, 8);
      }
      const g = move(at, v, s * 1.72, u, 1.05);
      details.box(...g, ...u, 0.4, 0.4, y - 0.2, y + 0.3, GRANITE);
      details.turned(...g, [[0.17, y + 0.3], [0.2, y + 0.5], [0.12, y + 0.72], [0.13, y + 0.85], [0.02, y + 1]], 8, GRANITE);
      blockers.rings.push({ points: orient(rectangle(...move(at, v, s * 2.5), ...u, 0.65, 1)), bottom: y - 1, top: y + tall });
    }
  });
}

/** A big glazed jar with a shrub in it, on a stepped base. */
function jar(site: Site, tile: string, at: P, seed: number): void {
  rigid(site, tile, at, () => {
    const { mesh, details, blockers } = site;
    const y = groundAt(site, ...at);
    const GLAZE = paint('#4a3a2e');
    mesh.box(...at, 1, 0, 1.15, 1.15, y - 0.5, y + 0.14, RED_BRICK);
    details.box(...at, 1, 0, 0.9, 0.9, y + 0.14, y + 0.28, RED_BRICK);
    mesh.turned(...at, [[0.27, y + 0.28], [0.44, y + 0.6], [0.5, y + 0.95], [0.42, y + 1.22], [0.34, y + 1.32], [0.42, y + 1.4], [0.36, y + 1.36], [0.01, y + 1.3]], 14, GLAZE);
    ball(mesh, [at[0], y + 1.75, at[1]], [0.55, 0.5, 0.55], LEAVES[seed % 4]!, seed, 8);
    blockers.circles.push([...at, 0.6, y - 1, y + 1.8]);
  });
}

/** Sang Nila Utama Garden: a paved walk between red-brick planters, hedges, jars and split gates. */
function kingsGarden(site: Site): void {
  const tile = '115_119';
  const here = inTile(tile);
  const [a, b] = [here([29637.6, 30553.5]), here([29620.3, 30642.5])];
  const u = dir(a, b);
  const v: P = [-u[1], u[0]];
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  splitGate(site, tile, move(a, u, 1), u, 5.6);
  splitGate(site, tile, move(a, u, long / 2), u, 4.8);
  splitGate(site, tile, move(a, u, long - 1), u, 5.6);
  const n = 22;
  for (let k = 0; k < n; k++) for (const s of [-1, 1]) {
    const d = 4 + ((k + 0.5) / n) * (long - 8);
    // Room for the gate in the middle, and for the path that joins from the east.
    if (Math.abs(d - long / 2) < 2.6 || (s > 0 && d > 20 && d < 34)) continue;
    const at = move(a, u, d, v, s * 2.35);
    if (k % 5 === 2) {
      jar(site, tile, at, k + s);
      continue;
    }
    rigid(site, tile, at, () => {
      const { mesh, details, blockers } = site;
      const y = groundAt(site, ...at);
      const piece = (long - 8) / n - 0.05;
      const r = chance(k * 2.3 + s);
      const tall = 0.45 + 0.3 * chance(k * 1.3 + s);
      mesh.box(...at, ...u, piece, 0.8, y - 0.9, y + tall, RED_BRICK, SOIL);
      details.box(...move(at, v, -s * 0.36), ...u, piece + 0.02, 0.2, y + tall, y + tall + 0.07, GRANITE);
      ball(mesh, [at[0], y + tall + 0.15, at[1]], [piece * 0.52, 0.32 + r * 0.3, 0.42], r > 0.85 ? CORDYLINE : LEAVES[Math.floor(r * 4)]!, Math.atan2(u[1], u[0]), 8);
      // A thick hedge behind.
      const h = move(at, v, s * 1.25);
      mesh.box(...h, ...u, piece + 0.06, 1.5, y - 1.2, y + 1.35 + r * 0.35, LEAVES[(k + 1) % 4]!);
      blockers.rings.push({ points: orient(rectangle(...move(at, v, s * 0.75), ...u, piece / 2 + 0.05, 1.2)), bottom: y - 1, top: y + 1.4 });
    });
  }
}

/** Pancur Larangan, the forbidden spring: stone spouts over a stepped pool. */
function forbiddenSpring(site: Site): void {
  const tile = '114_120';
  const at = inTile(tile)([29342, 30753]);
  rigid(site, tile, at, () => {
    const { mesh, details, blockers } = site;
    const y = groundAt(site, ...at);
    const u = dir([0, 0], [0.45, -0.9]);
    const v: P = [-u[1], u[0]];
    mesh.box(...at, ...u, 9, 6.4, y - 3, y + 0.2, GRANITE, PAVING);
    for (const s of [-1, 1]) {
      mesh.box(...move(at, u, s * 3.3), ...v, 4.4, 0.5, y + 0.2, y + 0.65, STAINED);
      mesh.box(...move(at, v, s * 2.05), ...u, 7.1, 0.5, y + 0.2, y + 0.65, STAINED);
    }
    mesh.floor(orient(rectangle(...at, ...u, 3.05, 1.8)), y + 0.45, paint('#5d7f80'));
    // The wall with the spouts stands against the hill.
    const back = move(at, v, 2.9);
    mesh.box(...back, ...u, 8, 0.7, y, y + 2.3, STAINED);
    mesh.box(...back, ...u, 8.3, 0.95, y + 2.3, y + 2.5, GRANITE, GRANITE, true);
    for (const d of [-2.4, 0, 2.4]) {
      mesh.box(...move(back, u, d, v, -0.42), ...u, 0.7, 0.3, y + 0.6, y + 1.7, GRANITE);
      const c = move(back, u, d, v, -0.75);
      ball(mesh, [c[0], y + 1.35, c[1]], [0.18, 0.18, 0.18], GRANITE, 0, 8);
      details.tube([[c[0], y + 1.28, c[1]], [c[0] - v[0] * 0.2, y + 1.1, c[1] - v[1] * 0.2], [c[0] - v[0] * 0.32, y + 0.45, c[1] - v[1] * 0.32]], 0.035, 5, paint('#cfdfe0'));
    }
    blockers.rings.push({ points: orient(rectangle(...at, ...u, 4, 3.2)), bottom: y - 1, top: y + 2.4 });
  });
}

// ---------------------------------------------------------------- Raffles Terrace

/** The round fountain at the end of the terrace. */
function terraceFountain(site: Site): void {
  const tile = '115_118';
  const at = inTile(tile)([29621.2, 30452.2]);
  rigid(site, tile, at, () => {
    const { mesh, details, blockers } = site;
    const y = groundAt(site, ...at);
    const away = dir(at, inTile(tile)([29640, 30440]));
    const across: P = [-away[1], away[0]];
    // Two round steps, a paved ring and a low basin with jets in it.
    mesh.turned(...at, [[5.4, y - 2], [5.4, y + 0.16], [4.95, y + 0.17]], 40, GRANITE);
    mesh.turned(...at, [[4.95, y + 0.16], [4.95, y + 0.34], [4.8, y + 0.35]], 40, GRANITE);
    mesh.turned(...at, [[4.8, y + 0.35], [2.5, y + 0.42]], 40, paint('#b39a75'));
    mesh.turned(...at, [[2.5, y + 0.4], [2.5, y + 0.98], [2.56, y + 1], [2.56, y + 1.1], [2.1, y + 1.11], [2.08, y + 0.8]], 36, PLASTER);
    mesh.prism(circle(...at, 2.1, 28), y + 0.4, y + 0.95, paint('#4d5a58'));
    // The name stands in the basin, to be read from the path below and from the house.
    mesh.box(...at, ...across, 2.9, 0.4, y + 0.9, y + 1.2, paint('#3a3532'));
    for (const s of [-1, 1]) ['RAFFLES', 'GARDEN'].forEach((word, i) => {
      const c = move(at, away, s * 0.12);
      lettering(details, word, c[0], c[1], { nx: away[0] * s, nz: away[1] * s }, y + 2.0 - i * 0.55, 0.5, paint('#3a3532'));
    });
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      const c: P = [at[0] + Math.cos(a) * 1.55, at[1] - Math.sin(a) * 1.55];
      details.turned(...c, [[0.03, y + 0.95], [0.07, y + 1.2], [0.05, y + 1.42], [0.01, y + 1.5]], 6, paint('#d5e2e3'));
    }
    blockers.circles.push([...at, 2.6, y - 1, y + 1.2]);
  });
}

/** Raffles House, a white bungalow with a deep verandah and a broad tiled roof. */
function rafflesHouse(site: Site): void {
  const { mesh, details, blockers } = site;
  const tile = '115_119';
  const here = inTile(tile);
  const ring = [[29558.1, 30475.1], [29568.0, 30470.0], [29575.7, 30485], [29565.8, 30490.0]].map((p) => here(p as P));
  const at: P = [(ring[0]![0] + ring[2]![0]) / 2, (ring[0]![1] + ring[2]![1]) / 2];
  const u = dir(ring[1]!, ring[2]!);
  const v: P = [-u[1], u[0]];
  const y = groundAt(site, ...at);
  const floor = y + 0.6;
  const p = (d: number, o: number): P => move(at, u, d, v, o);
  mesh.box(...at, ...u, 16.9, 11.2, y - 3, floor, GRANITE, PAVING);
  const eave = floor + 3.5;
  const room = orient(rectangle(...at, ...u, 6.1, 3.3));
  room.forEach((a, i) => {
    const f = new Face(mesh, a, room[(i + 1) % 4]!);
    const bays = f.length > 8 ? 5 : 2;
    f.storey(floor, eave, { bays, wide: 1.35, low: floor + 0.05, high: floor + 2.75, deep: 0.12, wall: WHITE, glass: paint('#3e5246', 'louvred'), panes: [2, 4] });
    for (let k = 0; k < bays; k++) {
      const c = ((k + 0.5) * f.length) / bays;
      for (const [a0, a1] of [[c - 0.78, c - 0.68], [c + 0.68, c + 0.78]] as const) f.on(details).block(a0, a1, floor + 0.05, floor + 2.85, 0, 0.05, paint('#33443a'));
    }
  });
  // Pairs of round columns along the verandah.
  for (const [n, long, s] of [[6, 16, 0], [4, 10.4, 1]] as const) for (let k = 0; k <= n; k++) for (const o of [-1, 1]) {
    if (s && (k === 0 || k === n)) continue;
    const t = (k / n - 0.5) * long;
    const c = s ? p(o * 8, t) : p(t, o * 5.2);
    mesh.turned(...c, [[0.2, floor], [0.16, eave - 0.3]], 10, WHITE);
    mesh.box(...c, ...u, 0.46, 0.46, eave - 0.3, eave - 0.1, WHITE);
    details.box(...c, ...u, 0.46, 0.46, floor, floor + 0.18, WHITE);
  }
  const walk = rectangle(...at, ...u, 8, 5.2);
  for (const [a, b] of [[0, 1], [2, 3]] as const) railing(details, [walk[a]!, walk[b]!], floor, { post: WHITE, rail: WHITE, gap: 1.1, high: 0.85, cables: 3 });
  hip(mesh, at, u, 18.6, 12.9, eave, eave + 1.5 + 2.2, paint('#b0573a', 'tiles'), WHITE, 0.24);
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) mesh.box(...p(s * (8.6 + k * 0.32), 0), ...v, 2.6, 0.34, y - 1, floor - (k + 1) * 0.15, PAVING);
  blockers.rings.push({ points: orient(rectangle(...at, ...u, 8.4, 5.5)), bottom: y - 2, top: eave + 3 });
}

/** A smaller copy of the lighthouse that stood on the hill from 1903 to 1958. */
function lighthouse(site: Site): void {
  const { mesh, details, blockers } = site;
  const tile = '115_119';
  const at = inTile(tile)([29608, 30500.2]);
  const y = groundAt(site, ...at);
  mesh.prism(circle(...at, 3.4, 32), y - 1, y + 0.35, GRANITE, PAVING);
  // It stands on a dark plinth with a pale edge.
  mesh.prism(circle(...at, 2.6, 32), y + 0.35, y + 1.9, paint('#4d3a35'), PAVING);
  mesh.turned(...at, [[2.6, y + 1.9], [2.72, y + 1.95], [2.72, y + 2.15], [0.01, y + 2.16]], 32, PLASTER);
  const [low, deck] = [y + 2.15, y + 8.9];
  const legs = Array.from({ length: 6 }, (_, k) => (k / 6) * Math.PI * 2);
  const spot = (a: number, h: number): V3 => {
    const r = mix(2.05, 1.05, (h - low) / (deck - low));
    return [at[0] + Math.cos(a) * r, h, at[1] - Math.sin(a) * r];
  };
  // An open steel frame round a slim shaft.
  for (const a of legs) mesh.tube([spot(a, low), spot(a, deck)], 0.09, 6, WHITE);
  for (let k = 0; k <= 4; k++) {
    const h = mix(low + 0.2, deck, k / 4);
    legs.forEach((a, i) => {
      const b = legs[(i + 1) % 6]! + (i === 5 ? Math.PI * 2 : 0);
      mesh.tube([spot(a, h), spot(b, h)], 0.05, 4, WHITE);
      if (k === 4) return;
      const up = mix(low + 0.2, deck, (k + 1) / 4);
      details.tube([spot(a, h), spot(b, up)], 0.03, 4, WHITE);
      details.tube([spot(b, h), spot(a, up)], 0.03, 4, WHITE);
    });
  }
  mesh.turned(...at, [[0.5, low], [0.5, deck - 0.7]], 16, WHITE);
  // A closed drum that narrows down to the shaft, the gallery round it, and the lantern under its white dome.
  const drum = deck + 2.3;
  mesh.turned(...at, [[0.56, deck - 0.75], [1.1, deck], [1.12, drum - 0.3], [1.72, drum - 0.12], [1.78, drum], [1.78, drum + 0.12], [0.98, drum + 0.13]], 28, WHITE);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4 + 0.1) * Math.PI * 2;
    details.box(at[0] + Math.cos(a) * 1.1, at[1] - Math.sin(a) * 1.1, Math.cos(a), -Math.sin(a), 0.06, 0.3, deck + 0.9, deck + 1.3, IRON);
  }
  const rail = circle(...at, 1.68, 16);
  railing(details, [...rail, rail[0]!], drum + 0.12, { post: WHITE, rail: WHITE, gap: 0.7, high: 0.95, cables: 3 });
  mesh.turned(...at, [[0.98, drum + 0.12], [0.98, drum + 0.4]], 20, WHITE);
  mesh.turned(...at, [[0.94, drum + 0.4], [0.94, drum + 1.75]], 20, { ...LANTERN, facade: 'plain' });
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * Math.PI * 2;
    details.box(at[0] + Math.cos(a) * 0.95, at[1] - Math.sin(a) * 0.95, Math.cos(a), -Math.sin(a), 0.05, 0.05, drum + 0.4, drum + 1.75, WHITE);
  }
  mesh.turned(...at, [[1.02, drum + 1.75], [1.02, drum + 1.85], [0.88, drum + 2.25], [0.55, drum + 2.6], [0.4, drum + 2.68], [0.4, drum + 2.95], [0.46, drum + 3], [0.3, drum + 3.12], [0.01, drum + 3.16]], 24, WHITE);
  blockers.circles.push([...at, 2.6, y - 1, deck]);
}

/** The flagstaff with its yard, and the mast that drops a ball at one o'clock. */
function flagstaff(site: Site): void {
  const { mesh, details, blockers } = site;
  const tile = '115_119';
  const at = inTile(tile)([29592.2, 30467.7]);
  const y = groundAt(site, ...at);
  mesh.prism(circle(...at, 4, 32), y - 1.5, y + 0.3, GRANITE, PAVING);
  mesh.box(...at, 1, 0, 1.3, 1.3, y + 0.3, y + 1.2, PLASTER);
  mesh.turned(...at, [[0.2, y + 1.2], [0.15, y + 12.5]], 12, WHITE);
  mesh.box(...at, 1, 0, 0.55, 0.55, y + 12.2, y + 12.5, WHITE, WHITE, true);
  mesh.turned(at[0] + 0.24, at[1], [[0.1, y + 11.4], [0.05, y + 19.5]], 10, WHITE);
  ball(mesh, [at[0] + 0.24, y + 19.6, at[1]], [0.16, 0.16, 0.16], WHITE, 0, 8);
  const y1: P = dir([0, 0], [1, 0.6]);
  const tip = (s: number, d: number, h: number): V3 => [at[0] + y1[0] * d * s, h, at[1] + y1[1] * d * s];
  mesh.tube([tip(-1, 4.4, y + 12), tip(0, 0, y + 12), tip(1, 4.4, y + 12)], (t) => mix(0.1, 0.04, Math.abs(t - 0.5) * 2), 8, WHITE);
  mesh.tube([tip(-1, 2.8, y + 15.6), tip(0, 0, y + 15.6), tip(1, 2.8, y + 15.6)], (t) => mix(0.07, 0.03, Math.abs(t - 0.5) * 2), 8, WHITE);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    details.tube([[at[0] + Math.cos(a) * 3.6, y + 0.3, at[1] - Math.sin(a) * 3.6], [at[0], y + 11.9, at[1]]], 0.018, 3, GREY_STEEL);
  }
  for (const s of [-1, 1]) details.tube([tip(s, 4.2, y + 12), tip(0, 0, y + 17.5)], 0.014, 3, GREY_STEEL);
  blockers.circles.push([...at, 1, y - 1, y + 12]);
  // The time ball: a red ball on a mast of its own, on the lawn beside.
  const b = inTile(tile)([29618.5, 30484]);
  rigid(site, tile, b, () => {
    const g = groundAt(site, ...b);
    mesh.prism(circle(...b, 1.6, 20), g - 1.8, g + 0.35, GRANITE, PAVING);
    mesh.turned(...b, [[0.14, g + 0.35], [0.09, g + 8]], 10, WHITE);
    ball(mesh, [b[0], g + 5.4, b[1]], [0.72, 0.72, 0.72], RED, 0, 16);
    blockers.circles.push([...b, 1, g - 1, g + 8]);
  });
}

// ---------------------------------------------------------------- Steps

/** Flights of steps, from the map's ways: east and north of each corner. */
const FLIGHTS: Record<string, P[][]> = {
  '114_119': [
    [[29287.0, 30658.1], [29305.3, 30660.9], [29342.2, 30651.8]],
    [[29325.9, 30686.4], [29341.4, 30693.7]],
    [[29406.3, 30609.4], [29401.0, 30608.9], [29396.3, 30606.7], [29392.5, 30603.0], [29372.6, 30585.6], [29339.8, 30573.0], [29327.5, 30571.4]],
  ],
  '114_120': [
    [[29275.7, 30788.7], [29206.0, 30790.5]],
    [[29270.3, 30887.8], [29319.6, 30824.0], [29313.0, 30817.0], [29336.4, 30751.2]],
    [[29389.1, 30861.9], [29374.9, 30872.3]],
  ],
  '115_118': [
    [[29688.7, 30417.6], [29626.6, 30449.2]],
    [[29662.7, 30430.8], [29675.8, 30451.3], [29679.7, 30460.2], [29672.1, 30464.0]],
  ],
  '115_119': [
    [[29585.0, 30469.8], [29575.2, 30475.7]],
    [[29600.8, 30502.9], [29591.1, 30509.3]],
    [[29596.3, 30716.0], [29608.0, 30716.8], [29609.3, 30711.7], [29624.5, 30706.5]],
    [[29663.6, 30684.8], [29646.3, 30679.0], [29629.3, 30681.5], [29604.5, 30674.3]],
    [[29627.5, 30606.5], [29641.0, 30611.6]],
    [[29672.1, 30464.0], [29666.2, 30467.0], [29647.0, 30484.4], [29629.1, 30497.6]],
    [[29647.0, 30484.4], [29649.2, 30487.3]],
    [[29668.3, 30620.1], [29670.5, 30614.7], [29672.8, 30616.2], [29670.8, 30621.0], [29674.3, 30622.7], [29676.1, 30618.6], [29679.1, 30619.8], [29677.3, 30624.5]],
    [[29694.1, 30647.5], [29696.0, 30648.7]],
  ],
  '115_120': [
    [[29457.1, 30917.1], [29451.8, 30915.0], [29452.8, 30910.5]],
    [[29456.8, 30838.0], [29478.0, 30841.6]],
    [[29587.0, 30816.2], [29567.5, 30810.3], [29520.6, 30802.3]],
    [[29597.6, 30807.2], [29583.0, 30805.9], [29577.0, 30799.1]],
    [[29623.0, 30826.3], [29597.0, 30819.1]],
    [[29636.2, 30810.6], [29605.2, 30807.9]],
    [[29611.0, 30971.2], [29614.5, 30975.0]],
    [[29656.4, 30800.7], [29654.2, 30786.1]],
  ],
  '115_121': [
    [[29447.3, 31071.2], [29445.8, 31071.3], [29444.5, 31072.1], [29443.9, 31073.5], [29443.9, 31075.0], [29444.7, 31076.2], [29446.1, 31077.0], [29447.4, 31077.2]],
    [[29456.7, 31075.0], [29456.9, 31071.2], [29454.8, 31056.8], [29453.8, 31050.3], [29450.1, 31032.2], [29447.4, 30998.2]],
    [[29500.6, 31024.1], [29506.1, 31037.4]],
    [[29622.7, 30987.0], [29626.8, 30989.8]],
  ],
};

/** Real treads over the smooth slope that the bike rides on. */
function flights(tile: string): (site: Site) => void {
  return (site) => {
    const here = inTile(tile);
    const slope = slopes.get(tile);
    for (const line of FLIGHTS[tile] ?? []) for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [here(line[i]!), here(line[i + 1]!)];
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (long < 0.3 || !slope) continue;
      const u = dir(a, b);
      const v: P = [-u[1], u[0]];
      const n = Math.ceil(long / 0.36);
      for (let k = 0; k < n; k++) {
        const [p, q] = [move(a, u, (k / n) * long), move(a, u, ((k + 1) / n) * long)];
        const [h0, h1] = [slope.ground(...p), slope.ground(...q)];
        if (Math.abs(h1 - h0) < 0.02) continue;
        const [low, high] = h0 < h1 ? [p, q] : [q, p];
        const w = h0 < h1 ? v : ([-v[0], -v[1]] as P);
        const y = groundAt(site, ...low) + 0.02;
        const top = y + Math.max(h0, h1);
        // The corners give back what the hill will add to them.
        const c = (m: P, o: number, h: number): V3 => {
          const s = move(m, w, o);
          return [s[0], h - liftAt(tile, s), s[1]];
        };
        site.details.panel(c(low, -1.15, y + Math.min(h0, h1) - 0.1), c(low, 1.15, y + Math.min(h0, h1) - 0.1), c(low, 1.15, top), c(low, -1.15, top), CONCRETE);
        site.details.panel(c(low, -1.15, top), c(low, 1.15, top), c(high, 1.15, top), c(high, -1.15, top), PAVING);
      }
      for (const s of [-1, 1]) {
        // A low kerb on each side.
        const m = Math.max(1, Math.ceil(long / 2));
        for (let k = 0; k < m; k++) {
          const c = move(a, u, ((k + 0.5) / m) * long, v, s * 1.24);
          site.details.box(...c, ...u, long / m, 0.18, groundAt(site, ...c) - 0.3, groundAt(site, ...c) + 0.22, CONCRETE);
        }
      }
    }
  };
}

const hidden = (...ids: string[]): Landmark['corrections'] => Object.fromEntries(ids.map((id) => [id, { hide: true, why: 'Fort Canning Park is modelled by hand' }]));

export default {
  models: [
    { name: 'Fort Canning Centre', tile: '115_120', build: (site) => rigid(site, '115_120', inTile('115_120')([29499, 30843]), () => centre(site)) },
    { name: 'Fort Canning, Fort Gate and wall', tile: '114_120', build: (site) => { fortGate(site); fortWall(site); hotelFoot(site); } },
    { name: 'Fort Canning, 9-pound cannon', tile: '115_120', build: (site) => cannon(site, '115_120', [29536.4, 30770.2]) },
    { name: 'Fort Canning, 9-pound cannon by the garden', tile: '115_119', build: (site) => cannon(site, '115_119', [29609, 30551]) },
    { name: 'Fort Canning, Sang Nila Utama Garden', tile: '115_119', build: kingsGarden },
    { name: 'Fort Canning, fountain on Raffles Terrace', tile: '115_118', build: terraceFountain },
    { name: 'Fort Canning, Pancur Larangan', tile: '114_120', build: forbiddenSpring },
    { name: 'Fort Canning, old cemetery wall', tile: '115_120', build: oldWall },
    { name: 'Fort Canning, Gothic Gates', tile: '115_120', build: (site) => {
      gothicGate(site, [29622.9, 30823.9], [29635.7, 30828.4], [0, 0]);
      gothicGate(site, [29596.3, 30923.4], [29607.4, 30923.4], [10, 14]);
    } },
    { name: 'Fort Canning, the cupolas', tile: '115_120', build: cupolas },
    { name: 'Fort Canning, Napier memorial', tile: '115_120', build: napier },
    { name: 'Fort Canning, stage on the Green', tile: '115_120', build: stage },
    { name: 'Fort Canning, shrine of Iskandar Shah', tile: '115_120', build: keramat },
    { name: 'Fort Canning, archaeological dig', tile: '115_120', build: dig },
    { name: 'Fort Canning, Spice Garden', tile: '115_120', build: spiceGarden },
    { name: 'Fort Canning, round shelter', tile: '115_120', build: roundShelter },
    { name: 'Fort Canning, Raffles House', tile: '115_119', build: rafflesHouse },
    { name: 'Fort Canning, lighthouse', tile: '115_119', build: lighthouse },
    { name: 'Fort Canning, flagstaff and time ball', tile: '115_119', build: flagstaff },
    ...Object.keys(FLIGHTS).map((tile) => ({ name: `Fort Canning, steps in ${tile}`, tile, build: flights(tile) })),
  ],
  corrections: { ...hidden('6381c1fa', 'efeb87da', 'f0694023', 'bbc1731b', '97ce4565', '5315676d', '6d030493', '7cb3d4c0', '13600b4e', 'f906fc01', '3c35980e', 'ff1db523', '5f4620cd', '0fb6d18d', '17cef0fd', '752d16cd', '75c8f5f1', '712647bf', 'f6cc1e97', 'e7658d06', '40aec6c6', '34f819b8', '1367708b', '22d7da4d', 'a53c494b') },
} satisfies Landmark;
