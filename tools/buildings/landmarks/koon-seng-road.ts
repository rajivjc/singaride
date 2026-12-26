/**
 * The front yards of the terrace houses on Koon Seng Road: tiled floors, low walls with
 * pierced panels, gate posts and gates in the colours of 2023, and what hangs from the
 * eaves: a fringe of white pointed boards. The north row has flat caps and glazed tiles on
 * its posts and under its windows, and the south row has caps like small gables.
 *
 * All of that follows photographs. Which house has which plants is made up.
 * The houses themselves are in surveys/koon-seng-road.json.
 */
import type { Site } from '../generic.ts';
import type { Mesh, Paint } from '../mesh.ts';
import { Face } from '../relief.ts';
import { circle, type P } from '../shape.ts';
import { surveyOf } from '../surveys.ts';
import type { Landmark } from './index.ts';
import { ball, groundAt, paint } from './kit.ts';

interface Row {
  tile: string;
  /** From left to right, as seen from the road. */
  houses: string[];
  /** From the house to the wall on the pavement. */
  deep: number;
  /** Flat caps and glazed tiles, or caps like small gables. */
  posts: 'tiled' | 'gabled';
}

const ROWS: Row[] = [
  { tile: '139_127', deep: 3.3, posts: 'tiled', houses: ['5a349556', '57899d43', '0ec62050', '035da3cf', '6db77f8e', '06fa5583', '356467a7', '9b322ebd', '245805a3', '99417c73', '19b65801', '424c4492'] },
  { tile: '139_126', deep: 3.3, posts: 'tiled', houses: ['d4b8502a'] },
  { tile: '139_126', deep: 2.6, posts: 'gabled', houses: ['d7d3774a', '7a0501bd', '00ae9400', '1c371b8d', '5615a755', '1450c3f4', '71eb4586', '2f14a039'] },
];

/** The paint of a yard's wall, where it isn't that of the house, and of its gate. */
const YARDS: Record<string, { wall?: string; gate: string }> = {
  d4b8502a: { wall: '#cfcbc2', gate: '#33302e' }, '5a349556': { wall: '#d8d2c4', gate: '#33302e' }, '57899d43': { wall: '#cfcbc2', gate: '#4a3228' },
  '0ec62050': { gate: '#4a2a1e' }, '035da3cf': { gate: '#6fbf9f' }, '6db77f8e': { wall: '#a994c6', gate: '#dcdcd8' }, '06fa5583': { wall: '#8fb0cf', gate: '#e6e6e2' },
  '356467a7': { gate: '#dcdcd8' }, '9b322ebd': { gate: '#8fb4d8' }, '245805a3': { wall: '#e6d3ae', gate: '#2c2e30' }, '99417c73': { wall: '#aebcc2', gate: '#2c2e30' },
  '19b65801': { wall: '#c09ea4', gate: '#a19c92' },
  d7d3774a: { gate: '#d9a72e' }, '7a0501bd': { gate: '#4a332e' }, '00ae9400': { gate: '#e6e6e2' }, '1c371b8d': { gate: '#e6e6e2' }, '5615a755': { gate: '#3a3e42' },
  '1450c3f4': { gate: '#6a3a34' }, '71eb4586': { gate: '#9aa0a3' }, '2f14a039': { gate: '#9aa0a3' },
};
/** The house at the corner of Tembeling Road has no wall, only a red tiled floor with pots. */
const OPEN = '424c4492';

/** A point on Koon Seng Road between the two rows, in world metres. */
const ROAD: P = [5764, -2568];
const WAY: P = [0.791, -0.612];

