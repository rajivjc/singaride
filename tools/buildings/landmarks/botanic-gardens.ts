/**
 * The Singapore Botanic Gardens: Bandstand, Tanglin Gate, the gate beside the station, the Swan Lake gazebo and swans,
 * the Symphony stage, the entrance of the orchid garden, Burkill Hall, Atbara, and the sundial garden.
 *
 * From photos: shapes, colours and proportions. Where things stand and how wide they are comes from the map.
 * Guessed: all heights, which mapped shelter by Swan Lake is the iron gazebo, which way the stage and
 * the porch of Burkill Hall face, everything on the sides that photos don't show, and Tanglin Gate standing open.
 * Positions are SVY21 metres, east then north.
 */
import { lettering } from '../../hdb/kit.ts';
import type { Site } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { Face } from '../relief.ts';
import { boundingBox, circle, orient, rectangle, type P, type Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { ball, groundAt, mix, paint, steps } from './kit.ts';

const WHITE = paint('#d8d6cc');
const IVORY = paint('#cfc9b8');
const SHADE = paint('#4c5450');
const SHINGLES = paint('#686a68', 'tiles');
const BROWN_SHINGLES = paint('#574c43', 'tiles');
const TERRACOTTA = paint('#a5603f', 'tiles');
const TIMBER = paint('#3c322b');
const BLACK = paint('#2b2d2e');
const LEAF_IRON = paint('#8b938d');
const IRON = paint('#46555a');
const BRONZE = paint('#3f3c36');
const SAND = paint('#c9b592');
const ORANGE = paint('#b9822f');
const STEEL = paint('#5c5751');
const PANE = paint('#b9c7c4');
const HEDGE = paint('#4a6b35', 'planting', 'planting');
const LIME_HEDGE = paint('#7f8f3c', 'planting', 'planting');
const LEAF = paint('#55703a');
const BRICK = paint('#8f5846', 'brick');
const ROCK = ['#6f7577', '#5f6668', '#7f8585'].map((c) => paint(c));
const BOULDER = ['#6d5f50', '#80705e', '#5c5247'].map((c) => paint(c));
const ORCHIDS = ['#b0386f', '#cf6a24', '#d9a32c', '#7d4c9c', '#b8322f', '#c98fb4'].map((c) => paint(c));

const chance = (n: number): number => {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return s - Math.floor(s);
};

type Here = (p: P) => P;
const inTile = (tile: string): Here => {
  const [tx, ty] = tile.split('_').map(Number) as P;
  return ([e, n]) => [e - tx * 256, (ty + 1) * 256 - n];
};
/** A direction on the map, east and north, as x and z. */
const dir = (e: number, n: number): P => [e / Math.hypot(e, n), -n / Math.hypot(e, n)];
const v = ([x, z]: P, y: number): V3 => [x, y, z];
const move = ([x, z]: P, [ux, uz]: P, d: number, [vx, vz]: P = [0, 0], o = 0): P => [x + ux * d + vx * o, z + uz * d + vz * o];

/** A roof that slopes in from all four sides to a ridge, with a flat underside. */
function hip(mesh: Mesh, at: P, [ux, uz]: P, long: number, wide: number, low: number, high: number, tiles: Paint, under: Paint, edge = 0.18): void {
  const eaves = rectangle(...at, ux, uz, long / 2, wide / 2);
  const ridge = rectangle(...at, ux, uz, Math.max(0.05, (long - wide) / 2), 0.05);
  mesh.walls(eaves, low - edge, low, under);
  mesh.loft(eaves, low, ridge, high, tiles);
  mesh.floor(eaves, low - edge, under, [], true);
}

function boulder(mesh: Mesh, [x, z]: P, y: number, size: number, seed: number, paints: Paint[]): void {
  const n = 7;
  const rows = [[0.95, -0.3], [1, 0.3], [0.66, 0.8], [0.12, 0.95]].map(([r, h], k): V3[] => {
    const ring = Array.from({ length: n }, (_, i): V3 => {
      const a = (i / n) * Math.PI * 2;
      const q = r! * size * (0.78 + 0.4 * chance(seed + i * 3.7 + k * 9.1));
      return [x + Math.cos(a) * q, y + h! * size * 0.75, z - Math.sin(a) * q];
    });
    return [...ring, ring[0]!];
  });
  mesh.sheet(rows, paints[Math.floor(chance(seed) * paints.length)]!);
}

// ---------------------------------------------------------------- Bandstand

function bandstand(site: Site): void {
  const { mesh, details } = site;
  const at = inTile('102_127')([26112, 32521.2]);
  const y = groundAt(site, ...at);
  const ring = (r: number): Ring => circle(...at, r, 8).map(([x, z]): P => {
    const [c, s] = [Math.cos(Math.PI / 8), Math.sin(Math.PI / 8)];
    return [at[0] + (x - at[0]) * c - (z - at[1]) * s, at[1] + (x - at[0]) * s + (z - at[1]) * c];
  });
  const floor = y + 1.05;
  // Clipped hedges climb the mound in rings, open towards the path in the east.
  for (const [r, wide, tall, p] of [[8.3, 1.1, 0.34, LIME_HEDGE], [6.9, 1, 0.5, HEDGE], [5.6, 0.9, 0.68, LIME_HEDGE]] as const) {
    const n = 36;
    const gap = 1.7 / r;
    for (let i = 0; i < n; i++) {
      const [a, b] = [mix(gap, Math.PI * 2 - gap, i / n), mix(gap, Math.PI * 2 - gap, (i + 1) / n)];
      const p4 = (q: number, t: number): P => [at[0] + Math.cos(t) * q, at[1] - Math.sin(t) * q];
      const swell = (k: number): number => 0.1 * chance(k * 1.7 + r);
      const base = orient([p4(r - wide / 2, a), p4(r + wide / 2 + swell(i), a), p4(r + wide / 2 + swell(i + 1), b), p4(r - wide / 2, b)]);
      const crown = orient([p4(r - wide * 0.34, a), p4(r + wide * 0.34, a), p4(r + wide * 0.34, b), p4(r - wide * 0.34, b)]);
      const top = y + tall + 0.07 * chance(i + r);
      mesh.walls(base, y - 0.1, y + tall * 0.7, p);
      mesh.loft(base, y + tall * 0.7, crown, top, p);
      mesh.floor(crown, top, p);
    }
  }
  mesh.prism(ring(4.35), y - 0.2, floor, IVORY, paint('#a59c8c', 'tiles'));
  for (let k = 0; k < 5; k++) mesh.box(at[0] + 4.3 + k * 0.32, at[1], 0, 1, 1.9, 0.34, y - 0.1, floor - (k + 1) * 0.18, IVORY);

  const eave = floor + 3.75;
  const posts = ring(3.95);
  posts.forEach((a, i) => {
    const b = posts[(i + 1) % 8]!;
    const f = new Face(mesh, a, b);
    const fine = f.on(details);
    const open = Math.abs(f.spot(f.length / 2)[1] - at[1]) < 0.5 && f.spot(f.length / 2)[0] > at[0];
    // Each corner has two slim posts with crossed laths between them.
    mesh.box(...a, 1, 0, 0.17, 0.17, floor, eave, WHITE);
    for (const u of [0.55, f.length - 0.55]) f.block(u - 0.05, u + 0.05, floor, eave, -0.06, 0.04, WHITE, true);
    for (const [u0, u1] of [[0.08, 0.5], [f.length - 0.5, f.length - 0.08]] as const) {
      for (let k = 0; k < 9; k++) fine.block(u0, u1, floor + 0.3 + k * 0.38, floor + 0.34 + k * 0.38, -0.03, 0.01, WHITE, true);
      fine.block((u0 + u1) / 2 - 0.02, (u0 + u1) / 2 + 0.02, floor, eave, -0.03, 0.01, WHITE, true);
    }
    f.block(0, f.length, eave - 0.32, eave, -0.08, 0.06, WHITE, true);
    if (open) return;
    for (const h of [0.14, 0.52, 0.9]) f.block(0.1, f.length - 0.1, floor + h, floor + h + 0.07, -0.04, 0.04, WHITE, true);
    for (let k = 0; k < 16; k++) {
      const u = mix(0.25, f.length - 0.25, k / 15);
      fine.block(u - 0.018, u + 0.018, floor + 0.14, floor + 0.92, -0.02, 0.02, WHITE);
    }
  });
  // The roof is steep, with a slight kick at the eaves.
  mesh.floor(ring(4.95), eave, WHITE, [], true);
  mesh.walls(ring(4.95), eave, eave + 0.2, WHITE);
  mesh.loft(ring(4.95), eave + 0.2, ring(3.9), eave + 1, SHINGLES);
  mesh.loft(ring(3.9), eave + 1, ring(0.16), eave + 4.9, SHINGLES);
  mesh.turned(...at, [[0.16, eave + 4.8], [0.2, eave + 5], [0.05, eave + 5.15], [0.02, eave + 5.8]], 8, IVORY);
}

// ---------------------------------------------------------------- Swan Lake

function gazebo(site: Site): void {
  const { mesh, details } = site;
  const at = inTile('101_125')([26053.4, 32153.7]);
  const long = dir(-3.9, 7.1);
  const wide = dir(7.1, 3.9);
  const y = groundAt(site, ...at);
  const floor = y + 0.15;
  const eave = floor + 3.5;
  mesh.prism(rectangle(...at, ...long, 4.3, 2.7), y - 0.2, floor, paint('#a7a297'), paint('#a7a297', 'tiles'));
  const post = (i: number, s: number): P => move(at, long, -3.7 + i * (7.4 / 3), wide, s * 2.1);
  for (let i = 0; i <= 3; i++) {
    for (const s of [-1, 1]) {
      const p = post(i, s);
      mesh.turned(...p, [[0.17, floor], [0.17, floor + 0.35], [0.09, floor + 0.5], [0.075, eave - 0.5], [0.14, eave - 0.42], [0.1, eave - 0.3], [0.1, eave]], 8, IRON);
      // Curling brackets under the beam.
      for (const way of [-1, 1]) {
        if (i + way < 0 || i + way > 3) continue;
        const arc = steps(6).map((t): V3 => v(move(p, long, way * 0.8 * (1 - Math.cos(t * Math.PI / 2))), eave - 0.95 + 0.75 * Math.sin(t * Math.PI / 2)));
        details.tube(arc, 0.028, 5, IRON);
      }
    }
  }
  const roof = (l: number, w: number): Ring => rectangle(...at, ...long, l, w);
  mesh.prism(roof(3.85, 2.25), eave - 0.2, eave, IRON, IRON, true);
  mesh.walls(roof(4.4, 2.8), eave, eave + 0.3, IRON);
  mesh.floor(roof(4.4, 2.8), eave, paint('#77766c'), [], true);
  mesh.loft(roof(4.4, 2.8), eave + 0.3, roof(2.2, 0.3), eave + 0.95, paint('#5f6b6b', 'metal'));
  mesh.floor(roof(2.2, 0.3), eave + 0.95, IRON);
  for (const s of [-1, 1]) {
    const m = move(at, long, 0, wide, s * 1.75);
    details.box(...m, ...long, 4.6, 0.42, floor + 0.42, floor + 0.48, paint('#6a5140'), paint('#6a5140'), true);
    for (const t of [-1.9, 0, 1.9]) details.box(...move(m, long, t), ...long, 0.08, 0.34, floor, floor + 0.42, IRON);
  }
}

/** Dark bronze swans that beat their wings and rise from the water one behind another. */
function swans(site: Site): void {
  const { mesh } = site;
  const at = inTile('101_125')([26072, 32239]);
  const y = 2.5;
  for (let i = 0; i < 6; i++) boulder(mesh, move(at, [1, 0], Math.cos(i) * 1.2, [0, 1], Math.sin(i * 1.9) * 0.9), y - 0.3, 0.6, i * 5.3, BOULDER);
  for (let k = 0; k < 5; k++) {
    const turn = 0.25 + k * 0.16;
    const f: P = [Math.cos(turn), Math.sin(turn)];
    const s: P = [-f[1], f[0]];
    const c = move(at, [1, 0], -3.2 + k * 1.5, [0, 1], (k % 2) * 1.5 - 0.7);
    const h = y + 0.35 + k * 0.6;
    ball(mesh, v(c, h), [0.95, 0.36, 0.38], BRONZE, turn, 10);
    mesh.tube([v(move(c, f, 0.7), h + 0.05), v(move(c, f, 1.15), h + 0.35), v(move(c, f, 1.6), h + 0.62), v(move(c, f, 2.05), h + 0.7), v(move(c, f, 2.4), h + 0.64)], (t) => 0.15 - t * 0.09, 6, BRONZE);
    // The feet still drag through the water.
    for (const w of [-0.14, 0.14]) mesh.tube([v(move(c, f, -0.5, s, w), h - 0.2), v(move(c, f, -1 - k * 0.12, s, w), y - 0.3)], 0.05, 4, BRONZE);
    const lift = 0.75 + 0.3 * (k % 3);
    for (const w of [-1, 1]) {
      const rows = steps(6).map((t): V3[] => {
        const o = w * (0.22 + t * 1.75);
        const up = h + 0.18 + Math.sin(t * 1.7) * lift;
        const front = 0.45 + 0.25 * Math.sin(t * Math.PI) - t * 0.45;
        const deep = 0.95 * (1 - t * t * 0.7);
        return [0, 0.5, 1].map((q) => v(move(c, f, front - deep * q, s, o), up - 0.12 * q * q));
      });
      mesh.sheet(rows, BRONZE, [1, 1], true);
    }
  }
}

// ---------------------------------------------------------------- Symphony stage

const STAGE: P[] = [
  [25957.8, 32904.6], [25956.7, 32902.4], [25955.7, 32897.1], [25952.8, 32894.9], [25953.4, 32893.4], [25955.9, 32886.3], [25959.9, 32881.3], [25969.1, 32881.4], [25975.5, 32884.7],
  [25979.5, 32888.8], [25978.8, 32894.5], [25977.5, 32900.3], [25973.8, 32902.8], [25971, 32902.4], [25969, 32905.7], [25965.1, 32907.5], [25960.7, 32906.8],
];

function stage(site: Site): void {
  const { mesh, details } = site;
  const here = inTile('101_128');
  const ring = orient(STAGE.map(here));
  const deck = 3.45;
  mesh.prism(ring, 0.4, deck - 0.3, SHADE);
  mesh.walls(ring, deck - 0.3, deck, WHITE);
  mesh.floor(ring, deck, paint('#7d7468'));
  // Forward is towards the lawn of Palm Valley, across a strip of water.
  const front = dir(0.12, -1);
  const right: P = [front[1], -front[0]];
  const at = here([25966.5, 32893.5]);
  /** Points of the shell: `t` runs from the back wall to the rim, `a` from one foot over the top to the other. */
  const shape = (t: number, a: number, out: number): V3 => {
    const e = Math.sin(a * Math.PI);
    const c = -Math.cos(a * Math.PI);
    const side = mix(6.2, 8.4 + 4.4 * Math.min(1, e * 1.5) ** 0.8, t ** 0.8) * Math.sign(c) * Math.abs(c) ** 0.72;
    const up = mix(4.6, 9.8, t ** 0.9) * e ** 0.8;
    const ahead = mix(-7.2, 0.6 + 5.6 * e, t);
    const k = 1 + out / 11;
    return v(move(at, front, ahead - out * 0.4 * (1 - t), right, side * k), deck + up * k);
  };
  const [rows, across] = [7, 22];
  const inside = steps(rows).map((t) => steps(across).map((a) => shape(t, a, 0)));
  const outside = steps(rows).map((t) => steps(across).map((a) => shape(t, 1 - a, 0.45)));
  mesh.sheet(inside, paint('#eceae2'));
  mesh.sheet(outside, paint('#b4b8b6', 'metal'), [6, 3]);
  const [i, o] = [inside.at(-1)!, outside.at(-1)!.toReversed()];
  for (let k = 0; k < across; k++) mesh.sheet([[i[k]!, i[k + 1]!], [o[k]!, o[k + 1]!]], IVORY, [1, 1], true);
  // The wall behind the players closes the low end.
  const back = inside[0]!;
  const middle: V3 = v(move(at, front, -7.2), deck);
  for (let k = 0; k < across; k++) mesh.sheet([[middle, middle], [back[k]!, back[k + 1]!]], WHITE, [1, 1], true);
  // The shell leans, so what stops a bike is a line along its foot.
  const foot = steps(8).map((a): P => { const [x, , z] = shape(0.08, a, 0); return [x, z]; });
  for (let k = 0; k < 8; k++) site.blockers.walls.push([...foot[k]!, ...foot[k + 1]!, deck - 1, deck + 3]);
  // Dark ribs fan out over the white lining, with lamps between them.
  for (let k = 1; k < 10; k++) details.tube(steps(rows).map((t) => shape(t, k / 10, -0.18)), 0.07, 4, SHADE);
  for (const t of [0.45, 0.72, 0.95]) details.tube(steps(20).map((a) => shape(t, 0.04 + a * 0.92, -0.3)), 0.05, 4, SHADE);
  for (let k = 0; k < 9; k++) {
    const p = shape(0.72, 0.18 + k * 0.08, -0.7);
    details.box(p[0], p[2], ...front, 0.4, 0.3, p[1] - 0.2, p[1] + 0.15, BLACK, BLACK, true);
  }
  // The smaller petal leans on its back, over the rooms of the players.
  const low = steps(5).map((t) => steps(14).map((a): V3 => {
    const e = Math.sin(a * Math.PI);
    return v(move(at, front, -7.3 - 5 * Math.sin(t * Math.PI / 2), right, Math.cos(a * Math.PI) * 7.4 * Math.cos(t * Math.PI / 2) ** 0.6), deck + e * 5.2 * Math.cos(t * Math.PI / 2) ** 0.6);
  }));
  mesh.sheet(low, paint('#a9aeac', 'metal'), [5, 2], true);
}

// ---------------------------------------------------------------- gates

/** Tracery of leaves and stems, as dense as in the photos, in a frame. */
function tracery(site: Site, a: P, b: P, y: number, height: number, rise: number, p: Paint): void {
  const { mesh, details } = site;
  const f = new Face(mesh, a, b);
  const fine = f.on(details);
  const top = (u: number): number => y + height + rise * (u / f.length);
  for (const u of [0.04, f.length - 0.04]) f.block(u - 0.04, u + 0.04, y + 0.06, top(u), -0.04, 0.04, p, true);
  for (const h of [0.1, height * 0.5, height - 0.12]) f.block(0, f.length, y + h, y + h + 0.07, -0.035, 0.035, p, true);
  const n = Math.round(f.length * height * 24);
  for (let i = 0; i < n; i++) {
    const [u, h, turn] = [0.12 + chance(i * 1.7) * (f.length - 0.24), y + 0.2 + chance(i * 2.3) * (height - 0.3), chance(i * 3.1) * Math.PI];
    const [l, w] = [0.13 + 0.09 * chance(i * 4.7), 0.055 + 0.035 * chance(i * 5.9)];
    const c = (s: number, o: number, d: number): V3 => fine.at(u + Math.cos(turn) * s - Math.sin(turn) * o, h + Math.sin(turn) * s + Math.cos(turn) * o, d);
    details.quad(c(-l, 0, 0.012), c(0, -w, 0.012), c(l, 0, 0.012), c(0, w, 0.012), p);
    details.quad(c(l, 0, -0.012), c(0, -w, -0.012), c(-l, 0, -0.012), c(0, w, -0.012), p);
  }
  for (let u = 0.25; u < f.length - 0.1; u += 0.3) mesh.quad(f.at(u, y + 0.1, 0), f.at(u + 0.03, y + 0.1, 0), f.at(u + 0.03, top(u) - 0.05, 0), f.at(u, top(u) - 0.05, 0), p);
}

/** A small board at a gate. */
function rule(site: Site, at: P, facing: P): void {
  const { details, blockers } = site;
  const y = groundAt(site, ...at);
  const side: P = [facing[1], -facing[0]];
  const green = { ...paint('#2f5a41'), accent: 'white' } as Paint;
  details.box(...at, ...side, 0.09, 0.09, y - 0.2, y + 1.15, STEEL);
  details.box(...at, ...side, 1.15, 0.06, y + 1.15, y + 1.85, green, green, true);
  const s = { nx: facing[0], nz: facing[1] };
  const front = move(at, facing, 0.035);
  lettering(details, 'NO', ...front, s, y + 1.53, 0.2, green, 1);
  lettering(details, 'CYCLING', ...front, s, y + 1.27, 0.19, green, 0.9);
  blockers.circles.push([...at, 0.15, y, y + 1.8]);
}

function pillar(site: Site, at: P, u: P, half: number, height: number): void {
  const y = groundAt(site, ...at);
  const { mesh } = site;
  mesh.box(...at, ...u, half * 2.3, half * 2.3, y - 0.2, y + 0.3, WHITE);
  mesh.box(...at, ...u, half * 2, half * 2, y + 0.3, y + height, WHITE);
  mesh.box(...at, ...u, half * 2.6, half * 2.6, y + height, y + height + 0.16, WHITE, WHITE, true);
  mesh.pyramid(rectangle(...at, ...u, half * 1.1, half * 1.1), y + height + 0.16, [at[0], y + height + 0.55, at[1]], WHITE);
}

function tanglinGate(site: Site): void {
  const here = inTile('102_125');
  const at = here([26362, 32163]);
  const out = dir(1, -0.18); // towards the road
  const across: P = [-out[1], out[0]];
  const y = groundAt(site, ...at);
  for (const s of [-1, 1]) {
    pillar(site, move(at, across, s * 3.6), across, 0.42, 3.1);
    pillar(site, move(at, across, s * 6.1), across, 0.36, 2.5);
    // The tall leaves stand open, folded back along the drive.
    const hinge = move(at, across, s * 3.1);
    tracery(site, hinge, move(hinge, out, -2.9, across, s * 0.5), y, 2.6, 0.35, LEAF_IRON);
    const small = move(at, across, s * 5.6);
    tracery(site, small, move(small, out, -1.4), y, 2, 0, LEAF_IRON);
    // White wall that carries on from the outer posts.
    const [p, q] = [move(at, across, s * 6.5), move(at, across, s * 10.5)];
    site.mesh.box((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, ...across, 4, 0.25, y - 0.2, y + 1.1, WHITE);
  }
  rule(site, move(at, out, 1.2, across, 7.6), out);
}

/** Two pairs of sandstone posts under a canopy of steel and glass, with black leaves of iron. */
function stationGate(site: Site): void {
  const { mesh, details } = site;
  const here = inTile('101_132');
  const at = here([25973.2, 33854.2]);
  const out = dir(-0.67, 0.74);
  const across: P = [-out[1], out[0]];
  const y = groundAt(site, ...at);
  for (const s of [-1, 1]) {
    const p = move(at, across, s * 2.75);
    mesh.box(...p, ...across, 1.15, 0.7, y - 0.2, y + 4.1, SAND);
    mesh.box(...p, ...across, 1.19, 0.74, y + 1.25, y + 1.5, ORANGE);
    const hinge = move(at, across, s * 2.1);
    tracery(site, hinge, move(hinge, out, -1.9, across, s * 0.35), y, 2.5, 0, BLACK);
    for (const d of [0.9, 3]) mesh.box(...move(at, across, s * (d === 3 ? 4.6 : 3.7), out, d === 3 ? 0.2 : 1.7), ...across, 0.13, 0.13, y - 0.2, y + 4.7, STEEL);
  }
  const slab = (half: P, h: number): void => {
    const c = move(at, out, 0.6);
    for (const s of [-1, 1]) mesh.box(...move(c, out, s * half[1]), ...across, half[0] * 2, 0.12, h, h + 0.2, STEEL, STEEL, true);
    for (let k = 0; k <= 5; k++) mesh.box(...move(c, across, mix(-half[0], half[0], k / 5)), ...out, half[1] * 2, 0.09, h + 0.04, h + 0.18, STEEL, STEEL, true);
    mesh.box(...c, ...across, half[0] * 2, half[1] * 2, h + 0.2, h + 0.23, PANE, PANE, true);
  };
  slab([3.8, 1.5], y + 4.7);
  // A lower canopy over the side opening, next to the station.
  const side = move(at, across, 5.2);
  mesh.box(...side, ...across, 2.4, 1.6, y + 3.2, y + 3.32, STEEL, STEEL, true);
  mesh.box(...move(at, across, 6.7), ...across, 0.7, 0.7, y - 0.2, y + 3.2, SAND);
  for (let k = 0; k < 3; k++) details.box(...move(at, across, 3.9 + k * 0.9, out, -0.5), ...across, 0.07, 0.07, y, y + 0.9, STEEL);
  rule(site, move(at, across, -4.4, out, 1.4), out);
}

// ---------------------------------------------------------------- orchid garden

function orchidGarden(site: Site): void {
  const { mesh, details } = site;
  const here = inTile('101_127');
  const along = dir(-0.03, 1);
  const across = dir(1, 0.03);
  const middle = here([25932.9, 32669.5]);
  const y = groundAt(site, ...middle);
  const eave = y + 2.9;
  // White walls with dark lattice, on both sides of the way through at the south end.
  const block = (n0: number, n1: number, half: number): void => {
    const c = move(middle, along, (n0 + n1) / 2);
    const ring = rectangle(...c, ...along, (n1 - n0) / 2, half);
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % 4]!;
      const f = new Face(mesh, a, b);
      f.flat(0, f.length, y - 0.2, eave, 0, WHITE);
      const fine = f.on(details);
      const n = Math.max(1, Math.round(f.length / 2.6));
      for (let k = 0; k < n; k++) {
        const [u0, u1] = [((k + 0.12) / n) * f.length, ((k + 0.88) / n) * f.length];
        f.flat(u0, u1, y + 0.35, y + 2.35, 0.02, TIMBER);
        for (let q = 1; q < 6; q++) fine.block(mix(u0, u1, q / 6) - 0.025, mix(u0, u1, q / 6) + 0.025, y + 0.35, y + 2.35, 0.02, 0.05, IVORY);
        for (let q = 1; q < 6; q++) fine.block(u0, u1, y + 0.35 + q * 0.33, y + 0.4 + q * 0.33, 0.02, 0.045, IVORY);
      }
    });
  };
  block(-4.6, 14, 5.2);
  block(-13.5, -11, 5.2);
  for (const n of [-10.6, -5]) for (const s of [-1, 1]) for (const o of [2, 6]) mesh.box(...move(middle, along, n, across, s * o), ...along, 0.24, 0.24, y - 0.2, eave, TIMBER);
  hip(mesh, move(middle, along, 0.2), along, 31, 15.4, eave + 0.18, eave + 4.1, BROWN_SHINGLES, TIMBER, 0.25);
  // A small raised roof on the ridge lets the air out.
  for (const n of [-7.8, 7.6]) {
    const p = move(middle, along, n * 0.9);
    mesh.box(...p, ...along, 2, 2, eave + 3.2, eave + 4.7, TIMBER);
    hip(mesh, p, along, 3.4, 3.4, eave + 4.8, eave + 5.9, BROWN_SHINGLES, TIMBER, 0.12);
  }
  // The diamond sign over a bed of orchids in front.
  const sign = here([25945.6, 32666.5]);
  const face = dir(1, -0.15);
  const side: P = [face[1], -face[0]];
  const bed = groundAt(site, ...sign);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    boulder(mesh, move(sign, side, Math.cos(a) * 3.2, face, Math.sin(a) * 2.1), bed + 0.1, 0.42, i * 7.7, BOULDER);
  }
  mesh.prism(circle(...sign, 1.9, 14).map(([x, z]): P => move(sign, side, ((x - sign[0]) * side[0] + (z - sign[1]) * side[1]) * 1.55, face, (x - sign[0]) * face[0] + (z - sign[1]) * face[1])), bed, bed + 0.55, HEDGE);
  const diamond = (half: number, out: number, p: Paint): void => {
    const c = move(sign, face, out);
    const [l, r] = [move(c, side, -half), move(c, side, half)];
    const m = bed + 2.75;
    mesh.quad(v(c, m - half), v(r, m), v(c, m + half), v(l, m), p);
    mesh.quad(v(c, m - half), v(l, m), v(c, m + half), v(r, m), p);
  };
  diamond(1.6, 0, TIMBER);
  for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0]] as const) {
    const corner = (k: number, h: number): V3 => v(move(sign, side, [0, h, 0, -h][k]!), bed + 2.75 + [-h, 0, h, 0][k]!);
    mesh.tube([corner(a, 2.05), corner(b, 2.05)], 0.07, 4, TIMBER);
    for (let k = 1; k < 9; k++) {
      const between = (h: number, t: number): V3 => corner(a, h).map((c, i) => mix(c, corner(b, h)[i]!, t)) as V3;
      details.tube([between(1.6, k / 9), between(2.05, (k + (k % 2 ? 0.5 : -0.5)) / 9)], 0.035, 4, TIMBER);
    }
  }
  diamond(1.45, 0.05, WHITE);
  mesh.box(...sign, ...side, 0.2, 0.14, bed, bed + 1.4, TIMBER);
  const words = { ...paint('#d8d6cc'), accent: 'charcoal' } as Paint;
  for (const shift of [-0.012, 0.012]) {
    const p = move(sign, face, 0.06 + shift / 4, side, shift);
    lettering(details, 'ORCHID', ...p, { nx: face[0], nz: face[1] }, bed + 2.74, 0.5, words, 1.95);
    lettering(details, 'GARDEN', ...p, { nx: face[0], nz: face[1] }, bed + 2.22, 0.5, words, 1.95);
  }
  // Strap leaves with sprays of small flowers above them, one colour to a patch.
  for (let i = 0; i < 230; i++) {
    const [a, r] = [i * 2.39996, Math.sqrt((i + 0.5) / 230)];
    const p = move(sign, side, Math.cos(a) * r * 2.8, face, Math.sin(a) * r * 1.75);
    const patch = ORCHIDS[Math.floor(chance(Math.round(Math.cos(a) * r * 2.2) * 7 + Math.round(Math.sin(a) * r * 1.5) * 13 + 3) * ORCHIDS.length)]!;
    const high = bed + 0.8 + 0.75 * chance(i * 1.3) * (1.25 - r * 0.7);
    const lean = chance(i * 2.9) * Math.PI * 2;
    for (let k = 0; k < 3; k++) {
      const t = lean + k * 2.1;
      const [c, n]: [P, P] = [[Math.cos(t), Math.sin(t)], [-Math.sin(t) * 0.035, Math.cos(t) * 0.035]];
      const tip = move(p, c, 0.34);
      details.quad([p[0] - n[0], bed + 0.5, p[1] - n[1]], [p[0] + n[0], bed + 0.5, p[1] + n[1]], v(tip, high - 0.1), v(tip, high - 0.1), LEAF);
      details.quad([p[0] + n[0], bed + 0.5, p[1] + n[1]], [p[0] - n[0], bed + 0.5, p[1] - n[1]], v(tip, high - 0.1), v(tip, high - 0.1), LEAF);
    }
    for (let k = 0; k < 6; k++) {
      const t = lean + k * 2.4;
      const c = v(move(p, [Math.cos(t), Math.sin(t)], 0.05 + 0.02 * k), high + k * 0.055);
      const w = 0.036 + 0.016 * chance(i + k);
      const [x, z] = [Math.cos(t) * w, Math.sin(t) * w];
      details.quad([c[0] - z, c[1] - w, c[2] + x], [c[0] + z, c[1] - w, c[2] - x], [c[0] + z, c[1] + w, c[2] - x], [c[0] - z, c[1] + w, c[2] + x], patch);
    }
  }
}

