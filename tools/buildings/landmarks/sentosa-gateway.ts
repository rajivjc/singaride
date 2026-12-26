/**
 * The road to Sentosa over the water: white railings with rings and crosses, stone stands
 * with bougainvillea and five-globe lamps, two grey towers with a white arch between them, and
 * a third tower between the two roads. Checked against photos taken from both roads.
 * Guessed: the backs of the towers and the exact place of each lamp. The sign has no brand.
 *
 * Everything is measured from the roads on the map, so it follows them when the ground
 * changes. tools/trees/thickets.ts plants the flowers on the stands.
 */
import { svy21ToWorld, tileOrigin } from '../../../src/world/grid.ts';
import { lettering } from '../../hdb/kit.ts';
import type { City, Street } from '../city.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import type { P, Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { ball, mix, paint, steps } from './kit.ts';

const north = (n: number): number => svy21ToWorld(27000, n).z;
/** World z of the two ends of the bridges. */
const [SOUTH_END, NORTH_END] = [north(26598), north(26988)];

const KERB = paint('#a09b91', 'roof');
const RAIL = paint('#e9ebea', 'metal');
const GREEN = paint('#2f5f55', 'metal');
const GLOBE = paint('#f1ead2', 'plain', 'white', 3);
const BLOCKWORK = paint('#a7adb1', 'roof');
const JOINT = paint('#7c8286');
const LEAD = paint('#6f8a92', 'metal');
const PANE = paint('#2f7f98', 'curtain', 'aluminium', 5);

/** One railing: which way, which side of it (east is 1), and how far from the middle of the way. */
export interface Rail { way: string; east: 1 | -1; off(width: number): number }
const RAILS: Rail[] = [
  { way: '313a12e7', east: 1, off: (w) => w / 2 + 0.45 },
  { way: 'dab18f56', east: -1, off: (w) => w / 2 + 0.45 },
  { way: '653f6120', east: 1, off: (w) => w / 2 + 0.3 },
  { way: '3b054584', east: 1, off: (w) => w / 2 + 0.3 },
];
/** Metres between the stands with flowers. */
const STAND_GAP = 23;
const STAND = { long: 3, deep: 1.1, high: 1.35 };

export interface Spot { x: number; y: number; z: number; t: P }
export interface Run { spots: Spot[]; length: number }

/** A line beside a road, from south to north, in world metres. */
export function lineOf(ways: Street[], { way, east, off }: Rail, south = SOUTH_END, up = NORTH_END): Run {
  const points = ways.filter((s) => s.id.startsWith(way)).flatMap((s) => {
    const p = s.points.map((q) => ({ x: q[0], y: q[1], z: q[2], w: s.width }));
    return p;
  }).filter(({ z }) => z <= south + 12 && z >= up - 12).sort((a, b) => b.z - a.z).filter((p, i, l) => !i || l[i - 1]!.z - p.z > 0.3);
  const spots = points.map((p, i): Spot => {
    const [a, b] = [points[Math.max(0, i - 1)]!, points[Math.min(points.length - 1, i + 1)]!];
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const t: P = [(b.x - a.x) / l, (b.z - a.z) / l];
    // Going north, east is on the right.
    return { x: p.x - t[1] * east * off(p.w), y: p.y, z: p.z + t[0] * east * off(p.w), t };
  });
  let length = 0;
  for (let i = 1; i < spots.length; i++) length += Math.hypot(spots[i]!.x - spots[i - 1]!.x, spots[i]!.z - spots[i - 1]!.z);
  return { spots, length };
}

export function at(run: Run, s: number): Spot {
  let left = s;
  for (let i = 1; i < run.spots.length; i++) {
    const [a, b] = [run.spots[i - 1]!, run.spots[i]!];
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    if (left <= l || i === run.spots.length - 1) {
      const k = l ? Math.min(1, left / l) : 0;
      return { x: mix(a.x, b.x, k), y: mix(a.y, b.y, k), z: mix(a.z, b.z, k), t: [(b.x - a.x) / (l || 1), (b.z - a.z) / (l || 1)] };
    }
    left -= l;
  }
  return run.spots.at(-1)!;
}

