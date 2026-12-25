import { TILE_SIZE } from '../../src/world/grid.ts';

/** How far past its own edge a tile looks. No tree cares about anything further off. */
export const MARGIN = 32;
export const SIZE = TILE_SIZE + 2 * MARGIN;
const DIAGONAL = Math.SQRT2;

/** Index of the 1 m cell holding a local position, or -1 outside the window. */
export function cellAt(x: number, z: number): number {
  const cx = Math.floor(x) + MARGIN;
  const cz = Math.floor(z) + MARGIN;
  return cx >= 0 && cz >= 0 && cx < SIZE && cz < SIZE ? cz * SIZE + cx : -1;
}

/** Marks the cells whose middle is inside a polygon. Rings are x, z pairs, holes included. */
export function fillPolygon(out: Uint8Array, rings: ArrayLike<number>[], value: number, dx = 0, dz = 0): void {
  let low = Infinity;
  let high = -Infinity;
  for (const r of rings) for (let i = 1; i < r.length; i += 2) [low, high] = [Math.min(low, r[i]!), Math.max(high, r[i]!)];
  const from = Math.max(0, Math.floor(low + dz + MARGIN));
  const to = Math.min(SIZE - 1, Math.ceil(high + dz + MARGIN));
  for (let row = from; row <= to; row++) {
    const z = row + 0.5 - MARGIN - dz;
    const cuts: number[] = [];
    for (const r of rings) {
      for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
        const [az, bz] = [r[j + 1]!, r[i + 1]!];
        if (az > z === bz > z) continue;
        cuts.push(r[j]! + ((z - az) / (bz - az)) * (r[i]! - r[j]!) + dx + MARGIN);
      }
    }
    cuts.sort((a, b) => a - b);
    for (let k = 0; k + 1 < cuts.length; k += 2) {
      const last = Math.min(SIZE - 1, Math.ceil(cuts[k + 1]! - 0.5) - 1);
      for (let c = Math.max(0, Math.ceil(cuts[k]! - 0.5)); c <= last; c++) out[row * SIZE + c] = value;
    }
  }
}

/** Marks the cells a wall runs through. */
export function fillWall(out: Uint8Array, ax: number, az: number, bx: number, bz: number): void {
  const steps = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) * 2));
  for (let i = 0; i <= steps; i++) {
    const cell = cellAt(ax + ((bx - ax) * i) / steps, az + ((bz - az) * i) / steps);
    if (cell >= 0) out[cell] = 1;
  }
}

/** Marks the cells whose middle is inside a circle, and always the one at its centre. */
export function fillCircle(out: Uint8Array, x: number, z: number, radius: number): void {
  const centre = cellAt(x, z);
  if (centre >= 0) out[centre] = 1;
  for (let cz = Math.floor(z - radius); cz <= z + radius; cz++) {
    for (let cx = Math.floor(x - radius); cx <= x + radius; cx++) {
      const cell = cellAt(cx, cz);
      if (cell >= 0 && Math.hypot(cx + 0.5 - x, cz + 0.5 - z) < radius) out[cell] = 1;
    }
  }
}

/** Distance in metres from each cell to the nearest marked one, to within a few percent. */
export function distances(marked: (cell: number) => boolean): Float32Array {
  const d = new Float32Array(SIZE * SIZE).fill(1e6);
  let any = false;
  for (let i = 0; i < d.length; i++) {
    if (!marked(i)) continue;
    d[i] = 0;
    any = true;
  }
  // Most tiles have no bridge, clearing or water, and this is the slowest part of planting.
  if (!any) return d;
  // Down and to the right, then up and to the left. `step` leads back to the cells already done.
  const pass = (first: number, step: 1 | -1): void => {
    const row = step * SIZE;
    for (let r = 0; r < SIZE; r++) {
      for (let c = 1; c < SIZE - 1; c++) {
        const i = first + step * (r * SIZE + c);
        let least = Math.min(d[i]!, d[i - step]! + 1);
        if (r > 0) least = Math.min(least, d[i - row]! + 1, d[i - row - step]! + DIAGONAL, d[i - row + step]! + DIAGONAL);
        d[i] = least;
      }
    }
  };
  pass(0, 1);
  pass(d.length - 1, -1);
  return d;
}
