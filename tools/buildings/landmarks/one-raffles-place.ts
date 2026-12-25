/** One Raffles Place: a silver wedge split along its long side, and its younger neighbour. */
import type { Site } from '../generic.ts';
import type { Paint } from '../mesh.ts';
import { inset, orient, type P, type Ring } from '../shape.ts';
import { ROOF, belt, fins, framed, lobby, lowest, roof, screen, sides } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { STEEL, mast, paint } from './kit.ts';

const ALLOY: Paint = paint('#c3c8ca', 'granite', 'aluminium', 23);
const SILVER = paint('#cdd1d2', 'metal');

function first(site: Site): void {
  const { mesh } = site;
  // Two right-angled prisms, back to back with a narrow slot between them.
  const tall: Ring = orient([[49, 0], [7, -3], [4, 34], [6, 35]]);
  const low: Ring = orient([[36, 13], [6, 37.5], [33, 40], [35, 25]]);
  const ground = lowest(site, tall);
  const foot = lobby(site, tall, { height: 13, back: 2, stone: '#d1c4a8', gap: 10, radius: 0.7, doors: 2 });
  framed(mesh, tall, foot, ground + 276, ALLOY, SILVER, 3.4);
  belt(mesh, tall, ground + 272, 4, 0.35, SILVER);
  roof(mesh, tall, ground + 276, SILVER, { parapet: 4, plant: 3, shrink: 6 });
  mast(mesh, 14, 6, ground + 279, 10, 0.3, STEEL);
  // The lower prism stops eight floors up, over the way in.
  const under = ground + 32;
  framed(mesh, low, under, ground + 211, ALLOY, SILVER, 2.6);
  mesh.floor(low, under, paint('#b9bdbe'), [], true);
  belt(mesh, low, under, 1.6, 0.4, SILVER);
  belt(mesh, low, ground + 207, 4, 0.35, SILVER);
  roof(mesh, low, ground + 211, SILVER, { parapet: 4, plant: 3, shrink: 4 });
  const cave = inset(low, 4);
  mesh.walls(cave, ground, under, paint('#8fa3ad', 'curtain', 'aluminium', 9));
  mesh.box(33, 38, 0, 1, 2.2, 2.2, ground, under, SILVER);
  mesh.box(33.6, 24.5, 0, 1, 2.2, 2.2, ground, under, SILVER);
}

function second(site: Site): void {
  const { mesh, details } = site;
  const outline: Ring = orient([[264, -9], [218, -14], [214, 29], [260, 34]]);
  const ground = lowest(site, outline);
  const glass: Paint = paint('#8fa6b3', 'spandrel', 'aluminium', 40);
  const foot = lobby(site, outline, { height: 12, back: 3, stone: '#d1c4a8', gap: 9, radius: 0.6 });
  const high: Ring = orient([[264, -9], [214, 29], [260, 34]]);
  const low: Ring = orient([[264, -9], [218, -14], [214, 29]]);
  mesh.walls(low, foot, ground + 172, glass);
  screen(mesh, low, ground + 172, ground + 179, glass);
  mesh.floor(low, ground + 172, ROOF);
  mesh.walls(high, foot, ground + 203, glass);
  screen(mesh, high, ground + 203, ground + 210, glass);
  roof(mesh, high, ground + 203, SILVER, { parapet: 0, plant: 4, shrink: 8 });
  // Long blades follow the slanting fold between the two halves.
  const fold = sides(high).reduce((a, b) => (a.length > b.length ? a : b));
  for (let i = 1; i < 12; i++) {
    const [x, z]: P = [fold.a[0] + (fold.b[0] - fold.a[0]) * (i / 12), fold.a[1] + (fold.b[1] - fold.a[1]) * (i / 12)];
    mesh.box(x + fold.n[0] * 0.3, z + fold.n[1] * 0.3, fold.t[0], fold.t[1], 0.25, 0.6, ground + 172, ground + 210, SILVER);
  }
  fins(details, outline, foot, ground + 172, 1.5, 0.3, SILVER, 0.1);
}

export default {
  models: [
    { name: 'One Raffles Place Tower 1', tile: '117_115', build: first },
    { name: 'One Raffles Place Tower 2', tile: '116_115', build: second },
  ],
  corrections: {
    '21f79c67': { hide: true, why: 'One Raffles Place Tower 1 is modelled by hand' },
    c7927fec: { hide: true, why: 'One Raffles Place Tower 1 is modelled by hand' },
    ead42809: { height: 26, look: { kind: 'block', wall: 'curtain', street: 'mall', colour: '#8ea2ab', roof: 'flat' }, why: 'One Raffles Place shopping podium, glass' },
    '7da6250a': { hide: true, why: 'One Raffles Place Tower 2 is modelled by hand' },
    '6d508f2e': { hide: true, why: 'One Raffles Place Tower 2 is modelled by hand' },
    '3c3f5adc': { hide: true, why: 'Inside One Raffles Place Tower 2' },
  },
} satisfies Landmark;
