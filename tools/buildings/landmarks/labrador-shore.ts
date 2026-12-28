/**
 * The sea side of Labrador Park: the fishing jetty and the white walk to it on their piles, the sloping stone
 * wall along the water, and the railing on top.
 *
 * Known from the map: the coast, the lines of the jetty and its landings. From photos of 2006 to 2023: the dark
 * railing with crosses, the lamps on posts and the round piles in pairs, the white walk, and the stone slope. Guessed: sizes, and
 * how many piles there are.
 *
 * Positions are SVY21 metres, east then north.
 */
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { railing } from '../relief.ts';
import { type P } from '../shape.ts';
import { dir, inTile, move } from './hill-frame.ts';
import type { Landmark } from './index.ts';
import { ball, mix, paint } from './kit.ts';

const BROWN = paint('#574a40');
const PALE = paint('#cfcdc4');
const PILE = paint('#8b8476');
const WET = paint('#4d4a3f');
const LAMP = paint('#3a3633');
const GLASS = paint('#efe6cf', 'plain', 'lamp');
const ROOF = paint('#5a4a40', 'tiles');
const RAIL = paint('#4a4540');
const SLOPE = paint('#c4bba4');
const SLOPE_LOW = paint('#8d8875');

/** Height of the deck, as the map build lays it. */
const DECK = 5.31;
const HALF = 1.7;
const SEA = 0.8;

/** From the shore out to the landings, in stretches that are straight. */
const JETTY: P[][] = [
  [[24391.9, 27701], [24308.3, 27579.5]],
  [[24308.3, 27579.5], [24338.1, 27559.3]],
  [[24311.9, 27584.9], [24253.5, 27600.9]],
  [[24236.8, 27599.8], [24228.1, 27604.9]],
];
/** The white walk along the foot of the hill. */
const WALK: P[] = [[24427, 27677.8], [24391.9, 27701]];
/** The top of the stone slope, from the jetty to the creek. The map build cuts the land off there: see tools/map/places/labrador.json. */
const COAST: P[] = [[24428, 27655], [24408.9, 27604.2], [24437.3, 27578.8], [24455.7, 27562.9], [24546.6, 27494.1], [24561.1, 27484.1], [24620.9, 27426.7], [24644.5, 27405.5], [24663.8, 27386.5], [24681.2, 27368.1], [24705.7, 27345.7], [24737.9, 27310.6], [24773.0, 27276.7], [24798.4, 27259.3], [24812.6, 27248.7], [24842.9, 27224.3], [24860, 27202], [24873, 27212], [24888, 27225], [24898, 27271], [24873, 27345], [24872, 27359]];

const tileOf = ([e, n]: P): string => `${Math.floor(e / 256)}_${Math.floor(n / 256)}`;
const at = ([a, b]: readonly P[], t: number): P => [mix(a![0], b![0], t), mix(a![1], b![1], t)];

/** Cuts a stretch into pieces of about `gap` metres and gives those that begin in this tile. */
function* pieces(line: readonly P[], tile: string, gap: number): Generator<{ a: P; b: P; k: number }> {
  const here = inTile(tile);
  for (let i = 0; i + 1 < line.length; i++) {
    const two = [line[i]!, line[i + 1]!];
    const n = Math.max(1, Math.round(Math.hypot(two[1]![0] - two[0]![0], two[1]![1] - two[0]![1]) / gap));
    for (let k = 0; k < n; k++) {
      if (tileOf(at(two, (k + 0.5) / n)) !== tile) continue;
      yield { a: here(at(two, k / n)), b: here(at(two, (k + 1) / n)), k };
    }
  }
}

function lamp(site: Site, [x, z]: P, y: number): void {
  site.mesh.turned(x, z, [[0.09, y], [0.06, y + 0.4], [0.045, y + 3.5]], 6, LAMP);
  site.mesh.turned(x, z, [[0.03, y + 3.45], [0.16, y + 3.55], [0.19, y + 3.85]], 8, GLASS);
  site.mesh.turned(x, z, [[0.42, y + 3.84], [0.36, y + 3.92], [0.05, y + 4.12]], 8, LAMP);
  site.mesh.turned(x, z, [[0.05, y + 3.86], [0.42, y + 3.84]], 8, LAMP);
}

