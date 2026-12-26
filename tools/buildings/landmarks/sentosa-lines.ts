/**
 * The concrete beams of the monorail to Sentosa, and the towers and ropes of the cable
 * cars and the chairlift. The trains and cabins on them move, and belong to
 * src/modules/skyrides. Where the lines run is the map's; heights are guessed.
 */
import { svy21ToWorld, tileId, worldToTile } from '../../../src/world/grid.ts';
import { Loop, chairs, harbour, island, north, south, type Line, type Ropeway } from '../../../src/modules/skyrides/course.ts';
import { nearestOn } from '../city.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';

const CONCRETE = paint('#a3a29c');
const SHADE = paint('#8f8b83');
const PIER = paint('#b3afa6');
const IVY = paint('#49703a', 'planting', 'moss');
/** Between these northings ferns and creepers cover the columns. */
const IVY_FROM = svy21ToWorld(27000, 26600).z;
const IVY_TO = svy21ToWorld(27000, 27345).z;
const TRAY = paint('#6f7376', 'metal');
const ROPE = paint('#3b4043');
const TOWER = paint('#c2c4c0');
const STEEL = paint('#596264', 'metal');
const WHEEL = paint('#4b5054');

/** Metres from one pier to the next. */
const SPAN = 26;
/** Half the width of the beam, and how deep it is. */
const HALF = 0.42;
const DEEP = 1.45;

const at = (line: Line, s: number): V3 => line.spot(s, [0, 0, 0]);
const inTile = (site: Site, x: number, z: number): boolean => x >= -site.dx && x < -site.dx + 256 && z >= -site.dz && z < -site.dz + 256;

/** The stretches of a line that belong to this tile, as world points on both ends with the direction there. */
function beam(site: Site, line: Line): void {
  const n = Math.round(line.length / 5);
  const { mesh, details } = site;
  const cut = (i: number): { p: V3; side: P } => {
    const s = (i / n) * line.length;
    const [a, b] = [at(line, s - 1), at(line, s + 1)];
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
    return { p: at(line, s), side: [-(b[2] - a[2]) / l, (b[0] - a[0]) / l] };
  };
  for (let i = 0; i < n; i++) {
    const [f, g] = [cut(i), cut(i + 1)];
    if (!inTile(site, (f.p[0] + g.p[0]) / 2, (f.p[2] + g.p[2]) / 2)) continue;
    const v = ({ p, side }: typeof f, out: number, down: number): V3 => [p[0] + side[0] * out + site.dx, p[1] - down, p[2] + side[1] * out + site.dz];
    // The side to the right of travel is +side.
    mesh.quad(v(f, HALF, 0), v(g, HALF, 0), v(g, -HALF, 0), v(f, -HALF, 0), CONCRETE, [0, 0, 0.3, 0.3]);
    mesh.quad(v(f, HALF, DEEP), v(g, HALF, DEEP), v(g, HALF, 0), v(f, HALF, 0), CONCRETE, [0, 0, 1, 0.35]);
    mesh.quad(v(g, -HALF, DEEP), v(f, -HALF, DEEP), v(f, -HALF, 0), v(g, -HALF, 0), CONCRETE, [0, 0, 1, 0.35]);
    mesh.quad(v(g, HALF, DEEP), v(f, HALF, DEEP), v(f, -HALF, DEEP), v(g, -HALF, DEEP), SHADE, [0, 0, 1, 0.2]);
    // The rail that carries the current, on both flanks.
    for (const k of [-1, 1]) details.tube([v(f, k * (HALF + 0.07), 0.75), v(g, k * (HALF + 0.07), 0.75)], 0.05, 3, TRAY);
  }
}

/** Whether a pier can stand here without blocking a street or path at ground level. */
const free = (site: Site, x: number, z: number, room: number): boolean =>
  !site.city.streetsNear(x, z, 16).some((s) => s.level <= 1 && nearestOn(s, x, z).distance < s.width / 2 + room);

/** Finds the nearest free spot along the line. */
function step(site: Site, line: Line, s: number, room: number, where: (s: number) => P): number | null {
  for (const d of [0, 2, -2, 4, -4, 6, -6, 8, -8, 10, -10]) {
    const k = s + d;
    if (k > 1 && k < line.length - 1 && free(site, ...where(k), room)) return k;
  }
  return null;
}

