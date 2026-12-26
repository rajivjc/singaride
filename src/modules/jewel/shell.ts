import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { ARCH, ARCHES, DOOR, DOORS, GROUND, OCULUS, byDoor, inArch, onGlass, onProfile, roofOver, type Door, type Point } from './layout.ts';
import { PAINT, Shape } from '../gardens/shape.ts';

type V3 = [number, number, number];
/** Length of the sides of a pane. The real roof has about 9,300 of them, all different. */
const PANE = 2.85;
const WHITE = '#d9dbd6';

/** Rings of points down the glass, about one pane apart, with as many points in each as fit. */
function rings(size: number): V3[][] {
  // Evenly spaced along the curve, measured on the long side.
  const fine = Array.from({ length: 401 }, (_, i) => i / 400);
  const sums = [0];
  for (let i = 1; i < fine.length; i++) {
    const [a, b] = [onProfile(fine[i - 1]!), onProfile(fine[i]!)];
    sums.push(sums[i - 1]! + Math.hypot((b[0] - a[0]) * 78, b[1] - a[1]));
  }
  const rows = Math.round(sums.at(-1)! / (size * 0.87));
  return Array.from({ length: rows + 1 }, (_, r) => {
    const want = (sums.at(-1)! * r) / rows;
    const t = fine[Math.max(0, sums.findIndex((s) => s >= want - 1e-6))]!;
    const round = Array.from({ length: 361 }, (_, i) => onGlass((i / 360) * Math.PI * 2, t));
    const along = [0];
    for (let i = 1; i < round.length; i++) along.push(along[i - 1]! + Math.hypot(round[i]![0] - round[i - 1]![0], round[i]![2] - round[i - 1]![2]));
    const total = along.at(-1)!;
    const count = Math.max(12, Math.round(total / size));
    let i = 0;
    return Array.from({ length: count }, (_, k): V3 => {
      const at = (total * ((k + (r % 2) / 2) % count)) / count;
      if (k === 0) i = 0;
      while (i + 2 < along.length && along[i + 1]! < at) i++;
      const f = (at - along[i]!) / (along[i + 1]! - along[i]!);
      return onGlass(((i + f) / 360) * Math.PI * 2, t);
    });
  });
}

/** Joins two rings with triangles, always taking the shorter side next. */
function stitch(a: V3[], b: V3[], visit: (p: V3, q: V3, r: V3) => void): void {
  const far = (p: V3, q: V3): number => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
  let j = b.reduce((best, p, k) => (far(p, a[0]!) < far(b[best]!, a[0]!) ? k : best), 0);
  let [i, left, right] = [0, a.length, b.length];
  while (left || right) {
    const [p, q] = [a[i % a.length]!, b[j % b.length]!];
    const [p2, q2] = [a[(i + 1) % a.length]!, b[(j + 1) % b.length]!];
    if (!right || (left && far(p2, q) <= far(p, q2))) {
      visit(p, q, p2);
      i++;
      left--;
    } else {
      visit(p, q, q2);
      j++;
      right--;
    }
  }
}

/** Triangles that fill an arch, pressed onto its rim where they would stand out of it. */
function archPanes(size: number, visit: (a: [number, number], b: [number, number], c: [number, number]) => void): void {
  const rise = size * 0.87;
  const rim = (w: number, h: number): [number, number] => {
    const k = Math.hypot(w / ARCH.half, h / ARCH.height);
    return k > 1 ? [w / k, h / k] : [w, h];
  };
  const inside = (w: number, h: number): boolean => Math.hypot(w / ARCH.half, h / ARCH.height) < 0.97;
  const wide = Math.ceil(ARCH.half / size) + 1;
  for (let r = 0; r * rise < ARCH.height; r++) {
    const [y, up] = [r * rise, (r + 1) * rise];
    for (let i = -wide; i <= wide; i++) {
      const x = (i + (r % 2) / 2) * size;
      for (const t of [[[x, y], [x + size, y], [x + size / 2, up]], [[x + size, y], [x + size * 1.5, up], [x + size / 2, up]]] as [number, number][][]) {
        if (t.some(([w, h]) => inside(w, h))) visit(...(t.map(([w, h]) => rim(w, h)) as [[number, number], [number, number], [number, number]]));
      }
    }
  }
}

/** How far back from the wall in an arch the roof is, at a point of the rim. */
function archDepth(d: Door, side: number, h: number): number {
  for (let back = 0; back < 40; back += 0.1) {
    const [x, , z] = inArch(d, side, h, back);
    if (roofOver([x, z]) >= Math.max(h, 8.4)) return back;
  }
  return 40;
}

/**
 * The glass, pane by pane. `corner` tells the shader how far a spot is from each side of its pane.
 * Its fourth number is where the pane stands between clear and pale, or 1 in the arches.
 */
