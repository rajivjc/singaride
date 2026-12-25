/**
 * The former chapel of Trinity Theological College on Mount Sophia: two white concrete curves that
 * sweep in from wide eaves and rise side by side as fins, with a dark ribbed roof between both ends.
 *
 * Looked at in photos of 2010, 2019, 2023 and 2025. The far side and all heights are estimates.
 */
import type { Site } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { Face } from '../relief.ts';
import { orient, type P } from '../shape.ts';
import { lowest } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';

const TILE = '115_123';
const ID = '7bb1f670';

const WHITE = paint('#dddcd6');
const SHADE = paint('#c3c2bb');
const ROOF = paint('#2d3036', 'roof');
const RIB = paint('#50555d');
const BRICK = paint('#7d4a3b');
const GLASS = paint('#39464b', 'curtain', 'charcoal', 31);
const FRAME = paint('#2f3233');
const STAINED = ['#1c2f4e', '#6b2a27', '#7a5528', '#23453c', '#3f5563', '#7d6f42', '#29233a', '#4f2229', '#56645a'].map((c) => paint(c));

/** The cut through the roof, seen from the front: distance from the middle, and height. */
const LEFT_TOP: P[] = [[-1.15, 10.6], [-1.15, 7.9], [-1.42, 6.75], [-2.05, 5.75], [-3, 4.9], [-4.1, 4.35], [-5.4, 4.12], [-8.6, 4.12]];
const LEFT_UNDER: P[] = [[-0.35, 11], [-0.35, 7.2], [-0.6, 6.2], [-1.2, 5.2], [-2.1, 4.3], [-3.2, 3.55], [-4.5, 3.1], [-8.1, 3]];
const RIGHT_TOP: P[] = [[1.15, 8.8], [1.15, 6.3], [1.22, 5.4], [1.6, 4.72], [2.3, 4.25], [3.2, 4.12], [5, 4.12], [8.4, 4.12]];
const RIGHT_UNDER: P[] = [[0.35, 8.6], [0.35, 5.9], [0.5, 4.8], [0.95, 3.95], [1.7, 3.3], [2.8, 3.02], [5, 3], [7.8, 3]];
/** The roof ends at the ridge above and at the flat eaves below. */
const RIDGE = 7.1;

/** A smooth curve through the points, with the first and last pieces kept straight. */
function smooth(points: P[], n = 5): P[] {
  const out: P[] = [points[0]!];
  for (let i = 0; i + 1 < points.length; i++) {
    const [b, c] = [points[i]!, points[i + 1]!];
    const straight = i === 0 || i === points.length - 2;
    const [a, d] = [points[i - 1] ?? b, points[i + 2] ?? c];
    for (let k = 1; k <= n; k++) {
      const t = k / n;
      const mix = (j: 0 | 1): number => straight
        ? b[j] + (c[j] - b[j]) * t
        : 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3);
      out.push([mix(0), mix(1)]);
    }
  }
  return out;
}

/** Pieces of the front stood up in space: x from the middle, height, and distance out from the front. */
type Place = (x: number, y: number, out: number) => V3;

/** A slab between two edges of the same number of points, from `d0` out to `d1`. */
function slab(mesh: Mesh, at: Place, top: P[], under: P[], d0: number, d1: number, p: Paint): void {
  const row = (edge: P[], d: number): V3[] => edge.map(([x, y]) => at(x, y, d));
  mesh.sheet([row(top, d1), row(under, d1)], p, [1, 1], true);
  mesh.sheet([row(top, d0), row(under, d0)], p, [1, 1], true);
  mesh.sheet([row(top, d0), row(top, d1)], p, [1, 1], true);
  mesh.sheet([row(under, d0), row(under, d1)], p, [1, 1], true);
  for (const i of [0, top.length - 1]) mesh.sheet([[at(...top[i]!, d0), at(...top[i]!, d1)], [at(...under[i]!, d0), at(...under[i]!, d1)]], p, [1, 1], true);
}

