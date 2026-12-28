/**
 * Old Changi Hospital, on the hill between Netheravon Road and Halton Road. It has stood empty since 1997.
 *
 * Three buildings: a lower block of the 1930s at the foot of the hill, a taller one of the 1960s that climbs the slope,
 * and an upper block of the 1930s in the shape of an H, which the one of the 1960s joins to the lower block.
 * Outlines come from the map. From photos of 2020 and 2023, taken from the gate on Halton Road: the sides of the lower block
 * and of the link block that face the gate, the lawn with its wall, the hut, the fence and the lettering. Heights are measured
 * in those photos. Guessed: every side that faces away from the gate, and all of the upper block, which is drawn in the
 * manner of the lower one. In the ride the gate stands open. The real one is locked, and the grounds are closed.
 *
 * Nothing in it shines after dark. Positions are SVY21 metres, east then north.
 */
import type { Site } from '../generic.ts';
import type { Mesh, V3 } from '../mesh.ts';
import { Face } from '../relief.ts';
import { orient, type P, type Ring } from '../shape.ts';
import { hillTile } from './hill-kit.ts';
import type { Landmark } from './index.ts';
import { groundAt, mix, paint } from './kit.ts';

const WALL = paint('#dddcd6');
const TRIM = paint('#e5e4de');
const STAINED = paint('#b7b5ab');
const SHADE = paint('#8d8b84');
const DARK = paint('#2b2d2d');
const FRAME = paint('#d3d2ca');
const ROOF = paint('#504c46', 'tiles');
const SOFFIT = paint('#a9a79f');
const RUST = paint('#87695a');
const BLUE = paint('#4d6a7b');
const LOUVRE = paint('#8a8d88', 'louvred');
const STEEL = paint('#7d8a88');
const GATE = paint('#4d6b68');
const ROCK = paint('#4e4b44');

const TILE = '173_161';
const { here, rigid, liftAt } = await hillTile(TILE);
const points = (list: P[]): Ring => list.map(here);

/** Floors of the blocks of the 1930s, above the ground. */
const [FIRST, SECOND, EAVES] = [3.8, 8, 11.3];

/** A roof that slopes in from all four sides of a rectangle, standing out over the walls. */
function hip(mesh: Mesh, [a, b, c, d]: Ring, low: number, high: number, out: number): void {
  // Corners in order round the building, a to b being a long side.
  const u = unit(a!, b!);
  const v = unit(b!, c!);
  const go = (p: P, i: number, j: number): P => [p[0] + u[0] * i + v[0] * j, p[1] + u[1] * i + v[1] * j];
  const eaves: Ring = [go(a!, -out, -out), go(b!, out, -out), go(c!, out, out), go(d!, -out, out)];
  const deep = Math.hypot(c![0] - b![0], c![1] - b![1]) / 2 + out;
  const [r0, r1] = [go(eaves[0]!, deep, deep), go(eaves[1]!, -deep, deep)];
  const at = (p: P, y: number): V3 => [p[0], y, p[1]];
  const [e0, e1, e2, e3] = eaves.map((p) => at(p, low)) as [V3, V3, V3, V3];
  const [h0, h1] = [at(r0, high), at(r1, high)];
  mesh.panel(e0, e1, h1, h0, ROOF);
  mesh.panel(e2, e3, h0, h1, ROOF);
  mesh.panel(e1, e2, h1, h1, ROOF);
  mesh.panel(e3, e0, h0, h0, ROOF);
  mesh.walls(orient(eaves), low - 0.35, low, TRIM);
  mesh.floor(orient(eaves), low - 0.35, SOFFIT, [], true);
}

