import type { AppContext } from '../../core/module.ts';
import type { Vector3 } from 'three';
import { keyOf } from '../../core/keys.ts';
import { element } from '../screens/element.ts';
import { BY_BIKE, extras } from '../screens/extras.ts';
import { marks } from '../screens/marks.ts';
import type { TiledWorld } from '../../world/world.ts';
import { quietMusic } from '../music/index.ts';
import { AimView } from './aim.ts';
import { arrivalHeight, findArrival, type Arrival } from './arrival.ts';
import { SwingCamera } from './camera.ts';
import { City } from './city.ts';
import { Board, kindIcon } from './board.ts';
import { sendOff } from './boss.ts';
import { Buses } from './buses.ts';
import { GOALS, Goals } from './goals.ts';
import { Ghost } from './ghost.ts';
import { Missions, type Result } from './missions.ts';
import { keepRecords, keepWay, kept, readRecords, readWay, starsIn } from './records.ts';
import { better, challengeIn, SHENTON, task, worded, type Run } from './runs.ts';
import { LASTS, MOST, Score, type Trick } from './score.ts';
import { TOWELS, type TowelLook } from './towels.ts';
import { Hud } from './hud.ts';
import { SwingControls } from './input.ts';
import { Leaves } from './leaves.ts';
import { FEET, SwingPhysics, type SwingInput } from './physics.ts';
import { Lesson } from './lesson.ts';
import { Perches } from './perches.ts';
import { Pilot } from './pilot.ts';
import { Pin } from './pin.ts';
import { RopeView } from './rope.ts';
import { Solid } from './solid.ts';
import { SwingSound } from './sound.ts';
import { Otter } from './otter.ts';
import { Recorder } from './trail.ts';
import { Wake } from './wake.ts';
import { Welcome } from './welcome.ts';

const touch = matchMedia('(pointer: coarse)').matches;
/** Films and tests go straight to swinging, without the first minute. */
const paused = new URLSearchParams(location.search).has('paused');

