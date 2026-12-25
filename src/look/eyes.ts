import type { Blocker, Rider, World } from '../core/module.ts';
import { SUN_DIRECTION } from './sky.ts';

/** How much brighter the picture gets when everything ahead is in shade. */
const BOOST = 0.85;
/** Seconds for eyes to get most of the way used to a change. */
const SETTLE = 1.2;
/** How far towards the sun to look for buildings, in metres. */
const REACH = 260;
/** It asks for what is near the line one piece at a time, each this long. */
const PIECE = 26;
/** Metres ahead and to the right of the rider. One is checked per frame. */
const SPOTS = [[2, 0], [14, -4], [14, 4], [30, -7], [30, 7], [50, 0], [6, -3], [6, 3]] as const;

const flat = Math.hypot(SUN_DIRECTION.x, SUN_DIRECTION.z);
const sunX = SUN_DIRECTION.x / flat;
const sunZ = SUN_DIRECTION.z / flat;
const climb = SUN_DIRECTION.y / flat;

/** Whether a building stands between a point and the sun. Trees are left out. */
export function inShade(world: Pick<World, 'blockersNear'>, x: number, y: number, z: number): boolean {
  for (let far = PIECE / 2; far < REACH; far += PIECE) {
    if (blocked(world.blockersNear(x + sunX * far, z + sunZ * far, PIECE / 2), x, y, z)) return true;
  }
  return false;
}

function blocked(blockers: Blocker[], x: number, y: number, z: number): boolean {
  for (const b of blockers) {
    if (b.kind !== 'ring' || b.top < y + 3) continue;
    const { points } = b;
    for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
      const ax = points[j]! - x;
      const az = points[j + 1]! - z;
      const ex = points[i]! - x - ax;
      const ez = points[i + 1]! - z - az;
      const cross = sunX * ez - sunZ * ex;
      if (Math.abs(cross) < 1e-9) continue;
      const along = (ax * ez - az * ex) / cross;
      const s = (ax * sunZ - az * sunX) / cross;
      if (along <= 0 || s < 0 || s > 1) continue;
      const height = y + along * climb;
      if (height >= b.bottom && height <= b.top) return true;
    }
  }
  return false;
}

/** Opens up the exposure in the shade of towers, as eyes and cameras do. */
export function createEyes(): (rider: Readonly<Rider>, world: Pick<World, 'blockersNear'>, dt: number) => number {
  const shaded = SPOTS.map(() => 0);
  let next = 0;
  let used = 0;
  const look = (rider: Readonly<Rider>, world: Pick<World, 'blockersNear'>, i: number): void => {
    const [ahead, side] = SPOTS[i]!;
    const s = Math.sin(rider.heading);
    const c = Math.cos(rider.heading);
    const { x, y, z } = rider.position;
    shaded[i] = inShade(world, x + s * ahead + c * side, y + 1, z - c * ahead + s * side) ? 1 : 0;
  };
  return (rider, world, dt) => {
    look(rider, world, next);
    next = (next + 1) % SPOTS.length;
    const target = shaded.reduce((a, b) => a + b, 0) / SPOTS.length;
    used += (target - used) * (1 - Math.exp(-dt / SETTLE));
    return 1 + BOOST * used;
  };
}
