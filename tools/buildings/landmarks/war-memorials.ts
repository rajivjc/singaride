/** Civilian War Memorial and the Cenotaph. */
import type { Site } from '../generic.ts';
import { boundingBox, rectangle, type P } from '../shape.ts';
import { solid } from './civic-district/solid.ts';
import type { Landmark } from './index.ts';
import { WHITE, groundAt, paint } from './kit.ts';

const GREY_STONE = paint('#d3cdbf');
/** Four white pillars, known as the chopsticks. */
function civilianMemorial(site: Site): void {
  const { mesh, blockers } = site;
  const ring = site.city.outline('118_119', '06800cfb');
  const box = boundingBox(ring);
  const y = groundAt(site, box.cx, box.cz);
  mesh.prism(ring, y, y + 1, GREY_STONE);
  // Footpaths are mapped across the base.
  solid(site, ring, [box.ux, box.uz], y - 1, y + 1);
  for (const [u, v] of [[-1, -1], [-1, 1], [1, 1], [1, -1]] as const) {
    const at = (k: number): P => [box.cx + (box.ux * u - box.uz * v) * k, box.cz + (box.uz * u + box.ux * v) * k];
    const square = (k: number, half: number): P[] => rectangle(...at(k), box.ux, box.uz, half, half);
    mesh.loft(square(2.9, 1.5), y + 1, square(2.05, 0.75), y + 67, WHITE);
    mesh.floor(square(2.05, 0.75), y + 67, WHITE);
    blockers.circles.push([...at(2.9), 1.8, y, y + 60]);
  }
}

function cenotaph(site: Site): void {
  const { mesh, blockers } = site;
  const [x, z] = [93.7, 241.1];
  const [ux, uz] = [0.87, 0.5];
  const y = groundAt(site, x, z);
  const granite = paint('#cbc7bd');
  for (const [i, w] of [11, 9.6, 8.2, 6.8].entries()) mesh.box(x, z, ux, uz, w * 0.8, w, y + i * 0.35, y + (i + 1) * 0.35, granite);
  mesh.box(x, z, ux, uz, 3.2, 4.4, y + 1.4, y + 5, granite);
  mesh.loft(rectangle(x, z, ux, uz, 1.25, 1.8), y + 5, rectangle(x, z, ux, uz, 1, 1.5), y + 16, granite);
  mesh.box(x, z, ux, uz, 2.5, 3.6, y + 16, y + 17, granite, granite, true);
  mesh.box(x, z, ux, uz, 1.6, 2.4, y + 17, y + 18, granite);
  blockers.circles.push([x, z, 5, y, y + 18]);
}

export default {
  models: [
    { name: 'Civilian War Memorial', tile: '118_119', build: civilianMemorial },
    { name: 'The Cenotaph', tile: '118_118', build: cenotaph },
  ],
  corrections: {
    '06800cfb': { hide: true, why: 'Civilian War Memorial is modelled by hand' },
  },
} satisfies Landmark;
