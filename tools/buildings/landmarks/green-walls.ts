/**
 * The steep green sides of the roads on Sentosa and Mount Faber. Photos show old trees grown over with creepers
 * into walls of leaves up to ten metres high, right behind the pavement or the kerb, with
 * patches of red young leaves. Guessed: the exact height at each place. The leaves keep off
 * paths, side roads and buildings, and stay out of the places in OPEN, which photos show free.
 * tools/trees/thickets.ts plants loose leaves in front of them, and has to run again when they move.
 */
import { svy21ToWorld, tileOrigin } from '../../../src/world/grid.ts';
import { nearestOn, type City, type Street } from '../city.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { mix, paint } from './kit.ts';

/** West, south, east and north tile. */
export const AREA = [98, 98, 108, 111] as const;

/** The north end of the walls beside Sentosa Gateway. */
const SHORE = svy21ToWorld(27000, 26585).z;

const world = (e: number, n: number): P => { const { x, z } = svy21ToWorld(e, n); return [x, z]; };
const [, HOTEL] = world(0, 26112);
const [TOP] = world(26655, 0);
const [EAST, JUNCTION] = world(27203, 28140);
/** The dark wood on the east side of Kampong Bahru Road, up to the bridge. */
const WOOD = [[27490, 28388], [27500.5, 28416], [27474, 28541], [27479, 28586]].map(([e, n]) => world(e!, n!));
/** Whether a road there is the one on the east side, and not the one across the lawn. */
const byWood = (x: number, z: number): boolean => WOOD.some(([bx, bz], i) => {
  const a = WOOD[i - 1];
  return a && z <= a[1] && z > bz && x > mix(a[0], bx, (z - a[1]) / (bz - a[1]));
});

interface Road {
  /** Usual height in metres. */
  high: number;
  /** Share of red leaves. */
  red: number;
  /** Which side has walls, and where. */
  only?(x: number, z: number, out: P): boolean;
  /** Metres of lawn between the road and the leaves, by side. */
  lawn?(out: P): number;
  /** Tall trees grow out of the walls, where the map has no wood behind them. */
  trees?: boolean;
}
const ROADS: Record<string, Road> = {
  'Siloso Road': { high: 9, red: 0.12 },
  'Imbiah Road': { high: 8, red: 0.08 },
  'Artillery Avenue': { high: 7.5, red: 0.3 },
  'Gateway Avenue': { high: 7, red: 0.35 },
  // Behind the covered path on one side, and across a lawn on the other.
  'Tanjong Beach Walk': { high: 8.5, red: 0.04, lawn: (out) => (out[1] > 0 ? 9 : 0) },
  'Allanbrooke Road': { high: 8.5, red: 0.08, trees: true },
  // Only south of the hotels, which stand open.
  'Beach View': { high: 6, red: 0.3, only: (_x, z) => z > HOTEL },
  // Over the top of the hill there are flowers on a frame, and lawns.
  'Mount Faber Road': { high: 7.5, red: 0.06, only: (x) => x > TOP },
  // South of the big junction, on the corner behind it, and on the east side towards the bridge.
  'Kampong Bahru Road': { high: 7.5, red: 0.03, trees: true, lawn: (out) => (out[0] > 0 && out[1] < 0.3 ? 4.5 : 0), only: (x, z, out) => (z > JUNCTION && x < EAST && (out[1] > 0 || Math.abs(out[0]) > 0.8)) || (out[0] > 0.5 && byWood(x, z)) },
  // One side only, and only on the island.
  'Sentosa Gateway': { high: 7.5, red: 0.45, only: (_x, z, out) => out[0] < 0 && z > SHORE },
};

/** Free places as easting, northing and radius. */
const OPEN: [number, number, number][] = [
  [25540, 26695, 62], [26165, 26405, 78], [26205, 26330, 30], [27030, 26018, 48], [26625, 26225, 34], [26850, 26120, 32], [27185, 26175, 40], [27074, 25494, 30],
  // The depot on Kampong Bahru Road and the old wall beside it.
  [27166, 27900, 32], [27128, 27985, 28],
];
const open = OPEN.map(([e, n, r]) => [...world(e, n), r] as const);

