import { RIDES, type DayRide } from './rides.ts';

const A_DAY = 24 * 60 * 60_000;
/** Singapore is this far ahead of UTC all year. */
const AHEAD = 8 * 60 * 60_000;
/** The day of the first ride in the list: 25 December 2026. */
const FIRST = Date.UTC(2026, 11, 25) / A_DAY;

/** Which day it is in Singapore, wherever the rider is. Counted from 1970. */
export const singaporeDay = (now = Date.now()): number => Math.floor((now + AHEAD) / A_DAY);

/** Such as `2026-12-25`, as it is kept and as `?today=` takes it. */
export const dateOf = (day: number): string => new Date(day * A_DAY).toISOString().slice(0, 10);

/** The day of a written date, or null if it isn't one. */
export function dayOf(date: string | null): number | null {
  if (!date || !/^\d{4}-\d\d-\d\d$/.test(date)) return null;
  const at = Date.parse(date);
  return Number.isFinite(at) ? at / A_DAY : null;
}

/** Such as `25 December`. */
export const dateInWords = (day: number): string =>
  new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' }).format(day * A_DAY);

/** The same ride for everyone on the same day, worked out from the date alone. */
export const rideOf = (day: number): DayRide => RIDES[(((day - FIRST) % RIDES.length) + RIDES.length) % RIDES.length]!;
