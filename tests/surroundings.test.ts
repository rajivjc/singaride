import { describe, expect, it } from 'vitest';
import type { Blocker } from '../src/core/module.ts';
import { REACH, WAYS, createSurroundings, lookAround } from '../src/modules/traffic/surroundings.ts';

const box = (x0: number, z0: number, x1: number, z1: number, top: number, turned = false): Blocker => {
  const points = [x0, z0, x1, z0, x1, z1, x0, z1];
  if (turned) points.reverse();
  return { kind: 'ring', points: new Float32Array(turned ? points.flatMap((_, i) => (i % 2 ? [] : [points[i + 1]!, points[i]!])) : points), bottom: 0, top };
};
const look = (...blockers: Blocker[]) => {
  const out = new Float32Array(WAYS * 4);
  lookAround({ blockersNear: () => blockers }, 0, 0, 0, out);
  return (degrees: number) => {
    const at = Math.floor((((degrees + 360) % 360) / 360) * WAYS) * 4;
    return { high: out[at]! * 90, sun: out[at + 2]!, away: out[at + 3]! * REACH };
  };
};

describe('what cars reflect', () => {
  it('finds a building where it stands, and open sky elsewhere', () => {
    const at = look(box(20, -30, 40, 30, 21.1));
    expect(at(90).away).toBeCloseTo(20, 0);
    expect(at(90).high).toBeCloseTo(45, 0);
    expect(at(270).high).toBeLessThan(5);
    expect(at(0).high).toBeLessThan(5);
  });

  it('goes on past north, and shows the taller of two', () => {
    const at = look(box(-30, -40, 30, -20, 11.1), box(-30, -80, 30, -60, 121.1));
    expect(at(-5).away).toBeCloseTo(at(5).away, 0);
    expect(at(1).away).toBeGreaterThan(59);
  });

  it('lights the walls that face the sun, whichever way round their outline goes', () => {
    for (const turned of [false, true]) {
      // The sun is in the east, so it shines on what the rider sees in the west.
      const at = look(box(-40, -30, -20, 30, 30, turned), box(20, -30, 40, 30, 30, turned));
      expect(at(270).sun).toBeGreaterThan(0.5);
      expect(at(90).sun).toBe(0);
    }
  });

  it('leaves out low things and other vehicles', () => {
    expect(look(box(3, -3, 5, 3, 4.4))(90).high).toBeLessThan(5);
  });

  it('looks again only after the rider has moved', () => {
    let asked = 0;
    const world = { blockersNear: () => (asked++, []) };
    const around = createSurroundings();
    around.update(world, 0, 0, 0, 0.01);
    const first = asked;
    for (let i = 0; i < 20; i++) around.update(world, i * 0.1, 0, 0, 0.01);
    expect(asked).toBe(first);
    around.update(world, 3, 0, 0, 0.01);
    expect(asked).toBeGreaterThan(first);
  });
});