/** Seconds between two looks for where the next string would go. */
const AIM_EVERY = 0.07;
/** Seconds that a line stays: what just happened, and what is worth reading. */
const NEWS_TIME = 3;
const TIP_TIME = 4.5;
/** Seconds that a trick takes, and for which a press that came too early still counts. */
const TRICK = 0.72;
const TRICK_WAITS = 0.6;
const BEST = 'swing-best';
/** Whether the first minute has been done, and which cape it wears. */
const TAUGHT = 'swing-taught';
const TOWEL = 'swing-towel';
/** Seconds between the end of a mission and its card. */
const SAVOUR = 0.9;
/** Pixels of the picture on that card. */
const LOOK = { width: 960, height: 720 };
/** What the big map says instead of riding. */
const BY_STRING = { go: 'Swing from here', hint: 'to swing from there', pin: 'The otter comes in above the pin' };
/** Metres. The otter is about as far from the camera, so no leaf ever hides it. */
const LEAFLESS = 5.5;
/** Walls this near have to be there before anyone lets go of the ground. */
const AROUND = 90;
/** Seconds to wait for the otter's own shaders, at most. */
const LONGEST_DRESSING = 8;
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
  missions: Missions;
  /** Goes to where a mission begins, and begins it. */
  run(run: Run): void;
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
  let taught = paused || kept.get(TAUGHT) !== null;
  /** The list has been shown by itself. Once is enough. */
  let offered = paused;
  /** Went off to a mission before the first minute was over. */
  let hurried = false;

  /** The first minute, large and at the top. */
  const help = element('p', 'screens-reminder screens-now swing-lesson', { hidden: true });
  /** Everything else is said in one small line at the bottom, clear of the way ahead. */
  const note = element('p', 'swing-note', { hidden: true });
  note.setAttribute('role', 'status');
  let tip = 0;
  const say = (words: string, seconds = NEWS_TIME): void => {
    note.textContent = words;
    note.hidden = false;
    tip = seconds;
  };
  /** Things worth knowing, each said the first time it matters. */
  const told = new Set<string>();
  const once = (words: string): void => {
    // News goes first.
    if (told.has(words) || lesson.active || missions.run || !note.hidden) return;
    told.add(words);
    say(words, TIP_TIME);
  };
  const records = readRecords();
  /** A mission that begins as soon as the otter is where it starts. */
  let pending: Run | null = null;
  /** One that has just ended, and the seconds until its card. */
  let ended: { result: Result; stars: number; wait: number } | null = null;
  /** Metres from its start to its end. */
  let whole = 1;
  let stars = starsIn(records);
  const buses = new Buses();
  const recorder = new Recorder();
  /** Made for the first one, as most rounds have none. */
  let ghost: Ghost | null = null;
  /** The friend from the link, until beaten, and then the best round so far. Gives what is said about it. */
  const callGhost = (run: Run): string | null => {
    ghost?.stop();
    if (run.kind === 'show') return null;
    const best = records[run.id];
    const friend = dare?.run === run && dare.trail && (best === undefined || dare.beat === null || !better(run, best, dare.beat));
    const trail = friend ? dare.trail : best === undefined ? null : readWay(run.id);
    if (!trail) return null;
    if (!ghost) {
      ghost = new Ghost();
      app.scene.add(ghost.group);
      app.hud.prepend(ghost.name);
    }
    ghost.start(trail, friend ? 'Your friend' : 'Your best');
    return friend ? 'The purple cape is your friend. Go, chase!' : 'The purple cape is your best round. Beat it!';
  };
  const missions = new Missions(records, {
    say,
    send: (to) => {
      goals.send(to);
      whole = to ? Math.max(1, Math.hypot(to.x - physics.position.x, to.z - physics.position.z)) : 1;
    },
    cheer: () => sound.cheer(),
    count: (left) => {
      sound.count(left === 0);
      missionBoard.tell(left);
    },
    over: (result) => {
      ended = { result, stars, wait: SAVOUR };
      missionBoard.trail = recorder.trail;
      if (result.best) {
        keepRecords(records);
        keepWay(result.run.id, recorder.trail);
      }
      stars = starsIn(records);
      if (result.medal) sound.fanfare();
      goals.show(true);
    },
  });
  const goTo = (run: Run): void => {
    if (!extras.travel) return;
    if (lesson.active) {
      // Who can't wait learns on the way.
      lesson.stop();
      help.hidden = true;
      taught = offered = hurried = true;
      goals.show(true);
    }
    missions.stop();
    ended = null;
    pending = run;
    const { x, z, y } = run.from;
    const [to] = run.through;
    const heading = to ? Math.atan2(to.x - x, z - to.z) : 0;
    extras.travel({ name: run.title, about: '', x, z, heading, ...(y !== undefined && { y }) });
  };
  let worn = TOWELS.find(({ id, stars: takes }) => id === kept.get(TOWEL) && takes <= stars) ?? TOWELS[0]!;
  const wear = (look: TowelLook): void => {
    worn = look;
    otter.wear(look);
    kept.set(TOWEL, look.id);
  };
  if (worn !== TOWELS[0]) otter.wear(worn);
  const missionBoard = new Board(app, records, {
    start: goTo,
    giveUp: () => giveUp(),
    wear,
    worn: () => worn.id,
  });
  const dare = challengeIn(app.params);
  missionBoard.dare = dare;
  /** What to do next, for whoever knows how to swing. */
  const offer = (): void => {
    if (offered) return;
    offered = true;
    if (dare) goTo(dare.run);
    else missionBoard.show(starsIn(records) ? 'Back again? Good. Work is waiting.' : 'So you can swing. Now do something useful. Pick a job!');
  };
  const floorAt = (x: number, z: number): number | null => app.world.groundAt(x, z, -Infinity)?.height ?? null;
  const goals = new Goals(floorAt, say, (goal) => missions.got(goal));
  const points = element('span', '');
  const times = element('b', '');
  const latest = element('i', '');
  const lasts = element('u', '');
  const board = element('p', 'swing-score', { hidden: true }, points, times, latest, lasts);
  let shown = 0;
  const score = new Score(Number(kept.get(BEST)) || 0, {
    show: ({ text, points: more, turned, combo }) => {
      latest.textContent = `${text}${combo ? '!' : ''} +${more.toLocaleString('en')}`;
      latest.classList.toggle('swing-combo', combo);
      // Starts the little jump again.
      latest.remove();
      board.append(latest);
      shown = combo ? 2.4 : 1.6;
      sound.trick(score.streak);
      if (combo) sound.cheer();
      missions.scored(more);
      if (turned) missions.trick(true);
    },
    ended: (streak, run, best) => {
      if (best) kept.set(BEST, String(run));
      if (streak > 2 && missions.run === null) say(`${streak} in a row: ${run.toLocaleString('en')} points${best ? '. Your best!' : ''}`);
    },
  });
  /** Seconds for which a trick is still wanted. */
  let wanted = 0;
  const doTrick = (): void => {
    if (physics.rope) physics.leave();
    const { ahead, aside } = controls;
    const trick: Trick = Math.abs(aside) > 0.5 && Math.abs(aside) > Math.abs(ahead) ? (aside < 0 ? 'twist' : 'roll') : ahead < -0.5 ? 'backflip' : 'somersault';
    if (!physics.whirl(TRICK)) return;
    wanted = 0;
    otter.whirl(trick, TRICK, () => score.trick(trick));
  };
  app.scene.add(goals.group);
  const lesson = new Lesson(touch, {
    show: (words, done) => {
      help.replaceChildren(...words);
      help.hidden = false;
      note.hidden = true;
      help.classList.toggle('swing-done', done);
    },
    learned: () => sound.cheer(),
    finish: () => {
      taught = true;
      kept.set(TAUGHT, '1');
      help.hidden = true;
      goals.show(true);
      offer();
    },
  });
  const { bar } = missionBoard;
  const pin = new Pin();
  app.slot('top').prepend(bar, help, missionBoard.button, board);
  app.hud.append(pin.element, missionBoard.count, note);
  const giveUp = (): void => {
    missions.stop();
    goals.show(true);
    say('Never mind. The kopi is still out there.');
  };
  const hud = new Hud(app, kindIcon('show'), { missions: () => missionBoard.show(), bike: () => toggle(), giveUp });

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
    leaves.clear(LEAFLESS);
    document.body.classList.add('swing-on');
    quietMusic(true);
    extras.words = BY_STRING;
    onStart();
    if (taught) offer();
  };
  const stop = (): void => {
    if (!active) return;
    active = false;
    arriving = pending = ended = null;
    extras.words = BY_BIKE;
    otter.group.visible = rope.group.visible = wake.group.visible = aim.group.visible = false;
    goals.show(false);
    marks.goal = null;
    pin.hide();
    ghost?.stop();
    missions.stop();
    buses.rest();
    score.end();
    board.hidden = bar.hidden = missionBoard.button.hidden = missionBoard.status.hidden = missionBoard.track.hidden = missionBoard.count.hidden = true;
    hud.rest();
    lesson.stop();
    controls.clear();
    sound.rest();
    putAway();
    document.body.classList.remove('swing-on');
    quietMusic(false);
    help.hidden = note.hidden = true;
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
    ended = null;
    if (pending && Math.hypot(pending.from.x - x, pending.from.z - z) > 60) pending = null;
    score.end();
    arriving = { x, y: y + arrivalHeight(x, z), z, heading };
    comeIn(arriving);
  });
  const handle: SwingHandle = {
    physics, view, otter, pilot: null, Pilot, place, start, stop,
    prepare: () => city.prepare(physics.position.x, physics.position.z),
    missions, run: goTo,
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
      } else if (extras.travel) extras.travel(SHENTON);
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
    card = new Welcome(dare, () => {
      card = null;
      begin();
      release();
    });
    document.querySelector('#hud')?.append(card.element);
  };
  const showResult = (result: Result, before: number): void => {
    if (!active) return;
    let picture: HTMLCanvasElement | null = null;
    try {
      picture = app.takePicture({ ...LOOK, fov: app.camera.fov });
    } catch (error) {
      console.warn('No picture of it:', error);
    }
    missionBoard.over(result, picture, before);
  };
  const follow = (dt: number): void => {
    const { x, y, z } = app.camera.position;
    view.update(dt, physics, app.world.groundAt(x, z, y)?.height ?? 0, goals.current);
  };
  const update = (dt: number): void => {
    if (!active) wait(dt);
    // The first picture is already the otter's own.
    if (!active) return;
    if (arriving && !covered()) {
      // Only now the walls around are known.
      comeIn(findArrival(solid, floorAt, arriving));
      arriving = null;
      if (pending) {
        score.end();
        score.points = 0;
        missions.begin(pending);
        goals.show(pending.kind !== 'show');
        recorder.clear();
        const rival = callGhost(pending);
        const beat = dare?.run === pending && dare.beat !== null ? ` Your friend did ${worded(pending, dare.beat)}.` : '';
        const how = touch ? 'Hold the big button to swing, and steer with your left thumb.' : 'Hold Space to swing, and steer with A and D.';
        say(hurried ? how : `${rival ?? sendOff(pending.id)}${beat}`, hurried ? 2 * TIP_TIME : TIP_TIME);
        hurried = false;
        pending = null;
      }
    }
    if (!app.still) {
      const input = handle.pilot?.steer(physics) ?? read();
      if (arriving) city.prepare(physics.position.x, physics.position.z);
      else if (dt > 0) {
        missions.update(dt, physics, buses.room);
        buses.update(dt, missions.bus, physics.position);
        physics.moveDecks(buses.decks);
        if (!missions.waits) physics.update(dt, input);
        if (missions.run && !missions.waits) recorder.update(missions.time, physics);
        if (!physics.carrier && buses.buzz(physics.position, physics.speed)) score.buzz();
      }
      lesson.update(dt, physics, controls);
      controls.show(physics.mode, physics.gliding);
      wanted -= dt;
      if (wanted > 0) doTrick();
      score.update(dt, physics);
      shown -= dt;
      const tricky = physics.mode === 'air' && physics.height > 8;
      if (tricky && !lesson.active && missions.run === null && goals.found > 0) once(touch ? 'Tap Trick in the air. The stick chooses which one.' : 'Press F in the air for a trick. The arrow keys choose which one.');
      controls.trickButton.classList.toggle('swing-ready', !lesson.active && !missions.waits && (tricky || physics.mode === 'rope'));
      latest.hidden = shown <= 0;
      board.hidden = (score.streak < 2 && shown <= 0) || lesson.active;
      // In a show they are counted in its own box.
      points.textContent = missions.run?.kind === 'show' || score.streak < 2 ? '' : score.points.toLocaleString('en');
      times.textContent = score.streak > 1 ? `×${Math.min(MOST, score.streak)}` : '';
      lasts.style.width = `${(100 * Math.max(0, score.left)) / LASTS}%`;
      const { mode } = physics;
      const flies = mode !== 'ground' && mode !== 'swim';
      const large = hud.update(dt, { flies, still: !flies && physics.speed < 0.5 && !physics.carrier, fresh: stars === 0, runs: missions.run !== null, learns: lesson.active });
      const { target: end } = missions;
      const near = ({ x, z }: { x: number; z: number }): number => (end ? Math.min(1, Math.max(0, 1 - Math.hypot(end.x - x, end.z - z) / whole)) : 0);
      // On a way with several places it may be bound for another one.
      const other = ghost?.flies && missions.run?.through.length === 1 ? near(ghost.position) : null;
      missionBoard.update(missions, near(physics.position), large && arriving === null && ended === null, other);
      bar.hidden = !goals.shown && missions.run === null;
      if (ended && dt > 0 && (ended.wait -= dt) <= 0) {
        const { result, stars: before } = ended;
        ended = null;
        // After this picture has been drawn.
        setTimeout(() => showResult(result, before));
      }
      if (physics.mode === 'wall') once(touch ? 'Up to the roof by itself. Pull the stick back to leap off.' : 'Up to the roof by itself. Press S to leap off.');
      tip -= dt;
      if (tip < 0) note.hidden = true;
      otter.update(dt, physics);
      otter.group.visible = !view.cramped;
      follow(dt);
      if (dt > 0) showAim(dt, input);
      if (ghost?.flies) {
        if (missions.run && !arriving) ghost.update(dt, missions.time, physics.position, app.camera);
        else ghost.stop();
      }
      wake.update(dt, physics.position, physics.mode === 'swim');
      goals.update(dt, physics.position, view.yaw);
      const to = goals.shown ? goals.current : undefined;
      marks.goal = to ?? null;
      const { run } = missions;
      missionBoard.point(to ? goals.turn : null, run ? task(run, missions.target) : to ? `Fetch the kopi at ${to.name}` : '', run ? '' : `${goals.found} of ${GOALS.length} found`);
      if (to && !arriving) pin.update(app.camera, goals.top, goals.away, goals.turn, !missionBoard.button.hidden, ghost?.screen ?? null);
      else pin.hide();
      rope.update(dt, otter.grip, physics.rope?.anchor ?? null, physics.rope?.age ?? 1, app.camera.position);
      sound.update(physics.mode === 'ground' ? 0 : physics.speed, dt, physics.mode !== 'ground' && physics.mode !== 'swim' || physics.speed > 6);
    }
    // The bike's camera goes on meanwhile. Whoever takes a photo moves it by hand.
    else if (missionBoard.open || hud.open) follow(0);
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
