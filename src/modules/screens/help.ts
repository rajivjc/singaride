import type { AppContext } from '../../core/module.ts';
import { steadyView } from '../../core/steady.ts';
import { createDialog } from './dialog.ts';
import { element, keyCap } from './element.ts';

const KEYS: [keys: string[], does: string][] = [
  [['KeyW', '↑'], 'Pedal'],
  [['KeyA', 'KeyD'], 'Steer'],
  [['Shift'], 'Sprint'],
  [['Space'], 'Brake'],
  [['KeyS', '↓'], 'Slow down, then roll back'],
  [['Drag'], 'Look around'],
  [['C'], 'See the bike from behind'],
  [['B'], 'Ring the bell'],
  [['R'], 'Stuck? Go back a little'],
  [['M'], 'Map: ride from anywhere'],
  [['T'], 'Morning, dusk or night'],
  [['P'], 'Take a photo'],
  [['L'], 'Copy a link to this spot'],
  [['J'], 'Stories you have found'],
  [['K'], 'Kopi passport: stamps from places you pass'],
  [['Y'], 'Your ride: distance, time and map'],
  [['N'], 'All sound on or off'],
  [['U'], 'Music on or off'],
  [['H'], 'This page'],
];

const THUMBS: [thumb: string, does: string][] = [
  ['Left thumb', 'Hold anywhere on the left. Push up to pedal, further to sprint, down to go back, and sideways to steer.'],
  ['Right thumb', 'Drag on the right to look around. The buttons brake, ring the bell and change the view.'],
  ['Standing still', 'Drag sideways anywhere to look all the way round. Tap to look ahead again, or just ride off.'],
];
const SIDEWAYS = {
  button: 'Turn the phone for a wider view. The two arrows at the top fill the whole screen, also when the phone is set to stay upright.',
  turn: 'Turn the phone for a wider view. If nothing changes, switch off its rotation lock, or open this page in Safari or Chrome.',
};

/** `full` is whether there is a button for the whole screen. `softer` is the choice of softer sounds, to stand with the others for people who find the ride too much. */
export function createHelp(app: AppContext, touch: boolean, full: boolean, softer: HTMLElement): { toggle(): void; comfort(): void } {
  const controls = touch
    ? element('dl', 'screens-thumbs', {}, ...[...THUMBS, ['Sideways', full ? SIDEWAYS.button : SIDEWAYS.turn] as const].flatMap(([thumb, does]) => [
        element('dt', '', { textContent: thumb }), element('dd', '', { textContent: does }),
      ]))
    : element('dl', 'screens-keys', {}, ...KEYS.flatMap(([keys, does]) => [
        element('dt', '', {}, ...keys.map(keyCap)),
        element('dd', '', { textContent: does }),
      ]));
  const steady = element('input', '', { type: 'checkbox', checked: steadyView.on, onchange: () => { steadyView.on = steady.checked; } });
  steadyView.onChange((on) => { steady.checked = on; });
  const comfort = element(
    'section', 'screens-comfort', { id: 'comfort' },
    element('h3', '', { textContent: 'Comfort' }),
    element('label', '', {}, steady, element('span', '', {}, element('strong', '', { textContent: 'Steady view.' }), ' Stops the view from swaying as you pedal, leaning into turns and widening with a boost, and the flight over the bay at the start. Turn it on if riding makes you feel sick.')),
    softer,
  );
  // The list of sources is made by the app, in its own window.
  const credits = element('button', 'screens-quiet', { type: 'button', textContent: 'Map data and credits' });
  const { dialog, open } = createDialog(
    app, 'screens-help', 'How to ride',
    // A phone shows only the first of the two without scrolling.
    ...(touch ? [controls, comfort] : [comfort, controls]),
    element('p', '', { textContent: touch ? 'Tap the small map to find a place and ride from there. The sun at the top changes the time of day, the speaker turns the music or the city off or softer, and the camera takes photos and makes links. The patterned tile shows the stories you have found, and the cup opens your kopi passport, which gets a stamp at each place you ride past. When you stop, you can open a card of your ride.' : 'A game controller works too: left stick to steer, right trigger to pedal, left trigger to brake.' }),
    element('p', '', { textContent: 'The streets, parks and buildings come from real map data. Shop names are made up.' }),
    element('p', '', { textContent: 'Patterned tiles stand beside the paths. Ride up to one to read a small true story about that spot.' }),
    credits,
  );
  credits.onclick = () => {
    dialog.close();
    document.querySelector<HTMLElement>('#credits-open')?.click();
  };
  return {
    toggle: () => (dialog.open ? dialog.close() : open()),
    comfort() {
      open();
      comfort.scrollIntoView({ block: 'start' });
      comfort.querySelector('input')?.focus({ preventScroll: true });
    },
  };
}