const FLOORS = ['#a9604a', '#b58a72', '#a9604a', '#bdb3a2'].map((c) => paint(c));
const RED = paint('#b4442f');
const FRINGE = paint('#e9eae4');
/** Glazed tiles: green and white, with pink flowers. */
const GLAZE = paint('#a9c9b4');
const FLOWER = paint('#c4617a');
const TILE = paint('#e4e2d8');
const HOLE = paint('#55605a');
const LEAF = [paint('#4f7a3a'), paint('#3f6a35'), paint('#6a8f45')];
const POT = [paint('#9a5a40'), paint('#2c4a5a'), paint('#d5d0c4')];
const EARTH = paint('#54402f');

/** The same every time for the same house. */
const dice = (id: string) => (n: number): number => {
  const v = Math.sin(parseInt(id.slice(0, 6), 16) * 0.013 + n * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** Mixes a colour with white, so that posts and copings stand out from their wall. */
function pale(colour: string, by: number): string {
  const n = parseInt(colour.slice(1), 16);
  return `#${[n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.round(c + (236 - c) * by).toString(16).padStart(2, '0')).join('')}`;
}

/** The front wall of a house, running so that a Face on it looks at the road, which runs along `way`. */
function frontOf(ring: P[], road: P, way: P): [P, P] {
  let best: [P, P] | null = null;
  let score = Infinity;
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (long < 3 || Math.abs((b[0] - a[0]) * way[0] + (b[1] - a[1]) * way[1]) < long * 0.9) return;
    const off = (road[0] - a[0]) * -way[1] + (road[1] - a[1]) * way[0];
    if (Math.abs(off) >= score) return;
    score = Math.abs(off);
    const f = new Face(null as unknown as Mesh, a, b);
    best = (road[0] - a[0]) * f.nx + (road[1] - a[1]) * f.nz > 0 ? [a, b] : [b, a];
  });
  if (!best) throw new Error('No front');
  return best;
}

type V3 = [number, number, number];

function corner(mesh: Mesh, a: V3, b: V3, c: V3, p: Paint): void {
  mesh.triangle(mesh.vertex(a, [0, 0], p), mesh.vertex(b, [1, 0], p), mesh.vertex(c, [0, 1], p));
}

/** A row of small diamonds, upwards or along. */
function diamonds(f: Face, from: [number, number], to: [number, number], n: number, d: number, out: number, p: Paint): void {
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const [u, y] = [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t];
    f.mesh.panel(f.at(u - d, y, out), f.at(u, y - d, out), f.at(u + d, y, out), f.at(u, y + d, out), p);
  }
}

/** A square post. */
function post(f: Face, close: Face, u: number, out: number, y: number, body: Paint, trim: Paint, kind: Row['posts']): void {
  const r = 0.2;
  f.block(u - r, u + r, y - 0.3, y + 1.5, out - r, out + r, body, true);
  close.block(u - r - 0.05, u + r + 0.05, y, y + 0.22, out - r - 0.05, out + r + 0.05, trim, true);
  if (kind === 'tiled') {
    close.flat(u - 0.08, u + 0.08, y + 0.35, y + 1.35, out + r + 0.012, TILE);
    diamonds(close, [u, y + 0.35], [u, y + 1.35], 7, 0.062, out + r + 0.018, FLOWER);
    f.block(u - r - 0.05, u + r + 0.05, y + 1.5, y + 1.57, out - r - 0.05, out + r + 0.05, trim, true);
    f.block(u - r - 0.1, u + r + 0.1, y + 1.57, y + 1.66, out - r - 0.1, out + r + 0.1, trim, true);
    return;
  }
  close.block(u - 0.09, u + 0.09, y + 0.4, y + 1.25, out + r, out + r + 0.025, trim);
  f.block(u - r - 0.08, u + r + 0.08, y + 1.5, y + 1.62, out - r - 0.08, out + r + 0.08, trim, true);
  const [x, z] = f.spot(u, out);
  const low = y + 1.62;
  // A block that leans in, under a point.
  const ring = (half: number, h: number): V3[] => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([p, q]) => f.at(u + p! * half, h, out + q! * half));
  const [foot, waist] = [ring(0.2, low), ring(0.27, low + 0.24)];
  for (let i = 0; i < 4; i++) {
    const k = (i + 1) % 4;
    f.mesh.panel(foot[i]!, foot[k]!, waist[k]!, waist[i]!, trim);
    corner(f.mesh, waist[i]!, waist[k]!, [x, low + 0.46, z], trim);
  }
}

