import type { AppModule } from '../../core/module.ts';
import { tileId, tileOrigin } from '../../world/grid.ts';
import { BERTHS, crafts, trips } from './bay.ts';
import { Fleet, type MovingBoat } from './fleet.ts';
import { Furniture } from './furniture.ts';
import { createRiverMaterial } from './material.ts';
import { MODELS } from './models.ts';

const DETAILS = 'river-details';
/** The model that the river's tiles use for a boat tied up along a quay. */
const TIED = 'quay-bumboat';
let furniture: Furniture | null = null;
let fleet: Fleet | null = null;

/**
 * Boats under way on the river and the bay, moved once a frame. The list and its objects stay the same.
 * Kinds are 'bumboat', 'cruiser', 'launch' and 'sweeper', and without an engine 'dragon', 'red-kayak' and 'yellow-kayak'.
 */
export const boats = (): readonly MovingBoat[] => fleet?.moving ?? [];

/**
 * The Singapore River: its bridges, quay walls, riverside dining and boats, and the
 * boats of Marina Bay. Tiles come from tools/river.
 */
export default {
  id: 'river',
  // After the opening flight has moved the camera, for the boats.
  order: 260,
  layers: [
    { name: 'river', radius: 1000 },
    // Balusters, rivets and tableware, too small to see from further off.
    { name: DETAILS, radius: 160 },
  ],
  init({ scene, materials, models, events }) {
    const material = createRiverMaterial();
    materials.register('river', material);
    // Drawn by Fleet and Furniture, with simpler shapes far away. Empty models keep the app from drawing them too.
    for (const name of [TIED, ...Object.keys(MODELS)]) models.register(name, { parts: [] });
    const tables = new Furniture(material);
    furniture = tables;
    const afloat = new Fleet(material, crafts(), trips(), BERTHS);
    fleet = afloat;
    scene.add(tables.group, afloat.group);
    events.on('tile-loaded', (tile) => {
      if (tile.layer === DETAILS) tables.add(tile);
      if (tile.layer !== 'river') return;
      const o = tileOrigin(tile.tx, tile.ty);
      afloat.tie(tileId(tile.tx, tile.ty), (tile.instances ?? []).filter((i) => i.model === TIED).flatMap(({ transform: t }) =>
        Array.from({ length: t.length / 5 }, (_, i) => ({ x: t[i * 5]! + o.x, z: t[i * 5 + 2]! + o.z, yaw: t[i * 5 + 3]! }))));
    });
    events.on('tile-unloaded', ({ layer, tx, ty }) => {
      if (layer === DETAILS) tables.remove(tileId(tx, ty));
      if (layer === 'river') afloat.untie(tileId(tx, ty));
    });
  },
  update(dt, { rider, camera }) {
    furniture?.update(rider.position.x, rider.position.z);
    // The camera is far from the rider during the opening flight.
    fleet?.update(dt, camera);
  },
} satisfies AppModule;
