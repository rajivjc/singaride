/**
 * What stands on the plazas of Marina Centre: planted beds with a timber seat round them,
 * benches and tubs. Where each one stands is made up, apart from one mapped bed. The trees and
 * shrubs in the beds and tubs are in data/trees/placed/marina-centre.json, so move them along.
 */
import type { Site } from '../generic.ts';
import { circle, contains, inset, orient, type P, type Ring } from '../shape.ts';
import { sides, spot } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';
import { streetBy } from './marina-kit.ts';

const STONE = paint('#b9b3a6');
const TIMBER = paint('#9a7350');
const SOIL = paint('#4c4031');
const LAMP = paint('#f2e3bd', 'plain', 'lamp');
const LEG = paint('#55595b', 'metal');
const SEAT = 0.46;
/** Paving lies this far above the bare ground. */
const PAVING = 0.12;

/** Steady numbers from 0 to 1, so a rebuild gives the same plants. */
const scatter = (n: number): number => {
  const s = Math.sin(n * 127.1 + 11.7) * 43758.5453;
  return s - Math.floor(s);
};

/** A stone bed with plants and a timber seat along its edge. */
export function bed(site: Site, outline: Ring, seed: number): void {
  const { mesh, details, seats } = site;
  const ring = orient(outline);
  const y = Math.max(...ring.map(([x, z]) => groundAt(site, x, z))) + PAVING;
  const inner = inset(ring, 0.5);
  mesh.walls(inset(ring, 0.06), y - 0.3, y + SEAT - 0.07, STONE);
  mesh.floor(ring, y + SEAT - 0.07, TIMBER, [], true);
  mesh.walls(ring, y + SEAT - 0.07, y + SEAT, TIMBER);
  mesh.floor(ring, y + SEAT, TIMBER, [inner]);
  mesh.walls(inner, y + SEAT, y + SEAT + 0.12, STONE);
  mesh.floor(inner, y + SEAT + 0.06, SOIL);
  let n = seed * 31;
  for (const s of sides(ring)) {
    // Joints between the boards, and here and there someone may sit down.
    for (let d = 1.2; d < s.length - 0.3; d += 1.2) {
      const [a, b, c, e] = [spot(s, d, -0.48), spot(s, d, -0.02), spot(s, d + 0.025, -0.02), spot(s, d + 0.025, -0.48)];
      const h = y + SEAT + 0.006;
      details.quad([b[0], h, b[1]], [c[0], h, c[1]], [e[0], h, e[1]], [a[0], h, a[1]], LEG, [0, 0, 0.1, 0.1]);
    }
    for (let d = 0.9; d < s.length - 0.6; d += 1.1) {
      if (scatter(n++) > 0.34) continue;
      const [x, z] = spot(s, d, -0.25);
      seats?.push(x, y + SEAT, z, Math.atan2(-s.n[0], -s.n[1]));
    }
  }
}

/** A bench with a back, looking along (fx, fz). */
export function bench(site: Site, [x, z]: P, [fx, fz]: P, seed: number): void {
  const { mesh, details, seats } = site;
  const y = groundAt(site, x, z) + PAVING;
  const [ux, uz] = [-fz, fx];
  mesh.box(x, z, ux, uz, 1.9, 0.46, y + SEAT - 0.06, y + SEAT, TIMBER, TIMBER, true);
  for (const h of [0.62, 0.78]) details.box(x - fx * 0.24, z - fz * 0.24, ux, uz, 1.9, 0.04, y + h, y + h + 0.12, TIMBER, TIMBER, true);
  for (const k of [-0.75, 0.75]) {
    mesh.box(x + ux * k, z + uz * k, fx, fz, 0.44, 0.06, y - 0.1, y + SEAT - 0.06, LEG);
    details.box(x + ux * k - fx * 0.27, z + uz * k - fz * 0.27, ux, uz, 0.05, 0.04, y + SEAT - 0.06, y + 0.92, LEG);
  }
  for (const k of [-0.55, 0.5]) if (scatter(seed * 13 + k) < 0.5) seats?.push(x + ux * k, y + SEAT, z + uz * k, Math.atan2(-fx, -fz));
}

/** A round tub of plants. */
export function tub(site: Site, [x, z]: P): void {
  const y = groundAt(site, x, z) + PAVING;
  site.mesh.turned(x, z, [[0.5, y - 0.1], [0.66, y + 0.72], [0.56, y + 0.72], [0.56, y + 0.62]], 16, paint('#8d8a82'));
  site.mesh.turned(x, z, [[0.57, y + 0.62], [0, y + 0.64]], 16, SOIL);
}

/** Round lamps on slim posts along the paths by the lawn. Their light is in src/modules/night/places.ts. */
function lawnLamps(site: Site): void {
  for (const [x, z] of [[242, 224], [254, 240], [286, 240], [299, 222], [246, 262]] as P[]) {
    const y = groundAt(site, x, z) + PAVING;
    site.mesh.turned(x, z, [[0.16, y - 0.1], [0.16, y + 0.25], [0.07, y + 0.3], [0.06, y + 3.5], [0.2, y + 3.55]], 10, LEG);
    site.mesh.turned(x, z, [[0.18, y + 3.55], [0.3, y + 3.75], [0.3, y + 3.95], [0.16, y + 4.12], [0, y + 4.15]], 12, LAMP);
    site.blockers.circles.push([x, z, 0.16, y - 0.1, y + 4]);
  }
}

