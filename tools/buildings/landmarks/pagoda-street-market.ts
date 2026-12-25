/**
 * The market along Pagoda Street: souvenir stalls down both sides, a step away from
 * the shops behind them, with the middle of the lane left clear. Which stall stands
 * where, and what it sells, is made up.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { parseTileId, tileOrigin } from '../../../src/world/grid.ts';
import { unpackTile } from '../../../src/world/tilefile.ts';
import { ALL_WARES, STALL_DEPTH, stall, type Wares } from '../../shopfronts/stalls.ts';
import { dice } from '../../shopfronts/kit.ts';
import { ROOT } from '../city.ts';
import type { Site } from '../generic.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';

const TILES = ['113_115', '114_115'];
/** Between the shops' pillars and the back of a stall, for people on foot. */
const WALK = 1.25;
/** Between the middle of the lane and a stall's table. */
const CLEAR = 2.9;
/** Room round lamps, signs and boxes. */
const ROOM = 0.3;

/** Everything that stands in the street already: [x, z, radius] in world metres. */
const posts = (await Promise.all(TILES.map(async (id) => {
  const { tx, ty } = parseTileId(id);
  const o = tileOrigin(tx, ty);
  const tile = await unpackTile(new Uint8Array(await readFile(join(ROOT, 'public/tiles/street', `${id}.tile`))).buffer);
  const circles = tile.blockers?.circles ?? [];
  return Array.from({ length: circles.length / 5 }, (_, i) => [circles[i * 5]! + o.x, circles[i * 5 + 1]! + o.z, circles[i * 5 + 2]!] as const);
}))).flat();

function market(site: Site): void {
  const { city, dx, dz, blockers } = site;
  const [ox, oz] = [-dx, -dz];
  const seen = new Set<string>();
  /** How far the shops are from a point in the lane, or null where there are none. */
  const shops = (x: number, z: number, nx: number, nz: number): number | null => {
    for (let d = 3; d < 10; d += 0.1) {
      const [block] = city.over(x + nx * d, z + nz * d);
      if (block) return block.look.kind === 'shophouse' ? d : null;
    }
    return null;
  };
  for (const street of city.streetsNear(ox + 128, oz + 128, 120)) {
    const [first, last] = [street.points[0]!, street.points.at(-1)!];
    if (street.name !== 'Pagoda Street' || seen.has(first.join())) continue;
    seen.add(first.join());
    const total = Math.hypot(last[0] - first[0], last[2] - first[2]);
    if (total < 1) continue;
    /** The spot this far along the lane, and the way it runs there. */
    const along = (s: number): { x: number; z: number; ux: number; uz: number } => {
      let left = s;
      for (let i = 0; i + 1 < street.points.length; i++) {
        const [[ax, , az], [bx, , bz]] = [street.points[i]!, street.points[i + 1]!];
        const l = Math.hypot(bx - ax, bz - az);
        if (left <= l || i + 2 === street.points.length) return { x: ax + ((bx - ax) * left) / l, z: az + ((bz - az) * left) / l, ux: (bx - ax) / l, uz: (bz - az) / l };
        left -= l;
      }
      throw new Error('A street needs two points');
    };
    const length = street.points.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - street.points[i]![0], p[2] - street.points[i]![2]), 0);
    for (const side of [1, -1]) {
      let before: Wares | null = null;
      for (let s = 1; s < length - 1;) {
        const start = along(s);
        const roll = dice(`${Math.round(start.x)}/${Math.round(start.z)}/${side}`);
        const wide = 2.5 + roll(0) * 0.8;
        const { x, z, ux, uz } = along(Math.min(length, s + wide / 2));
        const [nx, nz] = [-uz * side, ux * side];
        const walls = [-0.5, -0.25, 0, 0.25, 0.5].map((t) => shops(x + ux * wide * t, z + uz * wide * t, nx, nz));
        const wall = Math.min(...walls.map((d) => d ?? 0));
        const back = wall - WALK;
        const front = back - STALL_DEPTH;
        const at = (t: number, d: number): P => [x + ux * t + nx * d + dx, z + uz * t + nz * d + dz];
        const taken = posts.some(([px, pz, r]) => {
          const [t, d] = [(px - x) * ux + (pz - z) * uz, (px - x) * nx + (pz - z) * nz];
          return Math.abs(t) < wide / 2 + r + ROOM && d > front - 0.35 - r - ROOM && d < back + r + ROOM;
        });
        if (front < CLEAR || taken || s + wide > length) {
          s += 0.4;
          continue;
        }
        // Each stall belongs to the tile its middle is in.
        if (roll(1) > 0.12 && x >= ox && x < ox + 256 && z >= oz && z < oz + 256) {
          const kinds = ALL_WARES.filter((k) => k !== before);
          const wares = kinds[Math.floor(roll(2) * kinds.length)]!;
          before = wares;
          const y = street.points[0]![1];
          // Customers face away from the middle, so left and right change with the side.
          const [left, right] = [-side * wide / 2, side * wide / 2];
          stall(site, { key: `${Math.round(x)}/${Math.round(z)}`, a: at(-left, back), b: at(-right, back), ground: y, wares });
          blockers.rings.push({ points: [at(left, back), at(right, back), at(right, front), at(left, front)], bottom: y - 0.5, top: y + 2.2 });
          const stand = (t: number, d: number, looksOut: boolean): void => {
            const [px, pz] = at(t, d);
            const turn = looksOut ? Math.atan2(-nx, -nz) : Math.atan2(nx, nz);
            site.standing?.push(...[px, y, pz, turn].map((v) => Math.round(v * 100) / 100), looksOut ? 0 : 1);
          };
          for (const t of [-0.28, 0.24]) stand(wide * t, front - 0.45, true);
          stand((roll(4) - 0.5) * wide * 0.5, back - 0.32, false);
        }
        s += wide + 0.35 + roll(3) ** 2 * 2.2;
      }
    }
  }
}

export default { models: TILES.map((tile) => ({ name: `Pagoda Street market ${tile}`, tile, build: market })) } satisfies Landmark;
