import { tileId, tileOrigin, svy21ToWorld, wgs84ToSvy21 } from '../../world/grid.ts';
import type { Tile } from '../../world/tilefile.ts';
import type { Kind } from './rigs.ts';

/** Where a cat, a family or a flock lives. */
export interface Home {
  id: string;
  kind: Kind;
  x: number;
  z: number;
  count: number;
  /** How far from here to look for a good spot, in metres. */
  reach: number;
  /** Stands in the shallows, not on the bank. */
  wades?: boolean;
  /** 0 to 1, always the same for this home. */
  seed: number;
}

/** 0 to 1 from a few numbers, always the same for the same ones. */
export function chance(...parts: number[]): number {
  let h = 2166136261;
  for (const p of parts) h = Math.imul(h ^ Math.round(p * 16), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
const world = (lat: number, lon: number): { x: number; z: number } => {
  const { e, n } = wgs84ToSvy21(lat, lon);
  return svy21ToWorld(e, n);
};

type Row = [kind: Kind, lat: number, lon: number, count: number, reach: number, wades?: 'wades'];
/** Chosen by hand, beside the places people ride to first. Otters and egrets are where they are really seen. */
const PLACED: Row[] = [
  // Otters: the bay, the river, the barrage and the Gardens' lakes.
  ['otter', 1.28876, 103.85737, 6, 45], // Esplanade waterfront
  ['otter', 1.28393, 103.86351, 5, 40], // Dragonfly Lake
  ['otter', 1.29015, 103.84685, 5, 25], // Clarke Quay
  ['otter', 1.28264, 103.86908, 6, 30], // Bay South's lawns
  // Little egrets fish at the edge of quiet water.
  ['egret', 1.28281, 103.86264, 1, 40, 'wades'],
  ['egret', 1.28431, 103.86302, 1, 30, 'wades'],
  ['egret', 1.28155, 103.86993, 1, 50],
  ['egret', 1.28995, 103.84609, 1, 25],
  ['egret', 1.28860, 103.86150, 1, 30],
  ['egret', 1.28046, 103.87071, 1, 60],
  ['egret', 1.28730, 103.85267, 1, 35],
  // Cats that the shopkeepers feed.
  ['cat', 1.27943, 103.8437, 2, 16], // Duxton Hill
  ['cat', 1.30104, 103.85888, 2, 14], // Haji Lane
  ['cat', 1.30143, 103.8598, 1, 20], // Bussorah Street
  ['cat', 1.30215, 103.8589, 1, 16], // Sultan Mosque
  ['cat', 1.2813, 103.8458, 1, 16], // Ann Siang Hill
  ['cat', 1.28048, 103.8442, 2, 18], // Behind the Buddha Tooth Relic Temple
  ['cat', 1.28365, 103.8436, 1, 14], // Pagoda Street
  ['cat', 1.2866, 103.8494, 1, 16], // Boat Quay
  ['cat', 1.28101, 103.84188, 1, 18], // Keong Saik Road
  ['cat', 1.29017, 103.84626, 1, 18], // Clarke Quay
  ['cat', 1.2989, 103.8555, 1, 20], // Bugis
  // Pigeons where there are crumbs.
  ['pigeon', 1.2811, 103.8443, 12, 22], // Buddha Tooth Relic Temple's square
  ['pigeon', 1.2838, 103.8513, 12, 22], // Raffles Place
  ['pigeon', 1.2909, 103.8545, 10, 25], // War Memorial Park
  ['pigeon', 1.28087, 103.8503, 9, 24], // Lau Pa Sat
  ['pigeon', 1.30165, 103.8597, 9, 20], // Bussorah Street
  ['pigeon', 1.2905, 103.8457, 9, 22], // Clarke Quay
  ['pigeon', 1.3003, 103.8558, 12, 25], // Bugis
  ['pigeon', 1.2887, 103.8556, 9, 28], // Esplanade
  // Mynahs near where the ride starts, so that nobody misses them.
  ['mynah', 1.28982, 103.85322, 3, 12],
  ['mynah', 1.28935, 103.85365, 2, 14],
];
export const PLACED_HOMES: readonly Home[] = PLACED.map(([kind, lat, lon, count, reach, wades]) => {
  const { x, z } = world(lat, lon);
  return { id: `${kind}@${lat},${lon}`, kind, x, z, count, reach, wades: wades === 'wades', seed: chance(x, z) };
});

/** Rows of old shophouses, where most street cats live. */
const SHOPHOUSES = ([
  [1.2822, 103.8443, 330], [1.2795, 103.8425, 260], [1.3015, 103.8592, 260], [1.3075, 103.852, 500], [1.2868, 103.8494, 90], [1.2905, 103.8465, 110], [1.3108, 103.856, 350],
] as const).map(([lat, lon, reach]) => ({ ...world(lat, lon), reach }));
/** The busiest streets for the graphics card. Only the animals placed by hand live there. */
const QUIET = ([[1.2826, 103.8447, 130], [1.2868, 103.8545, 110]] as const).map(([lat, lon, reach]) => ({ ...world(lat, lon), reach }));
const within = (areas: readonly { x: number; z: number; reach: number }[], x: number, z: number): boolean => areas.some((a) => Math.hypot(a.x - x, a.z - z) < a.reach);

interface Line { kind: string; class: string; level?: number; points: number[] }
/** Metres of path for each pair of mynahs, and for each cat among shophouses. */
const [MYNAH_EVERY, CAT_EVERY] = [230, 170];

/** Homes along the paths of a ground tile. The same tile always gives the same ones. */
export function homesIn(tile: Tile): Home[] {
  const out: Home[] = [];
  const o = tileOrigin(tile.tx, tile.ty);
  for (const { kind, level = 0, points: p } of (tile.data?.['lines'] ?? []) as Line[]) {
    if (level !== 0 || (kind !== 'footpath' && kind !== 'plaza')) continue;
    for (let i = 3; i < p.length; i += 3) {
      const [ax, az, bx, bz] = [p[i - 3]! + o.x, p[i - 1]! + o.z, p[i]! + o.x, p[i + 2]! + o.z];
      const length = Math.hypot(bx - ax, bz - az);
      const at = chance(ax, az, bx, bz);
      const [x, z] = [ax + (bx - ax) * at, az + (bz - az) * at];
      if (within(QUIET, x, z)) continue;
      const roll = chance(bz, ax, at);
      const add = (home: Kind, count: number, reach: number): void => {
        out.push({ id: `${home}@${tileId(tile.tx, tile.ty)}/${out.length}`, kind: home, x, z, count, reach, seed: chance(x, z, 7) });
      };
      if (roll < length / MYNAH_EVERY) add('mynah', 2 + Math.floor(at * 2.2), 5);
      else if (within(SHOPHOUSES, x, z) && roll > 1 - length / CAT_EVERY) add('cat', 1, 7);
    }
  }
  return out;
}