export const nearby = (city: City, tx: number, ty: number): Street[] => {
  const o = tileOrigin(tx, ty);
  return city.streetsNear(o.x + 128, o.z + 128, 260);
};
/** The stands are at fixed northings, so that they are the same from every tile. */
const standsOn = (run: Run): number[] => {
  const found: number[] = [];
  let s = 0;
  for (let i = 1; i < run.spots.length; i++) {
    const [a, b] = [run.spots[i - 1]!, run.spots[i]!];
    const l = Math.hypot(b.x - a.x, b.z - a.z);
    const from = Math.ceil((SOUTH_END - a.z) / STAND_GAP - 0.5);
    for (let k = from; SOUTH_END - (k + 0.5) * STAND_GAP > b.z; k++) {
      const z = SOUTH_END - (k + 0.5) * STAND_GAP;
      if (z <= a.z) found.push(s + (l * (a.z - z)) / (a.z - b.z));
    }
    s += l;
  }
  return found.filter((at) => at > STAND.long && at < run.length - STAND.long);
};

/** Where flowers grow: the middle of each stand, its direction and the height of its top. */
export function stands(city: City, tx: number, ty: number): Spot[] {
  return RAILS.flatMap((r) => {
    const run = lineOf(nearby(city, tx, ty), r);
    return run.spots.length < 2 ? [] : standsOn(run).map((s) => { const p = at(run, s); return { ...p, y: p.y + STAND.high }; });
  }).filter(({ x, z }) => { const o = tileOrigin(tx, ty); return x >= o.x && x < o.x + 256 && z >= o.z && z < o.z + 256; });
}

function rails(site: Site, tx: number, ty: number, which: readonly number[]): void {
  const { city, mesh, details } = site;
  const mine = (p: Spot): boolean => { const [x, z] = [p.x + site.dx, p.z + site.dz]; return x >= 0 && x < 256 && z >= 0 && z < 256; };
  const ways = nearby(city, tx, ty);
  for (const r of which) {
    const run = lineOf(ways, RAILS[r]!);
    if (run.spots.length < 2) continue;
    const middles = standsOn(run);
    for (const s of middles) if (mine(at(run, s))) stand(site, at(run, s), r % 2 === 0 ? -1 : 1);
    const bays: [number, number][] = [...middles, run.length + STAND.long / 2].map((s, i) => [i ? middles[i - 1]! + STAND.long / 2 : 0, s - STAND.long / 2]);
    for (const [from, to] of bays) {
      const n = Math.max(1, Math.round((to - from) / 1.35));
      for (let i = 0; i < n; i++) {
        const [a, b] = [at(run, mix(from, to, i / n)), at(run, mix(from, to, (i + 1) / n))];
        if (!mine({ ...a, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 })) continue;
        const p: P = [a.x + site.dx, a.z + site.dz];
        const q: P = [b.x + site.dx, b.z + site.dz];
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
        const t: P = [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
        const y = (a.y + b.y) / 2;
        const ring = (half: number): Ring => [
          [p[0] - t[1] * half, p[1] + t[0] * half], [p[0] + t[1] * half, p[1] - t[0] * half], [q[0] + t[1] * half, q[1] - t[0] * half], [q[0] - t[1] * half, q[1] + t[0] * half],
        ];
        mesh.prism(ring(0.17), y - 0.6, y + 0.3, KERB, KERB);
        // The rails are seen from afar, the pattern between them only from near by.
        for (const [h, thick] of [[0.4, 0.05], [1.2, 0.07]] as const) mesh.prism(ring(0.035), y + h, y + h + thick, RAIL, RAIL, true);
        pattern(p, t, l, y);
      }
    }
  }

  function pattern(p: P, t: P, l: number, y: number): void {
    const both = (a: P, b: P, half: number): void => {
      // A flat bar from a to b, given as metres along and up, that shows on both sides.
      const d = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const [ox, oy] = [(-(b[1] - a[1]) / d) * half, ((b[0] - a[0]) / d) * half];
      const v = (s: number, h: number, out: number): V3 => [p[0] + t[0] * s + t[1] * out, y + h, p[1] + t[1] * s - t[0] * out];
      for (const side of [1, -1]) {
        const c = [v(a[0] - ox, a[1] - oy, 0.02 * side), v(b[0] - ox, b[1] - oy, 0.02 * side), v(b[0] + ox, b[1] + oy, 0.02 * side), v(a[0] + ox, a[1] + oy, 0.02 * side)] as const;
        if (side > 0) details.quad(c[0], c[1], c[2], c[3], RAIL, [0, 0, 0.1, 0.1]);
        else details.quad(c[1], c[0], c[3], c[2], RAIL, [0, 0, 0.1, 0.1]);
      }
    };
    const [low, high, mid] = [0.45, 1.2, 0.825];
    both([0.06, low], [0.06, high], 0.028);
    both([0.17, low], [0.17, high], 0.028);
    both([l - 0.06, low], [l - 0.06, high], 0.028);
    both([0.17, low], [l - 0.06, high], 0.02);
    both([0.17, high], [l - 0.06, low], 0.02);
    const c = (0.17 + l - 0.06) / 2;
    const corners = Array.from({ length: 8 }, (_, i): P => [c + Math.cos((i / 8) * 2 * Math.PI) * 0.235, mid + Math.sin((i / 8) * 2 * Math.PI) * 0.235]);
    corners.forEach((a, i) => both(a, corners[(i + 1) % 8]!, 0.02));
  }
}

/** A stone stand with a trough on top, and a lamp behind the flowers. */
function stand(site: Site, p: Spot, back: 1 | -1): void {
  const { mesh } = site;
  const [x, z] = [p.x + site.dx, p.z + site.dz];
  const [tx, tz] = p.t;
  mesh.box(x, z, tx, tz, STAND.long, STAND.deep, p.y - 0.8, p.y + STAND.high, KERB);
  mesh.box(x, z, tx, tz, STAND.long + 0.14, STAND.deep + 0.14, p.y + STAND.high - 0.14, p.y + STAND.high, KERB);
  lamp(site, x - tz * back * 0.25, z + tx * back * 0.25, p.y + STAND.high, p.t);
}

/** A green post with five globes, in tile metres. */
export function lamp({ mesh, details }: Site, lx: number, lz: number, y: number, [tx, tz]: P): void {
  mesh.turned(lx, lz, [[0.2, y], [0.2, y + 0.5], [0.11, y + 0.7], [0.075, y + 3.4], [0.12, y + 3.5], [0.06, y + 3.75], [0.06, y + 4]], 8, GREEN);
  ball(mesh, [lx, y + 4.25, lz], [0.25, 0.25, 0.25], GLOBE, 0, 8);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.atan2(tz, tx);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    details.tube([0, 0.4, 0.75, 1].map((k): V3 => [lx + c * 0.62 * k, y + 3.45 + Math.sin(k * Math.PI) * -0.14 + k * 0.1, lz + s * 0.62 * k]), 0.035, 4, GREEN);
    ball(mesh, [lx + c * 0.62, y + 3.78, lz + s * 0.62], [0.23, 0.23, 0.23], GLOBE, 0, 8);
  }
}

