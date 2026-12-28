/**
 * Writes the `tunnels` tiles: passages under a hill, with their floor, walls and lamps. Unlike other tiles they hold
 * real heights, because the hill has to pass over them (see "Hills" in docs/interfaces.md).
 *
 *     node tools/tunnels/build.ts
 */
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { sampleGround } from '../../src/world/ground.ts';
import { raise } from '../../src/world/hills.ts';
import { surfaceId } from '../../src/world/surfaces.ts';
import { TILE_VERSION, packTile, unpackTile, type LayerIndex, type TileInput } from '../../src/world/tilefile.ts';
import { CROWN, DEEP, DOORS, FRONT, HALF, OPENING, ROOM, SPRING, STRAIGHT, TILE, local, spot, type P } from './labrador.ts';

type V3 = [number, number, number];
type Colour = [number, number, number];
/** Metres into the hill, height, metres along the wall. */
type Spot = V3;

const ROOT = join(import.meta.dirname, '../..');
const OUT = join(ROOT, 'public/tiles/tunnels');
const id = `${TILE[0]}_${TILE[1]}`;

const colour = (hex: string): Colour => [1, 3, 5].map((i) => {
  const v = parseInt(hex.slice(i, i + 2), 16) / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}) as Colour;
/** Old whitewash, dark with damp near the floor. */
const LIME = colour('#b9b29c');
const DAMP = colour('#6f7060');
const FLOOR = colour('#77736a');
const EDGE = colour('#57564e');
const TIMBER = colour('#6d5133');
/** The doors, folded back. */
const STEEL = colour('#56604f');
const IRON = colour('#3a3935');
const GLASS = colour('#ffe2ad');

// --- The way through ------------------------------------------------------------

const land = (await raise(await unpackTile(new Uint8Array(await readFile(join(ROOT, `public/tiles/ground/${id}.tile`))).buffer))).ground!;
const hillAt = (into: number, along: number): number => {
  const [x, z] = local(spot(into, along));
  return sampleGround(land, x, z)!.height;
};

const [first, second] = DOORS;
const radius = (second.along - first.along) / 2;
const middle = (first.along + second.along) / 2;
const LONG = STRAIGHT * 2 + Math.PI * radius;
/** Where the ground meets each door, a little under the paving. */
const SILLS = [hillAt(-0.1, first.along), hillAt(-0.1, second.along)] as const;
/** Metres of slope down from the first door, and up to the second, which stands higher. */
const SLOPES = [10.5, 17] as const;

const smooth = (t: number): number => { const v = Math.min(1, Math.max(0, t)); return v + (Math.sin(v * 2 * Math.PI) / (2 * Math.PI)) * -0.35; };
/** The middle of the passage `d` metres from the first door: where it is, which way it goes, and the height of its floor. */
function way(d: number): { at: P; to: P; floor: number } {
  const floor = Math.max(DEEP, d < LONG / 2 ? DEEP + (SILLS[0] - DEEP) * (1 - smooth(d / SLOPES[0])) : DEEP + (SILLS[1] - DEEP) * (1 - smooth((LONG - d) / SLOPES[1])));
  if (d <= STRAIGHT) return { at: [d, first.along], to: [1, 0], floor };
  if (d >= LONG - STRAIGHT) return { at: [LONG - d, second.along], to: [-1, 0], floor };
  const turn = (d - STRAIGHT) / radius;
  return { at: [STRAIGHT + Math.sin(turn) * radius, middle - Math.cos(turn) * radius], to: [Math.cos(turn), Math.sin(turn)], floor };
}
/** A place beside the way: `right` as one rides from the first door to the second, which is towards larger `along` at first. */
const beside = (d: number, right: number, up: number): Spot => {
  const { at, to, floor } = way(d);
  return [at[0] - to[1] * right, floor + up, at[1] + to[0] * right];
};

// --- Drawing ----------------------------------------------------------------------

/** Lamps in cages at the top of the wall on the right, by how far they are from the first door. */
const LAMPS = [5.5, 12.5, 19.5, 26.5, 33.5, 40.5];
const LAMP_UP = 1.95;
const lamps: Spot[] = [...LAMPS.map((d) => beside(d, HALF - 0.16, LAMP_UP)), [(ROOM.into[0] + ROOM.into[1]) / 2, DEEP + ROOM.high - 0.12, ROOM.along[0] + 1]];
const roomLamp = lamps.length - 1;

class Sheet {
  position: number[] = [];
  color: number[] = [];
  /** How much lamp light falls there, and how much of the day reaches it. */
  uv: number[] = [];
  index: number[] = [];

