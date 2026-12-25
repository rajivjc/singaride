import { DoubleSide, MeshLambertMaterial } from 'three';
import type { AppModule } from '../../core/module.ts';

/** Roads, paths, water, green areas and bridges. */
export default {
  id: 'ground',
  layers: [{ name: 'ground', radius: 700 }],
  init(app) {
    app.materials.register('kerb', new MeshLambertMaterial({ name: 'kerb', color: '#cfccc3' }));
    // Rails are flat strips, so they need both sides.
    app.materials.register('railing', new MeshLambertMaterial({ name: 'railing', color: '#8f9698', side: DoubleSide }));
  },
} satisfies AppModule;
