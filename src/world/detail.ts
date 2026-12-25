/**
 * Leaves out triangles that are too thin to see from where the camera is. Nearly half of a
 * detailed building is ledges, frames and window edges, which are less than a pixel wide a few
 * streets away. It also leaves out whatever lies outside the picture.
 *
 * When a tile loads, the triangles of a mesh are put in order once: in blocks that lie together, and
 * within each block from thick to thin. Of every block in view, only the first part is then drawn. All
 * those parts go to the graphics card in one call, so blocks don't cost what separate meshes would.
 */
import {
  DoubleSide, Matrix4, Vector2, Vector3, type BufferGeometry, type Camera, type Mesh, type OrthographicCamera, type PerspectiveCamera, type WebGLRenderer,
} from 'three';
import type { MeshBlock, MeshDetail } from './tilefile.ts';

/** In metres, from thick to thin. Every triangle is in the last one. */
const THICKNESSES = [1.2, 0.8, 0.6, 0.45, 0.33, 0.24, 0.17, 0.12, 0.085, 0.06, 0.04, 0] as const;

/** Meshes with fewer corners than this are always drawn whole. */
export const SMALLEST_MESH = 3 * 1000;

/** Blocks are halved until they have fewer triangles than this, or are smaller than this many metres. */
const BLOCK = { triangles: 2500, metres: 40 };

/** What counts as too thin, in pixels. */
export const tooThin = {
  picture: 0.3,
  /** Ripples blur the mirrored picture, and shadow edges are soft. */
  mirror: 2.5,
  shadow: 0.7,
};

/** Metres. Thinner things are left out of the mirrored picture however near they are, since ripples smear them away. */
const THINNEST_MIRRORED = 0.12;

/** Puts `index` in order: blocks that lie together, each from thick triangles to thin ones. */
export function sortIntoBlocks(position: Float32Array, index: Uint32Array | Uint16Array): MeshDetail {
  const triangles = index.length / 3;
  const thickness = new Uint8Array(triangles);
  const middle = [new Float32Array(triangles), new Float32Array(triangles)] as const;
  for (let t = 0; t < triangles; t++) {
    const [a, b, c] = [index[t * 3]! * 3, index[t * 3 + 1]! * 3, index[t * 3 + 2]! * 3];
    const [ux, uy, uz] = [position[b]! - position[a]!, position[b + 1]! - position[a + 1]!, position[b + 2]! - position[a + 2]!];
    const [vx, vy, vz] = [position[c]! - position[a]!, position[c + 1]! - position[a + 1]!, position[c + 2]! - position[a + 2]!];
    const longest = Math.max(Math.hypot(ux, uy, uz), Math.hypot(vx, vy, vz), Math.hypot(vx - ux, vy - uy, vz - uz));
    // Twice the area over the longest side is the height above that side.
    const height = longest ? Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / longest : 0;
    thickness[t] = THICKNESSES.findIndex((limit) => height >= limit);
    middle[0][t] = position[a]! + (ux + vx) / 3;
    middle[1][t] = position[a + 2]! + (uz + vz) / 3;
  }

  const old = index.slice();
  const blocks: MeshBlock[] = [];
  let at = 0;
  const finish = (members: Uint32Array): void => {
    const low: MeshBlock['low'] = [Infinity, Infinity, Infinity];
    const high: MeshBlock['high'] = [-Infinity, -Infinity, -Infinity];
    const start = at;
    const counts: number[] = [];
    for (let level = 0; level < THICKNESSES.length; level++) {
      for (const t of members) {
        if (thickness[t] !== level) continue;
        for (let k = 0; k < 3; k++) {
          const corner = old[t * 3 + k]!;
          index[at++] = corner;
          for (let axis = 0; axis < 3; axis++) {
            const v = position[corner * 3 + axis]!;
            if (v < low[axis]!) low[axis] = v;
            if (v > high[axis]!) high[axis] = v;
          }
        }
      }
      counts.push(at - start);
    }
    blocks.push({ start, counts, low, high });
  };
  const split = (members: Uint32Array): void => {
    const spans = middle.map((m) => {
      let [from, to] = [Infinity, -Infinity];
      for (const t of members) {
        from = Math.min(from, m[t]!);
        to = Math.max(to, m[t]!);
      }
      return { m, half: (from + to) / 2, size: to - from };
    });
    const { m, half, size } = spans[0]!.size > spans[1]!.size ? spans[0]! : spans[1]!;
    if (members.length < BLOCK.triangles || size < BLOCK.metres) {
      finish(members);
      return;
    }
    split(members.filter((t) => m[t]! < half));
    split(members.filter((t) => m[t]! >= half));
  };
  split(Uint32Array.from({ length: triangles }, (_, t) => t));
  return { blocks };
}

/** How much of a block to draw when anything thinner than `metres` can't be seen. */
export function countFor({ counts }: MeshBlock, metres: number): number {
  let i = 0;
  while (THICKNESSES[i]! > metres) i++;
  return counts[i]!;
}

const eye = new Vector3();
const matrix = new Matrix4();
const size = new Vector2();
/** Six planes, four numbers each. */
const planes = new Float64Array(24);

