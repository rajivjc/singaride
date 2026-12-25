/**
 * Where everything at the Toa Payoh sports centre lies, in SVY21 metres: [east, north].
 *
 * It shows the centre as it was until 2023, before it closed for rebuilding. The buildings and
 * pools follow their mapped outlines. The track isn't on the map any more: a standard 400 m
 * track fits the ground between the grandstand, the canal and Lorong 6 in only one way.
 */
export type Spot = readonly [e: number, n: number];

/** A rectangle: its middle, which way its long side runs, and its size. */
export interface Plot {
  middle: Spot;
  /** Unit vector along the long side. */
  along: Spot;
  long: number;
  wide: number;
}

const degrees = (d: number): Spot => [Math.cos((d * Math.PI) / 180), Math.sin((d * Math.PI) / 180)];
const plot = (e: number, n: number, angle: number, long: number, wide: number): Plot => ({ middle: [e, n], along: degrees(angle), long, wide });

/** A point `u` metres along a plot and `v` metres to the right of that, from its middle. */
export const on = ({ middle, along }: Plot, u: number, v: number): Spot =>
  [middle[0] + along[0] * u + along[1] * v, middle[1] + along[1] * u - along[0] * v];

/** Its corners, clockwise on a map from the near left one. `grow` makes it larger on every side. */
export const corners = (p: Plot, grow = 0): Spot[] => {
  const [l, w] = [p.long / 2 + grow, p.wide / 2 + grow];
  return [on(p, -l, -w), on(p, l, -w), on(p, l, w), on(p, -l, w)];
};

/** The way the pools and the building along them run, in degrees from east. */
const POOLS = 84.25;

export interface Pool extends Plot {
  name: 'training' | 'teaching' | 'competition' | 'diving';
  /** Swimming lanes, or 0 for none. */
  lanes: number;
  /** Metres of water at the near and far ends. */
  depth: readonly [number, number];
}

/** Water only. The tiled edge lies around it. */
export const POOL_LIST: readonly Pool[] = [
  { name: 'training', ...plot(29830.7, 34701.7, POOLS, 50, 19.6), lanes: 8, depth: [1.8, 1.2] },
  { name: 'teaching', ...plot(29858.9, 34699.1, POOLS, 50, 16), lanes: 0, depth: [0.9, 0.9] },
  { name: 'competition', ...plot(29907.2, 34694.3, POOLS, 50, 20), lanes: 8, depth: [2, 2] },
  { name: 'diving', ...plot(29946.6, 34694.2, POOLS, 31, 19.5), lanes: 0, depth: [4.8, 4.8] },
];

/** Seats and roof of the grandstand between the pools. The seats look east. */
export const POOL_STAND = plot(29883.7, 34697.5, POOLS, 62.7, 16.8);
/** The paved ground around the pools, inside the fence. */
export const POOL_DECK: readonly Spot[] = [
  [29812.6, 34741], [29806.6, 34671.5], [29878, 34664], [29980.5, 34656.6], [29985.5, 34722], [29900, 34734],
];

/** The long building north of the pools. */
export const CLUBHOUSE = plot(29930, 34738.5, -5.75, 101, 24);
/** The low wing over the way in, and the changing rooms west of it. */
export const WEST_WING = plot(29846.5, 34760, -5.75, 60, 27);
/** Low rooms along the east side of the diving pool. */
export const EAST_ROOMS = plot(29970, 34692.8, 85.2, 52, 10.6);
/** The white tent south of the pools. */
export const TENT = plot(29937.3, 34671.8, -1, 12, 9.4);

/** The round sports hall. */
export const HALL = { middle: [30030.9, 34722.6] as Spot, radius: 30 };

/** The table tennis academy beside it. */
export const ACADEMY: readonly Spot[] = [[30068.1, 34691.8], [30082.1, 34690.2], [30098.8, 34713.9], [30084.4, 34724], [30076.9, 34738.7], [30056.6, 34738], [30059.3, 34732.7], [30060.7, 34727.6], [30061.3, 34722.3], [30060.9, 34717], [30059.6, 34711.9], [30057.4, 34707.1], [30063.5, 34699]];
/** Two courts under blue roofs. */
export const COURTS: readonly Plot[] = [plot(30067.9, 34678, 85.3, 20.1, 9.8), plot(30077.3, 34677.3, 85.3, 20.1, 9)];

/** The way the running track lies: the grandstand's own direction. */
const STRAIGHT = 55.1;
export const STAND = plot(30121.7, 34768.2, STRAIGHT, 91.2, 11.7);

