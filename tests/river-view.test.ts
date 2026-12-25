import { PerspectiveCamera } from 'three';
import { expect, test } from 'vitest';
import { MARGIN, View } from '../src/world/view.ts';

const camera = (x: number, z: number, degrees: number, down = 0): PerspectiveCamera => {
  const out = new PerspectiveCamera(60, 16 / 9);
  out.position.set(x, 2, z);
  const a = (degrees * Math.PI) / 180;
  out.lookAt(x + Math.cos(a), 2 - down, z + Math.sin(a));
  return out;
};

test.each([0, 90, 179, 181, 300])('looking at %i degrees, what is ahead stays and what is behind goes', (degrees) => {
  const a = (degrees * Math.PI) / 180;
  const at = (metres: number, off = 0): [number, number] => [100 + Math.cos(a + off) * metres, -50 + Math.sin(a + off) * metres];
  const view = new View().aim(camera(100, -50, degrees), 8);
  const half = Math.atan(Math.tan(Math.PI / 6) * (16 / 9));
  expect(view.has(...at(100))).toBe(true);
  // Everything in the picture still counts a little to the side, and so does what is close by.
  for (const side of [-1, 1]) {
    expect(view.has(...at(200, side * (half + MARGIN * 0.9)))).toBe(true);
    expect(view.has(...at(7, side * Math.PI * 0.5))).toBe(true);
  }
  expect(view.has(...at(-30))).toBe(false);
});

test('looking down from above, everything counts', () => {
  expect(new View().aim(camera(0, 0, 0, 1), 8).has(-100, 0)).toBe(true);
});

test('says when the camera has turned too far', () => {
  const view = new View();
  expect(view.turned(camera(0, 0, 10))).toBe(true);
  view.aim(camera(0, 0, 178), 8);
  expect(view.turned(camera(0, 0, -178))).toBe(false);
  expect(view.turned(camera(0, 0, -160))).toBe(true);
});
