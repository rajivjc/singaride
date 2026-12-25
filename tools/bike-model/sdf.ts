/**
 * Sculpting with distance functions: a shape is a function giving the distance
 * from any point to its surface, negative inside. Shapes blend into each other
 * smoothly, which is what skin, cloth and moulded parts need.
 */
export type Sdf = (x: number, y: number, z: number) => number;
export type P3 = readonly [number, number, number];

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smoothstep = (lo: number, hi: number, v: number): number => {
  const t = clamp((v - lo) / (hi - lo), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Union that rounds the crease over about `k` metres. */
export const smin = (a: number, b: number, k: number): number => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - (h * h * k) / 4;
};
export const smax = (a: number, b: number, k: number): number => -smin(-a, -b, k);

export const sphere = (c: P3, r: number): Sdf => (x, y, z) => Math.hypot(x - c[0], y - c[1], z - c[2]) - r;

/** A capsule whose radius changes from one end to the other. */
export function cone(a: P3, b: P3, ra: number, rb: number): Sdf {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const dz = b[2] - a[2];
  const lengthSq = dx * dx + dy * dy + dz * dz;
  return (x, y, z) => {
    const px = x - a[0];
    const py = y - a[1];
    const pz = z - a[2];
    const t = clamp((px * dx + py * dy + pz * dz) / lengthSq, 0, 1);
    return Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - (ra + (rb - ra) * t);
  };
}

/** Good enough near the surface, which is all the mesher uses. */
export const ellipsoid = (c: P3, r: P3): Sdf => (x, y, z) => {
  const px = x - c[0];
  const py = y - c[1];
  const pz = z - c[2];
  const k0 = Math.hypot(px / r[0], py / r[1], pz / r[2]);
  const k1 = Math.hypot(px / r[0] ** 2, py / r[1] ** 2, pz / r[2] ** 2);
  return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
};

export const box = (c: P3, half: P3, round = 0): Sdf => (x, y, z) => {
  const qx = Math.abs(x - c[0]) - half[0] + round;
  const qy = Math.abs(y - c[1]) - half[1] + round;
  const qz = Math.abs(z - c[2]) - half[2] + round;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0) - round;
};

/** Everything on the side the normal points away from. */
export function halfSpace(point: P3, normal: P3): Sdf {
  const n = Math.hypot(...normal);
  const nx = normal[0] / n;
  const ny = normal[1] / n;
  const nz = normal[2] / n;
  const d = point[0] * nx + point[1] * ny + point[2] * nz;
  return (x, y, z) => x * nx + y * ny + z * nz - d;
}

export const union = (k: number, ...shapes: Sdf[]): Sdf => (x, y, z) => {
  let d = Infinity;
  for (let i = 0; i < shapes.length; i++) d = i === 0 ? shapes[0]!(x, y, z) : smin(d, shapes[i]!(x, y, z), k);
  return d;
};
export const cut = (a: Sdf, b: Sdf, k = 0.0005): Sdf => (x, y, z) => smax(a(x, y, z), -b(x, y, z), k);
export const keep = (a: Sdf, b: Sdf, k = 0.0005): Sdf => (x, y, z) => smax(a(x, y, z), b(x, y, z), k);
export const grow = (a: Sdf, by: number): Sdf => (x, y, z) => a(x, y, z) - by;

/**
 * Moves a shape: `m` maps world to the shape's own axes, as three unit vectors
 * (the shape's x, y and z in world space), and `o` is its origin.
 */
export const place = (s: Sdf, o: P3, [ax, ay, az]: readonly [P3, P3, P3]): Sdf => (x, y, z) => {
  const px = x - o[0];
  const py = y - o[1];
  const pz = z - o[2];
  return s(
    px * ax[0] + py * ax[1] + pz * ax[2],
    px * ay[0] + py * ay[1] + pz * ay[2],
    px * az[0] + py * az[1] + pz * az[2],
  );
};

/** Smooth random values from -1 to 1. */
export function noise(x: number, y: number, z: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fy = y - iy;
  const fz = z - iz;
  const u = fx * fx * (3 - 2 * fx);
  const v = fy * fy * (3 - 2 * fy);
  const w = fz * fz * (3 - 2 * fz);
  const at = (dx: number, dy: number, dz: number): number => {
    let h = Math.imul(ix + dx, 374761393) + Math.imul(iy + dy, 668265263) + Math.imul(iz + dz, 2147483647 ^ 0x5bd1e995);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1;
  };
  return lerp(
    lerp(lerp(at(0, 0, 0), at(1, 0, 0), u), lerp(at(0, 1, 0), at(1, 1, 0), u), v),
    lerp(lerp(at(0, 0, 1), at(1, 0, 1), u), lerp(at(0, 1, 1), at(1, 1, 1), u), v),
    w,
  );
}

export interface Surface {
  positions: Float32Array;
  normals: Float32Array;
  index: Uint32Array;
}

