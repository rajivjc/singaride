import { DirectionalLight, type Object3D } from 'three';
import type { AppModule } from '../../core/module.ts';
import { tileId } from '../../world/grid.ts';
import { ARCHING_NAME, KINDS } from './catalogue.ts';
import { Forest } from './forest.ts';
import { createPlantMaterial, type PlantMaterial } from './material.ts';
import { growModels } from './species.ts';
import { workshop } from '../../workshop/index.ts';

const LAYER = 'trees';
let forest: Forest | null = null;
let plants: PlantMaterial | null = null;
let sunlight: DirectionalLight | undefined;

const isSun = (o: Object3D): o is DirectionalLight => o instanceof DirectionalLight;

/** Trees, palms and shrubs. */
export default {
  id: LAYER,
  order: 150,
  layers: [{ name: LAYER, radius: 900 }],
  async init({ scene, models, materials, events, renderer, quality }) {
    plants = createPlantMaterial(renderer.toneMapping);
    // Other modules' plants can share it.
    materials.register('plants', plants.material);
    sunlight = scene.children.find(isSun);
    const trees = new Forest(growModels, plants.material);
    forest = trees;
    scene.add(trees.group);
    const { rider } = plants;
    const suit = (): void => {
      rider.value.z = quality.pick({ low: 0.45, medium: 0.7, high: 1 });
      trees.simplify(rider.value.z);
    };
    quality.onChange(suit);
    suit();
    // The forest draws these itself, to use simpler models far away and one draw
    // for each. An empty model keeps the app from drawing them a second time.
    for (const { name } of Object.values(KINDS)) {
      for (const model of [name, name + ARCHING_NAME]) models.register(model, { parts: [] });
    }
    events.on('tile-loaded', (tile) => {
      if (tile.layer === LAYER) trees.add(tileId(tile.tx, tile.ty), tile);
    });
    events.on('tile-unloaded', ({ layer, tx, ty }) => {
      if (layer === LAYER) trees.remove(tileId(tx, ty));
    });
    plants.fill(await workshop.get('leaves'));
  },
  update(dt, { rider, camera }) {
    if (plants) {
      plants.time.value += dt;
      plants.rider.value.setX(rider.position.x).setY(rider.position.z);
      if (sunlight) plants.sun.value.subVectors(sunlight.position, sunlight.target.position).normalize();
    }
    forest?.update(rider.position.x, rider.position.z, camera);
  },
} satisfies AppModule;