/** Where a curve crosses a height. */
function across(edge: P[], y: number): number {
  for (let i = 0; i + 1 < edge.length; i++) {
    const [a, b] = [edge[i]!, edge[i + 1]!];
    if ((a[1] - y) * (b[1] - y) <= 0 && a[1] !== b[1]) return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]);
  }
  return edge.at(-1)![0];
}

function chapel(site: Site): void {
  const { mesh, details } = site;
  const g = lowest(site, site.city.outline(TILE, ID));
  // The front looks north-west, towards the drive.
  const f = new Face(mesh, [41.8, 193], [35.6, 199.8]);
  const m = f.length / 2;
  const deep = 18.7;
  const at: Place = (x, y, out) => f.at(m + x, g + y, out);
  const sides = [[smooth(LEFT_TOP), smooth(LEFT_UNDER)], [smooth(RIGHT_TOP), smooth(RIGHT_UNDER)]] as const;
  const ends = [[0.3, 1.2], [-deep - 0.1, -deep + 0.8]] as const;

  for (const [top, under] of sides) {
    for (const [d0, d1] of ends) slab(mesh, at, top, under, d0, d1, WHITE);
    // The roof: a dark skin a little below the white ends, and a pale ceiling under it.
    const s = Math.sign(top[0]![0]);
    const eave = s < 0 ? 5.4 : 3.2;
    const skin = [[s * 1.05, RIDGE] as P, ...top.filter(([x, y]) => y < RIDGE && Math.abs(x) <= eave).map(([x, y]): P => [x - s * 0.1, y - 0.16])];
    const [near, far] = [ends[0][0], ends[1][1]];
    mesh.sheet([skin.map(([x, y]) => at(x, y, far)), skin.map(([x, y]) => at(x, y, near))], ROOF, [6, 3], true);
    const ceiling = under.filter(([x, y]) => y < RIDGE && Math.abs(x) < 4.8);
    mesh.sheet([ceiling.map(([x, y]) => at(x, y, near)), ceiling.map(([x, y]) => at(x, y, far))], SHADE, [1, 1], true);
    const rib = skin.filter((_, i) => i % 2 === 0 || i === skin.length - 1);
    for (let d = far + 0.25; d < near; d += 0.45) {
      details.sheet([rib.map(([x, y]) => at(x + s * 0.1, y + 0.1, d)), rib.map(([x, y]) => at(x + s * 0.1, y + 0.1, d + 0.12))], RIB, [1, 1], true);
    }
    // The flat eave: a slab, a beam over the wall, and slanted brackets that reach past it.
    const flat = (x0: number, x1: number, y0: number, y1: number): void => slab(mesh, at, [[s * x0, y1], [s * x1, y1]], [[s * x0, y0], [s * x1, y0]], far, near, WHITE);
    flat(eave - 0.4, s < 0 ? 5.9 : 4.95, 3.72, 3.88);
    flat(s < 0 ? 5.6 : 4.65, s < 0 ? 5.9 : 4.95, 3, 3.88);
    const count = 6;
    for (let i = 1; i < count; i++) {
      const d = near + ((far - near) * i) / count;
      slab(mesh, at, [[s * eave, 4.16], [s * 7.3, 4.16]], [[s * eave, 3.8], [s * 6.6, 3.05]], d - 0.16, d + 0.16, WHITE);
    }
  }
  // The white ridge between the fins.
  slab(mesh, at, [[-1.15, 7.85], [1.15, 7.85]], [[-1.15, RIDGE], [1.15, RIDGE]], ends[1][1], ends[0][0], WHITE);
  for (const [d0, d1] of ends) slab(mesh, at, [[-0.4, 7.85], [0.4, 7.85]], [[-0.4, 6.6], [0.4, 6.6]], d0 + 0.15, d1 - 0.15, WHITE);

  gap(site, at, sides[0][1], sides[1][1], -1.1, true);
  gap(site, at, sides[0][1], sides[1][1], -deep + 0.6, false);

  // The hall: glass and dark brick under the eaves, with doors at the back of a deep porch.
  const [left, right] = [-m, m];
  const porch = 2.4;
  const hall: P[] = [f.spot(0, -porch), f.spot(f.length, -porch), f.spot(f.length, -deep), f.spot(0, -deep)];
  hall.forEach((p, i) => {
    const w = new Face(mesh, p, hall[(i + 1) % 4]!);
    const close = w.on(details);
    const bays = i % 2 ? 6 : 5;
    const wide = w.length / bays;
    w.flat(0, w.length, g + 2.75, g + 3.05, 0.02, WHITE);
    w.flat(0, w.length, g - 0.3, g + 0.12, 0.02, FRAME);
    for (let k = 0; k < bays; k++) {
      const [u0, u1] = [k * wide, (k + 1) * wide];
      const brick = i === 0 ? k === 1 || k === 3 : i === 2 || k === 5;
      if (brick) w.flat(u0, u1, g + 0.12, g + 2.75, 0, BRICK);
      else w.glass(u0, u1, g + 0.12, g + 2.75, -0.05, GLASS, [2, 2]);
      close.block(u0 - 0.04, u0 + 0.04, g, g + 2.75, -0.05, 0.05, FRAME);
    }
  });
  // The ceiling of the porch in front of the doors.
  mesh.floor(orient([f.spot(0, 0.3), f.spot(f.length, 0.3), f.spot(f.length, -porch), f.spot(0, -porch)]), g + 3.04, SHADE, [], true);
  // Above the hall's side walls, up to the eaves.
  for (const [x, d] of [[left, 0], [right, 0]] as const) mesh.sheet([[at(x, 3, d), at(x, 3, -deep)], [at(x, 3.75, d), at(x, 3.75, -deep)]], WHITE, [1, 1], true);
  // A white beam over the doors. It carried a name, which is left out.
  f.block(m - 5.4, m + 5.4, g + 2.78, g + 3.1, 0, 0.3, WHITE);
  for (const x of [-5.1, 5.1]) f.block(m + x - 0.12, m + x + 0.12, g - 0.3, g + 2.78, 0, 0.24, FRAME);
}

