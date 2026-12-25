/** CapitaGreen: glass and planting behind it, under a red and white flower that catches the wind. */
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import { centroid, inset, scaled } from '../shape.ts';
import { ROOF, belts, blade, lobby, lowest, rounded, sides, spot } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { LEAVES, ball, paint, resample } from './kit.ts';

const WHITE = paint('#dcddd8');
const RED = paint('#a8322c');
const GREEN: Paint = paint('#dfe2dd', 'terrace', 'planting', 41);
const GLASS: Paint = paint('#86a39a', 'shelves', 'aluminium', 42);

function capitaGreen(site: Site): void {
  const { mesh, details, city } = site;
  const ring = rounded(city.outline('116_114', '96c15b4e', 1), 5);
  const ground = lowest(site, ring);
  const foot = lobby(site, ring, { height: 15, back: 3.2, stone: '#cfc4ad', gap: 10, radius: 0.8, column: WHITE });
  const roof = ground + 198;
  // Panels of planting wander across the glass from floor to floor.
  const storey = 4.05;
  const floors = Math.round((roof - foot) / storey);
  for (const [k, s] of sides(ring).entries()) {
    if (s.length < 9) {
      mesh.wall(s.a, s.b, foot, roof, GLASS);
      continue;
    }
    const parts = Math.max(2, Math.round(s.length / 9));
    for (let i = 0; i < parts; i++) {
      const [a, b] = [spot(s, (s.length * i) / parts), spot(s, (s.length * (i + 1)) / parts)];
      for (let f = 0; f < floors; f += 3) {
        const [y0, y1] = [foot + f * storey, foot + Math.min(floors, f + 3) * storey];
        const leafy = Math.sin(k * 2.1 + i * 1.3 + f * 0.42) + Math.sin(i * 2.9 - f * 0.25 + k) > 0.1;
        mesh.wall(a, b, y0, y1, leafy ? GREEN : GLASS);
      }
    }
  }
  belts(details, ring, foot, roof, storey, 0.25, 0.5, WHITE);
  mesh.floor(ring, roof, ROOF);
  const c = centroid(ring);
  // A small forest on the roof under the petals.
  mesh.prism(inset(ring, 1.5), roof, roof + 1.2, LEAVES);
  resample(inset(ring, 5), 16).forEach(([x, z], i) => {
    mesh.turned(x, z, [[0.2, roof], [0.14, roof + 5]], 5, paint('#75614a'));
    ball(mesh, [x, roof + 6 + (i % 3), z], [2.4, 2, 2.4], LEAVES, i, 8);
  });
  mesh.prism(scaled(ring, 0.45), roof, roof + 10, paint('#b9bdb8', 'metal'), ROOF);

  // The scoop: broad petals standing in a ring, tallest on the side that faces the wind.
  const petals = 9;
  for (let i = 0; i < petals; i++) {
    const turn = (i / petals) * Math.PI * 2;
    const tall = 34 + 10 * Math.cos(turn - 2.4);
    const inside = i % 2 === 1;
    const half = (Math.PI / petals) * 1.45;
    const rows = [0, 0.15, 0.32, 0.5, 0.68, 0.84, 1].map((t) => {
      const r = (inside ? 9.5 : 11.5) + 7 * Math.sin(t * 2.2) - (inside ? 0 : t * t * 1.5);
      const spread = half * Math.sqrt(Math.max(0.0004, 1 - t ** 3.2));
      return Array.from({ length: 7 }, (_, k): V3 => {
        const a = turn + spread * (1 - k / 3);
        const cup = 1 - 0.05 * Math.abs(k - 3);
        return [c[0] + Math.cos(a) * r * cup, roof + 6 + t * (tall - 6), c[1] + Math.sin(a) * r * cup];
      });
    });
    mesh.sheet(rows, i % 3 === 2 ? WHITE : RED, [1, 1], true);
  }
  for (const s of sides(ring)) if (s.length > 9) blade(mesh, ...spot(s, 0.2), s.t, s.n, foot, roof, 0.7, 0.35, WHITE);
}

export default {
  models: [{ name: 'CapitaGreen', tile: '116_114', build: capitaGreen }],
  corrections: {
    '96c15b4e': { look: { kind: 'tower', wall: 'terrace', street: 'lobby', colour: '#dfe2dd', green: true }, why: 'The low wing of CapitaGreen' },
    '54214416': { hide: true, why: "CapitaGreen's tower is modelled by hand" },
  },
} satisfies Landmark;
