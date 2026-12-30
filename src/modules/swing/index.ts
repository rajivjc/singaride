import type { AppContext, AppModule } from '../../core/module.ts';
import { element } from '../screens/element.ts';
import { hub, type Errand } from '../play/hub.ts';
import { countOf, PUPS_IN_ALL, RUNS_IN_ALL } from './sizes.ts';
import type { Game } from './game.ts';

/**
 * An otter who swings through the city on a raffia string, for whoever leaves the bike for a while.
 * This file is all that a ride loads of it. The rest comes when somebody asks for the otter: with
 * Otter on the start screen or while riding, a game that needs it, or ?swing in the address.
 */
const asked = new URLSearchParams(location.search).has('swing');
/** Seconds that a word about it stays at the top. */
const TOLD = 6;
/** The same after a link to the otter, because the city hides it while it loads. */
const TOLD_AT_FIRST = 25;

const COMING = 'The otter is on its way';

const load = (): Promise<typeof import('./game.ts')> => import('./game.ts');
/** Already on its way while the ride gets ready. */
const early = asked ? load() : null;
// It is dealt with below, once there is a ride to go on with.
early?.catch(() => {});

let game: Game | null = null;

function offer(app: AppContext): void {
  let coming: Promise<Game> | null = null;
  const note = element('p', 'screens-reminder screens-now', { hidden: true });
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
      if (hub.coming) hub.become('bike');
    })));
    // Asked for again next time.
    coming.catch(() => { coming = null; });
    return coming;
  };
  const call = async (errand?: Errand): Promise<void> => {
    if (hub.who === 'otter') return errand?.then?.();
    if (hub.coming) return;
    hub.become('bike', true);
    say(COMING);
    try {
      (await get()).begin(errand);
    } catch (error) {
      console.warn('No otter:', error);
      hub.become('bike');
      say('The otter didn’t arrive. The bike is still here.', TOLD);
    }
  };
  hub.asOtter = (errand) => void call(errand);
  hub.asBike = () => game?.leave();
  hub.games.push({
    id: 'missions', order: 2, title: 'Missions', about: 'Race the bus, chase a bird, ride a giant lizard', icon: 'star', colour: '#d92e63', who: ['otter'],
    state: () => `${countOf('swing-runs')} of ${RUNS_IN_ALL}`,
    open: async () => (await get()).missions(),
  }, {
    id: 'pups', order: 3, title: 'Find the pups', about: 'Ten little otters ran off', icon: 'otter', colour: '#7a543b', who: ['otter'],
    state: () => `${countOf('swing-pups')} of ${PUPS_IN_ALL}`,
    open: async () => (await get()).pups(),
  });
  app.slot('top').append(note);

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
