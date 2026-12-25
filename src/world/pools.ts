import type { TileMesh } from './tilefile.ts';

/** Metres. Pieces of water nearer than this to each other mostly show together, and share a draw. */
const APART = 60;

/**
 * Makes a mesh of its own out of each piece of water that lies well away from the others. The graphics card says which
 * meshes are in sight, and the reflection is drawn as wide as those reach: see look/water.ts. A pond
 * behind the houses would otherwise count as in sight whenever the river in the same tile is.
 * Water at another height is always a mesh of its own, because the reflection is drawn for one height.
 */
export function splitPools(mesh: TileMesh): TileMesh[] {
  const { position, index, normal } = mesh;
  const parent = Array.from({ length: position.length / 3 }, (_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]!]!;
    return i;
  };
  // Corners in the same place belong together, even if they are listed twice.
  const places = new Map<string, number>();
  for (let i = 0; i < parent.length; i++) {
    const place = `${Math.round(position[i * 3]! * 100)},${Math.round(position[i * 3 + 2]! * 100)}`;
    const first = places.get(place);
    if (first === undefined) places.set(place, i);
    else parent[i] = first;
  }
  for (let i = 0; i < index.length; i += 3) {
    parent[find(index[i + 1]!)] = find(index[i]!);
    parent[find(index[i + 2]!)] = find(index[i]!);
  }
  const level = (shore: readonly number[]): number => position[shore[0]! * 3 + 1]!;
  const near = (a: readonly number[], b: readonly number[]): boolean => Math.abs(level(a) - level(b)) < 0.1 && a.some((i) => b.some((j) =>
    Math.hypot(position[i * 3]! - position[j * 3]!, position[i * 3 + 2]! - position[j * 3 + 2]!) < APART));
  const shores = new Map<number, number[]>();
  for (const corner of new Set(index)) {
    const root = find(corner);
    const shore = shores.get(root) ?? [];
    shores.set(root, shore);
    shore.push(corner);
  }
  const roots = [...shores.keys()];
  roots.forEach((a, i) => {
    for (const b of roots.slice(0, i)) if (find(a) !== find(b) && near(shores.get(a)!, shores.get(b)!)) parent[find(a)] = find(b);
  });
  const pieces = new Map<number, number[]>();
  for (let i = 0; i < index.length; i += 3) {
    const root = find(index[i]!);
    const piece = pieces.get(root) ?? [];
    pieces.set(root, piece);
    piece.push(index[i]!, index[i + 1]!, index[i + 2]!);
  }
  if (pieces.size < 2) return [mesh];
  return [...pieces.values()].map((corners) => {
    const used = [...new Set(corners)];
    const to = new Map(used.map((corner, i) => [corner, i]));
    const pick = (from: Float32Array): Float32Array<ArrayBuffer> => Float32Array.from(used.flatMap((c) => [from[c * 3]!, from[c * 3 + 1]!, from[c * 3 + 2]!]));
    return { material: mesh.material, position: pick(position), index: Uint16Array.from(corners, (c) => to.get(c)!), ...(normal && { normal: pick(normal) }) };
  });
}