const unit = (a: P, b: P): P => {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  return [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
};

/** An empty window: a dark hole with a sill. */
function hole(f: Face, fine: Face, u: number, wide: number, y0: number, y1: number, hood = false): void {
  f.flat(u - wide / 2, u + wide / 2, y0, y1, 0.02, DARK);
  fine.block(u - wide / 2 - 0.12, u + wide / 2 + 0.12, y0 - 0.12, y0, 0, 0.14, TRIM);
  for (const s of [-1, 1]) fine.block(u + s * (wide / 2 + 0.03) - 0.03, u + s * (wide / 2 + 0.03) + 0.03, y0, y1, 0, 0.07, TRIM);
  if (hood) fine.block(u - wide / 2 - 0.25, u + wide / 2 + 0.25, y1 + 0.75, y1 + 0.87, 0, 0.2, TRIM);
}

/** Letters as strokes on a field of 4 by 6, from the lower left. Painted flat they would blur at the distance of the gate. */
const STROKES: Record<string, [number, number, number, number][]> = {
  C: [[0, 0, 4, 1], [0, 5, 4, 6], [0, 1, 1, 5]],
  H: [[0, 0, 1, 6], [3, 0, 4, 6], [1, 2.6, 3, 3.6]],
  A: [[0, 0, 1, 6], [3, 0, 4, 6], [1, 5, 3, 6], [1, 2.2, 3, 3.2]],
  N: [[0, 0, 1, 6], [3, 0, 4, 6], [1, 3.4, 2, 5.2], [2, 1, 3, 3.4]],
  G: [[0, 0, 4, 1], [0, 5, 4, 6], [0, 1, 1, 5], [3, 1, 4, 3.2], [2, 2.4, 3, 3.2]],
  I: [[0, 0, 1, 6]],
  O: [[0, 0, 4, 1], [0, 5, 4, 6], [0, 1, 1, 5], [3, 1, 4, 5]],
  S: [[0, 0, 4, 1], [0, 5, 4, 6], [0, 2.5, 4, 3.5], [0, 3.5, 1, 5], [3, 1, 4, 2.5]],
  P: [[0, 0, 1, 6], [1, 5, 4, 6], [1, 2.4, 4, 3.4], [3, 3.4, 4, 5]],
  T: [[1.5, 0, 2.5, 5], [0, 5, 4, 6]],
  L: [[0, 0, 1, 6], [1, 0, 4, 1]],
};

function words(f: Face, text: string, from: number, y: number, tall: number): void {
  const k = tall / 6;
  let u = from;
  for (const letter of text) {
    for (const [x0, y0, x1, y1] of STROKES[letter]!) f.flat(u + x0 * k, u + x1 * k, y + y0 * k, y + y1 * k, 0.3, BLUE);
    u += (letter === 'I' ? 2.1 : 5.1) * k;
  }
}

/** Brackets under the eaves. */
function brackets(f: Face, u0: number, u1: number, n: number, y: number): void {
  for (let i = 0; i <= n; i++) {
    const u = mix(u0, u1, i / n);
    f.block(u - 0.11, u + 0.11, y + EAVES - 0.75, y + EAVES - 0.35, 0, 1.25, TRIM);
  }
}

/**
 * The side of a block of the 1930s with its open galleries: arches with cut corners on the first floor, crossed panels
 * and short columns on the second.
 */
function galleries(f: Face, fine: Face, u0: number, u1: number, bays: number, y: number, open = 0): void {
  const bay = (u1 - u0) / bays;
  const back = -2.6;
  const [rail, spring, crown] = [FIRST + 1.15, FIRST + 2.7, FIRST + 3.35];
  // Rooms behind.
  f.flat(u0, u1, y + FIRST, y + EAVES, back, SHADE);
  for (const h of [FIRST, SECOND]) f.block(u0, u1, y + h - 0.3, y + h, back, 0.14, TRIM);
  f.block(u0, u1, y + EAVES - 0.55, y + EAVES - 0.3, back, 0, TRIM);
  for (const u of [u0, u1]) for (const [a, b] of [[u, back], [u, 0]] as const) if (a === u && b === back) {
    const [p, q] = [f.spot(u, back), f.spot(u)];
    f.mesh.wall(...(u === u0 ? [p, q] : [q, p]) as [P, P], y + FIRST, y + EAVES - 0.3, WALL);
  }
  for (let i = 0; i < bays; i++) {
    const [a, b] = [u0 + i * bay, u0 + (i + 1) * bay];
    const c = (a + b) / 2;
    // Ground floor.
    if (i < open) {
      f.flat(a, b, y, y + FIRST - 0.3, back, SHADE);
      f.mesh.panel(f.at(a, y + 0.02), f.at(b, y + 0.02), f.at(b, y + 0.02, back), f.at(a, y + 0.02, back), STAINED);
      for (const o of [-1, 1]) hole(new Face(f.mesh, f.spot(0, back), f.spot(f.length, back)), new Face(fine.mesh, f.spot(0, back), f.spot(f.length, back)), c + o * 1, 0.8, y + 1, y + 2.2);
    } else {
      f.flat(a, b, y - 1, y + FIRST - 0.3, 0, WALL);
      const s = i % 3;
      if (s === 1) {
        hole(f, fine, c - 0.95, 0.5, y + 1, y + 2.35);
        hole(f, fine, c + 0.95, 1.15, y + 1, y + 2.35);
      } else for (const o of [-1, 1]) hole(f, fine, c + o, 0.95, y + 1, y + 2.35);
    }
    // First floor: a wide arch with cut corners in two halves, with the bones of its windows.
    const [w0, w1, cut] = [a + 0.27, b - 0.27, 0.7];
    f.flat(w0, w1, y + crown, y + SECOND - 0.3, 0, WALL);
    for (const s of [-1, 1]) {
      const [e, k] = s < 0 ? [w0, w0 + cut] : [w1, w1 - cut];
      const tri: [V3, V3, V3] = [f.at(e, y + spring), f.at(k, y + crown), f.at(e, y + crown)];
      f.mesh.panel(...(s < 0 ? [tri[0], tri[1], tri[1], tri[2]] : [tri[1], tri[0], tri[2], tri[1]]) as [V3, V3, V3, V3], WALL);
    }
    f.block(w0, w1, y + rail - 0.16, y + rail, -0.2, 0.05, TRIM, true);
    const n = Math.max(2, Math.round((w1 - w0) / 0.3));
    for (let k = 0; k < n; k++) if (Math.abs(k + 0.5 - n / 2) > 0.6) fine.post(mix(w0, w1, (k + 0.5) / n) - 0.07, mix(w0, w1, (k + 0.5) / n) + 0.07, y + FIRST, y + rail - 0.16, -0.14, -0.01, TRIM);
    f.block(c - 0.13, c + 0.13, y + FIRST, y + crown, -0.18, 0, TRIM, true);
    for (const [h0, h1] of [[w0, c - 0.13], [c + 0.13, w1]] as const) {
      for (const t of [1 / 3, 2 / 3]) fine.flat(mix(h0, h1, t) - 0.035, mix(h0, h1, t) + 0.035, y + rail, y + crown, -0.08, FRAME);
      fine.flat(h0, h1, y + rail + 1.05, y + rail + 1.12, -0.08, FRAME);
    }
    // Second floor: three crossed squares over each half, and a column between them.
    f.block(a, b, y + SECOND, y + SECOND + 0.18, -0.18, 0.06, TRIM);
    f.block(a, b, y + SECOND + 1.02, y + SECOND + 1.18, -0.2, 0.06, TRIM, true);
    for (const [h0, h1] of [[a, c], [c, b]] as const) {
      const [p0, p1] = [h0 + 0.2, h1 - 0.12];
      const wide = (p1 - p0) / 3;
      f.flat(h0, p0, y + SECOND + 0.18, y + SECOND + 1.02, 0, WALL);
      f.flat(p1, h1, y + SECOND + 0.18, y + SECOND + 1.02, 0, WALL);
      for (let k = 0; k < 3; k++) {
        const [x0, x1] = [p0 + k * wide, p0 + (k + 1) * wide];
        const [l, h] = [y + SECOND + 0.18, y + SECOND + 1.02];
        for (const [ya, yb] of [[l, h - 0.1], [h - 0.1, l]] as const) fine.mesh.quad(fine.at(x0, ya, 0), fine.at(x1, yb, 0), fine.at(x1, yb + 0.1, 0), fine.at(x0, ya + 0.1, 0), TRIM);
        fine.flat(x1 - 0.05, x1 + 0.05, l, h, 0.01, TRIM);
      }
      f.block(h0 - 0.14, h0 + 0.14, y + SECOND + 1.18, y + EAVES - 0.3, -0.22, 0.02, TRIM, true);
    }
    // Doorways to the rooms.
    const inside = new Face(fine.mesh, f.spot(0, back), f.spot(f.length, back));
    for (const h of [FIRST, SECOND]) for (const o of [-1.05, 1.05]) inside.flat(c + o - 0.5, c + o + 0.5, y + h, y + h + 2.2, 0.03, DARK);
  }
  for (let i = 0; i <= bays; i++) {
    const u = u0 + i * bay;
    const [a, b] = [Math.max(u0, u - 0.27), Math.min(u1, u + 0.27)];
    f.block(a, b, y - (i < open ? 0 : 1), y + SECOND - 0.3, i < open ? -0.5 : 0, 0.12, TRIM, i < open);
    f.flat(a, b, y + FIRST, y + SECOND - 0.3, 0.121, WALL);
    // Damp has run down the piers.
    fine.flat(u - 0.12, u + 0.12, y + FIRST + 2.2, y + SECOND - 0.5, 0.13, STAINED);
  }
  brackets(f, u0, u1, bays * 2, y);
}

/** The closed end of a block, with small dark windows. `door` puts one at the left. */
function closed(f: Face, fine: Face, u0: number, u1: number, y: number, door = false): void {
  const wide = u1 - u0;
  f.flat(u0, u1, y - 1, y + EAVES - 0.3, 0, WALL);
  f.block(u0, u1, y + SECOND - 0.12, y + SECOND + 0.06, 0, 0.08, TRIM);
  fine.flat(u0, u1, y, y + 0.55, 0.012, STAINED);
  if (door) {
    hole(f, fine, u0 + wide * 0.17, 0.85, y + 0.05, y + 2.35);
    hole(f, fine, u0 + wide * 0.17, 0.85, y + 2.6, y + 3.3);
    for (const t of [0.42, 0.65, 0.88]) hole(f, fine, u0 + wide * t, 0.55, y + 1.4, y + 2.4);
    hole(f, fine, u0 + wide * 0.26, 1.1, y + FIRST + 1.45, y + FIRST + 2.6, true);
    hole(f, fine, u0 + wide * 0.82, 0.5, y + FIRST + 1.45, y + FIRST + 2.6, true);
    hole(f, fine, u0 + wide * 0.42, 0.95, y + SECOND + 1.25, y + SECOND + 2.45);
    return;
  }
  const n = Math.max(1, Math.round(wide / 3.4));
  for (let i = 0; i < n; i++) {
    const c = u0 + ((i + 0.5) * wide) / n;
    for (const o of [-0.55, 0.55]) {
      hole(f, fine, c + o, 0.55, y + 1.3, y + 2.4);
      hole(f, fine, c + o, 0.55, y + FIRST + 1.4, y + FIRST + 2.7);
      hole(f, fine, c + o, 0.6, y + SECOND + 1.25, y + SECOND + 2.5);
    }
    fine.block(c - 1.1, c + 1.1, y + FIRST + 3.1, y + FIRST + 3.22, 0, 0.18, TRIM);
  }
}

/** The lower block, with the name still on two of its walls. */
function lower(site: Site): void {
  const { mesh, details } = site;
  const [nw, ne, se, inner, sw] = points([[44353.4, 41446.6], [44403.5, 41456.8], [44409.1, 41429.9], [44378.2, 41423.6], [44359.8, 41415.9]]) as [P, P, P, P, P];
  const y = groundAt(site, ...se);
  const on = (a: P, b: P): [Face, Face] => [new Face(mesh, a, b), new Face(details, a, b)];

  // Towards the gate: six bays of galleries, two of them open on the ground, and the closed end with the name.
  const [s, sf] = on(inner, se);
  const end = s.length - 5.3;
  galleries(s, sf, 0, end, 6, y, 2);
  closed(s, sf, end, s.length, y, true);
  const name = (f: Face, u: number): void => {
    words(f, 'CHANGI', u, y + 7.38, 0.5);
    words(f, 'HOSPITAL', u, y + 6.7, 0.5);
  };
  // Above the hoods the wall is plain.
  s.on(details).flat(end + 1.2, s.length - 0.25, y + 6.6, y + 7.95, 0.215, WALL);
  name(sf, end + 1.75);

  const [e, ef] = on(se, ne);
  closed(e, ef, 0, e.length, y);
  ef.flat(0.4, 4.6, y + 6.6, y + 7.95, 0.215, WALL);
  name(ef, 1.1);
  // The way in, under a thin canopy on two posts.
  const door = 11.5;
  e.block(door - 1.8, door + 1.8, y, y + 3.1, 0, 0.35, TRIM);
  e.flat(door - 1.1, door + 1.1, y, y + 2.6, 0.36, DARK);
  e.block(door - 2.4, door + 2.4, y + 3.1, y + 3.35, 0, 3.4, TRIM, true);
  for (const o of [-2.1, 2.1]) mesh.box(...e.spot(door + o, 3.1), e.ux, e.uz, 0.25, 0.25, y - 0.5, y + 3.1, TRIM);
  brackets(e, 0.4, e.length - 0.4, 9, y);

  const [n, nf] = on(ne, nw);
  closed(n, nf, 0, 6, y);
  galleries(n, nf, 6, n.length - 6, 9, y);
  closed(n, nf, n.length - 6, n.length, y);
  const [w, wf] = on(nw, sw);
  closed(w, wf, 0, w.length, y);
  brackets(w, 0.4, w.length - 0.4, 9, y);
  const [b, bf] = on(sw, here([44369.6, 41417.9]));
  closed(b, bf, 0, b.length, y);
  const corner = here([44377.8, 41427.5]);
  hip(mesh, [here([44358.95, 41419.9]), se, ne, nw], y + EAVES, y + EAVES + 6.2, 1.5);
  // The strip that reaches further south, west of the link block.
  mesh.floor(orient([sw, here([44369.6, 41417.9]), corner, here([44358.7, 41423])]), y + EAVES - 0.3, SOFFIT);
}

/** The block of the 1960s. Floors are counted from the ground of the lower block. */
function link(site: Site): void {
  const { mesh, details } = site;
  const [ws, es, en, wn] = points([[44378.2, 41376.7], [44387.6, 41378.6], [44378.2, 41423.6], [44369.0, 41421.7]]) as [P, P, P, P];
  const y = groundAt(site, ...en);
  const floors = [2.8, 6.7, 10.6, 14.5, 18.4, 22.3];
  const top = 26.2;
  const f = new Face(mesh, es, en);
  const fine = f.on(details);

  /** Long rows of empty windows between white bands. */
  const strips = (g: Face, u0: number, u1: number, from: number): void => {
    const gf = g.on(details);
    const groups = Math.max(1, Math.round((u1 - u0) / 4.6));
    g.flat(u0, u1, y - 1, y + floors[from]! + 1.05, 0, WALL);
    for (let k = from; k < floors.length; k++) {
      const h = y + floors[k]!;
      const next = k + 1 < floors.length ? y + floors[k + 1]! + 1.05 : y + top;
      g.flat(u0, u1, h + 1.05, h + 2.5, -0.35, DARK);
      g.block(u0, u1, h + 0.95, h + 1.05, -0.35, 0.1, TRIM);
      g.block(u0, u1, h + 2.5, h + 2.6, -0.35, 0.1, TRIM);
      g.flat(u0, u1, h + 2.6, next, 0, WALL);
      for (let i = 0; i <= groups; i++) {
        const u = mix(u0, u1, i / groups);
        g.flat(Math.max(u0, u - 0.35), Math.min(u1, u + 0.35), h + 1.05, h + 2.5, 0, WALL);
        if (i < groups) for (const t of [0.36, 0.64]) gf.block(mix(u, u + (u1 - u0) / groups, t) - 0.06, mix(u, u + (u1 - u0) / groups, t) + 0.06, h + 1.05, h + 2.5, -0.34, -0.05, TRIM);
      }
      for (let i = 0; i < 4; i++) gf.flat(mix(u0, u1, (i + 0.6) / 4), mix(u0, u1, (i + 0.6) / 4) + 0.18, h + 0.1, h + 0.95, 0.01, STAINED);
    }
  };

  // South end: a closed stair.
  const [g0, g1] = [4.2, 27.4];
  f.block(0, g0, y + 9, y + top + 0.5, -4, 0.25, WALL, true);
  for (const h of floors.slice(3)) hole(new Face(mesh, f.spot(0, 0.25), f.spot(f.length, 0.25)), new Face(details, f.spot(0, 0.25), f.spot(f.length, 0.25)), g0 / 2, 0.7, y + h + 1.2, y + h + 2.4);

  // Open galleries with rails of flat bars, between thin posts.
  const deep = -2.5;
  f.flat(g0, g1, y, y + top, deep, SHADE);
  const bays = 6;
  for (const h of floors.slice(2)) {
    f.block(g0, g1, y + h - 0.28, y + h, deep, 0.05, TRIM);
    for (const r of [0.2, 0.42, 0.64, 0.86]) fine.block(g0, g1, y + h + r, y + h + r + 0.1, -0.12, -0.06, FRAME, true);
    f.block(g0, g1, y + h + 1.06, y + h + 1.16, -0.16, 0, TRIM, true);
    const inside = new Face(details, f.spot(0, deep), f.spot(f.length, deep));
    for (let i = 0; i < bays; i++) {
      const c = mix(g0, g1, (i + 0.5) / bays);
      inside.flat(c - 1.4, c - 0.45, y + h, y + h + 2.2, 0.03, DARK);
      inside.flat(c, c + 1.5, y + h + 1, y + h + 2.2, 0.03, DARK);
    }
    for (let i = 0; i < bays * 3; i++) if (i % 3) fine.post(mix(g0, g1, i / (bays * 3)) - 0.03, mix(g0, g1, i / (bays * 3)) + 0.03, y + h, y + h + 1.06, -0.12, -0.04, FRAME);
  }
  for (let i = 0; i <= bays; i++) f.block(mix(g0, g1, i / bays) - 0.14, mix(g0, g1, i / bays) + 0.14, y + 5, y + top, -0.22, 0.1, i % 2 ? RUST : TRIM, true);
  mesh.wall(f.spot(g1), f.spot(g1, deep), y, y + top, WALL);
  f.flat(g0, g1, y - 1, y + floors[2]! - 0.28, 0, STAINED);

  // The part over the foot of the slope, and the stair and lift tower between the two blocks.
  const t0 = f.length - 4.6;
  strips(f, g1, t0, 0);
  f.block(t0, f.length, y - 1, y + top + 2.6, -6, 0.7, WALL, true);
  const slot = new Face(mesh, f.spot(0, 0.7), f.spot(f.length, 0.7));
  for (const h of floors) slot.flat(f.length - 1.7, f.length - 0.9, y + h + 0.6, y + h + 3, 0.02, LOUVRE);
  fine.flat(t0 + 0.3, t0 + 1, y + 13, y + top + 2.2, 0.71, STAINED);

  const west = new Face(mesh, wn, ws);
  strips(west, 0, west.length, 0);
  const south = new Face(mesh, ws, es);
  south.flat(0, south.length, y - 1, y + top, 0, WALL);
  for (const h of floors.slice(3)) hole(south, south.on(details), 2.6, 1.1, y + h + 1, y + h + 2.3);
  const north = new Face(mesh, en, wn);
  north.flat(0, north.length, y + 7, y + top, 0, WALL);
  hip(mesh, [es, en, wn, ws], y + top + 0.35, y + top + 1.9, 0.9);
}

/** The upper block: two long wings side by side, joined in the middle. */
function upper(site: Site): void {
  const { mesh, details } = site;
  const y = groundAt(site, ...here([44380, 41360]));
  const wings: [P, P, P, P][] = [
    points([[44361.3, 41350.3], [44403.0, 41361.0], [44399.2, 41376.0], [44357.5, 41365.4]]) as [P, P, P, P],
    points([[44376.7, 41322.6], [44414.5, 41333.1], [44408.8, 41353.5], [44370.9, 41343.0]]) as [P, P, P, P],
  ];
  for (const [sw, se, ne, nw] of wings) {
    const long = Math.hypot(se[0] - sw[0], se[1] - sw[1]);
    const bays = Math.round((long - 10) / 4.35);
    for (const [a, b] of [[sw, se], [ne, nw]] as const) {
      const f = new Face(mesh, a, b);
      const fine = f.on(details);
      closed(f, fine, 0, 5, y);
      galleries(f, fine, 5, f.length - 5, bays, y);
      closed(f, fine, f.length - 5, f.length, y);
    }
    for (const [a, b] of [[se, ne], [nw, sw]] as const) {
      const f = new Face(mesh, a, b);
      closed(f, f.on(details), 0, f.length, y);
      brackets(f, 0.4, f.length - 0.4, Math.round(f.length / 3), y);
    }
    hip(mesh, [sw, se, ne, nw], y + EAVES, y + EAVES + Math.hypot(ne[0] - se[0], ne[1] - se[1]) * 0.235, 1.5);
  }
  // The passage between the wings.
  const ring = points([[44379.6, 41343.5], [44390.6, 41346.6], [44388.3, 41359.0], [44377.2, 41356.0]]);
  const [a, b, c, d] = ring as [P, P, P, P];
  for (const [p, q] of [[b, c], [d, a]] as const) {
    const f = new Face(mesh, p, q);
    closed(f, f.on(details), 0, f.length, y);
  }
  mesh.floor(orient(ring), y + EAVES - 0.2, SOFFIT);
  mesh.walls(orient(ring), y + EAVES - 0.3, y + EAVES + 0.1, TRIM);
  // A covered bridge to the block of the 1960s.
  const bridge = new Face(mesh, here([44386.4, 41371.5]), here([44385.2, 41379.5]));
  for (const o of [-1.1, 1.1]) for (let i = 0; i <= 3; i++) mesh.box(...bridge.spot((bridge.length * i) / 3, o), bridge.ux, bridge.uz, 0.18, 0.18, y - 3, y + 2.7, TRIM);
  const mid = bridge.spot(bridge.length / 2);
  mesh.box(...mid, bridge.ux, bridge.uz, bridge.length, 2.5, y - 0.2, y + 0.05, STAINED, STAINED, true);
  mesh.box(...mid, bridge.ux, bridge.uz, bridge.length, 3, y + 2.7, y + 2.85, SOFFIT, ROOF, true);
  for (const o of [-1.1, 1.1]) mesh.box(...bridge.spot(bridge.length / 2, o), bridge.ux, bridge.uz, bridge.length, 0.08, y + 0.2, y + 1.1, FRAME);
}

/** The switch room beside the gate, with a flat roof in two steps and wooden louvres. */
function hut(site: Site): void {
  const { mesh, details, blockers } = site;
  const ring = points([[44427.2, 41399.8], [44431.9, 41402.6], [44429.7, 41406.2], [44425.1, 41403.4]]) as [P, P, P, P];
  const at: P = [(ring[0][0] + ring[2][0]) / 2, (ring[0][1] + ring[2][1]) / 2];
  rigid(site, at, () => {
    const y = groundAt(site, ...at);
    const u = unit(ring[0], ring[1]);
    mesh.walls(orient(ring), y - 1.2, y + 3.4, WALL);
    mesh.box(...at, ...u, 6.9, 5.7, y + 3.3, y + 3.55, STAINED, STAINED, true);
    mesh.box(...at, ...u, 6.1, 4.9, y + 3.85, y + 4.05, STAINED, STAINED, true);
    mesh.box(...at, ...u, 5.2, 4, y + 3.5, y + 3.9, WALL);
    const f = new Face(mesh, ring[0], ring[1]);
    f.flat(1.4, 4.6, y + 0.7, y + 2.6, 0.03, LOUVRE);
    f.on(details).block(2.95, 3.05, y + 0.7, y + 2.6, 0, 0.06, FRAME);
    f.on(details).flat(0, f.length, y, y + 0.5, 0.012, STAINED);
    const g = new Face(mesh, ring[3], ring[0]);
    g.flat(0.8, 1.7, y + 0.1, y + 2.2, 0.03, STEEL);
    g.flat(2.3, 3.6, y + 1.2, y + 2.8, 0.03, LOUVRE);
  });
  blockers.rings.push({ points: orient(ring), bottom: 2, top: 7 });
}

/** The gate, standing open, and the wire fence at the foot of the bank. */
function fence(site: Site): void {
  const { mesh, details, blockers } = site;
  const post = (p: P): void => rigid(site, p, () => {
    const y = groundAt(site, ...p);
    mesh.box(...p, 1, 0, 0.1, 0.1, y - 0.6, y + 2.2, STEEL);
    details.tube([[p[0], y + 2.2, p[1]], [p[0] - 0.22, y + 2.5, p[1] + 0.12]], 0.035, 4, STEEL);
  });
  /** Wires follow the ground from post to post. */
  const wires = (a: P, b: P): void => {
    const f = new Face(details, a, b);
    const r = new Face(details, b, a);
    const [ya, yb] = [groundAt(site, ...a), groundAt(site, ...b)];
    for (const h of [0.08, 0.5, 0.95, 1.4, 1.85, 2.15]) for (const g of [f, r]) {
      const [p, q] = g === f ? [ya, yb] : [yb, ya];
      details.quad(g.at(0, p + h), g.at(g.length, q + h), g.at(g.length, q + h + 0.03), g.at(0, p + h + 0.03), STEEL);
    }
    const n = Math.round(f.length / 0.35);
    for (let i = 1; i < n; i++) for (const g of [f, r]) g.flat((i / n) * g.length - 0.008, (i / n) * g.length + 0.008, ya + 0.08, ya + 2.15, 0, STEEL);
    blockers.walls.push([...a, ...b, ya - 0.5, ya + 2.2]);
  };
  const line = points([[44421.6, 41392.6], [44427.4, 41384.8], [44434.6, 41375], [44441.6, 41365.4]]);
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i]!, line[i + 1]!];
    const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.6);
    for (let k = 0; k < n; k++) {
      const at = (t: number): P => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
      post(at(k / n));
      wires(at(k / n), at((k + 1) / n));
    }
  }
  post(line.at(-1)!);
  // Two leaves, folded back along the drive.
  const hinges: [P, P][] = [[here([44421.2, 41393.2]), here([44418.6, 41396.5])], [here([44426.7, 41400.3]), here([44423.8, 41403.8])]];
  for (const [a, b] of hinges) rigid(site, a, () => {
    const y = groundAt(site, ...a);
    const u = unit(a, b);
    mesh.box(...a, ...u, 0.16, 0.16, y - 0.6, y + 2.3, GATE);
    for (const [p, q] of [[a, b], [b, a]] as const) {
      const f = new Face(details, p, q);
      for (const h of [0.15, 1.1, 2]) f.flat(0, f.length, y + h, y + h + 0.06, 0.03, GATE);
      for (let i = 0; i <= 22; i++) f.flat((f.length * i) / 22 - 0.012, (f.length * i) / 22 + 0.012, y + 0.15, y + 2, 0.03, STEEL);
    }
    mesh.box(...b, ...u, 0.08, 0.08, y + 0.1, y + 2.1, GATE);
  });
  for (const [a, b] of hinges) blockers.walls.push([...a, ...b, 2.5, 5.2]);
}

