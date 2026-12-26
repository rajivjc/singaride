/**
 * The planting beside the lanes of Sentosa Gateway: clipped beds in green and dark red, round
 * bushes and lamps between the roads, terraced beds in front of the long hedge, and low hedges
 * beside the paved walk. Checked against photos taken from both roads. Guessed: the exact order of the beds.
 *
 * Measured from the roads on the map, like the railings in sentosa-gateway.ts.
 */
import { svy21ToWorld } from '../../../src/world/grid.ts';
import type { Site } from '../generic.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';
import { nearestOn } from '../city.ts';
import { at, lamp, lineOf, nearby, type Rail, type Run, type Spot } from './sentosa-gateway.ts';

/** The leaves have the second colour of a paint. */
const leaf = (accent: 'planting' | 'moss' | 'olive' | 'timber' | 'ochre'): ReturnType<typeof paint> => paint('#5c8a3c', 'planting', accent);
export const GREEN = leaf('planting');
export const DEEP = leaf('moss');
export const WINE = leaf('timber');
export const BRONZE = leaf('olive');
export const AMBER = leaf('ochre');
const STONE = paint('#a09b91', 'roof');

const north = (n: number): number => svy21ToWorld(27000, n).z;

/** A clipped bush: `square` is 1 for a round one and higher for a box with soft corners. Corners are shared for soft light. */
export function bush({ mesh }: Site, x: number, z: number, y: number, t: P, long: number, deep: number, high: number, square: number, p: ReturnType<typeof paint>): void {
  const sides = square > 1 ? 12 : 10;
  const rows: [number, number][] = square > 1
    ? [[0.97, -0.1], [1.02, 0.45], [0.97, 0.9], [0.78, 1]]
    : [[0.62, -0.05], [0.93, 0.25], [1, 0.5], [0.86, 0.78], [0.5, 0.96]];
  const corner = rows.map(([wide, h], r) => Array.from({ length: sides }, (_, i) => {
    const a = ((i + 0.5) / sides) * Math.PI * 2;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const by = (v: number): number => Math.sign(v) * Math.abs(v) ** (1 / square);
    const lump = 1 + Math.sin(i * 2.4 + r * 1.7 + x * 3 + z) * 0.035;
    const [u, v] = [by(c) * wide * lump * (long / 2), by(s) * wide * lump * (deep / 2)];
    const around = (i / sides) * 2 * (long + deep);
    return mesh.vertex([x + t[0] * u - t[1] * v, y + h * high, z + t[1] * u + t[0] * v], [around / 4, (h * high) / 4], p);
  }));
  const top = mesh.vertex([x, y + high * 1.03, z], [0.3, (high + deep / 2) / 4], p);
  for (let i = 0; i < sides; i++) {
    const j = (i + 1) % sides;
    for (let r = 0; r + 1 < rows.length; r++) {
      const [a, b, c, d] = [corner[r]![i]!, corner[r]![j]!, corner[r + 1]![j]!, corner[r + 1]![i]!];
      mesh.triangle(b, a, d);
      mesh.triangle(b, d, c);
    }
    mesh.triangle(corner.at(-1)![j]!, corner.at(-1)![i]!, top);
  }
}

/** Metres from a place on one side of a strip to the line on its other side. */
const gapTo = (run: Run, p: Spot): number => nearestOn({ points: run.spots.map((q) => [q.x, q.y, q.z] as [number, number, number]) }, p.x, p.z).distance;
const between = (a: Rail, south: number, up: number, ways: ReturnType<typeof nearby>): Run => lineOf(ways, a, north(south), north(up));

