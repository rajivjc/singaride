/**
 * Along Maritime Square, the service road between the offices and the terminal at HarbourFront:
 * the bar that keeps tall lorries out, and the green wire fence around the lawn, partly hung
 * with green cloth. After street photos of April 2023. Guessed: where the fence ends.
 */
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { sides, spot } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';
import { patch, slab } from './marina-kit.ts';

const STEEL = paint('#b3b7b8', 'metal');
const YELLOW = paint('#e6bd1c', 'metal');
const BLACK = paint('#2b2b2c', 'metal');
const GREEN = paint('#1d6b50', 'metal');
const CLOTH = paint('#1f7d62');
const RED = paint('#c2362f');
const SIGN = paint('#e9e9e4');

/** Points of the fence in the tile, from west to east and then round the corner. */
const FENCE = [[26, 243.4], [99, 247.8], [100, 262]] as const;

function gate(site: Site): void {
  const { mesh, details } = site;
  const [x, z] = [11, 231.9];
  const y = groundAt(site, x, z);
  // It crosses the road, so it runs from north to south.
  for (const k of [-3.1, 3.1]) for (const d of [-0.75, 0.75]) {
    mesh.turned(x + d, z + k, [[0.19, y - 0.2], [0.19, y + 4.9]], 12, STEEL);
    mesh.turned(x + d, z + k, [[0.24, y - 0.2], [0.24, y + 0.8]], 12, YELLOW);
  }
  // The roof bends down a little to both ends.
  const n = 8;
  for (let i = 0; i < n; i++) {
    const at = (j: number): [number, number] => { const u = (2 * j) / n - 1; return [z + u * 4.5, y + 5.35 - 0.45 * u * u]; };
    const [[a, h], [b, k]] = [at(i), at(i + 1)];
    const corner = (side: number, far: boolean, up: number): V3 => [x + side * 1.3, (far ? k : h) + up, far ? b : a];
    mesh.panel(corner(-1, false, -0.4), corner(-1, true, -0.4), corner(-1, true, 0), corner(-1, false, 0), STEEL);
    mesh.panel(corner(1, true, -0.4), corner(1, false, -0.4), corner(1, false, 0), corner(1, true, 0), STEEL);
    mesh.panel(corner(-1, false, 0), corner(-1, true, 0), corner(1, true, 0), corner(1, false, 0), STEEL);
    mesh.panel(corner(1, false, -0.4), corner(1, true, -0.4), corner(-1, true, -0.4), corner(-1, false, -0.4), STEEL);
  }
  for (let i = 0; i < 12; i++) for (const d of [-1.05, 1.05]) details.box(x + d, z - 2.75 + i * 0.5, 0, 1, 0.5, 0.12, y + 4.5, y + 4.72, i % 2 ? BLACK : YELLOW, undefined, true);
  for (const d of [-1, 1]) {
    const face = sides(d < 0 ? [[x - 1.34, z - 0.5], [x - 1.34, z + 0.5]] : [[x + 1.34, z + 0.5], [x + 1.34, z - 0.5]])[0]!;
    patch(details, face, 0, 1, y + 4.65, y + 5.65, 0.02, SIGN);
    patch(details, face, 0.12, 0.88, y + 4.77, y + 5.53, 0.03, RED);
    patch(details, face, 0.2, 0.8, y + 4.85, y + 5.45, 0.04, SIGN);
  }
}

function fence(site: Site): void {
  const { mesh, details, blockers } = site;
  for (let i = 0; i + 1 < FENCE.length; i++) {
    const s = sides([[...FENCE[i]!], [...FENCE[i + 1]!]])[0]!;
    const y = groundAt(site, ...spot(s, s.length / 2));
    const n = Math.round(s.length / 3);
    for (let k = 0; k <= n; k++) {
      const [x, z] = spot(s, (s.length * k) / n);
      mesh.box(x, z, ...s.t, 0.08, 0.08, y - 0.1, y + 1.95, GREEN);
    }
    for (let k = 0; k < n; k++) {
      const [a, b] = [(s.length * k) / n, (s.length * (k + 1)) / n];
      // The far half and one bay near the west end are hung with cloth.
      if (i || k > n * 0.6 || k === 2) {
        for (const o of [-1, 1]) {
          const [p, q] = o > 0 ? [spot(s, a, 0.04), spot(s, b, 0.04)] : [spot(s, b, -0.04), spot(s, a, -0.04)];
          mesh.panel([p[0], y + 0.05, p[1]], [q[0], y + 0.05, q[1]], [q[0], y + 1.85, q[1]], [p[0], y + 1.85, p[1]], CLOTH);
        }
        continue;
      }
      // Slanting wires.
      for (let w = 0; w < 14; w++) for (const o of [-1, 1]) {
        const [u, v] = [a + ((b - a) * w) / 14, Math.min(b, Math.max(a, a + ((b - a) * w) / 14 + o * 0.9))];
        if (Math.abs(v - u) < 0.5) continue;
        const [p, q] = [spot(s, u), spot(s, v)];
        const up = y + 0.1 + (1.75 * Math.abs(v - u)) / 0.9;
        details.quad([p[0], y + 0.1, p[1]], [p[0], y + 0.13, p[1]], [q[0], up + 0.03, q[1]], [q[0], up, q[1]], GREEN, [0, 0, 0.1, 0.1]);
        details.quad([p[0], y + 0.13, p[1]], [p[0], y + 0.1, p[1]], [q[0], up, q[1]], [q[0], up + 0.03, q[1]], GREEN, [0, 0, 0.1, 0.1]);
      }
    }
    for (const h of [0.1, 1.86]) slab(mesh, s, 0, s.length, y + h, y + h + 0.04, -0.02, 0.02, GREEN);
    blockers.walls.push([...s.a, ...s.b, y - 1, y + 2]);
  }
}

export default {
  models: [
    { name: 'Height bar over Maritime Square', tile: '103_107', build: gate },
    { name: 'Fence around the lawn at Maritime Square', tile: '103_107', build: fence },
  ],
} satisfies Landmark;
