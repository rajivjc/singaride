/**
 * The Flyer, the Helix Bridge and the F1 pits have moving parts, glass to look
 * through and their own detail levels, so src/modules/flyer-helix draws them.
 * This file only takes their mapped outlines away.
 */
import type { Landmark } from './index.ts';

const why = 'Drawn by src/modules/flyer-helix';

export default {
  corrections: {
    '0d5501ed': { hide: true, why },
    '11c8bbfb': { hide: true, why },
    '464d73b9': { hide: true, why },
    '596b496f': { hide: true, why },
    a00c1ddc: { hide: true, why },
    acb0cc44: { hide: true, why },
  },
} satisfies Landmark;
