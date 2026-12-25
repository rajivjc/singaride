/** The Asia Insurance Building of 1955, now serviced flats: cream ledges on every floor, a rounded corner and a black stone base. */
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { inset, type P } from '../shape.ts';
import { around, belt, belts, lowest, roof, rounded } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { STEEL, mast, paint } from './kit.ts';

const CREAM = paint('#cdc3ae');
const BLACK = paint('#2b2a29');
const STOREY = 3.3;

/** The way the long front runs, towards the corner. */
const ALONG: P = [0.861, 0.509];

/** The outline at street level. The map draws the corner up to 6 m out into Raffles Quay, so here it stands behind the kerb. */
function streetRing(): P[] {
  const corner: P = [104.3, 41.65];
  const [front, back, side]: P[] = [[78.2, 25.9], [64.9, 48.1], [91.57, 63.84]];
  const broad = rounded([front!, back!, side!, corner], 13, 10).slice(-11);
  return [...rounded([front!, back!, side!, corner], 3.5, 5).slice(0, -6), ...broad];
}

function build(site: Site): void {
  const { mesh, details, city, blockers } = site;
  const ring = streetRing();
  const behind = city.outline('117_114', '99c51046', 1).map(([x, z]): P => (x > 90 ? [x - ALONG[0] * 3, z - ALONG[1] * 3] : [x, z]));
  const ground = lowest(site, ring);
  const foot = ground + 7.4;
  const top = foot + STOREY * 17;
  const wall = paint('#a8957c', 'ribbon', 'timber', 151);

  // Polished black pillars along the pavement, with glass and warm light behind them.
  const inside = inset(ring, 2.8);
  mesh.floor(inset(ring, -0.6), ground + 0.12, paint('#a9a69d', 'roof'));
  mesh.walls(inside, ground, foot, paint('#8d8576', 'foyer', 'charcoal', 152));
  mesh.floor(ring, foot - 0.4, paint('#cfc6b2'), [], true);
  around(ring, 5.2).forEach(({ at: [x, z], side: { t, n } }, i) => {
    const [px, pz]: P = [x - n[0] * 0.5, z - n[1] * 0.5];
    mesh.box(px, pz, t[0], t[1], 0.85, 0.85, ground, foot - 0.4, BLACK);
    details.box(px, pz, t[0], t[1], 0.95, 0.95, ground, ground + 0.35, paint('#6f6449', 'metal'), undefined, true);
    if (i % 2) return;
    // A tall drum lantern of white glass in black rings hangs between the pillars.
    const [lx, lz]: P = [x + t[0] * 2.6 - n[0] * 1.5, z + t[1] * 2.6 - n[1] * 1.5];
    details.turned(lx, lz, [[0.3, ground + 3.6], [0.3, ground + 6.2]], 10, paint('#efe6cf'));
    for (let k = 0; k <= 5; k++) details.turned(lx, lz, [[0.33, ground + 3.58 + k * 0.52], [0.33, ground + 3.66 + k * 0.52]], 10, BLACK);
    details.tube([[lx, ground + 6.2, lz], [lx, foot - 0.4, lz]], 0.04, 4, BLACK);
  });
  belt(mesh, ring, foot - 0.7, 1.1, 0.5, BLACK);

  // The street block: a ledge over every row of windows.
  mesh.walls(ring, foot, top, wall);
  belts(mesh, ring, foot + STOREY, top, STOREY, 0.28, 0.75, CREAM);
  // The wall under each row of windows is beige too, and brown shows only between them.
  belts(mesh, ring, foot, top - STOREY, STOREY, STOREY * 0.36, 0.3, CREAM);
  roof(mesh, ring, top, CREAM, { parapet: 1.1, plant: 0 });

  // The taller part set back behind it.
  const high = ground + 72;
  mesh.walls(behind, top, high, wall);
  belts(mesh, behind, top + STOREY, high, STOREY, 0.28, 0.5, CREAM);
  belts(mesh, behind, top + 0.6, high - STOREY, STOREY, STOREY * 0.36, 0.2, CREAM);
  roof(mesh, behind, high, CREAM, { parapet: 1.1, plant: 3, shrink: 4 });

  // The rounded corner carries on above the roof as a stepped lantern.
  const [cx, cz]: P = [96.6, 43.2];
  const step = (radius: number, y0: number, y1: number): void => {
    mesh.turned(cx, cz, [[radius, y0], [radius, y1]], 18, CREAM);
    mesh.turned(cx, cz, [[radius, y1], [radius + 0.5, y1], [radius + 0.5, y1 + 0.35], [0, y1 + 0.35]], 18, CREAM);
    for (let k = 0; k < 18; k += 1) {
      const a = (k / 18) * Math.PI * 2;
      const [c, s] = [Math.cos(a), Math.sin(a)];
      const at = (side: number, y: number): V3 => [cx + c * (radius + 0.05) - s * side, y, cz + s * (radius + 0.05) + c * side];
      details.panel(at(0.3, y0 + 0.9), at(-0.3, y0 + 0.9), at(-0.3, y1 - 0.5), at(0.3, y1 - 0.5), paint('#39454a'));
    }
  };
  step(3.6, top, top + 4.6);
  step(2.8, top + 4.9, top + 8.4);
  step(1.8, top + 8.7, top + 11);
  mast(mesh, cx, cz, top + 11.2, 5, 0.1, STEEL);

  // A small porch on two pale posts over the front door, on the long side facing the road.
  const doors = around(inset(ring, -1), 4.6).filter(({ side }) => side.length > 20 && side.n[1] < 0);
  const middle = Math.floor(doors.length / 2);
  const pair = [doors[middle - 1], doors[middle]];
  if (pair[0] && pair[1] && pair[0].side === pair[1].side) {
    const { t } = pair[0].side;
    for (const { at: [x, z] } of [pair[0], pair[1]]) {
      mesh.box(x, z, t[0], t[1], 0.4, 0.4, ground, ground + 3.8, CREAM);
      blockers.circles.push([x, z, 0.3, ground, ground + 3.8]);
    }
    const [a, b] = [pair[0].at, pair[1].at];
    const n = pair[0].side.n;
    mesh.box((a[0] + b[0]) / 2 - n[0], (a[1] + b[1]) / 2 - n[1], t[0], t[1], 5.8, 3, ground + 3.8, ground + 4.3, CREAM, CREAM, true);
  }
}

export default {
  models: [{ name: 'Ascott Raffles Place', tile: '117_114', build }],
  corrections: {
    '99c51046': { hide: true, why: 'The Asia Insurance Building is modelled by hand' },
    '21293eab': { hide: true, why: 'Mapped twice: the body of the Asia Insurance Building' },
    dfd40285: { hide: true, why: 'Mapped twice: the corner of the Asia Insurance Building' },
  },
} satisfies Landmark;
