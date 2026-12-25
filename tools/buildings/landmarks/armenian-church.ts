/** Armenian Church. */
import type { Landmark } from './index.ts';
import { steeple } from './kit.ts';

export default {
  models: [
    { name: 'Armenian Church', tile: '116_119', build: (site) => steeple(site, [92.5, 110], [0.89, 0.46], 5, 15, 27) },
  ],
} satisfies Landmark;
