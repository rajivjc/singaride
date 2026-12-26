/**
 * What stands between Siloso Road and its green sides, as photos show it: green railings above
 * the drops, yellow and black crash barriers in the sharp bends, a low wall of brown boards, and
 * the pale stone wall with green netting below the hill. Guessed: the exact ends of each piece.
 *
 * Everything is measured from the road on the map and keeps off paths and side roads.
 */
import { svy21ToWorld, tileOrigin } from '../../../src/world/grid.ts';
import { nearestOn, type City, type Street } from '../city.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { within } from './green-walls.ts';
import { mix, paint } from './kit.ts';

const GREEN = paint('#1f7a52', 'metal');
const YELLOW = paint('#e6bd1c', 'metal');
const BLACK = paint('#2b2b2c', 'metal');
const BOARD = paint('#6a4038', 'metal');
const POST = paint('#59352f');
const STONE = paint('#cdb795', 'roof');
const CAP = paint('#a9a59b');
const NET = paint('#2f7d5c');

type Kind = 'railing' | 'barrier' | 'boards' | 'stone';
interface Piece {
  kind: Kind;
  /** Easting and northing of points on the road beside it, from the places of the photos. */
  along: [number, number][];
  /** Rough direction from the road to it, east and north. */
  to: P;
}

const PIECES: Piece[] = [
  { kind: 'boards', along: [[25583, 26681], [25602, 26694], [25624, 26702]], to: [1, -1] },
  { kind: 'railing', along: [[25862, 26807], [25875, 26794], [25880, 26770], [25892, 26743], [25925, 26730], [25954, 26739], [25994, 26746], [26008, 26740]], to: [1, 1] },
  { kind: 'railing', along: [[26071, 26560], [26069, 26535], [26066, 26520], [26090, 26520]], to: [1, 1] },
  { kind: 'barrier', along: [[26070, 26546], [26069, 26535], [26066, 26520], [26086, 26520]], to: [1, 1] },
  { kind: 'railing', along: [[26388, 26410], [26408, 26400], [26435, 26377], [26470, 26343]], to: [1, 1] },
  { kind: 'barrier', along: [[26359, 26429], [26377, 26410], [26408, 26400], [26450, 26362], [26474, 26328], [26504, 26315]], to: [1, 1] },
  { kind: 'railing', along: [[26498, 26319], [26521, 26303], [26542, 26288]], to: [1, 1] },
  { kind: 'stone', along: [[26421, 26390], [26435, 26377], [26450, 26362], [26476, 26328]], to: [-1, -1] },
];

/** Metres from the edge of the road, and how far behind a pavement it may move. */
const BACK: Record<Kind, readonly [number, number]> = { railing: [1.15, 4.5], barrier: [0.5, 1.7], boards: [1.5, 5], stone: [1.2, 3] };
/** Metres from one post to the next. */
const BAY = 1.8;

const LINES = PIECES.map((p) => p.along.map(([e, n]): V3 => { const { x, z } = svy21ToWorld(e, n); return [x, 0, z]; }));

function clear(city: City, x: number, z: number, own: Street): boolean {
  if (!city.isOpenGround(x, z) || city.isWater(x, z) || city.over(x, z).length) return false;
  return !city.streetsNear(x, z, 30).some((s) => s.level === 0 && nearestOn(s, x, z).distance < s.width / 2 + 0.3 && s.id !== own.id);
}

interface Row { kind: Kind; line: { at: P; out: P }[] }