// ---------------------------------------------------------------- old houses

/** White panels between black timbers, with tall windows. */
function timbered(f: Face, fine: Face, y0: number, y1: number, bay: number, windows = true): void {
  const n = Math.max(1, Math.round(f.length / bay));
  f.flat(0, f.length, y0, y1, 0, WHITE);
  for (const h of [y0, y0 + (y1 - y0) * 0.27, y0 + (y1 - y0) * 0.78, y1 - 0.14]) f.block(0, f.length, h, h + 0.13, 0, 0.05, BLACK);
  for (let k = 0; k <= n; k++) {
    const u = Math.min(f.length - 0.07, Math.max(0.07, (k / n) * f.length));
    f.block(u - 0.07, u + 0.07, y0, y1, 0, 0.05, BLACK);
  }
  for (let k = 0; k < n; k++) {
    const [u0, u1] = [(k / n) * f.length + 0.07, ((k + 1) / n) * f.length - 0.07];
    const c = (u0 + u1) / 2;
    fine.block(c - 0.05, c + 0.05, y0 + (y1 - y0) * 0.78, y1, 0, 0.045, BLACK);
    fine.block(c - 0.05, c + 0.05, y0, y0 + (y1 - y0) * 0.27, 0, 0.045, BLACK);
    if (!windows || k % 2 === 1) continue;
    const [w, low, high] = [Math.min(0.62, (u1 - u0) * 0.4), y0 + (y1 - y0) * 0.3, y0 + (y1 - y0) * 0.77];
    f.flat(c - w, c + w, low, high, 0.02, paint('#5b6a6c'));
    for (const u of [c - w, c, c + w]) fine.block(u - 0.03, u + 0.03, low, high, 0.02, 0.06, WHITE);
    for (const t of [0, 0.33, 0.66, 1]) fine.block(c - w, c + w, mix(low, high, t) - 0.025, mix(low, high, t) + 0.025, 0.02, 0.06, WHITE);
  }
}

