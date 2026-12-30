import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import type { Tile } from '../src/world/tilefile.ts';
import { parseTileId, tileOrigin, worldToTile } from '../src/world/grid.ts';
import { SURFACES } from '../src/world/surfaces.ts';
import { readFileSync } from 'node:fs';
import { NoToneMapping } from 'three';
import { createEmitter } from '../src/core/events.ts';
import { Beast } from '../src/modules/swing/beast.ts';
import { arrivalHeight, findArrival } from '../src/modules/swing/arrival.ts';
import { City } from '../src/modules/swing/city.ts';
import { clearLeaves, createPlantMaterial } from '../src/modules/trees/material.ts';
import { Perches } from '../src/modules/swing/perches.ts';
import { SwingCamera } from '../src/modules/swing/camera.ts';
import { SwingPhysics, type Deck } from '../src/modules/swing/physics.ts';
import type { Perch } from '../src/modules/swing/perches.ts';
import { Lesson } from '../src/modules/swing/lesson.ts';
import { sendOff } from '../src/modules/swing/boss.ts';
import { Missions, type Records, type Result } from '../src/modules/swing/missions.ts';
import { starsIn } from '../src/modules/swing/records.ts';
import { Pups, PUPS, wayTo, type Pup } from '../src/modules/swing/pups.ts';
import { placeOf } from '../src/modules/swing/raft.ts';
import { roundOf, Thief } from '../src/modules/swing/thief.ts';
import { challenge, challengeIn, medalFor, RUNS, runCalled, task } from '../src/modules/swing/runs.ts';
import { mayWear, TOWELS } from '../src/modules/swing/towels.ts';
import { Score } from '../src/modules/swing/score.ts';
import { PLACES } from '../src/modules/screens/places.ts';
import { Pilot } from '../src/modules/swing/pilot.ts';
import { packTrail, readTrail, Recorder, type Step } from '../src/modules/swing/trail.ts';
import { CLIP, Playback, Reel } from '../src/modules/swing/reel.ts';
import { Solid, type Hit } from '../src/modules/swing/solid.ts';
import { Uplift } from '../src/modules/swing/uplift.ts';

const [tx, ty] = [120, 115];
const o = tileOrigin(tx, ty);
const road = SURFACES.find((s) => s.name === 'road')!;
const flat = { groundAt: () => ({ height: 3, surface: road, nx: 0, ny: 1, nz: 0, deck: false }) };

/** Upright boxes from x0 to x1 and z0 to z1, in metres from the corner of the tile. */
function city(boxes: [x0: number, x1: number, z0: number, z1: number, top: number][]): Solid {
  const position: number[] = [];
  const index: number[] = [];
  for (const [x0, x1, z0, z1, top] of boxes) {
    const at = position.length / 3;
    for (const y of [3, top]) for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]] as const) position.push(x, y, z);
    const quad = (a: number, b: number, c: number, d: number): void => void index.push(at + a, at + b, at + c, at + a, at + c, at + d);
    for (let i = 0; i < 4; i++) quad(i, (i + 1) % 4, 4 + ((i + 1) % 4), 4 + i);
    quad(4, 5, 6, 7);
  }
  const solid = new Solid();
  solid.add({ layer: 'buildings', tx, ty, meshes: [{ material: 'facade', position: new Float32Array(position), index: new Uint32Array(index) }] } as unknown as Tile);
  while (solid.prepare(o.x + 128, o.z + 128) > 0);
  return solid;
}
/** A street that runs north between two rows of towers. */
const street = (): Solid => city([[90, 115, 5, 250, 70], [141, 166, 5, 250, 70]]);

function mission(records: Records = {}): { missions: Missions; over: Result[]; records: Records } {
  const over: Result[] = [];
  return { missions: new Missions(records, { say: () => {}, send: () => {}, cheer: () => {}, grab: () => {}, count: () => {}, over: (result) => over.push(result) }), over, records };
}
/** Gives how many seconds it took until it was over, or all of them. */
function wait(missions: Missions, physics: SwingPhysics, seconds: number): number {
  for (let t = 0; t < seconds; t += 1 / 20) {
    if (!missions.run) return t;
    missions.update(1 / 20, physics);
  }
  return seconds;
}

