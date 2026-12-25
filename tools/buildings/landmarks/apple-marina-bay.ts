/**
 * Apple Marina Bay Sands: a glass ball sitting on the bay. A black bowl meets the
 * water, a clear band shows the shop, and pale sunshades ring the dome above it.
 * The outline is from the map; proportions were judged by eye from photographs.
 */
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { centroid } from '../shape.ts';
import type { Landmark } from './index.ts';
import { ball, mix, paint, steps } from './kit.ts';

const WATER_LEVEL = 0.8;
const BOWL = paint('#1f2528', 'metal');
const RIM = paint('#3a4144');
const BAFFLE = paint('#c3ced4');
/** Glass between the sunshades. Seed 127 keeps it even: see material.ts. */
const GAP = paint('#6d8390', 'curtain', 'aluminium', 127);
const MULLION = paint('#3d464b');
const FLOOR = paint('#c9c3b7', 'tiles');
const CORE = paint('#e2dfd7');
const OAK = paint('#a98459');
const TRUNK = paint('#75614a');
const LEAF = paint('#5b8246', 'planting', 'planting');
const RINGS = 17;
const MULLIONS = 10;

function appleDome(site: Site): void {
  const { mesh, details } = site;
  const ring = site.city.outline('119_115', 'd90d33f4');
  const [cx, cz] = centroid(ring);
  const r = ring.reduce((sum, [x, z]) => sum + Math.hypot(x - cx, z - cz), 0) / ring.length;
  /** Heights as shares of the radius above the water. */
  const y = (k: number): number => WATER_LEVEL + k * r;
  const middle = y(0.54);
  const [floor, clear, top] = [y(0.3), y(0.62), middle + r];
  const wide = (h: number): number => Math.sqrt(Math.max(0, r * r - (h - middle) ** 2));
  const at = (h: number, a: number, out = 0): V3 => {
    const k = wide(h) + out;
    return [cx + Math.cos(a) * k, h, cz - Math.sin(a) * k];
  };

  // The bowl, its rim, and the floor of the shop.
  mesh.turned(cx, cz, steps(5).map((t) => { const h = mix(-0.6, floor, t); return [wide(h), h]; }), 48, BOWL, [30, 2]);
  mesh.turned(cx, cz, [[wide(floor), floor], [wide(floor) + 0.18, floor + 0.05], [wide(floor) + 0.18, floor + 0.4], [wide(floor) - 0.25, floor + 0.45]], 48, RIM);
  mesh.turned(cx, cz, [[wide(floor) - 0.2, floor + 0.12], [0, floor + 0.12]], 48, FLOOR, [40, 6]);

  // Each sunshade is a pale band standing just proud of the glass behind it.
  const heights = steps(RINGS).map((t) => middle + r * Math.sin(mix(Math.asin((clear - middle) / r), Math.PI / 2 - 0.09, t)));
  for (let i = 0; i < RINGS; i++) {
    const [low, high] = [heights[i]!, heights[i + 1]!];
    const lip = mix(low, high, 0.66);
    mesh.turned(cx, cz, [[wide(low) - 0.4, low + 0.05], [wide(low) + 0.05, low], [wide(lip) + 0.05, lip]], 40, BAFFLE);
    mesh.turned(cx, cz, [[wide(lip) - 0.05, lip], [wide(high) - 0.05, high]], 40, GAP, [24, 0.2]);
  }
  // The same rings from inside, seen up through the clear band.
  mesh.sheet([0, 0.35, 0.7, 1].map((t) => {
    const h = mix(clear, top - 0.4, t);
    return steps(32).map((k): V3 => at(h, -k * Math.PI * 2, -0.45));
  }), CORE);
  mesh.turned(cx, cz, [[wide(heights[RINGS]!) + 0.1, heights[RINGS]!], [0.5, top], [0.12, top + 0.1], [0.1, top + 1.3]], 16, RIM);

  // Ten slim ribs carry the glass from the rim to the top.
  for (let i = 0; i < MULLIONS; i++) {
    const a = (i / MULLIONS) * Math.PI * 2;
    mesh.tube(steps(12).map((t) => at(middle + r * Math.sin(mix(Math.asin((floor - middle) / r), Math.PI / 2 - 0.05, t)), a, 0.1)), 0.1, 4, MULLION);
  }
  // The glass itself is left out of the clear band: only its rails show.
  for (const h of [clear, mix(floor, clear, 0.5)]) {
    mesh.tube(steps(48).map((t) => at(h, t * Math.PI * 2, 0.04)), h === clear ? 0.13 : 0.035, 4, MULLION);
  }

  // Inside: a screen wall, a ring of trees and long oak tables.
  const inside = floor + 0.12;
  mesh.box(cx, cz, 0, 1, r * 0.62, 0.7, inside, clear + 0.5, RIM, RIM);
  for (let i = 0; i < MULLIONS; i++) {
    const a = ((i + 0.5) / MULLIONS) * Math.PI * 2;
    const [x, z] = [cx + Math.cos(a) * r * 0.76, cz - Math.sin(a) * r * 0.76];
    mesh.turned(x, z, [[0.55, inside], [0.6, inside + 0.55], [0, inside + 0.56]], 8, CORE);
    mesh.turned(x, z, [[0.09, inside + 0.5], [0.06, inside + 2.6]], 5, TRUNK);
    ball(mesh, [x, inside + 3.1, z], [1.15, 0.95, 1.15], LEAF, a, 8);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.2;
    const [x, z] = [cx + Math.cos(a) * r * 0.52, cz - Math.sin(a) * r * 0.52];
    const [ux, uz] = [Math.cos(a), -Math.sin(a)];
    mesh.box(x, z, ux, uz, 3.4, 1.3, inside + 0.8, inside + 0.92, OAK, OAK, true);
    for (const s of [-1.4, 1.4]) details.box(x + ux * s, z + uz * s, ux, uz, 0.12, 1.1, inside, inside + 0.8, OAK);
    // Screens on the tables, too small to matter from the promenade.
    for (const s of [-1, 0, 1]) details.box(x + ux * s, z + uz * s, ux, uz, 0.45, 0.05, inside + 0.92, inside + 1.25, RIM);
  }
}

export default {
  models: [
    { name: 'Apple Marina Bay Sands', tile: '119_115', build: appleDome },
  ],
  corrections: {
    d90d33f4: { hide: true, why: 'Apple Marina Bay Sands is modelled by hand' },
  },
} satisfies Landmark;
