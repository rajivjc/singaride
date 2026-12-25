/**
 * Checks that every story's tile stands where a bike can reach it: on ground that can be
 * ridden, with room around it, beside a road or a path, and not shut inside a building.
 *
 *     node tools/stories/check.ts          all of them
 *     node tools/stories/check.ts merlion  what is around one
 *
 * Run it after adding a story, and after the streets or buildings near one have changed.
 */
import { STORIES } from '../../src/modules/stories/list.ts';
import { svy21ToWorld, wgs84ToSvy21 } from '../../src/world/grid.ts';
import { readCity, toSegment, where, type City } from '../robot/city.ts';

/** Metres from anything solid. */
const ROOM = 1.3;
/** Metres from the middle of a road or path. The card opens from 8 m away. */
const FROM_PATH = 9;

/** Metres a bike has to get from the tile without passing a wall, unless it meets a road first. */
const WAY_OUT = 80;

/** Rides outwards from a place, half a metre at a time. Ground runs on under buildings, so only their walls show what is indoors. */
function waysOut(city: City, x: number, z: number, height: number): boolean {
  const STEP = 0.5;
  const seen = new Set(['0,0']);
  let edge: [number, number, number][] = [[0, 0, height]];
  while (edge.length) {
    const next: typeof edge = [];
    for (const [i, k, y] of edge) {
      for (const [di, dk] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const key = `${i + di},${k + dk}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const [ax, az] = [x + (i + di) * STEP, z + (k + dk) * STEP];
        const ground = city.world.groundAt(ax, az, y);
        if (!ground?.surface.rideable || Math.abs(ground.height - y) > 0.4 || city.solidNear(ax, az, ground.height, 0.4)) continue;
        if (ground.surface.name === 'road' || Math.hypot(ax - x, az - z) > WAY_OUT) return true;
        next.push([i + di, k + dk, ground.height]);
      }
    }
    edge = next;
  }
  return false;
}

const only = process.argv[2];
const city = await readCity(undefined, { pictures: false });
let wrong = 0;
for (const { id, lat, lon, y } of STORIES) {
  if (only && id !== only) continue;
  const { e, n } = wgs84ToSvy21(lat, lon);
  const { x, z } = svy21ToWorld(e, n);
  const ground = city.world.groundAt(x, z, y ?? -Infinity);
  const faults: string[] = [];
  let line = Infinity;
  if (!ground) faults.push('there is no ground');
  else {
    if (!ground.surface.rideable || ground.surface.name === 'road') faults.push(`it stands on ${ground.surface.name}`);
    if (ground.deck !== (y !== undefined)) faults.push(ground.deck ? 'it is on a bridge and needs a y' : 'there is no bridge here');
    const solid = city.solidNear(x, z, ground.height, ROOM);
    if (solid) faults.push(`${solid.layer} is ${solid.distance.toFixed(1)} m away`);
    if (!waysOut(city, x, z, ground.height)) faults.push('it is shut in by walls');
    for (const { points: p } of city.lines) {
      for (let i = 0; i + 5 < p.length; i += 3) {
        if (Math.abs(p[i + 1]! - ground.height) < 2.5) line = Math.min(line, toSegment(x, z, p[i]!, p[i + 2]!, p[i + 3]!, p[i + 5]!));
      }
    }
    if (line > FROM_PATH) faults.push(`the nearest path is ${line.toFixed(0)} m away`);
  }
  if (faults.length) wrong++;
  if (faults.length || only) console.log(`${id} at ${where(x, z)}: ${faults.join(', ') || `fine, on ${ground!.surface.name}, ${line.toFixed(1)} m from a path`}`);
}
console.log(`${only ? 1 : STORIES.length} checked, ${wrong} to move.`);
process.exitCode = wrong ? 1 : 0;
