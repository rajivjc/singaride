import type { KindName } from './catalogue.ts';
import type { Path } from './network.ts';

/** A vehicle on a path. `rear` is how far along the path its back is. */
export interface User { who: Vehicle; rear: number }

/** One moving vehicle. `s` is how far its middle is along its path. */
export interface Vehicle {
  kind: KindName;
  length: number;
  width: number;
  height: number;
  front: number;
  rear: number;
  path: Path;
  /** The path it came from, and where it will go next. */
  last: Path | null;
  /** The path before that, for when `last` is shorter than the vehicle. */
  older: Path | null;
  plan: Path | null;
  s: number;
  speed: number;
  accel: number;
  /** Metres to the right of the middle of the lane, now and wanted. */
  offset: number;
  aim: number;
  drift: number;
  /** How far the nose points away from the lane while moving sideways. */
  slip: number;
  /** Where it is drawn. */
  x: number;
  y: number;
  z: number;
  heading: number;
  pitch: number;
  /** Seconds not yet moved, seconds since its last decision, whether it decides now, and how many it has made. */
  owed: number;
  since: number;
  due: boolean;
  turns: number;
  /** Its entries in the lists of who is where, kept to save making new ones every frame. */
  body: User;
  tail: User;
  /** Smoothed push or braking, which tips the body on its springs. */
  nod: number;
  steer: number;
  rolled: number;
  /** The turn it has been allowed to make. */
  grant: Path | null;
  /** Seconds spent standing still. */
  waited: number;
  /** Something standing in its way, as last seen. */
  block: { room: number; speed: number } | null;
  /** Which way it signals, and for how long yet. */
  signal: -1 | 0 | 1;
  signalFor: number;
  /** Seconds left at a bus stop, and the last stop it served. */
  dwell: number;
  served: number;
  /** Each driver is a little different: 0.85 to 1.12 of the usual speed. */
  haste: number;
  /** Colour and pictures. */
  r: number;
  g: number;
  b: number;
  picture: number;
  free: boolean;
  /** Distance to the rider. */
  away: number;
  /** Corners on the ground, for the bike to bump into. */
  ring: Float32Array<ArrayBuffer>;
}
