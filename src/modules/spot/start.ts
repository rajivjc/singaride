import type { World } from '../../core/module.ts';
import { inTheWay } from '../photo/rig.ts';
import { PLACES, type Place } from '../screens/places.ts';
import { FOUND } from './heat.ts';

/** Metres to a spot between which one may simply begin where one is. */
export const NEAR = 130;
export const FAR = 1100;
/** The best way off for a start. */
const IDEAL = 420;

const away = (p: { x: number; z: number }, q: { x: number; z: number }): number => Math.hypot(p.x - q.x, p.z - q.z);

/** Where the search begins: a known place not far off. */
export function startFor(spot: { name?: string; x: number; z: number }): Place | null {
  const fits = PLACES.filter((p) => p.name !== spot.name && away(p, spot) >= NEAR && away(p, spot) <= FAR);
  return fits.sort((a, b) => Math.abs(away(a, spot) - IDEAL) - Math.abs(away(b, spot) - IDEAL))[0] ?? null;
}

/** Steps outwards, as shares of a reach. */
const RINGS = [0, 0.35, 0.7, 1];
const ROUND = 8;

/** Somewhere to stand on a bike within `reach` metres, or null. Roofs, walls and water don't count. */
export function standNear(world: Pick<World, 'groundAt' | 'blockersNear'>, x: number, z: number, reach: number): { x: number; z: number } | null {
  for (const ring of RINGS) {
    for (let i = 0; i < (ring === 0 ? 1 : ROUND); i++) {
      const angle = (i * 2 * Math.PI) / ROUND;
      const [px, pz] = [x + Math.sin(angle) * ring * reach, z - Math.cos(angle) * ring * reach];
      const ground = world.groundAt(px, pz, -Infinity) ?? world.groundAt(px, pz, Infinity);
      if (ground?.surface.rideable && !inTheWay(world.blockersNear(px, pz, 1), px, ground.height + 1, pz, false)) return { x: px, z: pz };
    }
  }
  return null;
}
/** Whether someone on a bike can find a picture taken here. */
export const canBeFound = (world: Pick<World, 'groundAt' | 'blockersNear'>, x: number, z: number): boolean => standNear(world, x, z, FOUND * 0.75) !== null;

/** For a corner without a known place near it: off in some direction where one can stand. */
export function startAround(world: Pick<World, 'groundAt' | 'blockersNear'>, spot: { x: number; z: number }): { x: number; z: number } | null {
  for (const metres of [380, 280, 200]) {
    for (let i = 0; i < ROUND; i++) {
      // Turned by the spot itself, so that it isn't always the same side.
      const angle = ((i * 3 + Math.abs(Math.round(spot.x))) % ROUND) * (Math.PI / 4);
      const found = standNear(world, spot.x + Math.sin(angle) * metres, spot.z - Math.cos(angle) * metres, 30);
      if (found) return found;
    }
  }
  return null;
}
