import { PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import { SURFACES } from '../src/world/surfaces.ts';
import { SwingPhysics, type Deck, type Happening, type SwingInput } from '../src/modules/swing/physics.ts';
import { rideSources, ridesNear } from '../src/modules/swing/rides.ts';
import { Solid } from '../src/modules/swing/solid.ts';
import { BERTHS, crafts, trips } from '../src/modules/river/bay.ts';
import { Fleet } from '../src/modules/river/fleet.ts';
import { createRiverMaterial } from '../src/modules/river/material.ts';

const water = SURFACES.find((s) => s.name === 'water')!;
const road = SURFACES.find((s) => s.name === 'road')!;
const ground = (height: number, surface = water) => ({ height, surface, nx: 0, ny: 1, nz: 0, deck: false });
const sea = { groundAt: () => ground(0.8) };
const DT = 1 / 60;

/** An otter and one ride that goes north. */
function scene(ride: Partial<Deck>, world: ConstructorParameters<typeof SwingPhysics>[0] = sea) {
  const physics = new SwingPhysics(world, new Solid());
  physics.rides = true;
  const deck: Deck = { of: 'ride', ride: 'boat', x: 0, z: 0, top: 3.5, heading: 0, length: 9, width: 3.7, speed: 3, ...ride };
  const heard: Happening[] = [];
  physics.onHappening = (what) => heard.push(what);
  let there = true;
  const go = (seconds: number, input: Partial<SwingInput> = {}, until = (): boolean => false): boolean => {
    for (let t = 0; t < seconds; t += DT) {
      deck.z -= deck.speed * DT;
      physics.moveDecks(there ? [{ ...deck }] : []);
      physics.update(DT, { x: 0, z: 0, hold: false, ...input });
      if (until()) return true;
    }
    return false;
  };
  const stand = (): void => {
    physics.place(deck.x, deck.top, deck.z, 0);
    go(0.5);
    expect(physics.riding).toBe(true);
    heard.length = 0;
  };
  return { physics, deck, heard, go, stand, vanish: () => { there = false; } };
}
const cabin: Partial<Deck> = { ride: 'cabin', top: 40, length: 2, width: 1.5, speed: 4, seat: 0.5, string: true };

describe('rides', () => {
  it('helps whoever lets go of the button close to a boat on to its roof', () => {
    const { physics, go } = scene({});
    physics.drop(3, 14, 12, 0);
    physics.velocity.set(0, 0, -18);
    go(0.05, { hold: true });
    expect(go(3, {}, () => physics.riding)).toBe(true);
  });

  it('leaves whoever steers away alone', () => {
    const { physics, go } = scene({});
    physics.drop(6, 12, 0, Math.PI / 2);
    physics.velocity.set(14, 0, 0);
    go(0.05, { hold: true });
    expect(go(3, { x: 1 }, () => physics.riding)).toBe(false);
  });

  it('is pulled up to a cable car by the string, and never through its floor', () => {
    const { physics, deck, go } = scene(cabin);
    physics.drop(8, 15, 25, 0);
    let through = false;
    const up = go(5, { hold: true }, () => {
      const under = Math.hypot(physics.position.x - deck.x, physics.position.z - deck.z) < 1 && physics.position.y < deck.top - 0.2 && physics.position.y > deck.top - 2.5;
      through ||= under;
      return physics.riding;
    });
    expect(up).toBe(true);
    expect(through).toBe(false);
  });

  it('stays on while the button is still held, and leaps off at the next press', () => {
    const { physics, deck, heard, go } = scene(cabin);
    physics.drop(8, 15, 25, 0);
    go(5, { hold: true }, () => physics.riding);
    heard.length = 0;
    go(10, { hold: true, x: 1 });
    expect(physics.riding).toBe(true);
    expect(Math.hypot(physics.position.x - deck.x, physics.position.z - (deck.z - 0.5))).toBeLessThan(0.05);
    go(0.6);
    go(0.1, { hold: true, look: Math.PI / 2 });
    expect(heard).toEqual(['off-ride']);
    // To where one looks, and up.
    expect(physics.velocity.x).toBeGreaterThan(10);
    expect(physics.velocity.y).toBeGreaterThan(14);
    // Not straight back on to it.
    expect(go(3, {}, () => physics.riding)).toBe(false);
  });

  it('leaps over a bridge that a boat goes under', () => {
    const bridge = (z: number): boolean => z < -30 && z > -42;
    const { physics, heard, go, stand } = scene({}, { groundAt: (_x, z, y) => (bridge(z) && y > 4.7 ? ground(5.3, road) : ground(0.8)) });
    stand();
    let clipped = false;
    go(25, {}, () => {
      const feet = physics.position.y - 0.95;
      if (bridge(physics.position.z) && feet < 5.2 && feet > 2) clipped = true;
      return physics.mode === 'swim' || (physics.mode === 'ground' && !physics.carrier);
    });
    expect(heard).toContain('off-ride');
    expect(clipped).toBe(false);
  });

  it('falls when its ride has gone, or is suddenly somewhere else', () => {
    const gone = scene({});
    gone.stand();
    gone.vanish();
    gone.go(0.5);
    expect(gone.physics.carrier).toBeNull();
    expect(gone.physics.mode).not.toBe('ground');
    const moved = scene({});
    moved.stand();
    moved.deck.z += 200;
    moved.go(0.1);
    expect(moved.physics.position.z).toBeLessThan(5);
    expect(moved.physics.carrier).toBeNull();
  });

  it('changes nothing in a mission: no string to a cable car, and no help on to a boat', () => {
    const { physics, go } = scene(cabin);
    physics.rides = false;
    physics.drop(8, 15, 25, 0);
    expect(go(4, { hold: true }, () => physics.rope?.deck !== undefined || physics.riding)).toBe(false);
  });

  it('asks every source for what is near', () => {
    const lizard: Deck = { of: 'lizard', ride: 'animal', x: 1, z: 2, top: 5, heading: 0, length: 8, width: 3, speed: 2 };
    const source = (_p: unknown, _dt: number, add: (deck: Deck) => void): void => add(lizard);
    rideSources.push(source);
    expect(ridesNear([], new SwingPhysics(sea, new Solid()).position, DT)).toContain(lizard);
    rideSources.splice(rideSources.indexOf(source), 1);
  });

  it('knows which way each boat goes', () => {
    const fleet = new Fleet(createRiverMaterial(), crafts(), trips(), BERTHS);
    const camera = new PerspectiveCamera();
    fleet.update(0.1, camera);
    const before = fleet.moving.map(({ x, z }) => ({ x, z }));
    fleet.update(0.5, camera);
    for (const [i, boat] of fleet.moving.entries()) {
      const [dx, dz] = [boat.x - before[i]!.x, boat.z - before[i]!.z];
      const along = (dx * Math.sin(boat.heading) - dz * Math.cos(boat.heading)) / Math.hypot(dx, dz);
      expect(along, boat.kind).toBeGreaterThan(0.98);
    }
  });
});
