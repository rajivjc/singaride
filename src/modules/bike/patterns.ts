/** Fine surface textures drawn by the shader in material.ts. Order matters: files store the index. */
export const PATTERNS = ['plain', 'crochet', 'skin', 'leather', 'cloth', 'rubber', 'paint', 'brushed', 'headlamp', 'tail-lamp'] as const;
export type Pattern = (typeof PATTERNS)[number];
