import type { AppContext, AppModule } from '../../core/module.ts';
import { element, icon } from '../screens/element.ts';
import { extras } from '../screens/extras.ts';
import type { Game } from './game.ts';
import './way.css';

/**
 * An otter who swings through the city on a raffia string, for whoever leaves the bike for a while.
 * This file is all that a ride loads of it. The rest comes when somebody asks for the otter: with
 * its button on the start screen or beside the map, or with ?swing in the address.
 */
const asked = new URLSearchParams(location.search).has('swing');
/** Seconds that a word about it stays at the top. */
const TOLD = 6;
/** The same after a link to the otter, because the city hides it while it loads. */
const TOLD_AT_FIRST = 25;

const WORDS = { idle: 'Swing as an otter', coming: 'The otter is on its way', failed: 'No otter yet. Try again' };

const load = (): Promise<typeof import('./game.ts')> => import('./game.ts');
/** Already on its way while the ride gets ready. */
const early = asked ? load() : null;
// It is dealt with below, once there is a ride to go on with.
early?.catch(() => {});

let game: Game | null = null;

function offer(app: AppContext): void {
  let coming: Promise<Game> | null = null;
  const buttons: HTMLButtonElement[] = [];
  const tell = (text: string): void => {
    for (const button of buttons) button.textContent = text;
  };
  const note = element('p', 'screens-reminder', { hidden: true });
  note.setAttribute('role', 'status');
  let hide = 0;
  /** For whoever can't see the buttons. */
  const say = (text: string, seconds = Infinity): void => {
    note.textContent = text;
    note.hidden = false;
    clearTimeout(hide);
    if (seconds < Infinity) hide = window.setTimeout(() => { note.hidden = true; }, seconds * 1000);
  };

  const get = (files = load()): Promise<Game> => {
    coming ??= files.then(({ createGame }) => (game = createGame(app, () => {
      note.hidden = true;
      tell(WORDS.idle);
    })));
    // Asked for again next time.
    coming.catch(() => { coming = null; });
    return coming;
  };
  const call = async (): Promise<void> => {
    tell(WORDS.coming);
    const riding = !document.body.classList.contains('screens-opening');
    if (riding) say(WORDS.coming);
    try {
      (await get()).begin();
    } catch (error) {
      console.warn('No otter:', error);
      tell(WORDS.failed);
      if (riding) say('The otter didn’t arrive. The bike is still here.', TOLD);
    }
  };
  const button = (look: string): HTMLButtonElement => {
    const made = element('button', look, { type: 'button', textContent: WORDS.idle, onclick: () => {
      made.closest('dialog')?.close();
      void call();
    } });
    buttons.push(made);
    return made;
  };
  extras.ways.append(button('screens-go swing-way'));
  extras.atlas.append(button('screens-quiet'));
  app.slot('top').append(note);
  // While riding too, or whoever got on the bike would have to look for the otter behind the map.
  const back = element('button', 'screens-round swing-back', { type: 'button', title: WORDS.idle, onclick: () => void call() }, icon('otter'), element('span', '', { textContent: 'Otter' }));
  back.setAttribute('aria-label', WORDS.idle);
  app.slot('top-right').append(back);

  if (!early) return;
  const release = app.holdControls();
  get(early).then((it) => it.welcome(), (error: unknown) => {
    console.warn('No otter:', error);
    say('The otter didn’t arrive. The bike is still here.', TOLD_AT_FIRST);
  }).finally(release);
}

export default {
  id: 'swing',
  // Right after the bike, so that everything else goes by where the otter is.
  order: 110,
  credits: [
    { text: 'The otter’s music was composed for this app, with tabla recorded by dio_333, from the samples of Sonic Pi', url: 'https://github.com/sonic-pi-net/sonic-pi/blob/dev/etc/samples/README.md', licence: 'CC0' },
  ],
  init(app) {
    // The practice area has nothing to swing from.
    if (!app.params.has('demo')) offer(app);
  },
  update(dt) {
    game?.update(dt);
  },
} satisfies AppModule;
