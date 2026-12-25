import type { Site } from '../../generic.ts';
import type { P, Ring } from '../../shape.ts';

const GAP = 0.8;

/**
 * Makes everything inside an outline stop the bike, not only its edge. Use it where the
 * map has a path or road inside a model, which would otherwise put a rider in there.
 * It lays lines closer together than a bike is long, along the direction given.
 */
export function solid(site: Site, ring: Ring, [ux, uz]: P, bottom: number, top: number): void {
  const along = ([x, z]: P): number => x * ux + z * uz;
  const across = ([x, z]: P): number => z * ux - x * uz;
  const place = (u: number, v: number): P => [ux * u - uz * v, uz * u + ux * v];
  const sides = ring.map(across);
  const last = Math.max(...sides);
  for (let v = Math.min(...sides) + GAP / 2; v < last; v += GAP) {
    const cuts = ring.flatMap((a, i) => {
      const b = ring[(i + 1) % ring.length]!;
      const [va, vb] = [across(a), across(b)];
      return va > v === vb > v ? [] : [along(a) + ((along(b) - along(a)) * (v - va)) / (vb - va)];
    }).sort((a, b) => a - b);
    for (let i = 0; i + 1 < cuts.length; i += 2) site.blockers.walls.push([...place(cuts[i]!, v), ...place(cuts[i + 1]!, v), bottom, top]);
  }
}