  /** Corners go round the shape. It is seen from the side that `from` lies on. `shine` is for lamps themselves, `round` the way each corner of a curved wall faces. */
  face(corners: Spot[], from: Spot, paint: Colour | Colour[], near: readonly number[], shine = 0, round?: V3[]): void {
    const [a, b, c] = corners as [Spot, Spot, Spot];
    let n: V3 = cross(minus(b, a), minus(c, a));
    const flip = dot(n, minus(from, a)) < 0;
    const long = Math.hypot(...n) || 1;
    n = n.map((v) => (flip ? -v : v) / long) as V3;
    const start = this.position.length / 3;
    corners.forEach((p, k) => {
      const [x, z] = local(spot(p[0], p[2]));
      this.position.push(x, p[1], z);
      this.color.push(...(Array.isArray(paint[0]) ? (paint as Colour[])[k]! : (paint as Colour)));
      this.uv.push(shine || lit(p, round?.[k] ?? n, near), daylight(p));
    });
    // `into`, up and `along` are left-handed in the tile, as x, up and z are not.
    const away = MIRRORED ? !flip : flip;
    for (let k = 2; k < corners.length; k++) this.index.push(start, start + (away ? k : k - 1), start + (away ? k - 1 : k));
  }

  box(low: Spot, high: Spot, paint: Colour, near: readonly number[], shine = 0): void {
    const m = low.map((v, k) => (v + high[k]!) / 2) as Spot;
    for (const k of [0, 1, 2]) for (const side of [low, high]) {
      const [u, v] = [(k + 1) % 3, (k + 2) % 3];
      const corner = (a: Spot, b: Spot): Spot => { const p = [0, 0, 0] as Spot; p[k] = side[k]!; p[u] = a[u]!; p[v] = b[v]!; return p; };
      const from = m.slice() as Spot;
      from[k] = side[k]! + (side === high ? 1 : -1);
      this.face([corner(low, low), corner(high, low), corner(high, high), corner(low, high)], from, paint, near, shine);
    }
  }
}
const minus = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const MIRRORED = (() => {
  const [o, a, b] = [local(spot(0, 0)), local(spot(1, 0)), local(spot(0, 1))];
  // x, up, z is right-handed. So is into, up, along if turning from `into` to `along` goes the way x turns to z.
  return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]) < 0;
})();

/** Light of these lamps on a surface. Some comes off the walls, so that nothing is black. */
function lit(p: Spot, n: V3, near: readonly number[]): number {
  let sum = 0;
  for (const i of near) {
    const to = minus(lamps[i]!, p);
    const away = Math.hypot(...to);
    const facing = Math.max(0, dot(n, to) / (away || 1));
    sum += (0.22 + facing) / (0.35 + away * away * 0.55);
  }
  return Math.min(1, sum);
}
/** Daylight gets no further in than some metres from the doors. */
const daylight = ([s]: Spot): number => (s <= 0 ? 1 : 0.04 + 0.7 * Math.exp(-s / 1.9));
/** The lamps that shine on a stretch of the way. */
const around = (d: number): number[] => LAMPS.flatMap((at, i) => (Math.abs(at - d) < 9 ? [i] : []));

const lining = new Sheet();
const floor = new Sheet();
const walls: number[] = [];
const lids: { points: P[]; bottom: number; top: number }[] = [];
/** Corners as rings want them, clockwise on a map. */
const turned = (points: P[]): P[] => {
  const area = points.reduce((sum, [x, z], i) => { const [u, v] = points[(i + 1) % points.length]!; return sum + x * v - u * z; }, 0);
  return area > 0 ? points : points.toReversed();
};
const stop = (a: P, b: P, bottom: number, top: number): void => void walls.push(...local(spot(...a)), ...local(spot(...b)), bottom, top);

/** From the floor on the right, over the top, to the floor on the left: how far right, how high, and its paint. */
const ARCH = 10;
const PROFILE: [number, number, Colour][] = [
  [HALF, 0, DAMP], [HALF, 0.5, DAMP], [HALF, 1.05, LIME], [HALF, SPRING, LIME],
  ...Array.from({ length: ARCH - 1 }, (_, i): [number, number, Colour] => {
    const a = ((i + 1) / ARCH) * Math.PI;
    return [Math.cos(a) * HALF, SPRING + Math.sin(a) * (CROWN - SPRING), LIME];
  }),
  [-HALF, SPRING, LIME], [-HALF, 1.05, LIME], [-HALF, 0.5, DAMP], [-HALF, 0, DAMP],
];
/** Which way the wall faces at a corner of the profile. */
const facing = (d: number, corner: number): V3 => {
  const { to } = way(d);
  const turn = Math.min(1, Math.max(0, (corner - 3) / ARCH)) * Math.PI;
  return [to[1] * Math.cos(turn), -Math.sin(turn), -to[0] * Math.cos(turn)];
};
const LANES = [-HALF, -0.95, -0.35, 0.35, 0.95, HALF];

