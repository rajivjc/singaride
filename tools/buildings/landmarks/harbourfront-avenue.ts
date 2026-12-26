/**
 * The gardens in front of the offices on Harbourfront Avenue, from street photos of April
 * 2023: rows of clipped mounds before the pale glass block, and beds of green
 * and dark red with slim conifers before the porch of the first tower. Guessed: the exact
 * place of each mound. They keep off every road and path on the map.
 */
import { svy21ToWorld, tileOrigin } from '../../../src/world/grid.ts';
import { nearestOn } from '../city.ts';
import type { Site } from '../generic.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { mix, paint } from './kit.ts';
import { BRONZE, DEEP, GREEN, WINE, bush } from './sentosa-gateway-beds.ts';

const BARK = paint('#5d4a3a');
type Leaves = typeof GREEN;

/** Rows beside a line of easting and northing: metres to its left (below 0: to its right), how long, deep and high one mound is, and the leaves in turn. */
export interface Row { out: number; long: number; deep: number; high: number; square: number; leaves: Leaves[] }
export interface Bed { line: P[]; rows: Row[]; conifers?: P[] }

const BEDS: Bed[] = [
  {
    // Beside the footpath along the pale block, towards the road.
    line: [[26326.5, 27580.5], [26348, 27633]],
    rows: [
      { out: 2.7, long: 4.4, deep: 1.7, high: 0.85, square: 3, leaves: [GREEN, GREEN, DEEP] },
      { out: 4.5, long: 5.2, deep: 1.7, high: 0.65, square: 3, leaves: [DEEP, GREEN] },
      { out: 6.3, long: 3.8, deep: 1.7, high: 0.8, square: 2, leaves: [GREEN, DEEP, GREEN] },
      { out: 8.1, long: 4.8, deep: 1.7, high: 0.6, square: 3, leaves: [DEEP] },
      { out: -2.7, long: 4.8, deep: 1.7, high: 0.75, square: 3, leaves: [GREEN, DEEP] },
      { out: -4.5, long: 3.6, deep: 1.7, high: 1, square: 2, leaves: [DEEP, GREEN, GREEN] },
      { out: -6.3, long: 5.4, deep: 1.7, high: 0.6, square: 3, leaves: [GREEN] },
    ],
    conifers: [[26331, 27600]],
  },
  {
    // Before the porch, rising from the road to the columns.
    line: [[26293, 27497], [26297.5, 27526]],
    rows: [
      { out: 6.6, long: 4.6, deep: 1.4, high: 0.55, square: 6, leaves: [GREEN] },
      { out: 5.1, long: 4.6, deep: 1.4, high: 0.7, square: 6, leaves: [WINE, WINE, GREEN] },
      { out: 1.9, long: 3.4, deep: 1.5, high: 0.95, square: 6, leaves: [GREEN, BRONZE] },
      { out: 0.2, long: 2.6, deep: 1.9, high: 1.9, square: 1, leaves: [BRONZE, DEEP, GREEN] },
    ],
    conifers: [[26294.4, 27506], [26295, 27510], [26295.6, 27514]],
  },
];

/** Plants beds in one tile, wherever the map leaves room. */
export function plant(site: Site, tx: number, ty: number, beds: Bed[]): void {
  const { city, mesh } = site;
  const o = tileOrigin(tx, ty);
  const near = city.streetsNear(o.x + 128, o.z + 128, 200).filter((s) => s.level === 0);
  /** Tile metres of a place, or null where it isn't this tile's or something else is there. */
  const free = (x: number, z: number, t: P, long: number, room: number): P | null => {
    if (x < o.x || x >= o.x + 256 || z < o.z || z >= o.z + 256) return null;
    for (const s of [-0.5, 0, 0.5]) {
      const [px, pz] = [x + t[0] * s * long, z + t[1] * s * long];
      if (!city.isOpenGround(px, pz) || near.some((w) => nearestOn(w, px, pz).distance < w.width / 2 + room)) return null;
    }
    return [x + site.dx, z + site.dz];
  };
  for (const bed of beds) {
    const [a, b] = bed.line.map(([e, n]) => svy21ToWorld(e, n)) as [{ x: number; z: number }, { x: number; z: number }];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const t: P = [(b.x - a.x) / length, (b.z - a.z) / length];
    for (const row of bed.rows) {
      const n = Math.floor(length / (row.long + 0.15));
      for (let i = 0; i < n; i++) {
        const s = (i + 0.5) / n;
        const [x, z] = [mix(a.x, b.x, s) + t[1] * row.out, mix(a.z, b.z, s) - t[0] * row.out];
        const at = free(x, z, t, row.long, row.deep / 2 + 0.2);
        if (at) bush(site, ...at, city.groundAt(x, z), t, row.long, row.deep, row.high, row.square, row.leaves[i % row.leaves.length]!);
      }
    }
    for (const [e, n] of bed.conifers ?? []) {
      const { x, z } = svy21ToWorld(e, n);
      const at = free(x, z, t, 0, 0.8);
      if (!at) continue;
      const y = city.groundAt(x, z);
      mesh.turned(...at, [[0.14, y], [0.1, y + 1.4]], 6, BARK);
      for (const [from, across, tall] of [[0.6, 2.6, 3.4], [2.4, 2.1, 3.4], [4.4, 1.4, 3]] as const) bush(site, ...at, y + from, t, across, across, tall, 1, DEEP);
    }
  }
}

export default {
  models: ['102_107', '103_107'].map((tile) => {
    const [tx, ty] = tile.split('_').map(Number) as [number, number];
    return { name: `Gardens on Harbourfront Avenue in ${tile}`, tile, build: (site: Site) => plant(site, tx, ty, BEDS) };
  }),
} satisfies Landmark;
