import type { World } from '../core/module.ts';

/** Metres looked at on each side of the wanted place. */
export const REACH = 60;
/** Metres between the points tried. */
const STEP = 0.5;
const SIDE = (2 * REACH) / STEP + 1;
/** A little more than half a step, so that no gap shows in a slanting wall. */
const MARGIN = 0.4;
/** Heights above the ground between which something stops a bike. */
const BIKE = { low: 0.4, high: 1.6 };
/** Metres. A link's height is rounded, and bridges can be rebuilt a little higher or lower. */
const SAME_DECK = 1;
const PATHS = new Set(['road', 'cyclepath', 'footpath', 'plaza', 'boardwalk']);

const Cell = { Unseen: 0, Shut: 1, Open: 2 };

/**
 * Many buildings are drawn only from outside, but have room for a bike between their
 * walls. If (x, z) is shut in like that, returns the nearest road or path outside.
 * Returns null if the place is fine, or if there is nothing better near by.
 * A place on a bridge or skyway at about height `y` is fine, whatever is below it.
 */
export function wayOut(world: Pick<World, 'groundAt' | 'blockersNear'>, x: number, z: number, y?: number): { x: number; z: number } | null {
  if (y !== undefined) {
    const deck = world.groundAt(x, z, y);
    if (deck?.deck && Math.abs(deck.height - y) < SAME_DECK) return null;
  }
  const cells = new Uint8Array(SIDE * SIDE);
  const at = (i: number, from: number): number => from + i * STEP - REACH;
  const floor = world.groundAt(x, z, -Infinity)?.height;
  if (floor === undefined) return null;

  for (const b of world.blockersNear(x, z, REACH * Math.SQRT2)) {
    if (b.bottom > floor + BIKE.high || b.top < floor + BIKE.low) continue;
    const [xs, zs] = b.kind === 'wall' ? [[b.ax, b.bx], [b.az, b.bz]]
      : b.kind === 'circle' ? [[b.x - b.radius, b.x + b.radius], [b.z - b.radius, b.z + b.radius]]
      : [b.points.filter((_, i) => i % 2 === 0), b.points.filter((_, i) => i % 2 === 1)];
    const range = (values: ArrayLike<number>, from: number): [number, number] => {
      const all = Array.from(values);
      return [
        Math.max(0, Math.floor((Math.min(...all) - MARGIN - from + REACH) / STEP)),
        Math.min(SIDE - 1, Math.ceil((Math.max(...all) + MARGIN - from + REACH) / STEP)),
      ];
    };
    const [i0, i1] = range(xs, x);
    const [j0, j1] = range(zs, z);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const [px, pz] = [at(i, x), at(j, z)];
        const hit = b.kind === 'wall' ? toSegment(px, pz, b.ax, b.az, b.bx, b.bz) < MARGIN
          : b.kind === 'circle' ? Math.hypot(px - b.x, pz - b.z) < b.radius + MARGIN
          : inRing(px, pz, b.points);
        if (hit) cells[j * SIDE + i] = Cell.Shut;
      }
    }
  }

  // Everything that can be reached from the edge of the square is outside.
  const queue: number[] = [];
  const open = (k: number): void => {
    if (cells[k] !== Cell.Unseen) return;
    cells[k] = Cell.Open;
    queue.push(k);
  };
  for (let i = 0; i < SIDE; i++) for (const k of [i, (SIDE - 1) * SIDE + i, i * SIDE, i * SIDE + SIDE - 1]) open(k);
  while (queue.length) {
    const k = queue.pop()!;
    const i = k % SIDE;
    if (i > 0) open(k - 1);
    if (i < SIDE - 1) open(k + 1);
    if (k >= SIDE) open(k - SIDE);
    if (k < SIDE * (SIDE - 1)) open(k + SIDE);
  }
  const middle = (SIDE * SIDE - 1) / 2;
  // Right beside a wall or a post is fine too: the bike makes itself room.
  const beside = [0, 1, -1, SIDE, -SIDE, 2, -2, 2 * SIDE, -2 * SIDE];
  if (beside.some((d) => cells[middle + d] === Cell.Open)) return null;

  let best: { x: number; z: number } | null = null;
  let nearest = Infinity;
  cells.forEach((cell, k) => {
    if (cell !== Cell.Open) return;
    const [px, pz] = [at(k % SIDE, x), at(Math.floor(k / SIDE), z)];
    const away = Math.hypot(px - x, pz - z);
    if (away >= nearest || !PATHS.has(world.groundAt(px, pz, -Infinity)?.surface.name ?? '')) return;
    nearest = away;
    best = { x: px, z: pz };
  });
  return best;
}

/** Metres from a point to a line between two points. */
export function toSegment(x: number, z: number, ax: number, az: number, bx: number, bz: number): number {
  const [dx, dz] = [bx - ax, bz - az];
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - t * dx, z - az - t * dz);
}

export function inRing(x: number, z: number, points: Float32Array): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 2; i < points.length; j = i, i += 2) {
    const [ax, az, bx, bz] = [points[i]!, points[i + 1]!, points[j]!, points[j + 1]!];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}
