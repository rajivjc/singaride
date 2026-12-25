import type { Field } from './field.ts';

export interface Skin {
  position: number[];
  index: number[];
}

/** Wraps a field in triangles, one corner per grid cube that the surface runs through. */
export function wrap(field: Field, low: number[], high: number[], step: number): Skin {
  const [nx, ny, nz] = [0, 1, 2].map((i) => Math.ceil((high[i]! - low[i]!) / step) + 1) as [number, number, number];
  const values = new Float32Array(nx * ny * nz);
  const id = (i: number, j: number, k: number): number => (j * nz + k) * nx + i;
  for (let j = 0; j < ny; j++) {
    for (let k = 0; k < nz; k++) {
      for (let i = 0; i < nx; i++) values[id(i, j, k)] = field.distance(low[0]! + i * step, low[1]! + j * step, low[2]! + k * step);
    }
  }
  const corner = new Int32Array(values.length).fill(-1);
  const position: number[] = [];
  const index: number[] = [];
  const edges: [number, number][] = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (let j = 0; j + 1 < ny; j++) {
    for (let k = 0; k + 1 < nz; k++) {
      for (let i = 0; i + 1 < nx; i++) {
        const v = Array.from({ length: 8 }, (_, c) => values[id(i + (c & 1), j + ((c >> 1) & 1), k + ((c >> 2) & 1))]!);
        const inside = v.filter((d) => d < 0).length;
        if (inside === 0 || inside === 8) continue;
        const sum = [0, 0, 0];
        let n = 0;
        for (const [a, b] of edges) {
          if (v[a]! < 0 === v[b]! < 0) continue;
          const t = v[a]! / (v[a]! - v[b]!);
          for (let axis = 0; axis < 3; axis++) sum[axis]! += ((a >> axis) & 1) + (((b >> axis) & 1) - ((a >> axis) & 1)) * t;
          n++;
        }
        corner[id(i, j, k)] = position.length / 3;
        position.push(low[0]! + (i + sum[0]! / n) * step, low[1]! + (j + sum[1]! / n) * step, low[2]! + (k + sum[2]! / n) * step);
      }
    }
  }
  const face = (a: number, b: number, c: number, d: number, flip: boolean): void => {
    if (flip) index.push(a, c, b, a, d, c);
    else index.push(a, b, c, a, c, d);
  };
  for (let j = 1; j + 1 < ny; j++) {
    for (let k = 1; k + 1 < nz; k++) {
      for (let i = 1; i + 1 < nx; i++) {
        const here = values[id(i, j, k)]! < 0;
        const c = (a: number, b: number, d: number): number => corner[id(i - a, j - b, k - d)]!;
        if (here !== values[id(i + 1, j, k)]! < 0) face(c(0, 1, 1), c(0, 0, 1), c(0, 0, 0), c(0, 1, 0), !here);
        if (here !== values[id(i, j + 1, k)]! < 0) face(c(1, 0, 1), c(1, 0, 0), c(0, 0, 0), c(0, 0, 1), !here);
        if (here !== values[id(i, j, k + 1)]! < 0) face(c(1, 1, 0), c(0, 1, 0), c(0, 0, 0), c(1, 0, 0), !here);
      }
    }
  }
  return { position, index };
}

