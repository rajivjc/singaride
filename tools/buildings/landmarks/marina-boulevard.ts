/** Two buildings behind the bay, after street photos of 2023: a low showroom with curved tan decks, and a closed grey block with ribs. */
import type { Block } from '../city.ts';
import type { Site } from '../generic.ts';
import { Face } from '../relief.ts';
import { inset, type P, type Ring } from '../shape.ts';
import type { Landmark } from './index.ts';
import { paint, resample } from './kit.ts';

const TAN = paint('#a9805f');
const CREAM = paint('#d3ccbc');
const SOFFIT = paint('#b9b3a5');
const GLASS = paint('#71838c', 'curtain');
const RAIL = paint('#9fb2b8', 'metal');
const ROOF = paint('#b3aea2', 'roof');
const GREY = paint('#8b8e8e');
const GAP = paint('#8a8f91');
const RIB = paint('#cdd0d0');
const DOOR = paint('#6c7071', 'metal');

/** An outline with its corners rounded off. */
function rounded(ring: Ring, radius: number, parts = 5): Ring {
  return ring.flatMap((p, i): P[] => {
    const [a, b] = [ring[(i + ring.length - 1) % ring.length]!, ring[(i + 1) % ring.length]!];
    const towards = (q: P): P => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); const k = Math.min(radius, l / 2.2) / l; return [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; };
    const [from, to] = [towards(a), towards(b)];
    return Array.from({ length: parts + 1 }, (_, k): P => {
      const t = k / parts;
      return [0, 1].map((j) => (1 - t) ** 2 * from[j]! + 2 * t * (1 - t) * p[j]! + t * t * to[j]!) as P;
    });
  });
}

/** The three storeys towards the bay: glass between tan decks, and a terrace under a deep roof. */
function showroom({ mesh, details }: Site, outline: Ring, y: number): void {
  const deck = (out: number, y0: number, y1: number): void => mesh.prism(rounded(inset(outline, -out), 5), y0, y1, TAN, SOFFIT, true);
  mesh.walls(rounded(inset(outline, 0.4), 1.5), y - 0.5, y + 4.2, GLASS);
  deck(0.3, y + 4.2, y + 5);
  mesh.walls(rounded(inset(outline, 0.4), 4), y + 5, y + 8.4, GLASS);
  deck(0.9, y + 8.4, y + 9.2);
  mesh.walls(rounded(inset(outline, 4), 3), y + 9.2, y + 12.4, CREAM);
  mesh.prism(rounded(inset(outline, -1.2), 5), y + 12.4, y + 13.6, TAN, ROOF, true);
  const edge = resample(rounded(inset(outline, -0.6), 5), 40);
  for (const [i, a] of edge.entries()) {
    const b = edge[(i + 1) % edge.length]!;
    // The glass railing shows from both sides.
    mesh.wall(a, b, y + 9.2, y + 10.2, RAIL);
    mesh.wall(b, a, y + 9.2, y + 10.2, RAIL);
    new Face(details, a, b).block(0, Math.hypot(b[0] - a[0], b[1] - a[1]), y + 10.2, y + 10.27, -0.04, 0.04, CREAM, true);
  }
  const posts = resample(inset(outline, 0.6), 16);
  for (const [x, z] of posts) {
    mesh.turned(x, z, [[0.22, y + 9.2], [0.22, y + 12.4]], 8, TAN);
  }
  for (const [x, z] of resample(inset(outline, 0.1), 16)) mesh.turned(x, z, [[0.3, y - 0.3], [0.3, y + 4.2]], 8, TAN);
  // Plain walls at the end and at the back, set just in front of the glass.
  const n = outline.length;
  const front = outline.reduce((best, p, i) => { const q = outline[(i + 1) % n]!; const m = p[1] + q[1]; return m < best.m ? { m, i } : best; }, { m: Infinity, i: 0 }).i;
  for (const k of [1, 2, 3]) {
    const [a, b] = [outline[(front + k) % n]!, outline[(front + k + 1) % n]!];
    const face = new Face(mesh, a, b);
    const from = k === 1 ? 7 : 0;
    const to = face.length - (k === 3 ? 7 : 0);
    face.block(from, to, y - 0.3, y + 12.4, -4, 0.02, CREAM);
  }
}

/** The wing behind it, one tall storey under a tan edge. */
function wing({ mesh }: Site, outline: Ring, y: number, top: number): void {
  for (const [i, a] of outline.entries()) {
    const b = outline[(i + 1) % outline.length]!;
    // Glass where it looks towards the bay.
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const north = (b[0] - a[0]) / long;
    mesh.wall(a, b, y - 0.5, top - 0.9, north < -0.5 && long > 8 ? GLASS : CREAM);
  }
  mesh.prism(inset(outline, -0.45), top - 0.9, top, TAN, ROOF, true);
}

/** A grey block with a rib every 85 cm, over a ground floor with a few doors. */
function ribbed({ mesh, details }: Site, outline: Ring, y: number, top: number): void {
  const base = y + 5.2;
  mesh.walls(outline, y - 0.5, base, GREY);
  mesh.walls(outline, base, top, GAP);
  mesh.prism(inset(outline, -1.1), base, base + 0.35, RIB, RIB, true);
  mesh.floor(outline, top, ROOF);
  const rows = Math.floor((top - base - 0.8) / 0.85);
  for (const [i, a] of outline.entries()) {
    const face = new Face(mesh, a, outline[(i + 1) % outline.length]!);
    for (let k = 0; k <= rows; k++) {
      const low = base + 0.7 + k * 0.85;
      const high = k === rows ? top + 0.6 : low + 0.55;
      face.flat(0, face.length, low, high, 0.22, RIB);
      mesh.panel(face.at(0, low, 0), face.at(face.length, low, 0), face.at(face.length, low, 0.22), face.at(0, low, 0.22), RIB);
    }
    for (let u = 9; u < face.length - 3; u += 17) {
      face.flat(u, u + 2, y, y + 2.4, 0.04, DOOR);
      new Face(details, face.a, face.b).post(u + 0.97, u + 1.03, y, y + 2.4, 0.04, 0.08, GREY);
    }
  }
}

function draw(block: Block, site: Site): boolean {
  const id = block.feature.id.slice(0, 8);
  const draws = { '2ccb9105': showroom, '87f1dc5f': wing, e1d73204: ribbed }[id];
  if (!draws) return false;
  draws(site, block.ring.map(([x, z]): P => [x + site.dx, z + site.dz]), block.ground, block.top);
  return true;
}

export default {
  draw,
  corrections: {
    '2ccb9105': { height: 13.6, look: { kind: 'block' }, why: 'Three storeys in the photos. The map gives the limit for the plot.' },
    '87f1dc5f': { height: 6.6, look: { kind: 'block' }, why: 'The low wing behind the three storeys. The map gives the limit for the plot.' },
  },
} satisfies Landmark;
