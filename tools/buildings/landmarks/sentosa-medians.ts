/**
 * The strips between the lanes of Artillery Avenue and Gateway Avenue: a clipped hedge along
 * nearly the whole length, posts grown over with ivy, and a few slim conifers, as photos show
 * them. Guessed: where exactly each post and gap is. The loose leaves on the posts are planted
 * by tools/trees/thickets.ts, which has to run again when they move.
 */
import { svy21ToWorld, tileOrigin } from '../../../src/world/grid.ts';
import { nearestOn, type City } from '../city.ts';
import type { Site } from '../generic.ts';
import type { P } from '../shape.ts';
import { within } from './green-walls.ts';
import type { Landmark } from './index.ts';
import { mix, paint } from './kit.ts';
import { BRONZE, DEEP, GREEN, bush } from './sentosa-gateway-beds.ts';

const ROADS = ['Artillery Avenue', 'Gateway Avenue'];
/** Length of one piece of hedge, and how many of them there are from one post to the next. */
const PIECE = 4.6;
const POSTS = 7;
const POLE = paint('#3d4240', 'metal');
const BARK = paint('#5d4a3a');
/** Easting and northing where conifers stand, one in each gap near by. */
const CONIFERS = svy21ToWorld(27105, 25948);

export interface Piece { at: P; t: P; wide: number; k: number }

/** Pieces of the strip between the lanes, in and near a tile. */
export function strips(city: City, tx: number, ty: number): Piece[] {
  const o = tileOrigin(tx, ty);
  const all = city.streetsNear(o.x + 128, o.z + 128, 190).filter((s) => s.level === 0);
  const found: Piece[] = [];
  for (const own of all) {
    if (!ROADS.includes(own.name ?? '')) continue;
    const others = all.filter((s) => s.name === own.name && s.id > own.id);
    if (!others.length) continue;
    for (let i = 0; i + 1 < own.points.length; i++) {
      const [a, b] = [own.points[i]!, own.points[i + 1]!];
      const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const n = Math.max(1, Math.round(length / 0.5));
      for (let j = 0; j < n; j++) {
        const [x, z] = [mix(a[0], b[0], (j + 0.5) / n), mix(a[2], b[2], (j + 0.5) / n)];
        for (const other of others) {
          const q = nearestOn(other, x, z);
          const wide = q.distance - own.width / 2 - other.width / 2;
          if (wide < 1.5 || wide > 7) continue;
          const [ux, uz] = [(q.x - x) / q.distance, (q.z - z) / q.distance];
          const t: P = [(b[0] - a[0]) / length, (b[2] - a[2]) / length];
          // Straight across only: at the ends of a strip the nearest point lies ahead.
          if (Math.abs(ux * t[0] + uz * t[1]) > 0.25) continue;
          const by = own.width / 2 + wide / 2;
          const at: P = [x + ux * by, z + uz * by];
          if (found.some((p) => Math.hypot(p.at[0] - at[0], p.at[1] - at[1]) < PIECE + 0.05)) continue;
          const clear = [-1, -0.5, 0, 0.5, 1].every((s) => {
            const [px, pz] = [at[0] + (t[0] * s * PIECE) / 2, at[1] + (t[1] * s * PIECE) / 2];
            return city.isOpenGround(px, pz) && !all.some((s2) => nearestOn(s2, px, pz).distance < s2.width / 2 + 0.25);
          });
          if (clear) found.push({ at, t, wide, k: 0 });
        }
      }
    }
  }
  // Numbered by place, so that every tile gives a piece the same number.
  return found.map((p) => ({ ...p, k: Math.floor((p.at[0] * 0.8 - p.at[1] * 0.6) / PIECE) }));
}

const mod = (k: number, n: number): number => ((k % n) + n) % n;
/** Whether an ivy post stands here instead of the hedge. */
export const post = ({ k }: Piece): boolean => mod(k, POSTS) === 0;
export const POST_HIGH = 4.4;

function build(site: Site, tx: number, ty: number): void {
  const { city, mesh } = site;
  for (const piece of strips(city, tx, ty)) {
    const { at, t, wide, k } = piece;
    if (!within(tx, ty, at)) continue;
    const [x, z] = [at[0] + site.dx, at[1] + site.dz];
    const y = city.groundAt(...at);
    if (post(piece)) {
      mesh.turned(x, z, [[0.09, y], [0.07, y + POST_HIGH + 1.4], [0, y + POST_HIGH + 1.45]], 6, POLE);
      bush(site, x, z, y, t, 0.85, 0.85, POST_HIGH, 3, DEEP);
      bush(site, x, z, y, t, 2.1, Math.min(1.5, wide - 0.8), 0.45, 1, BRONZE);
    } else if (mod(k, POSTS) === 3) {
      if (Math.hypot(at[0] - CONIFERS.x, at[1] - CONIFERS.z) > 75) continue; // Room for a tree.
      mesh.turned(x, z, [[0.13, y], [0.1, y + 1.6]], 6, BARK);
      const high = 7 + mod(k, 5) * 0.7;
      for (const [from, across, tall] of [[0.9, 2.3, 3.6], [2.8, 1.8, 3.6], [4.8, 1.2, high - 4.8]] as const) bush(site, x, z, y + from, t, across, across, tall, 1, DEEP);
    } else {
      const deep = Math.max(0.75, Math.min(2, wide - 0.9));
      bush(site, x, z, y, t, PIECE + 0.25, deep, 0.72 + mod(k, 3) * 0.05, 6, mod(Math.floor(k / POSTS), 3) === 1 ? DEEP : GREEN);
    }
  }
}

export default {
  models: ['103_102', '104_102', '105_102', '105_101', '106_101', '106_100', '106_102'].map((tile) => {
    const [tx, ty] = tile.split('_').map(Number) as [number, number];
    return { name: `Hedges between the lanes in ${tile}`, tile, build: (site: Site) => build(site, tx, ty) };
  }),
} satisfies Landmark;
