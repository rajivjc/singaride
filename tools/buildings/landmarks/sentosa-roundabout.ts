/**
 * The roundabout where Gateway Avenue meets Artillery Avenue on Sentosa: a round flower bed on the
 * lawn in the middle, and a grassy bank to the south-west with letters below a hedge. Checked against
 * photos taken on all sides of it. Guessed: how the flowers are divided and the height of the bank.
 * The letters have no brand and no season.
 */
import { svy21ToWorld, tileOrigin } from '../../../src/world/grid.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { mix, paint, steps } from './kit.ts';
import { AMBER, bush, DEEP, GREEN, BRONZE, WINE } from './sentosa-gateway-beds.ts';
import { standing } from './sentosa-kit.ts';

/** Middle of the roundabout, as easting and northing. */
export const MIDDLE: P = [27038, 26016.5];
const GRASS = paint('#55662f', 'planting', 'moss');
/** The bank lies between these compass directions and distances from the middle. */
const [FROM, TO] = [184, 286];
const [FOOT, CREST, BACK] = [30.8, 43, 52];
const HIGH = 3;

function build(site: Site): void {
  const { mesh, city } = site;
  const o = tileOrigin(105, 101);
  /** Tile metres of a place by compass direction and distance from the middle. */
  const at = (compass: number, r: number): P => {
    const a = (compass * Math.PI) / 180;
    const w = svy21ToWorld(MIDDLE[0] + r * Math.sin(a), MIDDLE[1] + r * Math.cos(a));
    return [w.x - o.x, w.z - o.z];
  };
  const middle = at(0, 0);
  const y = city.groundAt(o.x + middle[0], o.z + middle[1]);
  // A clipped edge, and inside it patches of flowers that rise towards the middle.
  bush(site, middle[0], middle[1], y, [1, 0], 15, 15, 0.42, 1, DEEP);
  const colours = [AMBER, GREEN, WINE, BRONZE, AMBER, GREEN];
  for (const [n, r, high, size] of [[12, 5.2, 0.62, 2.9], [7, 2.7, 0.85, 2.8], [1, 0, 1.05, 3]] as const) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 360 + r * 20;
      const [x, z] = at(a, r);
      const t = (a * Math.PI) / 180;
      bush(site, x, z, y, [Math.cos(t), Math.sin(t)], size, size * 0.85, high, 1.3, colours[(i * 5 + n) % 6]!);
    }
  }

  // The bank dies down at both ends and behind the hedge, where the trees stand.
  const rows: [number, number][] = [[FOOT, -0.05], [FOOT + 3, 0.14], [mix(FOOT, CREST, 0.55), 0.52], [CREST - 1.5, 0.92], [CREST, 1], [CREST + 3, 0.95], [BACK, -0.05]];
  const n = 26;
  const height = (k: number): number => HIGH * Math.min(1, Math.sin(k * Math.PI) * 2.2);
  const corners = rows.map(([r, h]) => steps(n).map((k) => {
    const [x, z] = at(mix(FROM, TO, k), r);
    const p: V3 = [x, y + h * height(k) - 0.02, z];
    return mesh.vertex(p, [x / 4, z / 4], GRASS);
  }));
  for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [corners[r]![i]!, corners[r]![i + 1]!, corners[r + 1]![i + 1]!, corners[r + 1]![i]!];
    mesh.triangle(a, b, c);
    mesh.triangle(a, c, d);
  }
  for (const k of steps(13).slice(1, -1)) {
    const compass = mix(FROM, TO, k);
    const [x, z] = at(compass, CREST + 0.6);
    const t = (compass * Math.PI) / 180;
    bush(site, x, z, y + height(k) - 0.35, [Math.cos(t), Math.sin(t)], 6.1, 2, 1.1, 3.2, k * 13 % 3 < 1 ? GREEN : DEEP);
  }
  const sign = 203;
  const [sx, sz] = at(sign, CREST - 1.6);
  const [mx, mz] = middle;
  const l = Math.hypot(mx - sx, mz - sz);
  const k = (sign - FROM) / (TO - FROM);
  standing(mesh, 'WELCOME', sx, sz, { nx: (mx - sx) / l, nz: (mz - sz) / l }, y + height(k) * 0.93, 1.7, paint('#35aeb0'));
}

export default { models: [{ name: 'Roundabout on Sentosa: flower bed and bank', tile: '105_101', build }] } satisfies Landmark;
