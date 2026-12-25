/**
 * Where everything stands, in world metres. The app draws from these numbers and
 * tools/flyer-helix/build.ts makes the riding surfaces and railings from them, so
 * what stops the bike is what is drawn. No three.js here, because Node reads it too.
 */
export type P = [number, number];
export type V3 = [number, number, number];

export const LAND = 3;
/** Paved ground stands this far above the land. */
export const PAVED = LAND + 0.12;

export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

// --- The Helix ---------------------------------------------------------------

/** The middle of the bridge from north to south, from the map. */
const LINE: P[] = [
  [1046.9, -210.4], [1052.6, -196.7], [1057.2, -184.7], [1061.8, -172.7], [1066.2, -160.5], [1070.4, -148.2],
  [1074.5, -135.9], [1077.3, -123.6], [1080.2, -109], [1082.8, -94.8], [1085.1, -80.8], [1085.7, -65.1],
  [1086.5, -47.8], [1085.7, -28.2], [1085.2, -15.1], [1082.1, -0.1], [1079.2, 14.7], [1076.2, 24.6],
  [1072.3, 37.9], [1067.4, 51], [1062.7, 61.4], [1057.7, 73], [1052, 84.3], [1045.6, 95.3],
];

/** Points one step apart along the bridge, with the corners of the mapped line rounded off. */
function smoothLine(): { step: number; points: P[] } {
  const lengths = [0];
  for (let i = 1; i < LINE.length; i++) {
    lengths.push(lengths[i - 1]! + Math.hypot(LINE[i]![0] - LINE[i - 1]![0], LINE[i]![1] - LINE[i - 1]![1]));
  }
  const total = lengths.at(-1)!;
  const n = Math.round(total);
  let points: P[] = [];
  for (let i = 0, k = 1; i <= n; i++) {
    const d = (i / n) * total;
    while (k < LINE.length - 1 && lengths[k]! < d) k++;
    const t = (d - lengths[k - 1]!) / (lengths[k]! - lengths[k - 1]!);
    points.push([mix(LINE[k - 1]![0], LINE[k]![0], t), mix(LINE[k - 1]![1], LINE[k]![1], t)]);
  }
  for (let pass = 0; pass < 60; pass++) {
    points = points.map((p, i) => {
      if (i === 0 || i === n) return p;
      const [a, b] = [points[i - 1]!, points[i + 1]!];
      return [(a[0] + p[0] * 2 + b[0]) / 4, (a[1] + p[1] * 2 + b[1]) / 4];
    });
  }
  return { step: total / n, points };
}

const smooth = smoothLine();
export const BRIDGE_LENGTH = smooth.step * (smooth.points.length - 1);

/** Level of the middle of the bridge, the same as the Bayfront Avenue walkway beside it. */
export const BRIDGE_TOP = 9.9;

/** Height of a ramp `d` metres from its foot: eases in, climbs steadily, eases out over the last `settle` metres. */
function ramp(d: number, length: number, rise: number, settle: number): number {
  const ease = 8;
  const grade = rise / (length - (ease + settle) / 2);
  if (d <= 0) return 0;
  if (d < ease) return (grade * d * d) / (2 * ease);
  if (d < length - settle) return grade * (d - ease / 2);
  if (d < length) return rise - (grade * (length - d) ** 2) / (2 * settle);
  return rise;
}

const RAMP = { north: 100, south: 84 };
/** From here to the south end the bridge is level with the ground and open at the sides, because two paths cross it. */
export const LANDING = BRIDGE_LENGTH - 25;
/** Height of the deck, `s` metres from the north end. */
export const deckHeight = (s: number): number =>
  PAVED + (s < BRIDGE_LENGTH / 2
    ? ramp(s, RAMP.north, BRIDGE_TOP - PAVED, 24)
    : ramp(LANDING - s, RAMP.south, BRIDGE_TOP - PAVED, 12));

export interface Station {
  x: number;
  y: number;
  z: number;
  /** Unit vector to the west, the bay side. */
  wx: number;
  wz: number;
}

export function station(s: number): Station {
  const { step, points } = smooth;
  const at = (d: number): P => {
    const k = Math.min(points.length - 1, Math.max(0, d / step));
    const i = Math.min(points.length - 2, Math.floor(k));
    return [mix(points[i]![0], points[i + 1]![0], k - i), mix(points[i]![1], points[i + 1]![1], k - i)];
  };
  const [x, z] = at(s);
  const a = at(Math.max(0, s - 1.5));
  const b = at(Math.min(BRIDGE_LENGTH, s + 1.5));
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  return { x, y: deckHeight(s), z, wx: -(b[1] - a[1]) / l, wz: (b[0] - a[0]) / l };
}

