/**
 * Where everything at Gardens by the Bay stands. Shared by the app, which draws it,
 * and tools/gardens, which works out what can be ridden on and what stops the bike,
 * so this file must not import three.js.
 *
 * Positions are world metres (x east, z south). Outlines and positions come from
 * OpenStreetMap through Overture. Heights are the published ones where there are any.
 */
import { svy21ToWorld } from '../../world/grid.ts';
import { GARDEN_BEDS } from './planting.ts';

export type Point = [number, number];

const at = (e: number, n: number): Point => {
  const { x, z } = svy21ToWorld(e, n);
  return [x, z];
};

/** Land is flat here, 3 m above the sea. */
export const GROUND = 3;
/** Level of the lakes and the bay. The same as in tools/map/config.py. */
export const WATER = 0.8;
/** How high paving stands above the grass. The same as in surfaces.ts. */
export const PAVING = 0.12;

// ---------------------------------------------------------------- Supertrees

export interface Supertree {
  x: number;
  z: number;
  /** Top of the canopy above the ground. */
  height: number;
  /** Radius of the canopy. */
  reach: number;
  /** Which plants grow on it. */
  garden: 'grove' | 'golden' | 'silver';
  /** The skyway goes round it, so it has a lift. */
  lift?: Point;
}

const tree = (e: number, n: number, height: number, reach: number, garden: Supertree['garden'] = 'grove', lift?: Point): Supertree => {
  const [x, z] = at(e, n);
  return { x, z, height, reach, garden, ...(lift ? { lift } : {}) };
};

const towards = ([ax, az]: Point, [bx, bz]: Point): Point => {
  const l = Math.hypot(bx - ax, bz - az);
  return [(bx - ax) / l, (bz - az) / l];
};
const TALLEST = at(31407.2, 29376.1);
const SOUTH = at(31384.6, 29336.6);
const NORTH = at(31432.7, 29418.5);

export const SUPERTREES: Supertree[] = [
  tree(31407.2, 29376.1, 50, 15.5),
  tree(31432.7, 29418.5, 42, 12, 'grove', towards(NORTH, TALLEST)),
  tree(31384.6, 29336.6, 42, 12, 'grove', towards(SOUTH, TALLEST)),
  tree(31368.9, 29415.3, 40, 10.2),
  tree(31450.8, 29382.6, 39, 9.8),
  tree(31355.1, 29382.4, 38, 9),
  tree(31396.9, 29430.4, 37, 8.6),
  tree(31376.8, 29305.9, 33, 7.6),
  tree(31467.8, 29403.7, 35, 8),
  tree(31429, 29344.8, 36, 7.8),
  tree(31460.8, 29355.1, 34, 7.4),
  tree(31459.3, 29437.2, 31, 7),
  tree(31340, 29643, 27, 8, 'golden'),
  tree(31363, 29647, 26, 7.6, 'golden'),
  tree(31368, 29625, 30, 8.8, 'golden'),
  tree(31599.6, 29441.4, 28, 9.5, 'silver'),
  tree(31630.6, 29435, 30, 10, 'silver'),
  tree(31614.9, 29409.7, 26, 9, 'silver'),
];

/** Radius of the round paved floor under each Supertree. The mapped paths run round its edge. */
export const PLAZAS = [20, 14.4, 14.4, 12, 11.2, 11.1, 13, 9.8, 11.2, 11.2, 10.4, 10.7, 7.1, 7.1, 7.1, 13.3, 13.3, 13.8];

/** Radius of the trunk at a share `t` of the tree's height, up to where the canopy opens. */
export function trunkRadius({ reach, height }: Supertree, t: number): number {
  const waist = 0.72 + reach * 0.13 + height * 0.006;
  const flare = Math.max(0, 1 - t / 0.34) ** 2.2 * 0.85;
  const open = Math.max(0, (t - 0.42) / 0.3) ** 1.8 * 0.55;
  return waist * (1 + flare + open);
}
/** Outer radius of the low planter round the foot of a trunk. It is what stops the bike. */
export const planterRadius = (t: Supertree): number => trunkRadius(t, 0) + 0.75;
export const PLANTER_HEIGHT = 0.5;