/** The lawn's old wall, which holds back the bank, and a stone that stands on the grass. */
function lawn(site: Site): void {
  const { mesh, details, blockers } = site;
  const line = points([[44386.5, 41417.2], [44391.5, 41411.6], [44399, 41406], [44407.5, 41401.4]]);
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i]!, line[i + 1]!];
    const n = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.4);
    for (let k = 0; k < n; k++) {
      const [p, q] = [k / n, (k + 1) / n].map((t): P => [mix(a[0], b[0], t), mix(a[1], b[1], t)]) as [P, P];
      const c: P = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      rigid(site, c, () => {
        const y = groundAt(site, ...c);
        mesh.box(...c, ...unit(p, q), Math.hypot(q[0] - p[0], q[1] - p[1]) + 0.05, 0.45, y - 1, y + 1.85, STAINED, SHADE);
      }, 3);
      blockers.walls.push([...p, ...q, 2.5, 5]);
    }
  }
  const stone = here([44409.5, 41413.5]);
  rigid(site, stone, () => {
    const y = groundAt(site, ...stone);
    mesh.box(...stone, 0.98, -0.2, 1, 0.8, y - 0.3, y + 0.75, ROCK);
  });
  const lamp = here([44419.2, 41397.6]);
  rigid(site, lamp, () => {
    const y = groundAt(site, ...lamp);
    details.tube([[lamp[0], y - 0.4, lamp[1]], [lamp[0], y + 6.6, lamp[1]], [lamp[0] + 0.5, y + 7.5, lamp[1] - 0.4], [lamp[0] + 1.6, y + 7.8, lamp[1] - 1.2]], 0.07, 8, STEEL);
    details.box(lamp[0] + 1.8, lamp[1] - 1.35, 0.8, -0.6, 0.6, 0.2, y + 7.74, y + 7.86, STEEL, STEEL, true);
  });
  blockers.circles.push([...lamp, 0.12, 2, 9]);
}

