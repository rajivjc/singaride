import type { Mesh } from 'three';
import type { AppModule } from '../../core/module.ts';
import { tileId } from '../../world/grid.ts';
import { glassMaterial } from './glass.ts';
import { PLANTS, bougainvillea, cordyline, plantMaterial } from './plants.ts';
import { Signs } from './signs.ts';

const DETAILS = 'transit-details';

/** Overhead bridges and station entrances. Tiles come from tools/transit. */
export default {
  id: 'transit',
  order: 160,
  layers: [
    { name: 'transit', radius: 700 },
    // Steps, posts, leaves and signs, too small to see from further off.
    { name: DETAILS, radius: 170 },
  ],
  init({ scene, materials, models, events }) {
    const glass = glassMaterial();
    materials.register('transit-glass', glass);
    const leaves = plantMaterial();
    Object.entries(PLANTS).forEach(([name, [count, flowers]], i) => {
      models.register(name, { parts: [{ geometry: bougainvillea(count, flowers, i + 3), material: leaves }] });
    });
    models.register('transit-plant-red', { parts: [{ geometry: cordyline(11), material: leaves }] });
    const signs = new Signs();
    scene.add(signs.group);
    events.on('tile-loaded', (tile) => {
      if (tile.layer === DETAILS) signs.add(tile);
      if (tile.layer !== 'transit') return;
      // Clear glass lets the sun through.
      for (const mesh of scene.getObjectByName(`transit/${tileId(tile.tx, tile.ty)}`)?.children ?? []) {
        if ((mesh as Mesh).material === glass) mesh.castShadow = false;
      }
    });
    events.on('tile-unloaded', ({ layer, tx, ty }) => {
      if (layer === DETAILS) signs.remove(tileId(tx, ty));
    });
  },
} satisfies AppModule;
