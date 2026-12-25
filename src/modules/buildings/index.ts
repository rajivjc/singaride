import { Color, Fog } from 'three';
import type { AppModule } from '../../core/module.ts';
import { drawFacades } from './art.ts';
import { createFacadeMaterial } from './material.ts';

/** Buildings and landmarks. The tiles come from tools/buildings. */
export default {
  id: 'buildings',
  layers: [
    { name: 'buildings', radius: 1300 },
    // Signs, plants, washing and air-conditioners, too small to see from further off.
    { name: 'building-details', radius: 260, farShadows: false },
  ],
  init(app) {
    const anisotropy = Math.min(8, app.renderer.capabilities.getMaxAnisotropy());
    const haze = app.scene.fog instanceof Fog ? app.scene.fog.color : new Color('#cfdfe3');
    app.materials.register('facade', createFacadeMaterial(drawFacades(anisotropy), haze));
  },
} satisfies AppModule;
