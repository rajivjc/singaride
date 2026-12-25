import type { BufferGeometry } from 'three';
import { hash } from '../trees/random.ts';
import type { Flora, Plant } from './flora.ts';
import { BED_KERB, GROUND, PAVING, PLAZAS, SUPERTREES, WATER, bedRing, planterRadius, type Point } from './layout.ts';
import { GARDEN_BEDS, SHORES } from './planting.ts';
import { PAINT, Shape } from './shape.ts';

type V3 = [number, number, number];
const FLOOR = GROUND + PAVING;
const KERB = '#aaa294';
const SOIL = '#3f3122';

/** The round floors under the Supertrees: bands of pale and dark setts, like ripples round each trunk. */
export function plazas(indices: number[]): BufferGeometry {
  const s = new Shape();
  for (const i of indices) plaza(s, i);
  return s.geometry();
}

function plaza(s: Shape, index: number): void {
  const tree = SUPERTREES[index]!;
  const n = 72;
  const y = FLOOR + 0.012;
  const at = (r: number, k: number, h = y): V3 => [tree.x + Math.cos((k / n) * Math.PI * 2) * r, h, tree.z + Math.sin((k / n) * Math.PI * 2) * r];
  const band = (r0: number, r1: number, colour: string): void => {
    s.use(colour, PAINT.setts);
    for (let k = 0; k < n; k++) s.quad(at(r0, k), at(r0, k + 1), at(r1, k + 1), at(r1, k));
  };
  const outer = PLAZAS[index]!;
  // A lift stands inside the ring of planting, and its paving is drawn with it.
  let r = tree.lift ? planterRadius(tree) + 0.4 : planterRadius(tree) - 0.1;
  const BANDS: [number, string][] = [[0.45, '#77716a'], [1.5, '#b3aa9b'], [0.3, '#8a5f52'], [1.9, '#a69d8f']];
  for (let i = 0; r < outer - 0.5; i++) {
    const [wide, colour] = BANDS[i % BANDS.length]!;
    const to = Math.min(outer - 0.45, r + wide);
    band(r, to, colour);
    r = to;
  }
  band(outer - 0.45, outer, '#77716a');
  s.use('#8f887c');
  for (let k = 0; k < n; k++) s.quad(at(outer, k + 1, GROUND - 0.1), at(outer, k, GROUND - 0.1), at(outer, k), at(outer, k + 1));
}

// ---------------------------------------------------------------- Flower beds

/** Plants are listed in squares, so that only the squares nearby are drawn in full. */
const SQUARE = 36;
/** The ground under them is simple enough for much larger pieces. */
export const BLOCK = 216;
export interface Square {
  x: number;
  z: number;
  beds: number[];
  shores: [number, number, number][];
}
export function squares(side = SQUARE): Square[] {
  const all = new Map<string, Square>();
  const home = (x: number, z: number): Square => {
    const [i, k] = [Math.floor(x / side), Math.floor(z / side)];
    const key = `${i},${k}`;
    const square = all.get(key) ?? { x: (i + 0.5) * side, z: (k + 0.5) * side, beds: [], shores: [] };
    all.set(key, square);
    return square;
  };
  for (let i = 0; i < GARDEN_BEDS.length; i += 3) home(GARDEN_BEDS[i]!, GARDEN_BEDS[i + 1]!).beds.push(i);
  SHORES.forEach((run, n) => {
    // Pieces of up to ten steps, each kept whole in one square.
    const last = run.length / 4 - 1;
    for (let a = 0; a < last; a += 10) {
      const b = Math.min(last, a + 10);
      const mid = Math.floor((a + b) / 2) * 4;
      home(run[mid]!, run[mid + 1]!).shores.push([n, a, b]);
    }
  });
  return [...all.values()];
}

export function bedGround({ beds }: Square): BufferGeometry {
  const s = new Shape();
  const top = GROUND + BED_KERB;
  for (const i of beds) {
    const [x, z] = [GARDEN_BEDS[i]!, GARDEN_BEDS[i + 1]!];
    const ring = bedRing(i);
    const inner = ring.map(([a, b]): Point => {
      const l = Math.hypot(a - x, b - z);
      return [x + ((a - x) * (l - 0.24)) / l, z + ((b - z) * (l - 0.24)) / l];
    });
    const middle = s.use(SOIL, PAINT.planted).vertex(x, top + 0.35, z, 0, 1, 0);
    ring.forEach((a, k) => {
      const j = (k + 1) % ring.length;
      const [b, c, d] = [ring[j]!, inner[j]!, inner[k]!];
      s.use(KERB);
      s.quad([b[0], GROUND - 0.1, b[1]], [a[0], GROUND - 0.1, a[1]], [a[0], top, a[1]], [b[0], top, b[1]]);
      s.quad([a[0], top, a[1]], [d[0], top, d[1]], [c[0], top, c[1]], [b[0], top, b[1]]);
      s.use(SOIL, PAINT.planted);
      s.triangle(s.vertex(d[0], top - 0.06, d[1], 0, 1, 0), middle, s.vertex(c[0], top - 0.06, c[1], 0, 1, 0));
    });
  }
  return s.geometry();
}

