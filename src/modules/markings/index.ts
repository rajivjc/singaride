import type { AppModule } from '../../core/module.ts';
import { groundNoise } from '../../look/noise.ts';
import { tileId } from '../../world/grid.ts';
import { markingMaterials } from './materials.ts';

/** Lines, arrows and words on the road, kerb stones, drains, and the marks of use. */
export default {
  id: 'markings',
  layers: [{ name: 'markings', radius: 420 }],
  init(app) {
    for (const material of markingMaterials(groundNoise())) app.materials.register(material.name, material);
    // Paint is too thin to cast a shadow, so it is kept out of the shadow maps.
    app.events.on('tile-loaded', ({ layer, tx, ty }) => {
      if (layer !== 'markings') return;
      for (const mesh of app.scene.getObjectByName(`markings/${tileId(tx, ty)}`)?.children ?? []) mesh.castShadow = false;
    });
  },
} satisfies AppModule;
