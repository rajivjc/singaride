/**
 * Which key was pressed, on any keyboard.
 *
 * Pedalling and steering go by where the keys are, because W A S D only makes sense as a shape.
 * On a French keyboard the same four keys are Z Q S D. Everything else goes by its letter:
 * M for the map is wherever M is printed.
 */

/** Keys that go by their place on the keyboard. */
const BY_PLACE = ['KeyW', 'KeyA', 'KeyS', 'KeyD'];
/** Old on-screen keyboards and remote desktops say which character it is, but not which key. */
const WITHOUT_PLACE: Record<string, string> = { ' ': 'Space', Shift: 'ShiftLeft' };

/** The parts of a keyboard event used here. */
export type KeyPress = Pick<KeyboardEvent, 'code' | 'key'>;

/** Use this in place of `event.code`. The names are the same: KeyM, Space, ArrowUp. */
export function keyOf({ code, key }: KeyPress): string {
  const letter = /^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : null;
  if (!code) return letter ?? WITHOUT_PLACE[key] ?? key;
  // Only the keys for letters and punctuation move between layouts.
  if (!letter || BY_PLACE.includes(code) || !/^(Key|Semicolon|Quote|Comma|Period|Slash|Bracket|Backslash|Intl)/.test(code)) return code;
  // On a Dvorak keyboard the letter S is far from the other three, so it isn't the brake there.
  return BY_PLACE.includes(letter) ? code : letter;
}

/** Photo mode uses Q and E as well. On a French keyboard, the key left of Z has an A on it. */
const FACES = [...BY_PLACE, 'KeyQ', 'KeyE'];
/** What is printed on those keys, once known. */
const printed = new Map<string, string>();
const listeners = new Set<() => void>();

function learn(code: string, key: string): void {
  // A Russian or Thai keyboard has the Latin letters on it too, in their usual places.
  if (!FACES.includes(code) || keyOf({ code, key }) !== code || !/^[\p{Script=Latin}\p{P}]$/u.test(key)) return;
  const face = key.toUpperCase();
  if (keyFace(code) === face) return;
  printed.set(code, face);
  for (const fn of listeners) fn();
}

/** What to call a key on the screen: "Z" for KeyW on a French keyboard. */
export function keyFace(code: string): string {
  return printed.get(code) ?? code.replace(/^Key/, '');
}

/** Calls back when it turns out that keys have other letters on them than was thought. */
export function onKeyFaces(fn: () => void): void {
  listeners.add(fn);
}

/** Works out the letters: from the browser if it knows, or else from the language, and then from what is pressed. */
export function watchKeyFaces(): void {
  // People in Canada and Switzerland who use French have other keyboards.
  if (/^fr(-(FR|BE))?$/i.test(navigator.language)) {
    learn('KeyW', 'z');
    learn('KeyA', 'q');
    learn('KeyQ', 'a');
  }
  const { keyboard } = navigator as { keyboard?: { getLayoutMap?(): Promise<ReadonlyMap<string, string>> } };
  // It is refused inside some frames. What is pressed will tell.
  keyboard?.getLayoutMap?.().then((map) => FACES.forEach((code) => learn(code, map.get(code) ?? '')), () => {});
  addEventListener('keydown', (e) => {
    if (e.isTrusted && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) learn(e.code, e.key);
  });
}
