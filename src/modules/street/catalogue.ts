/**
 * Names and sizes shared by the app and tools/street, which places the objects.
 * `near` is how far the detailed model is used and `reach` how far anything is
 * drawn, in metres. `radius` and `top` are what stops the bike.
 */
export interface Kind { near: number; reach: number; radius?: number; top?: number }

export const KINDS = {
  'lamp-main': { near: 55, reach: 520, radius: 0.12, top: 10 },
  'lamp-main-double': { near: 55, reach: 520, radius: 0.12, top: 10 },
  'lamp-street': { near: 55, reach: 420, radius: 0.1, top: 8 },
  'lamp-park': { near: 40, reach: 260, radius: 0.08, top: 4.2 },
  'signal-pole': { near: 40, reach: 220, radius: 0.08, top: 3.6 },
  'signal-mast': { near: 40, reach: 300, radius: 0.12, top: 6 },
  'sign-pole': { near: 30, reach: 160, radius: 0.05, top: 3 },
  'bus-pole': { near: 40, reach: 160, radius: 0.05, top: 2.9 },
  'bus-shelter': { near: 60, reach: 380 },
  'bus-shelter-green': { near: 60, reach: 380 },
  'taxi-pole': { near: 40, reach: 160, radius: 0.05, top: 2.9 },
  bollard: { near: 22, reach: 95, radius: 0.09, top: 0.85 },
  'control-box': { near: 40, reach: 170, radius: 0.4, top: 1.4 },
  mirror: { near: 40, reach: 130, radius: 0.05, top: 2.9 },
  'exit-totem': { near: 50, reach: 220, radius: 0.2, top: 3.4 },
  bin: { near: 30, reach: 110, radius: 0.25, top: 1 },
  bench: { near: 30, reach: 120, radius: 0.5, top: 0.8 },
  hydrant: { near: 25, reach: 90, radius: 0.15, top: 0.8 },
  'bike-rack': { near: 25, reach: 90, radius: 0.5, top: 0.8 },
  'bollard-stop': { near: 30, reach: 110, radius: 0.1, top: 1 },
} as const satisfies Record<string, Kind>;
export type KindName = keyof typeof KINDS;

/** Which way round each LTA signal head is, and what it shows. */
export type SignalKind = 'car' | 'overhead' | 'walk';
/** x, y, z, yaw, kind, junction's start in the cycle (0 to 1), and which of its two streets (0 or 1). */
export type SignalRow = [number, number, number, number, SignalKind, number, 0 | 1];
/** x, y, z, yaw, name of the picture. Faces are double-sided when the picture is. */
export type FaceRow = [number, number, number, number, string];
/** x, y, z of the middle, yaw, style, words. */
export type TextStyle = 'street' | 'heritage' | 'road' | 'gantry' | 'stop' | 'roof' | 'exit';
export type TextRow = [number, number, number, number, TextStyle, string];
/** Taxi stands: x, y, z of the sign, heading of the traffic, number of lots. */
export type StandRow = [number, number, number, number, number];
/** x, y, z, heading of the traffic, stop number. */
export type StopRow = [number, number, number, number, string];

export interface StreetData {
  signals?: SignalRow[];
  faces?: FaceRow[];
  texts?: TextRow[];
  stands?: StandRow[];
  stops?: StopRow[];
}

/** Seconds for both streets of a junction to have their turn. */
export const CYCLE = 64;
const GREEN = 26;
const AMBER = 3;
export type Light = 'green' | 'amber' | 'red';

/** What cars on one street of a junction see at a time in seconds. */
export function carLight(start: number, street: 0 | 1, time: number): Light {
  const t = (time + start * CYCLE + (street * CYCLE) / 2) % CYCLE;
  return t < GREEN ? 'green' : t < GREEN + AMBER ? 'amber' : 'red';
}

/** People cross alongside the cars of the same street. Flashes before it ends. */
export function walkLight(start: number, street: 0 | 1, time: number): 'walk' | 'hurry' | 'wait' {
  const t = (time + start * CYCLE + (street * CYCLE) / 2) % CYCLE;
  return t < 12 ? 'walk' : t < 22 ? 'hurry' : 'wait';
}
