import type { AppContext } from '../../core/module.ts';
import { resume } from '../../core/resume.ts';
import { lookFrom } from '../../world/look.ts';
import { copy } from '../photo/save.ts';
import { turnTo } from '../today/guide.ts';
import { hub } from '../play/hub.ts';
import { arriveAt } from '../screens/arrive.ts';
import { extras } from '../screens/extras.ts';
import { marks } from '../screens/marks.ts';
import { PLACES } from '../screens/places.ts';
import { createChime } from '../stories/chime.ts';
import { Chip } from './chip.ts';
import { ASPECT, decode, encode, type View } from './code.ts';
import { Framer } from './frame.ts';
import { FOUND, levelAt, metresInWords, timeInWords, Trend, wayInWords } from './heat.ts';
import { hunt } from './hunt.ts';
import type { Invited } from './index.ts';
import { keepFound, keepGoing, readFound, readGoing, type Going } from './keep.ts';
import { SPOTS, ours, pictureOf, type Spot } from './spots.ts';
import { FAR, NEAR, startAround, startFor } from './start.ts';
import { Windows } from './windows.ts';
import './style.css';

/** Pixels of a friend's picture. */
const PICTURE = { width: 800, height: 600 };
/** Frames until the water mirrors the new view. */
const FRAMES = 4;
/** Seconds between looks at how far it is, for which "warmer" stays, and between notes for a page that ends. */
const LOOK = 0.25;
const SAID = 3;
const KEEP = 5;
/** Seconds until a friend's picture is taken, whatever is still missing. */
const LONGEST_WAIT = 25;
/** Metres a frame that nobody rides or swings: a jump. */
const JUMP = 40;
const HINTS = ['Give me a hint', 'Show me the way'];

export interface Search {
  /** Opens the list of pictures. */
  list(): void;
  update(dt: number): void;
}

/** What is looked for: a number for one of ours, a code for a friend's. */
const goalOf = (spot: Spot): Goal => ({ id: spot.id, x: spot.x, z: spot.z, url: pictureOf(spot), spot });
type Goal = { id: number | string; x: number; z: number; url: string; spot: Spot | null };

