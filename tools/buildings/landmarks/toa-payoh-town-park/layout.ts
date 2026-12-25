/**
 * Where everything in Toa Payoh Town Park stands, in SVY21 metres (east, north). The map still has the
 * footpaths of the old park, but not its ponds. The loops of path in the south-east fit the ponds, the
 * bridge and the tower of old photos, so the water fills those loops here. That is an inference.
 *
 * After a change here, write the ground request and the list of plants again, then rebuild the ground and the trees:
 *
 *     node tools/buildings/landmarks/toa-payoh-town-park/layout.ts
 */
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { svy21ToWgs84 } from '../../../../src/world/grid.ts';
import type { P, Ring } from '../../shape.ts';

export const WEST_POND: Ring = [
  [29662.8, 34705.8], [29644.4, 34707.8], [29643.5, 34708.6], [29641.5, 34712.7], [29641.2, 34713.6], [29641.3, 34714.4], [29642.3, 34715.2], [29643.7, 34715.3],
  [29647.4, 34714.6], [29653.8, 34712.4], [29657.6, 34712], [29659.7, 34712.2], [29662.3, 34712.9], [29665.3, 34714.5], [29670.4, 34718.8], [29671.8, 34719.1],
  [29672.6, 34718.9], [29673, 34718.3], [29673.2, 34717.5], [29672.8, 34713.1], [29671.9, 34709], [29671.5, 34708.3], [29670.8, 34707.9],
];
export const EAST_POND: Ring = [
  [29717.2, 34723], [29718, 34722.9], [29718.8, 34722.2], [29719.8, 34717.4], [29720.6, 34715.1], [29721.9, 34712.5], [29723.2, 34711.2], [29726.1, 34709.5],
  [29728.8, 34708.5], [29731.8, 34707.8], [29738.7, 34707.4], [29739.6, 34706.8], [29740, 34705.9], [29740.1, 34705.1], [29739.7, 34704.4], [29737.3, 34702.4],
  [29728.3, 34690.1], [29725.2, 34688.6], [29721.1, 34688.3], [29710.7, 34690.3], [29701.8, 34693.6], [29695.7, 34693.3], [29694.1, 34694], [29690.1, 34698.3],
  [29688.4, 34699.5], [29687.8, 34701], [29688, 34702.2], [29688.7, 34702.7], [29690.7, 34703.5], [29691.6, 34704.2], [29693, 34706.8], [29693.7, 34710.2],
  [29694.2, 34710.8], [29695.8, 34711.9], [29697.3, 34713.6], [29697.8, 34714.4], [29699.8, 34719.4], [29701.3, 34721.1], [29702.7, 34721.9], [29705.2, 34722.6],
  [29714.4, 34722.6],
];
export const ISLANDS: Ring[] = [[
  [29733.1, 34702.2], [29731.9, 34703.2], [29730.1, 34703.3], [29728.3, 34703], [29726.7, 34702.5], [29725.2, 34701.7], [29723.8, 34700.6], [29723, 34699.2],
  [29722.5, 34697.9], [29722.5, 34696.5], [29723.2, 34695.3], [29724.6, 34694.6], [29726.6, 34694.9], [29728.3, 34695.9], [29729.6, 34697], [29730.7, 34698],
  [29732, 34699.2], [29733, 34700.7],
], [
  [29701.6, 34709.5], [29700.8, 34709.6], [29699.9, 34709.6], [29699.1, 34709.2], [29698.3, 34708.6], [29697.7, 34707.9], [29697.3, 34707], [29697, 34706.1],
  [29697, 34705.1], [29697.4, 34704.2], [29698.3, 34704], [29699.3, 34704.4], [29700.1, 34705], [29700.7, 34705.6], [29701.4, 34706.2], [29702.1, 34707],
  [29702.5, 34708.1], [29702.3, 34709],
]];
/** Mapped paths that cross the east pond, laid as bridges. */
export const BRIDGES: P[][] = [
  [[29703, 34724.4], [29709.5, 34707.4], [29709.2, 34704.7]],
  [[29686.1, 34698], [29688.3, 34696.8], [29693.1, 34691.7], [29695.4, 34690.9], [29701.5, 34691.3], [29702.6, 34697.7], [29705.3, 34702.6], [29709.2, 34704.7], [29715.8, 34707], [29722.9, 34711.1], [29724.8, 34712.9]],
];
/** Height of the water in the ponds. The lawns are at 3. */
export const LEVEL = 2.5;
/** Width of the mapped paths. */
export const PATH = 2.4;

