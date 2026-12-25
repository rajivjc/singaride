/**
 * Flower Dome and Cloud Forest at Gardens by the Bay. src/modules/gardens draws them,
 * because their glass can be seen through and riders can go inside. This file only
 * takes away the mapped outlines.
 */
import type { Landmark } from './index.ts';

export default {
  corrections: {
    '5ca07638': { hide: true, why: 'Flower Dome is drawn by the gardens module' },
    '743d4fab': { hide: true, why: 'Cloud Forest is drawn by the gardens module' },
  },
} satisfies Landmark;