/** The sides of what a camera sees, as planes in the space of a mesh. */
function lookFrom(camera: Camera, mesh: Mesh): void {
  const e = matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld).elements;
  for (let p = 0; p < 6; p++) {
    const sign = p % 2 ? -1 : 1;
    for (let k = 0; k < 4; k++) planes[p * 4 + k] = e[k * 4 + 3]! + sign * e[k * 4 + (p >> 1)]!;
  }
}

function inView({ low, high }: MeshBlock): boolean {
  for (let p = 0; p < 24; p += 4) {
    const [a, b, c] = [planes[p]!, planes[p + 1]!, planes[p + 2]!];
    // The corner of the box furthest inside.
    if (a * (a > 0 ? high : low)[0] + b * (b > 0 ? high : low)[1] + c * (c > 0 ? high : low)[2] + planes[p + 3]! < 0) return false;
  }
  return true;
}

/** Parts of a mesh's index to draw: where each starts, and how long it is. */
export interface Parts {
  starts: number[];
  counts: number[];
}

/** Adds a part, or makes the last one longer if this follows straight on. */
export function addPart({ starts, counts }: Parts, start: number, count: number): void {
  if (!count) return;
  const last = starts.length - 1;
  if (last >= 0 && starts[last]! + counts[last]! === start) counts[last]! += count;
  else {
    starts.push(start);
    counts.push(count);
  }
}

/** Has a mesh draw only as much as shows, separately for each picture and shadow map. */
export function drawWhatShows(mesh: Mesh, { blocks }: MeshDetail): void {
  const parts: Parts = { starts: [], counts: [] };
  // For tools/speed: three.js itself only knows about the first part.
  mesh.userData.parts = parts;
  const heightOf = (renderer: WebGLRenderer): number =>
    renderer.getRenderTarget()?.viewport.w ?? renderer.getDrawingBufferSize(size).y;

  const choose = (camera: Camera, geometry: BufferGeometry, thinnest: (block: MeshBlock) => number): void => {
    parts.starts.length = parts.counts.length = 0;
    lookFrom(camera, mesh);
    for (const block of blocks) if (inView(block)) addPart(parts, block.start, countFor(block, thinnest(block)));
    geometry.setDrawRange(parts.starts[0] ?? 0, parts.counts[0] ?? 0);
  };
  /** three.js has just drawn the first part. Everything is still set up, so the others can follow in one call. */
  const drawOthers = (renderer: WebGLRenderer, geometry: BufferGeometry): void => {
    const others = parts.starts.length - 1;
    if (others < 1) return;
    const gl = renderer.getContext() as WebGL2RenderingContext;
    const bytes = geometry.index!.array.BYTES_PER_ELEMENT;
    const type = bytes === 4 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
    const multi = renderer.extensions.get('WEBGL_multi_draw') as WEBGL_multi_draw | null;
    if (multi) {
      const starts = Int32Array.from(parts.starts, (s) => s * bytes);
      multi.multiDrawElementsWEBGL(gl.TRIANGLES, Int32Array.from(parts.counts), 1, type, starts, 1, others);
    } else {
      for (let i = 1; i <= others; i++) gl.drawElements(gl.TRIANGLES, parts.counts[i]!, type, parts.starts[i]! * bytes);
    }
    for (let i = 1; i <= others; i++) renderer.info.render.triangles += parts.counts[i]! / 3;
  };

  mesh.onBeforeRender = (renderer, _scene, camera, geometry, material) => {
    if (material.transparent && material.side === DoubleSide && !material.forceSinglePass) {
      // three.js draws these twice before it calls back, so the other parts would miss a turn.
      parts.starts = [0];
      parts.counts = [geometry.index!.count];
      geometry.setDrawRange(0, Infinity);
      return;
    }
    const pixelsPerRadian = ((camera as PerspectiveCamera).projectionMatrix.elements[5]! * heightOf(renderer)) / 2;
    if (!(camera as PerspectiveCamera).isPerspectiveCamera) {
      // Drawn from above for look/openness.ts, where size doesn't depend on distance.
      choose(camera, geometry, () => 1 / pixelsPerRadian);
      return;
    }
    const mirrored = renderer.getRenderTarget() !== null;
    const perMetre = (mirrored ? tooThin.mirror : tooThin.picture) / pixelsPerRadian;
    eye.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(matrix.copy(mesh.matrixWorld).invert());
    choose(camera, geometry, ({ low, high }) => {
      // To the nearest point of the block.
      const away = Math.hypot(
        Math.max(low[0] - eye.x, 0, eye.x - high[0]), Math.max(low[1] - eye.y, 0, eye.y - high[1]),
        Math.max(low[2] - eye.z, 0, eye.z - high[2]),
      );
      return Math.max(away * perMetre, mirrored ? THINNEST_MIRRORED : 0);
    });
  };
  mesh.onAfterRender = (renderer, _scene, _camera, geometry) => drawOthers(renderer, geometry);
  mesh.onBeforeShadow = (renderer, _object, _camera, shadowCamera, geometry) => {
    const { top, bottom } = shadowCamera as OrthographicCamera;
    const thinnest = ((top - bottom) / heightOf(renderer)) * tooThin.shadow;
    choose(shadowCamera, geometry, () => thinnest);
  };
  mesh.onAfterShadow = (renderer, _object, _camera, _shadowCamera, geometry) => drawOthers(renderer, geometry);
}