export function glass(far: boolean): BufferGeometry {
  const position: number[] = [];
  const normal: number[] = [];
  const corner: number[] = [];
  const rows = rings(far ? PANE * 2 : PANE);
  const [u, w, n] = [new Vector3(), new Vector3(), new Vector3()];
  const share = (a: V3, b: V3, c: V3): number => {
    const [x, y, z] = [0, 1, 2].map((k) => (a[k]! + b[k]! + c[k]!) / 3) as V3;
    // Pale panes come in clusters, most of them low on the sides, and none high on the roof.
    const cluster = Math.sin(x * 0.21 + z * 0.13) * Math.sin(z * 0.24 - x * 0.09 + y * 0.35);
    const own = Math.abs((Math.sin(x * 12.99 + y * 78.23 + z * 37.72) * 43758.5) % 1);
    const high = Math.min(1, Math.max(0, (y - GROUND - 22) / 11));
    // Silver panels close most of the lowest part.
    const low = Math.min(1, Math.max(0, (GROUND + 25 - y) / 9));
    return Math.min(0.9, Math.max(0, 0.55 * own + 0.45 * (0.5 + 0.5 * cluster) + 0.12 + 0.2 * low - high * 0.75));
  };
  let turn = 0;
  // Every pane is stitched the same way round, so one high on the roof tells which side is out.
  stitch(rows[rows.length >> 1]!, rows[(rows.length >> 1) + 1]!, (a, b, c) => {
    n.crossVectors(u.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), w.set(c[0] - a[0], c[1] - a[1], c[2] - a[2]));
    turn ||= Math.sign(n.y);
  });
  for (let r = 0; r + 1 < rows.length; r++) {
    stitch(rows[r]!, rows[r + 1]!, (a, b, c) => {
      n.crossVectors(u.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]), w.set(c[0] - a[0], c[1] - a[1], c[2] - a[2])).normalize();
      const order = turn > 0 ? [a, b, c] : [a, c, b];
      n.multiplyScalar(turn);
      order.forEach((p, i) => {
        position.push(...p);
        normal.push(n.x, n.y, n.z);
        corner.push(i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0, share(a, b, c));
      });
    });
  }
  for (const d of ARCHES) {
    archPanes(far ? PANE * 2 : PANE, (...three) => three.forEach(([side, h], i) => {
      position.push(...inArch(d, side, h));
      normal.push(d.square[0], 0, d.square[1]);
      corner.push(i === 0 ? 1 : 0, i === 1 ? 1 : 0, i === 2 ? 1 : 0, 1);
    }));
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('normal', new BufferAttribute(new Int8Array(normal.map((v) => Math.round(v * 127))), 3, true));
  g.setAttribute('corner', new BufferAttribute(new Uint8Array(corner.map((v) => v * 255)), 4, true));
  g.computeBoundingSphere();
  return g;
}

/** The rim of the hole in the roof, the foot of the glass, the porches and the mouths of the train tunnel. */
export function edges(near: boolean): BufferGeometry {
  const s = new Shape();
  const [ox, oz] = OCULUS.at;
  const top = GROUND + onProfile(0)[1];
  s.use(WHITE, PAINT.metal);
  // The dark ring that gathers the glass, with a lamp inside it that shines down the water.
  const r = OCULUS.radius;
  s.use('#35332f', PAINT.metal).turned(ox, oz, [[r - 0.45, top - 0.85], [r + 0.12, top - 0.8], [r + 0.3, top - 0.1], [r + 0.12, top + 0.18], [r - 0.45, top + 0.18]], near ? 56 : 24);
  s.use('#fff4e0', PAINT.glow).turned(ox, oz, [[r - 0.46, top + 0.18], [r - 0.46, top - 0.85]], near ? 56 : 24);
  s.use(WHITE, PAINT.metal);
  // The white rim of each arch, and its lining back to the roof.
  for (const d of ARCHES) {
    const parts = near ? 40 : 16;
    const rim = Array.from({ length: parts + 1 }, (_, i): [number, number] => [Math.cos((i / parts) * Math.PI) * ARCH.half, Math.sin((i / parts) * Math.PI) * ARCH.height]);
    s.use('#e1e2de', PAINT.metal);
    s.rod(rim.map(([side, h]) => new Vector3(...inArch(d, side, h))), 0.42, near ? 8 : 4);
    const deep = rim.map(([side, h]) => archDepth(d, side, h) + 0.4);
    for (let i = 0; i < parts; i++) {
      const [[a, h], [b, k]] = [rim[i]!, rim[i + 1]!];
      s.quad(inArch(d, a, h), inArch(d, b, k), inArch(d, b, k, deep[i + 1]!), inArch(d, a, h, deep[i]!), true);
    }
  }
  s.use('#a9a69c');
  const count = near ? 180 : 60;
  const foot = (i: number): Point => {
    const [x, , z] = onGlass((i / count) * Math.PI * 2, 1);
    return [x, z];
  };
  for (let i = 0; i < count; i++) {
    const [a, b] = [foot(i), foot(i + 1)];
    const m: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (DOORS.some((d) => Math.hypot(m[0] - d.x, m[1] - d.z) < DOOR.half + 1.2)) continue;
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    s.box(m[0], m[1], (b[0] - a[0]) / l, (b[1] - a[1]) / l, l + 0.1, 0.7, GROUND - 0.2, GROUND + 0.75);
  }
  for (const d of DOORS) {
    const [ux, uz] = d.out;
    const { half, height } = DOOR;
    // The road of Terminal 1 passes close by the north door.
    const porch = d.name === 'north' ? 1.2 : DOOR.porch;
    s.use(WHITE, PAINT.metal);
    // A flat white roof over the way in, on slim posts, with a soft light under it.
    s.box(...byDoor(d, porch / 2 - 1.4, 0), -uz, ux, half * 2 + 3, porch + 5, GROUND + height, GROUND + height + 0.42, true);
    for (const w of [-half - 0.35, half + 0.35]) {
      for (const out of [-3.4, 0, porch - 0.6]) s.box(...byDoor(d, out, w), ux, uz, 0.3, 0.3, GROUND - 0.1, GROUND + height);
    }
    if (!near) continue;
    s.use('#ffe9c4', PAINT.glow);
    for (const w of [-half * 0.55, half * 0.55]) s.box(...byDoor(d, porch / 2 - 1.4, w), ux, uz, porch + 2, 0.12, GROUND + height - 0.05, GROUND + height - 0.01, true);
  }
  return s.geometry();
}
