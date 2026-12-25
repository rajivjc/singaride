/**
 * What the river's things are made of. The tile builder in tools/river and the
 * app both read this list, so its order is part of the tile files: add new
 * kinds at the end, and run `npm run river` after a change.
 */
export const KINDS = [
  'paint', // painted iron or steel
  'granite', // blocks in courses, `size` metres tall
  'timber', // planks, `size` metres wide
  'fabric', // lets some sun through
  'tiles', // clay roof tiles
  'glow', // lamps
  'metal', // bare or stainless
  'plaster', // rendered or cast concrete
  'glass',
  'rubber',
] as const;

export type Kind = (typeof KINDS)[number];

export const kindId = (kind: Kind): number => KINDS.indexOf(kind);
