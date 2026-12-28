/**
 * Everything a tile needs before it can go into the scene that three.js is not
 * needed for. It runs in a worker, so that a tile arriving does not hold up a frame.
 */
import { raise } from './hills.ts';
import { joinGround } from './joinground.ts';
import { splitPools } from './pools.ts';
import { SMALLEST_MESH, sortIntoBlocks } from './detail.ts';
import { unpackTile, type Tile, type TileMesh } from './tilefile.ts';

/** Smooth normals, the same as three.js works out: large triangles count for more. */
export function normalsOf(position: Float32Array, index: ArrayLike<number>): Float32Array<ArrayBuffer> {
  const normal = new Float32Array(position.length);
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i]! * 3, index[i + 1]! * 3, index[i + 2]! * 3];
    const [bx, by, bz] = [position[b]!, position[b + 1]!, position[b + 2]!];
    const [ux, uy, uz] = [position[c]! - bx, position[c + 1]! - by, position[c + 2]! - bz];
    const [vx, vy, vz] = [position[a]! - bx, position[a + 1]! - by, position[a + 2]! - bz];
    const [nx, ny, nz] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    for (const corner of [a, b, c]) {
      normal[corner]! += nx;
      normal[corner + 1]! += ny;
      normal[corner + 2]! += nz;
    }
  }
  for (let i = 0; i < normal.length; i += 3) {
    const length = Math.hypot(normal[i]!, normal[i + 1]!, normal[i + 2]!) || 1;
    normal[i]! /= length;
    normal[i + 1]! /= length;
    normal[i + 2]! /= length;
  }
  return normal;
}

/** Rounds normals to steps of 1/127, less than half a degree. The fourth number is never used: graphics cards want steps of 4 bytes. */
export function facingOf(normal: Float32Array): Int8Array<ArrayBuffer> {
  const facing = new Int8Array((normal.length / 3) * 4);
  for (let from = 0, to = 0; from < normal.length; from += 3, to += 4) {
    facing[to] = Math.round(normal[from]! * 127);
    facing[to + 1] = Math.round(normal[from + 1]! * 127);
    facing[to + 2] = Math.round(normal[from + 2]! * 127);
  }
  return facing;
}

/** x, y, z and radius of a ball around every corner. */
export function boundsOf(position: Float32Array): [number, number, number, number] {
  const low = [Infinity, Infinity, Infinity];
  const high = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < position.length; i++) {
    const v = position[i]!;
    if (v < low[i % 3]!) low[i % 3] = v;
    if (v > high[i % 3]!) high[i % 3] = v;
  }
  const [x, y, z] = position.length ? low.map((v, k) => (v + high[k]!) / 2) as [number, number, number] : [0, 0, 0];
  let far = 0;
  for (let i = 0; i < position.length; i += 3) {
    far = Math.max(far, (position[i]! - x) ** 2 + (position[i + 1]! - y) ** 2 + (position[i + 2]! - z) ** 2);
  }
  return [x, y, z, Math.sqrt(far)];
}

function finish(mesh: TileMesh): void {
  if (!mesh.shadowOnly) mesh.normal ??= normalsOf(mesh.position, mesh.index);
  mesh.bounds = boundsOf(mesh.position);
  if (mesh.index.length >= SMALLEST_MESH) mesh.detail = sortIntoBlocks(mesh.position, mesh.index);
}

/** Reads a .tile file and gets it ready to draw. */
export async function prepareTile(file: ArrayBuffer): Promise<Tile> {
  const tile = await raise(await unpackTile(file));
  tile.meshes = tile.meshes?.flatMap((m) => (m.material === 'water' ? splitPools(m) : [m]));
  tile.meshes?.forEach(finish);
  if (tile.layer === 'ground' && tile.meshes) {
    tile.meshes = joinGround(tile.meshes);
    const [ground] = tile.meshes;
    if (ground?.kinds) ground.bounds = boundsOf(ground.position);
  }
  for (const mesh of tile.meshes ?? []) {
    if (!mesh.normal) continue;
    mesh.facing = facingOf(mesh.normal);
    delete mesh.normal;
  }
  return tile;
}

/** The memory behind a tile's arrays, each piece once, so that it can be handed over instead of copied. */
export function buffersOf(value: unknown, found = new Set<ArrayBuffer>()): Set<ArrayBuffer> {
  if (ArrayBuffer.isView(value)) found.add(value.buffer as ArrayBuffer);
  else if (typeof value === 'object' && value !== null) for (const v of Object.values(value)) buffersOf(v, found);
  return found;
}
