/**
 * Checks that a rider can earn every stamp: a street or path that can be reached from where
 * the ride starts has to come well within the reach of each place.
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
/** Where the ride starts, as in src/core/app.ts. */
const START = { lat: 1.28805, lon: 103.85437 };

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
const { e, n } = wgs84ToSvy21(START.lat, START.lon);
const start = svy21ToWorld(e, n);
const away = (key: string, x: number, z: number): number => Math.hypot(middle(key)[0] - x, middle(key)[1] - z);
const first = [...links.keys()].reduce((a, b) => (away(b, start.x, start.z) < away(a, start.x, start.z) ? b : a));
const reached = new Set([first]);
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