/** The tall gap between the two curves: coloured glass at the front, plain glass at the back. */
function gap(site: Site, at: Place, left: P[], right: P[], out: number, coloured: boolean): void {
  const rows = coloured ? 15 : 5;
  const [low, high] = [3.05, 6.7];
  const y = (r: number): number => low + ((high - low) * r) / rows;
  const point = (r: number, t: number): V3 => {
    const [a, b] = [across(left, y(r)), across(right, y(r))];
    return at(a + (b - a) * t, y(r), out);
  };
  const { mesh, details } = site;
  const face = (a: V3, b: V3, c: V3, p: Paint): void => {
    mesh.triangle(mesh.vertex(a, [0, 0], p), mesh.vertex(b, [0, 0], p), mesh.vertex(c, [0, 0], p));
    mesh.triangle(mesh.vertex(a, [0, 0], p), mesh.vertex(c, [0, 0], p), mesh.vertex(b, [0, 0], p));
  };
  let seed = 5;
  const next = (): number => { seed = (seed * 48271) % 2147483647; return seed / 2147483647; };
  const cells = coloured ? 12 : 3;
  // The points between the pieces are moved about, so that the panes look cut by hand.
  const grid = Array.from({ length: rows + 1 }, (_, r) => Array.from({ length: cells + 1 }, (_, c) => point(r, Math.min(1, Math.max(0, (c + (c > 0 && c < cells ? (next() - 0.5) * 0.8 : 0)) / cells)))));
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cells; c++) {
      const [a, b, d, e] = [grid[r]![c]!, grid[r]![c + 1]!, grid[r + 1]![c + 1]!, grid[r + 1]![c]!];
      const colour = (): Paint => coloured ? (r > 11 ? STAINED[next() < 0.6 ? 1 : 2]! : STAINED[Math.floor(next() * STAINED.length)]!) : GLASS;
      face(a, b, d, colour());
      face(a, d, e, colour());
      if (coloured) details.tube([a, d], 0.012, 3, SHADE);
      if (coloured) details.tube([a, b], 0.012, 3, SHADE);
    }
  }
}

export default {
  models: [{ name: 'Former chapel on Mount Sophia', tile: TILE, build: chapel }],
  corrections: { [ID]: { hide: true, why: 'Modelled by hand' } },
} satisfies Landmark;
