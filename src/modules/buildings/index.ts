import { Color, Fog } from 'three';
import type { AppModule } from '../../core/module.ts';
import { createFacadeTexture } from './art.ts';
import { createFacadeMaterial } from './material.ts';
import { workshop } from '../../workshop/index.ts';

/** Buildings and landmarks. The tiles come from tools/buildings. */
export default {
  id: 'buildings',
  layers: [
    { name: 'buildings', radius: 1300 },
    // Signs, plants, washing and air-conditioners, too small to see from further off.
    { name: 'building-details', radius: 260, farShadows: false },
  ],
  async init(app) {
    const anisotropy = Math.min(8, app.renderer.capabilities.getMaxAnisotropy());
    const haze = app.scene.fog instanceof Fog ? app.scene.fog.color : new Color('#cfdfe3');
    const pictures = createFacadeTexture(anisotropy);
    app.materials.register('facade', createFacadeMaterial(pictures.texture, haze));
    pictures.fill(await workshop.get('facades'));
  },
} satisfies AppModule;
