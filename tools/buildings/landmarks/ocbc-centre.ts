/** OCBC Centre: two round-ended concrete cores with three stacks of offices slung between them. */
import type { Site } from '../generic.ts';
import type { Paint } from '../mesh.ts';
import { inset, orient, type Ring } from '../shape.ts';
import { ROOF, belt, belts, entrance, lowest, roof, sides } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { DARK, paint } from './kit.ts';

const CONCRETE = paint('#c2b7a6');
const OFFICES: Paint = paint('#b9ad9b', 'louvred', 'timber', 52);
const STACKS = [[16, 78], [84, 137], [143, 190]] as const;

function ocbc(site: Site): void {
  const { mesh, details, city } = site;
  const core = city.outline('116_116', '6057aa77', 6);
  const ground = lowest(site, core);
  mesh.walls(core, ground, ground + 197, CONCRETE);
  roof(mesh, core, ground + 197, CONCRETE, { parapet: 1.2, plant: 4, shrink: 4 });
  // Board marks and joints on the bare concrete.
  belts(details, core, ground + 4, ground + 196, 4, 0.08, 0.05, paint('#a4998a'));
  for (const part of [2, 7]) {
    const mapped = city.outline('116_116', '6057aa77', part);
    for (const [from, to] of STACKS) {
      const [y0, y1] = [ground + from, ground + to];
      mesh.walls(mapped, y0 + 2, y1 - 2, OFFICES);
      mesh.walls(mapped, y0, y0 + 2, CONCRETE);
      mesh.walls(mapped, y1 - 2, y1, CONCRETE);
      mesh.floor(mapped, y1, ROOF);
      mesh.floor(mapped, y0, CONCRETE, [], true);
      belt(mesh, mapped, y0, 1.1, 0.35, CONCRETE);
      belt(mesh, mapped, y1 - 1.1, 1.1, 0.35, CONCRETE);
      belts(details, mapped, y0 + 2, y1 - 2, 4, 0.22, 0.3, CONCRETE);
    }
    // The banking hall below the lowest stack.
    const hall: Ring = orient(inset(mapped, 0.4));
    mesh.walls(hall, ground, ground + 16, paint('#a99a84', 'foyer', 'timber', 4));
    const front = sides(hall).sort((a, b) => b.length - a.length).slice(0, 2)
      .find((s) => { const c = [(s.a[0] + s.b[0]) / 2 + s.n[0], (s.a[1] + s.b[1]) / 2 + s.n[1]]; return Math.hypot(c[0]! - 86, c[1]! - 207) > Math.hypot((s.a[0] + s.b[0]) / 2 - 86, (s.a[1] + s.b[1]) / 2 - 207); });
    if (front) entrance(site, front, ground, 0.4, '#8c8378');
  }
  // The plant floors between the stacks are dark slots.
  for (const y of [80, 139.5]) belt(mesh, core, ground + y, 2, 0.06, DARK);
}

const HIDE = { hide: true, why: 'OCBC Centre is modelled by hand' };
export default {
  models: [{ name: 'OCBC Centre', tile: '116_116', build: ocbc }],
  corrections: {
    '6057aa77': { look: { kind: 'block', wall: 'louvred', street: 'lobby', colour: '#c2b7a6', roof: 'flat' }, why: 'The lower buildings of OCBC Centre' },
    '10691a0d': HIDE, '4fbf0ed6': HIDE, '98bb926e': HIDE, '41b48fa3': HIDE, '384c6d21': HIDE, '41e21cb4': HIDE, '11c2c8e6': HIDE,
  },
} satisfies Landmark;
