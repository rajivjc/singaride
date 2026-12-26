/** 中峇鲁市场 (Tiong Bahru Market), drawn stroke by stroke as raised letters. */
import type { Mesh, Paint, V3 } from '../buildings/mesh.ts';

/** x and y of both ends of each stroke, with y down, on a square of 10. */
type Stroke = readonly [number, number, number, number];
const STROKES: Record<string, readonly Stroke[]> = {
  中: [[1.4, 2.8, 8.6, 2.8], [1.6, 2.8, 1.8, 6.8], [8.4, 2.8, 8.2, 6.8], [1.6, 6.5, 8.4, 6.5], [5, 0.3, 5, 9.8]],
  峇: [[5, 0.2, 5, 3], [2, 1.2, 2, 3.2], [8, 1.2, 8, 3.2], [2, 3.1, 8, 3.1], [5, 3.6, 0.6, 6.6], [5, 3.6, 9.4, 6.6], [3.2, 6, 6.8, 6], [2.6, 7.2, 7.4, 7.2], [2.6, 7.2, 2.7, 9.8], [7.4, 7.2, 7.3, 9.8], [2.6, 9.5, 7.4, 9.5]],
  鲁: [[4, 0.1, 1.6, 2.2], [3.6, 0.9, 6.6, 0.9], [6.6, 0.9, 5.4, 2.1], [2, 2.1, 8, 2.1], [2, 2.1, 2.1, 4.9], [8, 2.1, 7.9, 4.9], [2, 3.4, 8, 3.4], [2, 4.7, 8, 4.7], [5, 2.1, 5, 4.7], [0.6, 5.8, 9.4, 5.8], [2.6, 6.8, 7.4, 6.8], [2.6, 6.8, 2.7, 9.9], [7.4, 6.8, 7.3, 9.9], [2.6, 8.2, 7.4, 8.2], [2.6, 9.6, 7.4, 9.6]],
  市: [[4.6, 0.2, 5.4, 1.6], [0.8, 2.3, 9.2, 2.3], [2, 4.1, 8, 4.1], [2, 4.1, 2, 8.4], [8, 4.1, 8, 8.2], [8, 8.2, 7, 7.9], [5, 2.3, 5, 9.9]],
  场: [[0.5, 3.4, 3.7, 3.4], [2.1, 0.9, 2.1, 7.2], [0.3, 8, 3.9, 6.6], [4.6, 1.2, 8.2, 1.2], [8.2, 1.2, 4.6, 4.4], [4.6, 4.4, 9.3, 4.4], [9.3, 4.4, 8.5, 9.2], [8.5, 9.2, 7.2, 8.6], [6.3, 4.8, 3.9, 8], [7.9, 4.8, 5.2, 9.6]],
};
export const MARKET_NAME = '中峇鲁市场';

/** One character. `at` gives the point `u` metres right and `y` metres up from its lower left corner. */
export function character(mesh: Mesh, letter: string, size: number, at: (u: number, y: number) => V3, paint: Paint): void {
  const half = 0.42;
  for (const [x0, y0, x1, y1] of STROKES[letter]!) {
    const long = Math.hypot(x1 - x0, y1 - y0);
    const [dx, dy] = [((x1 - x0) / long) * half, ((y1 - y0) / long) * half];
    const p = (x: number, y: number): V3 => at((x / 10) * size, ((10 - y) / 10) * size);
    // Anticlockwise from the front, whichever way the stroke runs: y points down here.
    mesh.quad(p(x0 - dx - dy, y0 - dy + dx), p(x1 + dx - dy, y1 + dy + dx), p(x1 + dx + dy, y1 + dy - dx), p(x0 - dx + dy, y0 - dy - dx), paint, [0, 0, 0.1, 0.1]);
  }
}