/** The 400 m track. Its long side is `TRACK.along`; `STAND` is on its left. */
export const TRACK = {
  ...plot(30174, 34732, STRAIGHT, 84.39, 0),
  /** Radius of the inner edge of lane 1 in the bends. */
  inner: 36.5,
  lanes: 8,
  lane: 1.22,
} as const;
export const TRACK_WIDTH = TRACK.lanes * TRACK.lane;
/** The football pitch inside it: length and width. */
export const PITCH = { ...plot(30174, 34732, STRAIGHT, 100, 64) };
/** The long jump, on the grass between the stand and the track: a red run-up and a sand pit at its far end. */
export const LONG_JUMP = { ...plot(...on(TRACK as Plot, 6, -52.4), STRAIGHT, 45, 1.22), pit: 8 };

/** Where lane 1 finishes: the end of the straight before the stand, with races run anticlockwise. */
export const FINISH = -TRACK.long / 2;
/** Behind the northern goal the ground inside the bend is surfaced like the track, for the high jump. */
export const APRON = 53;
export function apron(): Spot[] {
  const ring: Spot[] = [];
  const r = TRACK.inner;
  const from = Math.asin((APRON - TRACK.long / 2) / r);
  for (let i = 0; i <= 24; i++) {
    const a = from + ((Math.PI - 2 * from) * i) / 24;
    ring.push(on(TRACK as Plot, TRACK.long / 2 + r * Math.sin(a), r * Math.cos(a)));
  }
  return ring;
}

/** Outline of the track at a distance from the inner edge of lane 1, anticlockwise on a map. */
export function oval(out: number, step = 0.06): Spot[] {
  const r = TRACK.inner + out;
  const n = Math.ceil(Math.PI / step);
  const ring: Spot[] = [];
  for (const end of [1, -1]) {
    for (let i = 0; i <= n; i++) {
      const a = (i / n) * Math.PI;
      ring.push(on(TRACK as Plot, end * (TRACK.long / 2 + r * Math.sin(a)), end * r * Math.cos(a)));
    }
  }
  return ring;
}

/** Paving south and east of the round hall. */
const FORECOURT: readonly Spot[] = [[30008, 34693], [30013, 34665.5], [30090, 34661], [30099, 34690], [30099, 34716], [30066, 34716], [30030, 34702]];

/** Inside the stadium's fence. */
export const STADIUM: readonly Spot[] = [
  [30099.4, 34727.8], [30152.8, 34802.6], [30162, 34818], [30200, 34826], [30240, 34824], [30254, 34800], [30252, 34768],
  [30212, 34656], [30150, 34648], [30108, 34660], [30102, 34690],
];

/** Tall lamps: around the field, then around the pools. */
export const MASTS: readonly { at: Spot; height: number; towards: Spot }[] = [
  ...([[-34, -57], [34, -57], [-34, 52.5], [34, 52.5]] as const).map(([u, v]) => ({ at: on(TRACK as Plot, u, v), height: 27, towards: on(TRACK as Plot, u * 0.5, 0) })),
  { at: [29813.5, 34690], height: 18, towards: [29830.7, 34700] },
  { at: [29815.8, 34716], height: 18, towards: [29830.7, 34704] },
  { at: [29926.6, 34712], height: 18, towards: [29907, 34700] },
  { at: [29930.5, 34724], height: 18, towards: [29947, 34700] },
];

/** What the ground tiles need. `tools/sports/ground.ts` turns these into a request to the map pipeline. */
export const GROUND: readonly { outline: readonly Spot[]; from: string[]; to: string; why: string }[] = [
  { outline: STADIUM, from: ['land', 'plaza'], to: 'grass', why: 'The stadium, as it was before the building site' },
  { outline: oval(TRACK_WIDTH, 0.15), from: ['land', 'plaza', 'grass'], to: 'road', why: 'The running track, rideable like asphalt' },
  { outline: oval(0, 0.15), from: ['road'], to: 'grass', why: 'The field inside the running track' },
  { outline: apron(), from: ['grass'], to: 'road', why: 'The surfaced part behind the northern goal' },
  { outline: FORECOURT, from: ['land', 'grass'], to: 'plaza', why: 'Even paving round the hall and the training courts' },
  { outline: POOL_DECK, from: ['land', 'grass'], to: 'plaza', why: 'The paving around the pools' },
  ...POOL_LIST.map((p) => ({ outline: corners(p), from: ['land', 'plaza', 'grass'], to: 'none', why: `The ${p.name} pool, which the sports layer fills` })),
];
