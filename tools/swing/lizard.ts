/**
 * Goes after the giant lizard, over and over, to see how long its mission takes: somebody who always holds
 * on, one who often lets go, and one who looks away half of the time.
 *
 *     node tools/swing/lizard.ts
 *
 * Do it again after a change to the physics, the buildings on Orchard Road or its walk (stroll.ts).
 */
import { Beast, lizardStarts } from '../../src/modules/swing/beast.ts';
import { RUNS } from '../../src/modules/swing/runs.ts';
import { open } from './fly.ts';

const TICK = 1 / 60;
const run = RUNS.find(({ kind }) => kind === 'lizard')!;
const to = { name: '', y: 3, ...lizardStarts() };
for (const lazy of [0, 0.25, 0.5]) {
  for (const late of [0, 0.7, 1.9]) {
    const { physics: p, solid } = await open({ ...run, through: [to, { ...to, x: to.x + 400, z: to.z + 200 }] });
    const beast = new Beast();
    p.rides = true;
    const felt: string[] = [];
    let time = -3;
    for (; time < 200 && !beast.won; time += TICK) {
      while (solid.prepare(p.position.x, p.position.z, 250) > 0);
      const now = beast.update(TICK, p.position, p.riding && p.carrier?.of === beast);
      if (now === 'shakes') p.toss();
      else if (now) felt.push(time.toFixed(0));
      p.moveDecks([beast.deck]);
      if (time < 0) continue;
      const [dx, dz] = [beast.deck.x - p.position.x, beast.deck.z - p.position.z];
      const far = Math.hypot(dx, dz) || 1;
      const off = (time + late) % 4 < 4 * lazy || far < 9;
      p.update(TICK, (time + late) % 4 < 4 * lazy ? { x: 0, z: 0, hold: false } : { x: dx / far, z: dz / far, hold: !off });
    }
    console.log(`looks away ${lazy * 100}% of the time: tickled at ${felt.join(' ')} s, ${Math.round(beast.look.s)} m along, medals ${run.medals.join(' ')}`);
  }
}
