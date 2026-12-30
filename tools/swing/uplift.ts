/**
 * Whether the help near a marked roof (uplift.ts) is one: players of different skill go from roof to roof, and to
 * the pups that sit high up, without it and with it.
 *
 *     node tools/swing/uplift.ts           all of them
 *     node tools/swing/uplift.ts sands     only one
 */
import { Vector3 } from 'three';
import { closest, ROOFS, standsOn, TOPS } from '../../src/modules/fireworks/roofs.ts';
import { START } from '../../src/modules/fireworks/start.ts';
import type { Place } from '../../src/modules/screens/places.ts';
import type { SwingPhysics } from '../../src/modules/swing/physics.ts';
import { PUPS, Pups } from '../../src/modules/swing/pups.ts';
import type { Run } from '../../src/modules/swing/runs.ts';
import type { Hit } from '../../src/modules/swing/solid.ts';
import { Uplift, type Target } from '../../src/modules/swing/uplift.ts';
import { open } from './fly.ts';

/** Seconds after which a player gives up. */
const LONGEST = 120;
const PLAYERS = 12;
const FPS = 30;
const only = process.argv[2];

interface Job { id: string; from: { x: number; z: number }; to: Target; there: (otter: SwingPhysics) => boolean }
const roofs = ROOFS.map((roof, i): Job => ({
  id: roof.id, from: i ? ROOFS[i - 1]! : START, to: { x: roof.x, y: roof.y, z: roof.z, spots: TOPS[roof.id]!.flat }, there: (otter) => standsOn(roof, otter),
}));
const pups = PUPS.filter(({ goal }) => goal.y > 12).map(({ id, goal }): Job => ({
  id, from: { x: goal.x + 170, z: goal.z + 170 }, to: goal,
  there: ({ position: p }) => { const all = new Pups(); return all.update(0, p, () => {})?.id === id; },
}));

/** Steers late and not quite right, and only lets go once it sees that it is above the roof. */
function player(seed: number): (p: Readonly<Vector3>, to: Readonly<Vector3>) => { x: number; z: number; hold: boolean } {
  let state = seed * 7919 + 1;
  const random = (): number => (state = (state * 48271) % 2147483647) / 2147483647;
  const late = Math.round((0.2 + random() * 0.4) * FPS);
  const lets = 14 + random() * 26;
  const [slow, wide] = [0.5 + random(), 0.15 + random() * 0.35];
  const seen: { x: number; z: number; hold: boolean }[] = [];
  let t = random() * 9;
  return (p, to) => {
    t += 1 / FPS;
    const [dx, dz] = [to.x - p.x, to.z - p.z];
    const far = Math.hypot(dx, dz);
    const off = Math.sin(t * slow) * wide;
    const [c, s] = [Math.cos(off) / Math.max(1, far), Math.sin(off) / Math.max(1, far)];
    seen.push({ x: dx * c - dz * s, z: dx * s + dz * c, hold: !(far < lets && p.y > to.y) });
    return seen.length > late ? seen.shift()! : { x: 0, z: 0, hold: false };
  };
}

const hit: Hit = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, distance: 0 };
const middle = (all: number[]): number => [...all].sort((a, b) => a - b)[all.length >> 1]!;
const total = [0, 0];
for (const { id, from, to, there } of [...roofs, ...pups]) {
  if (only && id !== only) continue;
  const run: Run = { id: '', kind: 'clock', title: '', about: '', from: from as Place, medals: [0, 0, 0], seconds: 1, through: [{ name: '', x: to.x, y: to.y, z: to.z }] };
  const { physics, solid, floor } = await open(run);
  while (solid.prepare(from.x, from.z, 300) > 0);
  // From the roof before, or from the street.
  const top = solid.ray(from.x, 400, from.z, 0, -1, 0, 420, hit) ? hit.y : floor(from.x, from.z);
  const out: string[] = [];
  let steam = '';
  for (const helps of [0, 1]) {
    const times: number[] = [];
    let [missed, through] = [0, 0];
    for (let n = 0; n < PLAYERS; n++) {
      physics.place(from.x, top, from.z, Math.atan2(to.x - from.x, from.z - to.z));
      const uplift = physics.uplift = helps ? new Uplift({ groundAt: (x, z) => ({ height: floor(x, z) }) as never }, solid) : null;
      if (uplift) uplift.goal = to;
      const plays = player(n + 1);
      const at = new Vector3(to.x, to.y, to.z);
      const was = physics.position.clone();
      let t = 0;
      for (; t < LONGEST && !there(physics); t += 1 / FPS) {
        const { position: p } = physics;
        while (solid.prepare(p.x, p.z, 250) > 0);
        const roof = ROOFS.find((r) => r.id === id);
        if (roof) closest(roof, p, at);
        const mode = physics.mode;
        physics.update(1 / FPS, plays(p, at));
        const d = p.clone().sub(was);
        const far = d.length();
        if (far > 0.01 && mode !== 'wall' && physics.mode !== 'wall' && solid.ray(was.x, was.y, was.z, d.x / far, d.y / far, d.z / far, far, hit)) through++;
        was.copy(p);
      }
      times.push(t);
      if (t >= LONGEST) missed++;
      const c = uplift?.column;
      if (c) steam = `steam ${Math.hypot(c.x - at.x, c.z - at.z).toFixed(0)} m off, ${c.from.toFixed(0)} to ${c.to.toFixed(0)} m`;
    }
    total[helps]! += middle(times);
    out.push(`${helps ? 'with help' : 'without'} ${middle(times).toFixed(0)} s, slowest ${Math.max(...times).toFixed(0)} s${missed ? `, ${missed} of ${PLAYERS} gave up` : ''}${through ? `, through walls ${through}` : ''}`);
  }
  console.log(`${id.padEnd(11)} ${out.join(' | ')} | ${steam || 'no steam'}`);
}
console.log(`All: ${total.map((t) => `${t.toFixed(0)} s`).join(' without, ')} with help`);
