import type { AppModule } from '../../core/module.ts';
import { MODELS, STONES, makeModel, type Stone } from './models.ts';

/** Columns, balusters and other repeated ornament for the historic buildings around the Padang. */
export default {
  id: 'civic-district',
  // After `buildings`, whose wall material these models share.
  order: 10,
  init(app) {
    const material = app.materials.get('facade');
    if (!material) throw new Error('The Civic District needs the facade material from the buildings module');
    for (const name of MODELS) {
      for (const stone of Object.keys(STONES) as Stone[]) {
        app.models.register(`civic-${name}-${stone}`, { parts: [{ geometry: makeModel(name, stone), material }] });
      }
    }
  },
} satisfies AppModule;
