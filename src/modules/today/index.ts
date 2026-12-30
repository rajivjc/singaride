import type { AppContext, AppModule } from '../../core/module.ts';
import { resume } from '../../core/resume.ts';
import { extras } from '../screens/extras.ts';
import { hub } from '../play/hub.ts';
import { again } from '../stories/again.ts';
import { browserStorage } from '../stories/found.ts';
import { STORIES } from '../stories/list.ts';
import { dateInWords, dateOf, dayOf, rideOf, singaporeDay } from './day.ts';
import { FOUND, LEVEL, guide, turnTo, type DayRoute } from './guide.ts';
import { drawCard } from './picture.ts';
import { Progress } from './progress.ts';
import routes from './routes.json' with { type: 'json' };
import { ClueStrip } from './strip.ts';
import { createWindow } from './window.ts';
import './style.css';

/** Metres. Further than this from the way, carrying on starts at the last spot found. */
const NEAR = 400;
/** Seconds between looks at which way to go. */
const LOOK = 0.25;

let update: ((dt: number) => void) | null = null;

function start(app: AppContext): (dt: number) => void {
  const asked = dayOf(app.params.get('today'));
  const today = (): number => asked ?? singaporeDay();
  const progress = new Progress(browserStorage());
  let day = today();
  let ride = rideOf(day);
  let route = {} as DayRoute;
  let stories: (typeof STORIES)[number][] = [];
  let showing = false;
  let wait = 0;

  /** Takes up the ride of a day, with what was found already if it is the same one. */
  const take = (next: number): void => {
    day = next;
    ride = rideOf(day);
    route = (routes as unknown as Record<string, DayRoute>)[ride.id]!;
    stories = ride.finds.map((id) => STORIES.find((s) => s.id === id)!);
    if (progress.date !== dateOf(day)) progress.begin(dateOf(day));
    progress.found = Math.min(progress.found, stories.length);
  };
  // A page that starts again by itself goes on with the ride, also past midnight. A new visit begins without it.
  if (!resume.from) progress.riding = false;
  take((progress.riding ? dayOf(progress.date) : null) ?? day);

  const districts = () => stories.map((s) => s.district);
  const over = (): boolean => progress.found >= stories.length;

  const strip = new ClueStrip({
    onWay() {
      showing = !showing;
      wait = 0;
      strip.showWay(showing);
    },
    onCard: () => open(),
    onStop: () => stop(),
  });
  const stop = (): void => {
    progress.riding = false;
    progress.save();
    strip.hide();
    hub.end('today');
  };
  const on = (): void => hub.begin({ id: 'today', title: 'Ride of the day', needs: 'bike', stop });
  const touch = matchMedia('(pointer: coarse)').matches;
  if (touch) app.hud.append(strip.element);
  else app.slot('top').append(strip.element);

  const showClue = (): void => {
    strip.show(districts(), progress.found, stories[progress.found]?.hint ?? null);
    strip.showWay(showing && !over());
  };

  const go = (): void => {
    on();
    if (hub.who === 'otter') hub.asBike();
    progress.riding = true;
    const { found } = progress;
    const { x, z } = app.rider.position;
    const near = found > 0 && guide(route.legs[found]!, x, z).off < NEAR && !document.body.classList.contains('screens-opening');
    if (!near) {
      const from = route.finds[found - 1];
      const way = route.legs[found]!.way;
      extras.travel?.(found === 0 || !from
        ? { name: 'Ride of the day', about: '', ...route.start }
        : { name: 'Ride of the day', about: '', x: way[0]!, z: way[1]!, y: from.y, heading: guide(route.legs[found]!, way[0]!, way[1]!).heading, spare: undefined });
    }
    showClue();
    progress.save();
  };

  // The published address if the build knows it, also on a copy of the ride for testing.
  const site = new URL(document.querySelector<HTMLMetaElement>('meta[property="og:url"]')?.content || './', location.origin + location.pathname);
  const panel = createWindow(app, {
    onGo: go,
    onAgain() {
      progress.begin(dateOf(day));
      go();
    },
    async picture() {
      const canvas = await drawCard(
        { date: dateInWords(day), title: ride.title, area: ride.area, metres: progress.track.metres, site: site.host },
        progress.track.lines, route.finds, districts(),
      );
      const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, 'image/jpeg', 0.93));
      canvas.width = canvas.height = 0;
      if (!blob) throw new Error('The card could not be made');
      return { blob, name: `ride-around-singapore-${dateOf(day)}.jpg` };
    },
    text: () => `Ride Around Singapore, ${dateInWords(day)}\n${ride.title} ${'💠'.repeat(stories.length)}\nAll three found. Can you find them too?\n${site.origin}${site.pathname}?today`,
  });

  function open(): void {
    // Past midnight in Singapore the next one is there, unless this one or its card is still on the screen.
    if (!progress.riding && today() !== day) take(today());
    panel.open({
      date: dateInWords(day), title: ride.title, area: ride.area, districts: districts(), found: progress.found,
      metres: route.legs.reduce((sum, l) => sum + l.metres, 0),
    });
  }

  hub.games.push({
    id: 'today', order: 4, title: 'Ride of the day', about: ride.title, icon: 'bike', colour: '#a35a00', who: ['bike'],
    state: () => (over() ? 'done' : `${progress.found} of ${stories.length}`),
    open,
  });
  if (progress.riding) {
    showClue();
    on();
  }
  if (app.params.has('today') && !resume.from) open();

  return (dt) => {
    panel.update();
    if (!progress.riding || over() || app.controlsHeld || dt === 0) return;
    const { position: { x, y, z }, heading } = app.rider;
    progress.track.add(x, z);
    const spot = route.finds[progress.found]!;
    if (Math.hypot(spot.x - x, spot.z - z) <= FOUND && Math.abs(spot.y - y) <= LEVEL) {
      const { id } = stories[progress.found]!;
      progress.found++;
      // On a phone the story covers the clue, and with it the way to the card.
      again.show(id, over() && touch ? { words: 'See your card', onclick: open } : undefined);
      if (over()) progress.done++;
      progress.save();
      showClue();
      return;
    }
    wait -= dt;
    if (!showing || wait > 0) return;
    wait = LOOK;
    const way = guide(route.legs[progress.found]!, x, z);
    strip.point(way.metres, turnTo(way.heading, heading));
  };
}

/** One short ride a day, the same for everyone: three clues, three spots, and a card to keep. */
export default {
  id: 'today',
  // After the stories, which show their own card for a spot found for the first time.
  order: 265,
  init(app) {
    // The practice area has none of the places.
    if (!app.params.has('demo')) update = start(app);
  },
  update(dt) {
    update?.(dt);
  },
} satisfies AppModule;