/** Way in to a lift: half its width, and how far from the trunk's middle its back wall is. */
export const LIFT = { half: 1.5, back: 1.35, height: 2.9 } as const;

// ------------------------------------------------------------------- Skyway

export const SKYWAY = { y: GROUND + 22, half: 1.15, rail: 1.25, ring: 6.2 } as const;

/** The two trees at its ends. */
export const SKYWAY_ENDS = [SUPERTREES[2]!, SUPERTREES[1]!] as const;

const SKYWAY_LINE = ([
  [31380.0, 29340.7], [31376.6, 29344.6], [31374.4, 29347.4], [31372.6, 29350.4], [31370.9, 29353.7], [31369, 29358.1], [31367.7, 29362.6],
  [31366.8, 29368.3], [31366.6, 29374.9], [31367.0, 29380.9], [31368.5, 29387], [31370.9, 29393.3], [31374.5, 29400.8],
  [31378.7, 29406.9], [31382.9, 29412.3], [31389.2, 29418.1], [31395.5, 29421.7], [31403.1, 29424.2], [31409.6, 29425.1], [31416, 29424.2],
  [31422, 29422.4], [31427.2, 29421.2],
] as [number, number][]).map(([e, n]) => at(e, n));

/** The walkway between the two rings, as evenly spaced points. */
export const SKYWAY_PATH: Point[] = evenly(smooth(SKYWAY_LINE), 1);

/** A curve through all the points. */
export function smooth(points: Point[], parts = 6): Point[] {
  const out: Point[] = [];
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, b, c, d] = [points[Math.max(0, i - 1)]!, points[i]!, points[i + 1]!, points[Math.min(points.length - 1, i + 2)]!];
    for (let k = 0; k < parts; k++) {
      const t = k / parts;
      const mix = (j: 0 | 1): number =>
        0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
      out.push([mix(0), mix(1)]);
    }
  }
  out.push(points.at(-1)!);
  return out;
}

/** Points at even steps of about `step` metres along a line. */
export function evenly(points: Point[], step: number): Point[] {
  const sums = [0];
  for (let i = 1; i < points.length; i++) sums.push(sums[i - 1]! + Math.hypot(points[i]![0] - points[i - 1]![0], points[i]![1] - points[i - 1]![1]));
  const total = sums.at(-1)!;
  const n = Math.max(1, Math.round(total / step));
  let i = 0;
  return Array.from({ length: n + 1 }, (_, k): Point => {
    const want = (total * k) / n;
    while (i + 2 < sums.length && sums[i + 1]! < want) i++;
    const t = (want - sums[i]!) / (sums[i + 1]! - sums[i]!);
    const [a, b] = [points[i]!, points[i + 1]!];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  });
}

/** Unit normals on the left of travel, one for each point. */
export function normals(line: Point[], closed = false): Point[] {
  const n = line.length;
  return line.map((_, i): Point => {
    const a = line[closed ? (i - 1 + n) % n : Math.max(0, i - 1)]!;
    const b = line[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
  });
}

export const circle = (x: number, z: number, r: number, n: number, turn = 0): Point[] =>
  Array.from({ length: n }, (_, i): Point => [x + Math.cos(turn + (i / n) * Math.PI * 2) * r, z + Math.sin(turn + (i / n) * Math.PI * 2) * r]);

export const inside = ([x, z]: Point, ring: Point[]): boolean => {
  let odd = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i]!;
    const [bx, bz] = ring[j]!;
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) odd = !odd;
  }
  return odd;
};

export function toLine([x, z]: Point, line: Point[], closed = false): number {
  let best = Infinity;
  for (let i = 0; i < line.length - (closed ? 0 : 1); i++) {
    const [ax, az] = line[i]!;
    const [bx, bz] = line[(i + 1) % line.length]!;
    const l = (bx - ax) ** 2 + (bz - az) ** 2;
    const t = l ? Math.min(1, Math.max(0, ((x - ax) * (bx - ax) + (z - az) * (bz - az)) / l)) : 0;
    best = Math.min(best, Math.hypot(x - ax - (bx - ax) * t, z - az - (bz - az) * t));
  }
  return best;
}

