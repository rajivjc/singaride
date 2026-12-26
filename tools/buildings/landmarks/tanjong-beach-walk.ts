/**
 * Tanjong Beach Walk on Sentosa: a thin slatted roof over the footpath, on brown posts along the
 * forest; the long shelter and the bus stop under brown tiles; and the beach club behind a wall of
 * turquoise and white stripes, with white frames above it. Checked against photos taken along the
 * whole road. Guessed: the sides of the club away from the road, and how far each post stands from the next.
 */
import { svy21ToWorld } from '../../../src/world/grid.ts';
import { nearestOn, type Street } from '../city.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { inset, orient, type P } from '../shape.ts';
import { lowest, sides, spot } from './downtown-kit.ts';
import { within } from './green-walls.ts';
import type { Landmark } from './index.ts';
import { mix, paint } from './kit.ts';
import { patch, streetBy } from './marina-kit.ts';
import { DEEP, GREEN, bush } from './sentosa-gateway-beds.ts';
import { pavilion } from './sentosa-roadside.ts';

const PATH = '85428527';
const POST = paint('#4a3630', 'metal');
const SLATS = paint('#6a5647', 'metal');
const UNDER = paint('#b3a277', 'metal');
const FOOT = paint('#d8a52a', 'metal');
const [HIGH, THICK] = [2.75, 0.1];
/** The roof runs from the crossing in the north to the end of the forest in the south. */
const [NORTH, SOUTH] = [25488, 25262].map((n) => svy21ToWorld(27200, n).z) as [number, number];

function walk(site: Site, tx: number, ty: number): void {
  const { city } = site;
  const mid = svy21ToWorld((tx + 0.5) * 256, (ty + 0.5) * 256);
  const near = city.streetsNear(mid.x, mid.z, 190);
  const roads = near.filter((s) => s.kind === 'road' && s.level === 0);
  for (const path of near.filter((s) => s.id.startsWith(PATH))) cover(site, tx, ty, path, roads);
}

/** The roof over one piece of the path. */
function cover(site: Site, tx: number, ty: number, path: Street, roads: Street[]): void {
  const { city, mesh, blockers, dx, dz } = site;
  // Even steps along the path, each with the way towards the forest, which lies to the north-east.
  const spots: { x: number; y: number; z: number; t: P }[] = [];
  for (let i = 0; i + 1 < path.points.length; i++) {
    const [a, b] = [path.points[i]!, path.points[i + 1]!];
    const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const n = Math.max(1, Math.round(length / 4));
    for (let k = i ? 1 : 0; k <= n; k++) spots.push({ x: mix(a[0], b[0], k / n), y: mix(a[1], b[1], k / n), z: mix(a[2], b[2], k / n), t: [(b[0] - a[0]) / length, (b[2] - a[2]) / length] });
  }
  const line = spots.map((s, i) => {
    const [u, v] = [spots[i - 1] ?? s, s, spots[i + 1] ?? s].reduce(([p, q], { t }): P => [p + t[0], q + t[1]], [0, 0] as P);
    const l = Math.hypot(u, v) || 1;
    const out: P = [v / l, -u / l].map((c) => (v - u >= 0 ? c : -c)) as P;
    const open = roads.some((r) => nearestOn(r, s.x, s.z).distance < r.width / 2 + path.width / 2 + 0.3);
    return { ...s, out, ok: !open && s.z > NORTH && s.z < SOUTH };
  });
  const half = path.width / 2 + 0.15;
  const at = (i: number, by: number, up: number): V3 => { const s = line[i]!; return [s.x + s.out[0] * by + dx, s.y + up, s.z + s.out[1] * by + dz]; };
  line.forEach((s, i) => {
    if (!s.ok) return;
    if (within(tx, ty, [s.x, s.z])) {
      const [x, y, z] = at(i, half - 0.12, 0);
      if (!streetBy(site, [x, z], -0.1) || city.isOpenGround(x - dx, z - dz)) {
        mesh.box(x, z, s.t[0], s.t[1], 0.14, 0.14, y - 0.2, y + HIGH + 0.32, POST);
        mesh.box(x, z, s.t[0], s.t[1], 0.34, 0.34, y - 0.1, y + 0.1, FOOT);
        blockers.circles.push([x, z, 0.14, y - 0.5, y + HIGH]);
      }
    }
    const next = line[i + 1];
    if (!next?.ok || !within(tx, ty, [(s.x + next.x) / 2, (s.z + next.z) / 2])) return;
    // Seen from above, the forest side comes first when the path runs with the forest on its left.
    const left = s.t[0] * s.out[1] - s.t[1] * s.out[0] < 0;
    const [j, k] = left ? [i, i + 1] : [i + 1, i];
    const [low, high] = [HIGH, HIGH + THICK];
    mesh.quad(at(j, -half, high), at(k, -half, high), at(k, half, high), at(j, half, high), SLATS, [0, 0, 5, 1]);
    mesh.quad(at(j, half, low), at(k, half, low), at(k, -half, low), at(j, -half, low), UNDER, [0, 0, 5, 1]);
    mesh.quad(at(j, -half, low - 0.06), at(k, -half, low - 0.06), at(k, -half, high), at(j, -half, high), UNDER);
    mesh.quad(at(k, half, low - 0.06), at(j, half, low - 0.06), at(j, half, high), at(k, half, high), POST);
  });
}

const WHITE = paint('#e6e8e4');
const FRAME = paint('#e3e4df', 'metal');
const TURQUOISE = paint('#1f9ea3');