interface Mood {
  tall: Flora;
  middle: Flora;
  edge: Flora[];
  tints?: string[];
}
/** What grows together. Each part of the Gardens keeps to a few kinds. */
const MOODS: Mood[] = [
  { tall: 'fern', middle: 'heliconia', edge: ['bed'] },
  { tall: 'palm', middle: 'heliconia', edge: ['pinkBed', 'bed'], tints: ['#ff8c9a', '#ffd0e0', '#ff9a6a'] },
  { tall: 'fern', middle: 'bed', edge: ['yellowBed'] },
  { tall: 'palm', middle: 'bed', edge: ['pinkBed'], tints: ['#e07ab0', '#ffffff', '#c9a0ff'] },
];

/** Side of the areas that keep to one of these, in metres. */
const SHARED = 72;

const angleRound = (x: number, z: number): number => hash(Math.round(x * 10), Math.round(z * 10), 77) * 6.283;

export function bedPlants({ x: sx, z: sz, beds }: Square): Plant[] {
  const out: Plant[] = [];
  // Neighbouring squares share a planting.
  const [mx, mz] = [sx, sz].map((v) => (Math.floor(v / SHARED) + 0.5) * SHARED) as [number, number];
  const mood = MOODS[Math.floor(hash(mx, mz, 5) * MOODS.length)]!;
  for (const i of beds) {
    const [x, z, r] = [GARDEN_BEDS[i]!, GARDEN_BEDS[i + 1]!, GARDEN_BEDS[i + 2]!];
    const tint = mood.tints?.[i % 7 % mood.tints.length];
    const flower = mood.edge[(i / 3) % mood.edge.length]!;
    const add = (kind: Flora, d: number, a: number, scale: number, up: number, colour?: string): void =>
      void out.push({ kind, x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, y: GROUND + BED_KERB - 0.05 + up * (1 - d / r) * 0.35, scale, turn: a * 3.7, ...(colour ? { tint: colour } : {}) });
    const start = angleRound(x, z);
    // Rings of plants, lowest at the rim.
    const rows = Math.max(1, Math.floor((r - 0.55) / 0.85));
    for (let row = 0; row < rows; row++) {
      const d = r - 0.75 - row * 0.85;
      if (d < 0.35) break;
      const n = Math.max(3, Math.round((d * 6.283) / (row === 0 ? 0.85 : 1.15)));
      for (let k = 0; k < n; k++) {
        const pick = hash(i, row * 100 + k, 9);
        const a = start + ((k + pick * 0.5) / n) * 6.283;
        if (row === 0 && k % 3 === 2) add('bed', d, a, 0.6 + pick * 0.2, 1);
        else if (row === 0) add(flower, d + pick * 0.15, a, 0.62 + pick * 0.25, 1, flower === 'bed' ? undefined : tint);
        else if (row % 3 === 2 && k % 2) continue;
        else add(row < 2 ? 'bed' : mood.middle, d, a, row < 2 ? 0.95 + pick * 0.4 : 0.8 + pick * 0.35, 1);
      }
    }
    const talls = r > 4.2 ? 3 : r > 3 ? 2 : i % 2;
    for (let k = 0; k < talls; k++) {
      const pick = hash(i, k, 11);
      add(mood.tall, talls === 1 ? 0 : r * 0.42, start + (k / talls) * 6.283, 0.75 + pick * 0.4, 1);
    }
  }
  return out;
}

// ----------------------------------------------------------------- Lake edges

/** Points along one piece of shore, with the way to the water at each. */
function bank(run: number[], a: number, b: number): { p: Point; n: Point; reach: number; open: boolean; key: number }[] {
  const last = run.length / 4 - 1;
  const at = (i: number): Point => [run[i * 4]!, run[i * 4 + 1]!];
  return Array.from({ length: b - a + 1 }, (_, k) => {
    const i = a + k;
    const [p, q] = [at(Math.max(0, i - 1)), at(Math.min(last, i + 1))];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    // Narrow channels have steeper banks, so that water still shows between them.
    const ahead = Math.min(...[i - 1, i, i + 1].map((m) => run[Math.min(last, Math.max(0, m)) * 4 + 2]!));
    return { p: at(i), n: [(q[1] - p[1]) / l, -(q[0] - p[0]) / l], reach: Math.max(0.7, Math.min(3.4, ahead * 0.28)), open: run[i * 4 + 3] === 1, key: i };
  });
}

