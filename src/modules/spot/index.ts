import type { AppContext, AppModule } from '../../core/module.ts';
import { resume } from '../../core/resume.ts';
import { svy21ToWgs84, worldToSvy21 } from '../../world/grid.ts';
import { hub } from '../play/hub.ts';
import { decode, type View } from './code.ts';
import { Invite } from './invite.ts';
import { readFound, readGoing } from './keep.ts';
import { ours, pictureOf, SPOTS, type Spot } from './spots.ts';
import { startFor } from './start.ts';
import type { Search } from './search.ts';
import './way.css';

const NAME = 'Find this spot';

/** Someone opened a link to a corner: one of ours, a friend's, or neither if the link is broken. */
export interface Invited {
  spot: Spot | null;
  view: View | null;
  invite: Invite;
}

const params = new URLSearchParams(location.search);
const asked = params.has('demo') || resume.from ? null : params.get('spot');
/** The address as it was. */
const address = location.href;

/** The page begins at a friend's corner, or near one of ours, as there is a picture of that already. */
const invited = ((): Invited | null => {
  if (asked === null) return null;
  const spot = ours(asked);
  const view = spot ? null : decode(asked);
  const invite = new Invite(spot !== null);
  document.querySelector('#hud')?.append(invite.element);
  const start = view ?? (spot && startFor(spot));
  if (start) {
    // Read once more when the app is made, right after this. It is put back then.
    const { e, n } = worldToSvy21(start.x, start.z);
    const { lat, lon } = svy21ToWgs84(e, n);
    const heading = (start.heading * 180) / Math.PI;
    history.replaceState(history.state, '', `${location.pathname}?at=${lat.toFixed(6)},${lon.toFixed(6)}&heading=${heading.toFixed(0)}`);
  }
  if (spot) invite.picture(pictureOf(spot));
  return { spot, view, invite };
})();

const load = (): Promise<typeof import('./search.ts')> => import('./search.ts');
/** On its way while the city loads, for a link or for a search that a phone cut short. */
const early = invited || (resume.from && readGoing()) ? load() : null;
// It is dealt with below.
early?.catch(() => {});

let search: Search | null = null;

function offer(app: AppContext): void {
  let coming: Promise<Search> | null = null;
  const get = (files = load()): Promise<Search> => {
    coming ??= files.then(({ createSearch }) => (search = createSearch(app, invited)));
    // Asked for again next time.
    coming.catch(() => { coming = null; });
    return coming;
  };
  hub.games.push({
    id: 'spot', order: 1, title: NAME, about: 'Go where a picture was taken', icon: 'camera', colour: '#00694b', who: ['bike', 'otter'],
    state: () => `${readFound(SPOTS.map(({ id }) => id)).size} of ${SPOTS.length}`,
    open: async () => (await get()).list(),
  });

  if (!early) return;
  if (!invited) return void get(early).catch((error: unknown) => console.warn('The search is over:', error));
  history.replaceState(history.state, '', address);
  const release = app.holdControls();
  get(early).catch((error: unknown) => {
    console.warn('No picture to find:', error);
    invited.invite.failed(() => invited.invite.leave(), 'The picture didn’t arrive. The bike is still here.');
  }).finally(release);
}

/** A picture from somewhere in the city, and the way to where it was taken: ours, or a friend's from a link. */
export default {
  id: 'spot',
  // After the ride's camera, the otter's and photo mode's.
  order: 270,
  init(app) {
    // The practice area has none of the places.
    if (!app.params.has('demo')) offer(app);
  },
  update(dt) {
    search?.update(dt);
  },
} satisfies AppModule;
