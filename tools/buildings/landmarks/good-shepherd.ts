/** Cathedral of the Good Shepherd. */
import type { Landmark } from './index.ts';
import { steeple } from './kit.ts';

export default {
  models: [
    { name: 'Cathedral of the Good Shepherd', tile: '117_120', build: (site) => steeple(site, [17, 20.5], [0.8, 0.6], 6, 17, 34) },
  ],
} satisfies Landmark;
