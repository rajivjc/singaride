/**
 * Plays the otter as somebody with two thumbs would and counts the kopi it gets along the streets:
 * it holds the button, lets go now and then, and pushes the stick to where it sees a bag. It sees late,
 * steers roughly, and can't see through walls. A second one is clumsier, a third holds the button and does nothing else,
 * and the last one flies about without looking for bags.
 *
 *     node tools/swing/kopi.ts            all places
 *     node tools/swing/kopi.ts shenton    only this one
 */
import { spawn } from 'node:child_process';
import { boost } from '../../src/modules/boost/boost.ts';
import { Bags } from '../../src/modules/boost/bags.ts';
import type { Hit } from '../../src/modules/swing/solid.ts';
import type { Run } from '../../src/modules/swing/runs.ts';
import { wgs84ToSvy21, svy21ToWorld } from '../../src/world/grid.ts';
import type { Tile } from '../../src/world/tilefile.ts';
import { open, tiles } from './fly.ts';

const at = (lat: number, lon: number): { x: number; z: number } => { const { e, n } = wgs84ToSvy21(lat, lon); return svy21ToWorld(e, n); };
/** Where, and how far from there the player goes before turning back, in metres. */
const PLACES: Record<string, { x: number; z: number; far: number }> = {
  shenton: { ...at(1.2782, 103.8493), far: 300 },
  chinatown: { ...at(1.2832, 103.8442), far: 300 },
  orchard: { ...at(1.3025, 103.8370), far: 400 },
  toapayoh: { ...at(1.3345, 103.8500), far: 350 },
};
const ROUNDS = 24;
const LASTS = 60;
/** Seconds between two looks, how far it sees a bag, and how roughly it steers, in radians. */
const PLAYERS = {
  'handy         ': { looks: 0.3, sees: 170, rough: 0.16, view: 0.75 },
  'clumsy        ': { looks: 0.6, sees: 120, rough: 0.45, view: 0.6 },
  'only holds    ': { looks: 0.3, sees: 0, rough: 0, view: 0 },
  'doesn’t look  ': { looks: 0.3, sees: 0, rough: 0.16, view: 0 },
};
const id = process.argv[2];

async function play(name: string): Promise<string> {
  const place = PLACES[name]!;
  const run = { from: place, through: [{ x: place.x + 1, z: place.z }] } as unknown as Run;
  const { physics, solid, floor } = await open(run, place.far + 500);
  const all: Tile[] = [];
  for await (const tile of tiles('traffic', (x, z) => Math.hypot(x - place.x, z - place.z) < place.far + 250)) all.push(tile);
  while (solid.prepare(place.x, place.z, 1200) > 0);
  const hit: Hit = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, distance: 0 };
  const [was, step] = [physics.position.clone(), physics.position.clone()];
  const out: string[] = [];
  for (const [who, player] of Object.entries(PLAYERS)) {
    let [through, fast] = [0, 0];
    let [got, groups, runs, zero, first] = [0, 0, 0, 0, 0];
    const heights: number[] = [];
    let state = 11;
    const chance = (): number => (state = (state * 48271) % 2147483647) / 2147483647;
    for (let round = 0; round < ROUNDS; round++) {
      boost.stop();
      const bags = new Bags();
      for (const tile of all) bags.add(tile);
      const turn = (round / ROUNDS) * 2 * Math.PI;
      const [x, z] = [place.x + Math.sin(turn * 3) * place.far * 0.4, place.z + Math.cos(turn * 3) * place.far * 0.4];
      physics.drop(x, floor(x, z) + 60, z, turn);
      let [yaw, looks, hold, change, sx, sz, caught, last] = [turn, 0, true, 2, 0, 0, 0, -9];
      for (let t = 0; t < LASTS; t += 1 / 60) {
        const { position: p } = physics;
        const off = physics.heading - yaw;
        yaw += Math.atan2(Math.sin(off), Math.cos(off)) * 0.08;
        if ((looks -= 1 / 60) <= 0) {
          looks = player.looks;
          let best: { x: number; z: number } | null = null;
          let least = player.sees;
          if (player.sees) for (const bag of bags.hanging('otter')) {
            const [dx, dy, dz] = [bag.x - p.x, bag.y - p.y, bag.z - p.z];
            const far = Math.hypot(dx, dy, dz);
            const aside = Math.atan2(dx, -dz) - yaw;
            if (far >= least || Math.abs(Math.atan2(Math.sin(aside), Math.cos(aside))) > player.view) continue;
            if (far > 1 && solid.ray(p.x, p.y, p.z, dx / far, dy / far, dz / far, far, hit)) continue;
            least = far;
            best = bag;
          }
          [sx, sz] = [0, 0];
          const home = Math.hypot(p.x - place.x, p.z - place.z) > place.far ? place : null;
          const to = home ?? best;
          if (to) {
            const way = Math.atan2(to.x - p.x, p.z - to.z) + (chance() - 0.5) * 2 * player.rough;
            [sx, sz] = [Math.sin(way), -Math.cos(way)];
          } else if (player.rough && chance() < 0.3) {
            const way = yaw + (chance() - 0.5) * 1.6;
            [sx, sz] = [Math.sin(way) * 0.7, -Math.cos(way) * 0.7];
          }
        }
        if (player.rough && (change -= 1 / 60) <= 0) {
          hold = !hold;
          change = hold ? 1.2 + chance() * 3 : 0.25 + chance() * 0.35;
        }
        bags.follow(1 / 60, p.x, p.y, p.z);
        physics.lure = bags.next(p.x, p.y, p.z, Math.sin(physics.heading), -Math.cos(physics.heading));
        boost.update(1 / 60);
        physics.boost = boost.level;
        if (boost.level > 0) fast += 1 / 60;
        const { mode } = physics;
        was.copy(p);
        physics.update(1 / 60, { x: sx, z: sz, hold, look: yaw });
        step.copy(p).sub(was);
        const gone = step.length();
        // Clambering over a ledge goes through its rim on purpose.
        // The first moment is spent getting out of whatever tower stands where it starts.
        if (t > 0.5 && gone > 0.01 && mode !== 'wall' && physics.mode !== 'wall' && solid.ray(was.x, was.y, was.z, step.x / gone, step.y / gone, step.z / gone, gone, hit)) through++;
        if (physics.mode === 'rope') heights.push(physics.height);
        bags.now += 1 / 60;
        if (bags.take('otter', p.x, p.y, p.z, physics.speed)) {
          if (!caught++) first += t;
          // Bags of one row come right after each other.
          if (t - last > 3) groups++;
          last = t;
          boost.start();
        }
      }
      got += caught;
      runs++;
      if (!caught) [zero, first] = [zero + 1, first + LASTS];
    }
    heights.sort((a, b) => a - b);
    const share = (q: number): number => Math.round(heights[Math.floor(heights.length * q)] ?? 0);
    out.push(`${who}: ${(got / runs / (LASTS / 60)).toFixed(1)} bags in ${(groups / runs / (LASTS / 60)).toFixed(1)} places a minute, the first after ${Math.round(first / runs)} s, none in ${zero} of ${runs} minutes; on the string ${share(0.1)}, ${share(0.5)}, ${share(0.9)} m up; fast ${Math.round((100 * fast) / runs / LASTS)}% of the time; through walls ${through}`);
  }
  return `${name}\n  ${out.join('\n  ')}`;
}

if (id) console.log(await play(id));
else await Promise.all(Object.keys(PLACES).map((name) => new Promise((done) => spawn(process.execPath, [import.meta.filename, name], { stdio: 'inherit' }).on('exit', done))));