/** Atbara stands on an arcade of white arches with dark edges. */
function atbara(site: Site): void {
  const { mesh, details } = site;
  const here = inTile('99_128');
  const y = groundAt(site, ...here([25481, 32890]));
  const [arcade, eave] = [y + 2.7, y + 6.9];
  const mass = (centre: P, u: P, long: number, wide: number, high: number, roof = 1): void => {
    const at = here(centre);
    const ring = rectangle(...at, ...u, long / 2, wide / 2);
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % 4]!;
      const f = new Face(mesh, a, b);
      const bays = Math.max(2, Math.round(f.length / 1.75));
      f.storey(y - 0.2, arcade, { bays, wide: 1.28, low: y + 0.05, high: y + 2.25, deep: 0.35, wall: WHITE, glass: SHADE, arch: true });
      f.block(0, f.length, arcade - 0.1, arcade + 0.1, 0, 0.12, WHITE);
      timbered(f, f.on(details), arcade + 0.1, eave, 1.75);
    });
    hip(mesh, at, u, long + 1.9 * roof, wide + 1.9 * roof, eave, eave + high, TERRACOTTA, TIMBER);
  };
  mass([25481.8, 32893.6], dir(0, 1), 19, 9.8, 3.4);
  mass([25478.4, 32879.6], dir(1, 0), 16.2, 9.7, 3.3);
  mass([25472.8, 32907.4], dir(-1, 1.03), 16, 8.4, 2.9);
  // The square porch where carriages stopped, with a small pointed roof of its own.
  const porch = here([25495.7, 32890]);
  const u = dir(1, -0.2);
  const w: P = [-u[1], u[0]];
  for (const s of [-1, 1]) for (const t of [-1, 1]) mesh.box(...move(porch, u, s * 2.7, w, t * 2.4), ...u, 0.6, 0.6, y - 0.2, y + 3.6, WHITE);
  mesh.prism(rectangle(...porch, ...u, 3, 2.7), y + 3.6, y + 3.95, WHITE, WHITE, true);
  const top = rectangle(...porch, ...u, 2.6, 2.3);
  top.forEach((a, i) => timbered(new Face(mesh, a, top[(i + 1) % 4]!), new Face(details, a, top[(i + 1) % 4]!), y + 3.95, y + 6.4, 1.6));
  hip(mesh, porch, u, 7.2, 6.6, y + 6.4, y + 8.7, TERRACOTTA, TIMBER);
  // A white stair with stepped sides climbs from the lawn to the upper floor.
  const foot = here([25488.8, 32885.8]);
  const [n, way] = [16, dir(1, -0.15)];
  const s: P = [-way[1], way[0]];
  for (let i = 0; i < n; i++) {
    const h = arcade - ((i + 1) / n) * 2.7;
    const c = move(foot, way, i * 0.32);
    mesh.box(...c, ...way, 0.33, 2.2, y - 0.2, Math.max(y, h), WHITE);
    for (const t of [-1, 1]) if (i % 2 === 0) mesh.box(...move(c, way, 0.16, s, t * 1.25), ...way, 0.66, 0.3, y - 0.2, h + 0.95, WHITE);
  }
}

