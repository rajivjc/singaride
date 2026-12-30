import type { Object3D } from 'three';
import { keyOf } from '../../core/keys.ts';
import type { AppContext, AppModule } from '../../core/module.ts';
import { loading } from '../../core/loading.ts';
import { steadyView } from '../../core/steady.ts';
import { resume } from '../../core/resume.ts';
import type { TiledWorld } from '../../world/world.ts';
import { lookFrom } from '../../world/look.ts';
import { arriveAt } from './arrive.ts';
import { createAtlas } from './atlas.ts';
import { loadMapIndex } from './chart.ts';
import { element, icon, keyCap, type IconName } from './element.ts';
import { Flight, LOAD_AROUND } from './flight.ts';
import { extras } from './extras.ts';
import { hub } from '../play/hub.ts';
import { createHelp } from './help.ts';
import { BOXED_IN, openWay } from './landing.ts';
import { Minimap } from './minimap.ts';
import type { Place, Spot } from './places.ts';
import { StreetSign } from './sign.ts';
import { createSoundControl } from './sound.ts';
import { createStartScreen, type StartScreen } from './start.ts';
import { Streets } from './streets.ts';
import { createTimeControl, TIME_LABELS } from './times.ts';
import { createTouchControls } from './touch.ts';
import { createTurnButton, whenPageStaysUpright } from './turn.ts';
import { TravelCover } from './travel.ts';
import './style.css';

/** Keys that also press the start button, so that nobody has to find it. */
const START_KEYS = ['Enter', 'Space', 'KeyW', 'ArrowUp'];
/** Show the flight once this much of the city is in, or after this long. */
const ENOUGH = 0.8;
const LONGEST_WAIT = 9;
/** The first call comes before anything is drawn, and the second before the first picture is. */
const DRAWN = 2;
/** Seconds to wait for the closest streets and the skyline before the ride may start anyway. */
const LONGEST_FIRST = 8;
/** Seconds without anything being prepared before the flight gets going, and the longest it hangs still. */
const QUIET = 0.6;
const LONGEST_HANG = 30;
const LONGEST_JUMP_WAIT = 5000;
/** The same for what isn't a tile, such as Jewel's roof. It is made in the browser and always gets done. */
const LONGEST_HELD_WAIT = 10_000;
/** Seconds. After a ride cut short everything is loaded again, which takes longer than a jump. */
const LONGEST_RETURN = 20;
/** After so many seconds of landing, tell how to skip the rest if that is still longer than `WORTH_SKIPPING`. */
const LANDING_JUDGED = 1.5;
const WORTH_SKIPPING = 5;

/** Share of the tiles in reach that are in place. */
function loaded(app: AppContext): number {
  const { ready, pending } = (app.world as TiledWorld).streamer.counts;
  return ready + pending === 0 ? 0 : ready / (ready + pending);
}

function roundButton(name: IconName, label: string, key: string, onclick: () => void): HTMLButtonElement {
  const button = element('button', 'screens-round', { type: 'button', title: `${label} (${key})`, onclick }, icon(name));
  button.setAttribute('aria-label', label);
  return button;
}

/**
 * Has the next frame draw everything that is loaded, in view or not, so that its shapes and
 * pictures are on the graphics card before anyone is watching. Call the result after that frame.
 */
function drawEverything(app: AppContext): () => void {
  const changed: Object3D[] = [];
  app.scene.traverse((o) => {
    if (!o.frustumCulled) return;
    o.frustumCulled = false;
    changed.push(o);
  });
  return () => {
    for (const o of changed) o.frustumCulled = true;
  };
}

