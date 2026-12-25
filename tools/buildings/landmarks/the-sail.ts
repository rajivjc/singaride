/** The Sail at Marina Bay: two thin curved blades of flats with raked tops. */
import type { Site } from '../generic.ts';
import type { Paint } from '../mesh.ts';
import { centroid, inset, type Ring } from '../shape.ts';
import { ROOF, belts, blade, lobby, lowest, sides, sloped, spot } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';

const GLASS: Paint = paint('#7fa0b2', 'sheer', 'aluminium', 81);
const DEEP: Paint = paint('#5f8297', 'curtain', 'aluminium', 82);
const RIM = paint('#d3d8d9', 'metal');

function sail(site: Site, ring: Ring, top: number, drop: number, [tx, tz]: [number, number]): void {
  const { mesh, details } = site;
  const ground = lowest(site, ring);
  const foot = lobby(site, ring, { height: 10, back: 2.2, stone: '#d9cdb5', gap: 8, radius: 0.6, doors: 2 });
  const c = centroid(ring);
  const along = ring.map(([x, z]) => (x - c[0]) * tx + (z - c[1]) * tz);
  const [from, to] = [Math.min(...along), Math.max(...along)];
  // The top curves up like the edge of a sail filled with wind.
  const level = (x: number, z: number): number => {
    const t = ((x - c[0]) * tx + (z - c[1]) * tz - from) / (to - from);
    return ground + top - drop * (1 - t) ** 1.7;
  };
  const split = ground + top - drop - 4;
  // Every wall is glass; the narrow ends are darker, like the fold in the real one.
  const long = Math.max(...sides(ring).map((s) => s.length));
  for (const s of sides(ring)) mesh.wall(s.a, s.b, foot, split, s.length < 5 && s.length < long * 0.4 && Math.abs(s.n[0] * tx + s.n[1] * tz) > 0.6 ? DEEP : GLASS);
  sloped(mesh, ring, split, level, GLASS, ROOF);
  // A pale rim rides along the raked top and down the leading edge.
  for (const s of sides(ring)) {
    mesh.tube([[s.a[0], level(...s.a) + 0.3, s.a[1]], [s.b[0], level(...s.b) + 0.3, s.b[1]]], 0.45, 4, RIM);
    if (Math.abs(((s.a[0] - c[0]) * tx + (s.a[1] - c[1]) * tz - to) / (to - from)) < 0.02) {
      const [x, z] = spot(s, 0.2, 0);
      blade(mesh, x, z, s.t, s.n, foot, level(...s.a), 0.9, 0.5, RIM);
    }
  }
  mesh.prism(inset(ring, 5), split, ground + top - drop * 0.45, DEEP, ROOF);
  belts(details, ring, foot, split, 3.45, 0.22, 0.4, RIM);
}

export default {
  models: [
    { name: 'The Sail, Marina Bay Tower', tile: '117_114', build: (site) => sail(site, site.city.outline('117_114', '0f81e0db'), 245, 34, [0.82, 0.57]) },
    { name: 'The Sail, Central Park Tower', tile: '117_114', build: (site) => sail(site, site.city.outline('117_114', 'ad3e4dae'), 215, 28, [0.62, -0.78]) },
  ],
  corrections: {
    '0f81e0db': { hide: true, why: 'The Sail is modelled by hand' },
    ad3e4dae: { hide: true, why: 'The Sail is modelled by hand' },
  },
} satisfies Landmark;
