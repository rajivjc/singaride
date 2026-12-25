/** One Raffles Quay: two glass towers whose walls slide past each other and rise above the roof. */
import type { Site } from '../generic.ts';
import type { Paint } from '../mesh.ts';
import { inset, rectangle, type Ring } from '../shape.ts';
import { ROOF, belts, blade, fins, lobby, lowest, sides } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { DARK, paint } from './kit.ts';

const STEEL = paint('#c9d0d2', 'metal');

function sheets(site: Site, ring: Ring, top: number, glass: Paint, rises: number[]): void {
  const { mesh, details } = site;
  const ground = lowest(site, ring);
  const foot = lobby(site, ring, { height: 14, back: 3, stone: '#cfc6b4', gap: 9, radius: 0.7 });
  const roof = ground + top - 16;
  mesh.walls(ring, foot, roof, glass);
  mesh.floor(ring, roof, ROOF);
  mesh.prism(inset(ring, 6), roof, roof + 8, DARK, ROOF);
  // Each long wall carries on past the roof and past its own corner.
  sides(ring).filter((s) => s.length > 20).forEach((s, i) => {
    const up = roof + (rises[i % rises.length] ?? 8);
    const [x, z] = [(s.a[0] + s.b[0]) / 2 + s.t[0] * 0.9 + s.n[0] * 0.35, (s.a[1] + s.b[1]) / 2 + s.t[1] * 0.9 + s.n[1] * 0.35];
    mesh.prism(rectangle(x, z, s.t[0], s.t[1], s.length / 2 + 0.9, 0.35), foot, up, glass, STEEL);
    blade(mesh, s.a[0], s.a[1], s.t, s.n, foot, up, 1, 0.3, STEEL);
  });
  belts(details, inset(ring, -0.7), foot, roof, 4, 0.16, 0.25, STEEL);
  fins(details, inset(ring, -0.7), foot, roof, 3, 0.3, STEEL, 0.1);
}

export default {
  models: [
    { name: 'One Raffles Quay North Tower', tile: '117_114', build: (site) => sheets(site, [[126, 143], [175, 115], [156, 84], [107, 113]], 245, paint('#86a6b5', 'sheer', 'aluminium', 91), [16, 9, 13, 6]) },
    { name: 'One Raffles Quay South Tower', tile: '117_114', build: (site) => sheets(site, [[99, 214], [124, 170], [84, 144], [58, 186]].reverse() as Ring, 140, paint('#7f9cab', 'spandrel', 'aluminium', 92), [12, 6, 16, 9]) },
  ],
  corrections: {
    '61117757': { ignoreParts: true, height: 12, look: { kind: 'block', wall: 'curtain', street: 'mall', colour: '#90a6ae', roof: 'flat' }, why: 'The low hall between the towers. The map gives it 44 m' },
    '570d966c': { hide: true, why: 'One Raffles Quay North Tower is modelled by hand' },
    e2826272: { hide: true, why: 'One Raffles Quay South Tower is modelled by hand' },
  },
} satisfies Landmark;
