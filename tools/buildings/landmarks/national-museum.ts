/** National Museum. */
import type { Site } from '../generic.ts';
import { circle } from '../shape.ts';
import type { Landmark } from './index.ts';
import { WHITE, groundAt, paint } from './kit.ts';

function museumDome(site: Site): void {
  const { mesh } = site;
  const [x, z] = [271.7, 221.9];
  const y = groundAt(site, x, z);
  mesh.prism(circle(x, z, 7.6, 20), y + 10, y + 17, paint('#f4f1e8', 'colonial'), WHITE);
  mesh.prism(circle(x, z, 8.1, 20), y + 17, y + 17.8, WHITE, WHITE, true);
  mesh.turned(x, z, [[7.4, y + 17.8], [7.1, y + 20], [6, y + 22.6], [4, y + 24.6], [1.6, y + 25.7], [1.3, y + 25.8], [1.3, y + 28], [0, y + 29]], 24, paint('#8fa6a6', 'metal'), [14, 4]);
}

export default {
  models: [
    { name: 'National Museum', tile: '115_121', build: museumDome },
  ],
  corrections: {
    '13905bc1': { look: { kind: 'block', wall: 'colonial', street: null, colour: '#f4f1e8', roofColour: '#8d5540' }, why: 'National Museum' },
    '03f29d63': { hide: true, why: 'National Museum dome, modelled by hand' },
  },
} satisfies Landmark;