/** A tower of grey blocks that gets narrower as it goes up, with an open room and a lead cap on top. */
function tower(site: Site, x: number, z: number, y: number): void {
  const { mesh, details } = site;
  const ring = (half: number): Ring => [[x - half, z + half], [x + half, z + half], [x + half, z - half], [x - half, z - half]];
  const half = (h: number): number => mix(2.45, 1.95, h / 12.6);
  mesh.loft(ring(2.45), y - 1, ring(half(12.6)), y + 12.6, BLOCKWORK);
  for (let h = 1.1; h < 12.4; h += 1.15) mesh.loft(ring(half(h) + 0.025), y + h, ring(half(h) + 0.02), y + h + 0.07, JOINT);
  for (const [k, h] of [[0.35, 2.6], [-0.35, 7.2], [0.3, 10.2]] as const) {
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const out = half(h) + 0.03;
      const [cx, cz] = [x + nx * out - nz * k, z + nz * out + nx * k];
      details.box(cx, cz, -nz, nx, 0.78, 0.1, y + h - 0.06, y + h + 0.84, RAIL);
      details.box(cx + nx * 0.03, cz + nz * 0.03, -nz, nx, 0.62, 0.1, y + h, y + h + 0.76, PANE);
    }
  }
  mesh.prism(ring(2.25), y + 12.6, y + 13, KERB, KERB, true);
  // The open room: four corner piers under an arch on each side.
  for (const [i, j] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) mesh.box(x + i * 1.55, z + j * 1.55, 1, 0, 0.75, 0.75, y + 13, y + 15.6, BLOCKWORK);
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    for (const s of [1, -1]) {
      const arch = steps(6).map((k): P => { const a = (k * Math.PI) / 2; return [1.18 * Math.cos(a), 1.18 * Math.sin(a)]; });
      for (const out of [1.9, 1.2]) {
        const face = out > 1.5 ? 1 : -1;
        const v = (u: number, h: number): V3 => [x + nx * out - nz * u, y + 14.1 + h, z + nz * out + nx * u];
        arch.slice(1).forEach((b, i) => {
          const a = arch[i]!;
          const c = [v(a[0] * s, a[1]), v(a[0] * s, 1.5), v(b[0] * s, 1.5), v(b[0] * s, b[1])] as const;
          if (s * face > 0) mesh.quad(c[1], c[0], c[3], c[2], BLOCKWORK, [0, 0, 0.3, 0.3]);
          else mesh.quad(c[0], c[1], c[2], c[3], BLOCKWORK, [0, 0, 0.3, 0.3]);
        });
      }
    }
  }
  mesh.prism(ring(2.15), y + 15.55, y + 15.95, KERB, KERB, true);
  mesh.loft(ring(2.05), y + 15.95, ring(0.55), y + 17.1, LEAD);
  mesh.box(x, z, 1, 0, 0.9, 0.9, y + 17, y + 17.7, BLOCKWORK);
  mesh.loft(ring(0.62), y + 17.7, ring(0.04), y + 18.3, LEAD);
  mesh.turned(x, z, [[0.04, y + 18.2], [0.02, y + 19.1]], 5, LEAD);
}