/** Burkill Hall: a planter's house with white posts right up to a wide roof of red tiles. */
function burkillHall(site: Site): void {
  const { mesh, details } = site;
  const at = inTile('100_127')([25815.2, 32735.9]);
  const along = dir(0.966, -0.259);
  const front = dir(-0.259, -0.966);
  const y = groundAt(site, ...at);
  const [upper, eave] = [y + 3.4, y + 6.8];
  mesh.prism(rectangle(...at, ...along, 11.6, 10.4), y - 0.2, y + 0.25, paint('#93604c'), paint('#93604c', 'tiles'));
  const body = rectangle(...at, ...along, 9.6, 7);
  body.forEach((a, i) => {
    const f = new Face(mesh, a, body[(i + 1) % 4]!);
    const fine = f.on(details);
    const bays = Math.round(f.length / 3.2);
    f.storey(y + 0.25, upper, { bays, wide: 1.2, low: y + 0.4, high: y + 2.7, deep: 0.25, wall: WHITE, glass: SHADE, panes: [2, 2] });
    timbered(f, fine, upper, eave, 3.2);
  });
  hip(mesh, at, along, 25.4, 22.6, eave, eave + 5, TERRACOTTA, WHITE, 0.2);
  for (let i = 0; i < 8; i++) {
    const t = -11.2 + i * 3.2;
    for (const s of [-1, 1]) if (Math.abs(t) > 2.6 || s < 0) mesh.tube([v(move(at, along, t, front, s * 10), y + 0.2), v(move(at, along, t, front, s * 10), eave)], 0.17, 6, WHITE);
  }
  // The porch: a lattice arch below, a gallery with striped blinds above.
  const wall = 7;
  const [l, r] = [move(at, along, 2.9, front, 9.6), move(at, along, -2.9, front, 9.6)];
  const f = new Face(mesh, ...(new Face(mesh, l, r).nx * front[0] + new Face(mesh, l, r).nz * front[1] > 0 ? [l, r] : [r, l]) as [P, P]);
  for (const u of [0, f.length]) {
    f.block(u - 0.4, u + 0.4, y, eave, -0.8, 0, WHITE, true);
    mesh.box(...move(f.spot(u), front, -1.4), ...front, 2.6, 0.1, upper - 0.35, upper + 0.05, BLACK, BLACK, true);
  }
  mesh.prism(rectangle(...move(at, front, (wall + 9.5) / 2), ...along, 2.7, 1.3), upper - 0.3, upper, BLACK, TIMBER, true);
  const fine = f.on(details);
  for (let k = 0; k <= 24; k++) fine.block(0.45 + (k / 24) * (f.length - 0.9) - 0.015, 0.45 + (k / 24) * (f.length - 0.9) + 0.015, upper, upper + 1, -0.3, -0.27, BLACK, true);
  f.block(0.4, f.length - 0.4, upper + 1, upper + 1.09, -0.34, -0.24, BLACK, true);
  const stripes = 15;
  for (let k = 0; k < stripes; k++) {
    const [u0, u1] = [0.4 + (k / stripes) * (f.length - 0.8), 0.4 + ((k + 1) / stripes) * (f.length - 0.8)];
    f.block(u0, u1, eave - 1.5, eave - 0.1, -0.32, -0.28, k % 2 ? WHITE : BLACK, true);
  }
  const screen = (u0: number, u1: number, y0: number, y1: number): void => {
    f.block(u0, u1, y0, y1, -0.55, -0.5, IVORY, true);
    for (let u = u0 + 0.15; u < u1 - 0.1; u += 0.28) for (let h = y0 + 0.15; h < y1 - 0.1; h += 0.28) fine.flat(u, u + 0.15, h, h + 0.15, -0.49, SHADE);
  };
  screen(0.4, 1.7, y + 0.25, upper - 0.3);
  screen(f.length - 1.7, f.length - 0.4, y + 0.25, upper - 0.3);
  screen(1.7, f.length - 1.7, y + 2.55, upper - 0.3);
}