// ------------------------------------------------------------ Skyway shapes

/** A flat area to ride on. */
export interface Floor {
  y: number;
  /** Triangles, as x, z pairs. */
  triangles: [Point, Point, Point][];
}
/** A railing, drawn and solid. */
export interface Rail {
  a: Point;
  b: Point;
  y: number;
}

const strip = (left: Point[], right: Point[], closed = false): Floor['triangles'] => {
  const out: Floor['triangles'] = [];
  for (let i = 0; i < left.length - (closed ? 0 : 1); i++) {
    const j = (i + 1) % left.length;
    out.push([left[i]!, right[i]!, right[j]!], [left[i]!, right[j]!, left[j]!]);
  }
  return out;
};

const RING_STEPS = 48;

/** The walkway, a ring round each of its two trees, and a landing from each lift. */
export function skyway(): { floor: Floor; rails: Rail[] } {
  const { y, half, ring } = SKYWAY;
  const line = SKYWAY_PATH;
  const n = normals(line);
  const side = (s: number): Point[] => line.map((p, i): Point => [p[0] + n[i]![0] * s * half, p[1] + n[i]![1] * s * half]);
  const [left, right] = [side(1), side(-1)];
  const triangles = strip(left, right);
  const edges: { line: Point[]; closed: boolean; part: number }[] = [{ line: left, closed: false, part: 0 }, { line: right, closed: false, part: 0 }];

  SKYWAY_ENDS.forEach((tree, k) => {
    const outer = circle(tree.x, tree.z, ring + half, RING_STEPS);
    const inner = circle(tree.x, tree.z, ring - half, RING_STEPS);
    triangles.push(...strip(inner, outer, true));
    edges.push({ line: outer, closed: true, part: 1 + k }, { line: inner, closed: true, part: 1 + k });
    const [a, b] = landing(tree);
    const [ux, uz] = tree.lift!;
    const w = LIFT.half;
    const edge = (s: number): Point[] => [a, b].map((p): Point => [p[0] - uz * w * s, p[1] + ux * w * s]);
    triangles.push(...strip(edge(-1), edge(1)));
    edges.push({ line: edge(1), closed: false, part: 3 + k }, { line: edge(-1), closed: false, part: 3 + k });
  });

  // No railing where one part opens into another.
  const within = (p: Point, except: number): boolean => {
    if (except !== 0 && toLine(p, line) < half - 0.02) return true;
    return SKYWAY_ENDS.some((tree, k) => {
      const d = Math.hypot(p[0] - tree.x, p[1] - tree.z);
      if (except !== 1 + k && d > ring - half + 0.02 && d < ring + half - 0.02) return true;
      const [a, b] = landing(tree);
      return except !== 3 + k && toLine(p, [a, b]) < LIFT.half - 0.02;
    });
  };
  const rails: Rail[] = [];
  for (const { line: points, closed, part } of edges) {
    const fine = evenly(closed ? [...points, points[0]!] : points, 0.4);
    let from: Point | null = null;
    let count = 0;
    for (let i = 0; i + 1 < fine.length; i++) {
      const [a, b] = [fine[i]!, fine[i + 1]!];
      const open = within([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], part);
      if (open || count >= 4) {
        if (from) rails.push({ a: from, b: a, y });
        from = null;
        count = 0;
      }
      if (!open) {
        from ??= a;
        count++;
      }
    }
    if (from) rails.push({ a: from, b: fine.at(-1)!, y });
  }
  return { floor: { y, triangles }, rails };
}

/** From the lift doors at the top of a tree to its ring. */
export function landing(tree: Supertree): [Point, Point] {
  const [ux, uz] = tree.lift!;
  const near = trunkRadius(tree, 22 / tree.height) - 0.35;
  const far = SKYWAY.ring - SKYWAY.half + 0.1;
  return [[tree.x + ux * near, tree.z + uz * near], [tree.x + ux * far, tree.z + uz * far]];
}

