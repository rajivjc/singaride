import { svy21ToWgs84, worldToSvy21 } from '../../world/grid.ts';
import { TIMES, type TimeOfDay } from '../../look/evening.ts';

/** Where a photo is taken from. Metres are measured from the rider. */
export interface Shot {
  east: number;
  up: number;
  south: number;
  /** Radians clockwise from north. */
  heading: number;
  /** Radians above level. */
  pitch: number;
  /** Degrees from top to bottom. */
  fov: number;
  /** Width over height. */
  aspect: number;
}

export interface Spot {
  x: number;
  y: number;
  z: number;
  /** Radians clockwise from north. */
  heading: number;
  time: TimeOfDay;
}

/** Degrees. Wider than this, straight lines at the edges bend out of shape. */
export const WIDEST = 100;

const radians = (degrees: number): number => (degrees * Math.PI) / 180;
const degrees = (angle: number): number => (angle * 180) / Math.PI;
const bearing = (heading: number): number => ((degrees(heading) % 360) + 360) % 360;
/** Without the zeros at the end, so that addresses stay short. */
const short = (value: number, places: number): string => String(Number(value.toFixed(places)));

/**
 * The address that opens the ride at a spot, and on a view from there if there is one. It says
 * where, which way and what time of day. Anything else in the page's own address is left out.
 */
export function linkTo(page: string, spot: Spot, shot?: Shot): string {
  const { e, n } = worldToSvy21(spot.x, spot.z);
  const { lat, lon } = svy21ToWgs84(e, n);
  const parts = [
    `at=${short(lat, 6)},${short(lon, 6)},${short(spot.y, 1)}`,
    `heading=${short(bearing(spot.heading), 0)}`,
  ];
  if (spot.time !== TIMES[0]) parts.push(`time=${spot.time}`);
  if (shot) {
    const { east, up, south, heading, pitch, fov, aspect } = shot;
    parts.push(`view=${[
      short(east, 2), short(up, 2), short(south, 2), short(bearing(heading), 1), short(degrees(pitch), 1), short(fov, 1), short(aspect, 2),
    ].join(',')}`);
  }
  const { origin, pathname } = new URL(page);
  return `${origin}${pathname}?${parts.join('&')}`;
}

/** The view in an address, or null if there is none or it makes no sense. */
export function shotIn(params: URLSearchParams): Shot | null {
  const text = params.get('view');
  if (!text || !params.has('at')) return null;
  const values = text.split(',').map(Number);
  if (values.length !== 7 || !values.every(Number.isFinite)) return null;
  const [east, up, south, heading, pitch, fov, aspect] = values as [number, number, number, number, number, number, number];
  if (fov < 5 || fov > WIDEST || aspect < 0.2 || aspect > 5 || Math.abs(pitch) > 90) return null;
  return { east, up, south, heading: radians(heading), pitch: radians(pitch), fov, aspect };
}

/** Degrees from top to bottom that show all of a shot in a window of another shape. */
export function fovFor(shot: Pick<Shot, 'fov' | 'aspect'>, aspect: number): number {
  const half = Math.tan(radians(shot.fov) / 2) * Math.max(1, shot.aspect / aspect);
  return Math.min(WIDEST, 2 * degrees(Math.atan(half)));
}