/** The porch of Holttum Hall: cream posts under a small gable of red tiles, on the narrow side by the path. */
function holttumPorch(site: Site): void {
  const { mesh, details } = site;
  const box = boundingBox(site.city.outline('102_126', '9e30cda1'));
  const cream = paint('#cfc598');
  const y = groundAt(site, box.cx, box.cz);
  // Out from the end that looks west.
  const way = box.ux < 0 ? 1 : -1;
  const out: P = [box.ux * way, box.uz * way];
  const across: P = [-out[1], out[0]];
  const at = move([box.cx, box.cz], out, box.along + 1.3);
  mesh.box(...at, ...out, 2.8, 3.6, y - 0.2, y + 0.35, IVORY, BRICK);
  for (let k = 0; k < 2; k++) mesh.box(...move(at, out, 1.55 + k * 0.3), ...out, 0.3, 2, y - 0.2, y + 0.23 - k * 0.12, BRICK);
  for (const s of [-1, 1]) {
    for (const d of [1.15, -1.1]) mesh.box(...move(at, out, d, across, s * 1.55), ...out, 0.16, 0.16, y + 0.35, y + 2.7, cream);
    details.box(...move(at, across, s * 1.55), ...out, 2.2, 0.07, y + 1.15, y + 1.23, cream, cream, true);
  }
  const [low, high] = [y + 2.7, y + 3.95];
  const p = (d: number, s: number, h: number): V3 => v(move(at, out, d, across, s), h);
  for (const s of [-1, 1]) mesh.sheet([[p(-1.35, s * 2.1, low), p(1.6, s * 2.1, low)], [p(-1.35, 0, high), p(1.6, 0, high)]], paint('#8f4a3a', 'tiles'), [1, 1], true);
  mesh.sheet([[p(1.4, -1.9, low + 0.05), p(1.4, 1.9, low + 0.05)], [p(1.4, 0, high - 0.08), p(1.4, 0, high - 0.08)]], WHITE, [1, 1], true);
  for (const s of [-1, 1]) details.tube([p(1.62, s * 2.1, low), p(1.62, 0, high)], 0.07, 4, cream);
  mesh.box(...move(at, out, 1.45), ...across, 3.6, 0.12, low - 0.08, low + 0.1, cream, cream, true);
}

