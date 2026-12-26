/**
 * The line down the middle of cycling paths. LTA surveys only roads, so this follows
 * the path itself, in the parks whose photos show a line.
 */
import { Path } from './line.ts';
import { GROUND, type Point, type Roads } from './road.ts';
import type { PaintedLine } from './survey.ts';
import type { RoadLine } from './kerb-paint.ts';

/** By the path's name on the map: the code of the line in paint.ts. */
const LINED = new Map([
  // Solid and yellow, on grey asphalt.
  ['East Coast Park', 'G'],
]);
const LAND = 3;

export function pathLines(roads: Pick<Roads, 'tiles'>): PaintedLine[] {
  const out: PaintedLine[] = [];
  for (const { x, z, tile } of roads.tiles.values()) {
    for (const line of (tile.data?.lines ?? []) as RoadLine[]) {
      const code = line.kind === 'cyclepath' && LINED.get(line.name ?? '');
      if (!code) continue;
      const p = line.points;
      const points: Point[] = [];
      let bridge = false;
      for (let i = 0; i < p.length; i += 3) {
        points.push([p[i]! + x, p[i + 2]! + z]);
        bridge ||= Math.abs(p[i + 1]! - LAND) > 0.5;
      }
      // Bridges stay plain: no photo shows one.
      if (bridge) continue;
      const path = new Path(points);
      if (path.points.length > 1) out.push({ code, level: GROUND, path });
    }
  }
  return out;
}