/** The opening: a cover, then the flight behind the start screen, then the landing. */
function createOpening(app: AppContext, screen: StartScreen, onHelp: () => void, onDone: () => void) {
  const release = app.holdControls();
  // Loading has all the time to itself until the flight is shown.
  app.calm = false;
  app.unseen = true;
  const flight = new Flight();
  /** On the clock, because frames are longest where the wait is, and a frame counts for no more than a tenth of a second. */
  let since: number | null = null;
  const waited = (): number => (since === null ? 0 : (performance.now() - since) / 1000);
  let frames = 0;
  let covered = true;
  let putBack: (() => void) | null = null;
  let over = false;
  let hung = 0;
  let quiet = 0;
  let landingSince = 0;
  const hint = element('p', 'screens-skip', { textContent: matchMedia('(pointer: coarse)').matches ? 'Tap to start right away' : 'Press any key to start right away', hidden: true });
  hint.setAttribute('role', 'status');
  app.hud.append(hint);
  const suggestSkipping = (): void => {
    const seconds = (performance.now() - landingSince) / 1000;
    if (hint.hidden && seconds > LANDING_JUDGED && flight.landsIn(seconds) > WORTH_SKIPPING) hint.hidden = false;
  };

  const uncover = (): void => {
    covered = false;
    app.unseen = false;
    putBack?.();
    screen.uncover();
    // The picture hardly moves until the flight gets going, so this is the time to prepare the evening.
    flight.waiting = app.calm = !flight.isLanding;
  };
  const begin = (): void => {
    // Pressed before the flight was shown: land from over the bay all the same.
    if (covered) flight.update(0, app.camera);
    uncover();
    screen.leave();
    flight.land(app.camera);
    landingSince = performance.now();
    app.calm = false;
    if (steadyView.on) flight.finish();
  };
  screen.onStart = begin;
  screen.onHelp = onHelp;
  const home = { x: 0, z: 0, heading: 0 };
  const off = app.events.on('spawn', ({ x, z, heading }) => {
    Object.assign(home, { x, z, heading });
  });

  const onKey = (e: KeyboardEvent): void => {
    if (e.repeat || document.querySelector('dialog[open]')) return;
    if (flight.isLanding) return flight.finish();
    const key = keyOf(e);
    // A focused button deals with Enter and Space by itself.
    if (e.target instanceof HTMLButtonElement && (key === 'Enter' || key === 'Space')) return;
    // The arrow keys and Space pick a time of day.
    if (e.target instanceof HTMLInputElement && key !== 'Enter') return;
    if (START_KEYS.includes(key) && frames > DRAWN) screen.go();
  };
  const onPress = (): void => {
    if (flight.isLanding) flight.finish();
  };
  addEventListener('keydown', onKey);
  app.renderer.domElement.addEventListener('pointerdown', onPress);

  // Runs even while the map under the rider is still on its way and `update` doesn't.
  const watch = setInterval(() => {
    if (since !== null && frames > DRAWN) loading.reach('tiles', loaded(app) / ENOUGH);
  }, 120);

  const end = (): void => {
    over = true;
    hint.remove();
    app.calm = null;
    off();
    clearInterval(watch);
    removeEventListener('keydown', onKey);
    app.renderer.domElement.removeEventListener('pointerdown', onPress);
    document.body.classList.remove('screens-opening');
    release();
    onDone();
  };

  return {
    get isLanding(): boolean {
      return flight.isLanding;
    },
    /** Gives the rider the bike without the landing, because they are going somewhere else. */
    skip(): void {
      // During the flight the rider is over the bay, and nobody wants to come back to that.
      Object.assign(app.rider.position, { x: home.x, z: home.z });
      uncover();
      screen.leave();
      end();
    },
    /** Returns false once the rider has the bike. */
    update(dt: number): boolean {
      if (over) return false;
      frames++;
      if (frames > DRAWN) {
        since ??= performance.now();
        if ((app.world as TiledWorld).streamer.firstViewReady || waited() > LONGEST_FIRST) screen.setReady();
        if (over) return false;
      }
      if (covered) {
        // Behind the cover is the ride's own view, so what it needs has been drawn before the landing.
        if (loaded(app) <= ENOUGH && waited() <= LONGEST_WAIT) return true;
        if (!putBack) {
          app.unseen = false;
          putBack = drawEverything(app);
          return true;
        }
        uncover();
      }
      if (flight.waiting) {
        hung += dt;
        quiet = app.time.preparing ? 0 : quiet + dt;
        if (quiet > QUIET || hung > LONGEST_HANG) flight.waiting = app.calm = false;
      }
      if (flight.update(steadyView.on && !flight.isLanding ? 0 : dt, app.camera)) {
        // Glides home with the landing. A jump would load a whole neighbourhood at once.
        if (flight.isLanding) suggestSkipping();
        const { position } = app.rider;
        const away = 1 - flight.landed;
        position.x += (LOAD_AROUND.x - position.x) * away;
        position.z += (LOAD_AROUND.z - position.z) * away;
        return true;
      }
      end();
      // The start may have gone out of reach while the flight was over the bay.
      if (app.world.status(home.x, home.z) !== 'ready') app.requestSpawn(home.x, home.z, home.heading);
      return false;
    },
  };
}