const inner = [FRONT, ROOM.door[0], ROOM.door[1], STRAIGHT, LONG - STRAIGHT, LONG - FRONT];
const steps: number[] = [];
inner.slice(1).forEach((to, i) => {
  const from = inner[i]!;
  const n = Math.max(1, Math.round((to - from) / 0.65));
  for (let k = 0; k < n; k++) steps.push(from + ((to - from) * k) / n);
});
steps.push(LONG - FRONT);

steps.slice(1).forEach((b, i) => {
  const a = steps[i]!;
  const near = around((a + b) / 2);
  const eye = beside((a + b) / 2, 0, 1.2);
  const doorway = a >= ROOM.door[0] - 1e-6 && b <= ROOM.door[1] + 1e-6;
  PROFILE.slice(1).forEach((q, k) => {
    const p = PROFILE[k]!;
    // The doorway of the room is on the left as one rides in, up to where the arch begins.
    if (doorway && p[0] === -HALF && q[0] === -HALF) return;
    lining.face([beside(a, p[0], p[1]), beside(b, p[0], p[1]), beside(b, q[0], q[1]), beside(a, q[0], q[1])], eye, [p[2], p[2], q[2], q[2]], near, 0, [facing(a, k), facing(b, k), facing(b, k + 1), facing(a, k + 1)]);
  });
  LANES.slice(1).forEach((r, k) => {
    const l = LANES[k]!;
    const paint = (v: number): Colour => (Math.abs(v) > 0.9 ? EDGE : FLOOR);
    floor.face([beside(a, l, 0), beside(b, l, 0), beside(b, r, 0), beside(a, r, 0)], eye, [paint(l), paint(l), paint(r), paint(r)], near);
  });
  for (const side of [-1, 1]) {
    if (doorway && side < 0) continue;
    const [p, q] = [beside(a, side * HALF, 0), beside(b, side * HALF, 0)];
    stop([p[0], p[2]], [q[0], q[2]], Math.min(p[1], q[1]) - 0.5, Math.min(p[1], q[1]) + CROWN);
  }
  // The arch, in short pieces, so that the camera behind the bike stays under it.
  const low = Math.min(way(a).floor, way(b).floor);
  const points = [beside(a, -HALF, 0), beside(b, -HALF, 0), beside(b, HALF, 0), beside(a, HALF, 0)].map(([s, , o]) => local(spot(s, o)));
  lids.push({ points: turned(points), bottom: low + 2.15, top: low + CROWN });
});

// Inside each door: the back of the wall, round the doorway, and the floor below it.
for (const [k, door] of DOORS.entries()) {
  const d = k ? LONG - FRONT : FRONT;
  const { floor: base } = way(d);
  const near = around(d);
  const half = door.wide / 2;
  const top = SILLS[k]! + door.high - base;
  const eye: Spot = [3, base + 1, door.along];
  const at = (right: number, up: number): Spot => [FRONT, base + up, door.along + right];
  for (const s of [-1, 1]) {
    lining.face([at(s * half, 0), at(s * HALF, 0), at(s * HALF, SPRING), at(s * half, SPRING)], eye, [DAMP, DAMP, LIME, LIME], near);
    stop([0.1, door.along + s * half], [0.1, door.along + s * (HALF + 0.3)], base - 0.5, base + 4);
  }
  // Above the doorway, up to the arch, in strips that end where the doorway does.
  const arch = (right: number): number => SPRING + Math.sqrt(Math.max(0, 1 - (right / HALF) ** 2)) * (CROWN - SPRING);
  const cuts = [...PROFILE.filter(([right]) => Math.abs(right) > half + 0.01).map(([right]) => right), half, half / 2, 0, -half / 2, -half].sort((a, b) => b - a).filter((v, i, all) => v !== all[i - 1]);
  for (let i = 1; i < cuts.length; i++) {
    const [l, r] = [cuts[i - 1]!, cuts[i]!];
    const from = Math.abs(l + r) / 2 < half ? top : SPRING;
    lining.face([at(l, from), at(r, from), at(r, Math.max(from, arch(r))), at(l, Math.max(from, arch(l)))], eye, LIME, near);
  }
  // Its one leaf, swung in until it touches the wall.
  const left = k ? 1 : -1;
  const [h, e]: [P, P] = [[FRONT + 0.03, door.along + left * (half + 0.02)], [FRONT + 1.42, door.along + left * (HALF - 0.05)]];
  const leaf = (c: P, up: number): Spot => [c[0], base + up, c[1]];
  const across = [h, e, e, h].map((c, i) => leaf(c, i < 2 ? 0.03 : door.high - 0.05));
  lining.face(across, eye, STEEL, near);
  lining.face(across, [0, base + 1, door.along + left * 2], STEEL, near);
  stop(h, e, base - 0.5, base + door.high);
  const [near0, far0] = [SILLS[k]!, base];
  // A sill that starts on the ground, which leans, and ends level at the doorway.
  const sill = (s: number, right: number): Spot => {
    const t = 1 + s / 0.9;
    return [s, (hillAt(s - 0.001, door.along + right) + 0.015) * (1 - t) + (near0 + 0.04) * t, door.along + right];
  };
  for (const s of [-0.9, -0.6, -0.3]) for (const r of [-half, 0]) {
    floor.face([sill(s, r), sill(s + 0.3, r), sill(s + 0.3, r + half), sill(s, r + half)], [s, 40, door.along], FLOOR, near);
  }
  floor.face([[0, near0 + 0.04, door.along - half], [FRONT, far0, door.along - half], [FRONT, far0, door.along + half], [0, near0 + 0.04, door.along + half]], eye, FLOOR, near);
}