/** The middle of the lookout tower: an unnamed small building on the map, just where photos have it. */
export const TOWER: P = [29708, 34754.6];
/** The paving round its foot. */
export const TOWER_YARD = 6.5;

/** The round step of the pavilion, inside a ring of path on the map, and the reach of its roof. */
export const ROUND: P = [29590.8, 34777.2];
export const ROOF = { from: 11.6, to: 21, start: -0.35, end: 1.85 } as const;

/** The gazebo, an unnamed building on the map: its middle, the way its long side runs, and its size. */
export const GAZEBO = { at: [29580.7, 34732.5] as P, along: [0.996, -0.089] as P, long: 7.4, wide: 5.6 };

/** The waterfall in the corner of the east pond: part of a circle, curved around the water. */
export const FALLS = { centre: [29698.6, 34700.6] as P, radius: 6.1, start: 3.32, end: 4.72 };

/** Round planters beside the pavilion. */
export const PLANTERS: P[] = [[29580, 34768], [29585.5, 34764.5], [29604.5, 34765.5]];

/** Paths of the old park that the map has lost. Guesses that join the mapped ones. Width in metres. */
export const PATHS: { line: P[]; width: number; to: 'plaza' | 'footpath' | 'boardwalk'; why: string }[] = [
  { line: [[29701.5, 34726], [29703.5, 34737], [29708, 34754.6], [29707, 34772], [29704, 34790]], width: 3.4, to: 'plaza', why: 'The paved path past the lookout tower' },
  { line: [[29598, 34783], [29606, 34790.5], [29618.5, 34794]], width: 3, to: 'boardwalk', why: 'The timber deck from the pavilion' },
  { line: [[29583.5, 34782.5], [29571, 34791], [29556, 34796.5], [29541.5, 34803.5]], width: 2.8, to: 'boardwalk', why: 'The timber deck under the pergolas' },
  { line: [[29599.5, 34774], [29608, 34770], [29616, 34771]], width: 2.4, to: 'footpath', why: 'A path across the lawn' },
  { line: [[29631.5, 34704.2], [29622, 34702], [29613.5, 34703.5]], width: 2.4, to: 'footpath', why: 'From the ponds to the cycling path' },
  { line: [[29535.8, 34725], [29548, 34731], [29562, 34730], [29577, 34732.6]], width: 2.4, to: 'footpath', why: 'To the gazebo from the west' },
  { line: [[29584.4, 34732], [29597, 34735.5], [29613.5, 34733]], width: 2.4, to: 'footpath', why: 'To the gazebo from the east' },
];

const ribbon = (line: P[], width: number): Ring => {
  const sides = [1, -1].map((s) => line.map((p, i): P => {
    const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [p[0] - (s * (b[1] - a[1]) * width) / 2 / l, p[1] + (s * (b[0] - a[0]) * width) / 2 / l];
  }));
  return [...sides[0]!, ...sides[1]!.reverse()];
};

/** Points along a round part, from one angle to another, anticlockwise from east. */
export const arc = ([e, n]: P, radius: number, from: number, to: number, count: number): P[] =>
  Array.from({ length: count + 1 }, (_, i) => {
    const a = from + ((to - from) * i) / count;
    return [e + Math.cos(a) * radius, n + Math.sin(a) * radius];
  });

