/**
 * What grows and stands around the footbridge over Harbourfront Place, from street photos of
 * April 2023: a flat roof on posts along the bridge, plants that hang over its edges, stone
 * planters before its stairs, and hedges in front of the towers. Guessed: gaps between plants.
 *
 * Measured from the bridges on the map, so it follows them.
 */
import { svy21ToWorld, tileOrigin } from '../../../src/world/grid.ts';
import { nearestOn } from '../city.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import type { P } from '../shape.ts';
import { within } from './green-walls.ts';
import type { Landmark } from './index.ts';
import { mix, paint } from './kit.ts';
import { DEEP, GREEN, bush } from './sentosa-gateway-beds.ts';

const [TX, TY] = [103, 107];
/** The bridges on the map. */
const BRIDGES = ['bbd2aec9', '77dc3957'];
const ROOF = paint('#c3c7c5', 'metal');
const POST = paint('#a9aeac', 'metal');
const STONE = paint('#a9a9a4');
const HIGH = 2.75;

function bridge(site: Site): void {
  const { city, mesh, details } = site;
  const o = tileOrigin(TX, TY);
  const near = city.streetsNear(o.x + 128, o.z + 128, 190);
  let k = 0;
  for (const s of near.filter((s) => s.level > 0 && BRIDGES.some((id) => s.id.startsWith(id)))) {
    for (let i = 0; i + 1 < s.points.length; i++) {
      const [a, b] = [s.points[i]!, s.points[i + 1]!];
      const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
      if (length < 0.5) continue;
      const t: P = [(b[0] - a[0]) / length, (b[2] - a[2]) / length];
      const at = (d: number, out: number, up: number): V3 => [mix(a[0], b[0], d / length) - t[1] * out + site.dx, mix(a[1], b[1], d / length) + up, mix(a[2], b[2], d / length) + t[0] * out + site.dz];
      const wide = s.width / 2 + 0.55;
      const inTile = (p: V3): boolean => within(TX, TY, [p[0] - site.dx, p[2] - site.dz]);
      if (!inTile(at(0, 0, 0)) || !inTile(at(length, 0, 0))) continue;
      for (const [up, turn] of [[HIGH + 0.18, false], [HIGH, true]] as const) {
        const [p, q, r, u] = [at(-0.4, wide, up), at(length + 0.4, wide, up), at(length + 0.4, -wide, up), at(-0.4, -wide, up)];
        if (turn) mesh.quad(u, r, q, p, ROOF);
        else mesh.quad(p, q, r, u, ROOF);
      }
      for (const side of [-1, 1]) {
        const out = side * wide;
        const [p, q] = side > 0 ? [0, length] : [length, 0];
        mesh.quad(at(p, out, HIGH), at(q, out, HIGH), at(q, out, HIGH + 0.18), at(p, out, HIGH + 0.18), ROOF);
        for (let d = 1.5; d < length; d += 5) details.tube([at(d, out - side * 0.4, 0), at(d, out - side * 0.4, HIGH)], 0.07, 6, POST);
        const n = Math.max(1, Math.round(length / 3));
        for (let i = 0; i < n; i++) {
          if (++k % 9 === 0) continue;
          const [x, y, z] = at((length * (i + 0.5)) / n, side * (s.width / 2 + 0.05), -0.2);
          bush(site, x, z, y, t, length / n + 0.15, 0.5, 0.6 + (k % 4) * 0.08, 4, k % 5 < 3 ? GREEN : DEEP);
        }
      }
    }
  }
}

/** Rows of clipped hedge along lines of easting and northing, on planters of stone where `wall` is above 0. */
const ROWS: { line: P[]; wall: number; deep: number; high: number }[] = [
  { line: [[26443, 27517.2], [26468, 27514.2]], wall: 1.05, deep: 1.7, high: 0.6 },
  { line: [[26443, 27519.2], [26470, 27516]], wall: 0, deep: 1.7, high: 0.8 },
  // In front of the east side of the first tower.
  { line: [[26466.5, 27500], [26466.5, 27432]], wall: 0, deep: 1.6, high: 0.95 },
];

function hedges(site: Site): void {
  const { city, mesh } = site;
  const o = tileOrigin(TX, TY);
  const near = city.streetsNear(o.x + 128, o.z + 128, 190).filter((s) => s.level === 0);
  for (const { line, wall, deep, high } of ROWS) {
    const [a, b] = line.map(([e, n]) => svy21ToWorld(e, n)) as [{ x: number; z: number }, { x: number; z: number }];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    const t: P = [(b.x - a.x) / length, (b.z - a.z) / length];
    const n = Math.floor(length / 4.2);
    for (let i = 0; i < n; i++) {
      const [x, z] = [mix(a.x, b.x, (i + 0.5) / n), mix(a.z, b.z, (i + 0.5) / n)];
      const long = length / n;
      const free = [-0.5, 0, 0.5].every((s) => {
        const [px, pz] = [x + t[0] * s * long, z + t[1] * s * long];
        return city.isOpenGround(px, pz) && !near.some((w) => nearestOn(w, px, pz).distance < w.width / 2 + deep / 2 + 0.2);
      });
      if (!free) continue;
      const y = city.groundAt(x, z);
      const [cx, cz] = [x + site.dx, z + site.dz];
      if (wall) mesh.box(cx, cz, t[0], t[1], long, deep, y - 0.2, y + wall, STONE, STONE, true);
      bush(site, cx, cz, y + wall, t, long - 0.1, deep - (wall ? 0.35 : 0), high, 6, i % 3 === 2 ? DEEP : GREEN);
    }
  }
}

export default {
  models: [{ name: 'Footbridge and hedges on Harbourfront Place', tile: `${TX}_${TY}`, build: (site: Site) => { bridge(site); hedges(site); } }],
} satisfies Landmark;
