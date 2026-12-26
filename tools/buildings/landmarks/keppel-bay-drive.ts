/**
 * What stands along Keppel Bay Drive on the mainland: clipped hedges, dark columns of leaves, the
 * white posts and rails of the homes on the west side, the timber fence on the east side, and the
 * white roof like a leaf over the gate there. Follows street photos.
 * Guessed: the gaps between the columns, which trees stand where in the gardens, and the exact
 * places of the guards' rooms.
 *
 * Measured from the road on the map, so it follows it.
 */
import { svy21ToWorld, tileOrigin } from '../../../src/world/grid.ts';
import type { KindId } from '../../../src/modules/trees/catalogue.ts';
import { nearestOn, type City } from '../city.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import type { P } from '../shape.ts';
import { within } from './green-walls.ts';
import type { Landmark } from './index.ts';
import { mix, paint, steps } from './kit.ts';
import { AMBER, BRONZE, DEEP, GREEN, WINE, bush } from './sentosa-gateway-beds.ts';

const ROAD = 'Keppel Bay Drive';
const PLASTER = paint('#dcdcd6');
const SILVER = paint('#a9aeae', 'metal');
const TIMBER = paint('#6b5444', 'metal');
const STEP = 3;
/** Metres from the middle of the road. Where the footpath is close to the kerb, hedges stand behind it. */
const [HEDGE, COLUMN, ROW, FENCE, GARDEN] = [[4.9, 7.2, 8], [5.9, 8.4, 9], [6.6, 8.8, 9.6], 11.1, 14.5] as const;
/** The gate on the east side: no hedge or fence within this distance. */
const GATE = svy21ToWorld(26137, 27605);
/** The gate with stone walls on the west side: where its drive leaves the road, and the way in. */
const STONES = svy21ToWorld(26177, 27679.3);

interface Place { at(out: number): P; t: P; n: P; east: boolean; key: number }

/** Even steps along both sides of the road, from the water to the big junction. */
function places(city: City, tx: number, ty: number): Place[] {
  const o = tileOrigin(tx, ty);
  const found: Place[] = [];
  for (const road of city.streetsNear(o.x + 128, o.z + 128, 190).filter((s) => s.name === ROAD && s.level === 0)) {
    for (let i = 0; i + 1 < road.points.length; i++) {
      const [a, b] = [road.points[i]!, road.points[i + 1]!];
      const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
      const count = Math.round(length / STEP);
      const t: P = [(b[0] - a[0]) / length, (b[2] - a[2]) / length];
      for (let k = 0; k < count; k++) for (const side of [-1, 1]) {
        const [x, z] = [mix(a[0], b[0], (k + 0.5) / count), mix(a[2], b[2], (k + 0.5) / count)];
        const n: P = [-t[1] * side, t[0] * side];
        // The same number for the same place, whichever tile asks. The road runs to the north-east.
        const key = Math.round((x - z) / (STEP * Math.SQRT2));
        found.push({ at: (out) => [x + n[0] * out, z + n[1] * out], t, n, east: n[0] > 0, key: Math.abs(key) });
      }
    }
  }
  return found;
}

function free(city: City, [x, z]: P, room: number): boolean {
  if (!city.isOpenGround(x, z) || city.isWater(x, z) || city.over(x, z).length || city.blocksNear(x, z, room).length) return false;
  if (Math.hypot(x - GATE.x, z - GATE.z) < 15 || Math.hypot(x - STONES.x, z - STONES.z) < 16) return false;
  return !city.streetsNear(x, z, 30).some((s) => s.level === 0 && nearestOn(s, x, z).distance < s.width / 2 + room);
}

/** The first of these distances with room for a plant. */
const room = (city: City, p: Place, outs: readonly number[], by: number): P | undefined => outs.map((out) => p.at(out)).find((at) => free(city, at, by));

/** Dark columns of leaves stand in twos, with a wider gap after them. */
const isColumn = ({ key, east }: Place): boolean => (key + (east ? 3 : 0)) % 6 < 2;

/** Where the columns of leaves stand, for tools/trees/thickets.ts. */
export const columns = (city: City, tx: number, ty: number): { at: P; t: P }[] =>
  places(city, tx, ty).filter(isColumn).flatMap((p) => { const at = room(city, p, COLUMN, 1); return at ? [{ at, t: p.t }] : []; });