/** The paved way from the path up to a lift, at ground level. */
export function liftPath(tree: Supertree): [Point, Point] {
  const [ux, uz] = tree.lift!;
  return [[tree.x + ux * LIFT.back, tree.z + uz * LIFT.back], [tree.x + ux * 12.4, tree.z + uz * 12.4]];
}

// ------------------------------------------------------------- Flower beds

/** Top of the stone kerb round a garden bed, above the grass. */
export const BED_KERB = 0.36;

/** Outline of the bed that starts at `i` in GARDEN_BEDS: nearly round, a little uneven. */
export function bedRing(i: number): Point[] {
  const [x, z, r] = [GARDEN_BEDS[i]!, GARDEN_BEDS[i + 1]!, GARDEN_BEDS[i + 2]!];
  return circle(x, z, r, 36).map(([a, b], k): Point => {
    const wave = 0.95 + 0.05 * Math.sin((k / 18) * Math.PI * 2 + i) * Math.cos((k / 36) * Math.PI * 2 + i * 0.7);
    return [x + (a - x) * wave, z + (b - z) * wave];
  });
}

// ------------------------------------------------------------- Glass domes

export interface Dome {
  name: 'flower' | 'cloud';
  /** The outline from one end to the other, along the land side and along the water side. */
  land: Point[];
  water: Point[];
  height: number;
  /** Which rib is the tallest, from 0 at the end by the entrance or the bay to 1 at the low tip. */
  peak: number;
  /** How far the tallest part leans towards the low tip. */
  lean: number;
  /** How far the outline of the low tip reaches round onto the land side, in metres. */
  tip: number;
  /** Steel arches outside the glass. */
  arches: number;
  /** Panes along and across. */
  panes: [number, number];
  tint: string;
  doors: Door[];
  /** Mapped paths that end at the glass where there is no door. No arch may stand on them. */
  paths: Door[];
}

export interface Door {
  /** On the outline, and which way is out. */
  x: number;
  z: number;
  out: Point;
  /** How far the paving outside goes to reach a path. */
  apron: number;
}

export const DOOR = { half: 4.2, height: 4.6, inside: 3.2, outside: 3.6 } as const;

const chain = (points: [number, number][]): Point[] => evenly(smooth(points.map(([e, n]) => at(e, n)), 5), 1.5);

const FLOWER_LAND = chain([
  [31411, 29699], [31414.5, 29685], [31421, 29672.3], [31430, 29657.3], [31443, 29631], [31452, 29621], [31463, 29615], [31482, 29610.5], [31509, 29612],
  [31527, 29616], [31543, 29623], [31555, 29628], [31566, 29634], [31571.5, 29644],
]);
const FLOWER_WATER = chain([
  [31411, 29699], [31413, 29705], [31427, 29710], [31450, 29713], [31472, 29712], [31495, 29708], [31512, 29701], [31527, 29694], [31542, 29683], [31556, 29670],
  [31565, 29658], [31571.5, 29644],
]);
const CLOUD_LAND = chain([
  [31598, 29630], [31592, 29621], [31590, 29611], [31591, 29599], [31595, 29580], [31603, 29563], [31613, 29552], [31626, 29547.5], [31642, 29545], [31662, 29545],
  [31682, 29547], [31691, 29553],
]);
const CLOUD_WATER = chain([
  [31598, 29630], [31608, 29634], [31619, 29635], [31635, 29633], [31652, 29628], [31667, 29619], [31676, 29611], [31684, 29602], [31689, 29592], [31692, 29577],
  [31693, 29564], [31691, 29553],
]);

/** A door on an outline, at the point nearest to a place on the map. */
function door(line: Point[], e: number, n: number, middle: Point, apron: number): Door {
  const p = at(e, n);
  let best = 1;
  line.forEach((q, i) => {
    if (Math.hypot(q[0] - p[0], q[1] - p[1]) < Math.hypot(line[best]![0] - p[0], line[best]![1] - p[1])) best = i;
  });
  const [x, z] = line[best]!;
  let [nx, nz] = normals(line)[best]!;
  if (nx * (x - middle[0]) + nz * (z - middle[1]) < 0) [nx, nz] = [-nx, -nz];
  return { x, z, out: [nx, nz], apron };
}