/** Height of a bank above the sea at a share of its width. */
const slope = (t: number): number => GROUND - 3.35 * (0.12 * t + 0.88 * t ** 1.25);

/** Earth banks that run down from the grass to the water, in front of the mapped edge. */
export function banks({ shores }: Square): BufferGeometry {
  const s = new Shape();
  const rows = [0, 0.12, 0.35, 0.6, 0.82, 1];
  for (const [r, a, b] of shores) {
    const line = bank(SHORES[r]!, a, b);
    const grid = line.map(({ p, n, reach, key }) => rows.map((t) => {
      const rough = t > 0 && t < 1 ? (hash(key, Math.round(t * 50), r) - 0.5) * 0.3 : 0;
      const d = -0.12 + t * reach * (0.9 + 0.2 * hash(key, r, 4));
      // Green at the top, wet earth at the water.
      s.use(t < 0.3 ? '#55702f' : t < 0.75 ? '#4a5a2c' : '#3d3a28', PAINT.planted);
      const up = reach / Math.hypot(reach, 3.35);
      const out = 3.35 / Math.hypot(reach, 3.35);
      return s.vertex(p[0] + n[0] * d, slope(t) + rough + (t ? 0 : 0.02), p[1] + n[1] * d, n[0] * out, up, n[1] * out);
    }));
    for (let i = 0; i + 1 < grid.length; i++) {
      for (let k = 0; k + 1 < rows.length; k++) {
        const [p, q, u, v] = [grid[i]![k]!, grid[i + 1]![k]!, grid[i + 1]![k + 1]!, grid[i]![k + 1]!];
        s.triangle(p, q, v);
        s.triangle(q, u, v);
      }
    }
  }
  return s.geometry();
}

export function bankPlants({ shores }: Square): Plant[] {
  const out: Plant[] = [];
  for (const [r, a, b] of shores) {
    const run = SHORES[r]!;
    const line = bank(run, a, b);
    for (const { p, n, reach, open, key } of line.slice(0, -1)) {
      for (let k = 0; k < 6; k++) {
        const [u, v, w] = [hash(key, r * 10 + k, 21), hash(key, r * 10 + k, 22), hash(key, r * 10 + k, 23)];
        const along = (u - 0.5) * 2;
        // Beside a path they keep to the lower part, out of a rider's way.
        const t = k < 3 ? (open ? 0.06 : 0.36) + v * 0.3 : k === 3 ? 0.4 + v * 0.2 : 0.62 + v * 0.28;
        const d = t * reach;
        // Reeds come in stands, some tall and some short, with open water or low leaves between them.
        const stand = hash(Math.floor((key + (r % 5)) / 4), r, 26);
        if (k >= 4 && (stand < 0.34 ? k === 5 : w < 0.15)) continue;
        const kind: Flora = k >= 4 ? (stand < 0.2 ? 'heliconia' : stand < 0.34 ? 'bed' : 'reeds') : hash(Math.floor(key / 9), r, 24) < 0.22 && k === 1 && open ? 'heliconia' : k === 0 && w < 0.12 ? 'pinkBed' : k === 2 && w < 0.06 && open ? 'fern' : 'bed';
        out.push({
          kind, x: p[0] + n[0] * d - n[1] * along, z: p[1] + n[1] * d + n[0] * along, y: kind === 'reeds' ? Math.max(WATER - 0.35, slope(t) - 0.1) : slope(t) - 0.05,
          scale: kind === 'reeds' ? 0.55 + stand * 0.85 + w * 0.35 : kind === 'heliconia' || kind === 'fern' ? 0.7 + w * 0.3 : 0.9 + w * 0.55, turn: u * 6.283,
        });
      }
      // Rafts of lily pads on sheltered stretches of the wider water.
      const ahead = run[key * 4 + 2]!;
      if (ahead < 7 || hash(Math.floor(key / 6), r, 31) > 0.5) continue;
      for (let k = 0; k < 3; k++) {
        const w = hash(key, r * 10 + k, 33);
        const d = reach + 0.9 + k * 1.7 + w * 1.4;
        if (d > ahead * 0.45) break;
        out.push({ kind: 'pads', x: p[0] + n[0] * d, z: p[1] + n[1] * d, y: WATER + 0.05, scale: 0.8 + w * 0.6, turn: w * 40 });
      }
    }
  }
  return out;
}
