import { expect, test } from 'vitest';
import { keyOf } from '../src/core/keys.ts';

/** What a keyboard gives for some of its keys, by place. */
const LAYOUTS = {
  French: { KeyW: 'z', KeyA: 'q', KeyS: 's', KeyD: 'd', KeyQ: 'a', KeyZ: 'w', Semicolon: 'm', KeyM: ',' },
  German: { KeyW: 'w', KeyY: 'z', KeyZ: 'y', KeyM: 'm' },
  Dvorak: { KeyW: ',', KeyA: 'a', KeyS: 'o', KeyD: 'e', Semicolon: 's', Comma: 'w', KeyH: 'd', KeyI: 'c', KeyO: 'r', KeyN: 'b' },
  Russian: { KeyW: 'ц', KeyA: 'ф', KeyM: 'ь', KeyB: 'и' },
};
const press = (layout: keyof typeof LAYOUTS, code: string) => keyOf({ code, key: (LAYOUTS[layout] as Record<string, string>)[code]! });

test('steering and pedalling go by where the keys are', () => {
  for (const layout of ['French', 'German', 'Dvorak', 'Russian'] as const) expect(press(layout, 'KeyW')).toBe('KeyW');
  for (const code of ['KeyA', 'KeyS', 'KeyD']) expect(press('Dvorak', code)).toBe(code);
  expect(press('French', 'KeyA')).toBe('KeyA');
});

test('the letters W, A, S and D in other places do nothing to the bike', () => {
  for (const [layout, code] of [['French', 'KeyZ'], ['French', 'KeyQ'], ['Dvorak', 'Semicolon'], ['Dvorak', 'Comma'], ['Dvorak', 'KeyH']] as const) {
    expect(['KeyW', 'KeyA', 'KeyS', 'KeyD']).not.toContain(press(layout, code));
  }
});

test('other keys go by the letter printed on them', () => {
  expect(press('French', 'Semicolon')).toBe('KeyM');
  expect(press('Dvorak', 'KeyI')).toBe('KeyC');
  expect(press('Dvorak', 'KeyO')).toBe('KeyR');
  expect(press('Dvorak', 'KeyN')).toBe('KeyB');
});

test('letters from another alphabet go by place', () => {
  expect(press('Russian', 'KeyM')).toBe('KeyM');
  expect(press('Russian', 'KeyB')).toBe('KeyB');
});

test('capitals, and keys that are not letters', () => {
  expect(keyOf({ code: 'KeyM', key: 'M' })).toBe('KeyM');
  expect(keyOf({ code: 'Space', key: ' ' })).toBe('Space');
  expect(keyOf({ code: 'ShiftRight', key: 'Shift' })).toBe('ShiftRight');
  expect(keyOf({ code: 'KeyB', key: 'Process' })).toBe('KeyB');
});

test('keyboards that only say which character it is, and buttons that only say which key', () => {
  expect(keyOf({ code: '', key: 'w' })).toBe('KeyW');
  expect(keyOf({ code: '', key: ' ' })).toBe('Space');
  expect(keyOf({ code: '', key: 'ArrowUp' })).toBe('ArrowUp');
  expect(keyOf({ code: 'KeyC', key: '' })).toBe('KeyC');
});