/** Moves the rider behind a cover, and lifts it when there is something to see. */
function createTravel(app: AppContext): (place: Place | Spot) => void {
  const cover = new TravelCover();
  app.hud.append(cover.element);
  let release: (() => void) | null = null;
  /** Where the rider was before the jump. */
  let from = { x: 0, y: 0, z: 0, heading: 0 };
  const land = (): void => {
    cover.hide();
    release?.();
    release = null;
  };
  let arrive: ((at: { x: number; y: number; z: number; heading: number }) => void) | null = null;
  app.events.on('spawn', (at) => arrive?.(at));
  return (to) => {
    const { name, x, z, heading, y } = to;
    // Set for spots nobody has looked at, which may face a wall or be in a corner.
    let spare = 'spare' in to ? to.spare : undefined;
    let turned = !('spare' in to);
    if (!release) {
      release = app.holdControls();
      from = { ...app.rider.position, heading: app.rider.heading };
    }
    // The tiles that count are known once the ride has looked around the new place.
    const asked = performance.now();
    const share = (): number => (performance.now() - asked < 400 ? 0 : loaded(app));
    cover.show(name, share, { label: 'Go back to where I was', take: () => {
      cover.show('Back to where you were', share, { label: 'Load the page again', take: () => location.reload() });
      arrive = () => {
        arrive = null;
        land();
      };
      app.requestSpawn(from.x, from.z, from.heading, from.y);
    } });
    arrive = (at) => {
      if (!turned) {
        const way = openWay(app.world, at.x, at.y, at.z, at.heading);
        if (way.free < BOXED_IN && spare) {
          const other = spare;
          spare = undefined;
          return app.requestSpawn(other.x, other.z, other.heading, other.y);
        }
        turned = true;
        if (way.heading !== at.heading) return app.requestSpawn(at.x, at.z, way.heading, at.y);
      }
      arrive = null;
      const since = performance.now();
      // What is still to be made at the new place is only known after a frame there.
      const { frame } = app.renderer.info.render;
      const timer = setInterval(() => {
        const waited = performance.now() - since;
        if (loaded(app) < 0.85 && waited < LONGEST_JUMP_WAIT) return;
        if ((loading.held || app.renderer.info.render.frame < frame + 2) && waited < LONGEST_HELD_WAIT) return;
        clearInterval(timer);
        // Another jump has started since.
        if (arrive || !release) return;
        land();
      }, 100);
    };
    app.requestSpawn(x, z, heading, y);
  };
}

/** Seconds of standing still before the note about looking around, and how long it stays. */
const STOPPED = 0.8;
const NOTE_TIME = 7;

