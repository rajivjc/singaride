/** Flat geometry. Points are [x, z] in tile metres: x east, z south. */
import { ShapeUtils, Vector2 } from 'three';

export type P = [number, number];
/**
 * A closed outline without a repeated last point. Outer rings run so that
 * `outward` points away from the building; holes run the other way.
 */
export type Ring = P[];

export const toRing = (flat: number[]): Ring => {
  const ring: Ring = [];
  for (let i = 0; i < flat.length; i += 2) ring.push([flat[i]!, flat[i + 1]!]);
  return ring;
};

export function signedArea(ring: Ring): number {
  let s = 0;
  for (let i = 0; i < ring.length; i++) {
    const [ax, az] = ring[i]!;
    const [bx, bz] = ring[(i + 1) % ring.length]!;
    s += ax * bz - bx * az;
  }
  return s / 2;
}

export const area = (ring: Ring): number => Math.abs(signedArea(ring));

/** Outer rings have a negative signed area in these axes, holes a positive one. */
export function orient(ring: Ring, hole = false): Ring {
  return signedArea(ring) > 0 === hole ? ring : [...ring].reverse();
}

/** Drops repeated points and points in the middle of a straight line. */
export function tidy(ring: Ring, tolerance = 0.06): Ring {
  let out = ring.filter((p, i) => {
    const q = ring[(i + 1) % ring.length]!;
    return Math.hypot(p[0] - q[0], p[1] - q[1]) > tolerance;
  });
  for (let i = 0; i < out.length && out.length > 3; ) {
    const a = out[(i + out.length - 1) % out.length]!;
    const b = out[i]!;
    const c = out[(i + 1) % out.length]!;
    const length = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1;
    const off = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / length;
    if (off < tolerance) out = out.filter((_, j) => j !== i);
    else i++;
  }
  return out;
}

export function centroid(ring: Ring): P {
  let x = 0;
  let z = 0;
  let s = 0;
  const [ox, oz] = ring[0]!;
  for (let i = 0; i < ring.length; i++) {
    const ax = ring[i]![0] - ox;
    const az = ring[i]![1] - oz;
    const bx = ring[(i + 1) % ring.length]![0] - ox;
    const bz = ring[(i + 1) % ring.length]![1] - oz;
    const cross = ax * bz - bx * az;
    x += (ax + bx) * cross;
    z += (az + bz) * cross;
    s += cross;
  }
  return s === 0 ? [ox, oz] : [ox + x / (3 * s), oz + z / (3 * s)];
}

export function contains(ring: Ring, x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[i]!;
    const [bx, bz] = ring[j]!;
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
  }
  return inside;
}

export interface Box {
  cx: number;
  cz: number;
  /** Unit vector along the long side. */
  ux: number;
  uz: number;
  /** Half lengths along and across. */
  along: number;
  across: number;
}

/** The smallest rectangle around a shape, trying every edge direction. */
export function boundingBox(ring: Ring): Box {
  let best: Box | null = null;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!;
    const b = ring[(i + 1) % ring.length]!;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (length < 0.3) continue;
    const ux = (b[0] - a[0]) / length;
    const uz = (b[1] - a[1]) / length;
    let [u0, u1, v0, v1] = [Infinity, -Infinity, Infinity, -Infinity];
    for (const [x, z] of ring) {
      const u = x * ux + z * uz;
      const v = -x * uz + z * ux;
      u0 = Math.min(u0, u);
      u1 = Math.max(u1, u);
      v0 = Math.min(v0, v);
      v1 = Math.max(v1, v);
    }
    const hu = (u1 - u0) / 2;
    const hv = (v1 - v0) / 2;
    if (best && hu * hv >= best.along * best.across - 1e-6) continue;
    const mu = (u0 + u1) / 2;
    const mv = (v0 + v1) / 2;
    const centre = { cx: mu * ux - mv * uz, cz: mu * uz + mv * ux };
    best = hu >= hv
      ? { ...centre, ux, uz, along: hu, across: hv }
      : { ...centre, ux: -uz, uz: ux, along: hv, across: hu };
  }
  return best ?? { cx: ring[0]![0], cz: ring[0]![1], ux: 1, uz: 0, along: 1, across: 1 };
}

