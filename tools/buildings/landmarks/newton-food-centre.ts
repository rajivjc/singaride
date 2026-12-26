/** Newton Food Centre. The builder is in tools/hawker. */
import { newton } from '../../hawker/newton.ts';
import type { Landmark } from './index.ts';

export default {
  models: [{ name: 'Newton Food Centre', tile: '112_127', build: newton }],
  corrections: {
    f9d46d35: { hide: true, why: 'the food centre is modelled by hand' },
    '9a3589b2': { height: 3.4, why: 'A low store beside Newton Food Centre' },
  },
} satisfies Landmark;
