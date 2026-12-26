/**
 * The top of Mount Faber Road: a frame of pale posts and beams along the outer footpath, grown over
 * with creepers in flower, black railings between the posts, small pavilions under red tiles, and the
 * grey restaurant whose floor spans the drive below it. Follows street photos.
 * Guessed: how deep the restaurant is, and which parts of the frame are in flower.
 *
 * Measured from the footpaths on the map, so it follows them.
 */
import { svy21ToWorld, tileOrigin } from '../../../src/world/grid.ts';
import { nearestOn, type City } from '../city.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { inset, orient, type P, type Ring } from '../shape.ts';
import { lowest, rounded, sides, spot } from './downtown-kit.ts';
import { within } from './green-walls.ts';
import type { Landmark } from './index.ts';
import { groundAt, mix, paint } from './kit.ts';
import { slab, streetBy } from './marina-kit.ts';
import { DEEP, GREEN, bush } from './sentosa-gateway-beds.ts';
import { pavilion } from './sentosa-roadside.ts';

const PATHS = ['ab37935f', '6bebd9c9', 'bd9a681d'];
const CREAM = paint('#cdbfae');
const PINK = paint('#d3b49f');
const IRON = paint('#2f3334', 'metal');
const HIGH = 2.9;
const APART = 5;
/** The frame ends where the road goes down into the forest. */
const END = svy21ToWorld(26698, 0).x;

/** One bay of the frame in world metres: its middle, the ground there, the way along it and the way out from the road. */
interface Bay { at: P; y: number; t: P; n: P; long: number; key: number; /** Both ends of the bay are free, so that it has beams and a railing. */ whole: boolean; foot: P | null }

function bays(city: City, tx: number, ty: number): Bay[] {
  const o = tileOrigin(tx, ty);
  const near = city.streetsNear(o.x + 128, o.z + 128, 190);
  const road = near.filter((s) => s.name === 'Mount Faber Road');
  const found: Bay[] = [];
  let key = 0;
  for (const path of near.filter((s) => PATHS.some((id) => s.id.startsWith(id)))) {
    for (let i = 0; i + 1 < path.points.length; i++) {
      const [a, b] = [path.points[i]!, path.points[i + 1]!];
      const length = Math.hypot(b[0] - a[0], b[2] - a[2]);
      if (length < 1) continue;
      const t: P = [(b[0] - a[0]) / length, (b[2] - a[2]) / length];
      const middle: P = [(a[0] + b[0]) / 2, (a[2] + b[2]) / 2];
      // It stands on the side of the path that is further from the road.
      const reach = (side: number): number => Math.min(...road.map((r) => nearestOn(r, middle[0] - t[1] * side * 3, middle[1] + t[0] * side * 3).distance));
      const side = reach(1) > reach(-1) ? 1 : -1;
      const n: P = [-t[1] * side, t[0] * side];
      const parts = Math.max(1, Math.round(length / APART));
      const at = (d: number): P => [mix(a[0], b[0], d) + n[0] * (path.width / 2 + 0.35), mix(a[2], b[2], d) + n[1] * (path.width / 2 + 0.35)];
      const free = ([x, z]: P): boolean => x < END && within(tx, ty, [x, z]) && !near.some((s) => s.level === 0 && nearestOn(s, x, z).distance < s.width / 2 + 0.25);
      for (let j = 0; j < parts; j++) {
        const [u, v] = [j / parts, (j + 1) / parts];
        const c = at((u + v) / 2);
        const whole = [0.2, 0.5, 0.8].every((k) => free(at(mix(u, v, k))));
        const foot = at(u);
        found.push({ at: c, y: city.groundAt(...c), t, n, long: length / parts, key: ++key, whole, foot: free(foot) ? foot : null });
      }
    }
  }
  return found;
}

/** Bays without creepers. */
const bare = ({ key }: Bay): boolean => key % 7 === 0;

/** Where creepers lie on the frame and hang over its edge, for tools/trees/thickets.ts. */
export function creepers(city: City, tx: number, ty: number): { at: P; lift: number; scale: number; flowers: boolean }[] {
  return bays(city, tx, ty).filter((b) => b.whole && !bare(b)).flatMap((b) => {
    const n = Math.max(2, Math.round(b.long / 1.25));
    return Array.from({ length: n * 2 }, (_, i) => {
      const [k, hangs] = [Math.floor(i / 2), i % 2 === 1];
      const d = ((k + (hangs ? 0.8 : 0.4)) / n - 0.5) * b.long;
      const out = hangs ? -0.62 : 0.15;
      return {
        at: [b.at[0] + b.t[0] * d + b.n[0] * out, b.at[1] + b.t[1] * d + b.n[1] * out] as P,
        lift: hangs ? HIGH - 0.4 - ((b.key + k) % 3) * 0.2 : HIGH + 0.05,
        scale: hangs ? 0.9 : 1.2 + ((b.key + k) % 3) * 0.15,
        flowers: (b.key * 3 + i) % 5 === 0,
      };
    });
  });
}

