import { Object3D, PerspectiveCamera } from 'three';
import { expect, test } from 'vitest';
import { createPace } from '../src/look/pace.ts';

const camera = new PerspectiveCamera(60, 1.6, 0.1, 1000);
const [sea, pond] = [new Object3D(), new Object3D()];
const drawn = (frames: number, each: (i: number) => void, inSight: (i: number) => readonly Object3D[] | 'all' = () => [sea], dt = 1 / 60): number => {
  camera.position.set(0, 2, 0);
  camera.rotation.set(0, 0, 0);
  const pace = createPace();
  // Two seconds on which it learns how quickly pictures come.
  for (let i = 0; i < 2 / dt; i++) pace.rests(camera, 'all', 0.8, dt);
  let n = 0;
  for (let i = 0; i < frames; i++) {
    each(i);
    if (!pace.rests(camera, inSight(i), 0.8, dt)) n++;
  }
  return n;
};

test('on a calm ride the water mirrors in every other frame', () => {
  expect(drawn(60, (i) => { camera.position.x = i * 0.15; })).toBe(30);
});

test('while the view turns, every frame is drawn', () => {
  expect(drawn(60, (i) => { camera.rotation.y = i * 0.02; })).toBe(60);
});

test('it never keeps a picture after a jump, for other water, or when everything is wanted', () => {
  expect(drawn(10, (i) => { camera.position.x = i * 40; })).toBe(10);
  expect(drawn(10, () => {}, (i) => (i % 2 ? [sea] : [sea, pond]))).toBe(10);
  expect(drawn(10, () => {}, () => 'all')).toBe(10);
});

test('each piece of a large photo gets its own', () => {
  expect(drawn(4, (i) => { camera.setViewOffset(800, 400, 400 * (i % 2), 0, 400, 400); })).toBe(4);
  camera.clearViewOffset();
});

test('where pictures come slowly, each one gets a fresh mirror', () => {
  expect(drawn(60, () => {}, () => [sea], 1 / 30)).toBe(60);
  expect(drawn(60, () => {}, () => [sea], 1 / 40)).toBe(60);
  expect(drawn(120, () => {}, () => [sea], 1 / 120)).toBe(60);
});

test('it goes over to fresh ones when a device slows down', () => {
  const pace = createPace();
  let rested = 0;
  for (let i = 0; i < 180; i++) pace.rests(camera, [sea], 0.8, 1 / 60);
  for (let i = 0; i < 120; i++) if (pace.rests(camera, [sea], 0.8, 1 / 30) && i > 60) rested++;
  expect(rested).toBe(0);
});
