/**
 * Sizes and tile rows shared by the app and tools/traffic, which works out the
 * lanes. Lengths are metres. `axle` is from the middle of the vehicle to each axle.
 */
export interface Kind { length: number; width: number; height: number; front: number; rear: number }

export const KINDS = {
  hatch: { length: 3.95, width: 1.72, height: 1.5, front: 1.24, rear: 1.26 },
  saloon: { length: 4.62, width: 1.78, height: 1.45, front: 1.38, rear: 1.32 },
  suv: { length: 4.58, width: 1.86, height: 1.68, front: 1.36, rear: 1.32 },
  mpv: { length: 4.7, width: 1.8, height: 1.76, front: 1.44, rear: 1.36 },
  taxi: { length: 4.5, width: 1.78, height: 1.6, front: 1.38, rear: 1.32 },
  van: { length: 4.72, width: 1.74, height: 1.98, front: 1.3, rear: 1.27 },
  lorry: { length: 5.6, width: 1.98, height: 2.85, front: 1.72, rear: 1.2 },
  bus: { length: 12, width: 2.5, height: 3.12, front: 3.3, rear: 2.6 },
  decker: { length: 12, width: 2.5, height: 4.4, front: 3.35, rear: 2.55 },
  motorbike: { length: 1.95, width: 0.72, height: 1.62, front: 0.62, rear: 0.62 },
} as const satisfies Record<string, Kind>;
export type KindName = keyof typeof KINDS;

/** Which way a path goes: along a lane, a slide between lanes, or across a junction. */
export type Turn = '' | 'M' | 'S' | 'L' | 'R';

/** One lane, or one way across a junction, as stored in a `traffic` tile. */
export interface PathRow {
  id: number;
  /** Local x, y, z of each point. */
  p: number[];
  /** Paths that start where this one ends. */
  next: number[];
  turn: Turn;
  /** Lanes of the same stretch share a road. They are numbered from the kerb. */
  road: number;
  k: number;
  n: number;
  /** Free speed in metres a second. */
  v: number;
  /** Lane width. */
  w: number;
  bus: 0 | 1;
  /** 0 for the quietest street to 7 for an expressway. */
  rank: number;
  /** Other turns that cross or join this one. */
  cross: number[];
  /** Painted stop lines part-way along, in metres from the start. */
  stops: number[];
}

/** Local x, y, z, heading, kind, and a number that picks the colour and plate. */
export type ParkedRow = [number, number, number, number, KindName | 'bike', number];

export interface TrafficData { paths?: PathRow[]; parked?: ParkedRow[] }

/** Corners of a vehicle seen from above, as x, z pairs, clockwise from the front left. */
export function outline(x: number, z: number, heading: number, length: number, width: number, out = new Float32Array(8)): Float32Array<ArrayBuffer> {
  const [fx, fz] = [Math.sin(heading) * length / 2, -Math.cos(heading) * length / 2];
  const [rx, rz] = [Math.cos(heading) * width / 2, Math.sin(heading) * width / 2];
  out[0] = x + fx - rx; out[1] = z + fz - rz;
  out[2] = x + fx + rx; out[3] = z + fz + rz;
  out[4] = x - fx + rx; out[5] = z - fz + rz;
  out[6] = x - fx - rx; out[7] = z - fz - rz;
  return out;
}