/** Unbroken runs of posts beside the road, near a tile. */
export function runs(city: City, tx: number, ty: number): Row[] {
  const o = tileOrigin(tx, ty);
  const seen = new Set<string>();
  const roads = city.streetsNear(o.x + 128, o.z + 128, 190).filter((s) => s.name === 'Siloso Road' && s.level === 0);
  const found: Row[] = [];
  for (const road of roads) {
    if (seen.has(`${road.id}${road.points[0]}`)) continue;
    seen.add(`${road.id}${road.points[0]}`);
    const spots: { x: number; z: number; d: P }[] = [];
    for (let i = 0; i + 1 < road.points.length; i++) {
      const [a, b] = [road.points[i]!, road.points[i + 1]!];
      const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
      if (length < 0.01) continue;
      const n = Math.max(1, Math.round(length / BAY));
      for (let k = i ? 1 : 0; k <= n; k++) spots.push({ x: mix(a[0], b[0], k / n), z: mix(a[2], b[2], k / n), d: [(b[0] - a[0]) / length, (b[2] - a[2]) / length] });
    }
    for (const [p, { kind, to }] of PIECES.entries()) {
      const rays = spots.map(({ x, z }, i) => {
        const [u, v] = spots.slice(Math.max(0, i - 2), i + 3).reduce(([r, q], { d }): P => [r + d[0], q + d[1]], [0, 0] as P);
        const l = Math.hypot(u, v) || 1;
        // World z runs south.
        const side = Math.sign(-v * to[0] - u * to[1]) || 1;
        const out: P = [(-v / l) * side, (u / l) * side];
        const at = (back: number): P => [x + out[0] * back, z + out[1] * back];
        const [near, far] = BACK[kind];
        let back = road.width / 2 + near;
        while (back < road.width / 2 + far && !clear(city, ...at(back), road)) back += 0.3;
        const ok = nearestOn({ points: LINES[p]! }, x, z).distance < 9 && clear(city, ...at(back), road)
          // On a road in two halves it stands beyond the outer one.
          && !roads.some((s) => s.id !== road.id && [4, 8, 12].some((by) => nearestOn(s, ...at(road.width / 2 + by)).distance < s.width / 2));
        return { at, out, back, ok, side };
      });
      const line = rays.map(({ at, out, ok, side }, i) => {
        const reach = (k: number): number => Math.max(...rays.slice(Math.max(0, k - 2), k + 3).filter((q) => q.ok).map((q) => q.back), 0);
        const near = [i - 1, i, i + 1].map(reach).filter((r) => r > 0);
        return { at: at(near.reduce((a, b) => a + b, 0) / (near.length || 1)), out, ok, side };
      });
      for (let i = 0; i < line.length;) {
        if (!line[i]!.ok) { i++; continue; }
        let j = i + 1;
        while (j < line.length && line[j]!.ok && line[j]!.side === line[i]!.side) {
          const [a, b] = [line[j - 1]!.at, line[j]!.at];
          if (![0.5, 1].every((t) => clear(city, mix(a[0], b[0], t), mix(a[1], b[1], t), road)) || Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.3) break;
          j++;
        }
        if (j - i >= 4) found.push({ kind, line: line.slice(i, j) });
        i = j;
      }
    }
  }
  // Where the road is mapped twice, the longer piece stays. The order has to be the same from every tile.
  const key = ({ line }: Row): number => line.length * 1e6 + line[0]!.at[0];
  const kept: Row[] = [];
  for (const { kind, line } of found.sort((a, b) => key(b) - key(a))) {
    const others = kept.filter((r) => r.kind === kind).flatMap((r) => r.line);
    let part: Row['line'] = [];
    for (const spot of [...line, null]) {
      if (spot && !others.some(({ at }) => Math.hypot(at[0] - spot.at[0], at[1] - spot.at[1]) < 2.5)) { part.push(spot); continue; }
      if (part.length >= 4) kept.push({ kind, line: part });
      part = [];
    }
  }
  return kept;
}