// ---------------------------------------------------------------- the formal garden and the ball fountain

function sundial(site: Site): void {
  const { mesh, details } = site;
  const at = inTile('101_126')([26107.4, 32423.6]);
  const y = groundAt(site, ...at);
  mesh.prism(circle(...at, 1.15, 20), y - 0.2, y + 0.14, BRICK, BRICK);
  mesh.prism(circle(...at, 0.75, 16), y + 0.14, y + 0.3, IVORY);
  mesh.turned(...at, [[0.34, y + 0.3], [0.22, y + 0.45], [0.15, y + 0.62], [0.17, y + 0.95], [0.32, y + 1.08], [0.32, y + 1.15], [0.01, y + 1.151]], 14, WHITE);
  const p = move(at, dir(0, 1), 0);
  const n = dir(0, 1);
  details.sheet([[v(move(p, n, -0.18), y + 1.15), v(move(p, n, 0.2), y + 1.15)], [v(move(p, n, -0.18), y + 1.16), v(move(p, n, 0.2), y + 1.42)]], ORANGE, [1, 1], true);
  // Low hedges along both walks, with room to turn in the middle.
  const e = dir(1, 0.1);
  const s = dir(-0.1, 1);
  for (const [u, w, reach] of [[e, s, 17], [s, e, 9]] as const) {
    for (const a of [-1, 1]) for (const b of [-1, 1]) {
      const c = move(at, u, a * (reach + 4.4) / 2, w, b * 1.75);
      mesh.box(...c, ...u, reach - 4.4, 0.75, y - 0.1, y + 0.7, HEDGE);
    }
  }
}