/** Square posts with two rails and a cross between them. */
function crossRail(site: Site, a: P, b: P, y: number): void {
  const u = dir(a, b);
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = Math.max(1, Math.round(long / 2));
  for (const h of [0.22, 0.98]) site.mesh.box(...move(a, u, long / 2), ...u, long, 0.1, y + h, y + h + 0.1, BROWN, BROWN, true);
  for (let k = 0; k < n; k++) {
    const [p, q] = [move(a, u, (k * long) / n), move(a, u, ((k + 1) * long) / n)];
    site.mesh.box(...p, ...u, 0.24, 0.24, y - 0.4, y + 1.2, BROWN);
    const v = (m: P, h: number): V3 => [m[0], y + h, m[1]];
    site.details.tube([v(p, 0.32), v(q, 0.98)], 0.035, 4, BROWN);
    site.details.tube([v(p, 0.98), v(q, 0.32)], 0.035, 4, BROWN);
  }
}

function jetty(tile: string): (site: Site) => void {
  return (site) => {
    const { mesh, blockers } = site;
    const here = inTile(tile);
    for (const [j, line] of [...JETTY, WALK].entries()) {
      const walk = j === JETTY.length;
      for (const { a, b, k } of pieces(line, tile, 8)) {
        const u = dir(a, b);
        const v: P = [-u[1], u[0]];
        const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const middle = move(a, u, long / 2);
        const p = walk ? PALE : PILE;
        // Edge beams under the deck.
        for (const s of [-1, 1]) mesh.box(...move(middle, v, s * (HALF - 0.12)), ...u, long + 0.02, 0.32, DECK - 0.85, DECK - 0.02, p, p, true);
        // A cross beam on a pair of round piles.
        mesh.box(...middle, ...v, HALF * 2 + 0.3, 0.7, DECK - 1.35, DECK - 0.8, p, p, true);
        for (const s of [-1, 1]) {
          const c = move(middle, v, s * 1.15);
          mesh.turned(...c, [[0.46, -1.5], [0.46, SEA + 0.9]], 10, WET);
          mesh.turned(...c, [[0.42, SEA + 0.85], [0.42, DECK - 1.3]], 10, p);
          blockers.circles.push([...c, 0.5, -2, DECK - 1.3]);
        }
        for (const s of [-1, 1]) {
          const [c, d] = [move(a, v, s * (HALF - 0.1)), move(b, v, s * (HALF - 0.1))];
          if (walk) railing(site.details, [c, d], DECK, { post: PALE, rail: PALE, gap: 1.6, high: 1.1, cables: 4 });
          else if (!meets(j, c, d, here)) crossRail(site, c, d, DECK);
        }
        if (!walk && k % 3 === 1) lamp(site, move(middle, v, (k % 2 ? 1 : -1) * (HALF - 0.1)), DECK);
      }
    }
    if (tile === '95_107') shelter(site, here([24330.5, 27606]), here([24336.3, 27614.6]));
    if (tile === '94_107') landing(site, here);
  };
}

/** Where another arm of the jetty joins, the railing has a gap. */
function meets(j: number, c: P, d: P, here: (p: P) => P): boolean {
  const joints: [number, P][] = [[0, [24311.9, 27584.9]], [0, [24308.3, 27579.5]], [1, [24308.3, 27579.5]], [2, [24311.9, 27584.9]]];
  return joints.some(([k, p]) => {
    if (k !== j) return false;
    const [x, z] = here(p);
    return Math.hypot((c[0] + d[0]) / 2 - x, (c[1] + d[1]) / 2 - z) < 4.6;
  });
}

/** A gabled roof on four posts over the jetty. */
function shelter(site: Site, a: P, b: P): void {
  const u = dir(a, b);
  const v: P = [-u[1], u[0]];
  const c: P = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const { mesh } = site;
  for (const d of [-2.4, 2.4]) for (const s of [-1, 1]) {
    const q = move(c, u, d, v, s * 1.55);
    mesh.box(...q, ...u, 0.22, 0.22, DECK, DECK + 2.7, BROWN);
    site.blockers.circles.push([...q, 0.13, DECK - 0.5, DECK + 2.7]);
  }
  const p = (d: number, o: number, h: number): V3 => { const q = move(c, u, d, v, o); return [q[0], DECK + h, q[1]]; };
  for (const s of [-1, 1]) {
    const q: [V3, V3, V3, V3] = [p(-3.2, s * 2.5, 2.6), p(3.2, s * 2.5, 2.6), p(3.2, 0, 3.8), p(-3.2, 0, 3.8)];
    const turned = [q[1], q[0], q[3], q[2]] as typeof q;
    mesh.panel(...(s > 0 ? q : turned), ROOF);
    mesh.panel(...(s > 0 ? turned : q), BROWN);
  }
}

