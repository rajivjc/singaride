import { loading, percent } from '../../core/loading.ts';
import { timeAsked } from '../../core/time.ts';
import type { TimeOfDay } from '../../look/evening.ts';
import { element, icon } from './element.ts';
import { hub, BY_STRING, type Who } from '../play/hub.ts';
import { BY_BIKE, extras } from './extras.ts';
import { createTimeChoice } from './times.ts';

const DASHES = 14;
/** What is going on from this share of the loading on. */
const WORDS: [from: number, words: string][] = [
  [0, 'Getting the bike out'], [0.3, 'Laying out the streets'], [0.4, 'Mixing the paint'], [0.55, 'Letting in the light'], [0.65, 'Planting the rain trees'], [0.85, 'Opening the shophouses'],
];
/** Milliseconds after which it helps to know that this is not unusual. */
const LONG = 12_000;
/** Milliseconds without anything new before offering a way out. */
const STUCK = 40_000;

/** "Ride around Singapore" in the other three official languages. */
const WELCOME: [language: string, words: string][] = [
  ['zh-Hans', '骑车游新加坡'],
  ['ms', 'Berbasikal keliling Singapura'],
  ['ta', 'சிங்கப்பூரைச் சுற்றி மிதிவண்டிப் பயணம்'],
];

export interface StartScreen {
  element: HTMLElement;
  /** Starts as whoever is picked. */
  go(): void;
  /** Set these once there is a ride to start. */
  onStart: () => void;
  onHelp: () => void;
  /** Set once the comfort settings can open. Their link stays away until then. */
  onComfort: () => void;
  /** Set once the big map can open. Its button waits for that and for `setReady`. */
  onMap: () => void;
  onTime: (time: TimeOfDay) => void;
  /** The time of day that is marked. It can be picked before there is a ride. */
  time: TimeOfDay;
  /** There is something to see and a place to stand, so the buttons work. */
  setReady(): void;
  /** Runs something as soon as the buttons work, or at once if they do. */
  whenReady(fn: () => void): void;
  /** Takes the cover off the view, so that the flight shows. */
  uncover(): void;
  /** Fades out and leaves. */
  leave(): void;
}

