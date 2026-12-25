import { Matrix4, Vector4, type BufferAttribute, type Matrix4 as Matrix, type Mesh, type Vector3 } from 'three';

/** Part of a picture, from 0 to 1 each way. */
export interface Region {
  left: number;
  bottom: number;
  right: number;
  top: number;
}

/** Corners nearer than this are cut off, in metres. */
const NEAREST = 0.05;

const matrix = new Matrix4();
const horizon = new Vector4();

/**
 * Where in a picture some flat surfaces show, together with the horizon above them. `toPicture` takes a
 * place in the world to 0..1 across the picture. Null if they don't show at all.
 */
export function regionOf(surfaces: Iterable<Mesh>, toPicture: Matrix, eye: Vector3): Region | null {
  const region: Region = { left: Infinity, bottom: Infinity, right: -Infinity, top: -Infinity };
  const add = (x: number, y: number): void => {
    region.left = Math.min(region.left, x);
    region.right = Math.max(region.right, x);
    region.bottom = Math.min(region.bottom, y);
    region.top = Math.max(region.top, y);
  };
  // A corner is five numbers: across, up and depth in the picture, and where it is on the map.
  let shape: number[][] = [];
  /** Cuts off what is on the wrong side of a line. */
  const cut = (inside: (c: number[]) => number): void => {
    const out: number[][] = [];
    for (let i = 0; i < shape.length; i++) {
      const [a, b] = [shape[i]!, shape[(i + 1) % shape.length]!];
      const [da, db] = [inside(a), inside(b)];
      if (da >= 0) out.push(a);
      if (da >= 0 !== db >= 0) out.push(a.map((v, k) => v + ((b[k]! - v) * da) / (da - db)));
    }
    shape = out;
  };
  for (const { geometry, matrixWorld } of surfaces) {
    const position = geometry.getAttribute('position') as BufferAttribute;
    const { index } = geometry;
    const e = matrix.multiplyMatrices(toPicture, matrixWorld).elements;
    const [ox, oz] = [matrixWorld.elements[12]!, matrixWorld.elements[14]!];
    const corner = (i: number): number[] => {
      const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)];
      return [
        e[0]! * x + e[4]! * y + e[8]! * z + e[12]!, e[1]! * x + e[5]! * y + e[9]! * z + e[13]!,
        e[3]! * x + e[7]! * y + e[11]! * z + e[15]!, x + ox, z + oz,
      ];
    };
    const count = index?.count ?? position.count;
    for (let i = 0; i < count; i += 3) {
      shape = [0, 1, 2].map((k) => corner(index ? index.getX(i + k) : i + k));
      cut((c) => c[2]! - NEAREST);
      cut((c) => c[0]!);
      cut((c) => c[2]! - c[0]!);
      cut((c) => c[1]!);
      cut((c) => c[2]! - c[1]!);
      for (const [x, y, w, wx, wz] of shape as [number, number, number, number, number][]) {
        add(x / w, y / w);
        // The horizon in the same direction, where the streaks of lights begin.
        horizon.set(wx - eye.x, 0, wz - eye.z, 0).applyMatrix4(toPicture);
        if (horizon.w > 1e-6) add(horizon.x / horizon.w, horizon.y / horizon.w);
      }
    }
  }
  return region.left < region.right ? region : null;
}