function ballFountain(site: Site): void {
  const { mesh, blockers } = site;
  const at = inTile('102_126')([26195.3, 32394.4]);
  const y = groundAt(site, ...at);
  mesh.turned(...at, [[2.2, y], [2.25, y + 0.12], [1.95, y + 0.14], [1.9, y + 0.02]], 24, paint('#7b7468'));
  for (let i = 0; i < 70; i++) {
    const [a, r] = [i * 2.39996, Math.sqrt((i + 0.5) / 70) * 1.68];
    boulder(mesh, [at[0] + Math.cos(a) * r, at[1] + Math.sin(a) * r], y + 0.1 + (1.68 - r) * 0.16, 0.24 + 0.1 * chance(i), i * 3.3, ROCK);
  }
  mesh.box(...at, 0.9, 0.436, 1.7, 1.3, y + 0.5, y + 0.8, ROCK[1]!);
  ball(mesh, [at[0], y + 1.38, at[1]], [0.62, 0.62, 0.62], paint('#5e3a35'), 0, 20);
  blockers.circles.push([...at, 2.2, y - 1, y + 2]);
}

const hidden = (...ids: string[]): Landmark['corrections'] => Object.fromEntries(ids.map((id) => [id, { hide: true, why: 'The Botanic Gardens are modelled by hand' }]));

