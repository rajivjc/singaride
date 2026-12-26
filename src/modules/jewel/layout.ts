/**
 * Where everything in Jewel stands. Shared by the app, which draws it, and tools/jewel,
 * which works out what can be ridden on and what stops the bike, so this file must not
 * import three.js.
 *
 * Positions are world metres (x east, z south). The outline, the waterfall, the Skytrain
 * and the doors come from OpenStreetMap through Overture. The building is 37 m tall and
 * has five floors above the ground. Heights in between are worked out from those.
 */
import { svy21ToWorld } from '../../world/grid.ts';
import { GROUND, PAVING, type Point } from '../gardens/layout.ts';

export { GROUND, PAVING, type Point };

const at = (e: number, n: number): Point => {
  const { x, z } = svy21ToWorld(e, n);
  return [x, z];
};

/** The middle of the building. */
export const MIDDLE = at(45410, 38032);
/** Half its length and width. */
export const HALF = [102, 76] as const;
const TURN = (25.2 * Math.PI) / 180;
const [COS, SIN] = [Math.cos(TURN), Math.sin(TURN)];

/** From metres along the building (towards Terminal 2) and across it (towards the control tower) to the world. */
export const place = (along: number, across: number): Point => [MIDDLE[0] + along * COS - across * SIN, MIDDLE[1] + along * SIN + across * COS];
/** The other way round. */
export const locate = ([x, z]: Point): Point => {
  const [dx, dz] = [x - MIDDLE[0], z - MIDDLE[1]];
  return [dx * COS + dz * SIN, -dx * SIN + dz * COS];
};

export type Oval = readonly [number, number];
/** A point on an oval about the middle. `a` is not quite the angle: it counts as in x = cos a, y = sin a. */
export const onOval = ([length, width]: Oval, a: number): Point => place(Math.cos(a) * length, Math.sin(a) * width);
/** How far out a point is: 1 on the oval, less inside. */
export const share = ([length, width]: Oval, p: Point): number => {
  const [u, v] = locate(p);
  return Math.hypot(u / length, v / width);
};

export const FLOOR = GROUND + PAVING;
/** Floors above the ground. The highest is the park under the roof. */
export const LEVELS = [0, 6.2, 11.8, 17.4, 23] as const;
export const SLAB = 0.55;

/** The garden, the walk round it, and the shops along that walk. */
export const GARDEN: Oval = [74, 49];
export const SHOPS: Oval = [85.5, 60.5];
/** Outer edge of the floors, just inside the glass. */
export const EDGE: Oval = [98.6, 72.6];

// ---------------------------------------------------------------- The roof

/** The hole in the roof that the water falls through. It is not in the middle, so that the train has room. */
export const OCULUS = { at: at(45404.4, 38021.3), radius: 6 } as const;

/**
 * The glass from the hole to the ground, like a ring-shaped cushion. Each entry is the share
 * of the way out from the hole, and the height above the ground.
 */
const PROFILE: [number, number][] = [
  [0, 26.6], [0.03, 28.6], [0.1, 32.6], [0.2, 35.6], [0.32, 36.9], [0.43, 37], [0.55, 36.4], [0.67, 34.6], [0.78, 31.4], [0.87, 27.1], [0.94, 21.4], [0.98, 15], [1, 8.4], [0.995, 3.5], [0.985, 0],
];

/** `t` runs along the curve from the hole to the ground. Heights are above the ground. */
export function onProfile(t: number): [number, number] {
  const k = Math.min(PROFILE.length - 1.000001, Math.max(0, t) * (PROFILE.length - 1));
  const i = Math.floor(k);
  const f = k - i;
  const p = [PROFILE[Math.max(0, i - 1)]!, PROFILE[i]!, PROFILE[i + 1]!, PROFILE[Math.min(PROFILE.length - 1, i + 2)]!];
  const mix = (j: 0 | 1): number =>
    0.5 * (2 * p[1]![j] + (p[2]![j] - p[0]![j]) * f + (2 * p[0]![j] - 5 * p[1]![j] + 4 * p[2]![j] - p[3]![j]) * f * f + (3 * p[1]![j] - p[0]![j] - 3 * p[2]![j] + p[3]![j]) * f ** 3);
  return [mix(0), mix(1)];
}