/** Tall hedges that stand free: easting and northing of points along the middle, metres deep and high, and the share of red leaves. */
const HEDGES: { line: [number, number][]; deep: number; high: number; red: number }[] = [
  // Beside the lanes to the island, and between the two roads before they part over the water.
  { line: [[26955, 27085], [26953, 27120], [26952.5, 27208], [26954.5, 27290]], deep: 2.8, high: 3.8, red: 0.55 },
  { line: [[26977, 27373], [26976.5, 27399]], deep: 2.8, high: 4, red: 0.5 },
  { line: [[26947, 26990], [26946.5, 27020], [26944.5, 27052]], deep: 5, high: 5.4, red: 0.35 },
  // Climbers and bushes on the small roundabout by Palawan Beach.
  { line: [[27060.4, 25541.8], [27067.6, 25546.6]], deep: 6.4, high: 6.6, red: 0.05 },
  // On the outer side of the bend of Beach View, and further up below the station.
  { line: [[26388.6, 26112], [26382.5, 26125]], deep: 1.6, high: 4.2, red: 0.3 },
  { line: [[26374.5, 26132], [26372.8, 26141], [26368.6, 26162]], deep: 1.6, high: 4.2, red: 0.3 },
  { line: [[26383.5, 26163], [26388, 26171], [26397.5, 26186]], deep: 1.6, high: 4.2, red: 0.3 },
  // In front of the flats on the north side of Kampong Bahru Road.
  { line: [[27201, 28177], [27253.5, 28213.8], [27306, 28250.5]], deep: 1.4, high: 1.9, red: 0.03 },
  // The overgrown wall below the white church, from the steps to the crossing.
  { line: [[27483, 28413], [27481.8, 28421], [27479.4, 28436.4], [27474.8, 28452.9], [27470.6, 28467.1], [27466.4, 28480.5]], deep: 1.5, high: 2.7, red: 0.03 },
  // Below the old concrete wall on Kampong Bahru Road.
  { line: [[27134, 27963], [27126.5, 27984], [27121.5, 28008]], deep: 1.6, high: 3, red: 0.03 },
  { line: [[26430, 26238.5], [26441, 26249]], deep: 1.8, high: 4.2, red: 0.4 },
];

const STEP = 2.6;
/** How far the closed wall stands behind the loose leaves. */
const BEHIND = 0.7;
/** Metres behind the edge of the road, nearest and furthest. The first free place is taken, behind any pavement. */
const BACK = [1.6, 9] as const;

const hash = (x: number, z: number): number => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
/** Smooth noise from 0 to 1 with bumps about `size` metres wide. */
export function noise(x: number, z: number, size: number): number {
  const [u, v] = [x / size, z / size];
  const [i, j] = [Math.floor(u), Math.floor(v)];
  const f = (t: number): number => t * t * (3 - 2 * t);
  const [a, b] = [f(u - i), f(v - j)];
  return mix(mix(hash(i, j), hash(i + 1, j), a), mix(hash(i, j + 1), hash(i + 1, j + 1), a), b);
}

function free(city: City, x: number, z: number, own: Street): boolean {
  if (!city.isOpenGround(x, z) || city.isWater(x, z)) return false;
  if (open.some(([ox, oz, r]) => Math.hypot(x - ox, z - oz) < r)) return false;
  if (city.over(x, z).length || city.blocksNear(x, z, 4).length) return false;
  return !city.streetsNear(x, z, 40).some((s) => {
    const d = nearestOn(s, x, z).distance;
    if (d < s.width / 2 + (s.id === own.id ? 1.5 : 2)) return true;
    // Between the two halves of a wide road there is a low hedge instead.
    return s.id !== own.id && s.name === own.name && d < 11 && s.kind === own.kind && opposite(s, own, x, z);
  });
}
/** Whether a point lies between two roads. */
function opposite(s: Street, own: Street, x: number, z: number): boolean {
  const [a, b] = [nearestOn(s, x, z), nearestOn(own, x, z)];
  return (a.x - x) * (b.x - x) + (a.z - z) * (b.z - z) < 0;
}