/** Willows beside the water and on the islands, each with its scale. */
const WILLOWS: [e: number, n: number, scale: number][] = [
  [29726.2, 34697.6, 1.05], [29730.6, 34701.3, 0.85], [29724.4, 34696, 0.75], [29699.6, 34706.8, 0.95],
  [29678.4, 34713.6, 1.1], [29683.5, 34709.3, 0.9], [29635.8, 34709.8, 1], [29745.4, 34697.4, 1.05], [29736, 34691, 0.95],
  [29714.5, 34728.4, 1], [29724.6, 34719.6, 0.9], [29730.5, 34714.2, 1.1], [29659.5, 34718.4, 1.05], [29649, 34720.6, 0.9],
  [29651.6, 34702.6, 1], [29691.5, 34718.2, 0.95], [29686.5, 34693, 0.9], [29664.5, 34699.6, 0.85],
];

/** Plants that stand in exact places. The rest of the park is planted by tools/trees. */
function plants(): object[] {
  const name = 'Toa Payoh Town Park';
  const chance = (seed: number): number => Math.abs(Math.sin(seed * 12.9898) * 43758.5453) % 1;
  const round = (n: number): number => +n.toFixed(2);
  const one = (kind: string, [e, n]: P, scale: number, lift = 0): object => ({ name, kind, scale: round(scale), ...(lift && { lift }), at: [[round(e), round(n)]] });
  const out = WILLOWS.map(([e, n, scale]) => one('willow', [e, n], scale));
  const paths = [...BRIDGES, ...PATHS.map(({ line }) => line)];
  const beside = ([e, n]: P): boolean => paths.some((line) => line.slice(1).some((b, i) => {
    const a = line[i]!;
    const t = Math.max(0, Math.min(1, ((e - a[0]) * (b[0] - a[0]) + (n - a[1]) * (b[1] - a[1])) / ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2)));
    return Math.hypot(e - a[0] - (b[0] - a[0]) * t, n - a[1] - (b[1] - a[1]) * t) < 2.2;
  }));
  // Low shrubs along the ponds in long runs, with gaps where one sees the water from the path.
  [WEST_POND, EAST_POND].forEach((pond, k) => {
    const turn = Math.sign(pond.reduce((sum, [e, n], i) => sum + e * pond[(i + 1) % pond.length]![1] - pond[(i + 1) % pond.length]![0] * n, 0));
    let along = 0;
    pond.forEach((a, i) => {
      const b = pond[(i + 1) % pond.length]!;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let d = 0.5; d < l; d += 1) {
        const at = along + d;
        if (Math.sin(at / 4.2 + k) < 0.25) continue;
        const p: P = [a[0] + ((b[0] - a[0]) * d) / l + (turn * (b[1] - a[1]) * 0.75) / l, a[1] + ((b[1] - a[1]) * d) / l - (turn * (b[0] - a[0]) * 0.75) / l];
        if (!beside(p)) out.push(one(Math.sin(at / 13) > 0.93 ? 'bougainvillea' : 'shrub', p, 0.5 + 0.18 * chance(at)));
      }
      along += l;
    });
  });
  for (const ring of ISLANDS) {
    const middle = ring.reduce(([e, n], p): P => [e + p[0] / ring.length, n + p[1] / ring.length], [0, 0]);
    ring.forEach((p, i) => { if (i % 2) out.push(one('shrub', [p[0] + (middle[0] - p[0]) * 0.28, p[1] + (middle[1] - p[1]) * 0.28], 0.6 + 0.3 * chance(i))); });
  }
  // Behind the waterfall.
  arc(FALLS.centre, FALLS.radius + 1.35, FALLS.start, FALLS.end, 7).forEach((p, i) => out.push(one('shrub', p, 0.9 + 0.35 * chance(i))));
  // Climbers over the pergolas, and flowers at the feet of their pillars.
  const deck = PATHS.find(({ why }) => why.includes('pergolas'))!.line;
  deck.slice(1).forEach((b, i) => {
    const a = deck[i]!;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [u, v]: P = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const p = (along: number, across: number): P => [a[0] + u * along - v * across, a[1] + v * along + u * across];
    for (let k = 0; k < l * 0.9; k++) out.push(one(chance(k * 3 + i) > 0.8 ? 'bougainvillea' : 'shrub', p(0.8 + chance(k + i * 40) * (l - 1.6), (chance(k * 7 + i) - 0.5) * 5), 0.8 + chance(k) * 0.4, 4.3));
    for (const s of [-1, 1]) for (const t of [0.24, 0.76]) for (const d of [-1.3, 0.1, 1.4]) out.push(one(d > 1 ? 'bougainvillea' : 'shrub', p(l * t + d, s * 3.3), 0.85 + 0.2 * d * 0.3));
  });
  for (const at of PLANTERS) {
    out.push(one('frangipani', at, 0.9, 0.5));
    for (let i = 0; i < 5; i++) out.push(one('shrub', [at[0] + Math.cos(i * 1.257) * 0.68, at[1] + Math.sin(i * 1.257) * 0.68], 0.42, 0.5));
  }
  out.push(one('trumpet', ROUND, 0.95, 0.42));
  return out;
}