// The room, behind bars. What was in it is not known, so it holds plain crates.
{
  const [s0, s1] = ROOM.into;
  const [o0, o1] = ROOM.along;
  const [d0, d1] = ROOM.door;
  const [y0, y1] = [DEEP, DEEP + ROOM.high];
  const wall = first.along - HALF;
  const eye: Spot = [(s0 + s1) / 2, y0 + 1.1, (o0 + o1) / 2];
  const near = [roomLamp];
  const sheet = (corners: Spot[], paint: Colour | Colour[], where = lining): void => where.face(corners, eye, paint, near);
  const upright = [DAMP, DAMP, LIME, LIME];
  sheet([[s0, y0, o0], [s1, y0, o0], [s1, y1, o0], [s0, y1, o0]], upright);
  for (const s of [s0, s1]) sheet([[s, y0, o0], [s, y0, o1], [s, y1, o1], [s, y1, o0]], upright);
  for (const [a, b] of [[s0, d0], [d1, s1]] as const) sheet([[a, y0, o1], [b, y0, o1], [b, y1, o1], [a, y1, o1]], upright);
  sheet([[d0, y0 + SPRING, o1], [d1, y0 + SPRING, o1], [d1, y1, o1], [d0, y1, o1]], LIME);
  sheet([[s0, y1, o0], [s1, y1, o0], [s1, y1, o1], [s0, y1, o1]], LIME);
  sheet([[s0, y0, o0], [s1, y0, o0], [s1, y0, o1], [s0, y0, o1]], FLOOR, floor);
  const inDoor: Spot = [(d0 + d1) / 2, y0 + 1, (o1 + wall) / 2];
  for (const s of [d0, d1]) lining.face([[s, y0, o1], [s, y0, wall], [s, y0 + SPRING, wall], [s, y0 + SPRING, o1]], inDoor, upright, near);
  lining.face([[d0, y0 + SPRING, o1], [d1, y0 + SPRING, o1], [d1, y0 + SPRING, wall], [d0, y0 + SPRING, wall]], inDoor, LIME, near);
  floor.face([[d0, y0, o1], [d1, y0, o1], [d1, y0, wall], [d0, y0, wall]], inDoor, FLOOR, near);
  for (let i = 0; i <= 8; i++) {
    const s = d0 + 0.04 + ((d1 - d0 - 0.08) * i) / 8;
    lining.box([s - 0.012, y0, o1 + 0.06], [s + 0.012, y0 + SPRING, o1 + 0.084], IRON, around(d0));
  }
  for (const h of [0.25, 1.4]) lining.box([d0, y0 + h, o1 + 0.05], [d1, y0 + h + 0.05, o1 + 0.094], IRON, around(d0));
  for (const [s, o, w, d, h, y] of [[11.45, -1.7, 0.8, 0.5, 0.45, 0], [12.4, -1.72, 0.8, 0.5, 0.45, 0], [11.5, -1.7, 0.75, 0.48, 0.4, 0.45], [13.35, -1.5, 0.5, 0.8, 0.45, 0]] as const) {
    lining.box([s - w / 2 + 0.05, y0 + y, o - d / 2], [s + w / 2 + 0.05, y0 + y + h, o + d / 2], TIMBER, near);
  }
  stop([d0 - 0.1, wall], [d1 + 0.1, wall], y0 - 0.5, y0 + ROOM.high);
}