/** Removes the triangles that matter least (Garland and Heckbert's quadric errors) until `target` are left. `care` weighs places against each other. */
export function simplify({ position, index }: Skin, target: number, care: (x: number, y: number, z: number) => number): Skin {
  const p = Float64Array.from(position);
  const n = p.length / 3;
  const quadric = new Float64Array(n * 10);
  const faces = Int32Array.from(index);
  const alive = new Uint8Array(faces.length / 3).fill(1);
  const touching: Set<number>[] = Array.from({ length: n }, () => new Set());
  const normal = (a: number, b: number, c: number): [number, number, number, number] => {
    const [ux, uy, uz] = [p[b * 3]! - p[a * 3]!, p[b * 3 + 1]! - p[a * 3 + 1]!, p[b * 3 + 2]! - p[a * 3 + 2]!];
    const [vx, vy, vz] = [p[c * 3]! - p[a * 3]!, p[c * 3 + 1]! - p[a * 3 + 1]!, p[c * 3 + 2]! - p[a * 3 + 2]!];
    const [x, y, z] = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
    const l = Math.hypot(x, y, z) || 1e-12;
    return [x / l, y / l, z / l, l];
  };
  for (let f = 0; f < alive.length; f++) {
    const [a, b, c] = [faces[f * 3]!, faces[f * 3 + 1]!, faces[f * 3 + 2]!];
    const [x, y, z, area] = normal(a, b, c);
    const w = -(x * p[a * 3]! + y * p[a * 3 + 1]! + z * p[a * 3 + 2]!);
    const matters = area * care(p[a * 3]!, p[a * 3 + 1]!, p[a * 3 + 2]!);
    const q = [x * x, x * y, x * z, x * w, y * y, y * z, y * w, z * z, z * w, w * w];
    for (const v of [a, b, c]) {
      touching[v]!.add(f);
      for (let i = 0; i < 10; i++) quadric[v * 10 + i]! += q[i]! * matters;
    }
  }
  const cost = (a: number, b: number, x: number, y: number, z: number): number => {
    const q = (i: number): number => quadric[a * 10 + i]! + quadric[b * 10 + i]!;
    return q(0) * x * x + 2 * q(1) * x * y + 2 * q(2) * x * z + 2 * q(3) * x + q(4) * y * y + 2 * q(5) * y * z + 2 * q(6) * y + q(7) * z * z + 2 * q(8) * z + q(9);
  };
  type Fold = { cost: number; a: number; b: number; at: [number, number, number]; sa: number; sb: number };
  const stamp = new Int32Array(n);
  const heap: Fold[] = [];
  const push = (f: Fold): void => {
    let i = heap.push(f) - 1;
    while (i > 0) {
      const up = (i - 1) >> 1;
      if (heap[up]!.cost <= f.cost) break;
      heap[i] = heap[up]!;
      i = up;
    }
    heap[i] = f;
  };
  const pop = (): Fold => {
    const top = heap[0]!;
    const last = heap.pop()!;
    if (heap.length) {
      let i = 0;
      for (;;) {
        let c = i * 2 + 1;
        if (c >= heap.length) break;
        if (c + 1 < heap.length && heap[c + 1]!.cost < heap[c]!.cost) c++;
        if (heap[c]!.cost >= last.cost) break;
        heap[i] = heap[c]!;
        i = c;
      }
      heap[i] = last;
    }
    return top;
  };
  const offer = (a: number, b: number): void => {
    const [ax, ay, az, bx, by, bz] = [p[a * 3]!, p[a * 3 + 1]!, p[a * 3 + 2]!, p[b * 3]!, p[b * 3 + 1]!, p[b * 3 + 2]!];
    let best: Fold | null = null;
    for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const at: [number, number, number] = [ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t];
      // A little of the length counts too, so that flat parts keep well shaped triangles.
      const c = cost(a, b, ...at) + 1e-7 * Math.hypot(bx - ax, by - ay, bz - az);
      if (!best || c < best.cost) best = { cost: c, a, b, at, sa: stamp[a]!, sb: stamp[b]! };
    }
    push(best!);
  };
  for (let f = 0; f < alive.length; f++) {
    for (let i = 0; i < 3; i++) {
      const [a, b] = [faces[f * 3 + i]!, faces[f * 3 + ((i + 1) % 3)]!];
      if (a < b) offer(a, b);
    }
  }
  let left = alive.length;
  while (left > target && heap.length) {
    const { a, b, at, sa, sb } = pop();
    if (stamp[a] !== sa || stamp[b] !== sb) continue;
    // Refuse a fold that would turn a triangle over or pinch the skin.
    const around = (v: number): Set<number> => new Set([...touching[v]!].flatMap((f) => [faces[f * 3]!, faces[f * 3 + 1]!, faces[f * 3 + 2]!]));
    const ring = around(b);
    if ([...around(a)].filter((v) => v !== a && v !== b && ring.has(v)).length !== 2) continue;
    const turns = (v: number, other: number): boolean => [...touching[v]!].some((f) => {
      const t = [faces[f * 3]!, faces[f * 3 + 1]!, faces[f * 3 + 2]!] as [number, number, number];
      if (t.includes(other)) return false;
      const before = normal(...t);
      const keep = [p[v * 3]!, p[v * 3 + 1]!, p[v * 3 + 2]!];
      p.set(at, v * 3);
      const after = normal(...t);
      p.set(keep, v * 3);
      return before[0] * after[0] + before[1] * after[1] + before[2] * after[2] < 0.25;
    });
    if (turns(a, b) || turns(b, a)) continue;
    p.set(at, a * 3);
    for (let i = 0; i < 10; i++) quadric[a * 10 + i]! += quadric[b * 10 + i]!;
    for (const f of touching[b]!) {
      const slots = [f * 3, f * 3 + 1, f * 3 + 2];
      if (slots.some((s) => faces[s] === a)) {
        alive[f] = 0;
        left--;
        for (const s of slots) touching[faces[s]!]!.delete(f);
      } else {
        for (const s of slots) if (faces[s] === b) faces[s] = a;
        touching[a]!.add(f);
      }
    }
    touching[b]!.clear();
    stamp[a]!++;
    stamp[b] = -1;
    for (const v of around(a)) if (v !== a) offer(a, v);
  }
  const names = new Map<number, number>();
  const out: Skin = { position: [], index: [] };
  for (let f = 0; f < alive.length; f++) {
    if (!alive[f]) continue;
    for (let i = 0; i < 3; i++) {
      const v = faces[f * 3 + i]!;
      let name = names.get(v);
      if (name === undefined) {
        name = names.size;
        names.set(v, name);
        out.position.push(p[v * 3]!, p[v * 3 + 1]!, p[v * 3 + 2]!);
      }
      out.index.push(name);
    }
  }
  return out;
}
