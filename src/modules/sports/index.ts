import type { AppModule } from '../../core/module.ts';
import { groundNoise } from '../../look/noise.ts';
import { tileId } from '../../world/grid.ts';
import { createGround, createPool } from './materials.ts';

let clock: { value: number };

/**
 * The flat parts of Toa Payoh's sports centre: running track, pitch and swimming pools. Tiles come
 * from tools/sports, and the buildings from tools/buildings/landmarks/toa-payoh-*.ts.
 */
export default {
  id: 'sports',
  layers: [{ name: 'sports', radius: 700, farShadows: false }],
  init(app) {
    const noise = groundNoise();
    const { material, time } = createPool(noise);
    clock = time;
    app.materials.register('sports-ground', createGround(noise));
    app.materials.register('sports-pool', material);
    // All of it is flat, so none of it casts a shadow.
    app.events.on('tile-loaded', ({ layer, tx, ty }) => {
      if (layer !== 'sports') return;
      for (const mesh of app.scene.getObjectByName(`sports/${tileId(tx, ty)}`)?.children ?? []) mesh.castShadow = false;
    });
  },
  update(dt) {
    clock.value = (clock.value + dt) % 3600;
  },
} satisfies AppModule;
