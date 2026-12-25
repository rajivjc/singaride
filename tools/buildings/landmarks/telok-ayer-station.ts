/**
 * The corner of Telok Ayer station at Cross Street: a frame of cream concrete, with dark metal mesh
 * filling the upper floor and pale tiles below.
 *
 * Looked at in a street photo of July 2023. The heights are estimates, and the sign is left out.
 */
import type { Site } from '../generic.ts';
import { Face } from '../relief.ts';
import { orient } from '../shape.ts';
import { lowest } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';

const [TILE, ID] = ['115_114', '0a00f976'];
const CREAM = paint('#ddd6c0');
const TILED = paint('#cfc7b0');
const MESH = paint('#34383b');
const JOINT = paint('#b5ad97');
const BAR = paint('#4d5255');
const TOP = paint('#b9b5a8', 'roof');

function corner(site: Site): void {
  const { mesh, details } = site;
  const ring = orient(site.city.outline(TILE, ID));
  const g = lowest(site, ring);
  ring.forEach((a, i) => {
    const f = new Face(mesh, a, ring[(i + 1) % ring.length]!);
    const w = f.length;
    f.flat(0, w, g, g + 4.4, -0.5, TILED);
    f.flat(0, w, g + 5.6, g + 8.9, -0.6, MESH);
    f.block(-0.2, w + 0.2, g + 4.4, g + 5.6, -0.6, 0.25, CREAM);
    f.block(-0.2, w + 0.2, g + 8.9, g + 9.6, -0.7, 0.35, CREAM);
    const bays = Math.max(1, Math.round(w / 8));
    for (let k = 0; k <= bays; k++) {
      const u = (k / bays) * w;
      f.block(u - 0.22, u + 0.22, g, g + 8.9, -0.55, 0.3, CREAM);
    }
    const near = f.on(details);
    for (let y = 0.55; y < 4.4; y += 0.55) near.flat(0, w, g + y, g + y + 0.03, -0.48, JOINT);
    for (let y = 5.9; y < 8.9; y += 0.3) near.flat(0, w, g + y, g + y + 0.05, -0.57, BAR);
    for (let u = 0.4; u < w; u += 0.5) near.flat(u, u + 0.05, g + 5.6, g + 8.9, -0.56, BAR);
  });
  mesh.floor(ring, g + 9.3, TOP);
}

export default {
  models: [{ name: 'Telok Ayer station, corner', tile: TILE, build: corner }],
  corrections: { [ID]: { hide: true, why: 'Modelled by hand' } },
} satisfies Landmark;