/** Trees and palms in the gardens behind the fences, also for tools/trees/thickets.ts. */
export function gardens(city: City, tx: number, ty: number): { at: P; kind: KindId; scale: number }[] {
  const found: { at: P; kind: KindId; scale: number }[] = [];
  for (const p of places(city, tx, ty)) {
    if (p.key % 3 === 1 && free(city, p.at(GARDEN), 2.6)) {
      const k = Math.floor(p.key / 3) % 4;
      const [kind, scale]: readonly [KindId, number] = p.east
        ? ([['palmClump', 0.5], ['seaApple', 0.5], ['lowFanPalm', 1.6], ['seaApple', 0.6]] as const)[k]!
        : ([['angsana', 0.65], ['yellowFlame', 0.7], ['angsana', 0.75], ['coconut', 0.8]] as const)[k]!;
      found.push({ at: p.at(GARDEN + (k % 2)), kind, scale });
    }
    // Loose shrubs right behind the fence on the east side.
    if (p.east && free(city, p.at(FENCE + 1.2), 0.8)) found.push({ at: p.at(FENCE + 1.2), kind: 'shrub', scale: 1.2 + (p.key % 4) * 0.2 });
  }
  return found;
}

function sides(site: Site, tx: number, ty: number): void {
  const { city, mesh, details, dx, dz } = site;
  for (const p of places(city, tx, ty)) {
    const own = p.at(5);
    if (!within(tx, ty, own)) continue;
    const { t, east, key } = p;
    const put = (at: P, long: number, deep: number, high: number, paintOf: typeof GREEN): void => bush(site, at[0] + dx, at[1] + dz, city.groundAt(...at), t, long, deep, high, 5, paintOf);
    const column = isColumn(p) ? room(city, p, COLUMN, 1) : undefined;
    // The dark inside of a column. The leaves on it are plants.
    if (column) bush(site, column[0] + dx, column[1] + dz, city.groundAt(...column), t, 1.8, 1.6, 4.4, 1, DEEP);
    const hedge = room(city, p, HEDGE, 0.75);
    if (hedge) put(hedge, STEP + 0.1, 1.5, 0.75, east ? (key % 3 ? AMBER : BRONZE) : GREEN);
    const row = column ? undefined : room(city, p, ROW, 0.5);
    if (row) put(row, STEP + 0.1, 1.1, 1.15, east ? GREEN : key % 5 < 3 ? WINE : DEEP);
    const fence = p.at(FENCE);
    if (!free(city, fence, 0.4)) continue;
    const y = city.groundAt(...fence);
    const at = (d: number, up: number): V3 => [fence[0] + t[0] * d + dx, y + up, fence[1] + t[1] * d + dz];
    if (east) {
      for (let k = 0; k < 14; k++) { const [x, , z] = at(((k + 0.5) / 14 - 0.5) * STEP, 0); details.box(x, z, t[0], t[1], 0.09, 0.05, y, y + 1.35 + ((k * 7 + key) % 3) * 0.1, TIMBER); }
      for (const up of [0.4, 1.1]) mesh.tube([at(-STEP / 2, up), at(STEP / 2, up)], 0.04, 4, TIMBER);
    } else {
      if (key % 2) mesh.box(fence[0] + dx, fence[1] + dz, t[0], t[1], 0.9, 0.35, y - 0.2, y + 1.7, PLASTER);
      for (const up of [0.25, 1.45]) mesh.tube([at(-STEP / 2, up), at(STEP / 2, up)], 0.04, 4, SILVER);
      for (let k = 0; k < 14; k++) details.tube([at(((k + 0.5) / 14 - 0.5) * STEP, 0.25), at(((k + 0.5) / 14 - 0.5) * STEP, 1.45)], 0.03, 4, SILVER);
      mesh.box(fence[0] + dx, fence[1] + dz, t[0], t[1], STEP, 0.3, y - 0.2, y + 0.2, PLASTER);
    }
  }
}

