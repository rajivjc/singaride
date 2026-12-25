import type { AppModule, Model } from '../../core/module.ts';
import { growModels } from '../trees/species.ts';
import { createPaving } from './paving.ts';

/**
 * The walk around Marina Bay: paving, railings, lights, seats and planters.
 * Tiles come from tools/promenade. Everything but the paving is in the river's material.
 */
export default {
  id: 'promenade',
  layers: [
    // Railings, walls and seats, in view across the bay. Too low to matter in the widest shadow map.
    { name: 'promenade', radius: 900, farShadows: false },
    // Paving, leaves, wires and slats.
    { name: 'promenade-details', radius: 180, farShadows: false },
  ],
  init({ materials, models }) {
    materials.register('promenade-paving', createPaving());
    // Bushes in planters are the trees module's own, at a smaller size. Its material is registered later, so they are made when first needed.
    for (const kind of ['shrub', 'bougainvillea'] as const) {
      let parts: Model['parts'] | undefined;
      models.register(`promenade-${kind}`, {
        get parts() {
          const material = materials.get('plants');
          return parts ??= material ? [{ geometry: growModels(kind)[0]!, material }] : [];
        },
      });
    }
  },
} satisfies AppModule;