/** A low wall, with a white panel pierced by rows of small holes on the road side. */
function lowWall(f: Face, close: Face, u0: number, u1: number, out: number, y: number, body: Paint, trim: Paint): void {
  if (u1 - u0 < 0.15) return;
  const [half, high] = [0.08, 1.1];
  f.block(u0, u1, y - 0.3, y + high, out - half, out + half, body, true);
  f.block(u0, u1, y + high, y + high + 0.07, out - half - 0.05, out + half + 0.05, trim, true);
  close.block(u0, u1, y, y + 0.16, out + half, out + half + 0.03, trim);
  const wide = Math.min(0.72, u1 - u0 - 0.3);
  if (wide < 0.35) return;
  const [m, low] = [(u0 + u1) / 2, y + 0.33];
  close.block(m - wide / 2, m + wide / 2, low, low + 0.6, out + half, out + half + 0.03, TILE);
  const n = Math.max(2, Math.round(wide / 0.2));
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) {
    const u = m + ((i + 0.5) / n - 0.5) * (wide - 0.08);
    const h = low + 0.1 + k * 0.2;
    const d = 0.055;
    // A small diamond.
    close.mesh.panel(close.at(u - d, h, out + half + 0.036), close.at(u, h - d, out + half + 0.036), close.at(u + d, h, out + half + 0.036), close.at(u, h + d, out + half + 0.036), HOLE);
  }
}

/** Two wings of upright bars that rise a little towards the middle. */
function gate(f: Face, close: Face, u0: number, u1: number, out: number, y: number, p: Paint): void {
  const m = (u0 + u1) / 2;
  for (const [a, b] of [[u0, m - 0.02], [m + 0.02, u1]] as const) {
    for (const h of [0.1, 0.5, 1.12]) f.block(a, b, y + h, y + h + 0.05, out - 0.02, out + 0.02, p, true);
    for (const u of [a, b - 0.05]) f.block(u, u + 0.05, y + 0.06, y + 1.3, out - 0.025, out + 0.025, p, true);
    const n = Math.max(3, Math.round((b - a) / 0.13));
    for (let i = 1; i < n; i++) {
      const u = a + ((b - a) * i) / n;
      const top = y + 1.22 + 0.22 * (1 - Math.abs(u - m) / (m - u0));
      close.flat(u - 0.011, u + 0.011, y + 0.1, top, out + 0.012, p);
      const back = new Face(close.mesh, close.spot(u + 0.011, out - 0.012), close.spot(u - 0.011, out - 0.012));
      back.flat(0, 0.022, y + 0.1, top, 0, p);
    }
  }
}

function plant(details: Mesh, x: number, z: number, y: number, size: number, n: number): void {
  const pot = POT[Math.floor(n * 7) % POT.length]!;
  details.turned(x, z, [[0.13 * size, y], [0.2 * size, y + 0.3 * size], [0.22 * size, y + 0.32 * size], [0.18 * size, y + 0.32 * size]], 8, pot);
  details.floor(circle(x, z, 0.18 * size, 8), y + 0.3 * size, EARTH);
  const leaf = LEAF[Math.floor(n * 11) % LEAF.length]!;
  for (let i = 0; i < 3; i++) {
    const a = n * 9 + i * 2.1;
    ball(details, [x + Math.cos(a) * 0.12 * size, y + (0.5 + i * 0.17) * size, z + Math.sin(a) * 0.12 * size], [0.24 * size, 0.22 * size, 0.24 * size], leaf, a, 7);
  }
}