export function createStartScreen(): StartScreen {
  // Someone may well press these before they work, so they can be pressed, and then answer.
  const button = element('button', 'screens-go', { type: 'button', ariaDisabled: 'true' });
  const map = element('button', 'screens-quiet screens-pick', { type: 'button', ariaDisabled: 'true' }, icon('map'), element('span', '', { textContent: 'Map' }));
  const help = element('button', 'screens-quiet screens-how', { type: 'button', onclick: () => (openHelp ? openHelp() : tell('How to ride opens in a moment.')) }, icon('help'), element('span', '', { textContent: 'Help' }));
  help.setAttribute('aria-label', 'How to ride');
  const comfort = element('button', 'screens-link', { type: 'button', hidden: true, textContent: 'Comfort settings' });
  const dashes = Array.from({ length: DASHES }, () => element('i', ''));
  const bike = element('span', 'screens-road-bike', {}, icon('bike'));
  const road = element('div', 'screens-road', {}, ...dashes, bike);
  road.setAttribute('role', 'progressbar');
  road.setAttribute('aria-label', 'Loading the city');
  let time = timeAsked(new URLSearchParams(location.search));
  const times = createTimeChoice(time, (picked) => {
    time = picked;
    self.onTime(picked);
  });
  const status = element('p', 'screens-status');
  status.setAttribute('role', 'status');
  let openHelp: (() => void) | null = null;
  let openMap: (() => void) | null = null;
  let ready = false;
  /** Start was pressed early, so the ride begins by itself. */
  let eager = false;
  /** An answer to a press, instead of what is being loaded. It stays for a while. */
  let told: string | null = null;
  const waiting: (() => void)[] = [];
  let timer = 0;
  let lastAt = performance.now();
  const show = (): void => {
    const { share } = loading;
    if (!ready) button.textContent = `${eager ? 'Starting soon' : 'Loading'} ${percent(share)}`;
    const stuck = !ready && performance.now() - lastAt > STUCK;
    again.hidden = !stuck;
    status.textContent = told ?? (stuck ? 'This is taking longer than it should. You can wait, or load the page again.'
      : share >= 1 ? 'The city is ready'
      : (ready ? 'You can start. ' : '') + WORDS.findLast(([from]) => share >= from)![1] + (performance.now() > LONG && !ready ? '. The first time takes a while on some phones' : ''));
    screen.classList.toggle('screens-told', told !== null || stuck);
  };
  const tell = (text: string): void => {
    told = `Still loading. ${text}`;
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      told = null;
      show();
    }, 5000);
    show();
  };
  /** What the button says once it works. */
  const label = (): string => (hub.wants === 'otter' ? 'Start swinging' : 'Start riding');
  const go = (): void => {
    if (hub.wants === 'bike' || !hub.asOtter) return self.onStart();
    button.textContent = 'The otter is on its way';
    hub.asOtter();
  };
  button.onclick = () => {
    if (ready) return go();
    eager = true;
    tell('It starts by itself as soon as it can.');
  };
  map.onclick = () => (ready && openMap ? openMap() : tell('You can pick a place in a moment.'));
  const games = element('button', 'screens-quiet', { type: 'button', ariaDisabled: 'true', onclick: () => (ready ? hub.open() : tell('You can pick a game in a moment.')) }, icon('play'), element('span', '', { textContent: 'Games' }));
  /** The one choice that comes before the rest. */
  const choice = (who: Who, name: string, about: string): HTMLElement => {
    const input = element('input', '', { type: 'radio', name: 'who', value: who, checked: who === 'bike', onchange: () => {
      hub.wants = who;
      extras.words = who === 'otter' ? BY_STRING : { ...BY_BIKE };
      if (ready) button.textContent = label();
    } });
    return element('label', '', {}, input, icon(who), element('span', '', {}, element('b', '', { textContent: name }), element('small', '', { textContent: about })));
  };
  const who = element('div', 'screens-who', {}, choice('bike', 'Bike', 'Ride the streets'), choice('otter', 'Otter', 'Swing above them'));
  who.setAttribute('role', 'radiogroup');
  who.setAttribute('aria-label', 'Who do you want to be?');
  hub.onChange(() => { if (ready && !hub.coming) button.textContent = label(); });
  const again = element('button', 'screens-link', { type: 'button', hidden: true, textContent: 'Load the page again', onclick: () => location.reload() });
  const slow = setInterval(show, 1000);

  const screen = element(
    'section', 'screens-start screens-covered', {},
    element('div', 'screens-cover'),
    element(
      'div', 'screens-start-panel', {},
      element('h1', 'screens-sign screens-title', {}, element('span', '', { textContent: 'Ride around' }), ' ', element('span', '', { textContent: 'Singapore' })),
      element('p', 'screens-welcome', {}, ...WELCOME.map(([lang, textContent]) => element('span', '', { lang, textContent }))),
      road,
      status,
      again,
      times.element,
      who,
      element(
        'div', 'screens-start-buttons', {},
        button,
        games,
        map,
        help,
      ),
    ),
    element(
      'p', 'screens-source', {},
      comfort,
      element('span', 'screens-maker', {}, 'Built by ', element('a', '', { href: 'https://www.linkedin.com/in/rajivjacobcheriyan/', target: '_blank', rel: 'noopener', textContent: 'Rajiv Cheriyan' })),
      element('span', '', {}, 'Map data ', element('a', '', { href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noreferrer', textContent: '© OpenStreetMap contributors' })),
    ),
  );
  screen.setAttribute('aria-label', 'Ride around Singapore');

  const self: StartScreen = {
    element: screen,
    go,
    onStart: () => {},
    get onHelp() {
      return openHelp ?? (() => {});
    },
    set onHelp(open) {
      openHelp = open;
    },
    get onComfort() {
      return comfort.onclick as () => void;
    },
    set onComfort(open) {
      comfort.onclick = open;
      comfort.hidden = false;
    },
    get onMap() {
      return openMap ?? (() => {});
    },
    set onMap(open) {
      openMap = open;
      if (ready) map.ariaDisabled = null;
    },
    onTime: () => {},
    get time() {
      return time;
    },
    set time(next) {
      time = next;
      times.show(next);
    },
    setReady() {
      if (ready) return;
      ready = true;
      told = null;
      for (const fn of waiting) fn();
      button.ariaDisabled = null;
      games.ariaDisabled = null;
      button.textContent = label();
      if (openMap) map.ariaDisabled = null;
      show();
      if (eager) return go();
      // Someone may be busy with the other controls.
      if (!screen.contains(document.activeElement)) button.focus({ preventScroll: true });
    },
    whenReady: (fn) => (ready ? fn() : void waiting.push(fn)),
    uncover: () => screen.classList.remove('screens-covered'),
    leave() {
      stopWatching();
      clearInterval(slow);
      clearTimeout(timer);
      screen.classList.add('screens-leaving');
      screen.inert = true;
      setTimeout(() => screen.remove(), 900);
    },
  };
  const stopWatching = loading.watch((share) => {
    lastAt = performance.now();
    road.ariaValueNow = String(Math.round(share * 100));
    road.style.setProperty('--along', share.toFixed(3));
    road.classList.toggle('screens-arrived', share >= 1);
    dashes.forEach((dash, i) => dash.classList.toggle('screens-done', (i + 0.5) / DASHES <= share));
    show();
  });
  return self;
}
