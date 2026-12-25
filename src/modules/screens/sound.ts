import type { Sound, SoundPart } from '../../core/module.ts';
import { element, icon, keyCap } from './element.ts';

const PARTS: [part: SoundPart, name: string, key: string | null][] = [
  ['music', 'Music', 'U'],
  ['world', 'City and bike', null],
];
type Mix = Pick<Sound, 'muted' | 'parts'>;

export const hears = (sound: Mix, part: SoundPart): boolean => !sound.muted && sound.parts[part];

/** Turns one part on or off, and leaves the other as it is heard now. */
export function turn(sound: Mix, part: SoundPart, on: boolean): void {
  const other = part === 'music' ? 'world' : 'music';
  const rest = hears(sound, other);
  // With nothing left to hear, it is muted, and unmuting brings back what there was.
  sound.muted = !on && !rest;
  if (sound.muted) return;
  sound.parts[part] = on;
  sound.parts[other] = rest;
}

const PLACES = { muted: 'screens-muted', music: 'screens-music-off', world: 'screens-city-off', gentle: 'screens-softer' };

// Storage can be switched off in the browser. The ride works without it.
function remember(sound: Sound): void {
  try {
    localStorage.setItem(PLACES.muted, sound.muted ? '1' : '');
    localStorage.setItem(PLACES.gentle, sound.gentle ? '1' : '');
    for (const [part] of PARTS) localStorage.setItem(PLACES[part], sound.parts[part] ? '' : '1');
  } catch {}
}
function recall(sound: Sound): void {
  try {
    sound.muted = localStorage.getItem(PLACES.muted) === '1';
    sound.gentle = localStorage.getItem(PLACES.gentle) === '1';
    for (const [part] of PARTS) sound.parts[part] = localStorage.getItem(PLACES[part]) !== '1';
  } catch {}
}

export interface SoundControl {
  /** The button with its panel. */
  element: HTMLElement;
  /** Opens and closes the panel. */
  toggle(): void;
  /** Softer sounds once more, with a word on what it does, for the Comfort group under How to ride. */
  comfort: HTMLElement;
  toggleAll(): void;
  toggleMusic(): void;
}

/** A small panel under the round sound button, with a switch each for the music, for everything else, and for softer sounds. */
export function createSoundControl(sound: Sound, button: HTMLButtonElement): SoundControl {
  recall(sound);
  const switchFor = (name: string, key: string | null, on: (value: boolean) => void) => {
    const input = element('input', '', { type: 'checkbox', onchange: () => change(() => on(input.checked)) });
    input.setAttribute('role', 'switch');
    return { input, row: element('label', '', {}, element('span', '', { textContent: name }), key === null ? null : keyCap(key), input) };
  };
  const switches = PARTS.map(([part, name, key]) => ({ part, ...switchFor(name, key, (on) => turn(sound, part, on)) }));
  const softer = switchFor('Softer sounds', null, (on) => { sound.gentle = on; });
  softer.row.title = 'Quieter and duller, with nothing sudden';
  const soften = element('input', '', { type: 'checkbox', onchange: () => change(() => { sound.gentle = soften.checked; }) });
  const comfort = element(
    'label', '', {}, soften,
    element('span', '', {}, element('strong', '', { textContent: 'Softer sounds.' }), ' Makes the city and the bike quieter, with fewer birds and no beeps or splashes.'),
  );
  const panel = element('div', 'screens-sound-panel', { hidden: true }, ...switches.map(({ row }) => row), softer.row);
  panel.setAttribute('role', 'group');
  panel.setAttribute('aria-label', 'What to hear');
  const box = element('div', 'screens-sound', {}, button, panel);

  const show = (): void => {
    for (const { part, input } of switches) input.checked = hears(sound, part);
    softer.input.checked = soften.checked = sound.gentle;
    button.replaceChildren(icon(sound.muted ? 'muted' : 'sound'));
    button.setAttribute('aria-label', sound.muted ? 'Sound, now off' : 'Sound');
  };
  const change = (how: () => void): void => {
    how();
    remember(sound);
    show();
  };
  const open = (on: boolean): void => {
    panel.hidden = !on;
    button.setAttribute('aria-expanded', String(on));
  };
  open(false);
  show();
  // Riding on, or a tap anywhere else, puts it away.
  addEventListener('pointerdown', (e) => {
    if (!panel.hidden && !box.contains(e.target as Node)) open(false);
  }, true);
  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') open(false);
  });
  return {
    element: box,
    comfort,
    toggle: () => open(panel.hidden === true),
    toggleAll: () => change(() => {
      sound.muted = !sound.muted;
    }),
    toggleMusic: () => change(() => turn(sound, 'music', !hears(sound, 'music'))),
  };
}