/** A point on the glass: x, height above the sea, z. */
export function onGlass(a: number, t: number): [number, number, number] {
  const [out, h] = onProfile(t);
  const far = onOval(HALF, a);
  const [ox, oz] = OCULUS.at;
  const [dx, dz] = [far[0] - ox, far[1] - oz];
  const l = Math.hypot(dx, dz);
  const reach = OCULUS.radius + (l - OCULUS.radius) * out;
  return [ox + (dx / l) * reach, GROUND + h, oz + (dz / l) * reach];
}

/** Height of the glass over a place, above the ground. */
export function roofOver(p: Point): number {
  const [ox, oz] = OCULUS.at;
  const d = Math.hypot(p[0] - ox, p[1] - oz);
  if (d <= OCULUS.radius) return PROFILE[0]![1];
  // The outline seen from the hole in this direction.
  let [near, far] = [d, d + 220];
  if (share(HALF, p) >= 1) return 0;
  for (let i = 0; i < 24; i++) {
    const mid = (near + far) / 2;
    if (share(HALF, [ox + ((p[0] - ox) * mid) / d, oz + ((p[1] - oz) * mid) / d]) < 1) near = mid;
    else far = mid;
  }
  const out = (d - OCULUS.radius) / (near - OCULUS.radius);
  let [lo, hi] = [0, 12 / 14];
  for (let i = 0; i < 24; i++) {
    const mid = (lo + hi) / 2;
    if (onProfile(mid)[0] < out) lo = mid;
    else hi = mid;
  }
  return onProfile(lo)[1];
}

// --------------------------------------------------------------- Ways in

export interface Door {
  name: string;
  x: number;
  z: number;
  /** Which way is out. */
  out: Point;
  /** Straight out of the glass, whatever way the door faces. */
  square: Point;
  /** Its place round the ovals. */
  a: number;
}
export const DOOR = { half: 5.5, height: 5, porch: 5 } as const;

/** A door faces straight out of the glass, unless `way` says otherwise, in metres along and across the building. */
const door = (name: string, e: number, n: number, way?: Point): Door => {
  const [u, v] = locate(at(e, n));
  const a = Math.atan2(v / HALF[1], u / HALF[0]);
  const [x, z] = onOval(HALF, a);
  const l = Math.hypot(Math.cos(a) / HALF[0], Math.sin(a) / HALF[1]);
  const turned = ([nu, nv]: Point): Point => [nu * COS - nv * SIN, nu * SIN + nv * COS];
  const square: Point = [Math.cos(a) / HALF[0] / l, Math.sin(a) / HALF[1] / l];
  return { name, x, z, out: turned(way ?? square), square: turned(square), a };
};

/** Towards the control tower, Terminal 2, Terminal 1 and Terminal 3. The path to the last one climbs to its bridge right behind the door. */
export const DOORS: Door[] = [door('south', 45431.7, 37952), door('east', 45476, 37962), door('north', 45433, 38105), door('west', 45311, 38034, [-0.965, 0.262])];

/**
 * Over the doors towards Terminal 2 and Terminal 3 the roof opens in a great arch, with an upright
 * wall of clear glass in it. The link bridges go through these walls.
 */
export const ARCH = { half: 16, height: 21, out: 1.6 } as const;
export const ARCHES = DOORS.filter((d) => d.name === 'east' || d.name === 'west');
/** A point on the glass wall in an arch: metres to one side, height above the ground, metres back from it. */
export const inArch = (d: Door, side: number, h: number, back = 0): [number, number, number] => {
  const [nx, nz] = d.square;
  return [d.x + nx * (ARCH.out - back) - nz * side, GROUND + h, d.z + nz * (ARCH.out - back) + nx * side];
};

