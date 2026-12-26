/**
 * The covered walkways that run along Singapore's footpaths: a thin flat roof on slim posts,
 * sometimes green with creepers, and higher, wider roofs where a walkway crosses a side road.
 *
 * Their lines are in ../walkways.json, in SVY21 metres, east then north.
 * From street photos: where they run, the colours and the creepers. Guessed: every size.
 */
import { readFileSync } from 'node:fs';
import { svy21ToTile, svy21ToWorld, tileId } from '../../../src/world/grid.ts';
import type { Site } from '../generic.ts';
import { rectangle, type P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, LEAVES, paint } from './kit.ts';

interface Walkway {
  line: P[];
  /** Creepers on the roof. */
  leaves?: boolean;
  /** A high roof over a side road, with posts only at its two ends. */
  over?: boolean;
  /** Spots without posts, because a road or footpath runs there. */
  clear?: P[];
}

/** One piece of roof, from one pair of posts to the next, in world metres. */
interface Bay {
  from: P;
  to: P;
  leaves: boolean;
  over: boolean;
  /** Whether the walkway stops here, so that this end needs its own post. */
  last: boolean;
  clear: P[];
  seed: number;
}

const ROOF = paint('#8d9291');
const UNDER = paint('#c3c6c3');
const POST = paint('#7a7f80');
const BAY = 4.5;

const walkways = JSON.parse(readFileSync(new URL('../walkways.json', import.meta.url), 'utf8')) as Walkway[];

const chance = (n: number): number => {
  const s = Math.sin(n * 12.9898) * 43758.5453;
  return s - Math.floor(s);
};

/** Points along a line at even steps, with both ends kept. */
function spread(line: P[], step: number): P[] {
  const lengths = line.slice(1).map((q, i) => Math.hypot(q[0] - line[i]![0], q[1] - line[i]![1]));
  const total = lengths.reduce((a, b) => a + b, 0);
  const n = Math.max(1, Math.round(total / step));
  return Array.from({ length: n + 1 }, (_, k) => {
    let d = (total * k) / n;
    let i = 0;
    while (i < lengths.length - 1 && d > lengths[i]!) d -= lengths[i++]!;
    const [a, b, t] = [line[i]!, line[i + 1]!, Math.min(1, d / lengths[i]!)];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  });
}

const byTile = new Map<string, Bay[]>();
walkways.forEach(({ line, leaves = false, over = false, clear = [] }, w) => {
  const free = clear.map((p): P => { const { x, z } = svy21ToWorld(...p); return [x, z]; });
  const ends = over ? [line[0]!, line.at(-1)!] : spread(line, BAY);
  for (let i = 0; i < ends.length - 1; i++) {
    const [a, b] = [ends[i]!, ends[i + 1]!];
    const { tx, ty } = svy21ToTile((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
    const [p, q] = [svy21ToWorld(...a), svy21ToWorld(...b)];
    const id = tileId(tx, ty);
    byTile.set(id, [...(byTile.get(id) ?? []), { from: [p.x, p.z], to: [q.x, q.z], leaves, over, last: i === ends.length - 2, clear: free, seed: w * 100 + i }]);
  }
});

function bay(site: Site, { from, to, leaves, over, last, clear, seed }: Bay): void {
  const { mesh, details } = site;
  const [a, b]: P[] = [from, to].map(([x, z]): P => [x + site.dx, z + site.dz]) as [P, P];
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  const [cx, cz] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const [wide, high, thick] = over ? [4.4, 4.7, 0.28] : [2.3, 2.55, 0.14];
  const y = Math.max(groundAt(site, ...a), groundAt(site, ...b)) + high;
  const ring = rectangle(cx, cz, ux, uz, long + 0.02, wide);
  mesh.walls(ring, y, y + thick, ROOF);
  mesh.floor(ring, y + thick, ROOF);
  mesh.floor(ring, y, UNDER, [], true);

  const sides = over ? [-wide / 2 + 0.3, wide / 2 - 0.3] : [wide / 2 - 0.12];
  for (const end of over || last ? [a, b] : [a]) {
    for (const s of sides) {
      const [x, z] = [end[0] - uz * s, end[1] + ux * s];
      if (clear.some(([p, q]) => Math.hypot(p + site.dx - x, q + site.dz - z) < 3)) continue;
      const r = over ? 0.3 : 0.11;
      details.walls(rectangle(x, z, ux, uz, r, r), groundAt(site, x, z), y, POST);
    }
  }
  if (!leaves) return;
  // Two mounds of creepers per bay, hanging a little over the edges.
  for (const k of [0, 1]) {
    const n = seed * 2 + k;
    const t = (k - 0.5) * long * 0.5;
    const [w, h] = [wide + 0.3 + chance(n) * 0.7, 0.3 + chance(n + 0.4) * 0.45];
    const low = rectangle(cx + ux * t, cz + uz * t, ux, uz, long * 0.56, w);
    const top = rectangle(cx + ux * t, cz + uz * t, ux, uz, long * 0.4, w * 0.6);
    details.loft(low, y - 0.12, top, y + thick + h, LEAVES);
    details.floor(top, y + thick + h, LEAVES);
  }
}

export default {
  models: [...byTile].map(([tile, bays]) => ({
    name: 'Covered walkways', tile,
    build: (site: Site): void => bays.forEach((b) => bay(site, b)),
  })),
} satisfies Landmark;
