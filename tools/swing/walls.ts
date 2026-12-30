/**
 * Swings through the real city and looks at every step whether the otter has gone through a wall or a roof,
 * as it is and with kopi all the way.
 *
 *     node tools/swing/walls.ts            every mission's way, there and back
 *     node tools/swing/walls.ts orchard    only this one
 *
 * Do it again after a change to physics.ts or solid.ts.
 */
import { spawn } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { RUNS } from '../../src/modules/swing/runs.ts';
import { Pilot } from '../../src/modules/swing/pilot.ts';
import type { Hit } from '../../src/modules/swing/solid.ts';
import { open } from './fly.ts';

/** Seconds for one way, at most. */
const LONGEST = 150;
const names = process.argv.slice(2);

async function check(id: string): Promise<string> {
  const run = RUNS.find((r) => r.id === id)!;
  const { physics, solid } = await open(run);
  const line = [run.from, ...(run.round ?? run.through)].map(({ x, z }) => [x, z] as [number, number]);
  const start = physics.position.clone();
  const heading = physics.heading;
  const hit: Hit = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, distance: 0 };
  const out: string[] = [];
  // Frames as on a good screen, and as on a slow phone.
  for (const boost of [0, 1]) for (const fps of [60, 20]) {
    physics.drop(start.x, start.y - 0.95, start.z, heading);
    // Steering into the walls now and then, as people do.
    const pilot = new Pilot([...line.slice(1), ...line.slice(0, -1).reverse()], 60);
    let [through, fastest, seconds, metres] = [0, 0, 0, 0];
    let state = 7;
    let swerve = 0;
    const was = physics.position.clone();
    for (; seconds < LONGEST && !pilot.done; seconds += 1 / fps) {
      while (solid.prepare(physics.position.x, physics.position.z, 250) > 0);
      physics.boost = boost;
      const input = pilot.steer(physics);
      if (seconds % 3 < 1 / fps) swerve = ((state = (state * 48271) % 2147483647) / 2147483647 - 0.5) * 2.4;
      const [s, c] = [Math.sin(swerve), Math.cos(swerve)];
      const long = Math.hypot(input.x, input.z) || 1;
      const mode = physics.mode;
      physics.update(1 / fps, seconds % 6 < 2 ? { ...input, x: (input.x * c - input.z * s) / long, z: (input.x * s + input.z * c) / long } : input);
      const d = physics.position.clone().sub(was);
      const far = d.length();
      fastest = Math.max(fastest, physics.speed);
      metres += far;
      // Clambering over a ledge goes through its rim on purpose.
      if (far > 0.01 && mode !== 'wall' && physics.mode !== 'wall' && solid.ray(was.x, was.y, was.z, d.x / far, d.y / far, d.z / far, far, hit)) through++;
      was.copy(physics.position);
    }
    out.push(`${boost ? 'kopi ' : 'plain'} ${fps} fps: ${Math.round(metres)} m, ${Math.round(seconds)} s, fastest ${fastest.toFixed(0)} m/s, through walls ${through}`);
  }
  return `${id}\n  ${out.join('\n  ')}`;
}

if (names.length === 1) console.log(await check(names[0]!));
else {
  const left = names.length ? names : RUNS.filter((r) => r.id !== 'katong' && r.kind !== 'show' && r.kind !== 'lizard').map((r) => r.id);
  const next = async (): Promise<void> => {
    for (let id = left.shift(); id; id = left.shift()) {
      await new Promise((done) => spawn(process.execPath, [import.meta.filename, id!], { stdio: 'inherit' }).on('exit', done));
    }
  };
  await Promise.all(Array.from({ length: availableParallelism() }, next));
}