/** Whether a place round the building is in front of a door, `room` metres to each side of its middle. */
export const atDoor = ([x, z]: Point, room = 0): boolean => DOORS.some((d) => {
  const [dx, dz] = [x - d.x, z - d.z];
  const along = dx * d.out[0] + dz * d.out[1];
  return Math.abs(-dx * d.out[1] + dz * d.out[0]) < DOOR.half + room && along < 12 && along > -40;
});

/** A point near a door: metres out from the glass, and metres to one side. */
export const byDoor = (d: Door, out: number, side: number): Point => [d.x + d.out[0] * out - d.out[1] * side, d.z + d.out[1] * out + d.out[0] * side];

// ---------------------------------------------------------------- The train

/** The Skytrain runs straight through, over the garden. */
export const TRACK = { across: -6.4, half: 2.4, top: 14.6, deep: 1.5 } as const;
/** Two pairs of round piers carry it over the garden floor. */
export const PIERS: Point[] = [-22, 22].map((u) => place(u, -6.4));
export const PIER = 0.6;

// ------------------------------------------------------------ The waterfall

export const POOL = { at: OCULUS.at, radius: 10.8, kerb: 1, walk: 6 } as const;

// ------------------------------------------------------------ The hillsides

/**
 * At each end of the garden a planted hillside climbs in steps. A path zigzags up it: every
 * step is one length of the path, and rises a little from end to end.
 */
export const HILL = { lengths: 5, from: 0.47, to: 0.985, spread: 0.86, path: 3.6, top: LEVELS[2] } as const;

/** The oval that a length of the path follows. Nearer the water it is rounder. */
export const hillOval = (k: number): Oval => [GARDEN[0] * k, GARDEN[1] * (k * 0.75 + 0.25)];
/** How far out length `i` of the path is, as a share of GARDEN. */
export const lengthAt = (i: number): number => HILL.from + ((HILL.to - HILL.from) * (i + 0.5)) / HILL.lengths;

/** Angles across a hillside, from one end to the other, about 2 m apart. */
const ACROSS = 48;
/** Parts at each end where one length of the path turns into the next. */
export const BEND = 2;

export interface Hill {
  /** Edges of the path: `[length][step]`, on the inner side and the outer side. */
  inner: Point[][];
  outer: Point[][];
  /** Height of the path above the sea at each step. */
  y: number[][];
  /** The middle of the path from its foot to the gallery. */
  line: { p: Point; y: number }[];
}

/** The hillside towards Terminal 2 (0) or Terminal 3 (1). Even lengths climb with the angle, odd ones against it. */
export function hill(side: 0 | 1): Hill {
  const inner: Point[][] = [];
  const outer: Point[][] = [];
  const line: Hill['line'] = [];
  const angle = (k: number): number => ((2 * k) / ACROSS - 1) * HILL.spread + side * Math.PI;
  for (let i = 0; i < HILL.lengths; i++) {
    const edge = (sign: number): Point[] => Array.from({ length: ACROSS + 1 }, (_, k) => {
      const oval = hillOval(lengthAt(i));
      const wide = (sign * HILL.path) / 2;
      return onOval([oval[0] + wide, oval[1] + wide], angle(k));
    });
    inner.push(edge(-1));
    outer.push(edge(1));
    for (let j = 0; j <= ACROSS; j++) {
      const k = i % 2 ? ACROSS - j : j;
      line.push({ p: onOval(hillOval(lengthAt(i)), angle(k)), y: 0 });
    }
  }
  let sum = 0;
  const far = line.map((s, i) => (sum += i ? Math.hypot(s.p[0] - line[i - 1]!.p[0], s.p[1] - line[i - 1]!.p[1]) : 0));
  // Level at the bends, so that the way round them is flat, and at the top, where it meets the gallery.
  const flat = (n: number): boolean => {
    const j = n % (ACROSS + 1);
    const i = Math.floor(n / (ACROSS + 1));
    return (j <= BEND && i > 0) || j > ACROSS - BEND;
  };
  let climb = 0;
  const climbs = line.map((_, n) => (climb += n && !(flat(n) && (flat(n - 1) || n % (ACROSS + 1) === 0)) ? far[n]! - far[n - 1]! : 0));
  line.forEach((s, n) => (s.y = FLOOR + (HILL.top * climbs[n]!) / climb));
  const y = inner.map((_, i) => Array.from({ length: ACROSS + 1 }, (_, k) => line[i * (ACROSS + 1) + (i % 2 ? ACROSS - k : k)]!.y));
  return { inner, outer, y, line };
}
export const HILLS: [Hill, Hill] = [hill(0), hill(1)];