/** Keeps the part of a shape where from <= x·nx + z·nz <= to. */
export function strip(ring: Ring, nx: number, nz: number, from: number, to: number): Ring {
  const cut = (points: Ring, inside: (d: number) => number): Ring => {
    const out: Ring = [];
    points.forEach((p, i) => {
      const q = points[(i + 1) % points.length]!;
      const dp = inside(p[0] * nx + p[1] * nz);
      const dq = inside(q[0] * nx + q[1] * nz);
      if (dp >= 0) out.push(p);
      if (dp > 0 !== dq > 0 && dp !== dq && dp * dq < 0) {
        const t = dp / (dp - dq);
        out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
    });
    return out;
  };
  return cut(cut(ring, (d) => d - from), (d) => to - d);
}

/** Moves every edge inwards, or outwards if negative. Meant for simple convex-ish shapes. */
export function inset(ring: Ring, by: number): Ring {
  return ring.map((p, i) => {
    const a = ring[(i + ring.length - 1) % ring.length]!;
    const b = ring[(i + 1) % ring.length]!;
    const la = Math.hypot(p[0] - a[0], p[1] - a[1]) || 1;
    const lb = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1;
    // Outward normals of the two edges.
    const n1: P = [-(p[1] - a[1]) / la, (p[0] - a[0]) / la];
    const n2: P = [-(b[1] - p[1]) / lb, (b[0] - p[0]) / lb];
    const k = Math.max(0.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [p[0] - ((n1[0] + n2[0]) * by) / k, p[1] - ((n1[1] + n2[1]) * by) / k];
  });
}

/**
 * Moves each edge inwards by its own distance. Edges that shrink to nothing, such as cut
 * corners, are left out. Null when nothing sound is left.
 */
export function setBack(ring: Ring, by: number[]): Ring | null {
  let lines = ring.map((a, i) => {
    const b = ring[(i + 1) % ring.length]!;
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
    return { x: a[0] + uz * by[i]!, z: a[1] - ux * by[i]!, ux, uz, long };
  });
  while (lines.length > 2) {
    /** Where an edge ends: where it meets the next one, or straight across to it where the two run alike. */
    const ends = lines.map((l, i): P[] => {
      const m = lines[(i + 1) % lines.length]!;
      const turn = l.ux * m.uz - l.uz * m.ux;
      if (Math.abs(turn) < 0.05) return [[l.x + l.ux * l.long, l.z + l.uz * l.long], [m.x, m.z]];
      const t = ((m.x - l.x) * m.uz - (m.z - l.z) * m.ux) / turn;
      return [[l.x + l.ux * t, l.z + l.uz * t]];
    });
    const kept = lines.filter((l, i) => {
      const [from, to] = [ends.at(i - 1)!.at(-1)!, ends[i]![0]!];
      return (to[0] - from[0]) * l.ux + (to[1] - from[1]) * l.uz > 0.05;
    });
    if (kept.length === lines.length) {
      const moved = tidy(ends.flat());
      return moved.length > 2 && signedArea(moved) * signedArea(ring) > 0 && moved.every(([x, z]) => contains(inset(ring, -0.1), x, z)) ? moved : null;
    }
    lines = kept;
  }
  return null;
}

/** Whether a whole shape lies inside an outline, looking at a point every metre or so along its sides. */
export function within(ring: Ring, shape: Ring): boolean {
  return shape.every((p, i) => {
    const q = shape[(i + 1) % shape.length]!;
    const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1])));
    return Array.from({ length: n }, (_, k) => k / n).every((t) => contains(ring, p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t));
  });
}

/** Whether two shapes overlap, looking at a point every metre or so along their sides. */
export const meets = (a: Ring, b: Ring): boolean => {
  const touches = (ring: Ring, shape: Ring): boolean => shape.some((p, i) => {
    const q = shape[(i + 1) % shape.length]!;
    const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1])));
    return Array.from({ length: n }, (_, k) => k / n).some((t) => contains(ring, p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t));
  });
  return touches(a, b) || touches(b, a);
};

export const isConvex = (ring: Ring): boolean => {
  const turns = ring.map((p, i) => {
    const [q, r] = [ring[(i + 1) % ring.length]!, ring[(i + 2) % ring.length]!];
    return (q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]);
  });
  return turns.every((t) => t > -0.01) || turns.every((t) => t < 0.01);
};

/** Grows or shrinks a shape about its middle. */
export function scaled(ring: Ring, factor: number, centre: P = centroid(ring)): Ring {
  return ring.map(([x, z]) => [centre[0] + (x - centre[0]) * factor, centre[1] + (z - centre[1]) * factor]);
}

/** Corner numbers of triangles filling an outline with holes, facing up. */
export function triangulate(outer: Ring, holes: Ring[] = []): [number, number, number][] {
  const v = (r: Ring): Vector2[] => r.map(([x, z]) => new Vector2(x, z));
  const all = [outer, ...holes].flat();
  return ShapeUtils.triangulateShape(v(outer), holes.map(v)).map((t) => {
    const [a, b, c] = t as [number, number, number];
    return signedArea([all[a]!, all[b]!, all[c]!]) > 0 ? [a, c, b] : [a, b, c];
  });
}

export const rectangle = (cx: number, cz: number, ux: number, uz: number, along: number, across: number): Ring =>
  orient([
    [cx - ux * along + uz * across, cz - uz * along - ux * across],
    [cx + ux * along + uz * across, cz + uz * along - ux * across],
    [cx + ux * along - uz * across, cz + uz * along + ux * across],
    [cx - ux * along - uz * across, cz - uz * along + ux * across],
  ]);

export const circle = (cx: number, cz: number, radius: number, sides: number): Ring =>
  orient(Array.from({ length: sides }, (_, i): P => {
    const a = (i / sides) * Math.PI * 2;
    return [cx + Math.cos(a) * radius, cz + Math.sin(a) * radius];
  }));
