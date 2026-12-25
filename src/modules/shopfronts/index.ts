import { littleMemory } from '../../core/device.ts';
import { downloads } from '../../core/download.ts';
import { loading } from '../../core/loading.ts';
import type { Mesh, Object3D } from 'three';
import { parseTileId, tileId, tileOrigin } from '../../world/grid.ts';
import type { AppModule } from '../../core/module.ts';
import type { TiledWorld } from '../../world/world.ts';
import { createShopMaterial } from './material.ts';
import { AS_PAINTED, SlowUpload, preview } from './upload.ts';

const PICTURE = 'shopfronts/art.webp';
const GOODS = 'shop-goods';
/** Tables and crates further away than this are left out. */
const GOODS_REACH = 85;

/** Tiles of goods that are loaded, and the blocks in each once they are in the scene. */
const loaded = new Map<string, readonly Mesh[] | null>();
let wait = 0;
let upload: SlowUpload | null = null;
let showSigns: ReturnType<typeof createShopMaterial>['show'];

/** Shops at street level. The tiles come from tools/shopfronts, by way of tools/buildings. */
export default {
  id: 'shopfronts',
  layers: [
    // Shop windows, awnings and signs. From further off, the buildings' own pattern stands in.
    { name: 'shopfronts', radius: 210, farShadows: false },
    // Tables, stools, crates and menus.
    { name: GOODS, radius: GOODS_REACH, farShadows: false },
  ],
  credits: [{
    text: 'Shop signs lettered in Noto, Ma Shan Zheng, Baloo Thambi 2, Oswald, Alfa Slab One, Playfair Display and Josefin Sans',
    url: 'https://fonts.google.com',
    licence: 'SIL OFL 1.1',
  }],
  init(app) {
    app.events.on('tile-loaded', ({ layer, tx, ty }) => { if (layer === GOODS) loaded.set(tileId(tx, ty), null); });
    app.events.on('tile-unloaded', ({ layer, tx, ty }) => { if (layer === GOODS) loaded.delete(tileId(tx, ty)); });
    const { material, show } = createShopMaterial();
    showSigns = show;
    app.materials.register('shopfront', material);
    // Fetched once the ride has started, so that it doesn't slow the start. Until it is here, signs are plain boards, then blurred for about a second.
    const load = async (): Promise<void> => {
      const file = new Blob([await downloads.file(PICTURE, { priority: 'low' })], { type: 'image/webp' });
      const picture = await createImageBitmap(file, {
        ...AS_PAINTED,
        // Its smaller sizes are made from it, so far signs look the same.
        ...(littleMemory() ? { resizeWidth: 2048, resizeHeight: 2048, resizeQuality: 'high' } : {}),
      });
      show(await preview(picture));
      upload = new SlowUpload(picture, Math.min(8, app.renderer.capabilities.getMaxAnisotropy()));
    };
    const stop = app.events.on('spawn', () => {
      stop();
      // Someone who opens a link to a street of shops sees it with its signs.
      const seen = (app.world as TiledWorld).streamer.inFirst('shopfronts') ? loading.hold() : null;
      load().catch((error: unknown) => console.error('Shop signs could not be loaded:', error)).finally(() => seen?.());
    });
  },
  update(dt, app) {
    if (upload) {
      try {
        const texture = upload.step(app.renderer);
        if (texture) {
          showSigns(texture);
          upload = null;
        }
      } catch (error) {
        console.error('Shop signs could not be loaded:', error);
        upload = null;
      }
    }
    wait -= dt;
    if (wait > 0) return;
    wait = 0.2;
    const { x, z } = app.rider.position;
    for (const [id, known] of loaded) {
      let blocks = known;
      if (!blocks) {
        const tile: Object3D | undefined = app.scene.getObjectByName(`${GOODS}/${id}`);
        if (!tile) continue;
        blocks = tile.children as Mesh[];
        loaded.set(id, blocks);
      }
      const o = tileOrigin(parseTileId(id).tx, parseTileId(id).ty);
      for (const block of blocks) {
        const { center, radius } = block.geometry.boundingSphere!;
        block.visible = Math.hypot(center.x + o.x - x, center.z + o.z - z) < radius + GOODS_REACH;
      }
    }
  },
} satisfies AppModule;
