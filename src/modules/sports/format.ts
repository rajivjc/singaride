/** What the flat parts of the sports centre are made of. Shared by the tile builder and the app, so add new ones at the end. */
export const KINDS = ['track', 'apron', 'pitch', 'runway', 'sand', 'court', 'coping', 'wall'] as const;
export type Kind = (typeof KINDS)[number];
