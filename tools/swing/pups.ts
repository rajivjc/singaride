/**
 * Looks what is under each of the ten pups, as they must neither hang in the air nor sit in a wall.
 *
 *     node tools/swing/pups.ts
 */
import { PUPS } from '../../src/modules/swing/pups.ts';
import { open } from './fly.ts';

for (const { name, goal } of PUPS) {
  const { x, y, z } = goal;
  const { solid, floor } = await open({ id: '', kind: 'clock', title: '', about: '', from: { x, z }, through: [{ ...goal, x: x + 40 }], medals: [0, 0, 0], seconds: 1 });
  while (solid.prepare(x, z, 250) > 0);
  const hit = {} as Parameters<typeof solid.ray>[7];
  const roof = solid.ray(x, 400, z, 0, -1, 0, 420, hit) ? hit.y : -Infinity;
  const under = Math.max(roof, floor(x, z));
  console.log(`${name.padEnd(8)} at ${y}, on ${under.toFixed(1)}${Math.abs(under - y) > 0.6 ? '   <-- not on anything' : ''}`);
}
