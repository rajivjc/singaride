/**
 * Swings the round of each chase the simplest way there is, for the mynah to fly it, and then chases
 * the mynah on it to see how long that takes.
 *
 *     node tools/swing/chases.ts    writes src/modules/swing/chases.json
 *     node tools/swing/chases.ts --chase    only chases
 */
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Pilot } from '../../src/modules/swing/pilot.ts';
import { RUNS } from '../../src/modules/swing/runs.ts';
import type { Solid } from '../../src/modules/swing/solid.ts';
import { GRABS, roundOf, Thief } from '../../src/modules/swing/thief.ts';
import { packTrail, Recorder, type Step, type Trail } from '../../src/modules/swing/trail.ts';
import { open, ROOT } from './fly.ts';

/** Metres above the street that it stays at least: a bird, not a pedestrian. */
const LEAST = 14;
/** Metres in one step at least. Where the otter climbed or stood, the bird just flies on. */
const STEP = 14;
const TICK = 1 / 60;

/** Without the corners that only a rope makes. */
const smooth = (trail: Trail): Step[] => trail.map((step, i) => {
  const [a, b] = [trail[(i + trail.length - 1) % trail.length]!, trail[(i + 1) % trail.length]!];
  const mid = (axis: 'x' | 'y' | 'z'): number => (a[axis] + 2 * step[axis] + b[axis]) / 4;
  return { x: mid('x'), y: mid('y'), z: mid('z'), doing: 'glide' };
});

/** The steps that go through one. */
function walls(solid: Solid, trail: Trail): number[] {
  const hit = {} as Parameters<Solid['ray']>[7];
  return trail.flatMap((b, i) => {
    const c = trail[(i + 1) % trail.length]!;
    const long = Math.hypot(c.x - b.x, c.y - b.y, c.z - b.z) || 1;
    while (solid.prepare(b.x, b.z, 250) > 0);
    return solid.ray(b.x, b.y, b.z, (c.x - b.x) / long, (c.y - b.y) / long, (c.z - b.z) / long, long, hit) ? [i] : [];
  });
}

const rounds: Record<string, string> = {};
for (const run of RUNS) {
  if (!run.round) continue;
  const { physics, solid } = await open(run);
  let trail: Trail = roundOf(run.id);
  if (!process.argv.includes('--chase')) {
    const pilot = new Pilot(run.round.map(({ x, z }) => [x, z]), 40);
    const recorder = new Recorder();
    for (let time = 0; !pilot.done && time < 400; time += TICK) {
      while (solid.prepare(physics.position.x, physics.position.z, 250) > 0);
      physics.update(TICK, pilot.steer(physics));
      recorder.update(time, physics);
    }
    const even: Step[] = [];
    for (const step of recorder.trail) {
      const last = even.at(-1);
      if (!last || Math.hypot(step.x - last.x, step.z - last.z) > STEP) even.push({ ...step, y: Math.max(step.y, LEAST) });
    }
    const round = smooth(smooth(even)).map(({ x, y, z }) => ({ x: Math.round(x), y: Math.round(y), z: Math.round(z), doing: 'glide' as const }));
    // Where a corner was cut through a wall, it goes the otter's own way, and then higher and higher.
    for (let tries = 0; tries < 12; tries++) {
      for (const i of walls(solid, round)) {
        for (const k of [i, (i + 1) % round.length]) {
          if (tries === 0) Object.assign(round[k]!, { x: Math.round(even[k]!.x), z: Math.round(even[k]!.z) });
          else round[k]!.y += 6;
        }
      }
    }
    trail = round;
    rounds[run.id] = packTrail(trail);
  }
  const metres = trail.reduce((sum, b, i) => sum + Math.hypot(trail[(i + 1) % trail.length]!.x - b.x, trail[(i + 1) % trail.length]!.z - b.z), 0);
  // Three goes: somebody who always holds on, one who often lets go, and one who looks away half of the time.
  const times: string[] = [];
  for (const lazy of [0, 0.25, 0.5]) {
    const { physics: p, solid: s } = await open(run);
    const thief = new Thief(trail);
    const grabs: number[] = [];
    for (let time = 0; time < 300 && thief.grabbed < GRABS; time += TICK) {
      while (s.prepare(p.position.x, p.position.z, 250) > 0);
      const [dx, dz] = [thief.goal.x - p.position.x, thief.goal.z - p.position.z];
      const far = Math.hypot(dx, dz) || 1;
      const off = time % 4 < 4 * lazy;
      p.update(TICK, off ? { x: 0, z: 0, hold: false } : { x: dx / far, z: dz / far, hold: true });
      if (thief.update(TICK, p.position)) grabs.push(Math.round(time));
    }
    times.push(grabs.join(' '));
  }
  console.log(`${run.id.padEnd(10)} ${Math.round(metres)} m, ${trail.length} points, through ${walls(solid, trail).length} walls, grabbed at ${times.join(' | ')}, medals ${run.medals.join(' ')}`);
}
if (Object.keys(rounds).length) await writeFile(join(ROOT, 'src/modules/swing/chases.json'), `${JSON.stringify(rounds)}\n`);
