import type { AppContext } from '../../core/module.ts';
import type { Vector3 } from 'three';
import { keyOf } from '../../core/keys.ts';
import { element, icon } from '../screens/element.ts';
import { BY_BIKE, extras } from '../screens/extras.ts';
import { svy21ToWorld, wgs84ToSvy21 } from '../../world/grid.ts';
import type { TiledWorld } from '../../world/world.ts';
import { quietMusic } from '../music/index.ts';
import { AimView } from './aim.ts';
import { arrivalHeight, findArrival, type Arrival } from './arrival.ts';
import { SwingCamera } from './camera.ts';
import { City } from './city.ts';
import { GOALS, Goals } from './goals.ts';
import { Missions } from './missions.ts';
import { Score, type Trick } from './score.ts';
import { SwingControls } from './input.ts';
import { Leaves } from './leaves.ts';
import { FEET, SwingPhysics, type SwingInput } from './physics.ts';
import { Lesson } from './lesson.ts';
import { Perches } from './perches.ts';
import { Pilot } from './pilot.ts';
import { RopeView } from './rope.ts';
import { Solid } from './solid.ts';
import { SwingSound } from './sound.ts';
import { Otter } from './otter.ts';
import { Wake } from './wake.ts';
import { Welcome } from './welcome.ts';

const touch = matchMedia('(pointer: coarse)').matches;
/** Films and tests go straight to swinging, without the first minute. */
const paused = new URLSearchParams(location.search).has('paused');

/** Seconds between two looks for where the next string would go. */
const AIM_EVERY = 0.07;
const TIP_TIME = 6;
/** Seconds that a trick takes, and for which a press that came too early still counts. */
const TRICK = 0.72;
const TRICK_WAITS = 0.6;
const BEST = 'swing-best';
/** What the big map says instead of riding. */
const BY_STRING = { go: 'Swing from here', hint: 'to swing from there', pin: 'The otter comes in above the pin' };
/** Metres. The otter is about as far from the camera, so no leaf ever hides it. */
const LEAFLESS = 5.5;
/** Walls this near have to be there before anyone lets go of the ground. */
const AROUND = 90;
/** Seconds to wait for the otter's own shaders, at most. */
const LONGEST_DRESSING = 8;
/** On Shenton Way, with towers on both sides. From the start screen it always begins here. */
const START = { name: 'Shenton Way', about: '', ...at(1.27850, 103.84966), heading: Math.PI / 6 };

function at(lat: number, lon: number): { x: number; z: number } {
  const { e, n } = wgs84ToSvy21(lat, lon);
  return svy21ToWorld(e, n);
}
/** The city is still behind a cover, on the way to somewhere. */
const covered = (): boolean =>
  document.body.classList.contains('screens-opening') || document.querySelector('.screens-travel:not([hidden], .screens-leaving)') !== null;

export interface SwingHandle {
  physics: SwingPhysics;
  view: SwingCamera;
  otter: Otter;
  pilot: Pilot | null;
  /** For the film tool, which runs in the page and can't import. */
  Pilot: typeof Pilot;
  /** Puts it somewhere: on the roof or street at or below a height. */
  place(x: number, y: number, z: number, heading: number): void;
  start(): void;
  stop(): void;
  /** How many tiles nearby still have to be sorted. */
  prepare(): number;
}
/** What the button and the address can ask of it. */
export interface Game {
  /** Off the bike and onto the string, here or from the start screen, as soon as there is something to hold. */
  begin(): void;
  /** Puts a card in front that says what this is, and begins when its button is pressed. */
  welcome(): void;
  update(dt: number): void;
}
declare global {
  interface Window {
    swing?: SwingHandle;
  }
}

/** The best streak so far. Reading or keeping it fails where the browser is set to block that. */
function readBest(): number {
  try {
    return Number(localStorage.getItem(BEST)) || 0;
  } catch {
    return 0;
  }
}
function keepBest(points: number): void {
  try {
    localStorage.setItem(BEST, String(points));
  } catch {
    // Then it only counts until the page is closed.
  }
}

