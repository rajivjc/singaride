import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Controls } from '../src/modules/bike/controls.ts';

const page = new EventTarget();
let controls: Controls;

beforeEach(() => {
  vi.stubGlobal('addEventListener', page.addEventListener.bind(page));
  vi.stubGlobal('navigator', { getGamepads: () => [] });
  vi.stubGlobal('document', { querySelector: () => null });
  vi.stubGlobal('HTMLElement', class {});
  const canvas = Object.assign(new EventTarget(), { style: {} }) as unknown as HTMLElement;
  controls = new Controls(canvas, {
    toggleView: () => {}, reset: () => {}, bell: () => {}, look: () => {}, lookAhead: () => {}, standing: () => false,
  });
});
afterEach(() => {
  controls.dispose();
  vi.unstubAllGlobals();
});

const send = (type: 'keydown' | 'keyup', code: string, key: string) => page.dispatchEvent(Object.assign(new Event(type), { code, key }));

test('A and D steer without the arrow keys, with W or the up arrow', () => {
  for (const [code, key] of [['KeyW', 'w'], ['ArrowUp', 'ArrowUp']] as const) {
    send('keydown', code, key);
    controls.read();
    send('keydown', 'KeyD', 'd');
    expect(controls.read()).toMatchObject({ steer: 1, pedal: 1 });
    send('keyup', 'KeyD', 'd');
    // An input method for another language says "Process" instead of the letter.
    send('keydown', 'KeyA', 'Process');
    expect(controls.read()).toMatchObject({ steer: -1, pedal: 1 });
    send('keyup', 'KeyA', 'Process');
    send('keyup', code, key);
    expect(controls.read()).toMatchObject({ steer: 0, pedal: 0 });
  }
});

test('a tap that starts and ends between two pictures still counts, once', () => {
  send('keydown', 'KeyA', 'a');
  send('keyup', 'KeyA', 'a');
  expect(controls.read().steer).toBe(-1);
  expect(controls.read().steer).toBe(0);
});