// Lamps, and the pipe that feeds them.
for (const [i, [s, y, o]] of lamps.entries()) {
  lining.box([s - 0.1, y - 0.07, o - 0.1], [s + 0.1, y + 0.05, o + 0.1], GLASS, [], 6);
  if (i !== roomLamp) lining.box([s - 0.13, y + 0.05, o - 0.13], [s + 0.13, y + 0.08, o + 0.13], IRON, []);
}
steps.slice(1).forEach((b, i) => {
  const a = steps[i]!;
  const [r, h, w] = [HALF - 0.04, LAMP_UP - 0.24, 0.035];
  lining.face([beside(a, r, h), beside(b, r, h), beside(b, r, h + w), beside(a, r, h + w)], beside((a + b) / 2, 0, 1.2), IRON, around(a));
});

// A sheet just under the hill, facing down. Nobody sees it, but it keeps the sun and the sky out of the passage.
{
  const [grid, from, to] = [2, OPENING.into[1] + 0.2, STRAIGHT + radius + HALF + 7];
  const across = Array.from({ length: 12 }, (_, i) => -8.5 + i * grid);
  const lid = (s: number, o: number): Spot => [s, hillAt(s, o) - 0.12, o];
  for (let s = from; s < to; s += grid) for (const o of across) {
    const corners = [lid(s, o), lid(s + grid, o), lid(s + grid, o + grid), lid(s, o + grid)];
    for (const three of [[0, 1, 2], [0, 2, 3]]) lining.face(three.map((k) => corners[k]!), [s, 0, o], IRON, []);
  }
}

// --- Checks ------------------------------------------------------------------------

let cover = Infinity;
let steepest = 0;
for (let d = 0; d <= LONG; d += 0.1) {
  const { at } = way(d);
  steepest = Math.max(steepest, Math.abs(way(d + 0.1).floor - way(d).floor) / 0.1);
  if (at[0] < OPENING.into[1]) continue;
  for (const [right, up] of PROFILE) {
    const p = beside(d, right, up);
    cover = Math.min(cover, hillAt(p[0], p[2]) - p[1]);
  }
}
if (cover < 0.15) throw new Error(`The hill is only ${cover.toFixed(2)} m above the passage`);
for (const [s, o] of [[0.05, 0.15], [6.6, 7.25]] as const) local(spot(s, o)).forEach((v) => { if (v < 0 || v > 256) throw new Error('The tunnel leaves its tile'); });

const mesh = (material: string, s: Sheet) => ({
  material, position: { values: s.position, type: 'i16', scale: 1 / 100 } as const, color: { values: s.color, type: 'u8', scale: 1 / 255 } as const,
  uv: { values: s.uv, type: 'u16', scale: 1 / 1000 } as const, index: new Uint16Array(s.index),
});
const tile: TileInput = {
  layer: 'tunnels', tx: TILE[0], ty: TILE[1],
  meshes: [mesh('tunnel', lining), mesh('tunnel-floor', floor)],
  decks: [{ surface: surfaceId('footpath'), position: new Float32Array(floor.position), index: new Uint16Array(floor.index) }],
  blockers: {
    walls: new Float32Array(walls), points: new Float32Array(lids.flatMap((l) => l.points.flat())),
    starts: new Uint16Array(lids.map((_, i) => i * 4)), heights: new Float32Array(lids.flatMap((l) => [l.bottom, l.top])),
  },
};
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
const bytes = await packTile(tile);
await writeFile(join(OUT, `${id}.tile`), bytes);
const { attribution } = JSON.parse(await readFile(join(ROOT, 'public/tiles/ground/index.json'), 'utf8')) as LayerIndex;
const index: LayerIndex = { layer: 'tunnels', version: TILE_VERSION, tiles: [id], attribution };
await writeFile(join(OUT, 'index.json'), `${JSON.stringify(index)}\n`);
console.log(`${LONG.toFixed(1)} m long, ${(lining.index.length + floor.index.length) / 3} triangles, ${(bytes.length / 1024).toFixed(0)} KB`);
console.log(`doors at ${SILLS.map((v) => v.toFixed(2)).join(' and ')} m, steepest ${(steepest * 100).toFixed(0)}%, at least ${cover.toFixed(2)} m of earth above`);
