/**
 * Checks that a rider can earn every stamp: a street or path that can be reached from where
 * the ride starts, or from where the map sets the rider down in another area, has to come well
 * within the reach of each place.
 *
 *     node tools/passport/check.ts
 *
 * Run it after adding a place, and after the streets near one have changed.
 */
import { STAMPS } from '../../src/modules/passport/places.ts';
import { svy21ToWorld, wgs84ToSvy21 } from '../../src/world/grid.ts';
import { readCity } from '../robot/city.ts';

/** Metres. Lines this close to each other are taken to meet. */
const CELL = 6;
/** Metres to spare, because nobody rides exactly on the line. */
const SPARE = 10;
/**
 * Where the ride starts, as in src/core/app.ts, and a spot in each area that no street joins to
 * the first one. Riders get there by picking a place on the map.
 */
const STARTS = [{ lat: 1.28805, lon: 103.85437 }, { lat: 1.3342, lon: 103.8512 }, { lat: 1.359, lon: 103.989 }, { lat: 1.389, lon: 103.9876 }, { lat: 1.46365, lon: 103.8369 }];

const { lines } = await readCity(undefined, { pictures: false });
const links = new Map<string, Set<string>>();
const cell = (x: number, z: number): string => `${Math.round(x / CELL)},${Math.round(z / CELL)}`;
for (const { points: p } of lines) {
  for (let i = 0; i + 5 < p.length; i += 3) {
    const steps = Math.max(1, Math.ceil(Math.hypot(p[i + 3]! - p[i]!, p[i + 5]! - p[i + 2]!) / (CELL / 2)));
    let last = cell(p[i]!, p[i + 2]!);
    for (let s = 1; s <= steps; s++) {
      const next = cell(p[i]! + ((p[i + 3]! - p[i]!) * s) / steps, p[i + 2]! + ((p[i + 5]! - p[i + 2]!) * s) / steps);
      for (const [a, b] of [[last, next], [next, last]] as const) links.set(a, (links.get(a) ?? new Set()).add(b));
      last = next;
    }
  }
}
const middle = (key: string): [number, number] => key.split(',').map((v) => Number(v) * CELL) as [number, number];
const away = (key: string, x: number, z: number): number => Math.hypot(middle(key)[0] - x, middle(key)[1] - z);
const reached = new Set(STARTS.map(({ lat, lon }) => {
  const { e, n } = wgs84ToSvy21(lat, lon);
  const { x, z } = svy21ToWorld(e, n);
  return [...links.keys()].reduce((a, b) => (away(b, x, z) < away(a, x, z) ? b : a));
}));
for (const key of reached) for (const next of links.get(key)!) reached.add(next);

let wrong = 0;
for (const { id, name, x, z, reach } of STAMPS) {
  let nearest = Infinity;
  for (const key of reached) nearest = Math.min(nearest, away(key, x, z));
  if (nearest <= reach - SPARE) continue;
  wrong++;
  console.log(`${id}: the nearest way past ${name} is ${nearest.toFixed(0)} m away, and its reach is ${reach} m`);
}
console.log(`${STAMPS.length} stamps checked, ${wrong} to change. ${reached.size} of ${links.size} spots on the streets can be reached.`);
process.exitCode = wrong ? 1 : 0;