/** The beach club: a wall of stripes with plants along its top, under open white frames with slatted gables. */
function club(site: Site): void {
  const { mesh, details, blockers } = site;
  const ring = orient([[182.4, 95], [195.4, 117.5], [215, 118.5], [199.8, 92.1]]);
  const y = lowest(site, ring);
  const top = y + 4.2;
  mesh.prism(ring, y - 0.2, top, WHITE, paint('#a9aba8', 'roof'));
  sides(ring).forEach((s, side) => {
    const n = Math.max(1, Math.round(s.length / 1.1));
    for (let i = 0; i < n; i++) patch(mesh, s, ((i + 0.25) * s.length) / n, ((i + 0.75) * s.length) / n, y + 0.12, top, 0.03, TURQUOISE);
    const m = Math.max(1, Math.round(s.length / 3.2));
    for (let i = 0; i < m; i++) {
      const [x, z] = spot(s, ((i + 0.5) * s.length) / m, -0.4);
      bush(site, x, z, top - 0.1, s.t, s.length / m, 0.7, 0.5 + ((i + side) % 3) * 0.12, 4, (i + side) % 3 ? GREEN : DEEP);
    }
  });
  // Bays of about six metres along the road, each with a gable of slats.
  const inner = sides(inset(ring, 0.8)).filter((s) => s.length > 18);
  for (const s of inner) {
    const n = Math.max(1, Math.round(s.length / 6.4));
    const w = s.length / n;
    const deep = 5;
    const high = y + 7;
    for (let i = 0; i <= n; i++) for (const back of [0, -deep]) {
      const [x, z] = spot(s, i * w, back);
      mesh.box(x, z, s.t[0], s.t[1], 0.22, 0.22, top - 0.1, high, FRAME);
    }
    for (let i = 0; i < n; i++) {
      const p = (u: number, back: number, up: number): V3 => { const [x, z] = spot(s, (i + u) * w, back); return [x, high + up, z]; };
      for (const back of [0, -deep]) mesh.tube([p(0, back, 0), p(0.5, back, 1.5), p(1, back, 0)], 0.12, 4, FRAME);
      for (let k = 0; k <= 5; k++) {
        const u = k / 10;
        for (const v of [u, 1 - u]) details.tube([p(v, 0.3, u * 3), p(v, -deep - 0.3, u * 3)], 0.07, 4, FRAME);
      }
    }
  }
  // The gate to the garden, a frame of its own beside the wall.
  for (const [x, z] of [[176, 86], [180.5, 93.5], [185.5, 80.5], [190, 88]] as const) {
    if (streetBy(site, [x, z], 0.4)) continue;
    mesh.box(x, z, 0.86, 0.5, 0.2, 0.2, y - 0.2, y + 5.6, FRAME);
    blockers.circles.push([x, z, 0.16, y - 0.5, y + 5]);
  }
  mesh.quad([176, y + 5.6, 86], [180.5, y + 5.6, 93.5], [185.2, y + 6.9, 90.7], [180.7, y + 6.9, 83.2], FRAME, [0, 0, 2, 1]);
  mesh.quad([180.7, y + 6.9, 83.2], [185.2, y + 6.9, 90.7], [190, y + 5.6, 88], [185.5, y + 5.6, 80.5], FRAME, [0, 0, 2, 1]);
  mesh.quad([180.7, y + 6.8, 83.2], [185.2, y + 6.8, 90.7], [180.5, y + 5.5, 93.5], [176, y + 5.5, 86], FRAME, [0, 0, 2, 1]);
  mesh.quad([185.5, y + 5.5, 80.5], [190, y + 5.5, 88], [185.2, y + 6.8, 90.7], [180.7, y + 6.8, 83.2], FRAME, [0, 0, 2, 1]);
}

const MAROON = paint('#6e2c2f', 'metal');
const TILES = paint('#6b5148', 'roof');

/** The long shelter by the roundabout, with two drinks machines at its end. */
function shelter(site: Site): void {
  const [a, b]: [P, P] = [[158.6, 57], [184.6, 73.2]];
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const t: P = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  const w = 1.9;
  pavilion(site, { corners: [a, b, b, a].map(([x, z], i): P => { const o = i < 2 ? -w : w; return [x - t[1] * o, z + t[0] * o]; }), high: 2.8, post: MAROON, thick: [0.16, 0.14], bay: 4.4, beam: MAROON, tiles: TILES });
}

function stop(site: Site): void {
  // Eight metres along the road and four and a half deep.
  const [x, z] = [5.5, 197.5];
  const [u, v] = [0.7, 0.714];
  const corner = (p: number, q: number): P => [x + u * p - v * q, z + v * p + u * q];
  pavilion(site, { corners: [corner(-4, -2.2), corner(4, -2.2), corner(4, 2.2), corner(-4, 2.2)], high: 2.8, post: MAROON, thick: [0.24, 0.16], bay: 3.8, beam: MAROON, tiles: TILES });
}

const why = 'Modelled by hand in tanjong-beach-walk.ts';

export default {
  models: [
    { name: 'Tanjong Beach Walk: shelter by the roundabout', tile: '105_99', build: shelter },
    { name: 'Tanjong Beach Walk: beach club', tile: '105_99', build: club },
    { name: 'Tanjong Beach Walk: bus stop', tile: '106_99', build: stop },
    ...['105_99', '106_99', '106_98'].map((tile) => {
      const [tx, ty] = tile.split('_').map(Number) as [number, number];
      return { name: `Tanjong Beach Walk: roof over the footpath in ${tile}`, tile, build: (site: Site) => walk(site, tx, ty) };
    }),
  ],
  corrections: { '4384fdfb': { hide: true, why }, e1024ebe: { hide: true, why } },
} satisfies Landmark;
