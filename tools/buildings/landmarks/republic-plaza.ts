/** Republic Plaza: a square that turns into an octagon as its corners are cut deeper on the way up. */
import type { Site } from '../generic.ts';
import type { Paint } from '../mesh.ts';
import { orient, type Ring } from '../shape.ts';
import { ROOF, belt, fins, lobby, lowest, screen } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { STEEL, mast, paint } from './kit.ts';

const GRANITE: Paint = paint('#a08f84', 'granite', 'charcoal', 33);
const TRIM = paint('#8f7f75');
const GLASS: Paint = paint('#50697d', 'spandrel', 'charcoal', 34);

/** The tower's square with its corners cut by `c` metres. */
const cut = (c: number, by = 0): Ring => {
  const [w, e, n, s] = [-17 + by, 30 - by, 181 + by, 227 - by];
  return orient([[w, n + c], [w + c, n], [e - c, n], [e, n + c], [e, s - c], [e - c, s], [w + c, s], [w, s - c]]);
};

function republic(site: Site): void {
  const { mesh, details } = site;
  const ground = lowest(site, cut(5));
  const foot = lobby(site, cut(5), { height: 15, back: 3, stone: '#a98f76', gap: 10, radius: 0.85, column: paint('#8a7a70'), doors: 3 });
  // Heights at which the corners change, with a sloping facet at every change.
  const stages = [[5, 83], [10.5, 181], [14.5, 263]] as const;
  let y = foot;
  stages.forEach(([c, to], i) => {
    const next = stages[i + 1];
    const top = ground + to;
    mesh.walls(cut(c), y, top, GRANITE);
    // Dark glass runs up the middle of each side.
    const middle = 11;
    for (const [x0, z0, x1, z1] of [[-17, 204 - middle, -17, 204 + middle], [30, 204 + middle, 30, 204 - middle], [6.5 - middle, 227, 6.5 + middle, 227], [6.5 + middle, 181, 6.5 - middle, 181]] as const) {
      const l = Math.hypot(x1 - x0, z1 - z0);
      const [nx, nz] = [-(z1 - z0) / l * 0.25, (x1 - x0) / l * 0.25];
      mesh.wall([x0 + nx, z0 + nz], [x1 + nx, z1 + nz], y, top, GLASS);
    }
    if (next) {
      mesh.loft(cut(c), top, cut(next[0]), top + 7, TRIM);
      y = top + 7;
    }
    fins(details, cut(c), i ? ground + stages[i - 1]![1] + 7 : foot, top, 3, 0.35, TRIM, 0.3);
  });
  belt(mesh, cut(14.5), ground + 262, 1.2, 0.4, TRIM);
  mesh.loft(cut(14.5), ground + 263, cut(19, 1.5), ground + 268, TRIM);
  mesh.walls(cut(18, 1.5), ground + 268, ground + 275, GLASS);
  mesh.floor(cut(18, 1.5), ground + 275, ROOF);
  screen(mesh, cut(15, 5.5), ground + 275, ground + 280, GLASS);
  mesh.prism(cut(12, 9), ground + 275, ground + 279, paint('#8d8078', 'metal'), ROOF);
  mast(mesh, 3, 204, ground + 279, 9, 0.35, STEEL);
  mast(mesh, 10, 204, ground + 279, 7, 0.35, STEEL);
}

const HIDE = { hide: true, why: "Republic Plaza's tower is modelled by hand" };
export default {
  models: [{ name: 'Republic Plaza', tile: '117_115', build: republic }],
  corrections: {
    '5399e326': { ...HIDE },
    b7d881b0: { look: { kind: 'canopy' }, why: 'Republic Plaza entrance canopy' },
  },
} satisfies Landmark;
