import { Vector3 } from 'three';
import type { Rider, World } from '../../src/core/module.ts';
import { People } from '../../src/modules/people/crowd.ts';
import type { SportRow } from '../../src/modules/people/sport.ts';
import { tileOrigin } from '../../src/world/grid.ts';
import { SURFACES } from '../../src/world/surfaces.ts';
import type { Tile } from '../../src/world/tilefile.ts';

const TILE = { tx: 117, ty: 116 };

/** A lane of a standard running track, `out` metres from the inside of the first. */
const ring = (out: number): number[] => Array.from({ length: 120 }, (_, i) => {
  const a = -(i / 120) * Math.PI * 2;
  return [(36.5 + out) * Math.cos(a) , 0, (36.5 + out) * Math.sin(a) + (Math.sin(a) > 0 ? 42 : -42)];
}).flat();

const ROWS: Record<string, SportRow[]> = {
  track: [...[0.6, 1.8, 3].map((out): SportRow => ({ kind: 'run', count: 6, points: ring(out) })), ...[8, 9.2].map((out): SportRow => ({ kind: 'walk', count: 5, points: ring(out) }))],
  football: [{ kind: 'football', count: 12, points: [-32, 0, 50, 32, 0, 50, 32, 0, -50, -32, 0, -50] }],
  swim: [-5, -2.5, 0, 2.5, 5].map((x): SportRow => ({ kind: 'swim', count: 3, points: [x, 0, 24.5, x, 0, -24.5] })),
};

/** People doing a sport on empty ground, after some seconds of it. The middle of the place is at x, z. */
export function play(sport: string, seconds: number): { people: People; x: number; z: number } {
  const o = tileOrigin(TILE.tx, TILE.ty);
  const world = {
    groundAt: () => ({ height: 0, surface: SURFACES[3]!, nx: 0, ny: 1, nz: 0, deck: false }), blockersNear: () => [], addBlockerSource: () => () => {}, status: () => 'ready',
  } as unknown as World;
  const people = new People(world);
  people.addTile({ layer: 'sports', ...TILE, data: { sport: ROWS[sport] ?? ROWS.track } } as unknown as Tile);
  const rider = { position: new Vector3(o.x + 60, 0, o.z), heading: 0, speed: 0, bell: 0 } as unknown as Rider;
  for (let t = 0; t < seconds; t += 1 / 30) people.update(1 / 30, rider, t);
  return { people, x: o.x, z: o.z };
}
