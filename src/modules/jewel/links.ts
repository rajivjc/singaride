import { BufferAttribute, BufferGeometry, Vector3 } from 'three';
import { PAINT, Shape } from '../gardens/shape.ts';
import { GROUND, LINK, SHOPS, SLAB, beside, share, type Link, type Point } from './layout.ts';

type V3 = [number, number, number];
/** The arch of the tube: how far to the side and how high, from one edge of the floor to the other. */
const ARCH: [number, number][] = Array.from({ length: 9 }, (_, i) => {
  const a = Math.PI * (i / 8);
  return [-Math.cos(a) * LINK.half * (1 + 0.08 * Math.sin(a)), 0.5 + Math.sin(a) ** 0.8 * (LINK.height - 0.5)];
});
/** The belly under the floor. */
const BELLY: [number, number][] = [[-1, 0.5], [-1.06, -0.1], [-0.86, -0.75], [-0.4, -1.15], [0.4, -1.15], [0.86, -0.75], [1.06, -0.1], [1, 0.5]].map(([s, y]) => [s! * LINK.half, y!]);

/** Points along a bridge, `step` metres apart, with the way it goes there. Leaves out the part inside Jewel. */
function stations({ line, gate }: Link, step: number): { p: Point; n: Point; far: number }[] {
  const out: { p: Point; n: Point; far: number }[] = [];
  const skip = Math.hypot(gate[0] - line[0]![0], gate[1] - line[0]![1]);
  let [owed, sum] = [skip, 0];
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i]!, line[i + 1]!];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uz] = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    for (; owed < l; owed += step) out.push({ p: [a[0] + ux * owed, a[1] + uz * owed], n: [-uz, ux], far: sum + owed });
    owed -= l;
    sum += l;
  }
  return out;
}

/** Where trees of white steel hold a bridge up, in metres along its line. They keep off the roads below. */
export const SUPPORTS: number[][] = [[63, 99, 142, 168, 196, 224, 252, 281], [42, 65, 80, 107, 132, 158, 184, 210, 236, 262, 288]];
const supportAt = (link: Link, far: number): { p: Point; n: Point } => stations(link, 0.5).reduce((best, row) => (Math.abs(row.far - far) < Math.abs(best.far - far) ? row : best));
export const supportSpots = (link: Link, i: number): Point[] => SUPPORTS[i]!.map((far) => supportAt(link, far).p);

/** Floor, belly, hoops and supports. */
export function linkFrame(link: Link, supports: number[], near: boolean): BufferGeometry {
  const s = new Shape();
  const { line, edges: [left, right] } = link;
  const y = LINK.y;
  const at = ([x, z]: Point, h: number): V3 => [x, h, z];
  for (let i = 0; i + 1 < line.length; i++) {
    s.use('#a39c8f', PAINT.paving).quad(at(left[i]!, y + 0.02), at(right[i]!, y + 0.02), at(right[i + 1]!, y + 0.02), at(left[i + 1]!, y + 0.02));
  }
  // From the shops out to the glass the bridge is a passage between white walls.
  s.use('#d6d5cd');
  const a = line[0]!;
  const b = link.gate;
  for (const side of [-1, 1]) {
    const wall = beside([a, b], side * (LINK.half + 0.06)).map((p, _i, [p0, p1]): Point => {
      if (p === p1 || share(SHOPS, p) >= 1) return p;
      let [lo, hi] = [0, 1];
      for (let k = 0; k < 20; k++) {
        const m = (lo + hi) / 2;
        if (share(SHOPS, [p0![0] + (p1![0] - p0![0]) * m, p0![1] + (p1![1] - p0![1]) * m]) < 1) lo = m;
        else hi = m;
      }
      return [p0![0] + (p1![0] - p0![0]) * lo, p0![1] + (p1![1] - p0![1]) * lo];
    });
    s.quad(at(wall[0]!, y), at(wall[1]!, y), at(wall[1]!, y + 5.6 - SLAB), at(wall[0]!, y + 5.6 - SLAB), true);
  }
  const rows = stations(link, near ? 2.6 : 7.8);
  const ring = ({ p, n }: { p: Point; n: Point }, shape: [number, number][]): V3[] => shape.map(([w, h]) => [p[0] + n[0] * w, y + h, p[1] + n[1] * w]);
  const outside = rows.slice(1);
  s.use('#6d655c', PAINT.metal);
  for (let i = 0; i + 1 < outside.length; i++) {
    const [p, q] = [ring(outside[i]!, BELLY), ring(outside[i + 1]!, BELLY)];
    for (let k = 0; k + 1 < p.length; k++) s.quad(p[k]!, p[k + 1]!, q[k + 1]!, q[k]!);
  }
  s.use('#8d918f', PAINT.metal);
  for (const row of rows) s.rod(ring(row, ARCH).map((v) => new Vector3(...v)), 0.07, near ? 6 : 4);
  for (const k of near ? [0, 2, 4, 6, 8] : [0, 4, 8]) s.rod(rows.map((row) => new Vector3(...ring(row, ARCH)[k]!)), 0.05, near ? 5 : 3);
  if (near) {
    s.use('#fff0d4', PAINT.glow);
    for (const side of [-1, 1]) s.rod(rows.map(({ p, n }) => new Vector3(p[0] + n[0] * side * 2.35, y + 0.14, p[1] + n[1] * side * 2.35)), 0.04, 4);
  }
  // Closed glass doors at the terminal.
  const end = rows.at(-1)!;
  s.use('#39474b', PAINT.metal);
  s.quad(...([[-2.5, 0], [2.5, 0], [2.5, 3], [-2.5, 3]].map(([w, h]) => [end.p[0] + end.n[0] * w!, y + h!, end.p[1] + end.n[1] * w!]) as [V3, V3, V3, V3]), true);
  s.use('#e3e2dc', PAINT.metal);
  for (const far of supports) {
    const { p: [x, z], n: [nx, nz] } = supportAt(link, far);
    const fork = GROUND + 5.4;
    s.rod([new Vector3(x, GROUND - 0.2, z), new Vector3(x, fork, z)], (t) => 0.55 - 0.13 * t, near ? 12 : 6);
    for (const [along, across] of [[3.6, 1.9], [3.6, -1.9], [-3.6, 1.9], [-3.6, -1.9]] as const) {
      const tip = new Vector3(x + nz * along + nx * across, y - 0.8, z - nx * along + nz * across);
      s.rod([new Vector3(x, fork - 0.4, z), new Vector3(x, fork, z).lerp(tip, 0.45), tip], (t) => 0.38 - 0.16 * t, near ? 8 : 4);
    }
  }
  return s.geometry();
}

/** The glass of a tube. */
export function linkGlass(link: Link): BufferGeometry {
  const position: number[] = [];
  const index: number[] = [];
  const rows = stations(link, 2.6);
  for (const { p, n } of rows) for (const [w, h] of ARCH) position.push(p[0] + n[0] * w, LINK.y + h, p[1] + n[1] * w);
  const wide = ARCH.length;
  for (let i = 0; i + 1 < rows.length; i++) for (let k = 0; k + 1 < wide; k++) {
    const a = i * wide + k;
    index.push(a, a + 1, a + wide, a + 1, a + wide + 1, a + wide);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}
