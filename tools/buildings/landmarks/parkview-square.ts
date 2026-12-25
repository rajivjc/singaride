/** Parkview Square. */
import type { Site } from '../generic.ts';
import { centroid, boundingBox, inset, rectangle } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';

/** Art Deco bronze and granite, as if from Gotham. */
function parkviewSquare(site: Site): void {
  const { mesh } = site;
  const ring = site.city.outline('119_122', '170ea130', 2);
  const y = groundAt(site, ...centroid(ring));
  const stone = paint('#8d6d58', 'grid', 'ochre', 44);
  const plain = paint('#7b5e4b');
  mesh.prism(ring, y, y + 14, paint('#7b5e4b', 'columns'), plain);
  mesh.prism(ring, y + 14, y + 104, stone, plain);
  mesh.prism(inset(ring, 3), y + 104, y + 120, stone, plain);
  mesh.prism(inset(ring, 6), y + 120, y + 130, paint('#7b5e4b', 'fins'), plain);
  const box = boundingBox(ring);
  for (const [u, v] of [[-1, -1], [-1, 1], [1, 1], [1, -1]] as const) {
    const x = box.cx + box.ux * box.along * 0.8 * u - box.uz * box.across * 0.72 * v;
    const z = box.cz + box.uz * box.along * 0.8 * u + box.ux * box.across * 0.72 * v;
    mesh.box(x, z, box.ux, box.uz, 4, 4, y + 104, y + 124, plain);
    mesh.pyramid(rectangle(x, z, box.ux, box.uz, 2, 2), y + 124, [x, y + 131, z], paint('#b08a4a', 'metal'));
  }
  mesh.pyramid(rectangle(box.cx, box.cz, box.ux, box.uz, box.along * 0.5, box.across * 0.5), y + 130, [box.cx, y + 144, box.cz], paint('#b08a4a', 'metal'));
}

export default {
  models: [
    { name: 'Parkview Square', tile: '119_122', build: parkviewSquare },
  ],
  corrections: {
    '170ea130': { hide: true, why: 'Parkview Square is modelled by hand' },
  },
} satisfies Landmark;