/** All of the search. Loaded when somebody asks for it, or comes with a friend's link. */
export function createSearch(app: AppContext, invited: Invited | null): Search {
  const touch = matchMedia('(pointer: coarse)').matches;
  const found = readFound(SPOTS.map((s) => s.id));
  const chime = createChime(app.sound);
  const trend = new Trend();
  let goal: Goal | null = null;
  let hints = 0;
  let seconds = 0;
  let metres = 0;
  let wait = 0;
  let said = 0;
  let keep = 0;
  const last = { x: 0, z: 0 };
  /** The view that a friend's picture is taken from, and the frames until then. */
  let posing: { view: View; frames: number; done: (url: string) => void } | null = null;

  const chip = new Chip(() => ask(), () => stop());
  app.slot('top').prepend(chip.element);

  const note = (): void => {
    if (!goal) return keepGoing(null);
    const going: Going = { id: goal.id, hints, seconds, metres, ...(goal.spot === null && { url: goal.url }) };
    keepGoing(going);
  };
  const away = (): number => (goal ? Math.hypot(goal.x - app.rider.position.x, goal.z - app.rider.position.z) : Infinity);
  const put = (): void => {
    hunt.on = goal !== null;
    document.body.classList.toggle('spot-on', hunt.on);
    if (goal) chip.show(goal.url);
    else chip.hide();
    marks.goal = null;
    trend.reset();
    Object.assign(last, { x: app.rider.position.x, z: app.rider.position.z });
    wait = 0;
    note();
  };
  const on = (): void => hub.begin({ id: 'spot', title: 'Find this spot', needs: null, stop });
  /** False if there is no known place to begin from. */
  const begin = (next: Goal): boolean => {
    [goal, hints, seconds, metres] = [next, 0, 0, 0];
    put();
    on();
    const far = away();
    if (far >= NEAR && far <= FAR && !document.body.classList.contains('screens-opening')) return true;
    const from = startFor({ x: next.x, z: next.z, ...(next.spot && { name: next.spot.name }) });
    // The name on the sign is where one starts, not where one goes.
    if (from) extras.travel?.(from);
    return from !== null;
  };
  const stop = (): void => {
    goal = null;
    put();
    hub.end('spot');
  };

  const clues = (): string[] => {
    if (!goal || hints === 0) return [];
    const { x, z } = app.rider.position;
    // Not by the name of the picture itself, or there would be nothing left to find.
    const near = PLACES.filter((p) => p.name !== goal!.spot?.name).map((p) => ({ p, far: Math.hypot(p.x - goal!.x, p.z - goal!.z) })).sort((a, b) => a.far - b.far)[0]!;
    const first = `It is ${metresInWords(away())} to the ${wayInWords(goal.x - x, goal.z - z)} of you${near.far < 900 ? `, not far from ${near.p.name}` : ''}.`;
    return hints > 1 ? [first, 'The arrow under your map points straight at it now.'] : [first];
  };
  const ask = (): void => {
    if (goal) windows.asked({ url: goal.url, friend: goal.spot === null, hints: clues(), next: HINTS[hints] ?? null });
  };
  const send = async (text: string, id: number | string): Promise<string> => {
    const url = `${new URL('./', document.baseURI).href}?spot=${id}`;
    if (touch && navigator.share) {
      try {
        await navigator.share({ text, url });
        return 'Sent.';
      } catch (error) {
        // Closing the menu without choosing counts as an error.
        if (error instanceof DOMException && error.name === 'AbortError') return '';
      }
    }
    return (await copy(`${text} ${url}`)) ? 'Link copied. Paste it to a friend.' : url;
  };
  const framer = new Framer(app, (view) => send('I hid a corner of Singapore for you. Can you find this spot?', encode(view)));

  /** From the start screen as whoever was picked there. */
  const choose = (next: Goal): void => {
    begin(next);
    if (hub.wants === 'otter' && hub.who === 'bike') hub.asOtter?.();
  };
  const pick = (): void => {
    const { x, z } = app.rider.position;
    const left = SPOTS.filter((s) => !found.has(s.id) && s.id !== goal?.id);
    if (left.length === 0) return;
    // One close by if there is any, so that not every picture means a jump across town.
    const close = left.filter((s) => {
      const far = Math.hypot(s.x - x, s.z - z);
      return far >= NEAR && far <= FAR;
    });
    const from = close.length ? close : left;
    choose(goalOf(from[Math.floor(Math.random() * from.length)]!));
  };
  let shared: Goal | null = null;
  const windows = new Windows(app, {
    look: (spot) => void choose(goalOf(spot)),
    any: pick,
    hide: () => framer.show(),
    hint() {
      hints++;
      note();
      ask();
    },
    stop,
    share: () => (shared ? send('Can you find this spot in Singapore?', shared.id) : Promise.resolve('')),
  });
  const list = (): void => windows.list(found, goal !== null);

  const win = (): void => {
    const won = goal!;
    if (won.spot) {
      found.add(won.spot.id);
      keepFound(found);
    }
    shared = won;
    const words = `${metresInWords(metres)} in ${timeInWords(seconds)}, ${hints === 0 ? 'without a hint' : hints === 1 ? 'with one hint' : 'with two hints'}`;
    stop();
    chime();
    windows.won({ url: won.url, spot: won.spot, words, all: found.size === SPOTS.length });
  };

  // A page that starts again by itself goes on with the search. A new visit begins without it.
  const going = resume.from ? readGoing() : null;
  if (going) {
    const spot = ours(going.id);
    const view = typeof going.id === 'string' ? decode(going.id) : null;
    if (spot) goal = goalOf(spot);
    else if (view && going.url?.startsWith('data:image/jpeg;base64,')) goal = { id: going.id, x: view.x, z: view.z, url: going.url, spot: null };
    ({ hints, seconds, metres } = going);
    if (goal) {
      put();
      on();
    }
  } else keepGoing(null);

  if (invited) {
    const { spot, view, invite } = invited;
    const release = app.holdControls();
    const go = (next: Goal) => (as: 'bike' | 'otter'): void => {
      // A friend's corner is where the page began, so one has to get away from it.
      if (!begin(next)) {
        const from = startAround(app.world, next);
        if (from) extras.travel?.({ name: 'A few streets away', about: '', ...from, heading: 0, spare: undefined });
      }
      invite.leave();
      release();
      if (as === 'otter') hub.asOtter?.();
    };
    if (!spot && !view) {
      invite.failed(() => {
        invite.leave();
        release();
      });
    } else {
      const { position: { x, z }, heading } = app.rider;
      const looks = [lookFrom({ x, z, heading: view?.heading ?? heading }, Math.max(ASPECT, innerWidth / innerHeight))];
      arriveAt(app, looks, LONGEST_WAIT, () => {
        if (spot) return invite.ready(go(goalOf(spot)));
        posing = { view: view!, frames: FRAMES, done: (url) => {
          invite.picture(url);
          invite.ready(go({ id: encode(view!), x: view!.x, z: view!.z, url, spot: null }));
        } };
      });
    }
  }

  const pose = (): void => {
    const { view: { x, y, z, heading, pitch, fov }, done } = posing!;
    const { camera } = app;
    const bike = app.scene.getObjectByName('bike');
    if (bike) bike.visible = false;
    camera.position.set(x, y, z);
    camera.rotation.set(pitch, -heading, 0, 'YXZ');
    if (posing!.frames-- > 0) return;
    posing = null;
    // After this frame, or the picture would be drawn in the middle of it.
    const drawn = app.takePicture({ ...PICTURE, fov });
    const url = drawn.toDataURL('image/jpeg', 0.8);
    drawn.width = drawn.height = 0;
    if (bike) bike.visible = true;
    done(url);
  };

  const update = (dt: number): void => {
    if (posing) return pose();
    framer.update();
    if (!goal || dt === 0) return;
    const { position: { x, z }, heading } = app.rider;
    // On the way to somewhere the rider is there already, and the city isn't.
    if (document.querySelector('.screens-travel:not([hidden], .screens-leaving)')) {
      Object.assign(last, { x, z });
      trend.reset();
      return;
    }
    seconds += dt;
    const step = Math.hypot(x - last.x, z - last.z);
    if (step < JUMP) metres += step;
    Object.assign(last, { x, z });
    if ((keep += dt) > KEEP) {
      keep = 0;
      note();
    }
    if ((said -= dt) < 0) chip.change(0);
    if ((wait -= dt) > 0) return;
    wait = LOOK;
    const far = away();
    if (far <= FOUND) return win();
    chip.heat(levelAt(far));
    const change = trend.look(far);
    if (change !== 0) {
      chip.change(change);
      said = SAID;
    }
    if (hints < 2) return;
    marks.goal = goal;
    chip.point(turnTo(Math.atan2(goal.x - x, z - goal.z), heading), metresInWords(far));
  };
  return { list, update };
}
