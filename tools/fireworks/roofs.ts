/**
 * Finds the edges of the roofs that the otter lights, for the lamps along them, and flies from one to the
 * next in the simplest way there is. Run it after a change to those buildings.
 *
 *     node tools/fireworks/roofs.ts
 */
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Vector3 } from 'three';
import type { Run } from '../../src/modules/swing/runs.ts';
import type { Place } from '../../src/modules/screens/places.ts';
import { open, ROOT } from '../swing/fly.ts';

const HERE = join(ROOT, 'src/modules/fireworks');
for (const [file, none] of [['edges.json', '{}'], ['tops.json', '{}']] as const) if (!existsSync(join(HERE, file))) writeFileSync(join(HERE, file), none);
const { GRID, ROOFS, TOPS, standsOn, closest } = await import('../../src/modules/fireworks/roofs.ts');
const { START } = await import('../../src/modules/fireworks/start.ts') as { START: Place };

/** Metres between two looks down, and at least between two lamps. */
const STEP = 1.5;
/** A drop that makes an edge, in metres. */
const DROP = 2.5;
const LAMPS = 90;
/** How much higher or lower the roof may be next to a place where one lands well. */
const EVEN = 6.5;

const run: Run = {
  id: '', kind: 'clock', title: '', about: '', from: START, medals: [0, 0, 0], seconds: 1,
  through: ROOFS.map(({ name, x, y, z }) => ({ name, x, y, z })),
};
const { physics, solid } = await open(run);
const hit = {} as Parameters<typeof solid.ray>[7];
const top = (x: number, z: number): number => (solid.ray(x, 400, z, 0, -1, 0, 420, hit) ? hit.y : 0);

const edges: Record<string, number[]> = {};
for (const roof of ROOFS) {
  const { id, name, x, z, from, to, best, also = [], within } = roof;
  while (solid.prepare(x, z, 300) > 0);
  // All that hangs together with the middle, step by step.
  const heights = new Map<string, number>();
  const key = (i: number, j: number): string => `${i},${j}`;
  const todo = [[0, 0], ...also.map(([ax, az]) => [Math.round((ax - x) / GRID), Math.round((az - z) / GRID)])] as [number, number][];
  while (todo.length) {
    const [i, j] = todo.pop()!;
    if (heights.has(key(i, j)) || Math.hypot(i, j) * GRID > within) continue;
    const y = top(x + i * GRID, z + j * GRID);
    if (y < from || y > to) continue;
    heights.set(key(i, j), y);
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) todo.push([i + a, j + b]);
  }
  const round = (n: number): number => Math.round(n * 10) / 10;
  const cells = [...heights].map(([at, y]) => ({ i: Number(at.split(',')[0]), j: Number(at.split(',')[1]), y }));
  const flat = cells.filter(({ i, j, y }) => y > best && [-1, 0, 1].every((a) => [-1, 0, 1].every((b) => Math.abs((heights.get(key(i + a, j + b)) ?? -99) - y) < EVEN)));
  TOPS[id] = { all: cells.flatMap(({ i, j }) => [x + i * GRID, z + j * GRID]), flat: flat.flatMap(({ i, j, y }) => [x + i * GRID, round(y), z + j * GRID]) };
  const close = new Set(cells.map(({ i, j }) => key(i, j)));

  const found: [number, number, number][] = [];
  for (let ax = x - within; ax <= x + within; ax += STEP) {
    for (let az = z - within; az <= z + within; az += STEP) {
      if (!close.has(key(Math.round((ax - x) / GRID), Math.round((az - z) / GRID)))) continue;
      const y = top(ax, az);
      if (y < from || y > to) continue;
      const lowest = Math.min(top(ax + STEP, az), top(ax - STEP, az), top(ax, az + STEP), top(ax, az - STEP));
      if (y - lowest > DROP) found.push([ax, y + 0.6, az]);
    }
  }
  // Evenly spread: whatever is too close to one that is there already stays out.
  let apart = 2;
  let kept: typeof found = [];
  for (;; apart *= 1.15) {
    kept = [];
    for (const p of found) if (kept.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) >= apart)) kept.push(p);
    if (kept.length <= LAMPS) break;
  }
  edges[id] = kept.flat().map(round);
  const ys = cells.map(({ y }) => y);
  console.log(`${name}: ${top(x, z).toFixed(1)} m high in the middle, ${cells.length} points from ${Math.min(...ys).toFixed(0)} to ${Math.max(...ys).toFixed(0)} m, ${flat.length} to land on, ${kept.length} lamps ${apart.toFixed(1)} m apart`);
}
writeFileSync(join(HERE, 'edges.json'), `${JSON.stringify(edges)}\n`);
writeFileSync(join(HERE, 'tops.json'), `${JSON.stringify(TOPS)}\n`);

let time = 0;
for (const roof of ROOFS) {
  const from = time;
  let lit = false;
  const to = new Vector3();
  for (; time - from < 150 && !lit; time += 1 / 60) {
    const { position: p } = physics;
    while (solid.prepare(p.x, p.z, 250) > 0);
    closest(roof, p, to);
    const [dx, dz] = [to.x - p.x, to.z - p.z];
    const far = Math.hypot(dx, dz);
    // Lets go above the roof, as anyone would, and climbs whatever is in the way.
    const above = far < 25 && physics.mode !== 'wall' && p.y > to.y;
    physics.update(1 / 60, { x: dx / Math.max(1, far), z: dz / Math.max(1, far), hold: !above });
    lit = standsOn(roof, physics);
  }
  const { x, y, z } = physics.position;
  console.log(`${roof.name}: ${lit ? `lit after ${(time - from).toFixed(0)} s` : 'NOT REACHED'} at ${x.toFixed(0)}, ${y.toFixed(1)}, ${z.toFixed(0)}, with ${closest(roof, physics.position, new Vector3()).distanceTo(physics.position).toFixed(0)} m left to the pin`);
}
console.log(`All of them in ${time.toFixed(0)} s.`);
