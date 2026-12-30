import { keyOf } from '../../core/keys.ts';
import type { AppContext, AppModule } from '../../core/module.ts';
import { element, icon } from '../screens/element.ts';
import { hub } from './hub.ts';
import './style.css';

const picture = (d: string): SVGSVGElement => {
  const svg = icon('minus');
  svg.querySelector('path')!.setAttribute('d', d);
  return svg;
};
const LINES = 'M4.5 7h15M4.5 12h15M4.5 17h15';

function create(app: AppContext): void {
  let windows: Promise<ReturnType<typeof import('./window.ts')['createWindows']>> | null = null;
  const get = () => {
    windows ??= import('./window.ts').then(({ createWindows }) => createWindows(app));
    // Asked for again next time.
    windows.catch(() => { windows = null; });
    return windows;
  };

  const playName = element('span', '', { textContent: 'Play' });
  const play = element('button', 'play-pill play-games', { type: 'button', title: 'Games', onclick: () => {
    play.blur();
    hub.open();
  } }, icon('play'), playName);
  hub.open = () => {
    get().then((it) => it.games(), (error: unknown) => {
      console.warn('No games:', error);
      playName.textContent = 'Try again';
      setTimeout(() => { playName.textContent = 'Play'; }, 4000);
    });
  };

  /** From the bike to the otter or back. Asks first if that ends a game. */
  const change = (): void => {
    if (!hub.asOtter || hub.coming) return;
    const to = hub.who === 'otter' ? 'bike' : 'otter';
    const go = (): void => (to === 'bike' ? hub.asBike() : hub.asOtter!());
    if (!hub.now?.needs || hub.now.needs === to) return go();
    get().then((it) => it.ask(to, go), go);
  };
  const other = element('button', 'play-pill play-change', { type: 'button', onclick: () => {
    other.blur();
    change();
  } });

  const menu = element('button', 'screens-round play-menu', { type: 'button', title: 'Menu', onclick: () => show(!open) }, picture(LINES));
  menu.setAttribute('aria-label', 'Menu');
  let open = false;
  let release: (() => void) | null = null;
  const show = (on: boolean): void => {
    if (on === open) return;
    open = on;
    document.body.classList.toggle('play-menu-open', on);
    menu.setAttribute('aria-expanded', String(on));
    menu.replaceChildren(on ? icon('close') : picture(LINES));
    // Nobody falls down while looking for something.
    if (on) release = app.holdStill();
    else {
      release?.();
      release = null;
    }
  };
  // Light and sound can be tried out. Anything else leads away from the menu, and so does a tap beside it.
  addEventListener('click', (e) => {
    if (!open || !(e.target instanceof Element) || menu.contains(e.target)) return;
    const chosen = e.target.closest('.screens-buttons, .screens-second, .play-more');
    if (!chosen || (e.target.closest('button') && !e.target.closest('.screens-sound, [aria-label^="Time of day"]'))) show(false);
  }, { capture: true });

  addEventListener('keydown', (e) => {
    if (e.key === 'Escape') show(false);
    if (keyOf(e) !== 'KeyG' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return;
    if (document.querySelector('dialog[open]') || app.still || document.body.classList.contains('screens-opening')) return;
    // The otter holds the bike's controls itself.
    if (hub.who === 'otter' || !app.controlsHeld) change();
  });

  const credits = element('button', 'screens-round', { type: 'button', onclick: () => document.querySelector<HTMLElement>('#credits-open')?.click() }, icon('link'));
  credits.setAttribute('aria-label', 'Credits');

  const row = element('div', 'play-row', {}, play, other, menu);
  app.slot('top-right').append(row, element('div', 'play-more', {}, credits));
  const draw = (): void => {
    const otter = hub.who === 'otter';
    other.replaceChildren(icon(otter ? 'bike' : 'otter'), element('span', '', { textContent: hub.coming ? 'Coming' : otter ? 'Bike' : 'Otter' }));
    other.title = otter ? 'Get on the bike (G)' : 'Be the otter (G)';
    other.setAttribute('aria-label', otter ? 'Get on the bike' : 'Be the otter');
    other.classList.toggle('play-as-otter', !otter);
    other.disabled = hub.coming;
    other.hidden = hub.asOtter === null;
  };
  hub.onChange(draw);
  draw();
  queueMicrotask(draw);
}

/** The row at the top that is the same on the bike and as the otter: games, the other one of the two, and the menu. */
export default {
  id: 'play',
  // After the otter, whose button is in it, and before the ride's round buttons.
  order: 240,
  init(app) {
    // The practice area has no games.
    if (!app.params.has('demo')) create(app);
  },
} satisfies AppModule;