function beds(site: Site, tx: number, ty: number): void {
  const { city } = site;
  const ways = nearby(city, tx, ty);
  /** Tile metres of a place beside a line, or null where it is not this tile's or a way is there. */
  const put = (p: Spot, out: number, room: number): [number, number, number] | null => {
    const [wx, wz] = [p.x - p.t[1] * out, p.z + p.t[0] * out];
    const [x, z] = [wx + site.dx, wz + site.dz];
    if (x < 0 || x >= 256 || z < 0 || z >= 256 || city.isWater(wx, wz)) return null;
    if (ways.some((s) => s.level === 0 && nearestOn(s, wx, wz).distance < s.width / 2 + room)) return null;
    return [x, z, city.groundAt(wx, wz)];
  };
  /** Places at fixed northings along a line, so that they are the same from every tile. */
  const every = (run: Run, gap: number, from: number, to: number, plant: (p: Spot, k: number) => void): void => {
    if (run.spots.length < 2) return;
    let s = 0;
    for (let i = 1; i < run.spots.length; i++) {
      const [a, b] = [run.spots[i - 1]!, run.spots[i]!];
      const l = Math.hypot(b.x - a.x, b.z - a.z);
      for (let k = Math.max(0, Math.ceil((north(from) - a.z) / gap)); north(from) - k * gap > Math.max(b.z, north(to)); k++) {
        plant(at(run, s + (l * (a.z - (north(from) - k * gap))) / (a.z - b.z)), k);
      }
      s += l;
    }
  };

  // West of the lanes to the mainland, between kerb and path.
  every(between({ way: '313a12e7', east: -1, off: (w) => w / 2 + 1.5 }, 26606, 26976, ways), 4.6, 26606, 26976, (p, k) => {
    const c = put(p, 0, 0.8);
    if (c) bush(site, c[0], c[1], c[2], p.t, 4.4, 1.8, [0.75, 0.62, 0.85, 0.6][k % 4]!, 3.2, [GREEN, WINE, DEEP, WINE, GREEN, DEEP, BRONZE][k % 7]!);
  });

  // Between the two roads, round the columns of the monorail.
  const west = between({ way: '313a12e7', east: 1, off: (w) => w / 2 }, 27062, 27280, ways);
  const right = between({ way: 'dab18f56', east: -1, off: (w) => w / 2 }, 27062, 27280, ways);
  if (west.spots.length > 1 && right.spots.length > 1) every(west, 4.6, 27062, 27280, (p, k) => {
    const wide = Math.min(7, gapTo(right, p));
    if (!(wide > 3)) return;
    const c = put(p, wide * (k % 2 ? 0.3 : 0.62), 0.9);
    if (!c) return;
    const [x, z, y] = c;
    if (k % 5 === 0) bush(site, x, z, y, p.t, 2.3, 2.3, 2, 1, k % 10 ? AMBER : BRONZE);
    if (k % 5 === 1) bush(site, x, z, y, p.t, 3.4, 1.3, 0.45, 3.2, GREEN);
    if (k % 5 === 2) {
      site.mesh.box(x, z, p.t[0], p.t[1], 0.75, 0.75, y - 0.3, y + 0.8, STONE);
      lamp(site, x, z, y + 0.8, p.t);
    }
    if (k % 5 === 3) bush(site, x, z, y, p.t, 3.6, 1.3, 0.95, 3.2, DEEP);
    if (k % 5 === 4) bush(site, x, z, y, p.t, 1.9, 1.4, 0.95, 1.4, WINE);
  });

  // Between the two roads on the island: unbroken low beds, with round bushes and lamp posts wrapped in creepers.
  const left = between({ way: '313a12e7', east: 1, off: (w) => w / 2 }, 26296, 26528, ways);
  const other = between({ way: 'dab18f56', east: -1, off: (w) => w / 2 }, 26296, 26528, ways);
  if (left.spots.length > 1 && other.spots.length > 1) every(left, 3.4, 26300, 26524, (p, k) => {
    const wide = gapTo(other, p);
    if (!(wide > 1.8 && wide < 12)) return;
    const c = put(p, wide / 2, Math.min(0.9, wide / 2 - 0.5));
    if (!c) return;
    const [x, z, y] = c;
    const deep = Math.min(4, wide - 1.2);
    if (k % 11 === 5) bush(site, x, z, y, p.t, 1.35, 1.35, 5.4, 2.4, DEEP);
    bush(site, x, z, y, p.t, 4.3, deep, [0.5, 0.62, 0.42, 0.7][(k * 7) % 4]!, 3.2, [GREEN, WINE, DEEP, GREEN, BRONZE, DEEP, WINE][(k * 3) % 7]!);
    if (k % 4 === 1) bush(site, x, z, y + 0.4, p.t, 1.4, 1.4, 1.35, 1, k % 8 === 1 ? AMBER : GREEN);
  });

  // Two steps of beds in stone troughs in front of the long hedge.
  every(between({ way: 'dab18f56', east: 1, off: (w) => w / 2 + 1.55 }, 27088, 27286, ways), 5.4, 27088, 27286, (p, k) => {
    const c = put(p, 0, 1);
    if (!c) return;
    const [x, z, y] = c;
    const [tx0, tz0] = p.t;
    const side = (along: number, out: number): P => [x + tx0 * along - tz0 * out, z + tz0 * along + tx0 * out];
    site.mesh.box(x, z, tx0, tz0, 5, 2.3, y - 0.3, y + 0.26, STONE);
    const front = [[WINE, GREEN], [GREEN, WINE], [WINE, DEEP], [GREEN, GREEN]][k % 4]!;
    front.forEach((colour, i) => bush(site, ...side(i ? 1.2 : -1.2, -0.55), y + 0.2, p.t, 2.35, 1, 0.42 + ((k + i) % 3) * 0.08, 3.2, colour));
    bush(site, ...side(0, 0.55), y + 0.2, p.t, 4.8, 1, 1, 3.2, BRONZE);
    // The lamps stand behind the hedge and look over it.
    if (k % 5 === 2) {
      const [lx, lz] = side(0, 5.2);
      site.mesh.box(lx, lz, tx0, tz0, 0.6, 0.6, y - 0.3, y + 0.8, STONE);
      lamp(site, lx, lz, y + 0.8, p.t);
    }
  });

  // Low hedges beside the paved walk on the shore side, with ways through.
  every(between({ way: '313a12e7', east: -1, off: (w) => w / 2 + 3.6 }, 27066, 27280, ways), 12.5, 27066, 27280, (p, k) => {
    for (const along of [-2.3, 2.3]) {
      const c = put({ ...p, x: p.x + p.t[0] * along, z: p.z + p.t[1] * along }, 0, 0.75);
      if (c) bush(site, c[0], c[1], c[2], p.t, 4.6, 1.5, 0.95, 3.2, k % 3 === 1 ? GREEN : DEEP);
    }
  });
}

export default {
  models: [103, 104, 105, 106].map((ty) => ({ name: `Sentosa Gateway: beds in 105_${ty}`, tile: `105_${ty}`, build: (site: Site) => beds(site, 105, ty) })),
} satisfies Landmark;