/** Middle of a road at a northing, in tile metres, and its height. */
function roadAt(site: Site, way: string, z: number, tx: number, ty: number): { x: number; y: number; half: number } | null {
  for (const s of nearby(site.city, tx, ty)) {
    if (!s.id.startsWith(way)) continue;
    for (let i = 1; i < s.points.length; i++) {
      const [a, b] = [s.points[i - 1]!, s.points[i]!];
      if ((a[2] - z) * (b[2] - z) > 0 || a[2] === b[2]) continue;
      const k = (z - a[2]) / (b[2] - a[2]);
      return { x: mix(a[0], b[0], k) + site.dx, y: mix(a[1], b[1], k), half: s.width / 2 };
    }
  }
  return null;
}

function gate(site: Site): void {
  const { mesh } = site;
  const z = north(26572);
  const road = roadAt(site, '313a12e7', z, 105, 103);
  if (!road) return;
  const here = z + site.dz;
  const [w, e] = [road.x - 12.8, road.x + road.half + 4.1];
  tower(site, w, here, road.y);
  tower(site, e, here, road.y);
  const [a, b] = [w + 1.95, e - 1.95];
  const [y0, y1] = [road.y + 9.6, road.y + 13.1];
  const low = (k: number): number => mix(y0, y1 - 0.9, Math.sin(k * Math.PI) ** 0.8);
  for (const side of [-0.9, 0.9]) {
    const chord = steps(16).map((k): V3 => [mix(a, b, k), low(k), here + side]);
    mesh.tube(chord, 0.13, 6, RAIL);
    mesh.tube([[a, y1, here + side], [b, y1, here + side]], 0.13, 6, RAIL);
    for (let i = 0; i <= 16; i += 2) mesh.tube([[mix(a, b, i / 16), low(i / 16), here + side], [mix(a, b, i / 16), y1, here + side]], 0.055, 4, RAIL);
    for (let i = 0; i < 16; i += 2) mesh.tube([[mix(a, b, i / 16), i < 8 ? low(i / 16) : y1, here + side], [mix(a, b, (i + 2) / 16), i < 8 ? y1 : low((i + 2) / 16), here + side]], 0.045, 4, RAIL);
  }
  for (let i = 0; i <= 8; i++) mesh.tube([[mix(a, b, i / 8), y1, here - 0.9], [mix(a, b, i / 8), y1, here + 0.9]], 0.05, 4, RAIL);
  for (const nz of [-1, 1]) lettering(mesh, 'WELCOME', (a + b) / 2, here + nz * 0.9, { nx: 0, nz }, y1 + 0.15, 1.7, paint('#e4e6e5', 'plain', 'charcoal'), b - a);
}

function lone(site: Site): void {
  const z = north(26966);
  const [west, east] = [roadAt(site, '313a12e7', z, 105, 105), roadAt(site, 'dab18f56', z, 105, 105)];
  if (west && east) tower(site, (west.x + west.half + east.x - east.half) / 2, z + site.dz, Math.min(west.y, east.y));
}

export default {
  models: [
    ...[103, 104, 105].flatMap((ty) => ([['northbound', [0, 3]], ['southbound', [1, 2]]] as const).map(([name, which]) => ({
      name: `Sentosa Gateway: railings of the ${name} road in 105_${ty}`, tile: `105_${ty}`, build: (site: Site) => rails(site, 105, ty, which),
    }))),
    { name: 'Sentosa Gateway: gate', tile: '105_103', build: gate },
    { name: 'Sentosa Gateway: tower between the roads', tile: '105_105', build: lone },
  ],
} satisfies Landmark;
