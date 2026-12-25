/** Riverside dining shelters and canopies, which tools/river builds in place of these plain outlines. */
import type { Landmark } from './index.ts';

/** Small open-sided shelters along Boat Quay. tools/river reads this list too. */
export const SHELTERS = [
  '1d9cd962', '34827337', '34c9018d', '3d6016dd', '42a3d2fb', '4971a641', '4ecbc75b', '58f43008', '5e286adc', '6c24eeb7',
  '86bee086', '8d5f8506', 'ade6cf00', 'b6d4ec46', 'be00cc6b', 'bfb65def', 'dec9ebde', 'e338eaf9', 'f62d5dcd', 'fdcc7457',
  'c7c44269', 'cc9673ec', 'ceacbdb6', '5d11054e', '3e987476', '2f041584', 'f37b8654', '52abfac6', '9b312272', 'f92c6142',
  'fc1f9f77', 'aa6476e4', '153cbe19', 'ef7cf04f', '7e5551e5', 'b89f855a', '370b83bd', '97f60b29',
];

/** Clarke Quay's riverside pavilion, its kiosk, and the canopies over its streets. */
export const CLARKE_QUAY = { pavilion: 'a1542ada', kiosk: 'f7309d10', streets: 'e9d2adf6', roof: '5eeede99' } as const;

const why = 'Open-sided. Drawn by tools/river';

export default {
  corrections: Object.fromEntries([...SHELTERS, ...Object.values(CLARKE_QUAY)].map((id) => [id, { hide: true, why }])),
} satisfies Landmark;