export function gradient(s: Sdf, x: number, y: number, z: number, e: number): [number, number, number] {
  const gx = s(x + e, y, z) - s(x - e, y, z);
  const gy = s(x, y + e, z) - s(x, y - e, z);
  const gz = s(x, y, z + e) - s(x, y, z - e);
  const n = Math.hypot(gx, gy, gz) || 1;
  return [gx / n, gy / n, gz / n];
}

/** Turns a shape into triangles about `cell` metres across (surface nets). */
export function mesh(s: Sdf, min: P3, max: P3, cell: number): Surface {
  const BLOCK = 8;
  const n = [0, 1, 2].map((i) => Math.ceil((max[i]! - min[i]!) / cell / BLOCK) * BLOCK + 1) as [number, number, number];
  const [nx, ny, nz] = n;
  const field = new Float32Array(nx * ny * nz).fill(1);
  const at = (i: number, j: number, k: number): number => i + nx * (j + ny * k);
  // Skip blocks that the surface can't reach.
  const reach = (BLOCK / 2) * cell * Math.sqrt(3) * 1.35;
  for (let k = 0; k < nz; k += BLOCK) {
    for (let j = 0; j < ny; j += BLOCK) {
      for (let i = 0; i < nx; i += BLOCK) {
        const middle = s(min[0] + (i + BLOCK / 2) * cell, min[1] + (j + BLOCK / 2) * cell, min[2] + (k + BLOCK / 2) * cell);
        const near = Math.abs(middle) < reach;
        for (let c = k; c < Math.min(k + BLOCK, nz); c++) {
          for (let b = j; b < Math.min(j + BLOCK, ny); b++) {
            for (let a = i; a < Math.min(i + BLOCK, nx); a++) {
              field[at(a, b, c)] = near ? s(min[0] + a * cell, min[1] + b * cell, min[2] + c * cell) : middle;
            }
          }
        }
      }
    }
  }

  const vertexOf = new Int32Array(nx * ny * nz).fill(-1);
  const positions: number[] = [];
  const corners = [0, 1, 2, 3, 4, 5, 6, 7].map((c) => [c & 1, (c >> 1) & 1, (c >> 2) & 1] as const);
  const d = new Float64Array(8);
  const edges: [number, number][] = [];
  for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) if (!(a & bit)) edges.push([a, a | bit]);
  for (let k = 0; k < nz - 1; k++) {
    for (let j = 0; j < ny - 1; j++) {
      for (let i = 0; i < nx - 1; i++) {
        let inside = 0;
        for (let c = 0; c < 8; c++) {
          d[c] = field[at(i + (c & 1), j + ((c >> 1) & 1), k + (c >> 2))]!;
          if (d[c]! < 0) inside++;
        }
        if (inside === 0 || inside === 8) continue;
        let [x, y, z, count] = [0, 0, 0, 0];
        for (const [a, b] of edges) {
          if (d[a]! < 0 === d[b]! < 0) continue;
          const t = d[a]! / (d[a]! - d[b]!);
          x += lerp(corners[a]![0], corners[b]![0], t);
          y += lerp(corners[a]![1], corners[b]![1], t);
          z += lerp(corners[a]![2], corners[b]![2], t);
          count++;
        }
        vertexOf[at(i, j, k)] = positions.length / 3;
        positions.push(min[0] + (i + x / count) * cell, min[1] + (j + y / count) * cell, min[2] + (k + z / count) * cell);
      }
    }
  }

  const index: number[] = [];
  const quad = (a: number, b: number, c: number, d: number, flip: boolean): void => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (flip) index.push(a, c, b, a, d, c);
    else index.push(a, b, c, a, c, d);
  };
  for (let k = 1; k < nz - 1; k++) {
    for (let j = 1; j < ny - 1; j++) {
      for (let i = 1; i < nx - 1; i++) {
        const here = field[at(i, j, k)]! < 0;
        const v = (di: number, dj: number, dk: number): number => vertexOf[at(i - di, j - dj, k - dk)]!;
        if (here !== field[at(i + 1, j, k)]! < 0) quad(v(0, 1, 1), v(0, 0, 1), v(0, 0, 0), v(0, 1, 0), !here);
        if (here !== field[at(i, j + 1, k)]! < 0) quad(v(1, 0, 1), v(1, 0, 0), v(0, 0, 0), v(0, 0, 1), !here);
        if (here !== field[at(i, j, k + 1)]! < 0) quad(v(1, 1, 0), v(0, 1, 0), v(0, 0, 0), v(1, 0, 0), !here);
      }
    }
  }

  const position = new Float32Array(positions);
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < position.length; i += 3) {
    let [x, y, z] = [position[i]!, position[i + 1]!, position[i + 2]!];
    // Slide onto the true surface, but never as far as the next cell.
    for (let pass = 0; pass < 2; pass++) {
      const g = gradient(s, x, y, z, cell * 0.3);
      const d = clamp(s(x, y, z), -cell * 0.4, cell * 0.4);
      x -= g[0] * d;
      y -= g[1] * d;
      z -= g[2] * d;
    }
    position.set([x, y, z], i);
    normals.set(gradient(s, x, y, z, cell * 0.45), i);
  }
  return { positions: position, normals, index: new Uint32Array(index) };
}
