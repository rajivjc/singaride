import type { Blocker, World } from '../../core/module.ts';

export type Ground = Pick<World, 'groundAt' | 'blockersNear' | 'status'>;
/** All that is needed to stand somewhere. */
export type Underfoot = Pick<World, 'groundAt'>;
export interface Spot { x: number; y: number; z: number }
const TAU = Math.PI * 2;
const PAVED = new Set(['footpath', 'plaza', 'boardwalk']);
export const SOFT = new Set(['footpath', 'plaza', 'boardwalk', 'grass', 'land', 'sand', 'cyclepath']);

function toSegment(x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const [ex, ez] = [bx - ax, bz - az];
  const t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)));
  return Math.hypot(ax + ex * t - x, az + ez * t - z);
}
function awayFrom(b: Blocker, x: number, z: number): number {
  if (b.kind === 'circle') return Math.hypot(b.x - x, b.z - z) - b.radius;
  if (b.kind === 'wall') return toSegment(x, z, b.ax, b.az, b.bx, b.bz);
  const p = b.points;
  let inside = false;
  let least = Infinity;
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const [ax, az, bx, bz] = [p[j]!, p[j + 1]!, p[i]!, p[i + 1]!];
    least = Math.min(least, toSegment(x, z, ax, az, bx, bz));
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside ? -least : least;
}
/** Metres to the nearest solid thing that is at least knee high, or `reach` if there is none so near. */
export function clearance(world: Pick<World, 'blockersNear'>, x: number, y: number, z: number, reach: number): number {
  let least = reach;
  for (const b of world.blockersNear(x, z, reach)) {
    if (b.bottom > y + 1 || b.top < y + 0.12) continue;
    least = Math.min(least, awayFrom(b, x, z));
  }
  return least;
}
/** Height to stand at, if an animal could. */
export function footing(world: Pick<World, 'groundAt'>, x: number, z: number, near: number, where: ReadonlySet<string> = SOFT): number | null {
  const g = world.groundAt(x, z, near);
  return g && where.has(g.surface.name) && Math.abs(g.height - near) < 3 && g.ny > 0.9 ? g.height : null;
}
const level = (world: Ground, x: number, z: number): number | null => world.groundAt(x, z, -Infinity)?.height ?? null;

/** Goes round a point in wider and wider rings and returns the best place, by `score`. Null scores don't count. */
function search(x: number, z: number, reach: number, turn: number, score: (x: number, z: number, away: number) => [number, Spot] | null): Spot | null {
  let best: Spot | null = null;
  let top = -Infinity;
  for (let r = 0; r <= reach; r += Math.max(0.8, reach / 16)) {
    const steps = r === 0 ? 1 : Math.min(28, Math.ceil((TAU * r) / 1.3));
    for (let i = 0; i < steps; i++) {
      const a = turn * TAU + (i / steps) * TAU;
      const found = score(x + Math.cos(a) * r, z + Math.sin(a) * r, r);
      if (found && found[0] > top) [top, best] = [found[0], found[1]];
    }
  }
  return best;
}

/** On paving, close to a wall but not touching it: where street cats sit. */
export function besideWall(world: Ground, x: number, z: number, reach: number, turn: number): Spot | null {
  const start = level(world, x, z);
  if (start === null) return null;
  return search(x, z, reach, turn, (px, pz, away) => {
    const y = footing(world, px, pz, start + 0.5, PAVED);
    if (y === null) return null;
    const room = clearance(world, px, y, pz, 2);
    if (room < 0.42 || room > 1.2) return null;
    return [-Math.abs(room - 0.6) * 4 - away * 0.12, { x: px, y, z: pz }];
  });
}
/** Open paving with room for a flock. */
export function openGround(world: Ground, x: number, z: number, reach: number, turn: number, room = 1.6, where = PAVED): Spot | null {
  const start = level(world, x, z);
  if (start === null) return null;
  return search(x, z, reach, turn, (px, pz, away) => {
    const y = footing(world, px, pz, start + 0.5, where);
    if (y === null) return null;
    const c = clearance(world, px, y, pz, room);
    return c < room * 0.6 ? null : [c * 2 - away * 0.15, { x: px, y, z: pz }];
  });
}
/** Height of the bay, the river and the lakes. The ground tiles slope down to it from the quays, but the walls drop straight in. */
export const WATER = 0.8;
/** Whether there is open water here, bridges or not. */
export function onWater(world: Pick<World, 'groundAt'>, x: number, z: number): boolean {
  const low = world.groundAt(x, z, -Infinity);
  return low?.surface.name === 'water';
}

export interface Shore extends Spot {
  /** The shortest way to the water, and how many metres to its edge. */
  dx: number;
  dz: number;
  edge: number;
}
/** On land with a stretch of water beside it. */
export function shore(world: Ground, x: number, z: number, reach: number, turn: number, back = 1.2): Shore | null {
  const start = level(world, x, z);
  if (start === null) return null;
  let found: Shore | null = null;
  let top = -Infinity;
  search(x, z, reach, turn, (px, pz, away) => {
    const y = footing(world, px, pz, start + 0.5);
    if (y === null || !world.groundAt(px, pz, y) || world.groundAt(px, pz, y)!.deck) return null;
    let [edge, dx, dz] = [Infinity, 0, 0];
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TAU;
      const [ax, az] = [Math.cos(a), Math.sin(a)];
      // There has to be a pool of it, not a drain.
      if (![back + 2.5, back + 5, back + 9].every((d) => onWater(world, px + ax * d, pz + az * d))) continue;
      let [dry, wet] = [0, back + 2.5];
      for (let n = 0; n < 7; n++) {
        const mid = (dry + wet) / 2;
        if (onWater(world, px + ax * mid, pz + az * mid)) wet = mid;
        else dry = mid;
      }
      if (wet < edge) [edge, dx, dz] = [wet, ax, az];
    }
    if (edge > back + 1.5 || edge < back * 0.5) return null;
    // Only what stands on the land counts, not the wall along the edge.
    const room = clearance(world, px - dx * 0.6, y, pz - dz * 0.6, 1.2);
    if (room < 0.4) return null;
    const score = room * 2 - Math.abs(edge - back) - away * 0.12;
    if (score <= top) return null;
    [top, found] = [score, { x: px, y, z: pz, dx, dz, edge }];
    return [score, found];
  });
  return found;
}

/** Whether something can walk straight there without leaving the pavement or squeezing past a wall. */
export function clearWalk(world: Ground, a: Spot, b: Spot, where: ReadonlySet<string> = SOFT, room = 0.2): boolean {
  const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.5));
  for (let i = 1; i <= steps; i++) {
    const [x, z] = [a.x + ((b.x - a.x) * i) / steps, a.z + ((b.z - a.z) * i) / steps];
    const y = footing(world, x, z, a.y + 0.4, where);
    if (y === null || Math.abs(y - a.y) > 0.4 || clearance(world, x, y, z, room) < room) return false;
  }
  return true;
}

/** Whether a bird can fly straight from one point to another without hitting a wall. */
export function clearFlight(world: Pick<World, 'blockersNear'>, a: Spot, b: Spot): boolean {
  const length = Math.hypot(b.x - a.x, b.z - a.z);
  const steps = Math.ceil(length / 3);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const [x, y, z] = [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t];
    for (const c of world.blockersNear(x, z, 1)) if (c.kind === 'ring' && c.bottom < y && c.top > y - 0.4 && awayFrom(c, x, z) < 0.8) return false;
  }
  return true;
}