const FLOWER_MIDDLE = at(31488, 29662);
export const CLOUD_MIDDLE = at(31643, 29590);

export const DOMES: [Dome, Dome] = [
  {
    name: 'flower', land: FLOWER_LAND, water: FLOWER_WATER, height: 38, peak: 0.42, lean: 15, tip: 14, arches: 18, panes: [90, 60], tint: '#2a4543',
    doors: [door(FLOWER_LAND, 31531, 29618, FLOWER_MIDDLE, 11), door(FLOWER_LAND, 31434, 29646, FLOWER_MIDDLE, 9.5)],
    paths: [door(FLOWER_LAND, 31543.5, 29623.3, FLOWER_MIDDLE, 0)],
  },
  {
    name: 'cloud', land: CLOUD_LAND, water: CLOUD_WATER, height: 58, peak: 0.4, lean: 13, tip: 16, arches: 14, panes: [70, 72], tint: '#284346',
    doors: [door(CLOUD_LAND, 31594, 29584, CLOUD_MIDDLE, 12.5), door(CLOUD_WATER, 31668, 29618, CLOUD_MIDDLE, 5)],
    paths: [],
  },
];

const along = (line: Point[], t: number): Point => {
  const k = Math.min(1, Math.max(0, t)) * (line.length - 1);
  const i = Math.min(line.length - 2, Math.floor(k));
  const [a, b] = [line[i]!, line[i + 1]!];
  return [a[0] + (b[0] - a[0]) * (k - i), a[1] + (b[1] - a[1]) * (k - i)];
};

/** A place on the floor of a dome: `u` along its length, `v` from the land side to the water side. */
export function onFloor(dome: Dome, u: number, v: number): Point {
  const [a, b] = [along(dome.land, u), along(dome.water, u)];
  return [a[0] + (b[0] - a[0]) * v, a[1] + (b[1] - a[1]) * v];
}

/**
 * The glass is a fan of arches, like a scallop shell. They start close together at one
 * end of the land side and spread along the water, and each leans a little further over
 * than the last, down to a low tip. `u` counts along the fan and `t` runs along one arch,
 * from the land to the water.
 */
export function archFeet(dome: Dome, u: number): [Point, Point] {
  const [land, water] = [dome.land.length - 1, dome.water.length - 1];
  const tip = dome.tip / 1.5;
  const inland = 1 - (0.42 * u + 0.58 * u ** 5) * (1 - tip / land);
  const s = u ** 1.15 * (water + tip);
  return [along(dome.land, inland), s <= water ? along(dome.water, 1 - s / water) : along(dome.land, (s - water) / land)];
}

/** Height of the arch at `u`. */
export function archHeight(dome: Dome, u: number): number {
  const { peak, height } = dome;
  return height * (u < peak ? Math.sin((Math.PI / 2) * (u / peak)) ** 0.6 : Math.max(0, Math.cos((Math.PI / 2) * ((u - peak) / (1 - peak)))) ** 0.72);
}

/** A point on the glass. Height is above the ground. */
export function onGlass(dome: Dome, u: number, t: number): [number, number, number] {
  const [a, b] = archFeet(dome, u);
  const sin = Math.max(0, Math.sin(t * Math.PI));
  // Steep on the water side, with a longer slope down to the land.
  const s = 0.5 - 0.5 * Math.cos(t * Math.PI) + 0.1 * sin ** 2;
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const lean = dome.lean * Math.sin(Math.PI * u) ** 0.8 * sin ** 1.6;
  const side = leanSide(dome);
  return [
    a[0] + (b[0] - a[0]) * s + (side * (b[1] - a[1]) * lean) / l,
    archHeight(dome, u) * sin ** 0.8,
    a[1] + (b[1] - a[1]) * s - (side * (b[0] - a[0]) * lean) / l,
  ];
}

