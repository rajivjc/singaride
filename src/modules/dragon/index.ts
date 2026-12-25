import { BufferAttribute, BufferGeometry, Group, Mesh } from 'three';
import type { AppModule } from '../../core/module.ts';
import { tileOrigin } from '../../world/grid.ts';
import { NO_FAR_SHADOW } from '../../world/build.ts';
import { drawSolid, drawSteel, type Detail } from './model.ts';
import type { Lines } from './pen.ts';
import { createDragonMaterial } from './surface.ts';

const LAYER = 'dragon';
/** Metres from the rider at which the next version of the steel takes over. */
const STEPS: [Detail, number][] = [['near', 32], ['middle', 85], ['far', Infinity]];
/** It has to come this much nearer again to change back, so that it doesn't flip to and fro. */
const SLACK = 3;

let playground: { group: Group; steel: Map<Detail, Mesh>; x: number; z: number } | null = null;

function shape(lines: Lines): BufferGeometry {
  const g = new BufferGeometry();
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['kind', 1]] as const) g.setAttribute(name, new BufferAttribute(lines[name], size));
  g.setIndex(new BufferAttribute(lines.index, 1));
  g.computeBoundingSphere();
  return g;
}

/**
 * The dragon playground at Toa Payoh Lorong 6. The tile from tools/dragon says where
 * it stands and what stops the bike. The model is drawn here, so there is nothing to download.
 */
export default {
  id: 'dragon',
  layers: [{ name: LAYER, radius: 700 }],
  init(app) {
    const material = createDragonMaterial();
    app.events.on('tile-loaded', (tile) => {
      if (tile.layer !== LAYER || !tile.data) return;
      const { x, y, z, turn } = tile.data as { x: number; y: number; z: number; turn: number };
      const origin = tileOrigin(tile.tx, tile.ty);
      const group = new Group();
      group.name = 'dragon playground';
      group.position.set(origin.x + x, y, origin.z + z);
      group.rotation.y = -turn;
      const mesh = (lines: Lines): Mesh => {
        const m = new Mesh(shape(lines), material);
        m.castShadow = m.receiveShadow = true;
        group.add(m);
        return m;
      };
      mesh(drawSolid());
      const steel = new Map(STEPS.map(([detail]) => {
        const m = mesh(drawSteel(detail));
        if (detail !== 'far') m.layers.set(NO_FAR_SHADOW);
        m.visible = false;
        return [detail, m];
      }));
      group.updateMatrixWorld(true);
      group.traverse((o) => {
        o.matrixAutoUpdate = false;
        o.matrixWorldAutoUpdate = false;
      });
      app.scene.add(group);
      playground = { group, steel, x: group.position.x, z: group.position.z };
    });
    app.events.on('tile-unloaded', ({ layer }) => {
      if (layer !== LAYER || !playground) return;
      for (const child of playground.group.children) (child as Mesh).geometry.dispose();
      playground.group.removeFromParent();
      playground = null;
    });
  },
  update(_, app) {
    if (!playground) return;
    const { steel, x, z } = playground;
    const away = Math.hypot(app.camera.position.x - x, app.camera.position.z - z);
    const scale = app.quality.pick({ low: 0.5, medium: 0.8, high: 1 });
    const wanted = STEPS.find(([detail, limit]) => away < limit * scale + (steel.get(detail)!.visible ? SLACK : 0))![0];
    for (const [detail, mesh] of steel) mesh.visible = detail === wanted;
  },
} satisfies AppModule;
