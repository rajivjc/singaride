import { CanvasTexture, Color, MeshStandardMaterial, SRGBColorSpace } from 'three';
import type { AppModule } from '../../core/module.ts';
import { MURALS } from './list.ts';
import { paintMural } from './paint.ts';

/** Murals waiting to be painted. One a frame, so that riding into a lane never stutters. */
const waiting = new Map(MURALS.map((mural) => [mural.id, mural]));
const wet = new Set<string>();

/** The murals of Haji Lane and Tiong Bahru. The tiles come from tools/murals. */
export default {
  id: 'murals',
  order: 300,
  layers: [{ name: 'murals', radius: 320 }],
  init(app) {
    const anisotropy = Math.min(8, app.renderer.capabilities.getMaxAnisotropy());
    for (const { id, pixels } of MURALS) {
      const material = new MeshStandardMaterial({ name: id, color: new Color('#b9ad98'), roughness: 0.9 });
      app.materials.register(id, material);
      // The first time a mural is about to be seen, it joins the queue.
      material.onBeforeRender = () => {
        if (waiting.has(id)) wet.add(id);
      };
      material.userData.paint = () => {
        const map = new CanvasTexture(paintMural(id, pixels));
        map.colorSpace = SRGBColorSpace;
        map.anisotropy = anisotropy;
        material.map = map;
        // Real white paint reflects under 90% of the light.
        material.color.set('#e2e2e2');
        material.needsUpdate = true;
      };
    }
  },
  update(_dt, app) {
    const [id] = wet;
    if (!id) return;
    wet.delete(id);
    waiting.delete(id);
    (app.materials.get(id)!.userData.paint as () => void)();
  },
} satisfies AppModule;