/** Which side of an arch the low tip is on. */
function leanSide(dome: Dome): 1 | -1 {
  const [a, b] = archFeet(dome, 0.5);
  const tip = archFeet(dome, 1)[0];
  return (b[1] - a[1]) * (tip[0] - a[0]) - (b[0] - a[0]) * (tip[1] - a[1]) > 0 ? 1 : -1;
}

export interface Rib {
  u: number;
  /** Middle of the steel on the ground, at the land and at the water. */
  feet: [Point, Point];
}
export const RIB = { radius: 0.85, off: 1.4 } as const;

/** The white arches outside the glass. The last few run on past its edge. No foot stands in a doorway. */
export function archRibs(dome: Dome): Rib[] {
  const middle = onFloor(dome, 0.5, 0.5);
  const all = [...dome.land, ...[...dome.water].reverse()];
  const foot = (u: number, k: 0 | 1): Point => {
    const e = 0.004;
    const [p, q, r] = [archFeet(dome, u)[k], archFeet(dome, u - e)[k], archFeet(dome, u + e)[k]];
    const l = Math.hypot(r[0] - q[0], r[1] - q[1]);
    let [nx, nz] = [(r[1] - q[1]) / l, -(r[0] - q[0]) / l];
    if (nx * (p[0] - middle[0]) + nz * (p[1] - middle[1]) < 0) [nx, nz] = [-nx, -nz];
    const off = RIB.off + (k ? 5 * Math.max(0, (u - 0.55) / 0.45) ** 1.5 : 0);
    let at: Point = [p[0] + nx * off, p[1] + nz * off];
    for (const { d, want } of [...dome.doors.map((d) => ({ d, want: DOOR.half + 1.4 })), ...dome.paths.map((d) => ({ d, want: 2.6 }))]) {
      const w = (at[0] - d.x) * -d.out[1] + (at[1] - d.z) * d.out[0];
      if (Math.abs(w) < want && Math.hypot(at[0] - d.x, at[1] - d.z) < 12) {
        const move = (w < 0 ? -want : want) - w;
        at = [at[0] - d.out[1] * move, at[1] + d.out[0] * move];
        // Still outside the glass after it has moved along a bend.
        while (inside(at, all) || toLine(at, all, true) < RIB.off - 0.1) at = [at[0] + d.out[0] * 0.2, at[1] + d.out[1] * 0.2];
      }
    }
    return at;
  };
  return Array.from({ length: dome.arches }, (_, i): Rib => {
    const u = 0.05 + (i / (dome.arches - 1)) * 0.83;
    return { u, feet: [foot(u, 0), foot(u, 1)] };
  });
}

// ------------------------------------------------------ Inside the Flower Dome

export type BedKind = 'flowers' | 'baobab' | 'olive' | 'desert' | 'palms' | 'cypress' | 'border';
export interface Bed {
  kind: BedKind;
  ring: Point[];
}
export const KERB = 0.45;

/** An oval bed between two places along the dome and two across it. */
const bed = (kind: BedKind, u0: number, u1: number, v0: number, v1: number): Bed => {
  const ring = Array.from({ length: 36 }, (_, i): Point => {
    const a = (i / 36) * Math.PI * 2;
    const round = (c: number): number => Math.sign(c) * Math.abs(c) ** 0.55;
    return onFloor(DOMES[0], (u0 + u1) / 2 + ((u1 - u0) / 2) * round(Math.cos(a)), (v0 + v1) / 2 + ((v1 - v0) / 2) * round(Math.sin(a)));
  });
  return { kind, ring };
};
const MIDDLE_BEDS: Bed[] = [
  bed('flowers', 0.4, 0.62, 0.3, 0.7),
  bed('desert', 0.16, 0.34, 0.2, 0.44),
  bed('baobab', 0.16, 0.34, 0.56, 0.82),
  bed('olive', 0.4, 0.62, 0.8, 0.93),
  bed('palms', 0.68, 0.84, 0.2, 0.44),
  bed('cypress', 0.68, 0.84, 0.56, 0.82),
  bed('olive', 0.38, 0.6, 0.09, 0.19),
];