/** Whether part `k` of the bank between lengths `i` and `i + 1` is where the path turns. */
export const isBend = (i: number, k: number): boolean => (i % 2 ? k < BEND : k >= ACROSS - BEND);
export const HILL_PARTS = ACROSS;

/** Where the paths come out on the gallery: the last few parts of the last length. */
export const GATE = 3;
export const GATES: { path: Point[]; gallery: Point[] }[] = HILLS.map(({ outer }, side) => {
  const ks = Array.from({ length: GATE + 1 }, (_, i) => ACROSS - GATE + i);
  return { path: ks.map((k) => outer[HILL.lengths - 1]![k]!), gallery: ks.map((k) => onOval(GARDEN, ((2 * k) / ACROSS - 1) * HILL.spread + side * Math.PI)) };
});
/** Whether a place round the garden is where a path comes out. */
export const atGate = (a: number): boolean => [0, 1].some((side) => {
  const off = Math.atan2(Math.sin(a - side * Math.PI), Math.cos(a - side * Math.PI));
  return off > ((2 * (ACROSS - GATE)) / ACROSS - 1) * HILL.spread && off < HILL.spread;
});

// ------------------------------------------------------------ The garden floor

/** Round beds: along, across, radius. */
export const BEDS: { at: Point; r: number }[] = ([
  [-24, -31, 4.6], [-12, -36, 4.2], [-2, -27, 4.4], [9, -37, 3.6], [-14, -23, 3.2], [14, -21, 3.4], [31, -29, 3.4], [-34, -26, 3.2],
  [-31, 32, 4], [-20, 38, 4.2], [-9, 41, 3.4], [12, 42, 3], [36, 27, 3.2], [-37, 23, 2.8],
] as [number, number, number][]).map(([u, v, r]) => ({ at: place(u, v), r }));
export const BED_KERB = 0.45;

// ------------------------------------------------------------ The park under the roof

export const PARK: { inner: Oval; outer: Oval; path: number } = { inner: [75.5, 50.5], outer: [90, 65], path: 5.2 };
/** A bridge crosses the garden from one side of the park to the other, level with it. */
export const BRIDGE = { across: -36, half: 1.7 } as const;
/** How far along the building the bridge reaches before it meets an oval, `side` metres from its middle line. */
export const bridgeEnd = ([length, width]: Oval, side = 0): number => length * Math.sqrt(1 - ((BRIDGE.across + side) / width) ** 2);
export const atBridge = (p: Point, room = 0): boolean => Math.abs(locate(p)[1] - BRIDGE.across) < BRIDGE.half + room;

/** Troughs of trees stand along the garden side of the galleries, this deep. */
export const TROUGH = 1.9;
/** Whether a place round the garden is behind one of the hillsides. */
export const byHill = (a: number, room = 0): boolean => [0, Math.PI].some((m) => Math.abs(Math.atan2(Math.sin(a - m), Math.cos(a - m))) < HILL.spread + room);

/** The middle of the way round it. */
export const PARK_WALK: Oval = [82.5, 57.5];

// ------------------------------------------------------------ Columns and the lift

