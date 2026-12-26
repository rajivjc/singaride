/**
 * Where the monorail, the cable cars and the chairlift run: plain numbers, shared by the
 * app, which moves the trains and cabins, and by tools/buildings, which draws the track,
 * towers and cables. World metres: x east, z south, y above the sea. The lines on the
 * ground are the map's. Heights are estimates, because the land is flat here and the real
 * stations stand on hills.
 */
export type Flat = readonly [x: number, z: number];

/** A line with a height at every point, measured along its length. */
export class Line {
  readonly length: number;
  private readonly at: number[] = [0];
  private readonly points: readonly Flat[];
  private readonly heights: readonly (readonly [along: number, y: number])[];

  /** `heights` are joined by smooth slopes. `along` in them is from 0 to 1. */
  constructor(points: readonly Flat[], heights: readonly (readonly [number, number])[], soft = 2) {
    let list = points;
    for (let i = 0; i < soft; i++) list = rounded(list);
    this.points = list;
    for (let i = 1; i < list.length; i++) this.at.push(this.at[i - 1]! + Math.hypot(list[i]![0] - list[i - 1]![0], list[i]![1] - list[i - 1]![1]));
    this.length = this.at.at(-1)!;
    this.heights = heights;
  }

  height(s: number): number {
    const t = Math.min(1, Math.max(0, s / this.length));
    let i = 0;
    while (i < this.heights.length - 2 && t > this.heights[i + 1]![0]) i++;
    const [[a, from], [b, to]] = [this.heights[i]!, this.heights[i + 1]!];
    const k = Math.min(1, Math.max(0, (t - a) / (b - a)));
    return from + (to - from) * k * k * (3 - 2 * k);
  }

  /** Writes x, y, z of the spot `s` metres along. */
  spot(s: number, out: [number, number, number]): [number, number, number] {
    const d = Math.min(this.length, Math.max(0, s));
    let low = 0;
    let high = this.at.length - 1;
    while (high - low > 1) {
      const mid = (low + high) >> 1;
      if (this.at[mid]! <= d) low = mid;
      else high = mid;
    }
    const k = (d - this.at[low]!) / (this.at[high]! - this.at[low]! || 1);
    const [a, b] = [this.points[low]!, this.points[high]!];
    out[0] = a[0] + (b[0] - a[0]) * k;
    out[1] = this.height(d);
    out[2] = a[1] + (b[1] - a[1]) * k;
    return out;
  }
}

/** Cuts every corner once, keeping the ends. */
function rounded(points: readonly Flat[]): Flat[] {
  const out: Flat[] = [points[0]!];
  for (let i = 0; i + 1 < points.length; i++) {
    const [a, b] = [points[i]!, points[i + 1]!];
    if (i) out.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25]);
    if (i + 2 < points.length) out.push([a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
  }
  out.push(points.at(-1)!);
  return out;
}

// --- The monorail to Sentosa ------------------------------------------------------