/** The nearest point of the other line. */
function across(line: Line, x: number, z: number): { p: V3; d: number } {
  let best = { p: at(line, 0), d: Infinity };
  for (let s = 0; s <= line.length; s += 2) {
    const p = at(line, s);
    const d = Math.hypot(p[0] - x, p[2] - z);
    if (d < best.d) best = { p, d };
  }
  return best;
}

function pier(site: Site, x: number, z: number, side: P, wide: number, top: number): void {
  const { mesh } = site;
  const [cx, cz] = [x + site.dx, z + site.dz];
  const foot = Math.min(groundAt(site, cx, cz), 3) - 1.5;
  const [ux, uz] = side;
  mesh.box(cx, cz, ux, uz, 1.25, 1.5, foot, top - 1.5, PIER);
  // The head widens upwards to carry both beams.
  const ring = (along: number, deep: number): P[] => [
    [cx - ux * along - uz * deep, cz - uz * along + ux * deep], [cx + ux * along - uz * deep, cz + uz * along + ux * deep],
    [cx + ux * along + uz * deep, cz + uz * along - ux * deep], [cx - ux * along + uz * deep, cz - uz * along - ux * deep],
  ];
  const half = wide / 2;
  mesh.loft(ring(0.75, 0.75), top - 2.2, ring(half, 0.75), top - 1, PIER);
  mesh.loft(ring(half, 0.75), top - 1, ring(half, 0.75), top - 0.05, PIER);
  mesh.floor(ring(half, 0.75), top - 0.05, SHADE);
  mesh.floor(ring(0.75, 0.75), top - 2.2, SHADE, [], true);
  if (z < IVY_FROM && z > IVY_TO) ivy(site, cx, cz, foot + 1.5, top - 2.1, x);
}

/** A lumpy sleeve of leaves round a column. */
function ivy({ mesh }: Site, x: number, z: number, from: number, to: number, seed: number): void {
  const rows = Math.max(3, Math.round((to - from) / 1.1));
  const bump = (i: number, r: number): number => { const s = Math.sin((i % 10) * 12.9 + r * 78.2 + seed) * 43758.5; return s - Math.floor(s); };
  const spot = (i: number, r: number): V3 => {
    const a = (i / 10) * Math.PI * 2;
    const out = 1.08 + bump(i, r) * 0.42 + (r === 0 ? 0.35 : 0);
    return [x + Math.cos(a) * out, from + ((to - from) * r) / rows + (r === rows ? bump(i, 77) * 0.5 - 0.4 : 0), z - Math.sin(a) * out];
  };
  // Corners are shared, so that the light runs softly round the column.
  const corners = Array.from({ length: rows + 1 }, (_, r) => Array.from({ length: 11 }, (_, i) =>
    mesh.vertex(spot(i, r), [(i / 10) * 2, (r * 1.1) / 4], IVY)));
  for (let r = 0; r < rows; r++) for (let i = 0; i < 10; i++) {
    mesh.triangle(corners[r]![i]!, corners[r]![i + 1]!, corners[r + 1]![i + 1]!);
    mesh.triangle(corners[r]![i]!, corners[r + 1]![i + 1]!, corners[r + 1]![i]!);
  }
}

function piers(site: Site, line: Line, other: Line, both: boolean): void {
  for (let base = 9; base < line.length - 4; base += SPAN) {
    const [x0, , z0] = at(line, base);
    if (Math.hypot(x0 + site.dx - 128, z0 + site.dz - 128) > 200) continue;
    const near = across(other, x0, z0);
    const joined = near.d < 8.5;
    if (joined && !both) continue;
    const middle = (s: number): P => {
      const p = at(line, s);
      if (!joined) return [p[0], p[2]];
      const q = across(other, p[0], p[2]).p;
      return [(p[0] + q[0]) / 2, (p[2] + q[2]) / 2];
    };
    const s = step(site, line, base, 1.1, middle);
    if (s === null) continue;
    const [x, z] = middle(s);
    if (!inTile(site, x, z)) continue;
    const p = at(line, s);
    const [a, b] = [at(line, s - 1), at(line, s + 1)];
    const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
    const side: P = [-(b[2] - a[2]) / l, (b[0] - a[0]) / l];
    pier(site, x, z, side, joined ? Math.max(2.2, near.d + 1.7) : 2.2, p[1] - DEEP);
  }
}