function hospital(site: Site): void {
  const { blockers } = site;
  const [foot, top] = [here([44400, 41440]), here([44380, 41360])];
  rigid(site, foot, () => {
    lower(site);
    link(site);
  });
  rigid(site, top, () => upper(site));
  hut(site);
  fence(site);
  lawn(site);
  // On the slope the wheels are far above the foot of the walls.
  const solid = (list: P[]): void => void blockers.rings.push({ points: orient(points(list)), bottom: 2, top: 34 });
  solid([[44369.0, 41421.7], [44378.2, 41376.7], [44387.6, 41378.6], [44378.2, 41423.6]]);
  solid([[44359.8, 41415.9], [44369.6, 41417.9], [44378.2, 41423.6], [44409.1, 41429.9], [44403.5, 41456.8], [44353.4, 41446.6]]);
  solid([[44361.3, 41350.3], [44403.0, 41361.0], [44399.2, 41376.0], [44357.5, 41365.4]]);
  solid([[44376.7, 41322.6], [44414.5, 41333.1], [44408.8, 41353.5], [44370.9, 41343.0]]);
  if (Math.abs(liftAt(foot) - 3) > 0.01) throw new Error('The lower block should stand on the forecourt');
}

const why = 'Modelled by hand as Old Changi Hospital';

export default {
  models: [{ name: 'Old Changi Hospital', tile: TILE, build: hospital }],
  corrections: { '3d462495': { hide: true, why }, e5a270fa: { hide: true, why }, e352cad1: { hide: true, why }, b43a1be6: { hide: true, why } },
} satisfies Landmark;