/** Reminds a new rider of the first few keys until they get going, and on a phone, the first time they stop, how to look around. */
function createReminder(touch: boolean): { element: HTMLElement; say(text: string): void; update(speed: number, dt: number): void } {
  const keys = (...names: string[]) => names.map(keyCap);
  const note = touch
    ? element('p', 'screens-reminder', { textContent: 'Hold your left thumb on the screen and push up to ride' })
    : element('p', 'screens-reminder', {}, ...keys('KeyW'), ' pedal ', ...keys('KeyA', 'KeyD'), ' steer ', ...keys('Space'), ' brake ', ...keys('M'), ' map');
  let ridden = false;
  let stood = 0;
  return {
    element: note,
    say(text) {
      note.textContent = text;
      note.classList.remove('screens-leaving');
      setTimeout(() => {
        if (note.textContent === text) note.classList.add('screens-leaving');
      }, NOTE_TIME * 1000);
    },
    update(speed, dt) {
      if (speed > 2.5) {
        note.classList.add('screens-leaving');
        ridden = true;
      }
      if (!touch || !ridden || stood > NOTE_TIME) return;
      const before = stood;
      stood = speed < 0.35 ? stood + dt : stood > STOPPED ? Infinity : 0;
      if (stood > STOPPED && before <= STOPPED) {
        note.textContent = 'Drag sideways to look around. Tap to look ahead again.';
        note.classList.remove('screens-leaving');
      }
      if (stood > NOTE_TIME) note.classList.add('screens-leaving');
    },
  };
}

/** Says which light is on its way, unless it is there almost at once. */
function createComingNote(): { element: HTMLElement; show(name: string | null): void } {
  const note = element('p', 'screens-reminder screens-coming', { hidden: true });
  note.setAttribute('role', 'status');
  let wait: ReturnType<typeof setTimeout> | undefined;
  return {
    element: note,
    show(name) {
      clearTimeout(wait);
      if (!name) note.hidden = true;
      else if (!note.hidden) note.textContent = `${name} is on its way`;
      else {
        wait = setTimeout(() => {
          note.hidden = false;
          note.textContent = `${name} is on its way`;
        }, 900);
      }
    },
  };
}

/**
 * Up as soon as this file runs, because the rest of the app takes a moment.
 * Links to a spot, tests and the robot cyclist go straight to riding.
 */
function showStartScreen(): StartScreen | null {
  const params = new URLSearchParams(location.search);
  const direct = ['at', 'demo', 'paused', 'spot'].some((name) => params.has(name));
  if ((direct && !params.has('intro')) || resume.from) return null;
  const screen = createStartScreen();
  document.body.classList.add('screens-opening');
  document.querySelector('#hud')?.append(screen.element);
  return screen;
}
const start = showStartScreen();

/** The ride goes on from where it was cut short. Says so until there is something to see. */
function showReturn(): TravelCover | null {
  if (!resume.from) return null;
  const cover = new TravelCover();
  cover.element.classList.add('screens-at-once');
  cover.show('Back to where you were', () => loading.share, { label: 'Start by the bay instead', take: () => location.assign(location.pathname) });
  document.querySelector('#hud')?.append(cover.element);
  return cover;
}
const returning = showReturn();

type Update = (dt: number) => void;