/** What the builder of shophouses leaves out: the pointed boards under the gutter, and tiles below the windows. */
function dress(close: Face, y: number, tiled: boolean): void {
  const w = close.length;
  const [low, out] = [y + 7.22, 0.6];
  close.flat(0, w, low - 0.1, low, out, FRINGE);
  const n = Math.round(w / 0.3);
  for (let i = 0; i < n; i++) corner(close.mesh, close.at((w * i) / n, low - 0.1, out), close.at((w * (i + 0.5)) / n, low - 0.34, out), close.at((w * (i + 1)) / n, low - 0.1, out), FRINGE);
  if (!tiled) return;
  const bays = Math.max(3, Math.round(w / 1.6));
  for (let i = 0; i < bays; i++) {
    const m = 0.45 + ((w - 0.9) * (i + 0.5)) / bays;
    close.flat(m - 0.5, m + 0.5, y + 3.58, y + 3.9, 0.05, GLAZE);
    diamonds(close, [m - 0.5, y + 3.74], [m + 0.5, y + 3.74], 5, 0.09, 0.056, FLOWER);
  }
}

function yards({ tile, houses, deep, posts }: Row) {
  return (site: Site): void => {
    const { mesh, details } = site;
    const road: P = [ROAD[0] + site.dx, ROAD[1] + site.dz];
    houses.forEach((id, i) => {
      const [a, b] = frontOf(site.city.outline(tile, id), road, WAY);
      const f = new Face(mesh, a, b);
      const close = f.on(details);
      const roll = dice(id);
      const design = surveyOf({ id }, { id })?.design?.[0];
      const yard = YARDS[id];
      const colour = yard?.wall ?? design?.wall ?? '#e9e8e2';
      const body = paint(colour);
      const trim = paint(pale(yard?.wall ?? design?.trim ?? colour, 0.35));
      const w = f.length;
      const y = groundAt(site, ...f.spot(w / 2, deep / 2));
      dress(close, y, posts === 'tiled');
      // The floor of the yard, just above the ground.
      const lift = y + 0.025;
      mesh.panel(f.at(0, lift, deep), f.at(w, lift, deep), f.at(w, lift, 0), f.at(0, lift, 0), id === OPEN ? RED : FLOORS[Math.floor(roll(1) * FLOORS.length)]!);
      // The gate stands between two posts, a little off the middle.
      const wide = Math.min(2.5, w * 0.45);
      const from = (w - wide) / 2 + (roll(2) - 0.5) * 0.7;
      if (id !== OPEN) {
        lowWall(f, close, 0, from - 0.2, deep, y, body, trim);
        lowWall(f, close, from + wide + 0.2, w, deep, y, body, trim);
        post(f, close, from, deep, y, body, trim, posts);
        post(f, close, from + wide, deep, y, body, trim, posts);
        gate(f, close, from + 0.2, from + wide - 0.2, deep, y, paint(yard?.gate ?? '#d9d9d4'));
      }
      // Walls between the yards. The last house also has one on its far side.
      for (const u of i === houses.length - 1 && id !== OPEN ? [0, w] : [0]) {
        const side = new Face(mesh, f.spot(u, 0.05), f.spot(u, deep));
        side.block(0, side.length, y - 0.3, y + 1.1, -0.07, 0.07, body, true);
        side.block(0, side.length, y + 1.1, y + 1.16, -0.11, 0.11, trim, true);
      }
      const spots: [number, number][] = [[0.45, 0.5], [w - 0.45, 0.5], [0.45, deep - 0.55], [w - 0.45, deep - 0.55], [0.45, deep / 2]];
      spots.forEach(([u, out], k) => { if (roll(10 + k) < 0.55) plant(details, ...f.spot(u, out), lift, 0.8 + roll(20 + k) * 0.7, roll(30 + k)); });
    });
  };
}

export default { models: ROWS.map((row, i) => ({ name: `Koon Seng Road yards ${i + 1}`, tile: row.tile, build: yards(row) })) } satisfies Landmark;
