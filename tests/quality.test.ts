import { expect, test } from 'vitest';
import { Governor, STEPS, guessStep } from '../src/core/quality.ts';

const ride = (g: Governor, ms: number | ((i: number) => number), seconds: number): void => {
  for (let i = 0, t = 0; t < seconds * 1000; i++) {
    const frame = typeof ms === 'number' ? ms : ms(i);
    g.frame(frame);
    t += frame;
  }
};
const top = STEPS.length - 1;

test('steps down when the ride is slow, and stays there once it is smooth', () => {
  const g = new Governor(top);
  ride(g, 25, 5);
  expect(g.step).toBe(top - 1);
  ride(g, 16.7, 120);
  expect(g.step).toBe(top - 1);
});

test('one busy moment changes nothing', () => {
  const g = new Governor(top);
  ride(g, 16.7, 4);
  ride(g, 30, 2);
  ride(g, 16.7, 10);
  expect(g.step).toBe(top);
});

test('goes for the full speed of a fast screen', () => {
  const g = new Governor(top);
  ride(g, 8.3, 10);
  expect(g.step).toBe(top);
  // Most frames miss their turn, though some still make it.
  ride(g, (i) => (i % 4 ? 16.7 : 8.3), 5);
  expect(g.step).toBe(top - 1);
});

test('works its way up from a cautious start, and not back to what was too much', () => {
  const g = new Governor(1);
  ride(g, 16.7, 30);
  expect(g.step).toBe(2);
  ride(g, 16.7, 25);
  expect(g.step).toBe(3);
  ride(g, 28, 7);
  expect(g.step).toBe(2);
  ride(g, 16.7, 200);
  expect(g.step).toBe(2);
});

test('a hidden tab is not a slow computer', () => {
  const g = new Governor(top);
  for (let i = 0; i < 100; i++) g.frame(1000);
  expect(g.step).toBe(top);
});

test('never goes below the lightest step', () => {
  const g = new Governor(top);
  ride(g, 60, 120);
  expect(g.step).toBe(0);
});

test('guesses from the graphics card', () => {
  expect(guessStep('ANGLE (Apple, ANGLE Metal Renderer: Apple M3 Pro, Unspecified Version)', false)).toBe(top);
  expect(guessStep('ANGLE (Intel, Intel(R) Iris(R) Xe Graphics Direct3D11)', false)).toBe(3);
  expect(guessStep('Apple GPU', true)).toBe(2);
  expect(guessStep('Google SwiftShader', false)).toBe(0);
  expect(guessStep('Adreno (TM) 740', true, 8)).toBe(2);
  expect(guessStep('Adreno (TM) 740', true, 2)).toBe(1);
  expect(guessStep('Adreno (TM) 610', true, 4)).toBe(1);
  expect(guessStep('ANGLE (ARM, Mali-G52 MC2, OpenGL ES 3.2)', true, 4)).toBe(1);
  expect(guessStep('ANGLE (Samsung Xclipse 920) on Vulkan', true, 8)).toBe(2);
});
