/** CapitaSpring: white fins that are pulled apart where gardens push through. */
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import { centroid, inset, scaled, type P, type Ring } from '../shape.ts';
import { ROOF, blade, entrance, lowest, rounded, sides, spot } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { LEAVES, ball, paint, resample } from './kit.ts';

const FIN = paint('#d5d8d6');
const GLASS: Paint = paint('#5f717b', 'spandrel', 'charcoal', 12);
const HEIGHT = 280;
/** Openings: how far round the outline, their middle and half height, half width in metres. */
const GAPS = [
  { u: 0.08, y: 9, tall: 17, wide: 15 },
  { u: 0.36, y: 8, tall: 15, wide: 13 },
  { u: 0.68, y: 8, tall: 13, wide: 12 },
  { u: 0.12, y: 109, tall: 20, wide: 17 },
  { u: 0.45, y: 107, tall: 18, wide: 15 },
  { u: 0.78, y: 109, tall: 19, wide: 15 },
  { u: 0.28, y: 276, tall: 21, wide: 15 },
  { u: 0.86, y: 276, tall: 21, wide: 15 },
];

function capitaSpring(site: Site): void {
  const { mesh, details, city } = site;
  const skin = rounded(city.outline('116_115', '929eb831', 0), 9, 5);
  const ground = lowest(site, skin);
  const wall = inset(skin, 0.9);
  const perimeter = sides(skin).reduce((s, e) => s + e.length, 0);
  const count = Math.round(perimeter / 1.55);
  const places = resample(skin, count);

  // The glass stops at the garden floors, which are open all the way round.
  const garden = [97, 121] as const;
  const core = scaled(skin, 0.5);
  mesh.walls(inset(skin, 4), ground, ground + 18, paint('#b9a98d', 'foyer', 'planting', 7));
  mesh.floor(wall, ground + 18, paint('#cfd1cd'), [], true);
  mesh.walls(wall, ground + 18, ground + garden[0], GLASS);
  mesh.floor(wall, ground + garden[0], ROOF);
  mesh.walls(core, ground + garden[0], ground + garden[1], GLASS);
  mesh.floor(wall, ground + garden[1], paint('#cfd1cd'), [], true);
  mesh.walls(wall, ground + garden[1], ground + HEIGHT - 14, GLASS);
  mesh.floor(wall, ground + HEIGHT - 14, ROOF);

  // Each fin runs the full height and swings aside around the openings.
  places.forEach(([x, z], i) => {
    const u = i / count;
    const q = places[(i + 1) % count]!;
    const o = places[(i + count - 1) % count]!;
    const l = Math.hypot(q[0] - o[0], q[1] - o[1]);
    const t: P = [(q[0] - o[0]) / l, (q[1] - o[1]) / l];
    const n: P = [-t[1], t[0]];
    const near = GAPS.map((g) => ({ ...g, off: (((u - g.u + 1.5) % 1) - 0.5) * perimeter })).filter((g) => Math.abs(g.off) < g.wide * 2.1);
    if (!near.length) return blade(mesh, x, z, t, n, ground + (i % 7 === 0 ? 0 : 5), ground + HEIGHT, 0.6, 0.18, FIN);
    const at = (h: number): { x: number; z: number; out: number } => {
      let [push, out] = [0, 0];
      for (const g of near) {
        const v = (h - g.y) / g.tall;
        if (Math.abs(v) >= 1) continue;
        const open = Math.cos((v * Math.PI) / 2) ** 1.5;
        const k = Math.max(0, 1 - Math.abs(g.off) / (g.wide * 2.1));
        push += Math.sign(g.off || 1) * g.wide * open * k ** 1.4 * 0.95;
        out += open * k * 1.5;
      }
      return { x: x + t[0] * push + n[0] * out, z: z + t[1] * push + n[1] * out, out };
    };
    const levels = new Set([5, HEIGHT]);
    for (const g of near) for (let k = 0; k <= 10; k++) levels.add(Math.max(5, Math.min(HEIGHT, g.y - g.tall + (k / 10) * 2 * g.tall)));
    const rows = [...levels].sort((a, b) => a - b).map((h) => ({ h: ground + h, ...at(h) }));
    for (let k = 0; k + 1 < rows.length; k++) {
      const [a, b] = [rows[k]!, rows[k + 1]!];
      const c = (r: typeof a, s: number, d: number): V3 => [r.x + t[0] * s + n[0] * d, r.h, r.z + t[1] * s + n[1] * d];
      mesh.quad(c(a, -0.09, 0), c(a, -0.09, 0.6), c(b, -0.09, 0.6), c(b, -0.09, 0), FIN);
      mesh.quad(c(a, -0.09, 0.6), c(a, 0.09, 0.6), c(b, 0.09, 0.6), c(b, -0.09, 0.6), FIN);
      mesh.quad(c(a, 0.09, 0.6), c(a, 0.09, 0), c(b, 0.09, 0), c(b, 0.09, 0.6), FIN);
    }
  });

  // A spiral of planted floors half-way up, and trees at the top.
  for (let k = 0; k < 4; k++) {
    const y = ground + garden[0] + k * 6;
    const slab = scaled(inset(skin, 1.6), k ? 0.94 : 1, centroid(skin));
    if (k) mesh.prism(slab, y - 0.5, y, paint('#d5d6d0'), ROOF, true);
    mesh.prism(slab, y, y + 0.9, LEAVES);
  }
  const trees = (ring: Ring, y: number, tall: number, n: number): void => resample(ring, n).forEach(([x, z], i) => {
    mesh.turned(x, z, [[0.2, y], [0.13, y + tall]], 5, paint('#75614a'));
    ball(mesh, [x, y + tall + 1, z], [2 + (i % 3) * 0.4, 1.9, 2 + (i % 2) * 0.5], LEAVES, i, 8);
  });
  trees(inset(skin, 3.5), ground + garden[0], 4, 16);
  trees(inset(skin, 3.8), ground + garden[0] + 12, 3.5, 14);
  mesh.prism(inset(skin, 3), ground + HEIGHT - 14, ground + HEIGHT - 12.6, LEAVES);
  trees(inset(skin, 5), ground + HEIGHT - 14, 5, 16);
  mesh.prism(scaled(skin, 0.4), ground + HEIGHT - 14, ground + HEIGHT - 6, FIN, ROOF);

  // Doors below the opened fins.
  const foot = sides(inset(skin, 4)).filter((s) => s.length > 12).sort((a, b) => b.length - a.length).slice(0, 3);
  for (const s of foot) {
    entrance(site, s, ground, 1.5, '#d5d8d6');
    for (const k of [0.12, 0.88]) {
      const [x, z] = spot(s, s.length * k, 1.4);
      details.prism(resample([[x - 1.4, z - 1], [x - 1.4, z + 1], [x + 1.4, z + 1], [x + 1.4, z - 1]], 8), ground, ground + 0.6, paint('#a9aaa4'));
      ball(details, [x, ground + 1.2, z], [1.4, 1, 1.1], LEAVES, k, 10);
    }
  }
}

export default {
  models: [{ name: 'CapitaSpring', tile: '116_115', build: capitaSpring }],
  corrections: {
    '929eb831': { look: { kind: 'tower', wall: 'terrace', street: 'lobby', colour: '#d0d3d0', accent: 'planting', green: true, roof: 'flat' }, why: 'The low wing of CapitaSpring and its hawker centre' },
    '5dfaf8a9': { hide: true, why: "CapitaSpring's tower is modelled by hand" },
  },
} satisfies Landmark;
