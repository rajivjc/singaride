import type { Blocker, World } from '../../core/module.ts';
import { pointOn, type Path, type Spot } from './paths.ts';

/** Metres between the places along a path that are looked at. */
export const EVERY = 1.5;
/** Metres between the places looked at across it. */
const ACROSS = 0.4;
/** How far beside the mapped line its pavement may be, in metres. */
const ASIDE = 2.6;
/** The most road without a pavement that people cross, in metres. Further along it nobody walks. */
const MOST_ROAD = 14;
/** Room kept from walls and railings. */
const CLEAR = 0.28;

export interface Room {
  /** The longest stretch that can be walked, in metres from the start. */
  from: number;
  to: number;
  /** For each place along the path, how far people can be from its line: least and most, positive to the right of its direction. */
  sides: Float32Array;
}

const place: Spot = { x: 0, y: 0, z: 0, dx: 0, dz: 0 };

/** Whether two stretches cross, each from a to b. */
function cross(ax: number, az: number, bx: number, bz: number, cx: number, cz: number, dx: number, dz: number): boolean {
  const side = (px: number, pz: number, qx: number, qz: number, rx: number, rz: number): number => (qx - px) * (rz - pz) - (qz - pz) * (rx - px);
  return side(ax, az, bx, bz, cx, cz) * side(ax, az, bx, bz, dx, dz) < 0 && side(cx, cz, dx, dz, ax, az) * side(cx, cz, dx, dz, bx, bz) < 0;
}

/** Whether a wall, a railing or a building's side is between two points. */
export function parted(blockers: readonly Blocker[], y: number, ax: number, az: number, bx: number, bz: number): boolean {
  for (const b of blockers) {
    if (b.kind === 'circle' || b.bottom > y + 1.6 || b.top < y + 0.25) continue;
    if (b.kind === 'wall') {
      if (cross(ax, az, bx, bz, b.ax, b.az, b.bx, b.bz)) return true;
      continue;
    }
    const p = b.points;
    for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (cross(ax, az, bx, bz, p[j]!, p[j + 1]!, p[i]!, p[i + 1]!)) return true;
  }
  return false;
}

/**
 * Finds where people can walk along a path: on paving, off the road, and on one side of anything that stands in it.
 * Null while the map there is still loading.
 */
export function roomOn(path: Path, world: World, blocked: (x: number, z: number, y: number, room: number, near: readonly Blocker[]) => boolean): Room | null {
  const steps = Math.max(1, Math.ceil(path.length / EVERY));
  const sides = new Float32Array((steps + 1) * 2);
  // Cars and people share a lane, and a crossing is on the road.
  const onRoad = path.kind === 'crossing' || path.kind === 'lane';
  const reach = path.half + (onRoad ? 0 : ASIDE);
  let best = { from: 0, to: -1 };
  let start = -1;
  let last = -1;
  let road = 0;
  let before = null as { x: number; z: number; mid: number } | null;
  const close = (): void => {
    if (start >= 0 && last - start > best.to - best.from) best = { from: start, to: last };
    start = -1;
    before = null;
  };
  for (let i = 0; i <= steps; i++) {
    const s = (i / steps) * path.length;
    const { x, y, z, dx, dz }: Spot = pointOn(path, s, place);
    if (world.status(x, z) === 'loading') return null;
    const near = world.blockersNear(x, z, reach + 2.5);
    // 2 on paving or a lawn, 1 on the road, 0 where nobody can be.
    const kind = (u: number): number => {
      const [px, pz] = [x + dz * u, z - dx * u];
      const g = world.groundAt(px, pz, y + 0.3);
      if (!g || !g.surface.rideable || Math.abs(g.height - y) > 0.6 || blocked(px, pz, y, CLEAR, near)) return 0;
      return onRoad || g.deck || g.surface.name !== 'road' ? 2 : 1;
    };
    let found = null as { lo: number; hi: number; cost: number } | null;
    const look = (n: number): void => {
      let from = NaN;
      for (let k = -n; k <= n + 1; k++) {
        const u = k * ACROSS;
        const good = k <= n && kind(u) === 2;
        if (good && Number.isNaN(from)) from = u;
        if (good || Number.isNaN(from)) continue;
        const [lo, hi] = [from, u - ACROSS];
        from = NaN;
        const mid: number | undefined = before?.mid;
        const cost: number = Math.max(lo, 0, -hi) + (mid === undefined ? 0 : 0.6 * Math.max(lo - mid, 0, mid - hi));
        if (!found || cost < found.cost) found = { lo, hi, cost };
      }
    };
    look(Math.ceil(path.half / ACROSS));
    // The pavement may be beside the line.
    if (!found && !onRoad) look(Math.ceil(reach / ACROSS));
    if (found) road = 0;
    else if (kind(0) === 1 && road + EVERY <= MOST_ROAD) {
      road += EVERY;
      found = { lo: 0, hi: 0, cost: 0 };
    } else {
      // The road that led here goes nowhere, so nobody sets out along it.
      last -= road;
      road = 0;
      close();
      continue;
    }
    // No wider than the path, and as near its line as can be.
    let { lo, hi } = found;
    const { half } = path;
    if (hi < -half) lo = Math.max(lo, hi - half * 2);
    else if (lo > half) hi = Math.min(hi, lo + half * 2);
    else [lo, hi] = [Math.max(lo, -half), Math.min(hi, half)];
    const mid = (lo + hi) / 2;
    const [mx, mz] = [x + dz * mid, z - dx * mid];
    if (before && parted(near, y, before.x, before.z, mx, mz)) close();
    sides[i * 2] = lo;
    sides[i * 2 + 1] = hi;
    if (start < 0) start = s;
    last = s;
    before = { x: mx, z: mz, mid };
  }
  close();
  return { ...best, sides };
}

/** Where someone who wants to be `wish` metres right of the path's line can be, `s` metres along it. */
export function keepWithin({ sides }: Room, path: Path, s: number, wish: number): number {
  const steps = sides.length / 2 - 1;
  const at = Math.min(steps, Math.max(0, (s / path.length) * steps));
  const i = Math.min(steps - 1, Math.floor(at));
  const t = at - i;
  const [lo0, hi0, lo1, hi1] = [sides[i * 2]!, sides[i * 2 + 1]!, sides[i * 2 + 2]!, sides[i * 2 + 3]!];
  // Early into a narrow part and late out of it, so that nobody cuts a corner.
  let [lo, hi] = [Math.max(lo0, lo1), Math.min(hi0, hi1)];
  if (lo > hi) [lo, hi] = [lo0 * (1 - t) + lo1 * t, hi0 * (1 - t) + hi1 * t];
  const { half } = path;
  // In a narrow place people still keep left, only closer together.
  return hi - lo < half * 1.2 ? lo + ((wish + half) / (half * 2)) * (hi - lo) : Math.min(hi, Math.max(lo, wish));
}
