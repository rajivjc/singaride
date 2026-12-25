/**
 * The raised zigzag strips on the low block of Twenty Anson, which curve round its corner on
 * Anson Road. The building itself is in surveys/anson-road.json.
 *
 * Looked at in street photos of July 2023. The strips follow the look of the real ones, not each line.
 */
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import type { P } from '../shape.ts';
import { lowest } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';

const [TILE, ID] = ['114_111', '284e990e'];
const SAND = paint('#c2b59f');
const BACK = paint('#7d7f82');
const BAND = paint('#b9bec1');
/** Heights of the strips above the ground, and of the pale band over them. */
const [LOW, HIGH, TOP] = [4.5, 12, 14.6];

/** Along Gopeng Street, round the corner and up Anson Road. */
const PATH: P[] = [[172, 41.8], [183.1, 50.7], [189.4, 54.2], [193.1, 53.8], [196.5, 53.4], [200.9, 49.6], [214, 32.5]];

function strips(site: Site): void {
  const { mesh } = site;
  const g = lowest(site, site.city.outline(TILE, ID));
  const starts = [0];
  PATH.forEach((p, i) => { if (i) starts.push(starts[i - 1]! + Math.hypot(p[0] - PATH[i - 1]![0], p[1] - PATH[i - 1]![1])); });
  const length = starts.at(-1)!;
  // Which way is out: away from the middle of the block.
  const at = (s: number, y: number, out: number): V3 => {
    const u = Math.max(0.01, Math.min(length - 0.01, s));
    const i = starts.findIndex((v) => v > u) - 1;
    const [a, b] = [PATH[i]!, PATH[i + 1]!];
    const [l, t] = [starts[i + 1]! - starts[i]!, (u - starts[i]!) / (starts[i + 1]! - starts[i]!)];
    // Outlines are turned smoothly at the corners, so that the strips bend with the wall.
    const normal = (k: number): P => { const [p, q] = [PATH[Math.max(0, k)]!, PATH[Math.min(PATH.length - 1, k + 1)]!]; const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [-(q[1] - p[1]) / d, (q[0] - p[0]) / d]; };
    const [n0, n1, n2] = [normal(Math.max(0, i - 1)), normal(i), normal(Math.min(PATH.length - 2, i + 1))];
    const blend = (c: 0 | 1): number => t < 0.5 ? (n0[c] + n1[c]) / 2 * (1 - 2 * t) + n1[c] * 2 * t : n1[c] * (2 - 2 * t) + (n1[c] + n2[c]) / 2 * (2 * t - 1);
    const [nx, nz] = [blend(0), blend(1)];
    return l ? [a[0] + (b[0] - a[0]) * t + nx * out, g + y, a[1] + (b[1] - a[1]) * t + nz * out] : [a[0], g + y, a[1]];
  };
  const knots = [...new Set([...starts, ...Array.from({ length: Math.ceil(length / 2) }, (_, i) => i * 2), length])].sort((a, b) => a - b);
  const sheet = (y0: number, y1: number, out0: number, out1: number, p = BACK): void => mesh.sheet([knots.map((s) => at(s, y0, out0)), knots.map((s) => at(s, y1, out1))], p, [1, 1], true);
  sheet(LOW - 0.1, HIGH + 0.1, 0.12, 0.12);
  sheet(HIGH, TOP, 0.55, 0.55, BAND);
  sheet(HIGH, HIGH + 0.01, 0, 0.55, BAND);
  sheet(TOP, TOP + 0.01, 0.55, -0.4, BAND);

  let seed = 11;
  const chance = (): number => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  const WIDE = 0.27;
  const piece = ([s0, y0]: P, [s1, y1]: P): void => {
    const d = Math.hypot(s1 - s0, y1 - y0);
    const [ox, oy] = [(-(y1 - y0) / d) * WIDE / 2, ((s1 - s0) / d) * WIDE / 2];
    const [ex, ey] = [((s1 - s0) / d) * WIDE * 0.2, ((y1 - y0) / d) * WIDE * 0.2];
    const row = (k: number, out: number): V3[] => [at(s0 - ex + ox * k, y0 - ey + oy * k, out), at(s1 + ex + ox * k, y1 + ey + oy * k, out)];
    mesh.sheet([row(-1, 0.42), row(1, 0.42)], SAND, [1, 1], true);
    for (const k of [-1, 1]) mesh.sheet([row(k, 0.12), row(k, 0.42)], SAND, [1, 1], true);
  };
  for (let s = 0.8; s < length - 1; s += 0.62 + chance() * 0.4) {
    let here: P = [s, LOW + (chance() < 0.25 ? 1.5 + chance() * 3 : 0)];
    let lean = chance() < 0.5 ? -1 : 1;
    while (here[1] < HIGH) {
      const up: P = [here[0], Math.min(HIGH, here[1] + 0.9 + chance() * 1.9)];
      piece(here, up);
      here = up;
      if (here[1] >= HIGH - 0.6) { if (here[1] < HIGH) piece(here, [here[0], HIGH]); break; }
      const across = Math.min(0.6 + chance() * 1.1, HIGH - here[1]);
      const next: P = [Math.max(0.4, Math.min(length - 0.4, here[0] + lean * across)), here[1] + across * (chance() < 0.25 ? 0.05 : 0.9)];
      piece(here, next);
      here = next;
      if (chance() < 0.7) lean = -lean;
    }
  }
}

export default { models: [{ name: 'Twenty Anson, corner', tile: TILE, build: strips }] } satisfies Landmark;