/** `onStart` hears each time that the otter takes over from the bike. */
export function createGame(app: AppContext, onStart: () => void): Game {
  const solid = new Solid();
  const perches = new Perches();
  const city = new City(app.world as TiledWorld, app.events, solid, perches);
  const physics = new SwingPhysics(app.world, solid, perches);
  const otter = new Otter();
  const rope = new RopeView();
  const view = new SwingCamera(app.camera, solid);
  const sound = new SwingSound(app.sound);
  otter.group.visible = false;
  app.scene.add(otter.group, rope.group);

  const aim = new AimView();
  const wake = new Wake();
  app.scene.add(aim.group, wake.group);
  let active = false;
  let release: (() => void) | null = null;
  /** Gives the controls back to the bike. Set while someone waits for the walls to be ready. */
  let waiting: (() => void) | null = null;
  /** From the start screen: goes where it begins, once that can work. */
  let travels = false;
  let card: Welcome | null = null;
  /** Up in the air over a new place, until there is something to see. */
  let arriving: Arrival | null = null;
  /** The first minute is over. After a while on the bike nobody has to do it again. */
  let taught = paused;

  const help = element('p', 'screens-reminder screens-now swing-help', { hidden: true });
  let tip = 0;
  /** One line at the top. Without seconds it stays. */
  const say = (words: (Node | string)[], seconds = Infinity): void => {
    help.replaceChildren(...words);
    help.hidden = false;
    help.classList.remove('swing-lesson', 'swing-done');
    tip = seconds;
  };
  /** Things worth knowing, each said the first time it matters. */
  const told = new Set<string>();
  const once = (words: string): void => {
    if (told.has(words) || lesson.active) return;
    told.add(words);
    say([words], TIP_TIME);
  };
  const missions = new Missions(GOALS, {
    say: (words) => say([words], TIP_TIME),
    send: (to) => goals.send(to),
    give: (points) => score.give(points),
    cheer: () => sound.cheer(),
  });
  const floorAt = (x: number, z: number): number | null => app.world.groundAt(x, z, -Infinity)?.height ?? null;
  const goals = new Goals(floorAt, (words) => say([words], TIP_TIME), (goal) => missions.got(goal, physics.position));
  const points = element('span', '');
  const times = element('b', '');
  const latest = element('i', '');
  const board = element('p', 'swing-score', { hidden: true }, points, times, latest);
  let shown = 0;
  const score = new Score(readBest(), {
    show: ({ text, points: more, turned }) => {
      latest.textContent = `${text} +${more}`;
      // Starts the little jump again.
      latest.remove();
      board.append(latest);
      shown = 1.6;
      sound.trick(score.streak);
      missions.trick(score.streak, turned);
    },
    ended: (streak, run, best) => {
      if (best) keepBest(run);
      if (streak > 2 && missions.kind === null) say([`${streak} in a row: ${run.toLocaleString('en')} points${best ? ', your best so far!' : '.'}`], 4);
    },
  });
  /** Seconds for which a trick is still wanted. */
  let wanted = 0;
  const doTrick = (): void => {
    if (physics.rope) physics.leave();
    const { ahead, aside } = controls;
    const trick: Trick = Math.abs(aside) > 0.5 && Math.abs(aside) > Math.abs(ahead) ? 'twist' : ahead < -0.5 ? 'backflip' : 'somersault';
    if (!physics.whirl(TRICK)) return;
    wanted = 0;
    otter.whirl(trick, TRICK, () => score.trick(trick));
  };
  app.scene.add(goals.group);
  const lesson = new Lesson(touch, {
    show: (words, done) => {
      say(words);
      help.classList.add('swing-lesson');
      help.classList.toggle('swing-done', done);
    },
    learned: () => sound.cheer(),
    finish: () => {
      taught = true;
      say(['You can swing! Now follow the arrow to a bag of kopi.'], TIP_TIME);
      goals.show(true);
    },
  });
  app.slot('top').append(help);
  app.slot('top').prepend(goals.sign, board);
  const bikeButton = element('button', 'screens-round swing-bike', { type: 'button', hidden: true, title: 'Get on the bike (G)', onclick: () => toggle() }, icon('bike'));
  bikeButton.setAttribute('aria-label', 'Change between the bike and the otter');
  if (touch) app.slot('bottom-right').append(bikeButton);

  const leaves = new Leaves(app.scene, app.camera);
  const getReady = (): void => {
    city.open();
  };
  const putAway = (): void => {
    leaves.back();
    dressing = 0;
    city.close();
  };
  const place = (x: number, y: number, z: number, heading: number): void => {
    physics.place(x, y, z, heading);
    view.snap(physics);
    otter.reset();
  };
  const start = (): void => {
    if (active) return;
    active = true;
    release = app.holdControls();
    const { position: { x, y, z }, heading } = app.rider;
    place(x, y, z, heading);
    otter.group.visible = true;
    wake.group.visible = true;
    if (!taught) lesson.start();
    else goals.show(true);
    bikeButton.hidden = false;
    leaves.clear(LEAFLESS);
    document.body.classList.add('swing-on');
    quietMusic(true);
    extras.words = BY_STRING;
    onStart();
  };
  const stop = (): void => {
    if (!active) return;
    active = false;
    arriving = null;
    extras.words = BY_BIKE;
    otter.group.visible = rope.group.visible = wake.group.visible = aim.group.visible = false;
    goals.show(false);
    missions.stop();
    score.end();
    board.hidden = true;
    lesson.stop();
    controls.clear();
    bikeButton.hidden = true;
    sound.rest();
    putAway();
    document.body.classList.remove('swing-on');
    quietMusic(false);
    help.hidden = true;
    release?.();
    const { x, y, z } = physics.position;
    const ground = app.world.groundAt(x, z, -Infinity);
    app.requestSpawn(x, z, physics.heading, Math.min(y, (ground?.height ?? y) + 2));
  };
  const begin = (): void => {
    if (active || waiting) return;
    travels = document.body.classList.contains('screens-opening');
    waiting = app.holdControls();
    getReady();
  };
  const toggle = (): void => {
    if (active) stop();
    else if (!app.controlsHeld) begin();
  };
  physics.onHappening = (what) => {
    sound.happening(what, physics);
    lesson.happening(what, physics);
    missions.happening(what, physics);
    score.happening(what, physics);
    if (what === 'land') otter.landed(physics.impact);
    if (what === 'splash' || what === 'leap') wake.splash(physics.position, physics.velocity, what === 'splash' ? physics.impact : 6);
    if (what === 'splash') once('Otters swim! Keep holding to leap across the water.');
  };

  const busy = (): boolean => document.querySelector('dialog[open]') !== null || app.still;
  addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || busy()) return;
    if (keyOf(e) === 'KeyG') toggle();
  });
  const controls = new SwingControls(app.renderer.domElement, () => active && !busy(), (dx, dy) => view.look(dx, dy), () => { wanted = TRICK_WAITS; });
  if (touch) app.slot('bottom-right').prepend(controls.trickButton, controls.button);
  // The question mark on the screen is about the bike. Here it goes through the first minute again.
  addEventListener('click', (e) => {
    if (!active || !(e.target instanceof Element) || !e.target.closest('[aria-label="How to ride"]')) return;
    e.stopPropagation();
    goals.show(false);
    lesson.start();
  }, { capture: true });
  /** Turned to where the camera looks. In the air, who only drags the view flies where it looks as well. */
  const read = (): SwingInput => {
    const { ahead, aside, hold } = controls;
    const long = Math.max(1, Math.hypot(ahead, aside));
    const [s, c] = [Math.sin(view.yaw), Math.cos(view.yaw)];
    if (ahead === 0 && aside === 0 && view.turned && (physics.mode === 'air' || physics.mode === 'rope')) return { x: s, z: -c, hold, look: view.yaw };
    return { x: (s * ahead + c * aside) / long, z: (-c * ahead + s * aside) / long, hold, look: view.yaw };
  };
  let sinceAim = 0;
  let target: Vector3 | null = null;
  const showAim = (dt: number, input: SwingInput): void => {
    sinceAim += dt;
    if (sinceAim > AIM_EVERY) {
      sinceAim = 0;
      target = physics.mode === 'air' || physics.mode === 'ground' ? physics.aim(input)?.anchor ?? null : null;
    }
    aim.update(dt, physics.rope ? null : target, otter.grip, app.camera.position);
  };

  const comeIn = ({ x, y, z, heading }: Arrival): void => {
    physics.drop(x, y, z, heading);
    view.snap(physics);
    otter.reset();
  };
  app.events.on('spawn', ({ x, y, z, heading }) => {
    if (!active) return;
    // From the map one arrives from above, with the place in view and room to swing, not down in a narrow lane.
    missions.stop();
    score.end();
    arriving = { x, y: y + arrivalHeight(x, z), z, heading };
    comeIn(arriving);
  });
  const handle: SwingHandle = {
    physics, view, otter, pilot: null, Pilot, place, start, stop,
    prepare: () => city.prepare(physics.position.x, physics.position.z),
  };
  window.swing = handle;

  let dressing = 0;
  /**
   * The app keeps new things out of the picture, on no layer at all, until their shaders are ready. On a
   * slow device that takes seconds, so the otter waits for it and never begins unseen.
   */
  const dressed = (dt: number): boolean => {
    const first = dressing === 0;
    // Here and not earlier, because on the way to somewhere the plants there aren't known yet.
    if (first) leaves.prepare();
    dressing += Math.max(dt, 1e-3);
    if (first) return false;
    if (dressing > LONGEST_DRESSING) return true;
    let all = true;
    for (const o of [otter.group, rope.group, ...leaves.understudies]) o.traverse((o) => { if (o.layers.mask === 0) all = false; });
    return all;
  };
  /** While the otter isn't out: gets the walls ready for it, and lets it go. */
  const wait = (dt: number): void => {
    if (!waiting && !card) return;
    if (travels) {
      const screen = document.querySelector('.screens-start:not(.screens-leaving)');
      // Whoever rides off meanwhile has changed their mind.
      if (!screen) {
        waiting?.();
        waiting = null;
        putAway();
        onStart();
      } else if (extras.travel) extras.travel(START);
      else return;
      travels = false;
      return;
    }
    const { x, z } = app.rider.position;
    if (city.prepare(x, z, AROUND) > 0 || covered()) return;
    if (!dressed(dt)) return;
    card?.setReady();
    if (!waiting) return;
    waiting();
    waiting = null;
    dressing = 0;
    start();
  };
  const welcome = (): void => {
    if (paused) return begin();
    const release = app.holdControls();
    getReady();
    card = new Welcome(() => {
      card = null;
      begin();
      release();
    });
    document.querySelector('#hud')?.append(card.element);
  };
  const update = (dt: number): void => {
    if (!active) wait(dt);
    // The first picture is already the otter's own.
    if (!active) return;
    if (arriving && !covered()) {
      // Only now the walls around are known.
      comeIn(findArrival(solid, floorAt, arriving));
      arriving = null;
    }
    if (!app.still) {
      const input = handle.pilot?.steer(physics) ?? read();
      if (arriving) city.prepare(physics.position.x, physics.position.z);
      else if (dt > 0) physics.update(dt, input);
      lesson.update(dt, physics, controls);
      controls.show(physics.mode, physics.gliding);
      wanted -= dt;
      if (wanted > 0) doTrick();
      missions.update(dt, physics);
      score.update(dt, physics);
      shown -= dt;
      const tricky = physics.mode === 'air' && physics.height > 8;
      if (tricky && !lesson.active && missions.kind === null && goals.found > 0) once(touch ? 'Tap Trick in the air. The stick chooses which one.' : 'Press F in the air for a trick. The arrow keys choose which one.');
      controls.trickButton.classList.toggle('swing-ready', !lesson.active && (tricky || physics.mode === 'rope'));
      latest.hidden = shown <= 0;
      board.hidden = score.points === 0 || lesson.active;
      points.textContent = score.points.toLocaleString('en');
      times.textContent = score.streak > 1 ? `×${score.streak}` : '';
      goals.tell(missions.badge(score.streak), missions.kind === 'spill' ? missions.full < 0.4 : missions.left < 10);
      if (physics.mode === 'wall') once(touch ? 'Up to the roof by itself. Pull the stick back to leap off.' : 'Up to the roof by itself. Press S to leap off.');
      tip -= dt;
      if (tip < 0) help.hidden = true;
      otter.update(dt, physics);
      otter.group.visible = !view.cramped;
      view.update(dt, physics, app.world.groundAt(app.camera.position.x, app.camera.position.z, app.camera.position.y)?.height ?? 0, goals.current);
      if (dt > 0) showAim(dt, input);
      wake.update(dt, physics.position, physics.mode === 'swim');
      goals.update(dt, physics.position, view.yaw);
      rope.update(dt, otter.grip, physics.rope?.anchor ?? null, physics.rope?.age ?? 1, app.camera.position);
      sound.update(physics.mode === 'ground' ? 0 : physics.speed, dt, physics.mode !== 'ground' && physics.mode !== 'swim' || physics.speed > 6);
    }
    const bike = app.scene.getObjectByName('bike');
    if (bike) bike.visible = false;
    const { rider } = app;
    rider.position.copy(physics.position);
    rider.position.y -= FEET;
    rider.heading = physics.heading;
    rider.speed = physics.speed;
  };
  return { begin, welcome, update };
}