/** The fourteen columns that carry the roof. Above the park each spreads into branches. */
export const COLUMNS: { at: Point; a: number }[] = Array.from({ length: 14 }, (_, i) => {
  const a = ((i + 0.5) / 14) * Math.PI * 2;
  return { at: onOval([GARDEN[0] + 1.6, GARDEN[1] + 1.6], a), a };
});
export const COLUMN = 0.55;

/** The lift stands against the shops, facing the garden. */
export const LIFT = { a: -1.08, half: 1.7, height: 2.9 } as const;

// ------------------------------------------------------------ The link bridges

/** Glass tubes to Terminal 2 and Terminal 3, level with the gallery that the hillside paths reach. */
export const LINK = { half: 2.6, height: 3.5, y: GROUND + LEVELS[2] } as const;

export interface Link {
  /** The middle of the bridge, from inside the gallery to the terminal. */
  line: Point[];
  /** Its two edges: `[left or right][point]`. */
  edges: [Point[], Point[]];
  /** Where it goes through the glass. */
  gate: Point;
}

/** A line `side` metres to the left (-) or right (+) of another, with its corners joined up. */
export function beside(line: Point[], side: number): Point[] {
  return line.map((p, i) => {
    const way = (a: Point, b: Point): Point => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    };
    const before = way(line[Math.max(0, i - 1)]!, line[Math.max(1, i)]!);
    const after = way(line[Math.min(line.length - 2, i)]!, line[Math.min(line.length - 1, i + 1)]!);
    const [mx, mz] = [before[0] + after[0], before[1] + after[1]];
    const l = Math.hypot(mx, mz);
    const [nx, nz] = [-mz / l, mx / l];
    const reach = side / (nx * -before[1] + nz * before[0]);
    return [p[0] + nx * reach, p[1] + nz * reach];
  });
}

/** Rounds every corner off over up to `r` metres. */
function rounded(line: Point[], r: number): Point[] {
  const out: Point[] = [line[0]!];
  for (let i = 1; i + 1 < line.length; i++) {
    const [a, b, c] = [line[i - 1]!, line[i]!, line[i + 1]!];
    const on = (to: Point): Point => {
      const l = Math.hypot(to[0] - b[0], to[1] - b[1]);
      const d = Math.min(r, l / 2) / l;
      return [b[0] + (to[0] - b[0]) * d, b[1] + (to[1] - b[1]) * d];
    };
    const [p, q] = [on(a), on(c)];
    for (let k = 0; k <= 8; k++) {
      const t = k / 8;
      out.push([0, 1].map((j) => p[j]! * (1 - t) ** 2 + 2 * b[j]! * t * (1 - t) + q[j]! * t * t) as Point);
    }
  }
  return [...out, line.at(-1)!];
}

const link = (points: Point[]): Link => {
  const line = rounded(points.map(([u, v]) => place(u, v)), 14);
  let [a, b] = [line[0]!, line[1]!];
  for (let i = 0; i < 30; i++) {
    const m: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (share(HALF, m) < 0.985) a = m;
    else b = m;
  }
  return { line, edges: [beside(line, -LINK.half), beside(line, LINK.half)], gate: a };
};
export const LINKS: Link[] = [
  link([[73, 24.7], [97.1, 39.9], [130.2, 60.8], [84.5, 139.5], [90.7, 252.7], [115.5, 251.9]]),
  link([[-72, 29], [-101.1, 49.5], [-144.6, 80.8], [-135.2, 306]]),
];
/** Whether a place in Jewel is on the way from the gallery to a link bridge. */
export const atLink = (p: Point, room = 0): boolean => LINKS.some(({ line }) => {
  const [a, b] = [line[0]!, line[1]!];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const [dx, dz] = [p[0] - a[0], p[1] - a[1]];
  const along = dx * ux + dz * uz;
  return along > -1 && along < 40 && Math.abs(dz * ux - dx * uz) < LINK.half + room;
});