/** A roof like a long white leaf that rises to both tips, on columns that branch. */
function gate(site: Site): void {
  const { city, mesh, details, blockers, dx, dz } = site;
  const [cx, cz] = [GATE.x + dx, GATE.z + dz];
  const y = city.groundAt(GATE.x, GATE.z);
  // Along the road.
  const t: P = [0.67, -0.742];
  const n: P = [0.742, 0.67];
  const N = 16;
  const row = (k: number, by: number, up: number): V3 => {
    const u = (k / N - 0.5) * 2;
    const half = 5.4 * Math.sqrt(Math.max(0.02, 1 - u * u));
    return [cx + t[0] * u * 15 + n[0] * half * by, y + 5.6 + u * u * 2.6 + Math.abs(by) * 0.35 + up, cz + t[1] * u * 15 + n[1] * half * by];
  };
  const white = paint('#dfe2e0', 'metal');
  for (const [up, over] of [[0.28, true], [0, false]] as const) for (let k = 0; k < N; k++) for (const [a, b] of [[-1, 0], [0, 1]] as const) {
    const q: [V3, V3, V3, V3] = [row(k, a, up), row(k + 1, a, up), row(k + 1, b, up), row(k, b, up)];
    const [p0, p1, p2] = q;
    const down = (p1[2] - p0[2]) * (p2[0] - p0[0]) - (p1[0] - p0[0]) * (p2[2] - p0[2]) < 0;
    if (down === over) q.reverse();
    mesh.quad(...q, white, [0, 0, 1, 2]);
  }
  for (const by of [-1, 1]) mesh.tube(Array.from({ length: N + 1 }, (_, k) => row(k, by, 0.14)), 0.2, 5, white);
  for (let k = 1; k < N; k++) details.tube([row(k, -1, -0.06), row(k, 0, -0.06), row(k, 1, -0.06)], 0.05, 4, SILVER);
  for (const [u, v] of [[-7, 4.2], [-7, -4.2], [7, 4.2], [7, -4.2], [0, 5.2], [0, -5.2]] as const) {
    const [x, z] = [GATE.x + t[0] * u + n[0] * v, GATE.z + t[1] * u + n[1] * v];
    if (city.streetsNear(x, z, 20).some((s) => nearestOn(s, x, z).distance < s.width / 2 + 0.5)) continue;
    mesh.tube([[x + dx, y - 0.2, z + dz], [x + dx, y + 3, z + dz]], 0.16, 7, white);
    for (const k of steps(3)) {
      const a = k * Math.PI * 2;
      mesh.tube([[x + dx, y + 2.9, z + dz], [x + dx + Math.cos(a) * 1.6, y + 5.7, z + dz + Math.sin(a) * 1.6]], 0.09, 5, white);
    }
    blockers.circles.push([x + dx, z + dz, 0.22, y - 0.5, y + 3]);
  }
}

/** Grey stone walls, white gates that stand open, and a guard's room of blue glass under a flat roof. */
function stoneGate(site: Site): void {
  const { city, mesh, details, dx, dz } = site;
  const n: P = [-0.853, -0.522];
  const t: P = [0.522, -0.853];
  const y = city.groundAt(STONES.x + n[0] * 11, STONES.z + n[1] * 11);
  const at = (along: number, out: number): P => [STONES.x + dx + t[0] * along + n[0] * out, STONES.z + dz + t[1] * along + n[1] * out];
  const stone = paint('#8b8d8c', 'tiles');
  const white = paint('#e3e4e1', 'metal');
  // On the north side a footpath runs in beside the drive, so the wall is short there.
  for (const [side, middle, long] of [[-1, 6.8, 5.4], [1, 5, 2.2]] as const) {
    mesh.box(...at(side * middle, 11.1), ...t, long, 0.5, y - 0.2, y + 2.1, stone);
    mesh.box(...at(side * middle, 11.1), ...t, long + 0.2, 0.62, y + 2.1, y + 2.2, PLASTER);
    // A gate of white bars that has slid open behind the wall.
    for (const up of [0.2, 1.6]) mesh.box(...at(side * (4.1 + long / 2), 11.55), ...t, long, 0.08, y + up, y + up + 0.1, white);
    for (let k = 0; k <= long * 3; k++) details.box(...at(side * (4.1 + k / 3), 11.55), ...t, 0.05, 0.05, y + 0.2, y + 1.6, white);
  }
  // The guard sits on the far side of the drive behind the gate.
  mesh.box(...at(-2.6, 20.9), ...t, 3.4, 2.2, y - 0.2, y + 2.8, paint('#7fa9b3', 'curtain', 'white'));
  mesh.box(...at(-2.6, 20.5), ...t, 5, 3.4, y + 2.8, y + 3.15, paint('#6f7476', 'metal'));
}

export default {
  models: [
    ...['101_107', '102_107', '102_108'].map((tile) => {
      const [tx, ty] = tile.split('_').map(Number) as [number, number];
      return { name: `Keppel Bay Drive: hedges and fences in ${tile}`, tile, build: (site: Site) => sides(site, tx, ty) };
    }),
    { name: 'Keppel Bay Drive: white roof over the gate', tile: '102_107', build: gate },
    { name: 'Keppel Bay Drive: gate with stone walls', tile: '102_108', build: stoneGate },
  ],
} satisfies Landmark;