// --- Cable cars -------------------------------------------------------------------

function ropes(site: Site, way: Ropeway): void {
  const loop = new Loop(way);
  const a: [number, number, number, number] = [0, 0, 0, 0];
  const b: [number, number, number, number] = [0, 0, 0, 0];
  const n = Math.round(loop.length / 14);
  for (let i = 0; i < n; i++) {
    loop.place((i / n) * loop.length, a);
    loop.place(((i + 1) / n) * loop.length, b);
    if (!inTile(site, (a[0] + b[0]) / 2, (a[2] + b[2]) / 2)) continue;
    site.mesh.tube([[a[0] + site.dx, a[1], a[2] + site.dz], [b[0] + site.dx, b[1], b[2] + site.dz]], way === chairs ? 0.03 : 0.045, 3, ROPE);
  }
}

/** A single tapering tube with an arm for each rope and a row of small wheels under it. */
function mast(site: Site, way: Ropeway, i: number, radius: number): void {
  const { mesh, details } = site;
  const m = way.masts[i]!;
  if (!inTile(site, m.x, m.z)) return;
  const [p, q] = [way.masts[i - 1]!, way.masts[i + 1]!];
  const l = Math.hypot(q.x - p.x, q.z - p.z);
  const [ux, uz] = [(q.x - p.x) / l, (q.z - p.z) / l];
  const [x, z] = [m.x + site.dx, m.z + site.dz];
  const y = groundAt(site, x, z);
  const half = way.apart / 2;
  const skin = way === harbour ? TOWER : STEEL;
  mesh.turned(x, z, [[radius * 1.9, y - 0.3], [radius * 1.9, y + 0.5], [radius * 1.25, y + 0.5], [radius * 0.8, m.y + 1.4], [0, m.y + 1.5]], 14, skin);
  mesh.box(x, z, -uz, ux, way.apart + 1.2, radius * 1.1, m.y + 0.45, m.y + 1.05, STEEL, STEEL, true);
  for (const k of [-half, half]) {
    const [cx, cz] = [x - uz * k, z + ux * k];
    mesh.box(cx, cz, ux, uz, 3.4, 0.24, m.y + 0.06, m.y + 0.4, WHEEL, WHEEL, true);
    for (const d of [-1.4, -0.7, 0, 0.7, 1.4]) details.box(cx + ux * d, cz + uz * d, ux, uz, 0.42, 0.34, m.y - 0.2, m.y + 0.12, WHEEL, WHEEL, true);
    // A platform beside the wheels for whoever greases them.
    details.box(cx - uz * Math.sign(k) * 0.7, cz + ux * Math.sign(k) * 0.7, ux, uz, 3.4, 0.6, m.y - 0.35, m.y - 0.28, TRAY, TRAY, true);
  }
  // Ladder.
  details.box(x + ux * (radius * 1.1), z + uz * (radius * 1.1), -uz, ux, 0.45, 0.1, y + 2.5, m.y + 0.4, TRAY);
}

function lines(site: Site): void {
  beam(site, north);
  beam(site, south);
  piers(site, north, south, true);
  piers(site, south, north, false);
  for (const way of [harbour, island, chairs]) ropes(site, way);
  for (const [way, radius] of [[harbour, 1.5], [island, 0.62], [chairs, 0.36]] as const) {
    for (let i = 1; i < way.masts.length - 1; i++) {
      // The tower block at the harbour carries the ropes itself.
      if (way !== harbour || i !== 2) mast(site, way, i, radius);
    }
  }
}

/** Every tile that some line crosses. */
const tiles = new Set<string>();
const visit = (x: number, z: number): void => {
  const { tx, ty } = worldToTile(x, z);
  tiles.add(tileId(tx, ty));
};
for (const line of [north, south]) for (let s = 0; s <= line.length; s += 4) { const p = at(line, s); visit(p[0], p[2]); }
for (const way of [harbour, island, chairs]) {
  const loop = new Loop(way);
  for (let s = 0; s < loop.length; s += 7) { const p = loop.place(s, [0, 0, 0, 0]); visit(p[0], p[2]); }
}

export default {
  models: [...tiles].sort().map((tile) => ({ name: `Monorail and cable cars, ${tile}`, tile, build: lines })),
} satisfies Landmark;