/** The leaves have the second colour of a paint, which has to be the same all along a wall. */
const leaf = (red: number): ReturnType<typeof paint> => paint('#4f7a38', 'planting', red > 0.45 ? 'olive' : 'moss');

/** One unbroken wall. Each place has its foot, the way into the leaves, and its height. */
export interface Stretch {
  side: number;
  red: number;
  trees?: boolean;
  /** Metres to the wall on the other side, for a hedge that stands free. */
  deep?: number;
  /** `thick` is how far back the wall may reach. */
  line: { at: P; out: P; high: number; thick: number }[];
}

/** The walls beside the roads in and near a tile. */
export function stretches(city: City, tx: number, ty: number): Stretch[] {
  const o = tileOrigin(tx, ty);
  const found: Stretch[] = [];
  const seen = new Set<string>();
  for (const street of city.streetsNear(o.x + 128, o.z + 128, 190)) {
    const road = street.name === undefined ? undefined : ROADS[street.name];
    const key = `${street.id}${street.points[0]}`;
    if (!road || street.level > 0 || seen.has(key)) continue;
    seen.add(key);
    // Points along the road with the direction there.
    const spots: { x: number; z: number; d: P }[] = [];
    for (let i = 0; i + 1 < street.points.length; i++) {
      const [a, b] = [street.points[i]!, street.points[i + 1]!];
      const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
      if (length < 0.01) continue;
      const d: P = [(b[0] - a[0]) / length, (b[2] - a[2]) / length];
      const n = Math.max(1, Math.round(length / STEP));
      for (let k = i ? 1 : 0; k <= n; k++) spots.push({ x: mix(a[0], b[0], k / n), z: mix(a[2], b[2], k / n), d });
    }
    for (const side of [-1, 1]) {
      const rays = spots.map(({ x, z }, i) => {
        // The direction is evened out, so that bends stay smooth.
        const [u, v] = spots.slice(Math.max(0, i - 2), i + 3).reduce(([p, q], { d }): P => [p + d[0], q + d[1]], [0, 0] as P);
        const l = Math.hypot(u, v) || 1;
        const out: P = [(-v / l) * side, (u / l) * side];
        const at = (back: number): P => [x + out[0] * back, z + out[1] * back];
        const fits = (back: number): boolean => free(city, ...at(back), street) && free(city, ...at(back + 1.6), street);
        const lawn = road.lawn?.(out) ?? 0;
        let back = street.width / 2 + BACK[0] + lawn;
        while (back < street.width / 2 + BACK[1] + lawn && !fits(back)) back += 0.5;
        return { at, out, fits, back: fits(back) ? back : null };
      });
      const line = rays.map(({ at, out, fits, back }, i) => {
        if (back === null || (road.only && !road.only(...at(0), out))) return { at: at(0), out, ok: false };
        // No sudden steps: each place looks at the furthest of its neighbours.
        const reach = (k: number): number => Math.max(...rays.slice(Math.max(0, k - 2), k + 3).map((q) => q.back ?? 0));
        const even = [i - 1, i, i + 1].map((k) => reach(Math.min(rays.length - 1, Math.max(0, k)))).reduce((p, q) => p + q, 0) / 3;
        const by = fits(even) ? even : back;
        return { at: at(by), out, ok: true };
      });
      for (let i = 0; i < line.length;) {
        if (!line[i]!.ok) { i++; continue; }
        let j = i;
        // A path may slip through between two places, so the way from one to the next is looked at too.
        const joined = (k: number): boolean => [0.25, 0.5, 0.75].every((t) => free(city, mix(line[k - 1]!.at[0], line[k]!.at[0], t), mix(line[k - 1]!.at[1], line[k]!.at[1], t), street));
        while (j < line.length && line[j]!.ok && (j === i || joined(j))) j++;
        if (j - i >= 4) {
          found.push({ side, red: road.red, trees: road.trees, line: line.slice(i, j).map(({ at: [x, z], out }, k) => {
            const end = Math.min(k, j - i - 1 - k);
            const high = road.high * (0.72 + noise(x, z, 13) * 0.5 + (hash(Math.round(x), Math.round(z)) - 0.5) * 0.12) * (end < 3 ? 0.62 + end * 0.13 : 1);
            const clear = (by: number): boolean => free(city, x + out[0] * by, z + out[1] * by, street);
            const thick = [4.2, 3.4, 2.6, 1.8].find((t) => [1.8, 2.6, 3.4, 4.2, 4.9].every((by) => by > t + 0.7 || clear(by))) ?? 1.1;
            return { at: [x, z] as P, out, high, thick };
          }) });
        }
        i = j;
      }
    }
  }
  for (const { line, deep, high, red } of HEDGES) {
    const corners = line.map(([e, n]) => svy21ToWorld(e, n));
    const spots: { at: P; d: P }[] = [];
    for (let i = 0; i + 1 < corners.length; i++) {
      const [a, b] = [corners[i]!, corners[i + 1]!];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      const n = Math.max(1, Math.round(length / STEP));
      for (let k = i ? 1 : 0; k <= n; k++) spots.push({ at: [mix(a.x, b.x, k / n), mix(a.z, b.z, k / n)], d: [(b.x - a.x) / length, (b.z - a.z) / length] });
    }
    if (!spots.some(({ at }) => Math.hypot(at[0] - o.x - 128, at[1] - o.z - 128) < 190)) continue;
    for (const side of [-1, 1]) {
      found.push({ side, red, deep, line: spots.map(({ at: [x, z], d }) => {
        const out: P = [-d[1] * side, d[0] * side];
        return { at: [x - (out[0] * deep) / 2, z - (out[1] * deep) / 2] as P, out, high: high * (0.9 + noise(x, z, 9) * 0.2), thick: deep / 2 };
      }) });
    }
  }
  return found;
}