/** The outer landing: a square with a gap in the middle, turned to the rest. */
function landing(site: Site, here: (p: P) => P): void {
  const corners = ([[24253.5, 27600.9], [24241.5, 27606.2], [24235.8, 27598.4], [24244.2, 27592.2]] as P[]).map(here);
  const c: P = [corners.reduce((s, p) => s + p[0], 0) / 4, corners.reduce((s, p) => s + p[1], 0) / 4];
  for (const p of corners) {
    const u = dir(c, p);
    const q = move(p, u, -0.8);
    site.mesh.turned(...q, [[0.46, -1.5], [0.42, DECK - 0.4]], 10, PILE);
    site.blockers.circles.push([...q, 0.5, -2, DECK - 0.5]);
  }
  lamp(site, move(corners[1]!, dir(c, corners[1]!), 1.2), DECK);
}

/** The stone slope down to the sea, and the railing along the walk. */
function coast(tile: string): (site: Site) => void {
  return (site) => {
    for (const { a, b } of pieces(COAST, tile, 11)) {
      const u = dir(a, b);
      // The sea is to the right as you go from the jetty round the point.
      const out: P = [-u[1], u[0]];
      const [y0, y1] = [2.98, 0.2];
      const row = (d: number, h: number): V3[] => [move(a, u, -0.3, out, d), move(b, u, 0.3, out, d)].map(([x, z]): V3 => [x, h, z]);
      const [top, middle, foot] = [row(-0.05, y0), row(2.7, 1.45), row(4.9, y1)];
      const quad = (lower: V3[], upper: V3[], p: typeof SLOPE): void => site.mesh.panel(lower[0]!, lower[1]!, upper[1]!, upper[0]!, p);
      quad(middle, top, SLOPE);
      quad(foot, middle, SLOPE_LOW);
      const [c, d] = [move(a, out, -0.2), move(b, out, -0.2)];
      const long = Math.hypot(d[0] - c[0], d[1] - c[1]);
      const m = move(c, u, long / 2);
      site.mesh.box(...m, ...u, long + 0.05, 0.11, 4.08, 4.15, RAIL, RAIL, true);
      site.details.box(...m, ...u, long, 0.05, 3.18, 3.23, RAIL, RAIL, true);
      site.details.box(...m, ...u, long, 0.05, 3.95, 4, RAIL, RAIL, true);
      site.blockers.walls.push([...c, ...d, 2.5, 4.15]);
      const n = Math.round(long / 2);
      for (let i = 0; i < n; i++) site.mesh.box(...move(c, u, ((i + 0.5) * long) / n), ...u, 0.08, 0.1, 2.9, 4.1, RAIL);
      // Upright bars, seen from both sides.
      const bars = Math.round(long / 0.2);
      for (let i = 0; i < bars; i++) {
        const [p, q] = [move(c, u, ((i + 0.45) * long) / bars), move(c, u, ((i + 0.55) * long) / bars)];
        const v = ([x, z]: P, h: number): V3 => [x, h, z];
        site.details.panel(v(p, 3.2), v(q, 3.2), v(q, 3.97), v(p, 3.97), RAIL);
        site.details.panel(v(q, 3.2), v(p, 3.2), v(p, 3.97), v(q, 3.97), RAIL);
      }
      // Rocks at the foot of the slope.
      for (let i = 0; i < 5; i++) {
        const r = (n: number): number => { const s = Math.sin((a[0] + i * 3.1) * 12.9898 + (a[1] + n) * 78.233) * 43758.5453; return s - Math.floor(s); };
        const q = move(a, u, (i + r(1)) * 2.2, out, 4.4 + r(2) * 1.6);
        const w = 0.35 + r(3) * 0.5;
        ball(site.mesh, [q[0], SEA - 0.1 + r(5) * 0.2, q[1]], [w, w * 0.75, w * 0.8], SLOPE_LOW, r(4) * 3, 6);
      }
    }
  };
}

export default {
  models: [
    ...(['94_107', '95_107', '95_108'] as const).map((tile) => ({ name: `Labrador, jetty in ${tile}`, tile, build: jetty(tile), under: true as const })),
    ...['95_107', '95_108', '96_106', '96_107', '97_106'].map((tile) => ({ name: `Labrador, shore in ${tile}`, tile, build: coast(tile) })),
  ],
} satisfies Landmark;