/** Columns and round lamps under the wide canopy between the tall hotel and Millenia Walk. */
function canopy(site: Site): void {
  const roof = site.city.outline('120_119', '2c5a6b32');
  const inner = inset(roof, 1.4);
  const [xs, zs] = [roof.map((p) => p[0]), roof.map((p) => p[1])];
  const clear = (x: number, z: number): boolean => contains(inner, x, z) && !site.city.over(x - site.dx, z - site.dz).some((b) => b.bottom < b.ground + 4);
  for (let x = Math.min(...xs) + 3; x < Math.max(...xs); x += 4.5) {
    for (let z = Math.min(...zs) + 3; z < Math.max(...zs); z += 4.5) {
      if (!clear(x, z)) continue;
      const y = groundAt(site, x, z);
      site.details.floor(circle(x, z, 0.32, 10), y + 4.46, LAMP, [], true);
    }
  }
  for (let x = Math.min(...xs) + 5.2; x < Math.max(...xs); x += 13.5) {
    for (let z = Math.min(...zs) + 5.2; z < Math.max(...zs); z += 13.5) {
      if (![[0, 0], [1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]].every(([a, b]) => clear(x + a!, z + b!)) || streetBy(site, [x, z], 1.6)) continue;
      const y = groundAt(site, x, z);
      site.mesh.turned(x, z, [[0.42, y - 0.1], [0.42, y + 0.3], [0.3, y + 0.32], [0.3, y + 3.7], [0.9, y + 4.5]], 16, paint('#d5d1c6'));
    }
  }
}

const box = ([x, z]: P, long: number, wide: number, [ux, uz]: P = [0.866, 0.5]): Ring =>
  ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as P[]).map(([a, b]): P => [x + (ux * a * long - uz * b * wide) / 2, z + (uz * a * long + ux * b * wide) / 2]);

interface Plaza { beds: P[]; benches: [P, P][]; tubs: P[]; long?: number; wide?: number }

/** `shift` turns the plan's metres, which run from tile 119_119, into the tile's own. */
const furnish = (shift: P, plaza: Plaza, mapped: string[] = []) => (site: Site): void => {
  const at = ([x, z]: P): P => [x - shift[0], z - shift[1]];
  plaza.beds.forEach((p, i) => bed(site, box(at(p), plaza.long ?? 8, plaza.wide ?? 3.2), i + 1));
  mapped.forEach((id, i) => bed(site, site.city.outline('119_119', id), i + 8));
  plaza.benches.forEach(([p, f], i) => bench(site, at(p), f, i + 1));
  plaza.tubs.forEach((p) => tub(site, at(p)));
};

export default {
  models: [
    { name: 'Millenia lawn lamps', tile: '120_119', build: lawnLamps },
    { name: 'Millenia Walk canopy', tile: '120_119', build: canopy },
    {
      name: 'Marina Square plaza', tile: '119_119',
      build: furnish([0, 0], {
        beds: [[175.5, 240], [190.5, 248.6], [205.5, 257.4], [222, 260.5]],
        benches: [[[181.6, 247.6], [0.5, -0.866]], [[196.8, 256.4], [0.5, -0.866]], [[203, 219], [-0.866, -0.5]], [[205.2, 214.8], [-0.866, -0.5]]],
        tubs: [[168.5, 231], [207, 228.5], [236, 256]],
      }, ['43096ef8']),
    },
    {
      name: 'Suntec plaza', tile: '119_119',
      build: furnish([0, 0], {
        beds: [[267, -12.6], [281, -4.4]],
        benches: [[[269.4, -5.6], [0.5, -0.866]], [[259.5, -14], [0.866, 0.5]]],
        tubs: [[256.4, -21], [289, 3.4]],
        long: 7, wide: 2.8,
      }),
    },
    {
      name: 'Millenia Walk plaza', tile: '120_119',
      build: furnish([256, 0], {
        // The first stands under the big canopy, so it has no tree.
        beds: [[391, 153], [424, 147.5], [426, 161], [501, 158], [500, 178]],
        benches: [[[397, 149.4], [-0.5, 0.866]], [[416.5, 153.5], [1, 0]], [[384, 155.5], [0.5, -0.866]], [[494.8, 168.5], [0.866, 0.5]], [[518, 239.5], [0.2, -0.98]], [[534, 239.5], [-0.1, -0.995]], [[524, 243.5], [0, 1]], [[500, 212], [0.98, 0.2]]],
        tubs: [[372, 151], [434, 143], [434, 180], [504, 188]],
      }),
    },
  ],
  corrections: {
    '43096ef8': { hide: true, why: 'A mapped bed one metre tall, drawn in marina-plazas.ts' },
    '52451a3e': { hide: true, why: 'A mapped hut that stands across a path' },
  },
} satisfies Landmark;
