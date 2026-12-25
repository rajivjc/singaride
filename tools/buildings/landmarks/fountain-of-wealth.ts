/**
 * Fountain of Wealth at Suntec City: a bronze ring 21 m across, held 13.8 m up on four
 * splayed legs, with water falling inwards. The ground tile has the round pond.
 */
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, mix, paint, steps } from './kit.ts';

/** In the tile's own metres, in the middle of the pond. */
const FOUNTAIN: P = [128.9, 181.6];
const RING = 10.5;
const FOOT = 17;
const TOP = 13.8;

function fountain(site: Site): void {
  const { mesh, details, blockers } = site;
  const [cx, cz] = FOUNTAIN;
  const y = groundAt(site, cx, cz);
  const bronze = paint('#7d5a36', 'gold');
  const dark = paint('#6b4b2c', 'metal');
  const at = (r: number, a: number, h: number): V3 => [cx + Math.cos(a) * r, y + h, cz - Math.sin(a) * r];
  const loop = steps(48).map((t) => t * Math.PI * 2);

  // The ring is a broad flat band with bevelled edges, not a round pipe.
  const profile: P[] = [
    [RING - 1.3, TOP - 0.9], [RING - 1, TOP - 1.4], [RING + 1, TOP - 1.4], [RING + 1.3, TOP - 0.9],
    [RING + 1.3, TOP - 0.4], [RING + 0.9, TOP], [RING - 0.9, TOP], [RING - 1.3, TOP - 0.4], [RING - 1.3, TOP - 0.9],
  ];
  mesh.sheet(profile.map(([r, h]) => loop.map((a) => at(r, a, h))), bronze, [12, 2]);
  for (const r of [RING + 1.33, RING - 1.33]) details.sheet([TOP - 0.72, TOP - 0.6].map((h) => loop.map((a) => at(r, a, h))), dark, [1, 1], true);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    mesh.tube([at(FOOT, a, -0.6), at(RING, a, TOP - 1.1)], (t) => mix(1.15, 0.85, t), 8, bronze);
    mesh.turned(...([at(FOOT, a, 0)[0], at(FOOT, a, 0)[2]] as P), [[2, y - 0.6], [2, y + 0.35], [1.5, y + 0.5], [0, y + 0.5]], 12, paint('#56585a'));
    const [x, , z] = at(FOOT, a, 0);
    blockers.circles.push([x, z, 2, y - 1, y + 4]);
  }

  // Dark granite basins, one above the other, with the water brimming in each.
  const granite = paint('#4a4c50', 'granite', 'charcoal', 3);
  const water = paint('#7ba3a6', 'greenhouse');
  const basin = (r: number, foot: number, h: number): void => {
    mesh.turned(cx, cz, [[r + 0.2, y + foot], [r + 0.5, y + h], [r - 0.1, y + h + 0.06], [r - 0.3, y + h - 0.1]], 40, { ...granite, facade: 'plain' });
    mesh.turned(cx, cz, [[r - 0.2, y + h - 0.08], [0, y + h - 0.08]], 40, water);
  };
  basin(12.6, -1, 0.75);
  basin(5.2, 0.6, 1.5);
  blockers.circles.push([cx, cz, 13.1, y - 1, y + 2]);

  // Water falls inwards from the ring, and a jet rises to meet it in the middle.
  const spray = paint('#d3dfe0');
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    mesh.tube(steps(4).map((t) => at(RING - 1.1 - t * 4.6, a, TOP - 1.2 - 12.1 * t * t)), 0.045, 3, spray);
  }
  for (let i = 0; i < 18; i++) {
    const a = i * 2.4;
    const high = 3.4 + 4.4 * ((i * 7) % 10) / 10;
    const out = 0.5 + (i % 5) * 0.32;
    details.tube(steps(6).map((t) => at(0.2 + out * t * 1.4, a, 1.4 + high * 4 * t * (1 - t) + 0.05)), (t) => 0.05 + t * 0.07, 3, spray);
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    details.tube(steps(5).map((t) => at(12 - t * 5.4, a, 0.75 + 5.6 * t * (1 - t) + 0.75 * t)), 0.035, 3, spray);
  }
}

export default {
  models: [
    { name: 'Fountain of Wealth', tile: '120_120', build: fountain },
  ],
  corrections: {
    eef8401d: { hide: true, why: 'Fountain of Wealth is modelled by hand' },
    '50c7ec2b': { hide: true, why: 'Fountain of Wealth is modelled by hand' },
  },
} satisfies Landmark;
