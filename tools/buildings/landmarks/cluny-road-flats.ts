/**
 * White flats with steep gables beside Cluny Road, across from the Botanic Gardens.
 *
 * From photos of July 2023: gables towards the road, two tall windows one above the other, brown lines round
 * the walls, small chimneys and pinkish red tiles. Where they stand comes from the map. Guessed: heights and backs.
 * Positions are SVY21 metres, east then north.
 */
import type { Site } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { rectangle, type P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';

const [TX, TY] = [102, 128];
const here = ([e, n]: P): P => [e - TX * 256, (TY + 1) * 256 - n];

const WALL = paint('#dedacf');
const LINE = paint('#7a5a4a');
const TILES = paint('#9c5d4b', 'tiles');
const SOFFIT = paint('#a08a7a');
const PANE = paint('#343b3f');

/** The middle of each block, how far it reaches along the road and away from it, and its direction, a little off north. */
const BLOCKS: { at: P; along: number; deep: number; turn: number }[] = [
  { at: [26227.2, 32837.5], along: 16.2, deep: 6.6, turn: 0.07 },
  { at: [26233.2, 32850], along: 15, deep: 6.6, turn: 0.1 },
  { at: [26237.2, 32896.5], along: 16.2, deep: 7, turn: 0.1 },
  { at: [26242.9, 32909], along: 15, deep: 6.6, turn: 0.1 },
  { at: [26246.3, 32963.2], along: 18.5, deep: 6.6, turn: 0.01 },
  { at: [26231.5, 32951.5], along: 15, deep: 7.4, turn: 0.08 },
  { at: [26228.8, 32971.8], along: 14, deep: 8, turn: -0.08 },
];
const EAVES = 5.7;

/** A flat piece with four corners in a ring, turned so that its front looks `out`. */
function piece(mesh: Mesh, [a, b, c, d]: [V3, V3, V3, V3], out: V3, p: Paint): void {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const;
  const w = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const;
  const facing = (u[1] * w[2] - u[2] * w[1]) * out[0] + (u[2] * w[0] - u[0] * w[2]) * out[1] + (u[0] * w[1] - u[1] * w[0]) * out[2];
  if (facing >= 0) mesh.panel(a, b, c, d, p);
  else mesh.panel(b, a, d, c, p);
}

function flats(site: Site): void {
  const { mesh, details, blockers } = site;
  for (const block of BLOCKS) {
    const [x, z] = here(block.at);
    const y = groundAt(site, x, z);
    // `u` runs along the road to the north, `f` looks at the road.
    const u: P = [Math.sin(block.turn), -Math.cos(block.turn)];
    const f: P = [u[1], -u[0]];
    const at = (s: number, t: number, h: number): V3 => [x + u[0] * s + f[0] * t, y + h, z + u[1] * s + f[1] * t];
    const flat = (a: number, b: number): V3 => [u[0] * a + f[0] * b, 0, u[1] * a + f[1] * b];
    const up = (a: number, b: number): V3 => [u[0] * a + f[0] * b, 1, u[1] * a + f[1] * b];
    const [L, D] = [block.along / 2, block.deep / 2];
    const steep = 0.85;
    const ridge = EAVES + D * steep;
    const ring = rectangle(x, z, ...u, L, D);
    mesh.walls(ring, y - 0.3, y + EAVES, WALL);
    blockers.rings.push({ points: ring, bottom: y - 1, top: y + ridge });
    site.shade.prism(ring, [], y, y + ridge - 1);
    const lap = 0.55;
    const low = EAVES - lap * steep;
    for (const s of [-1, 1]) {
      piece(mesh, [at(s * L, -D, EAVES), at(s * L, D, EAVES), at(s * L, 0.01, ridge), at(s * L, -0.01, ridge)], flat(s, 0), WALL);
      piece(mesh, [at(-L - lap, s * (D + lap), low), at(L + lap, s * (D + lap), low), at(L + lap, 0, ridge), at(-L - lap, 0, ridge)], up(0, s), TILES);
      piece(mesh, [at(-L - lap, s * (D + lap), low - 0.12), at(L + lap, s * (D + lap), low - 0.12), at(L + lap, 0, ridge - 0.12), at(-L - lap, 0, ridge - 0.12)], [-0, -1, 0], SOFFIT);
    }
    // One steep gable towards the road and one at the back, standing out a little.
    const [half, out] = [2.7, D + 1.1];
    const peak = EAVES + 0.35 + half * 1.15;
    for (const t of [-1, 1]) {
      const c = t * L * 0.22;
      const eave = EAVES + 0.35;
      for (const s of [-1, 1]) piece(mesh, [at(c + s * half, t * (D - 0.1), -0.3), at(c + s * half, t * out, -0.3), at(c + s * half, t * out, eave), at(c + s * half, t * (D - 0.1), eave)], flat(s, 0), WALL);
      piece(mesh, [at(c - half, t * out, -0.3), at(c + half, t * out, -0.3), at(c + half, t * out, eave), at(c - half, t * out, eave)], flat(0, t), WALL);
      piece(mesh, [at(c - half, t * out, eave), at(c + half, t * out, eave), at(c + 0.01, t * out, peak), at(c - 0.01, t * out, peak)], flat(0, t), WALL);
      const o = half + 0.5;
      for (const s of [-1, 1]) {
        const foot = eave - 0.5 * 1.15;
        piece(mesh, [at(c + s * o, t * (out + 0.5), foot), at(c + s * o, 0, foot), at(c, 0, peak + 0.1), at(c, t * (out + 0.5), peak + 0.1)], up(s, 0), TILES);
        piece(mesh, [at(c + s * o, t * (out + 0.5), foot - 0.14), at(c + s * o, t * D, foot - 0.14), at(c, t * D, peak - 0.04), at(c, t * (out + 0.5), peak - 0.04)], [0, -1, 0], SOFFIT);
        piece(mesh, [at(c + s * o, t * (out + 0.5), foot - 0.14), at(c, t * (out + 0.5), peak - 0.04), at(c, t * (out + 0.5), peak + 0.1), at(c + s * o, t * (out + 0.5), foot)], flat(0, t), LINE);
      }
      const front = (s: number, wide: number, from: number, to: number, reach: number, p: Paint): void => {
        const [px, , pz] = at(s, t * reach, 0);
        details.box(px, pz, ...u, wide, 0.12, y + from, y + to, p, p, true);
      };
      // Two tall windows with thin brown bars, slim ones beside them, and lines at the corners.
      for (const h of [0.9, 4.1]) {
        front(c, 2.1, h - 0.08, h + 2.08, out, LINE);
        for (const s of [-0.5, 0.5]) for (const k of [0, 1]) front(c + s, 0.92, h + 0.04 + k, h + 0.95 + k, out + 0.03, PANE);
      }
      for (const s of [-1, 1]) front(c + s * (half - 0.08), 0.14, 0, eave - 0.1, out, LINE);
      for (const s of [-1, 1]) {
        front(s * (L - 0.08), 0.14, 0, EAVES - 0.4, D, LINE);
        for (const h of [1.2, 4]) front(c + s * (half + 1.3), 0.6, h, h + 1.1, D, PANE);
      }
    }
    for (const s of [-1, 1]) {
      const [px, , pz] = at(s * (L * 0.62), 0.9, 0);
      mesh.box(px, pz, ...u, 0.8, 0.8, y + EAVES + 1.4, y + ridge + 0.35, WALL, LINE);
      // Windows in the ends.
      for (const h of [1.1, 4]) for (const t of [-1.4, 1.4]) {
        const [qx, , qz] = at(s * L, t, 0);
        details.box(qx, qz, ...f, 1.2, 0.12, y + h, y + h + 1.2, PANE, PANE, true);
      }
    }
  }
}

export default {
  models: [{ name: 'Cluny Road, white flats with gables', tile: `${TX}_${TY}`, build: flats }],
  corrections: Object.fromEntries(['a7d73fa4', '5da627aa', '8eb48729', 'bad444f3'].map((id) => [id, { hide: true, why: 'Modelled by hand in cluny-road-flats.ts, for its gables' }])),
} satisfies Landmark;
