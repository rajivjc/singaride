/** Raffles City: the two hotel towers, which are white grids of rounded balconies. The rest is an ordinary building. */
import type { Block } from '../city.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { area, centroid, circle, type P, type Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';

const WHITE = paint('#dcdbd5');
const UNDER = paint('#8e8d88');
const ROOF = paint('#b3b0a8', 'roof');
const ROOM = paint('#8d9797', 'curtain', 'white', 48);
/** Metres from one storey to the next, how high a balcony's front is, and how far the rooms are set back. */
const STOREY = 2.95;
const FRONT = 1.15;
const DEEP = 1.5;
/** How far a balcony swells out between its fins. */
const SWELL = 0.55;
const FIN = 0.42;
/** The plain band round the top. */
const CROWN = 4;

/** One tower: `ring` runs anticlockwise on the map, and each of its sides is one or more balconies wide. */
function tower(site: Site, ring: Ring, bottom: number, top: number, bay: number): void {
  const { mesh } = site;
  const eaves = top - CROWN;
  const floors = Math.round((eaves - bottom) / STOREY);
  const storey = (eaves - bottom) / floors;
  for (const [i, a] of ring.entries()) {
    const b = ring[(i + 1) % ring.length]!;
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    const at = (u: number, y: number, out: number): V3 => [a[0] + ux * u - uz * out, y, a[1] + uz * u + ux * out];
    const n = Math.max(1, Math.round(long / bay));
    const wide = long / n;
    mesh.quad(at(0, bottom, -DEEP), at(long, bottom, -DEEP), at(long, eaves, -DEEP), at(0, eaves, -DEEP), ROOM, [0, 0, n / 2, floors / 2]);
    mesh.panel(at(0, eaves - 0.3, 0), at(long, eaves - 0.3, 0), at(long, top, 0), at(0, top, 0), WHITE);
    for (let k = 0; k < n; k++) {
      const [u0, u1] = [k * wide, (k + 1) * wide];
      // The fin between two balconies.
      mesh.panel(at(u0 - FIN / 2, bottom, 0.12), at(u0 + FIN / 2, bottom, 0.12), at(u0 + FIN / 2, eaves, 0.12), at(u0 - FIN / 2, eaves, 0.12), WHITE);
      mesh.panel(at(u0 - FIN / 2, bottom, -DEEP), at(u0 - FIN / 2, bottom, 0.12), at(u0 - FIN / 2, eaves, 0.12), at(u0 - FIN / 2, eaves, -DEEP), WHITE);
      mesh.panel(at(u0 + FIN / 2, bottom, 0.12), at(u0 + FIN / 2, bottom, -DEEP), at(u0 + FIN / 2, eaves, -DEEP), at(u0 + FIN / 2, eaves, 0.12), WHITE);
      const middle = (u0 + u1) / 2;
      for (let f = 0; f < floors; f++) {
        const y = bottom + f * storey;
        for (const [s, t, o0, o1] of [[u0, middle, 0, SWELL], [middle, u1, SWELL, 0]] as const) mesh.panel(at(s, y, o0), at(t, y, o1), at(t, y + FRONT, o1), at(s, y + FRONT, o0), WHITE);
        mesh.panel(at(u0, y, -DEEP), at(u1, y, -DEEP), at(u1, y, 0), at(u0, y, 0), UNDER);
      }
    }
  }
  mesh.floor(ring, top, ROOF);
}

function draw(block: Block, site: Site): boolean {
  const id = block.feature.id.slice(0, 8);
  if (id !== '52b78f55' && id !== 'd5cff0ce') return false;
  const here = block.ring.map(([x, z]): P => [x + site.dx, z + site.dz]);
  if (id === 'd5cff0ce') { tower(site, here, block.bottom, block.top, 4.4); return true; }
  // The map's outline of the round tower has corners. A circle of the same size has none.
  const [x, z] = centroid(here);
  const round = circle(x, z, Math.sqrt(area(here) / Math.PI), 36);
  tower(site, round, block.bottom, block.top, 4.4);
  return true;
}

export default { draw } satisfies Landmark;