describe('swinging', () => {
  it('finds walls and roofs where they are drawn', () => {
    expect(worldToTile(o.x + 1, o.z + 1)).toEqual({ tx, ty });
    const solid = street();
    const hit: Hit = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, distance: 0 };
    expect(solid.ray(o.x + 128, 20, o.z + 100, 1, 0, 0, 60, hit)).toBe(true);
    expect(hit.distance).toBeCloseTo(13, 3);
    expect(hit.nx).toBeCloseTo(-1, 5);
    expect(solid.ray(o.x + 150, 90, o.z + 100, 0, -1, 0, 60, hit)).toBe(true);
    expect(hit.y).toBeCloseTo(70, 3);
    solid.remove('buildings', tx, ty);
    expect(solid.ray(o.x + 128, 20, o.z + 100, 1, 0, 0, 60, hit)).toBe(false);
  });

  it('swings the length of a street without touching it or a wall', () => {
    const physics = new SwingPhysics(flat, street());
    physics.place(o.x + 128, 3, o.z + 240, 0);
    const pilot = new Pilot([[o.x + 128, o.z + 20]]);
    const seen: string[] = [];
    physics.onHappening = (what) => seen.push(what);
    let time = 0;
    let highest = 0;
    for (; time < 20 && !pilot.done; time += 1 / 60) {
      physics.update(1 / 60, pilot.steer(physics));
      expect(Math.abs(physics.position.x - o.x - 128)).toBeLessThan(13);
      highest = Math.max(highest, physics.height);
    }
    expect(pilot.done).toBe(true);
    expect(time).toBeLessThan(12);
    expect(seen.filter((s) => s === 'tie').length).toBeGreaterThan(1);
    // High enough to see the city between two swings.
    expect(highest).toBeGreaterThan(30);
    expect(seen).not.toContain('land');
  });

  it('gets whole swings out of short taps', () => {
    const physics = new SwingPhysics(flat, street());
    physics.place(o.x + 128, 3, o.z + 240, 0);
    let [catches, highest] = [0, 0];
    physics.onHappening = (what) => { if (what === 'catch') catches++; };
    for (let i = 0; i < 9 * 60; i++) {
      physics.update(1 / 60, { x: 0, z: 0, hold: i % 60 < 12 });
      highest = Math.max(highest, physics.height);
    }
    expect(catches).toBeGreaterThan(1);
    expect(highest).toBeGreaterThan(15);
  });

  it('turns right round with the stick pulled back', () => {
    const physics = new SwingPhysics(flat, new Solid());
    physics.drop(o.x + 128, 60, o.z + 128, 0);
    for (let i = 0; i < 90; i++) physics.update(1 / 60, { x: 0, z: 0, hold: false });
    expect(physics.gliding).toBe(true);
    // The camera turns along, so back is always against the flight.
    let time = 0;
    for (; time < 3 && physics.velocity.z < 10; time += 1 / 60) physics.update(1 / 60, { x: -Math.sin(physics.heading), z: Math.cos(physics.heading), hold: true });
    expect(time).toBeLessThan(2);
    expect(physics.height).toBeGreaterThan(35);
  });

  it('is pulled up over trees where there are no walls', () => {
    const trees: Perch[] = [];
    for (let i = 0; i < 12; i++) trees.push({ x: o.x + (i % 2 ? 120 : 136), y: 14, z: o.z + 240 - i * 20 });
    const physics = new SwingPhysics(flat, new Solid(), { near: (_x, _z, _reach, found) => trees.forEach(found) });
    physics.place(o.x + 128, 3, o.z + 250, 0);
    const pilot = new Pilot([[o.x + 128, o.z + 40]]);
    let ties = 0;
    let highest = 0;
    physics.onHappening = (what) => { if (what === 'tie') ties++; };
    for (let t = 0; t < 15 && !pilot.done; t += 1 / 60) {
      physics.update(1 / 60, pilot.steer(physics));
      highest = Math.max(highest, physics.height);
    }
    expect(pilot.done).toBe(true);
    expect(ties).toBeGreaterThan(0);
    // Well above the tops, not through the leaves.
    expect(highest).toBeGreaterThan(22);
  });

  it('walks where the stick points without leaving the ground', () => {
    const physics = new SwingPhysics(flat, street());
    physics.place(o.x + 128, 3, o.z + 240, 0);
    for (let i = 0; i < 120; i++) {
      physics.update(1 / 60, { x: 0, z: -0.3, hold: false });
      expect(physics.mode).toBe('ground');
    }
    expect(o.z + 240 - physics.position.z).toBeGreaterThan(4);
    expect(o.z + 240 - physics.position.z).toBeLessThan(6);
  });

  it('turns the same way on the string and off it, further the further the stick goes', () => {
    const turned = (rope: boolean, stick: number): number => {
      const physics = new SwingPhysics(flat, new Solid(), rope ? { near: (x, z, _reach, found) => found({ x: x + 4, y: 100, z: z - 24 }) } : null);
      physics.place(o.x + 128, 60, o.z + 128, 0);
      physics.update(1 / 60, { x: 0, z: 0, hold: false });
      physics.mode = 'air';
      physics.velocity.set(0, 0, -18);
      for (let i = 0; i < 48; i++) {
        const h = Math.atan2(physics.velocity.x, -physics.velocity.z);
        physics.update(1 / 60, { x: Math.cos(h) * stick, z: Math.sin(h) * stick, hold: rope });
      }
      expect(physics.rope !== null).toBe(rope);
      return Math.atan2(physics.velocity.x, -physics.velocity.z);
    };
    for (const rope of [false, true]) {
      expect(turned(rope, 1)).toBeGreaterThan(0.7);
      expect(turned(rope, 0.4)).toBeGreaterThan(0.2);
      expect(turned(rope, 0.4)).toBeLessThan(turned(rope, 1) * 0.65);
      expect(turned(rope, -1)).toBeLessThan(-0.7);
    }
  });

  it('has nothing to hold on to in the open', () => {
    const physics = new SwingPhysics(flat, new Solid());
    physics.place(o.x + 128, 3, o.z + 128, 0);
    physics.update(1 / 60, { x: 0, z: 0, hold: false });
    for (let i = 0; i < 240; i++) {
      physics.update(1 / 60, { x: 0, z: 0, hold: true });
      expect(physics.rope).toBeNull();
    }
    // It jumps once and then runs.
    expect(o.z + 128 - physics.position.z).toBeGreaterThan(20);
  });

  it('lands on a roof and stands still there', () => {
    const physics = new SwingPhysics(flat, street());
    physics.place(o.x + 153, 80, o.z + 100, 0);
    physics.mode = 'air';
    for (let i = 0; i < 180; i++) physics.update(1 / 60, { x: 0, z: 0, hold: false });
    expect(physics.mode).toBe('ground');
    expect(physics.position.y).toBeCloseTo(70.95, 1);
    expect(physics.speed).toBeLessThan(0.1);
  });

  it('swims, leaps along and climbs out at the other side', () => {
    const water = SURFACES.find((s) => s.name === 'water')!;
    const wet = (x: number): boolean => x > o.x + 130 && x < o.x + 200;
    const bay = { groundAt: (x: number) => ({ height: wet(x) ? 0.8 : 3, surface: wet(x) ? water : road, nx: 0, ny: 1, nz: 0, deck: false }) };
    const physics = new SwingPhysics(bay, new Solid());
    physics.place(o.x + 125, 3, o.z + 128, Math.PI / 2);
    const seen: string[] = [];
    physics.onHappening = (what) => seen.push(what);
    for (let i = 0; i < 600 && physics.position.x < o.x + 215; i++) {
      physics.update(1 / 60, { x: 1, z: 0, hold: true });
      expect(physics.position.y).toBeGreaterThan(0);
    }
    expect(seen).toContain('splash');
    expect(seen).toContain('leap');
    expect(physics.position.x).toBeGreaterThan(o.x + 214);
  });

  it('runs up a wall and over its edge for as long as one holds on', () => {
    const physics = new SwingPhysics(flat, city([[140, 190, 5, 250, 70]]));
    physics.place(o.x + 136, 3, o.z + 128, Math.PI / 2);
    for (let i = 0; i < 600 && physics.position.y < 70.5; i++) physics.update(1 / 60, { x: 1, z: 0, hold: true });
    expect(physics.position.y).toBeGreaterThan(70);
    for (let i = 0; i < 120; i++) physics.update(1 / 60, { x: 0, z: 0, hold: false });
    expect(physics.mode).toBe('ground');
    expect(physics.position.y).toBeCloseTo(70.95, 1);
  });

  it.each([['left', [100, 125, 90, 140]], ['right', [131, 156, 90, 140]]] as const)('climbs the wall ahead in a corner with a wall on the %s', (_side, [x0, x1, z0, z1]) => {
    const solid = city([[90, 170, 80, 90, 60], [x0, x1, z0, z1, 60]]);
    const physics = new SwingPhysics(flat, solid);
    // Right against the side wall, and in the air already.
    physics.drop(o.x + (x1 === 125 ? 125.5 : 130.5), 12, o.z + 92, 0);
    let top = 0;
    for (let i = 0; i < 60 * 3; i++) {
      physics.update(1 / 60, { x: 0, z: -1, hold: true });
      top = Math.max(top, physics.position.y);
    }
    expect(top).toBeGreaterThan(40);
  });

  it('climbs out of a courtyard after a single tap at the wall', () => {
    const court = city([[90, 118, 60, 200, 40], [138, 166, 60, 200, 40], [118, 138, 60, 118, 40], [118, 138, 138, 200, 40]]);
    const physics = new SwingPhysics(flat, court);
    physics.place(o.x + 128, 3, o.z + 121, 0);
    for (let i = 0; i < 6 * 60; i++) physics.update(1 / 60, { x: 0, z: i < 60 ? -1 : 0, hold: i > 5 && i < 20 });
    expect(physics.position.y).toBeGreaterThan(40);
  });

  it('leaps off a wall with the stick pulled back', () => {
    const physics = new SwingPhysics(flat, city([[90, 166, 60, 100, 70]]));
    physics.place(o.x + 128, 3, o.z + 102, 0);
    for (let i = 0; i < 90; i++) physics.update(1 / 60, { x: 0, z: i < 30 ? -1 : 0, hold: i > 5 && i < 20 });
    expect(physics.mode).toBe('wall');
    for (let i = 0; i < 40; i++) physics.update(1 / 60, { x: 0, z: 1, hold: false });
    expect(physics.mode).toBe('air');
    expect(physics.position.z - o.z).toBeGreaterThan(104);
  });

  it('jumps where one looks from a stand', () => {
    const physics = new SwingPhysics(flat, city([]));
    physics.place(o.x + 128, 3, o.z + 128, 0);
    for (let i = 0; i < 40; i++) physics.update(1 / 60, { x: 0, z: 0, hold: i > 5 && i < 12, look: Math.PI / 2 });
    expect(physics.position.x - o.x).toBeGreaterThan(129);
    expect(physics.position.z - o.z).toBeCloseTo(128, 1);
  });

  it('shows the next kopi to someone who stands still, and leaves the view alone while it is dragged', () => {
    const solid = city([]);
    const physics = new SwingPhysics(flat, solid);
    physics.place(o.x + 128, 3, o.z + 128, 0);
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => {} }));
    const view = new SwingCamera(new PerspectiveCamera(), solid);
    view.snap(physics);
    const behind = { x: o.x + 128, z: o.z + 400 };
    for (let i = 0; i < 60; i++) {
      view.look(1, 0);
      view.update(1 / 60, physics, 3, behind);
    }
    expect(view.turned).toBe(true);
    expect(view.yaw).toBeCloseTo(0.3, 2);
    for (let i = 0; i < 180; i++) view.update(1 / 60, physics, 3, behind);
    expect(Math.cos(view.yaw)).toBeLessThan(-0.98);
  });

  it('sees the otter from the first moment, also with a wall right behind it', () => {
    const solid = city([[90, 160, 121, 160, 70]]);
    const physics = new SwingPhysics(flat, solid);
    physics.place(o.x + 125, 3, o.z + 120, 0);
    const camera = new PerspectiveCamera();
    const view = new SwingCamera(camera, solid);
    view.snap(physics);
    view.update(1 / 60, physics, 3);
    expect(view.cramped).toBe(false);
    expect(camera.position.distanceTo(physics.position)).toBeGreaterThan(3);
  });

  it('comes in where there is something to see, and stays put where that is so already', () => {
    const at = { x: o.x + 125, y: 48, z: o.z + 120, heading: 0 };
    const open = city([[10, 20, 10, 20, 30]]);
    expect(findArrival(open, () => 3, at)).toEqual(at);
    // A tower right ahead.
    const blocked = city([[100, 150, 70, 100, 90]]);
    const found = findArrival(blocked, () => 3, at);
    expect(found).not.toEqual(at);
    const hit = {} as Hit;
    expect(blocked.ray(found.x, found.y, found.z, Math.sin(found.heading), 0, -Math.cos(found.heading), 60, hit)).toBe(false);
  });

  it('comes in under the glass of Jewel, not through it', () => {
    const jewel = PLACES.find(({ name }) => name === 'Jewel')!;
    expect(arrivalHeight(jewel.x, jewel.z)).toBeLessThan(25);
    expect(arrivalHeight(o.x, o.z)).toBe(45);
  });

  it('moves evenly at any frame rate', () => {
    for (const rate of [30, 59.94, 60, 90, 144]) {
      const physics = new SwingPhysics(flat, new Solid());
      physics.place(o.x + 128, 60, o.z + 128, 0);
      physics.mode = 'air';
      physics.velocity.set(20, 0, 0);
      let before = physics.position.x;
      for (let i = 0; i < 20; i++) {
        physics.update(1 / rate, { x: 0, z: 0, hold: false });
        expect((physics.position.x - before) * rate).toBeCloseTo(20, 0);
        before = physics.position.x;
      }
    }
  });

  it('turns over in the air, and not on the ground or on the string', () => {
    const physics = new SwingPhysics(flat, street());
    physics.place(o.x + 128, 3, o.z + 240, 0);
    expect(physics.whirl(0.7)).toBe(false);
    physics.drop(o.x + 128, 40, o.z + 240, 0);
    physics.update(1 / 60, { x: 0, z: 0, hold: false });
    expect(physics.whirl(0.7)).toBe(true);
    for (let i = 0; i < 30; i++) {
      physics.update(1 / 60, { x: 0, z: 0, hold: true });
      expect(physics.rope).toBe(null);
    }
    for (let i = 0; i < 240 && !physics.rope; i++) physics.update(1 / 60, { x: 0, z: 0, hold: true });
    expect(physics.rope).not.toBe(null);
    expect(physics.whirl(0.7)).toBe(false);
  });

  it('counts tricks in a row for more, until the next landing', () => {
    const ended: number[][] = [];
    const score = new Score(200, { show: () => {}, ended: (streak, run, best) => ended.push([streak, run, Number(best)]) });
    const physics = new SwingPhysics(flat, street());
    score.trick('somersault');
    score.trick('twist');
    score.trick('twist');
    expect(score.points).toBe(100 + 240 + 180);
    score.happening('land', physics);
    // A quarter on top for a soft landing.
    expect(ended).toEqual([[3, 650, 1]]);
    expect(score.streak).toBe(0);
  });

  it('knows which tricks go together', () => {
    const shown: string[] = [];
    const score = new Score(0, { show: ({ text }) => shown.push(text), ended: () => {} });
    for (const trick of ['somersault', 'twist', 'roll'] as const) score.trick(trick);
    // Twist and barrel roll would be one too, but the grander one counts.
    expect(shown).toEqual(['Somersault', 'Twist', 'Barrel roll', 'Rojak']);
    score.trick('backflip');
    expect(shown.slice(4)).toEqual(['Backflip', 'Whole hawker centre']);
    // That used them all up.
    score.trick('backflip');
    score.trick('backflip');
    expect(shown.slice(6)).toEqual(['Backflip', 'Backflip']);
    score.trick('backflip');
    expect(shown.at(-1)).toBe('Kueh lapis');
  });

  it('lands on the roof of a bus, goes along with it, and jumps off with its speed', () => {
    const physics = new SwingPhysics(flat, new Solid());
    physics.drop(o.x + 128, 12, o.z + 200, 0);
    physics.velocity.set(0, 0, 0);
    const bus: Deck = { of: 'bus', x: o.x + 128, z: o.z + 200, top: 7.4, heading: 0, length: 12, width: 2.5, speed: 10 };
    const move = (hold: boolean): void => {
      bus.z -= bus.speed / 60;
      physics.moveDecks([{ ...bus }]);
      physics.update(1 / 60, { x: 0, z: 0, hold });
    };
    for (let i = 0; i < 200 && !physics.carrier; i++) {
      // It waits underneath.
      bus.z = physics.position.z + bus.speed / 60;
      move(false);
    }
    expect(physics.carrier?.of).toBe('bus');
    const ahead = physics.position.z - bus.z;
    // At its very edge.
    physics.position.x = bus.x + 1.8;
    for (let i = 0; i < 120; i++) move(false);
    expect(physics.position.z - bus.z).toBeCloseTo(ahead, 0);
    expect(physics.position.y).toBeGreaterThan(7.4);
    expect(physics.position.x - bus.x).toBeGreaterThan(0.25);
    expect(physics.position.x - bus.x).toBeLessThan(0.4);
    move(true);
    for (let i = 0; i < 5; i++) move(false);
    expect(physics.mode).toBe('air');
    expect(physics.velocity.z).toBeLessThan(-8);
  });

  it('spills kopi on a hard landing and not on a soft one', () => {
    const { missions, over } = mission();
    const run = runCalled('spill')!;
    const physics = new SwingPhysics(flat, street());
    missions.begin(run);
    expect(missions.waits).toBe(true);
    // Nothing counts before the start.
    physics.impact = 40;
    missions.happening('land', physics);
    expect(missions.full).toBe(1);
    wait(missions, physics, 3.1);
    expect(missions.waits).toBe(false);
    physics.impact = 10;
    missions.happening('land', physics);
    expect(missions.full).toBe(1);
    physics.impact = 40;
    missions.happening('land', physics);
    const { full } = missions;
    expect(full).toBeLessThan(0.95);
    // What comes right after it is the same bump.
    missions.happening('land', physics);
    expect(missions.full).toBe(full);
    expect(missions.got(PLACES[0] as never)).toBe(false);
    expect(missions.got(run.through[0]!)).toBe(true);
    expect(over[0]).toMatchObject({ value: full, medal: 'silver', best: true });
    expect(missions.run).toBe(null);
  });

  it('has the bus arrive when the time is up, unless something is in its way', () => {
    const physics = new SwingPhysics(flat, street());
    for (const run of RUNS.filter(({ kind }) => kind === 'bus')) {
      const { missions, over } = mission();
      missions.begin(run);
      expect(missions.bus!.time()).toBeGreaterThan(run.medals[1]);
      wait(missions, physics, 3);
      const seconds = wait(missions, physics, 200);
      expect(Math.abs(seconds - run.seconds)).toBeLessThan(2);
      expect(over[0]).toMatchObject({ value: null, medal: null });
    }
    const { missions } = mission();
    missions.begin(runCalled('bay')!);
    for (let i = 0; i < 600; i++) missions.update(1 / 20, physics, 0);
    expect(missions.bus!.speed).toBeLessThan(1);
  });

  it('keeps the best of each mission and says what a friend has to beat', () => {
    const { missions, over, records } = mission({ merlion: 50 });
    const run = runCalled('merlion')!;
    const physics = new SwingPhysics(flat, street());
    for (const [seconds, medal, best] of [[40, 'gold', true], [70, 'bronze', false]] as const) {
      missions.begin(run);
      wait(missions, physics, 3 + seconds);
      missions.got(run.through[0]!);
      expect(over.at(-1)).toMatchObject({ medal, best });
    }
    expect(records.merlion).toBeCloseTo(40, 0);
    expect(starsIn(records)).toBe(3);
    const link = new URL(challenge(run, 41.26));
    expect(link.searchParams.has('swing')).toBe(true);
    expect(challengeIn(link.searchParams)).toEqual({ run, beat: 41.3, trail: null });
    expect(challengeIn(new URLSearchParams('run=merlion&beat=lots'))).toEqual({ run, beat: null, trail: null });
    expect(challengeIn(new URLSearchParams('run=nothing'))).toBe(null);
  });

  it('hands out missions that can be won, with medals in the right order', () => {
    expect(new Set(RUNS.map(({ id }) => id)).size).toBe(RUNS.length);
    for (const run of RUNS) {
      const [gold, silver, bronze] = run.medals;
      expect([medalFor(run, gold), medalFor(run, silver), medalFor(run, bronze)]).toEqual(['gold', 'silver', 'bronze']);
      expect(sendOff(run.id)).not.toBe('');
      expect(['show', 'chase', 'lizard'].includes(run.kind)).toBe(run.through.length === 0);
    }
    // Every cape can be earned.
    expect(TOWELS.at(-1)!.stars).toBeLessThanOrEqual(RUNS.length * 3);
  });

  it('never tells anyone to walk who is up in the air', () => {
    vi.stubGlobal('document', { body: { classList: { toggle: () => {} } } });
    const said: string[] = [];
    const lesson = new Lesson(true, { show: (words) => said.push(String(words[0])), learned: () => {}, finish: () => {} });
    lesson.start();
    const physics = new SwingPhysics(flat, street());
    physics.drop(o.x + 128, 60, o.z + 240, 0);
    physics.update(1 / 60, { x: 0, z: 0, hold: false });
    lesson.update(1 / 60, physics, { aside: 0 } as never);
    expect(said.at(-1)).toBe('Now hold the button down to swing');
    vi.unstubAllGlobals();
  });
});