const NORTHBOUND: Flat[] = [
  [-3658.1, 3933.9], [-3651.2, 3914.4], [-3643.0, 3900.3], [-3619.8, 3862.9], [-3586.5, 3806.9], [-3570.3, 3781.1], [-3559.6, 3764.9], [-3551.1, 3750.6], [-3548.0, 3744.5], [-3532.7, 3710.8], [-3525.6, 3699.0], [-3520.1, 3691.6], [-3485.7, 3660.0], [-3475.1, 3649.6], [-3462.3, 3639.2], [-3440.4, 3624.9], [-3424.3, 3613.2], [-3414.4, 3603.7], [-3405.1, 3593.2], [-3386.8, 3568.6], [-3362.4, 3529.1], [-3357.6, 3521.9], [-3309.7, 3466.7], [-3287.4, 3444.2], [-3272.5, 3426.9], [-3258.3, 3408.7], [-3250.9, 3400.3], [-3239.6, 3390.4], [-3222.4, 3381.7], [-3205.8, 3375.0], [-3186.4, 3370.1], [-3158.8, 3366.9], [-3117.9, 3366.9], [-3104.0, 3364.3], [-3086.5, 3358.0], [-3079.7, 3354.5], [-3069.6, 3347.8], [-3059.8, 3338.7], [-3053.1, 3331.6], [-3044.8, 3319.7], [-3040.1, 3311.6], [-3035.0, 3299.1], [-3031.8, 3287.5], [-3030.2, 3279.4], [-3028.9, 3240.1], [-3020.8, 2916.5], [-3019.2, 2841.5], [-3014.3, 2657.2], [-3012.6, 2642.4], [-3008.7, 2618.4], [-3007.0, 2603.2], [-3006.5, 2592.5], [-3006.6, 2584.4], [-3009.2, 2534.4], [-3008.4, 2468.3], [-3009.0, 2458.7], [-3010.9, 2453.0], [-3013.8, 2446.5], [-3019.9, 2439.2], [-3024.7, 2435.7], [-3030.1, 2433.5], [-3034.8, 2432.4], [-3041.7, 2431.4], [-3049.5, 2431.5], [-3123.4, 2437.7], [-3135.7, 2437.1],
];
const SOUTHBOUND: Flat[] = [
  [-3135.7, 2437.1], [-3123.7, 2434.6], [-3049.7, 2428.2], [-3042.8, 2428.0], [-3037.3, 2428.4], [-3025.7, 2431.6], [-3018.4, 2436.2], [-3012.1, 2442.8], [-3009.1, 2448.0], [-3007.0, 2453.1], [-3005.3, 2459.1], [-3004.7, 2465.8], [-3005.5, 2533.1], [-3003.5, 2572.4], [-3002.5, 2585.9], [-3002.7, 2595.5], [-3003.4, 2603.7], [-3007.4, 2633.2], [-3010.2, 2650.0], [-3010.9, 2658.9], [-3014.1, 2802.6], [-3018.8, 2968.0], [-3020.0, 3034.4], [-3025.7, 3265.6], [-3026.1, 3276.2], [-3029.1, 3291.7], [-3032.0, 3301.5], [-3035.6, 3310.4], [-3039.6, 3318.3], [-3043.4, 3324.7], [-3048.6, 3331.8], [-3053.2, 3337.0], [-3069.0, 3351.9], [-3078.0, 3357.7], [-3090.1, 3363.7], [-3103.2, 3367.7], [-3113.9, 3369.9], [-3124.6, 3370.8], [-3146.1, 3370.2], [-3166.9, 3372.0], [-3185.6, 3374.3], [-3202.8, 3378.1], [-3220.1, 3384.6], [-3236.2, 3393.3], [-3254.3, 3411.0], [-3281.5, 3444.3], [-3306.2, 3479.0], [-3367.6, 3549.3], [-3402.6, 3596.6], [-3411.6, 3606.5], [-3424.8, 3619.0], [-3467.3, 3655.9], [-3503.7, 3689.2], [-3519.3, 3705.1], [-3525.0, 3712.0], [-3532.3, 3724.0], [-3541.9, 3742.2], [-3549.5, 3755.4], [-3556.5, 3767.0], [-3576.1, 3796.5], [-3658.1, 3933.9],
];

/** Top of the beam that the train sits on. It clears roads by more than five metres. */
export const BEAM = 10.6;
/** From the beach to the mall, and back beside it. */
export const north = new Line(NORTHBOUND, [[0, BEAM], [0.62, BEAM], [0.86, 14.6], [1, 14.8]]);
export const south = new Line(SOUTHBOUND, [[0, 14.8], [0.14, 14.6], [0.38, BEAM], [1, BEAM]]);
/** Where trains stop: metres along each line, middle of the train. */
export const TRAIN = 25;
export const STOPS = {
  north: [TRAIN / 2 + 2, 309, 557, north.length - TRAIN / 2 - 2],
  south: [TRAIN / 2 + 2, 1365, 1613, south.length - TRAIN / 2 - 2],
} as const;

// --- Cable cars -------------------------------------------------------------------

export interface Mast { x: number; z: number; /** Height of the rope. */ y: number }
export interface Ropeway {
  /** The first and last are inside stations. */
  masts: readonly Mast[];
  /** Metres between the way out and the way back. */
  apart: number;
  /** How far the rope hangs through, as a share of the distance between two masts. */
  sag: number;
  /** Metres from one car to the next, roughly, and metres a second. */
  every: number;
  speed: number;
}