async function createScreens(app: AppContext): Promise<Update> {
  if (returning) {
    const { position: { x, z }, heading } = app.rider;
    arriveAt(app, [lookFrom({ x, z, heading }, innerWidth / innerHeight)], LONGEST_RETURN, () => returning.hide());
  }
  const { params } = app;
  const touch = matchMedia('(pointer: coarse)').matches;
  document.body.classList.toggle('screens-touch', touch);

  // Signs that turn and pins that drop keep still as well.
  const showStill = (on: boolean): void => void document.body.classList.toggle('screens-still', on);
  steadyView.onChange(showStill);
  showStill(steadyView.on);

  const sign = new StreetSign(app, new Streets());
  const reminder = createReminder(touch);
  app.slot('top').append(reminder.element);

  const soundButton = roundButton('sound', 'Sound', 'N', () => sound.toggle());
  const sound = createSoundControl(app.sound, soundButton);
  const turn = touch ? createTurnButton() : null;
  const help = createHelp(app, touch, turn !== null, sound.comfort);

  // Bright things on the screen are turned down once it is dark outside.
  const showDark = (): void => void document.body.classList.toggle('screens-dark', app.time.now !== 'morning');
  app.events.on('time', showDark);
  showDark();
  const pickedEarly = start?.time;
  const timeButton = roundButton('sun', 'Time of day', 'T', () => time.next());
  const coming = createComingNote();
  app.slot('top').append(coming.element);
  const time = createTimeControl(app, (now, onItsWay) => {
    const { name, icon: picture } = TIME_LABELS[now];
    timeButton.replaceChildren(icon(picture));
    timeButton.setAttribute('aria-label', `Time of day: ${name}`);
    timeButton.classList.toggle('screens-busy', onItsWay);
    coming.show(onItsWay ? name : null);
    if (start) start.time = now;
  });
  if (start) start.onTime = time.choose;
  // Picked while the app was still getting ready.
  if (pickedEarly && pickedEarly !== app.time.now) time.choose(pickedEarly);

  const cluster = element('div', 'screens-where', {}, sign.plate);
  const buttons = element('div', 'screens-buttons', {}, ...(touch ? [] : [extras.row]), timeButton, sound.element, roundButton('help', 'How to ride', 'H', help.toggle));
  app.slot('top-right').append(buttons);
  if (touch) app.slot('top-right').append(element('div', 'screens-second', {}, extras.row, ...(turn ? [turn] : [])));
  app.slot(touch ? 'top-left' : 'bottom-left').append(cluster);
  if (touch) {
    const thumbs = createTouchControls(app.renderer.domElement);
    app.hud.append(thumbs.stick);
    app.slot('bottom-right').append(thumbs.buttons);
    whenPageStaysUpright(() => reminder.say(turn
      ? 'Your phone keeps the page upright. Tap the two arrows at the top to ride sideways.'
      : 'Your phone keeps the page upright. Turn on auto-rotate, or open the page in your browser, to ride sideways.'));
  }

  let opening = start && createOpening(app, start, help.toggle, () => {
    opening = null;
  });

  if (start) start.onComfort = help.comfort;

  // The ride works without its picture map, so a missing one only leaves these out.
  let minimap: Minimap | null = null;
  let openMap = (): void => {};
  if (!params.has('demo')) {
    try {
      const index = await loadMapIndex();
      const travel = createTravel(app);
      const go = (place: Place | Spot): void => {
        opening?.skip();
        travel(place);
      };
      // From the start screen as whoever was picked there.
      const pick = (place: Place | Spot): void => (opening && hub.wants === 'otter' && hub.asOtter ? hub.asOtter({ from: place }) : go(place));
      openMap = createAtlas(app, index, touch, pick).toggle;
      if (start) start.whenReady(() => { extras.travel = go; });
      else extras.travel = go;
      if (start) start.onMap = openMap;
      minimap = new Minimap(index, openMap);
      cluster.append(minimap.button);
      timeButton.before(roundButton('map', 'Map and places', 'M', openMap));
    } catch (error) {
      console.warn('The map is unavailable:', error);
    }
  }

  // The credits are on the start screen and in the help. Without the start screen, the app's own link stays.
  document.body.classList.toggle('screens-own-credits', start !== null);

  const keys: Record<string, () => void> = { KeyM: () => openMap(), KeyN: sound.toggleAll, KeyU: sound.toggleMusic, KeyT: time.next, KeyH: help.toggle };
  addEventListener('keydown', (e) => {
    const key = keyOf(e);
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || (opening?.isLanding && key === 'KeyM')) return;
    keys[key]?.();
  });

  return (dt) => {
    if (opening?.update(dt)) return;
    minimap?.update(app.rider);
    sign.update(dt);
    reminder.update(Math.abs(app.rider.speed), dt);
  };
}

let update: Update | null = null;

export default {
  id: 'screens',
  // After the bike and its camera.
  order: 250,
  credits: [{ text: 'Overpass typeface', url: 'https://github.com/RedHatOfficial/Overpass', licence: 'SIL Open Font License 1.1' }],
  async init(app) {
    update = await createScreens(app);
  },
  update(dt) {
    update?.(dt);
  },
} satisfies AppModule;
