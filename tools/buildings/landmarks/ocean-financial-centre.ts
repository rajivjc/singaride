/** Ocean Financial Centre: curved glass like two sails, one standing above the other. */
import type { Site } from '../generic.ts';
import type { Paint } from '../mesh.ts';
import { centroid, inset, type Ring } from '../shape.ts';
import { ROOF, belts, fins, lobby, lowest, sloped } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { DARK, LEAVES, STEEL, paint } from './kit.ts';

const GLASS: Paint = paint('#83a0af', 'shelves', 'aluminium', 61);
const BAND = paint('#cbd0d1', 'metal');

function ocean(site: Site): void {
  const { mesh, details, city } = site;
  const sail = city.outline('117_115', '9439e758', 0);
  const slab = city.outline('117_115', '9439e758', 1);
  const ground = lowest(site, sail);
  const foot = lobby(site, sail, { height: 14, back: 3.4, stone: '#d8cfbd', gap: 9, radius: 0.75, doors: 3 });
  lobby(site, slab, { height: 14, back: 1.2, stone: '#d8cfbd', doors: 1 });
  // The roof rises gently towards the bay.
  const level = (x: number): number => ground + 226 + (x - 93) * 0.26;
  sloped(mesh, sail, foot, level, GLASS, ROOF);
  const crown = inset(sail, 1.6);
  const rim = (x: number): number => level(x) + 6 + (x - 93) * 0.06;
  for (const [ring, flip] of [[sail, false], [inset(sail, 0.7), true]] as [Ring, boolean][]) {
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length]!;
      const low = Math.min(level(p[0]), level(q[0])) - 0.1;
      const top = Math.min(rim(p[0]), rim(q[0]));
      const rise: [number, number] = [rim(p[0]) - top, rim(q[0]) - top];
      if (flip) mesh.wall(q, p, low, top, GLASS, { rise: [rise[1], rise[0]] });
      else mesh.wall(p, q, low, top, GLASS, { rise });
    });
  }
  mesh.floor(crown, (x) => level(x) + 1.2, LEAVES);
  // Solar panels on a raised deck.
  const c = centroid(sail);
  mesh.box(c[0], c[1], 0.86, -0.5, 34, 13, level(c[0]) + 4, level(c[0]) + 4.5, STEEL, paint('#26364a', 'greenhouse', 'aluminium', 2), true);
  mesh.box(c[0], c[1], 0.86, -0.5, 26, 9, level(c[0]), level(c[0]) + 4, DARK);
  mesh.walls(slab, foot, ground + 188, GLASS);
  mesh.floor(slab, ground + 188, ROOF);
  mesh.walls(slab, ground + 188, ground + 194, GLASS);
  mesh.walls([...slab].reverse(), ground + 188, ground + 194, GLASS);
  belts(details, sail, foot, ground + 224, 4, 0.3, 0.45, BAND);
  fins(details, slab, foot, ground + 192, 1.5, 0.3, BAND, 0.1);
}

export default {
  models: [{ name: 'Ocean Financial Centre', tile: '117_115', build: ocean }],
  corrections: {
    '9439e758': { look: { kind: 'block', wall: 'curtain', street: 'mall', colour: '#8fa9b5', roof: 'flat', green: true }, why: 'The shops at the foot of Ocean Financial Centre, with a green wall' },
    '6304fafb': { hide: true, why: 'Ocean Financial Centre is modelled by hand' },
    '548db552': { hide: true, why: 'Ocean Financial Centre is modelled by hand' },
  },
} satisfies Landmark;