/** Long narrow beds just inside the glass, all the way round except at the doors. */
function borders(dome: Dome, taken: Bed[]): Bed[] {
  const out: Bed[] = [];
  const middle = onFloor(dome, 0.5, 0.5);
  const all = [...dome.land, ...[...dome.water].reverse()];
  for (const line of [dome.land, dome.water]) {
    const n = normals(line);
    const within = (i: number, d: number): Point => {
      const [p, [nx, nz]] = [line[i]!, n[i]!];
      const s = nx * (middle[0] - p[0]) + nz * (middle[1] - p[1]) > 0 ? 1 : -1;
      return [p[0] + nx * d * s, p[1] + nz * d * s];
    };
    // Ten metres of bed, then three to ride through.
    for (let a = 5; a + 7 < line.length - 4; a += 9) {
      const steps = Array.from({ length: 8 }, (_, k) => a + k);
      const wide = 3.7 + 0.7 * Math.sin(a);
      const ends = (k: number): number => 0.6 * Math.abs((k / 7) * 2 - 1) ** 5;
      const ring = [...steps.map((i, k) => within(i, 1.2 + ends(k))), ...steps.map((i, k) => within(i, wide - ends(k))).reverse()];
      if (dome.doors.some((d) => ring.some((p) => Math.hypot(p[0] - d.x, p[1] - d.z) < DOOR.half + 3))) continue;
      if (ring.some((p) => !inside(p, all) || taken.some((b) => inside(p, b.ring) || toLine(p, b.ring, true) < 2.4))) continue;
      out.push({ kind: 'border', ring });
    }
  }
  return out;
}
export const BEDS: Bed[] = [...MIDDLE_BEDS, ...borders(DOMES[0], MIDDLE_BEDS)];

// ------------------------------------------------------ Inside the Cloud Forest

/** Cloud Mountain, and the walkway that winds up it. Angles are from east towards south. */
export const MOUNTAIN = {
  height: 33,
  /** The way up: middle radius, half width, turns, and height gained. */
  walk: { radius: 21.5, half: 1.7, turns: 2.95, rise: 33, rail: 1.2 },
  /** Which way the waterfall faces: the main door. */
  fall: Math.atan2(DOMES[1].doors[0]!.z - CLOUD_MIDDLE[1], DOMES[1].doors[0]!.x - CLOUD_MIDDLE[0]),
  pool: { from: 13, to: 18.6, half: 0.62 },
} as const;

/** Radius of the mountain at a height above the ground, before its bumps. */
export const mountainRadius = (h: number): number => {
  const t = Math.min(1, Math.max(0, h / MOUNTAIN.height));
  return 14.8 - 5.8 * t ** 0.8 + 1.3 * Math.sin(t * 9);
};
export const mountainBump = (a: number, h: number): number =>
  1 + 0.05 * Math.sin(a * 3 + h * 0.16) + 0.035 * Math.sin(a * 7 - h * 0.31) + 0.02 * Math.sin(a * 13 + h * 0.6);

/** Middle of the walkway at `t` from the bottom (0) to the top (1), with its height above the sea. */
export function onWalk(t: number): { x: number; y: number; z: number; a: number } {
  const { radius, turns, rise } = MOUNTAIN.walk;
  // It starts behind the waterfall, across from the main door.
  const a = MOUNTAIN.fall + Math.PI * 0.8 + t * turns * Math.PI * 2;
  // Level for a moment at both ends.
  const e = 0.012;
  const climb = t < e ? 0 : t > 1 - e ? 1 : (t - e) / (1 - 2 * e);
  return { x: CLOUD_MIDDLE[0] + Math.cos(a) * radius, y: GROUND + PAVING + climb * rise, z: CLOUD_MIDDLE[1] + Math.sin(a) * radius, a };
}
export const WALK_STEPS = 396;

/** The lookout on top of the mountain and the bridge that joins it to the walkway. */
export const SUMMIT = { radius: 8.6, garden: 4.6, y: GROUND + PAVING + MOUNTAIN.walk.rise } as const;