/** How far along the bridge a point is. */
export function nearestStation(x: number, z: number): number {
  let best = 0;
  let distance = Infinity;
  smooth.points.forEach((p, i) => {
    const d = Math.hypot(p[0] - x, p[1] - z);
    if (d < distance) [best, distance] = [i * smooth.step, d];
  });
  return best;
}

/** Half the width of the deck. */
export const DECK_HALF = 3;
/** The spirals run between these two points. The rest is an open ramp on land. */
export const SPIRAL: P = [20, LANDING];
/** The part of the bridge over water. */
export const OVER_WATER: P = [53, BRIDGE_LENGTH - 27];

/** Oval viewing platforms on the bay side. The centres and sizes are from the map. */
export const PODS = ([[1065.5, -127.3], [1075.5, -64.7], [1072.3, -2.4], [1053.9, 57.8]] as P[]).map(([x, z]) => {
  const s = nearestStation(x, z);
  const { x: bx, z: bz, y, wx, wz } = station(s);
  return { s, x, z, y, wx, wz, out: (x - bx) * wx + (z - bz) * wz, half: 6.5, deep: 3.7 };
});
export type Pod = (typeof PODS)[number];

/** Half the width of the openings in the railing. */
export const OPENING = 2.3;

/** The short walkway east to the edge of the path on the Bayfront Avenue bridge. */
const joint: P = [1092.1, 0.7];
const linkStart = nearestStation(1082.1, 0.2);
export const LINK = { s: linkStart, end: joint, half: 2 };

/** The rim of a pod from the north side of its opening to the south side, outside first. */
export function podEdge(pod: Pod, steps = 28): P[] {
  const { x, z, wx, wz, half, deep } = pod;
  // South along the bridge.
  const [sx, sz] = [wz, -wx];
  const start = Math.asin(Math.min(0.99, OPENING / half));
  return Array.from({ length: steps + 1 }, (_, i): P => {
    const a = mix(start, Math.PI * 2 - start, i / steps);
    const along = -Math.sin(a) * half;
    const out = -Math.cos(a) * deep;
    return [x + sx * along + wx * out, z + sz * along + wz * out];
  });
}

// --- Singapore Flyer ---------------------------------------------------------

export const FLYER = {
  x: 1365.2,
  z: -250,
  hub: LAND + 90,
  /** Direction of the wheel's plane, towards the north-east, where the capsules rise. */
  ux: 0.788,
  uz: -0.616,
  rim: 70,
  capsules: 28,
  capsuleRadius: 73.2,
  /** Distance of each column from the wheel. */
  column: 8.6,
  columnRadius: 1.425,
  /** Seconds for one turn. */
  turn: 32 * 60,
};

// --- Pit building ------------------------------------------------------------

/** The pit lane side is a straight line. `a` runs south along it and `o` goes east, over the track. */
const PIT_NORTH: P = [1447.6, -626.4];
const PIT_DIRECTION: P = [0.1213, 0.9926];
export const PIT_LENGTH = 327;
export const pit = (a: number, o: number): P => [
  PIT_NORTH[0] + PIT_DIRECTION[0] * a + PIT_DIRECTION[1] * o,
  PIT_NORTH[1] + PIT_DIRECTION[1] * a - PIT_DIRECTION[0] * o,
];
/** The building narrows towards the south. */
export const pitDepth = (a: number): number => (a < 262 ? mix(28, 20.5, a / 262) : 24);

/** Distances east of the building. */
export const TRACK = { lane: 15.5, wall: 16.4, inner: 18.5, outer: 33.5, barrier: 35 };
/** Where the pit wall and the outer barrier start and end. A road passes north of them. */
export const WALLS: P = [-8, PIT_LENGTH + 6];
/** Where they can be ridden through. */
export const PIT_GAPS: P[] = [[60, 66], [160, 168], [262, 268]];
/** The paved strip, a little longer than the building. */
export const PAVING: P = [-34, PIT_LENGTH + 30];

/** Grandstands facing the pits: start and end along the building, then front and back. */
export const STANDS = [
  { from: 25, to: 100, front: 46, back: 64.5, rows: 20 },
  { from: 121, to: 250, front: 46, back: 63.5, rows: 20 },
];

/** How far the paving around the Flyer's terminal reaches beyond its first floor. */
export const APRON = 7;