function frame(site: Site, tx: number, ty: number): void {
  const { city, mesh, details, blockers, dx, dz } = site;
  for (const b of bays(city, tx, ty)) {
    if (b.foot) {
      const [x, z] = [b.foot[0] + dx, b.foot[1] + dz];
      mesh.box(x, z, b.t[0], b.t[1], 0.32, 0.32, b.y - 0.2, b.y + HIGH, CREAM);
      blockers.circles.push([x, z, 0.22, b.y - 0.5, b.y + HIGH]);
    }
    if (!b.whole) continue;
    const [x, z] = [b.at[0] + dx, b.at[1] + dz];
    const { y, t, n, long } = b;
    for (const out of [-0.45, 0.45]) mesh.box(x + n[0] * out, z + n[1] * out, t[0], t[1], long + 0.2, 0.16, y + HIGH - 0.05, y + HIGH + 0.22, CREAM, CREAM, true);
    // The dark middle of the creepers. Their loose leaves are plants.
    if (!bare(b)) bush(site, x, z, y + HIGH + 0.12, t, long + 0.15, 1.2, 0.55, 2.5, DEEP);
    const rail = (d: number, up: number): V3 => [x + t[0] * d * long, y + up, z + t[1] * d * long];
    for (const up of [0.18, 1.08]) mesh.tube([rail(-0.5, up), rail(0.5, up)], 0.035, 4, IRON);
    const bars = Math.round(long / 0.16);
    for (let q = 1; q < bars; q++) details.tube([rail(q / bars - 0.5, 0.18), rail(q / bars - 0.5, 1.08)], 0.014, 3, IRON);
    mesh.box(x, z, t[0], t[1], long, 0.24, y - 0.2, y + 0.14, CREAM);
  }
}

/** A small square pavilion with a lattice below its red tiles. */
const hut = (e: number, n: number, compass: number) => (site: Site): void => {
  const w = svy21ToWorld(e, n);
  const [x, z] = [w.x + site.dx, w.z + site.dz];
  const a = (compass * Math.PI) / 180;
  const t: P = [Math.sin(a), -Math.cos(a)];
  const half = 2.2;
  const corners: Ring = orient([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]): P => [x + (t[0] * u! - t[1] * v!) * half, z + (t[1] * u! + t[0] * v!) * half]));
  pavilion(site, { corners, high: 3.1, post: PINK, thick: [0.26, 0.2], bay: 4.4, beam: PINK });
  const y = groundAt(site, x, z);
  for (const s of sides(inset(corners, 0.45))) slab(site.mesh, s, 0.2, s.length - 0.2, y + 2.35, y + 2.85, -0.05, 0.05, paint('#c9a78f', 'louvred'));
};

const GREY = paint('#8d9294');
/** A floor with a deep rounded edge of grey on columns, high enough to ride below. Plants hang from its rim. */
function restaurant(site: Site): void {
  const { mesh, blockers } = site;
  const o = tileOrigin(103, 110);
  const at = (e: number, n: number): P => { const w = svy21ToWorld(e, n); return [w.x - o.x, w.z - o.z]; };
  for (const [w, e, s, n] of [[26506, 26538, 28150, 28176.5], [26543, 26573, 28146, 28174.5]] as const) {
    const ring = rounded(orient([at(w, s), at(e, s), at(e, n), at(w, n)]), 4);
    const y = lowest(site, ring);
    mesh.prism(ring, y + 4.3, y + 7, GREY, paint('#7d8180', 'roof'), true);
    mesh.prism(inset(ring, 5), y + 7, y + 10, paint('#5d757b', 'curtain', 'aluminium', 23), GREY);
    for (const side of sides(ring)) {
      const m = Math.max(1, Math.round(side.length / 3));
      for (let i = 0; i < m; i++) {
        const [x, z] = spot(side, ((i + 0.5) * side.length) / m, -0.35);
        bush(site, x, z, y + 6.7, side.t, side.length / m, 0.8, 0.7 + (i % 3) * 0.15, 3, i % 3 ? GREEN : DEEP);
      }
    }
    for (const side of sides(orient([at(w + 2, s + 2), at(e - 2, s + 2), at(e - 2, n - 3), at(w + 2, n - 3)]))) for (let u = 0; u < side.length - 2; u += 7) {
      const [x, z] = spot(side, u);
      if (streetBy(site, [x, z], 0.8)) continue;
      mesh.box(x, z, side.t[0], side.t[1], 0.7, 0.7, y - 0.2, y + 4.35, GREY);
      blockers.circles.push([x, z, 0.5, y - 0.5, y + 4.3]);
    }
  }
}

const why = 'Modelled by hand in mount-faber-road.ts';
export default {
  models: [
    ...['103_110', '104_110', '104_109'].map((tile) => {
      const [tx, ty] = tile.split('_').map(Number) as [number, number];
      return { name: `Mount Faber Road: flowering frame in ${tile}`, tile, build: (site: Site) => frame(site, tx, ty) };
    }),
    { name: 'Mount Faber Road: grey restaurant', tile: '103_110', build: restaurant },
    { name: 'Mount Faber Road: pavilion by the crossing', tile: '103_110', build: hut(26595, 28186, 116) },
    { name: 'Mount Faber Road: pavilion at the bend', tile: '103_110', build: hut(26410.5, 28289, 170) },
    { name: 'Mount Faber Road: pavilion on the plaza', tile: '104_109', build: hut(26662, 28095, 145) },
    { name: 'Mount Faber Road: pavilion in the frame', tile: '104_109', build: hut(26683.5, 28111.5, 145) },
  ],
  corrections: { '00d23664': { hide: true, why }, c70d468f: { hide: true, why } },
} satisfies Landmark;