/** No trees that nobody asked for over the pergolas, and none between riders and the tower. */
function clearings(): object[] {
  const flat = (ring: Ring): number[] => ring.flat().map((n) => +n.toFixed(1));
  return PATHS.flatMap(({ line, why }) => {
    const width = why.includes('pergolas') ? 11 : why.includes('lookout') ? 13 : 0;
    return width ? [{ name: `Toa Payoh Town Park: ${why.toLowerCase()}`, polygon: flat(ribbon(line, width)) }] : [];
  });
}

async function write(): Promise<void> {
  const latLon = ([e, n]: P): P => {
    const { lat, lon } = svy21ToWgs84(e, n);
    return [+lat.toFixed(7), +lon.toFixed(7)];
  };
  const ask = (ring: Ring, from: string[], to: string, why: string, more = {}): object => ({ area: ring.map(latLon), from, to, ...more, why });
  const open = ['land', 'grass', 'plaza'];
  const requests = [
    ask(WEST_POND, open, 'water', 'The west pond of Toa Payoh Town Park, inside its loop of paths', { level: LEVEL }),
    ask(EAST_POND, open, 'water', 'The east pond. The mapped paths across it stay as bridges', { level: LEVEL }),
    ...ISLANDS.map((ring) => ask(ring, ['water'], 'grass', 'An island with willows')),
    ask(arc(TOWER, TOWER_YARD, 0, Math.PI * 2, 24).slice(1), ['land', 'grass'], 'plaza', 'Paving round the lookout tower'),
    ask(arc(ROUND, 9, 0, Math.PI * 2, 24).slice(1), ['land', 'grass'], 'plaza', 'The round step beside the pavilion'),
    ask([...arc(ROUND, ROOF.from - 3, ROOF.start, ROOF.end, 12), ...arc(ROUND, ROOF.to - 0.8, ROOF.end, ROOF.start, 16)], ['land', 'grass'], 'plaza', 'The floor of the pavilion'),
    ...PATHS.map(({ line, width, to, why }) => ask(ribbon(line, width), ['land', 'grass'], to, why)),
  ];
  await writeFile(join(import.meta.dirname, '../../../map/places/toa-payoh-town-park.json'), `[\n${requests.map((r) => `  ${JSON.stringify(r)}`).join(',\n')}\n]\n`);
  for (const [folder, entries] of [['placed', plants()], ['clearings', clearings()]] as const) {
    await writeFile(join(import.meta.dirname, `../../../../data/trees/${folder}/toa-payoh-town-park.json`), `[\n${entries.map((p) => `  ${JSON.stringify(p)}`).join(',\n')}\n]\n`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await write();
