/**
 * Where the trained trees of Shuang Lin stand, and how they grow. The pots and trunks are part
 * of the model. Their cushions of leaves are clipped shrubs of the tree layer, so that they are
 * drawn and sway like every other plant. After a change here, write their list again:
 *
 *     node tools/buildings/landmarks/shuang-lin/garden.ts
 */
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/** The middle of the first hall, in SVY21 metres, and the way its front runs (east, south). */
export const MIDDLE = { e: 119 * 256 + 204.35, n: 136 * 256 - 115.15, u: [0.98569, 0.16857] as const };

export interface Trained {
  /** Along the fronts and out of them, from the middle of the first hall. */
  u: number;
  v: number;
  size: number;
  seed: number;
}

const COURT = -0.6;
/** Old trees in troughs, in the forecourt. */
export const BONSAI: Trained[] = [-1, 1].flatMap((s) => [
  ...Array.from({ length: 9 }, (_, i): Trained => ({ u: COURT + s * (6 + (i % 3) * 2.5 + (i % 2) * 0.5), v: 10.8 + Math.floor(i / 3) * 3.6, size: 1.05 + (i % 4) * 0.14, seed: i * 1.7 + s })),
  ...Array.from({ length: 5 }, (_, i): Trained => ({ u: COURT + s * (7 + (i % 2) * 5.4), v: 21.6 + i * 2, size: 0.95, seed: i * 2.3 + s * 4 })),
]);
/** Larger ones on the lawns before the gate and around the pagoda. */
export const CLOUDS: Trained[] = [
  ...[-1, 1].flatMap((s) => [
    { u: COURT + s * 11.2, v: 40.8, size: 1.35, seed: s + 3 }, { u: COURT + s * 16.6, v: 41.4, size: 1.2, seed: s + 8 }, { u: COURT + s * 12.8, v: 44, size: 0.8, seed: s + 5 },
  ]),
  { u: 43.5, v: 30.5, size: 1.2, seed: 2 }, { u: 61, v: 28, size: 1.3, seed: 5 }, { u: 44, v: 13.5, size: 1.1, seed: 9 }, { u: 62.5, v: 15, size: 1.4, seed: 12 },
];

type Point = [east: number, up: number, south: number];
interface Growth {
  trunk: Point[];
  /** Branch ends and the width of their cushions. */
  cushions: { from: Point; at: Point; wide: number }[];
}

/** Anything from 0 to 1, always the same for the same tree. */
export const chance = (seed: number, k: number): number => {
  const s = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453;
  return s - Math.floor(s);
};
export const standOf = (seed: number): number => 0.3 + chance(seed, 1) * 0.45;

/** A bent trunk with cushions turning round it, wide ones below. Metres from its foot. */
export function grow({ size, seed }: Trained, large: boolean): Growth {
  const [tall, sway, count] = large ? [2.3 * size, 0.2 * size, 8] : [1.05 * size, 0.11 * size, 5];
  const lean = (chance(seed, 3) - 0.5) * 0.65 * size;
  const along = (t: number): Point => [Math.sin(t * 4 + seed) * sway + lean * t, t * tall, Math.cos(t * 3.2 + seed) * sway * 0.8];
  const trunk = [0, 0.2, 0.4, 0.6, 0.8, 1].map(along);
  const cushions = Array.from({ length: count }, (_, i) => {
    const t = 0.42 + (i / (count - 1)) * 0.58;
    const a = i * 2.4 + seed;
    const out = (1.05 - t) * tall * (large ? 0.75 : 0.8);
    const from = along(Math.max(0.2, t - 0.12));
    return { from, at: [from[0] + Math.cos(a) * out, t * tall, from[2] + Math.sin(a) * out] as Point, wide: (large ? 0.66 : 0.4) * size * (1.15 - t * 0.4) };
  });
  return { trunk, cushions };
}

/** The shrub model reaches this far from its middle at scale 1. */
const REACH = 1.05;
/** Paving lies this much above the ground that models stand on. */
const PAVING = 0.12;

async function write(): Promise<void> {
  const list = [...BONSAI.map((t) => ({ t, large: false })), ...CLOUDS.map((t) => ({ t, large: true }))].flatMap(({ t, large }) => {
    const [ux, uz] = MIDDLE.u;
    const [x, z] = [ux * t.u - uz * t.v, uz * t.u + ux * t.v];
    const foot = large ? 0 : standOf(t.seed) + 0.09 + 0.3 * t.size - PAVING;
    return grow(t, large).cushions.map(({ at, wide }) => {
      const scale = wide / REACH;
      return {
        name: 'Shuang Lin Monastery', kind: 'shrub', scale: +scale.toFixed(3), lift: +Math.max(0, foot + at[1] - scale * 0.4).toFixed(2),
        at: [[+(MIDDLE.e + x + at[0]).toFixed(2), +(MIDDLE.n - z - at[2]).toFixed(2)]],
      };
    });
  });
  await writeFile(join(import.meta.dirname, '../../../../data/trees/placed/shuang-lin.json'), `[\n${list.map((l) => `  ${JSON.stringify(l)}`).join(',\n')}\n]\n`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await write();
