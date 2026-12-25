import { downloads } from '../core/download.ts';
import { Packs, type TileFiles } from './packs.ts';
import type { LayerIndex } from './tilefile.ts';

export const packs = new Packs('packs', downloads);

/** One file for each tile, as the tools make them. */
const single = (folder: string): TileFiles => ({
  index: async (layer) => (await downloads.json(`${folder}/${layer}/index.json`)) as LayerIndex,
  file: (layer, id, options) => downloads.file(`${folder}/${layer}/${id}.tile`, options),
  source: (layer, id) => ({ url: `${layer}/${id}` }),
});

/** The tiles in a folder of public/. The published app has the real map in packs. */
export const filesOf = (folder: string): TileFiles => (import.meta.env.PROD && folder === 'tiles' ? packs : single(folder));

/** The address of one tile's map picture, to call `free` on once it has been read. */
export async function mapPicture(folder: string, id: string): Promise<{ url: string; free(): void }> {
  if (!import.meta.env.PROD) return { url: `${folder}/${id}.png`, free: () => {} };
  const url = URL.createObjectURL(new Blob([await packs.file('map', id, { priority: 'last' })], { type: 'image/png' }));
  return { url, free: () => URL.revokeObjectURL(url) };
}
