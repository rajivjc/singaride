/**
 * What the ground is made of at a point. The `surface` raster in a ground tile
 * stores these ids. See docs/interfaces.md, section 3.
 */
export interface Surface {
  id: number;
  name: string;
  /** Height above the height field, in metres. Meshes and riding both use it. */
  rise: number;
  rideable: boolean;
  /** 0 to 1, relative to dry asphalt. */
  grip: number;
  /** Rolling drag, relative to asphalt. */
  drag: number;
}

/**
 * "No ground here". Used where a road ramps down to an underpass, so that only
 * the deck below is ridden.
 */
export const HOLE = 9;

export const SURFACES: readonly Surface[] = [
  { id: 0, name: 'land', rise: 0, rideable: true, grip: 0.7, drag: 3 },
  { id: 1, name: 'grass', rise: 0, rideable: true, grip: 0.6, drag: 4 },
  { id: 2, name: 'road', rise: 0, rideable: true, grip: 1, drag: 1 },
  { id: 3, name: 'footpath', rise: 0.12, rideable: true, grip: 0.95, drag: 1.2 },
  { id: 4, name: 'cyclepath', rise: 0.12, rideable: true, grip: 1, drag: 1 },
  { id: 5, name: 'plaza', rise: 0.12, rideable: true, grip: 0.9, drag: 1.2 },
  { id: 6, name: 'water', rise: 0, rideable: false, grip: 0, drag: 10 },
  { id: 7, name: 'sand', rise: 0, rideable: true, grip: 0.4, drag: 8 },
  { id: 8, name: 'boardwalk', rise: 0.12, rideable: true, grip: 0.85, drag: 1.3 },
  { id: HOLE, name: 'none', rise: 0, rideable: false, grip: 0, drag: 0 },
];

export const surfaceId = (name: string): number => {
  const s = SURFACES.find((s) => s.name === name);
  if (!s) throw new Error(`Unknown surface "${name}"`);
  return s.id;
};