function build(site: Site, tx: number, ty: number): void {
  const { city, mesh, details } = site;
  for (const { kind, line } of runs(city, tx, ty)) {
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [line[i]!, line[i + 1]!];
      if (!within(tx, ty, [(a.at[0] + b.at[0]) / 2, (a.at[1] + b.at[1]) / 2])) continue;
      const [p, q] = [a, b].map(({ at: [x, z] }): P => [x + site.dx, z + site.dz]) as [P, P];
      const [ya, yb] = [city.groundAt(...a.at), city.groundAt(...b.at)];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      const t: P = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
      const m: P = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      const y = (ya + yb) / 2;
      const { out } = a;
      if (kind === 'railing') {
        mesh.box(...p, ...t, 0.07, 0.07, ya - 0.1, ya + 1.08, GREEN);
        mesh.box(...m, ...t, l, 0.075, y + 1.05, y + 1.125, GREEN, GREEN, true);
        for (const h of [0.14, 0.86]) mesh.box(...m, ...t, l, 0.04, y + h, y + h + 0.045, GREEN, GREEN, true);
        for (let k = 1; k < 13; k++) {
          const c: P = [mix(p[0], q[0], k / 13), mix(p[1], q[1], k / 13)];
          const v = (s: number, h: number): V3 => [c[0] + t[0] * 0.011 * s, y + h, c[1] + t[1] * 0.011 * s];
          details.quad(v(-1, 0.17), v(1, 0.17), v(1, 0.87), v(-1, 0.87), GREEN, [0, 0, 0.02, 0.7]);
          details.quad(v(1, 0.17), v(-1, 0.17), v(-1, 0.87), v(1, 0.87), GREEN, [0, 0, 0.02, 0.7]);
        }
      } else if (kind === 'barrier') {
        // A bent steel beam in stripes of 0.6 m on yellow posts.
        mesh.box(p[0] + out[0] * 0.13, p[1] + out[1] * 0.13, ...t, 0.14, 0.1, ya - 0.1, ya + 0.72, YELLOW);
        for (let k = 0; k < 3; k++) {
          const c: P = [mix(p[0], q[0], (k + 0.5) / 3), mix(p[1], q[1], (k + 0.5) / 3)];
          const stripe = (i * 3 + k) % 2 ? BLACK : YELLOW;
          mesh.box(...c, ...t, l / 3, 0.1, y + 0.4, y + 0.76, stripe, stripe, true);
          for (const h of [0.44, 0.62]) details.box(c[0] - out[0] * 0.06, c[1] - out[1] * 0.06, ...t, l / 3, 0.06, y + h, y + h + 0.1, stripe, stripe, true);
        }
      } else if (kind === 'boards') {
        mesh.box(...m, ...t, l, 0.12, y - 0.1, y + 1.05, BOARD);
        mesh.box(p[0] - out[0] * 0.08, p[1] - out[1] * 0.08, ...t, 0.16, 0.2, ya - 0.1, ya + 1.14, POST);
      } else {
        // Tall in the middle, lower to both ends.
        const top = (k: number): number => 0.7 + 1.5 * Math.min(1, Math.min(k, line.length - 1 - k) / 8);
        // A long strip whose upper edge slopes with the wall, on both sides.
        const strip = (near: number, low: (k: number) => number, high: (k: number) => number, skin: typeof STONE, to = mesh): void => {
          const v = (end: P, up: number, far: number): V3 => [end[0] + out[0] * far, y + up, end[1] + out[1] * far];
          const face = [v(p, low(i), near), v(q, low(i + 1), near), v(q, high(i + 1), near), v(p, high(i), near)] as const;
          const [c, d, e, f] = face;
          to.panel(c, d, e, f, skin);
          to.panel(d, c, f, e, skin);
        };
        strip(-0.15, () => -0.1, top, STONE);
        strip(-0.21, top, (k) => top(k) + 0.16, CAP);
        const [c, d] = [top(i) + 0.16, top(i + 1) + 0.16];
        const lid = (end: P, up: number, far: number): V3 => [end[0] + out[0] * far, y + up, end[1] + out[1] * far];
        const rim = [lid(p, c, -0.21), lid(q, d, -0.21), lid(q, d, 0.5), lid(p, c, 0.5)] as const;
        // The top has to be anticlockwise from above.
        if (t[0] * out[1] - t[1] * out[0] < 0) mesh.quad(rim[0], rim[1], rim[2], rim[3], CAP);
        else mesh.quad(rim[1], rim[0], rim[3], rim[2], CAP);
        strip(0.5, (k) => top(k) + 0.1, (k) => top(k) + 1.3, NET, details);
        const h = top(i);
        details.box(p[0] + out[0] * 0.55, p[1] + out[1] * 0.55, ...t, 0.05, 0.05, y, y + h + 1.45, BLACK);
      }
    }
  }
}

export default {
  models: ['99_104', '100_104', '101_104', '101_103', '102_103', '102_102', '103_102', '103_103'].map((tile) => {
    const [tx, ty] = tile.split('_').map(Number) as [number, number];
    return { name: `Rails and low walls beside Siloso Road in ${tile}`, tile, build: (site: Site) => build(site, tx, ty) };
  }),
} satisfies Landmark;
