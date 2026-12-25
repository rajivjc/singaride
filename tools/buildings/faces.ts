/** Which way a wall looks, in the words that surveys use: a street's name or a compass point. */
import { nearestOn, type City, type Street } from './city.ts';
import type { P } from './shape.ts';

/** How far a wall may stand back from a road's edge and still face it. */
const REACH = 34;
const COMPASS: Record<string, number> = { north: 0, 'north-east': 45, east: 90, 'south-east': 135, south: 180, 'south-west': -135, west: -90, 'north-west': -45 };

const MAIN = new Set(['trunk', 'primary', 'secondary', 'tertiary']);
/** What `faces` may name besides streets and compass points. */
const SORTS: Record<string, (s: Street) => boolean> = {
  'a main road': (s) => MAIN.has(s.class),
  'a street': (s) => s.class !== 'service' && !MAIN.has(s.class),
  'a back lane': (s) => s.class === 'service',
};

/** A wall from a to b, and the way out of the building. */
export interface Wall {
  a: P;
  b: P;
  nx: number;
  nz: number;
}

const bearing = (e: Wall): number => (Math.atan2(e.nx, -e.nz) * 180) / Math.PI;

/** Whether a wall looks out on a street that `wanted` accepts. */
export function looksOn(edge: Wall, city: Pick<City, 'streetsNear'>, wanted: (s: Street) => boolean): boolean {
  const [x, z] = [(edge.a[0] + edge.b[0]) / 2 + edge.nx, (edge.a[1] + edge.b[1]) / 2 + edge.nz];
  return city.streetsNear(x, z, REACH + 14).some((s) => {
    if (s.kind !== 'road' || s.level !== 0 || !wanted(s)) return false;
    const q = nearestOn(s, x, z);
    return q.distance - s.width / 2 < REACH && (q.x - x) * edge.nx + (q.z - z) * edge.nz > q.distance * 0.6;
  });
}

/** Whether a wall looks towards `face`. */
export function facing(edge: Wall, city: Pick<City, 'streetsNear'>, face: string): boolean {
  const way = COMPASS[face];
  return way !== undefined ? Math.cos(((bearing(edge) - way) * Math.PI) / 180) > 0.76 : looksOn(edge, city, SORTS[face] ?? ((s) => s.name === face));
}