/** From the hilltop through a tower at the harbour, over the water and to Sentosa. */
export const harbour: Ropeway = {
  masts: [
    { x: -3494.4, z: 1769, y: 13 }, { x: -3528.7, z: 2064.6, y: 57 }, { x: -3579.8, z: 2506.1, y: 61 }, { x: -3650.9, z: 3025.7, y: 66 }, { x: -3692.3, z: 3490, y: 13 },
  ],
  apart: 5.6, sag: 0.035, every: 74, speed: 4,
};
/** From the gardens where the lion stood to the western beaches. */
export const island: Ropeway = {
  masts: [
    { x: -3571, z: 3651.9, y: 11.5 }, { x: -3605.9, z: 3634.9, y: 20 }, { x: -3658.3, z: 3611.7, y: 25 }, { x: -3717.7, z: 3584.2, y: 25 }, { x: -3793.1, z: 3549.6, y: 13.5 },
    { x: -3907.8, z: 3503.4, y: 27 }, { x: -3921.9, z: 3497.6, y: 27 }, { x: -4236.9, z: 3370.2, y: 27 }, { x: -4260, z: 3361.3, y: 26 }, { x: -4272, z: 3356.7, y: 24 }, { x: -4388.2, z: 3310.7, y: 11.5 },
  ],
  apart: 5, sag: 0.02, every: 62, speed: 3.2,
};
/** Open seats that carry riders back up to the start of the downhill carts. */
export const chairs: Ropeway = {
  masts: [
    { x: -3788.2, z: 3874.2, y: 8 }, { x: -3778, z: 3812, y: 13.5 }, { x: -3773, z: 3764, y: 13.5 }, { x: -3760, z: 3696.4, y: 13.5 }, { x: -3749.3, z: 3630.8, y: 13.5 }, { x: -3741.8, z: 3585.6, y: 8 },
  ],
  apart: 4.4, sag: 0.018, every: 17, speed: 1.8,
};
export const ropeways = { harbour, island, chairs } as const;

interface Span { from: Mast; to: Mast; start: number; length: number }
/** One way along a ropeway, then round the wheel and back. */
export class Loop {
  readonly length: number;
  readonly count: number;
  readonly way: Ropeway;
  private readonly spans: Span[] = [];
  private readonly oneWay: number;
  private readonly turn: number;

  constructor(way: Ropeway) {
    this.way = way;
    let start = 0;
    for (let i = 0; i + 1 < way.masts.length; i++) {
      const [from, to] = [way.masts[i]!, way.masts[i + 1]!];
      const length = Math.hypot(to.x - from.x, to.z - from.z);
      this.spans.push({ from, to, start, length });
      start += length;
    }
    this.oneWay = start;
    this.turn = (Math.PI * way.apart) / 2;
    this.length = 2 * (start + this.turn);
    this.count = Math.round(this.length / way.every);
  }

  /** Writes x, height of the rope, z and heading (clockwise from north) of a place along the loop. */
  place(s: number, out: [number, number, number, number]): [number, number, number, number] {
    const d = ((s % this.length) + this.length) % this.length;
    const { oneWay, turn } = this;
    if (d < oneWay) return this.along(d, 1, out);
    if (d < oneWay + turn) return this.around((d - oneWay) / turn, true, out);
    if (d < 2 * oneWay + turn) return this.along(2 * oneWay + turn - d, -1, out);
    return this.around((d - 2 * oneWay - turn) / turn, false, out);
  }

  private along(d: number, side: 1 | -1, out: [number, number, number, number]): [number, number, number, number] {
    let i = this.spans.length - 1;
    while (i && this.spans[i]!.start > d) i--;
    const { from, to, start, length } = this.spans[i]!;
    const t = Math.min(1, (d - start) / length);
    const [ux, uz] = [(to.x - from.x) / length, (to.z - from.z) / length];
    const half = (this.way.apart / 2) * side;
    out[0] = from.x + (to.x - from.x) * t - uz * half;
    out[1] = from.y + (to.y - from.y) * t - 4 * t * (1 - t) * this.way.sag * length;
    out[2] = from.z + (to.z - from.z) * t + ux * half;
    out[3] = Math.atan2(ux * side, -uz * side);
    return out;
  }

  private around(t: number, far: boolean, out: [number, number, number, number]): [number, number, number, number] {
    const span = far ? this.spans.at(-1)! : this.spans[0]!;
    const mast = far ? span.to : span.from;
    const [ux, uz] = [(span.to.x - span.from.x) / span.length, (span.to.z - span.from.z) / span.length];
    const a = t * Math.PI;
    const sign = far ? 1 : -1;
    const [side, ahead] = [(Math.cos(a) * this.way.apart * sign) / 2, (Math.sin(a) * this.way.apart * sign) / 2];
    out[0] = mast.x - uz * side + ux * ahead;
    out[1] = mast.y;
    out[2] = mast.z + ux * side + uz * ahead;
    const [dx, dz] = [uz * Math.sin(a) * sign + ux * Math.cos(a) * sign, -ux * Math.sin(a) * sign + uz * Math.cos(a) * sign];
    out[3] = Math.atan2(dx, -dz);
    return out;
  }
}
