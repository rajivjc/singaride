/** Plants along a planter: a rough strip for far away and clumps for close by. */
import { paint, type V3 } from '../../src/modules/river/pen.ts';
import type { P } from './ground.ts';
import type { Scene } from './scene.ts';

/** The same place always gives the same number, 0 to 1. */
export const chance = (x: number, z: number, salt = 0): number => {
  const s = Math.sin(x * 12.9898 + z * 78.233 + salt * 37.719) * 43758.5453;
  return s - Math.floor(s);
};

const LEAVES = ['#34421f', '#3c4a26', '#2d3a1c'];
const FLOWERS = ['#b03a78', '#c04a86', '#a63472'];
/** Cordyline fruticosa, which has long dark red leaves. */
const REDS = ['#7d1c38', '#92274a', '#6a1730'];
const GAP = 0.8;

export type Planted = 'bougainvillea' | 'cordyline';

/**
 * Plants from a to b, at the height of the soil. `out` points away from the deck.
 * Each planter keeps to one colour of flower, now and then changing, as they do along Singapore's roads.
 * With `cordyline`, groups of tall red plants stand behind green ones that hang over the edge.
 */
export function planting(scene: Scene, a: V3, b: V3, out: P, plants: Planted = 'bougainvillea'): void {
  const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const n = Math.round(length / GAP);
  if (n < 1) return;
  const yaw = Math.atan2(out[0], out[1]);
  const point = (t: number, o: number, y: number): V3 => [a[0] + (b[0] - a[0]) * t + out[0] * o, a[1] + y, a[2] + (b[2] - a[2]) * t + out[1] * o];
  for (let i = 0; i < n; i++) {
    const [x, y, z] = point((i + 0.5) / n, 0, 0);
    // Gaps and thick places come in stretches, not one by one.
    const full = 0.55 + 0.45 * Math.sin(x * 0.21 + z * 0.17) + 0.35 * (chance(x, z) - 0.5);
    const bloom = 0.5 + 0.5 * Math.sin(x * 0.11 - z * 0.13 + 1);
    const kind = plants === 'cordyline' ? 'green' : bloom > 0.45 ? 'full' : bloom > 0.12 ? 'some' : 'green';
    const scale = 0.82 + 0.34 * Math.min(1, Math.max(0, full));
    scene.plants.push({ at: [x, y, z], yaw: yaw + (chance(x, z, 1) - 0.5) * 0.5, scale, model: `transit-plant-${kind}` });
    // Four to six metres of red, then a gap of about three.
    const red = plants === 'cordyline' && Math.sin(((i + 0.5) / n) * length * 0.72 + a[0]) > -0.35;
    if (red) {
      const [rx, ry, rz] = point((i + 0.5) / n, -0.28, 0);
      scene.plants.push({ at: [rx, ry, rz], yaw: yaw + (chance(x, z, 3) - 0.5) * 2.6, scale: 1.2 + 0.5 * chance(x, z, 4), model: 'transit-plant-red' });
    }

    // The strip lies inside the clumps, so that they don't leave holes and it does not show when near.
    const [t0, t1] = [i / n, (i + 1) / n];
    const high = (t: number): number => {
      const [px, , pz] = point(t, 0, 0);
      return 0.2 + 0.16 * chance(Math.round(px * 10), Math.round(pz * 10), 2);
    };
    const [h0, h1] = [high(t0), high(t1)];
    const rows: [number, number, number][] = [[-0.14, 0.0, 0.0], [-0.06, h0 * 0.8, h1 * 0.8], [0.18, h0 * 0.72, h1 * 0.72], [0.31, 0.02, 0.05], [0.28, -0.55 * h0, -0.55 * h1]];
    for (let k = 0; k + 1 < rows.length; k++) {
      const [p, q] = [rows[k]!, rows[k + 1]!];
      const pink = kind !== 'green' && chance(x, z, 5 + k) < (kind === 'full' ? 0.62 : 0.34);
      const list = pink ? FLOWERS : LEAVES;
      const colour = list[Math.floor(chance(x, z, 9 + k) * list.length)]!;
      scene.far.face([point(t0, p[0], p[1]), point(t1, p[0], p[2]), point(t1, q[0], q[2]), point(t0, q[0], q[1])], paint(colour, 'fabric'), point((t0 + t1) / 2, 0.05, -0.05));
    }
    if (red) {
      const [low, high, back] = [0.15, 0.5 + 0.2 * chance(x, z, 6), -0.28];
      const colour = REDS[Math.floor(chance(x, z, 7) * REDS.length)]!;
      for (const side of [1, -1]) scene.far.face([point(t0, back, low), point(t1, back, low), point(t1, back, high * 0.85), point(t0, back, high)], paint(colour, 'fabric'), point((t0 + t1) / 2, back - side, low));
    }
  }
}
