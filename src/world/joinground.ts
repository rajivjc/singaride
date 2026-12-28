import type { TileMesh } from './tilefile.ts';

/** Ground surfaces that are drawn together. Every separate draw costs time, however few triangles are in it. */
export const GROUND = ['road', 'footpath', 'cyclepath', 'plaza', 'boardwalk', 'grass', 'land', 'sand', 'brick', 'greybrick'] as const;
export type GroundName = (typeof GROUND)[number];
/** The material that draws all of them. See look/ground.ts. */
export const JOINED = 'ground';

/** Puts a tile's ground surfaces into one mesh, and leaves the other meshes as they are. Normals have to be there. */
export function joinGround(meshes: TileMesh[]): TileMesh[] {
  const parts = meshes.filter((m) => m.normal && !m.color && !m.shadowOnly && (GROUND as readonly string[]).includes(m.material));
  if (parts.length < 2) return meshes;
  const corners = parts.reduce((n, m) => n + m.position.length / 3, 0);
  const position = new Float32Array(corners * 3);
  const normal = new Float32Array(corners * 3);
  // Whole numbers, but graphics cards want four bytes for each corner anyway.
  const kinds = new Float32Array(corners);
  const size = parts.reduce((n, m) => n + m.index.length, 0);
  const index = corners > 65535 ? new Uint32Array(size) : new Uint16Array(size);
  let corner = 0;
  let at = 0;
  for (const m of parts) {
    position.set(m.position, corner * 3);
    normal.set(m.normal!, corner * 3);
    kinds.fill(GROUND.indexOf(m.material as GroundName), corner, corner + m.position.length / 3);
    for (let i = 0; i < m.index.length; i++) index[at + i] = m.index[i]! + corner;
    corner += m.position.length / 3;
    at += m.index.length;
  }
  return [{ material: JOINED, position, normal, kinds, index }, ...meshes.filter((m) => !parts.includes(m))];
}