export default {
  models: [
    { name: 'Botanic Gardens, Bandstand', tile: '102_127', build: bandstand },
    { name: 'Botanic Gardens, Swan Lake gazebo and swans', tile: '101_125', build: (site) => { gazebo(site); swans(site); } },
    { name: 'Botanic Gardens, Symphony stage', tile: '101_128', build: stage },
    { name: 'Botanic Gardens, Tanglin Gate', tile: '102_125', build: tanglinGate },
    { name: 'Botanic Gardens, gate beside the station', tile: '101_132', build: stationGate },
    { name: 'Botanic Gardens, entrance of the orchid garden', tile: '101_127', build: orchidGarden },
    { name: 'Botanic Gardens, Atbara', tile: '99_128', build: atbara },
    { name: 'Botanic Gardens, Burkill Hall', tile: '100_127', build: burkillHall },
    { name: 'Botanic Gardens, sundial garden', tile: '101_126', build: sundial },
    { name: 'Botanic Gardens, ball fountain', tile: '102_126', build: ballFountain },
    { name: 'Botanic Gardens, porch of Holttum Hall', tile: '102_126', build: holttumPorch },
  ],
  corrections: { ...hidden('d1a8e551', '3b495649', '3357af35', 'a97a0c3d', '36f6c92f', '001325b0') },
} satisfies Landmark;
