import { Vector3, type BufferGeometry } from 'three';
import { LIFT, PAVING, GROUND, SKYWAY, SKYWAY_ENDS, SKYWAY_PATH, SUPERTREES, landing, liftPath, normals, skyway, type Point } from './layout.ts';
import { PAINT, Shape } from './shape.ts';

const YELLOW = '#c9992b';
const v = ([x, z]: Point, y: number): Vector3 => new Vector3(x, y, z);

/** The walkway, its yellow edge beams, railings and hangers. `near` adds what only shows up close. */
export function skywayFrame(near: boolean): BufferGeometry {
  const s = new Shape();
  const { floor, rails } = skyway();
  const { y, half, rail, ring } = SKYWAY;

  s.use('#8d8a82', PAINT.paving);
  for (const [a, b, c] of floor.triangles) {
    const up = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) > 0 ? [a, b, c] : [a, c, b];
    const i = up.map((p) => s.vertex(p[0], y, p[1], 0, 1, 0));
    s.triangle(i[0]!, i[1]!, i[2]!);
    s.use('#6e6a66');
    const j = up.map((p) => s.vertex(p[0], y - 0.22, p[1], 0, -1, 0));
    s.triangle(j[0]!, j[2]!, j[1]!);
    s.use('#8d8a82', PAINT.paving);
  }

  for (const { a, b } of rails) {
    s.use(YELLOW, PAINT.metal);
    const at = (p: Point, h: number): [number, number, number] => [p[0], y + h, p[1]];
    s.quad(at(a, -0.3), at(b, -0.3), at(b, 0.16), at(a, 0.16), true);
    s.rod([v(a, y + rail), v(b, y + rail)], 0.045, near ? 6 : 3);
    if (!near) {
      s.rod([v(a, y + 0.7), v(b, y + 0.7)], 0.02, 3);
      continue;
    }
    s.use('#a9a49a', PAINT.metal);
    s.rod([v(a, y), v(a, y + rail)], 0.028, 4);
    // Net of thin wires.
    for (const h of [0.35, 0.53, 0.71, 0.89, 1.07]) s.rod([v(a, y + h), v(b, y + h)], 0.007, 3);
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.27));
    for (let i = 1; i < n; i++) {
      const p: Point = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n];
      s.rod([v(p, y + 0.16), v(p, y + rail)], 0.007, 3);
    }
  }

  // Ribs under the floor, and rods that hang it from the trees.
  const n = normals(SKYWAY_PATH);
  s.use('#8f7a3a', PAINT.metal);
  SKYWAY_PATH.forEach((p, i) => {
    if (i % 3) return;
    const [nx, nz] = n[i]!;
    s.rod([v([p[0] + nx * half, p[1] + nz * half], y - 0.24), v(p, y - 0.5), v([p[0] - nx * half, p[1] - nz * half], y - 0.24)], 0.06, near ? 5 : 3);
  });
  s.rod(SKYWAY_PATH.filter((_, i) => i % 3 === 0).map((p) => v(p, y - 0.5)), 0.11, near ? 7 : 3);

  s.use('#a08c90', PAINT.metal);
  const others = SUPERTREES.filter((t) => t.garden === 'grove');
  for (let i = 4; i < SKYWAY_PATH.length - 3; i += 5) {
    const p = SKYWAY_PATH[i]!;
    const tree = others.reduce((best, t) => (Math.hypot(t.x - p[0], t.z - p[1]) < Math.hypot(best.x - p[0], best.z - p[1]) ? t : best));
    const far = Math.hypot(tree.x - p[0], tree.z - p[1]);
    if (far > 24) continue;
    const top = new Vector3(tree.x + ((p[0] - tree.x) / far) * 2.2, GROUND + tree.height * 0.78, tree.z + ((p[1] - tree.z) / far) * 2.2);
    // From the edge nearest the tree, so that no rod crosses the way.
    const k = Math.sign(n[i]![0] * (tree.x - p[0]) + n[i]![1] * (tree.z - p[1]));
    for (const lean of [-1, 1]) {
      const q = SKYWAY_PATH[i + lean]!;
      s.rod([v([q[0] + n[i + lean]![0] * (half + 0.06) * k, q[1] + n[i + lean]![1] * (half + 0.06) * k], y + 0.1), top], 0.022, 4);
    }
  }
  for (const tree of SKYWAY_ENDS) {
    const reach = ring + half;
    const inner = ring - half - 0.06;
    s.use('#a08c90', PAINT.metal);
    const door = Math.atan2(tree.lift![1], tree.lift![0]);
    for (let i = 1; i < 20; i++) {
      const a = door + (i / 20) * Math.PI * 2;
      const [c, d] = [Math.cos(a), Math.sin(a)];
      s.rod([new Vector3(tree.x + c * inner, y, tree.z + d * inner), new Vector3(tree.x + c * 2.6, GROUND + tree.height * 0.8, tree.z + d * 2.6)], 0.024, 4);
      s.rod([new Vector3(tree.x + c * reach, y - 0.25, tree.z + d * reach), new Vector3(tree.x + c * 2, y - 3.2, tree.z + d * 2)], 0.07, near ? 5 : 3);
    }
    liftTop(s, tree);
    s.use('#a8a196', PAINT.paving);
    const [a, b] = liftPath(tree);
    const [ux, uz] = tree.lift!;
    const w = LIFT.half;
    const p = (q: Point, k: number, h: number): [number, number, number] => [q[0] - uz * w * k, h, q[1] + ux * w * k];
    const top = GROUND + PAVING + 0.012;
    s.quad(p(a, 1, top), p(b, 1, top), p(b, -1, top), p(a, -1, top));
    for (const k of [-1, 1]) s.quad(p(a, k, GROUND - 0.1), p(b, k, GROUND - 0.1), p(b, k, top), p(a, k, top), true);
  }
  return s.geometry();
}

/** The lift doors that open onto the ring. */
function liftTop(s: Shape, tree: (typeof SKYWAY_ENDS)[number]): void {
  const [a] = landing(tree);
  const [ux, uz] = tree.lift!;
  const { y } = SKYWAY;
  s.use('#77716c', PAINT.metal);
  s.box(a[0] - ux * 0.5, a[1] - uz * 0.5, ux, uz, 1.1, LIFT.half * 2 + 0.5, y - 0.3, y + 2.75, true);
  s.use('#b9bcbd', PAINT.metal);
  s.box(a[0] + ux * 0.04, a[1] + uz * 0.04, ux, uz, 0.08, 2, y, y + 2.3);
  s.use('#ffe2ae', PAINT.glow);
  s.box(a[0] + ux * 0.05, a[1] + uz * 0.05, ux, uz, 0.08, 2, y + 2.42, y + 2.58);
}