/** Whether a point is in a tile. */
export const within = (tx: number, ty: number, [x, z]: P): boolean => {
  const o = tileOrigin(tx, ty);
  return x >= o.x && x < o.x + 256 && z >= o.z && z < o.z + 256;
};

function walls(site: Site, tx: number, ty: number): void {
  const { city, mesh, blockers } = site;
  const stop = ([ax, , az]: V3, [bx, , bz]: V3): void => {
    const y = city.groundAt(ax, az);
    blockers.walls.push([ax + site.dx, az + site.dz, bx + site.dx, bz + site.dz, y - 0.5, y + 1.8]);
  };
  for (const { side, red, deep, line } of stretches(city, tx, ty)) {
    const leaves = leaf(red);
    let along = 0;
    const us = line.map(({ at: [x, z] }, i) => { if (i) along += Math.hypot(x - line[i - 1]!.at[0], z - line[i - 1]!.at[1]); return along; });
    const columns = line.map(({ at: [x, z], out, high, thick }, i) => {
      const end = Math.min(i, line.length - 1 - i);
      const ground = city.groundAt(x, z);
      const rows = [-0.03, 0.14, 0.32, 0.52, 0.72, 0.9, 1, 0.9];
      const front = rows.map((t, r): V3 => {
        const lump = ((noise(x + r * 31, z - r * 17, 5) - 0.4) * 2.4 + (hash(Math.round(x * 2) + r, Math.round(z * 2)) - 0.5) * 0.9) * Math.min(1, r / 2) * (deep === undefined ? 1 : 0.2);
        const lean = [0, 0.1, 0, -0.1, 0.15, 0.7, 1.7, 3.4][r]! * (deep === undefined ? thick / 4.2 : deep / 2 / 3.4);
        const by = lean - lump + (end === 0 ? 1.6 : 0) + (deep === undefined ? BEHIND : 0.55);
        return [x + out[0] * Math.max(-0.9, by), ground + t * high, z + out[1] * Math.max(-0.9, by)];
      });
      if (deep !== undefined) return front;
      // Down again at the back, so that nobody sees or rides into a hollow wall from there.
      return [...front, ...[0.45, -0.03].map((t): V3 => [x + out[0] * (BEHIND + thick), ground + t * high, z + out[1] * (BEHIND + thick)])];
    });
    /** The place furthest out that a rider can touch. */
    const foot = (i: number): V3 => {
      const { at: [x, z], out } = line[i]!;
      const by = ([px, , pz]: V3): number => (px - x) * out[0] + (pz - z) * out[1];
      const low = columns[i]!.slice(0, 8).filter((v) => v[1] < columns[i]![0]![1] + 2.6);
      return low.reduce((p, q) => (by(q) < by(p) ? q : p));
    };
    // Corners are shared, so that the light runs softly over the leaves.
    const corner = new Map<string, number>();
    const at = (i: number, r: number): number => {
      const key = `${i},${r}`;
      const known = corner.get(key);
      if (known !== undefined) return known;
      const [x, y, z] = columns[i]![r]!;
      const made = mesh.vertex([x + site.dx, y, z + site.dz], [us[i]! / 4, (y + Math.max(0, r - 5) * 1.2) / 4], leaves);
      corner.set(key, made);
      return made;
    };
    for (let i = 0; i + 1 < columns.length; i++) {
      const [a, b] = [columns[i]![0]!, columns[i + 1]![0]!];
      if (!within(tx, ty, [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2])) continue;
      const [k, l] = side > 0 ? [i + 1, i] : [i, i + 1];
      for (let r = 0; r + 1 < columns[i]!.length; r++) {
        mesh.triangle(at(k, r), at(l, r), at(l, r + 1));
        mesh.triangle(at(k, r), at(l, r + 1), at(k, r + 1));
      }
      // The leaves bulge in and out, so a plain line stops the bike, at the front and at the back.
      stop(foot(i), foot(i + 1));
      if (deep === undefined) stop(columns[i]!.at(-1)!, columns[i + 1]!.at(-1)!);
    }
    // Both ends are closed.
    for (const i of [0, columns.length - 1]) {
      const [x, y, z] = columns[i]![0]!;
      if (!within(tx, ty, [x, z])) continue;
      const { out } = line[i]!;
      stop(foot(i), deep === undefined ? columns[i]!.at(-1)! : [line[i]!.at[0] + out[0] * (deep / 2), y, line[i]!.at[1] + out[1] * (deep / 2)]);
      const rim: V3[] = deep === undefined ? columns[i]! : [...columns[i]!, [line[i]!.at[0] + out[0] * (deep / 2), y, line[i]!.at[1] + out[1] * (deep / 2)]];
      const made = rim.map(([px, py, pz]) => mesh.vertex([px + site.dx, py, pz + site.dz], [((px - x) * out[0] + (pz - z) * out[1]) / 4, py / 4], leaves));
      // From a point well inside, because the front bulges in and out.
      const inside = deep === undefined ? BEHIND + (line[i]!.thick * 2) / 3 : deep / 2;
      const [cx, cz] = [line[i]!.at[0] + out[0] * inside, line[i]!.at[1] + out[1] * inside];
      const cy = y + line[i]!.high * 0.45;
      const centre = mesh.vertex([cx + site.dx, cy, cz + site.dz], [((cx - x) * out[0] + (cz - z) * out[1]) / 4, cy / 4], leaves);
      for (let r = 0; r < made.length; r++) {
        const [a, b] = [made[r]!, made[(r + 1) % made.length]!];
        if ((i === 0) === side > 0) mesh.triangle(centre, a, b);
        else mesh.triangle(centre, b, a);
      }
    }
  }
}

const [W, S, E, N] = AREA;
export default {
  models: Array.from({ length: (E - W + 1) * (N - S + 1) }, (_, i) => {
    const [tx, ty] = [W + (i % (E - W + 1)), S + Math.floor(i / (E - W + 1))];
    return { name: `Green walls beside the roads in ${tx}_${ty}`, tile: `${tx}_${ty}`, build: (site: Site) => walls(site, tx, ty) };
  }),
} satisfies Landmark;