describe('coming off the bike', () => {
  const tileAt = (x: number, y: number): Tile => ({ layer: 'buildings', tx: x, ty: y, meshes: [{
    material: 'facade', position: new Float32Array([10, 3, 10, 10, 60, 10, 200, 3, 10]), index: new Uint32Array([0, 1, 2]),
  }] } as unknown as Tile);
  const wallAt = (solid: Solid, x: number, y: number): boolean => {
    const at = tileOrigin(x, y);
    return solid.ray(at.x + 30, 10, at.z + 30, 0, 0, -1, 40, {} as Hit);
  };

  it('reads the walls that were there first, hears of new ones, and forgets them all afterwards', async () => {
    const events = createEmitter();
    const solid = new Solid();
    const asked: string[] = [];
    const world = {
      loaded: (layer: string) => (layer === 'buildings' ? [`${tx + 1}_${ty}`, `${tx}_${ty}`] : []),
      read: async (_layer: string, id: string) => {
        asked.push(id);
        return tileAt(...(id.split('_').map(Number) as [number, number]));
      },
    };
    const around = new City(world, events, solid, new Perches());
    const ready = async (): Promise<void> => {
      for (let i = 0; i < 50 && around.prepare(o.x + 20, o.z + 20, 600) > 0; i++) await Promise.resolve();
    };
    around.open();
    expect(around.prepare(o.x + 20, o.z + 20, 90)).toBeGreaterThan(0);
    await ready();
    expect(asked).toEqual([`${tx}_${ty}`, `${tx + 1}_${ty}`]);
    expect(wallAt(solid, tx, ty)).toBe(true);
    events.emit('tile-loaded', tileAt(tx, ty + 1));
    await ready();
    expect(wallAt(solid, tx, ty + 1)).toBe(true);
    events.emit('tile-unloaded', { layer: 'buildings', tx, ty });
    expect(wallAt(solid, tx, ty)).toBe(false);
    around.close();
    expect(wallAt(solid, tx + 1, ty)).toBe(false);
    events.emit('tile-loaded', tileAt(tx, ty));
    expect(around.prepare(o.x + 20, o.z + 20)).toBe(0);
    expect(wallAt(solid, tx, ty)).toBe(false);
  });

  it('stops at a wall further on that was there before the otter came out', async () => {
    const solid = new Solid();
    // A tower right across the way, in the tile two further on.
    const far = { layer: 'buildings', tx, ty: ty - 2, meshes: [{
      material: 'facade', position: new Float32Array([0, 3, 100, 256, 3, 100, 256, 200, 100, 0, 200, 100]), index: new Uint32Array([0, 1, 2, 0, 2, 3]),
    }] } as unknown as Tile;
    const south = tileOrigin(tx, ty - 2);
    const north = Math.sign(south.z - o.z);
    // Nearer ones without a building go first. All but the otter's own arrive once it is on its way.
    let takeOff = (): void => {};
    const flying = new Promise<void>((resolve) => { takeOff = resolve; });
    const empty = [0, -1, 1, -2, 2].flatMap((x) => [0, -1, 1].map((y) => `${tx + x}_${ty + y}`));
    const world = {
      loaded: (layer: string) => (layer === 'buildings' ? [...empty, `${tx}_${ty - 2}`] : []),
      read: async (_layer: string, id: string) => {
        if (id !== `${tx}_${ty}`) await flying;
        const at = parseTileId(id);
        return id === `${tx}_${ty - 2}` ? far : { layer: 'buildings', ...at, meshes: [] } as unknown as Tile;
      },
    };
    const around = new City(world, createEmitter(), solid, new Perches());
    around.open();
    // All that the ride waits for before it lets the otter go.
    for (let i = 0; i < 50 && around.prepare(o.x + 128, o.z + 128, 90) > 0; i++) await Promise.resolve();
    takeOff();
    const physics = new SwingPhysics(flat, solid);
    physics.drop(o.x + 128, 90, o.z + 128, north < 0 ? 0 : Math.PI);
    const wall = south.z + 100;
    for (let i = 0; i < 60 * 40 && physics.mode !== 'wall'; i++) {
      physics.update(1 / 60, { x: 0, z: north, hold: true });
      // The reading goes on between two frames.
      await Promise.resolve();
      expect((physics.position.z - wall) * north).toBeLessThan(0.5);
      if ((wall - physics.position.z) * north < 3) break;
    }
    expect(solid.ray(o.x + 128, 90, wall - 20 * north, 0, 0, north, 40, {} as Hit)).toBe(true);
    around.close();
  });

  it('carries on without a tile that can’t be read', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const world = { loaded: () => [`${tx}_${ty}`], read: () => Promise.reject(new Error('gone')) };
    const around = new City(world, createEmitter(), new Solid(), new Perches());
    around.open();
    for (let i = 0; i < 50 && around.prepare(o.x, o.z) > 0; i++) await Promise.resolve();
    expect(around.prepare(o.x, o.z)).toBe(0);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it('leaves the plants’ shader as it was on the bike', () => {
    vi.stubGlobal('document', { createElement: () => ({ getContext: () => null }) });
    const { material } = createPlantMaterial(NoToneMapping);
    vi.unstubAllGlobals();
    const { version } = material;
    clearLeaves(0);
    expect(material.version).toBe(version);
    clearLeaves(5);
    expect(material.defines).toHaveProperty('LEAFLESS');
    clearLeaves(0);
    expect(material.defines).not.toHaveProperty('LEAFLESS');
    expect(material.version).toBeGreaterThan(version);
  });

  it('loads nothing of the game with the ride', () => {
    const text = readFileSync(new URL('../src/modules/swing/index.ts', import.meta.url), 'utf8');
    const own = [...text.matchAll(/^import (?!type).*'(\.\/[^']+)'/gm)].map((found) => found[1]);
    expect(own).toEqual(['./sizes.ts']);
  });
});

describe('knowing where to go', () => {
  it('says what every mission wants, and names each place of it', () => {
    for (const run of RUNS) {
      if (run.kind === 'show') expect(task(run, null)).toBe('Show off with tricks');
      if (run.kind === 'chase') expect([3, 2, 1].map((left) => task(run, null, left))).toEqual(['Catch the mynah', 'Grab it 2 more times', 'One more grab!']);
      if (run.kind === 'lizard') expect([3, 2, 1].map((left) => task(run, null, left))).toEqual(['Land on the lizard’s back', 'Tickle it 2 more times', 'One more tickle!']);
      for (const next of run.through) {
        const words = task(run, next);
        expect(words).toContain(next.name.replace(/^the /, ''));
        // Two short lines of the card on a phone.
        expect(words.length).toBeLessThanOrEqual(48);
      }
    }
  });
});

describe('the mynah', () => {
  const chases = RUNS.filter(({ kind }) => kind === 'chase');
  /** Someone who flies straight at it, so fast, until it has been grabbed so often. Gives the seconds. */
  const chase = (thief: Thief, from: Vector3, fast: number, grabs: number): number => {
    const to = new Vector3();
    for (let t = 0; t < 400; t += 1 / 30) {
      to.subVectors(thief.position, from);
      from.addScaledVector(to.normalize(), fast / 30);
      if (thief.update(1 / 30, from) && thief.grabbed === grabs) return t;
    }
    return Infinity;
  };

  it('has a round for each chase that ends where it begins', () => {
    expect(chases.length).toBeGreaterThan(0);
    for (const run of chases) {
      const round = roundOf(run.id);
      expect(round.length).toBeGreaterThan(40);
      const [first, last] = [round[0]!, round.at(-1)!];
      expect(Math.hypot(first.x - run.from.x, first.z - run.from.z)).toBeLessThan(80);
      expect(Math.hypot(first.x - last.x, first.z - last.z)).toBeLessThan(80);
    }
  });

  it('can be caught by whoever swings slowly, and sooner by whoever is fast', () => {
    for (const run of chases) {
      const round = roundOf(run.id);
      const start = (): Vector3 => new Vector3(round[0]!.x, round[0]!.y, round[0]!.z);
      const [slow, fast] = [16, 26].map((v) => chase(new Thief(round), start(), v, 3)) as [number, number];
      expect(fast).toBeLessThan(run.medals[0]);
      expect(slow).toBeLessThan(run.medals[2]);
      expect(fast).toBeLessThan(slow);
    }
  });

  it('gets away after a grab, and waits for whoever is far behind', () => {
    const round = roundOf(chases[0]!.id);
    const thief = new Thief(round);
    const me = thief.position.clone();
    expect(thief.update(1 / 30, me)).toBe(true);
    for (let t = 0; t < 2; t += 1 / 30) expect(thief.update(1 / 30, me)).toBe(false);
    expect(thief.gap).toBeGreaterThan(40);
    const far = new Vector3(1e4, 0, 1e4);
    for (let t = 0; t < 1; t += 1 / 30) thief.update(1 / 30, far);
    expect(thief.velocity.length()).toBeLessThan(10);
  });

  it('ends the mission with the third grab, or keeps the kopi', () => {
    const physics = new SwingPhysics(flat, street());
    const [run] = chases;
    for (const caught of [true, false]) {
      const { missions, over } = mission();
      missions.begin(run!);
      expect(missions.target).toBe(missions.thief!.goal);
      for (let t = 0; missions.run && t < 200; t += 1 / 20) {
        if (caught) physics.position.copy(missions.thief!.position);
        else physics.position.set(1e4, 0, 1e4);
        missions.update(1 / 20, physics);
      }
      expect(over[0]).toMatchObject(caught ? { medal: 'gold' } : { value: null, medal: null });
      expect(missions.thief).toBe(null);
    }
  });
});

describe('the giant lizard', () => {
  const up = (beast: Beast): Vector3 => new Vector3(beast.deck.x, beast.deck.top + 1, beast.deck.z);
  const step = 1 / 60;

  it('strolls down the street with its back in one piece', () => {
    const beast = new Beast();
    let was = { ...beast.deck };
    for (let t = 0; t < 60; t += step) {
      expect(beast.update(step, up(beast), false)).toBe(null);
      const { deck } = beast;
      expect(Math.hypot(deck.x - was.x, deck.z - was.z)).toBeLessThan(0.15);
      expect(Math.abs(deck.top - was.top)).toBeLessThan(0.05);
      // About as high as a double-decker.
      expect(deck.top - 3).toBeGreaterThan(4);
      expect(deck.top - 3).toBeLessThan(5.5);
      was = { ...deck };
    }
    expect(Math.hypot(was.x - new Beast().deck.x, was.z - new Beast().deck.z)).toBeGreaterThan(150);
  });

  it('is tickled three times, shakes off its rider twice, and then lies down and gives the cart back', () => {
    const beast = new Beast();
    const felt: string[] = [];
    for (let t = 0; t < 40; t += step) {
      // Up there again two seconds after each time it shook.
      const riding = !felt.length || felt.at(-1) !== 'shakes' || t % 4 > 3;
      const now = beast.update(step, up(beast), riding);
      if (now) felt.push(now);
      if (beast.won) break;
    }
    expect(felt).toEqual(['tickled', 'shakes', 'tickled', 'shakes', 'won']);
    for (let t = 0; t < 4; t += step) beast.update(step, up(beast), true);
    expect(beast.look.lie).toBeGreaterThan(0.95);
    expect(beast.look.cart).toBe(1);
    const { s } = beast.look;
    // Then it gets up and strolls on, with whoever is on its back, and the cart stays.
    for (let t = 0; t < 10; t += step) expect(beast.update(step, up(beast), true)).toBe(null);
    expect(beast.look.s).toBeGreaterThan(s + 5);
    expect(beast.look.down).toBeLessThan(s + 1);
  });

  it('is tickled by whoever walks beside it or underneath it, but only once for each time they catch it', () => {
    const f = (beast: Beast): [number, number] => [Math.sin(beast.deck.heading), -Math.cos(beast.deck.heading)];
    // Metres ahead of the place on its back, and to the right, always as far away.
    const by = (beast: Beast, ahead: number, aside: number, high = 4): Vector3 => {
      const [x, z] = f(beast);
      return new Vector3(beast.deck.x + x * ahead - z * aside, high, beast.deck.z + z * ahead + x * aside);
    };
    for (const [ahead, aside] of [[0, 0], [2, 4], [-3, -4], [9, 1.5], [-12, 1]] as const) {
      const beast = new Beast();
      const felt: string[] = [];
      for (let t = 0; t < 20; t += step) {
        const now = beast.update(step, by(beast, ahead, aside), false, true);
        if (now) felt.push(now);
      }
      expect(felt).toEqual(['tickled']);
      expect(beast.fromStreet).toBe(true);
      // A step aside, and back again.
      for (let t = 0; t < 1; t += step) beast.update(step, by(beast, 0, 12), false, true);
      expect(beast.update(0.2, by(beast, ahead, aside), false, true)).toBe('tickled');
    }
    const beast = new Beast();
    // Too far away, on a roof beside it, or flying past.
    for (let t = 0; t < 2; t += step) {
      expect(beast.update(step, by(beast, 0, 8), false, true)).toBe(null);
      expect(beast.update(step, by(beast, 0, 3, 12), false, true)).toBe(null);
      expect(beast.update(step, by(beast, 0, 3), false, false)).toBe(null);
    }
  });

  it('makes room for whoever is underneath as it lies down', () => {
    const beast = new Beast();
    for (let i = 0; i < 3; i++) {
      for (let t = 0; t < 3; t += step) beast.update(step, up(beast), false);
      beast.update(0.2, up(beast), true);
    }
    expect(beast.won).toBe(true);
    const under = new Vector3(beast.deck.x, 4, beast.deck.z);
    for (let t = 0; t < 1.5; t += step) {
      const was = under.clone();
      beast.update(step, under, false, true);
      beast.makeRoom(step, under);
      expect(under.distanceTo(was)).toBeLessThan(0.2);
    }
    expect(Math.hypot(under.x - beast.deck.x, under.z - beast.deck.z)).toBeGreaterThan(2);
  });

  it('never leaves its street, however long nobody comes', () => {
    const beast = new Beast();
    for (let t = 0; t < 700; t += 0.1) beast.update(0.1, up(beast), false);
    expect(beast.speed).toBeLessThan(0.1);
    expect(beast.look.lie).toBeGreaterThan(0.95);
  });

  it('lets an otter land on its back, throws it high into the air, and can be reached again', () => {
    const beast = new Beast();
    const physics = new SwingPhysics(flat, street());
    physics.rides = true;
    const { missions, over } = mission();
    missions.begin(RUNS.find(({ kind }) => kind === 'lizard')!);
    missions.beast = beast;
    const seen: string[] = [];
    let most = 0;
    physics.onHappening = (what) => seen.push(what);
    physics.drop(beast.deck.x, beast.deck.top + 9, beast.deck.z, beast.deck.heading);
    for (let t = 0; t < 60 && !beast.won; t += step) {
      const felt = beast.update(step, physics.position, physics.riding);
      if (felt === 'shakes') physics.toss();
      else if (felt) missions.tickled();
      missions.update(step, physics);
      physics.moveDecks([beast.deck]);
      const [dx, dz] = [beast.deck.x - physics.position.x, beast.deck.z - physics.position.z];
      const far = Math.max(1, Math.hypot(dx, dz));
      physics.update(step, { x: dx / far, z: dz / far, hold: far > 12 || (physics.position.y < beast.deck.top && t % 1 > 0.2) });
      most = Math.max(most, physics.position.y - beast.deck.top);
    }
    expect(beast.tickled).toBe(3);
    expect(most).toBeGreaterThan(12);
    expect(seen.filter((what) => what === 'land').length).toBeGreaterThanOrEqual(3);
    expect(over[0]).toMatchObject({ run: { id: 'lizard' } });
    expect(over[0]!.medal).not.toBe(null);
  });
});

describe('the pups', () => {
  const near = (pup: Pup, up = 0, aside = 0): Vector3 => new Vector3(pup.goal.x + aside, pup.goal.y + up, pup.goal.z);

  it('are ten, each with a name, a hint and a place of its own', () => {
    expect(PUPS).toHaveLength(10);
    for (const key of ['id', 'name', 'hint', 'says', 'colour'] as const) expect(new Set(PUPS.map((pup) => pup[key])).size).toBe(10);
    for (const { name, hint } of PUPS) {
      // The hint doesn't give the name away, and fits a phone.
      expect(hint).not.toContain(name);
      expect(hint.length).toBeLessThanOrEqual(52);
    }
  });

  it('squeak more often the closer one is, and are found once', () => {
    const pups = new Pups();
    const [pup] = PUPS;
    pups.look(pup!);
    const count = (aside: number): number => {
      let n = 0;
      for (let t = 0; t < 6; t += 1 / 30) pups.update(1 / 30, near(pup!, 0, aside), () => n++);
      return n;
    };
    expect(count(200)).toBe(0);
    expect(pups.hunting).toBe(false);
    const [far, close] = [count(70), count(20)];
    expect(far).toBeGreaterThan(0);
    expect(close).toBeGreaterThan(far);
    expect(pups.hunting).toBe(true);
    // Nobody should give up: the arrow comes back.
    count(20);
    expect(pups.hunting).toBe(false);
    pups.update(1 / 30, near(pup!, 40, 20), () => {});
    expect(pups.warmth).toContain('down');
    expect(pups.update(1 / 30, near(pup!), () => {})).toBe(pup);
    expect(pups.seek).toBe(null);
    expect(pups.update(1 / 30, near(pup!), () => {})).toBe(null);
    expect(pups.next(pup!.goal)).not.toBe(pup);
  });

  it('are looked for from close by, and all of them earn a cape', () => {
    const pups = new Pups();
    for (const pup of PUPS) {
      const way = wayTo(pup, { x: 1e5, z: 1e5 })!;
      const metres = Math.hypot(way.x - pup.goal.x, way.z - pup.goal.z);
      expect(metres).toBeGreaterThan(80);
      expect(metres).toBeLessThan(900);
      expect(wayTo(pup, way)).toBe(null);
      expect(pups.all).toBe(false);
      pups.update(1 / 30, near(pup), () => {});
    }
    expect(pups.all).toBe(true);
    expect(pups.next({ x: 0, z: 0 })).toBe(null);
    const cape = TOWELS.find(({ family }) => family)!;
    expect([mayWear(cape, 99, false), mayWear(cape, 0, true)]).toEqual([false, true]);
  });
});

describe("the friend's otter", () => {
  const { from } = RUNS[0]!;
  const flown: Step[] = Array.from({ length: 50 }, (_, i) => ({ x: Math.round(from.x + i * 21), y: 40 + ((i * 7) % 30), z: Math.round(from.z - i * 17), doing: (['rope', 'air', 'glide', 'wall', 'ground', 'swim'] as const)[i % 6]! }));

  it('takes the same way that was flown, out of a link that is not too long', () => {
    expect(readTrail(packTrail(flown))).toEqual(flown);
    const link = new URL(challenge(RUNS[0]!, 49.2, undefined, flown));
    expect(link.href.length).toBeLessThan(600);
    expect(challengeIn(link.searchParams)?.trail).toEqual(flown);
  });

  it('stays out of a link that would be cut, and of a mission that starts somewhere else', () => {
    const long = Array.from({ length: 12 }, () => flown).flat();
    expect(challenge(RUNS[0]!, 400, undefined, long)).not.toContain('way=');
    const link = new URL(challenge(RUNS[1]!, 90, undefined, flown));
    expect(challengeIn(link.searchParams)).toMatchObject({ beat: 90, trail: null });
  });

  it('is nobody when a link holds nonsense', () => {
    for (const text of [null, '', '1', '1A', '2AAAA', '1!!!!', '1zzzzzzzzzzzzzzzz', `1${'A'.repeat(9000)}`, packTrail([flown[0]!, { ...flown[1]!, x: 1e5 }])]) expect(readTrail(text)).toBe(null);
  });

  it('is written down once a second', () => {
    const recorder = new Recorder();
    const at = { position: new Vector3(1, 2, 3), mode: 'air', gliding: true } as const;
    for (let t = 0; t < 3.05; t += 1 / 30) recorder.update(t, at);
    expect(recorder.trail).toHaveLength(4);
    expect(recorder.trail[0]).toEqual({ x: 1, y: 2, z: 3, doing: 'glide' });
  });
});

describe('the pups that come along', () => {
  const all = (flies: boolean): Vector3[] => PUPS.map((_, k) => placeOf(k, flies, new Vector3()));

  it('leave the way ahead free in the air, and room for the thumbs on the ground', () => {
    for (const { x, y } of all(true)) {
      expect(y).toBeLessThan(0);
      expect(Math.abs(x)).toBeGreaterThan(0.6);
      expect(Math.abs(x)).toBeLessThan(2.2);
    }
    // Behind the otter is where the stick and the button are on a phone.
    for (const { x, z } of all(false)) {
      expect(z).toBeLessThanOrEqual(0);
      expect(Math.abs(x)).toBeGreaterThan(0.5);
    }
  });

  it('never get into each other', () => {
    for (const flies of [true, false]) {
      const places = all(flies);
      places.forEach((a, i) => places.slice(i + 1).forEach((b) => expect(a.distanceTo(b)).toBeGreaterThan(0.3)));
    }
  });
});

describe('the clip of the best swing', () => {
  const flight = (reel: Reel, from: number, to: number, speed = 10): void => {
    for (let frame = Math.round(from * 60); frame < to * 60; frame++) {
      const t = frame / 60;
      const rope = t >= 10 && t < 11 ? { anchor: new Vector3(200, 60, 0), pivot: new Vector3(200, 60, 0), length: 30, age: t - 10 } : null;
      reel.update(1 / 60, { position: new Vector3(t * speed, 30, 0), velocity: new Vector3(speed, 0, 0), wall: new Vector3(), heading: 0, mode: 'air', gliding: false, rope } as unknown as SwingPhysics, null);
    }
  };

  it('keeps the seconds around the best moment', () => {
    const reel = new Reel();
    flight(reel, 0, 8);
    reel.did('flip' as never);
    reel.scored(500);
    flight(reel, 8, 30);
    const { takes, peak } = reel.best!;
    expect(peak).toBeCloseTo(8, 1);
    expect(peak - takes[0]!.t).toBeCloseTo(CLIP.before, 0);
    expect(takes.at(-1)!.t - peak).toBeCloseTo(CLIP.after, 0);
    expect(takes.length).toBeLessThan(260);
  });

  it('has none after a moment on the ground, and never goes on across a jump on the map', () => {
    const reel = new Reel();
    reel.scored(900);
    flight(reel, 0, 1);
    reel.jump();
    expect(reel.best).toBeNull();
    flight(reel, 1, 20, 40);
    for (const [i, take] of reel.best!.takes.entries()) if (i) expect(take.position.distanceTo(reel.best!.takes[i - 1]!.position)).toBeLessThan(3);
    reel.clear();
    expect(reel.best).toBeNull();
  });

  it('plays it all again, with its trick and its string, and slowly at the best moment', () => {
    const reel = new Reel();
    flight(reel, 0, 8);
    reel.did('flip' as never);
    reel.scored(500);
    flight(reel, 8, 30);
    const cut = reel.best!;
    const play = new Playback(cut);
    let [tricks, ties, seconds, slowest] = [0, 0, 0, 1];
    const last = play.now.position.clone();
    while (!play.done && seconds < 60) {
      slowest = Math.min(slowest, play.pace);
      play.update(1 / 60);
      seconds += 1 / 60;
      if (play.trick) tricks++;
      if (play.tied) ties++;
      expect(play.now.position.distanceTo(last)).toBeLessThan(0.4);
      last.copy(play.now.position);
    }
    expect([tricks, ties]).toEqual([1, 1]);
    expect(slowest).toBeLessThan(0.5);
    expect(seconds).toBeGreaterThan(play.long);
    expect(seconds).toBeLessThan(play.long + 2);
    expect(play.now.position.x).toBeCloseTo(cut.takes.at(-1)!.position.x, 1);
  });
});

describe('help near a marked roof', () => {
  const roof = { x: o.x + 128, y: 60, z: o.z + 90 };
  const south = { x: 0, z: -1 };
  const play = (goal: typeof roof | null, seconds: number, from: number, up: number, hold: (p: SwingPhysics) => boolean): SwingPhysics => {
    const solid = city([[110, 146, 70, 110, 60]]);
    const physics = new SwingPhysics(flat, solid);
    const uplift = physics.uplift = new Uplift(flat, solid);
    uplift.goal = goal;
    physics.drop(roof.x, up, roof.z + from, 0);
    for (let t = 0; t < seconds && !physics.aloft; t += 1 / 60) physics.update(1 / 60, { ...south, hold: hold(physics) });
    return physics;
  };

  it('lifts whoever just holds on in the steam, and sets them down on the roof', () => {
    const physics = play(roof, 12, 90, 25, () => true);
    const { column } = physics.uplift!;
    expect(column!.z).toBeGreaterThan(roof.z + 20);
    expect(column!.to).toBeGreaterThan(60);
    expect(physics.aloft).toBe(true);
    expect(physics.position.y).toBeCloseTo(60.95, 1);
  });

  it('brings down whoever lets go above the roof, instead of flying past', () => {
    const lets = (p: SwingPhysics): boolean => p.position.z > roof.z + 30;
    expect(play(roof, 8, 80, 85, lets).aloft).toBe(true);
  });

  it('does nothing without a marked roof, and nothing against the stick', () => {
    const physics = play(null, 3, 90, 25, () => true);
    expect(physics.uplift!.column).toBe(null);
    expect(physics.uplift!.word(physics)).toBe(null);
    const solid = city([[110, 146, 70, 110, 60]]);
    const away = new SwingPhysics(flat, solid);
    away.uplift = new Uplift(flat, solid);
    away.uplift.goal = roof;
    away.drop(roof.x, 80, roof.z + 10, 0);
    away.update(1 / 60, { x: 0, z: 1, hold: false });
    away.position.z = roof.z - 25;
    away.update(1 / 60, { x: 0, z: -1, hold: false });
    expect(away.uplift.doing).toBe(null);
  });
});
