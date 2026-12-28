/**
 * Columns under flyovers and viaducts, for the tiles in AREAS. The map only gives the road
 * on top. Photos of the West Coast Highway show a square concrete column about every 35 m,
 * wider at the top where it carries a crossbeam. Guessed: where exactly each one stands. It
 * keeps off roads, paths and lower decks, and a stretch with no room for one gets none.
 */
import { tileOrigin } from '../../../src/world/grid.ts';
import { nearestOn, type City, type Street } from '../city.ts';
import type { Site } from '../generic.ts';
import { orient, type P, type Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';

/** West, south, east and north tile. Add a box for a new area. */
const AREAS: [number, number, number, number][] = [[112, 109, 129, 125], [112, 126, 123, 130], [102, 120, 111, 127], [104, 112, 111, 119], [97, 128, 111, 130], [97, 124, 101, 127], [97, 131, 107, 134], [97, 97, 108, 111], [94, 104, 96, 111], [97, 112, 103, 113], [108, 131, 129, 145], [130, 119, 156, 129], [128, 126, 129, 129], [106, 188, 113, 193], [170, 137, 182, 162]];

const EVERY = 34;
/** Half of a column, along the road and across it. */
const HALF: P = [0.8, 1.15];
const THICK = 1;
/** Metres from the water's bed to the deck. Lower bridges cross the river and canals in one span. */
const LOW_BRIDGE = 7;
/** Metres from the ground to the deck. Under a lower one a rider would hit the crossbeam. */
const LOW_RAMP = 5;
const CONCRETE = paint('#a9a79f');
const ROADS = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'residential', 'unclassified']);

/** Whether a column has room: open ground or water all round, and no other deck in its way below `top`. */
function free(city: City, [x, z]: P, [dx, dz]: P, top: number, own: Street): boolean {
  for (const a of [-1.4, 0, 1.4]) for (const b of [-1.8, 0, 1.8]) {
    const [px, pz] = [x + dx * a - dz * b, z + dz * a + dx * b];
    if (!city.isOpenGround(px, pz) && !city.isWater(px, pz)) return false;
  }
  return !city.streetsNear(x, z, 30).some((s) => {
    const on = nearestOn(s, x, z);
    if (s.id === own.id || on.distance > s.width / 2 + 2) return false;
    const y = s.points.reduce((a, b) => (Math.hypot(b[0] - x, b[2] - z) < Math.hypot(a[0] - x, a[2] - z) ? b : a))[1];
    return y < top - 2.5;
  });
}

function columns(site: Site, tx: number, ty: number): void {
  const { city, mesh } = site;
  const o = tileOrigin(tx, ty);
  const mine = (x: number, z: number): boolean => x >= o.x && x < o.x + 256 && z >= o.z && z < o.z + 256;
  const stood: P[] = [];
  const streets = city.streetsNear(o.x + 128, o.z + 128, 220).filter((s) => s.level > 0 && ROADS.has(s.class)).sort((a, b) => (a.id + String(a.points[0]) < b.id + String(b.points[0]) ? -1 : 1));
  for (const street of streets) {
    let left = EVERY / 2;
    for (let i = 0; i + 1 < street.points.length; i++) {
      const [a, b] = [street.points[i]!, street.points[i + 1]!];
      const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
      if (length < 0.01) continue;
      const d: P = [(b[0] - a[0]) / length, (b[2] - a[2]) / length];
      for (; left <= length; left += EVERY) {
        // The nearest place with room, first along the middle of the road and then to its sides.
        const side = Math.max(0, street.width / 2 - 1.6);
        const tries = [0, 0.5, -0.5, 1, -1].flatMap((k) => [0, 4, -4, 8, -8, 12, -12].map((u): P => [u, k * side]));
        for (const [u, v] of tries) {
          const [x, z] = [a[0] + d[0] * (left + u) - d[1] * v, a[2] + d[1] * (left + u) + d[0] * v];
          const t = Math.min(1, Math.max(0, (left + u) / length));
          const top = a[1] + (b[1] - a[1]) * t - THICK;
          const ground = city.isWater(x, z) ? -2 : city.groundAt(x, z);
          if (top - ground < (city.isWater(x, z) ? LOW_BRIDGE : LOW_RAMP) || !free(city, [x, z], d, top, street)) continue;
          // Each column belongs to one tile, and roads mapped twice don't get two.
          if (stood.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 9)) break;
          stood.push([x, z]);
          if (mine(x, z)) column(mesh, [x + site.dx, z + site.dz], d, ground - 0.4, top, Math.min(street.width * 0.42, 5) , v);
          break;
        }
      }
      left -= length;
    }
  }
}

/** A square column that opens out into a crossbeam `reach` metres to both sides of the road's middle, which is `off` metres away. */
function column(mesh: Site['mesh'], [x, z]: P, [dx, dz]: P, y0: number, y1: number, reach: number, off: number): void {
  const at = (along: number, across: number): P => [x + dx * along - dz * across, z + dz * along + dx * across];
  const ring = (along: number, from: number, to: number): Ring => orient([at(-along, from), at(along, from), at(along, to), at(-along, to)]);
  const [a, b] = HALF;
  const neck = y1 - 1.9;
  mesh.walls(ring(a, -b, b), y0, neck, CONCRETE);
  mesh.loft(ring(a, -b, b), neck, ring(a + 0.1, Math.min(-b, -reach - off), Math.max(b, reach - off)), y1 - 0.7, CONCRETE);
  mesh.walls(ring(a + 0.1, Math.min(-b, -reach - off), Math.max(b, reach - off)), y1 - 0.7, y1 + 0.3, CONCRETE);
}

export default {
  models: AREAS.flatMap(([w, s, e, n]) => Array.from({ length: (e - w + 1) * (n - s + 1) }, (_, i) => {
    const [tx, ty] = [w + (i % (e - w + 1)), s + Math.floor(i / (e - w + 1))];
    return { name: `Columns under the flyovers in ${tx}_${ty}`, tile: `${tx}_${ty}`, build: (site: Site) => columns(site, tx, ty) };
  })),
} satisfies Landmark;
