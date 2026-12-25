/**
 * What stops the bike at a building. It is worked out from what is drawn, so that
 * nobody hits an invisible wall or rides through a visible one.
 */
import type { Block } from './city.ts';
import type { Openings, Site } from './generic.ts';
import type { V3 } from './mesh.ts';
import type { P } from './shape.ts';

/** Heights above the ground at which hand-made models are cut. A bike's body fits between them. */
export const CUTS = [0.45, 1.2];

/** An ordinary building is solid up to its outline, unless a street runs through it. */
export function blockOutline(block: Block, { blockers, dx, dz }: Site, openings: Openings | null): void {
  const at = ([x, z]: P): P => [x + dx, z + dz];
  if (!openings) {
    blockers.rings.push({ points: block.ring.map(at), bottom: block.bottom - 0.5, top: block.top });
    return;
  }
  for (const ring of [block.ring, ...block.holes]) {
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length]!;
      const mix = (t: number): P => at([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
      const add = (from: number, to: number, bottom: number, top: number): void => {
        if (to - from > 0.001 && top - bottom > 0.3) blockers.walls.push([...mix(from), ...mix(to), bottom, top]);
      };
      let t = 0;
      for (const [g0, g1, low, high] of openings(a, b)) {
        add(t, g0, block.bottom - 0.5, block.top);
        add(g0, g1, block.bottom - 0.5, Math.min(low, block.top));
        add(g0, g1, Math.max(high, block.bottom - 0.5), block.top);
        t = g1;
      }
      add(t, 1, block.bottom - 0.5, block.top);
    });
  }
}

/** Cuts triangles at bike height and keeps the lines where they meet the cut. */
export function blockModel(triangles: Iterable<[V3, V3, V3]>, site: Site): void {
  // Pieces of one straight wall are gathered by the line they lie on, then joined.
  const lines = new Map<string, { ux: number; uz: number; off: number; ground: number; spans: [number, number][] }>();
  for (const corners of triangles) {
    const [x, z] = [(corners[0][0] + corners[1][0] + corners[2][0]) / 3, (corners[0][2] + corners[1][2] + corners[2][2]) / 3];
    const lowest = Math.min(corners[0][1], corners[1][1], corners[2][1]);
    if (lowest > 12) continue;
    const ground = site.city.groundAt(x - site.dx, z - site.dz);
    for (const cut of CUTS) {
      const line = slice(corners, ground + cut);
      if (!line) continue;
      const [[ax, az], [bx, bz]] = line;
      const length = Math.hypot(bx - ax, bz - az);
      if (length < 0.03) continue;
      const flip = bx < ax || (bx === ax && bz < az) ? -1 : 1;
      const [ux, uz] = [((bx - ax) / length) * flip, ((bz - az) / length) * flip];
      const off = ax * -uz + az * ux;
      const key = `${Math.round(Math.atan2(uz, ux) * 200)},${Math.round(off * 10)},${ground.toFixed(1)}`;
      const from = ax * ux + az * uz;
      const to = bx * ux + bz * uz;
      const found = lines.get(key) ?? { ux, uz, off, ground, spans: [] };
      found.spans.push([Math.min(from, to), Math.max(from, to)]);
      lines.set(key, found);
    }
  }
  for (const { ux, uz, off, ground, spans } of lines.values()) {
    const joined: [number, number][] = [];
    for (const [from, to] of spans.sort((a, b) => a[0] - b[0])) {
      const last = joined.at(-1);
      if (last && from < last[1] + 0.1) last[1] = Math.max(last[1], to);
      else joined.push([from, to]);
    }
    for (const [from, to] of joined) {
      if (to - from < 0.08) continue;
      const at = (t: number): P => [ux * t - uz * off, uz * t + ux * off];
      site.blockers.walls.push([...at(from), ...at(to), ground - 1, ground + 3]);
    }
  }
}

/** The line where a triangle crosses a level, or null. */
export function slice(corners: [V3, V3, V3], y: number): [P, P] | null {
  const hits: P[] = [];
  for (let i = 0; i < 3; i++) {
    const a = corners[i]!;
    const b = corners[(i + 1) % 3]!;
    if (a[1] > y === b[1] > y) continue;
    const t = (y - a[1]) / (b[1] - a[1]);
    hits.push([a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t]);
  }
  return hits.length === 2 ? [hits[0]!, hits[1]!] : null;
}
