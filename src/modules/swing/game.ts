import type { AppContext } from '../../core/module.ts';
import { Vector3, type Object3D } from 'three';
import { element } from '../screens/element.ts';
import { BY_BIKE, extras } from '../screens/extras.ts';
import { BY_STRING, hub, type Errand } from '../play/hub.ts';
import { boost } from '../boost/boost.ts';
import { NearMiss } from '../boost/close.ts';
import { marks } from '../screens/marks.ts';
import type { TiledWorld } from '../../world/world.ts';
import { quietMusic } from '../music/index.ts';
import { hunt } from '../spot/hunt.ts';
import { AimView } from './aim.ts';
import { arrivalHeight, findArrival, type Arrival } from './arrival.ts';
import { SwingCamera } from './camera.ts';
import { City } from './city.ts';
import { Board } from './board.ts';
import { sendOff } from './boss.ts';
import { Buses } from './buses.ts';
import { type Beast, bodyOf, lizardStarts, TICKLES } from './beast.ts';
import type { LizardView } from './lizard.ts';
import { Portrait } from './portrait.ts';
import { GOALS, Goals } from './goals.ts';
import { Ghost } from './ghost.ts';
import { Missions, type Result } from './missions.ts';
import { keepRecords, keepWay, kept, readRecords, readWay, starsIn } from './records.ts';
import { better, challengeIn, SHENTON, task, worded, type Run } from './runs.ts';
import { LASTS, MOST, Score, type Trick } from './score.ts';
import { mayWear, TOWELS, type TowelLook } from './towels.ts';
import { ClipWindow, FilmingSign } from './clip.ts';
import { canFilm, Film, FilmCamera, type Words } from './film.ts';
import { makeWay, takeAway } from '../traffic/index.ts';
import { overlap } from '../traffic/sim.ts';
import { Playback, Reel, type Cut } from './reel.ts';
import { Pups, PUPS, wayTo, type Pup } from './pups.ts';
import { Raft } from './raft.ts';
import { MynahView } from './mynah.ts';
import { CLOSE_BY, GRABS, roundOf } from './thief.ts';
import { Hud } from './hud.ts';
import { RIDES, rideSources, ridesNear } from './rides.ts';
import { SwingControls } from './input.ts';
import { Leaves } from './leaves.ts';
import { FEET, GIRTH, SwingPhysics, type SwingInput } from './physics.ts';
import { Lesson } from './lesson.ts';
import { Perches } from './perches.ts';
import { Pilot } from './pilot.ts';
import { Pin } from './pin.ts';
import { RopeView } from './rope.ts';
import { Solid, type Hit } from './solid.ts';
import { SwingSound } from './sound.ts';
import { Steam } from './steam.ts';
import { Otter } from './otter.ts';
import { outing } from './outing.ts';
import { Recorder } from './trail.ts';
import { Uplift } from './uplift.ts';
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
/** For whoever went off before the first minute was over. */
const HOW = touch ? 'Hold the big button to swing, and steer with your left thumb.' : 'Hold Space to swing, and steer with A and D.';
const BEST = 'swing-best';
/** Whether the first minute has been done, and which cape it wears. */
const TAUGHT = 'swing-taught';
const TOWEL = 'swing-towel';
/** Seconds between the end of a mission and its card. */
const SAVOUR = 0.9;
/** The same for the lizard, which has to lie down and put the cart on the street first. */
const SAVOUR_LIZARD = 3.6;
/** And if the otter has to run to its place for the picture. */
const SAVOUR_STREET = 5.2;
/** Metres to the lizard from which on nobody sees it any more, and seconds to wait until it can be seen. */
const GONE = 420;
const LONGEST_LIZARD = 7;
/** Until so many seconds before the start one sees the lizard, and then where one is. */
const MEETS = -1.1;
/** Pixels of the picture on that card. */
const LOOK = { width: 960, height: 720 };
/** Metres. The otter is about as far from the camera, so no leaf ever hides it. */
const LEAFLESS = 5.5;
/** A clip to be made, what is written on it, and what comes after it. */
interface Wanted { cut: Cut; words: Words; back: () => void }
/** Metres to a best swing within which it is filmed right away, and seconds to wait for the walls there. */
const FILMS_HERE = 420;
const FILM_WAITS = 6;
/** What a grab or a pup that is found is worth for the clip. Hardly any trick is better. */
const FOUND = 2500;
/** Seconds that the hint about a pup stays, and until all ten are shown together. */
const HINT_TIME = 7;
const REUNION = 4;
/** Past a wall or a bus, from the otter's side. It keeps off walls by itself, so one has to steer there: then it is about once a minute. */
const CLOSE = { near: 2.8, clear: 4.3, fast: 16 };
/** Metres from the street that a wall has to be passed at. Lower down one is only running. */
const ABOVE = 3;
/** Seconds of speed for the leap off a ride. */
const OFF_RIDE = 2;
/** Metres to the next pup within which one is sent on to it right away. */
const NEXT = 1600;
/** Metres to the mynah within which it is worth telling that it is out of breath. */
const TIRED = 90;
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
  begin(errand?: Errand): void;
  /** Back on the bike. */
  leave(): void;
  /** The lists to choose from, also before the otter is out. */
  missions(): void;
  pups(): void;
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
  const uplift = physics.uplift = new Uplift(app.world, solid);
  const steam = new Steam();
  const otter = new Otter();
  const rope = new RopeView();
  const view = new SwingCamera(app.camera, solid);
  const sound = new SwingSound(app.sound);
  /**
   * All that only the otter's game shows. It is in the scene only while that is on: whatever is in there gets
   * shaders for another time of day too, and a phone on which someone rides has no memory to spare for that.
   */
  const cast = new Set<Object3D>();
  const join = (...groups: Object3D[]): void => {
    for (const group of groups) cast.add(group);
    app.scene.add(...groups);
  };
  otter.group.visible = false;
  join(otter.group, rope.group);

  const aim = new AimView();
  const wake = new Wake();
  join(aim.group, wake.group);
  let active = false;
  let release: (() => void) | null = null;
  /** Gives the controls back to the bike. Set while someone waits for the walls to be ready. */
  let waiting: (() => void) | null = null;
  /** From the start screen: goes where it begins, once that can work. */
  let travels = false;
  let errand: Errand | null = null;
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
    if (run.kind === 'show' || run.kind === 'chase' || run.kind === 'lizard') return null;
    const best = records[run.id];
    const friend = dare?.run === run && dare.trail && (best === undefined || dare.beat === null || !better(run, best, dare.beat));
    const trail = friend ? dare.trail : best === undefined ? null : readWay(run.id);
    if (!trail) return null;
    if (!ghost) {
      ghost = new Ghost();
      join(ghost.group);
      app.hud.prepend(ghost.name);
    }
    ghost.start(trail, friend ? 'Your friend' : 'Your best');
    return friend ? 'The purple cape is your friend. Go, chase!' : 'The purple cape is your best round. Beat it!';
  };
  /** The giant lizard: how it is, and how it looks. Its look is loaded when somebody goes there, and given back when it is far away. */
  let beast: Beast | null = null;
  let lizard: LizardView | null = null;
  /** Counts the calls, so that one who was sent home meanwhile doesn't turn up. */
  let calls = 0;
  let calling = false;
  /** Seconds that somebody has waited for it. */
  let waitsForIt = 0;
  const portrait = new Portrait();
  rideSources.push((_p, _dt, add) => { if (beast) add(beast.deck); });
  const callLizard = (): void => {
    if (lizard || calling) return;
    calling = true;
    const call = ++calls;
    import('./lizard.ts').then(({ LizardView, lookAtStart }) => {
      if (call !== calls) return;
      lizard = new LizardView();
      lizard.update(beast?.look ?? lookAtStart());
      join(lizard.group);
    }).catch((error: unknown) => {
      console.warn('No lizard:', error);
      if (call !== calls || pending?.kind !== 'lizard') return;
      halt();
      say('The lizard didn’t come. Try again in a moment.', TIP_TIME);
    }).finally(() => { if (call === calls) calling = false; });
  };
  const sendLizardHome = (): void => {
    calls++;
    calling = false;
    if (beast || lizard) makeWay(null);
    beast = null;
    if (!lizard) return;
    cast.delete(lizard.group);
    lizard.dispose();
    lizard = null;
  };
  /** True once it can be seen, or when nobody should wait for it any longer. */
  const lizardIsHere = (dt: number): boolean => {
    waitsForIt += dt;
    return lizard !== null && (lizard.ready || waitsForIt > LONGEST_LIZARD);
  };
  /** Whoever is about to get under its feet turns off just in time. */
  const clearRoad = (body: ReturnType<typeof bodyOf>): void => {
    for (const v of makeWay(body)) if (overlap(body, body, v, 0)) takeAway(v);
  };
  const stroll = (dt: number): void => {
    if (!beast) return;
    const felt = beast.update(dt, physics.position, physics.riding && physics.carrier?.of === beast, physics.mode === 'ground' && !physics.carrier);
    if (felt === 'shakes') physics.toss();
    else if (felt) {
      sound.chuckle();
      score.tickle(beast.fromStreet);
      reel.scored(FOUND);
      missions.tickled(beast.fromStreet);
    }
    if (physics.mode === 'ground' && !physics.carrier) beast.makeRoom(dt, physics.position);
    clearRoad(beast.body);
    lizard?.update(beast.look);
    if (beast.gap > GONE && !missions.beast) sendLizardHome();
  };
  const reel = new Reel();
  const films = canFilm();
  /** A replay: first the city there has to be ready, then it rolls. `back` is what comes after it. */
  let replay: { play: Playback; words: Words; camera: FilmCamera | null; film: Film | null; waited: number; back: () => void } | null = null;
  /** One that begins as soon as the otter is there. */
  let toFilm: Wanted | null = null;
  const sign = new FilmingSign(() => endReplay(false));
  let clips: ClipWindow | null = null;
  const beginReplay = ({ cut, words, back }: Wanted): void => {
    toFilm = null;
    controls.clear();
    aim.group.visible = wake.group.visible = false;
    if (raft) raft.group.visible = false;
    goals.show(false);
    pin.hide();
    note.hidden = true;
    replay = { play: new Playback(cut), words, camera: null, film: null, waited: 0, back };
    if (replay.play.now.beast) callLizard();
    sign.show(null);
  };
  /** Goes there first if that part of the city isn't here any more. */
  const watch = (words: Words, back: () => void): void => {
    const cut = reel.best;
    if (!cut || replay) return;
    const { position: { x, z }, heading } = cut.takes[0]!;
    const { position: p } = physics;
    if (Math.hypot(x - p.x, z - p.z) < FILMS_HERE && (app.world as TiledWorld).settled(x, z, AROUND)) return beginReplay({ cut, words, back });
    if (!extras.travel) return;
    extras.travel({ name: 'Your best swing', about: '', x, z, heading });
    toFilm = { cut, words, back };
  };
  const endReplay = (keep: boolean): void => {
    if (!replay) return;
    const { play: { now }, film, back } = replay;
    replay = null;
    sign.hide();
    if (mynah) mynah.group.visible = false;
    if (raft) raft.group.visible = true;
    aim.group.visible = wake.group.visible = true;
    goals.show(true);
    // It was only there for the clip.
    if (!beast) sendLizardHome();
    // It goes on from where the clip ended.
    physics.drop(now.position.x, now.position.y, now.position.z, now.heading);
    physics.velocity.copy(now.velocity);
    view.snap(physics);
    if (!film) return back();
    const release = app.holdStill();
    film.stop(keep).catch((error: unknown) => {
      console.warn('No clip:', error);
      return null;
    }).then((file) => {
      release();
      if (!active || !keep) return back();
      clips ??= new ClipWindow(app);
      clips.show(file, back);
    });
  };
  const seen = new Vector3();
  /** The city goes on, the otter does again what it did before, and a camera of its own looks on. */
  const playReplay = (dt: number): void => {
    if (!replay) return;
    const { play } = replay;
    const { now } = play;
    if (!replay.camera) {
      // The walls all along the way have to be known, or the camera would stand in one.
      replay.waited += dt;
      let left = 0;
      for (const share of [0, 0.5, 1]) {
        play.spot(share * play.long, seen);
        left += city.prepare(seen.x, seen.z, AROUND);
      }
      if ((left > 0 || (now.beast && !lizard?.ready)) && replay.waited < FILM_WAITS) return;
      replay.camera = new FilmCamera(solid, play);
      otter.reset();
      if (now.thief) mynah?.reset(now.thief.position);
      try {
        replay.film = new Film(app.renderer, app.camera, replay.words, sound.film());
        replay.film.start();
      } catch (error) {
        console.warn('No clip:', error);
        return endReplay(false);
      }
    }
    const by = play.update(dt);
    const as = now as unknown as SwingPhysics;
    if (play.trick) otter.whirl(play.trick, TRICK, () => {});
    if (play.tied) sound.happening('tie', as);
    if (play.grabbed && now.thief) {
      mynah?.grabbed(now.thief.position);
      sound.chirp();
    }
    otter.update(by, as);
    otter.group.visible = true;
    if (now.beast) {
      lizard?.update(now.beast);
      // The cars of today, round the lizard of a minute ago.
      clearRoad(bodyOf(now.beast));
    }
    rope.update(by, otter.grip, now.rope?.anchor ?? null, now.rope?.age ?? 1, app.camera.position);
    const { x, y, z } = now.position;
    replay.camera.update(by, play.time, now.position, now.thief?.position ?? (now.beast && lizard ? lizard.middle : null), app.world.groundAt(x, z, y)?.height ?? 0, app.camera);
    if (mynah) {
      mynah.group.visible = now.thief !== null;
      if (now.thief) mynah.update(by, now.thief, app.camera.position);
    }
    sound.update(now.velocity.length(), dt, true);
    sign.show(play.long - play.time);
    if (play.done) endReplay(true);
  };
  const pups = new Pups();
  /** Made when the otter comes out, so that it is ready before anyone meets a pup. */
  let raft: Raft | null = null;
  /** One to look for as soon as the otter is near it. */
  let lost: Pup | null = null;
  /** Seconds until the family is shown together, once it is complete. */
  let reunion = 0;
  const seek = (pup: Pup | null): void => {
    pups.look(pup);
    goals.send(pup?.goal ?? null);
    goals.show(true);
    if (pup) say(`${pup.name}: ${pup.hint}.`, HINT_TIME);
  };
  /** From wherever one is, or from a place near it if it is on the other side of town. */
  const goSeek = (pup: Pup | null): void => {
    if (!active) return hub.asOtter?.({ then: () => goSeek(pup) });
    if (pup) hub.begin({ id: 'pups', title: `Find ${pup.name}`, needs: 'otter', stop: halt });
    missions.stop();
    skipLesson();
    const way = pup && wayTo(pup, physics.position);
    if (!way || !extras.travel) return seek(pup);
    lost = pup;
    extras.travel(way);
  };
  const gotPup = (pup: Pup): void => {
    sound.fanfare();
    reel.scored(FOUND);
    const { size } = pups.found;
    const wanted = pups.seek === null && missions.run === null && !outing.now;
    say(`${pup.name}: “${pup.says}” ${size} of ${PUPS.length} pups.`, HINT_TIME);
    if (pups.all) reunion = REUNION;
    // On to the next one, unless it is on the other side of town.
    if (!wanted) return;
    const next = pups.next(physics.position);
    const near = next !== null && Math.hypot(next.goal.x - physics.position.x, next.goal.z - physics.position.z) < NEXT;
    pups.look(near ? next : null);
    goals.send(near ? next.goal : null);
    goals.show(true);
  };
  /** Made on the way to the first chase, so that it is ready to be seen there. */
  let mynah: MynahView | null = null;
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
    grab: (left) => {
      mynah?.grabbed(missions.thief!.position);
      sound.chirp();
      score.feathers();
      reel.scored(FOUND);
      if (left > 0) sound.cheer();
    },
    over: (result) => {
      ended = { result, stars, wait: result.run.kind === 'lizard' && result.medal ? (beast?.fromStreet ? SAVOUR_STREET : SAVOUR_LIZARD) : SAVOUR };
      // Nobody can fly against it: the mynah and the lizard are somewhere else each time.
      const way = result.run.kind === 'chase' || result.run.kind === 'lizard' ? [] : recorder.trail;
      missionBoard.trail = way;
      if (result.best) {
        keepRecords(records);
        keepWay(result.run.id, way);
      }
      stars = starsIn(records);
      if (result.medal) sound.fanfare();
      goals.show(true);
    },
  });
  /** Who can't wait learns on the way. True if it was still going on. */
  const skipLesson = (): boolean => {
    if (!lesson.active) return false;
    lesson.stop();
    help.hidden = true;
    taught = offered = true;
    goals.show(true);
    return true;
  };
  const goTo = (run: Run): void => {
    if (!active) return hub.asOtter?.({ then: () => goTo(run) });
    if (!extras.travel) return;
    hub.begin({ id: 'missions', title: run.title, needs: 'otter', stop: halt });
    if (skipLesson()) hurried = true;
    missions.stop();
    pups.look(null);
    ended = lost = null;
    pending = run;
    const { x, z, y } = run.from;
    if (run.kind === 'chase' && !mynah) join((mynah = new MynahView()).group);
    sendLizardHome();
    waitsForIt = 0;
    if (run.kind === 'lizard') callLizard();
    const to = run.kind === 'chase' ? roundOf(run.id)[2] : run.kind === 'lizard' ? lizardStarts() : run.through[0];
    const heading = to ? Math.atan2(to.x - x, z - to.z) : 0;
    extras.travel({ name: run.title, about: '', x, z, heading, ...(y !== undefined && { y }) });
  };
  let worn = TOWELS.find((look) => look.id === kept.get(TOWEL) && mayWear(look, stars, pups.all)) ?? TOWELS[0]!;
  const wear = (look: TowelLook): void => {
    worn = look;
    otter.wear(look);
    kept.set(TOWEL, look.id);
  };
  if (worn !== TOWELS[0]) otter.wear(worn);
  const missionBoard = new Board(app, records, pups, {
    seek: goSeek,
    start: goTo,
    giveUp: () => giveUp(),
    wear,
    worn: () => worn.id,
  });
  const dare = challengeIn(app.params);
  missionBoard.dare = dare;
  /** What to do next, for whoever knows how to swing. */
  const offer = (): void => {
    if (offered || hunt.on) return;
    offered = true;
    if (dare) goTo(dare.run);
    else if (stars === 0) say('Now you can swing. Fetch the kopi, or tap Play for a mission.', HINT_TIME);
  };
  /** Whether a picture was being looked for a frame ago. */
  let hunts = false;
  const floorAt = (x: number, z: number): number | null => app.world.groundAt(x, z, -Infinity)?.height ?? null;
  const goals = new Goals(floorAt, (words) => { if (tip < TIP_TIME) say(words); }, (goal) => {
    if (missions.got(goal)) return true;
    boost.start();
    return false;
  });
  boost.onStart((from) => { if (active) once(from === 'kopi' ? 'Kopi power! Faster for five seconds.' : 'That was close! A little speed for your nerve.'); });
  const nearMiss = new NearMiss(CLOSE);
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
      reel.scored(more);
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
    reel.did(trick);
    otter.whirl(trick, TRICK, () => score.trick(trick));
  };
  join(goals.group, steam.mesh);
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
  app.slot('top').prepend(bar, help, board);
  app.hud.append(pin.element, missionBoard.count, note, sign.element);
  /** What another module plays with the otter. That module has told the hub, which ended whatever was on. */
  outing.say = say;
  outing.end = () => {
    outing.now = null;
    goals.send(null);
  };
  const goOut: typeof outing.go = (what, from) => {
    if (!active || !extras.travel) return;
    if (skipLesson()) hurried = true;
    offered = true;
    outing.now = what;
    goals.send(what.goal);
    extras.travel(from);
  };
  /** The mission or the search for a pup is over, without a word. */
  const halt = (): void => {
    pending = ended = lost = null;
    missions.stop();
    pups.look(null);
    goals.send(null);
    goals.show(active && !hunt.on);
  };
  const giveUp = (): void => {
    outing.now?.stop();
    halt();
    say('Never mind. The kopi is still out there.');
  };
  const hud = new Hud(app, () => watch({ title: 'Otter over Singapore', line: 'singaride.com' }, () => {}));

  const leaves = new Leaves(app.scene, app.camera);
  const getReady = (): void => {
    for (const group of cast) if (!group.parent) app.scene.add(group);
    city.open();
  };
  const putAway = (): void => {
    leaves.back();
    dressing = 0;
    for (const group of cast) group.removeFromParent();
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
    if (!raft) join((raft = new Raft()).group);
    raft.group.visible = true;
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
    hub.become('otter');
    outing.go = goOut;
    const then = errand?.then;
    errand = null;
    if (then) then();
    else if (taught) offer();
  };
  const stop = (): void => {
    if (!active) return;
    endReplay(false);
    toFilm = null;
    reel.clear();
    outing.now?.stop();
    outing.go = null;
    uplift.goal = null;
    active = false;
    arriving = pending = ended = lost = null;
    pups.look(null);
    goals.send(null);
    if (raft) raft.group.visible = false;
    extras.words = BY_BIKE;
    otter.group.visible = rope.group.visible = wake.group.visible = aim.group.visible = false;
    goals.show(false);
    boost.rests = false;
    physics.boost = 0;
    marks.goal = null;
    pin.hide();
    ghost?.stop();
    if (mynah) mynah.group.visible = false;
    missions.stop();
    sendLizardHome();
    portrait.rest();
    buses.rest();
    score.end();
    board.hidden = bar.hidden = missionBoard.status.hidden = missionBoard.track.hidden = missionBoard.count.hidden = true;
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
    hub.end('missions', 'pups');
    hub.become('bike');
  };
  const begin = (then?: Errand): void => {
    if (active) return then?.then?.();
    if (then) errand = then;
    if (waiting) return;
    travels = document.body.classList.contains('screens-opening');
    waiting = app.holdControls();
    getReady();
  };
  physics.onHappening = (what) => {
    sound.happening(what, physics);
    lesson.happening(what, physics);
    missions.happening(what, physics);
    score.happening(what, physics);
    if (!arriving) outing.now?.happening(what, physics);
    if (what === 'land') otter.landed(physics.impact);
    if (what === 'off-ride') boost.give(OFF_RIDE);
    if (what === 'land' && physics.riding && !missions.run) say(`${RIDES[physics.carrier!.ride ?? 'bus'].caught} ${touch ? 'Tap Leap' : 'Press Space'} to jump off.`);
    if (what === 'splash' || what === 'leap') wake.splash(physics.position, physics.velocity, what === 'splash' ? physics.impact : 6);
    if (what === 'splash') once('Otters swim! Keep holding to leap across the water.');
  };

  const busy = (): boolean => document.querySelector('dialog[open]') !== null || app.still;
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
  const wall: Hit = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0, distance: 0 };
  /** Metres that are free at the sides of a flying otter. */
  const besides = (): number => {
    const { position: { x, y, z }, velocity: v, mode, height, speed } = physics;
    if ((mode !== 'air' && mode !== 'rope') || height < ABOVE || speed < CLOSE.fast) return Infinity;
    const flat = Math.hypot(v.x, v.z) || 1;
    const [sx, sz] = [-v.z / flat, v.x / flat];
    let least = Infinity;
    for (const s of [-1, 1]) if (solid.ray(x, y, z, sx * s, 0, sz * s, CLOSE.clear + GIRTH, wall)) least = Math.min(least, wall.distance - GIRTH);
    return least;
  };
  let sinceAim = 0;
  let target: Vector3 | null = null;
  const showAim = (dt: number, input: SwingInput): void => {
    sinceAim += dt;
    if (sinceAim > AIM_EVERY) {
      sinceAim = 0;
      target = physics.mode === 'air' || (physics.mode === 'ground' && (!beast || physics.carrier?.of !== beast)) ? physics.aim(input)?.anchor ?? null : null;
    }
    aim.update(dt, physics.rope || portrait.on ? null : target, otter.grip, app.camera.position);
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
    reel.jump();
    if (toFilm && Math.hypot(toFilm.cut.takes[0]!.position.x - x, toFilm.cut.takes[0]!.position.z - z) > 60) toFilm = null;
    if (lost && Math.hypot(lost.goal.x - x, lost.goal.z - z) > 1500) lost = null;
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
        waiting = errand = null;
        putAway();
        onStart();
      } else if (extras.travel) extras.travel(errand?.from ?? SHENTON);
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
    reel.finish();
    const { run, value } = result;
    missionBoard.film = films && reel.best ? () => watch({ title: run.title, line: `${value === null ? '' : `${worded(run, value)}   `}singaride.com` }, () => missionBoard.back()) : null;
    missionBoard.over(result, picture, before);
  };
  const follow = (dt: number): void => {
    const { x, y, z } = app.camera.position;
    view.update(dt, physics, app.world.groundAt(x, z, y)?.height ?? 0, hunt.on ? undefined : goals.current);
    portrait.update(dt, ended?.result.run.kind === 'lizard' && ended.result.medal !== null ? beast : null, app.camera);
    if (missions.beast && missions.time < MEETS) portrait.introduce(missions.beast, app.camera);
  };
  /** The city loads around the rider, and the bike stays out of the picture. */
  const follows = (p: Readonly<Vector3>, heading: number, speed: number): void => {
    const bike = app.scene.getObjectByName('bike');
    if (bike) bike.visible = false;
    const { rider } = app;
    rider.position.copy(p);
    rider.position.y -= FEET;
    rider.heading = heading;
    rider.speed = speed;
  };
  const update = (dt: number): void => {
    if (!active) wait(dt);
    // The first picture is already the otter's own.
    if (!active) return;
    if (replay) {
      if (!app.still) playReplay(dt);
      const { position, heading, velocity } = (replay ?? { play: { now: physics } }).play.now;
      return follows(position, heading, velocity.length());
    }
    if (arriving && !covered() && (pending?.kind !== 'lizard' || lizardIsHere(dt))) {
      // Only now the walls around are known.
      comeIn(findArrival(solid, floorAt, arriving));
      arriving = null;
      if (toFilm) return beginReplay(toFilm);
      if (lost) {
        seek(lost);
        lost = null;
      }
      if (outing.now) {
        outing.now.arrived();
        if (hurried) say(HOW, 2 * TIP_TIME);
        hurried = false;
      }
      if (pending) {
        score.end();
        score.points = 0;
        reel.clear();
        missions.begin(pending);
        goals.show(pending.kind !== 'show');
        recorder.clear();
        if (missions.thief) mynah?.reset(missions.thief.position);
        if (missions.beast) {
          beast = missions.beast;
          for (const v of makeWay(beast.body)) takeAway(v);
        }
        const rival = callGhost(pending);
        const beat = dare?.run === pending && dare.beat !== null ? ` Your friend did ${worded(pending, dare.beat)}.` : '';
        say(hurried ? HOW : `${rival ?? sendOff(pending.id)}${beat}`, hurried ? 2 * TIP_TIME : TIP_TIME);
        hurried = false;
        pending = null;
      }
    }
    // Medals and friends' ways were won without it, except for the lizard's and the mynah's, and the first minute is enough to learn by itself.
    boost.rests = lesson.active || missions.waits || (missions.run !== null && missions.run.kind !== 'lizard' && missions.run.kind !== 'chase') || pending !== null || ended !== null || arriving !== null;
    physics.boost = boost.level;
    boost.way = active ? missions.thief?.round ?? null : null;
    // Right behind the mynah nobody wants to be drawn aside.
    physics.lure = missions.thief && missions.thief.gap < CLOSE_BY ? null : boost.next;
    if (!app.still) {
      const posing = ended?.result.run.kind === 'lizard' && ended.result.medal !== null && beast?.fromStreet && !physics.riding;
      const input = posing ? portrait.pose(dt, beast!, physics, () => otter.reset()) : handle.pilot?.steer(physics) ?? read();
      if (arriving) city.prepare(physics.position.x, physics.position.z);
      else if (dt > 0) {
        missions.update(dt, physics, buses.room);
        buses.update(dt, missions.bus, physics.position);
        // In a mission, and in the first minute, there are only the buses, as they always were.
        physics.rides = (missions.run === null || missions.beast !== null) && !pending && !lesson.active;
        stroll(dt);
        // Nobody wants to end up on a bus while a lizard walks by.
        physics.moveDecks(missions.beast ? [missions.beast.deck] : physics.rides ? ridesNear(buses.decks, physics.position, dt) : buses.decks);
        // Medals and friends' ways were won without it.
        const marked = goals.shown && !hunt.on && missions.run === null && !pending && !ended && !lesson.active && outing.now?.leads !== false ? goals.current : undefined;
        uplift.goal = marked?.own || marked?.roof ? marked : null;
        if (!missions.waits) physics.update(dt, input);
        if (missions.run && !missions.waits) recorder.update(missions.time, physics);
        // A clip shows the otter again but not what it rode on, so none goes on across a ride.
        // The lizard is remembered as well, so its clip does.
        if (physics.riding && physics.carrier?.of !== beast) reel.jump();
        else if (!missions.waits) reel.update(dt, physics, missions.thief, beast?.look ?? null);
        if (!physics.carrier && buses.buzz(physics.position, physics.speed)) score.buzz();
        if (boost.rests) nearMiss.forget();
        else if (nearMiss.update(dt, Math.min(besides(), buses.gap(physics.position) - GIRTH), physics.speed, physics.untouched < 0.1)) boost.start('near miss');
      }
      lesson.update(dt, physics, controls);
      controls.show(physics.mode, physics.gliding, physics.riding, uplift.word(physics));
      if (uplift.doing === 'rise') once('Warm kopi steam! It lifts you to the roof.');
      if (uplift.column && uplift.doing === null) once(touch ? 'Hold on in the steam to rise. Let go above the roof to land.' : 'Hold Space in the steam to rise. Let go above the roof to land.');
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
      hud.update(dt, { flies, still: !flies && physics.speed < 0.5 && !physics.carrier, clip: films && reel.best !== null && missions.run === null && !outing.now });
      if (!missions.run && !pending && !ended && !pups.seek && !lost) hub.end('missions', 'pups');
      const { target: end } = missions;
      const near = ({ x, z }: { x: number; z: number }): number => (end ? Math.min(1, Math.max(0, 1 - Math.hypot(end.x - x, end.z - z) / whole)) : 0);
      // On a way with several places it may be bound for another one.
      const other = ghost?.flies && missions.run?.through.length === 1 ? near(ghost.position) : null;
      missionBoard.update(missions, near(physics.position), other);
      bar.hidden = (!goals.shown && missions.run === null) || portrait.on;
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
      // After the camera, which it is turned to.
      steam.update(dt, uplift.column, app.camera);
      if (dt > 0) showAim(dt, input);
      if (ghost?.flies) {
        if (missions.run && !arriving) ghost.update(dt, missions.time, physics.position, app.camera);
        else ghost.stop();
      }
      if (!arriving && !lesson.active) {
        const got = pups.update(dt, physics.position, (near) => sound.squeak(near, Math.sin(goals.turn) * 0.8));
        if (got) gotPup(got);
      }
      raft?.update(dt, pups, physics, app.camera);
      const { now: trip } = outing;
      if (trip) {
        if (!arriving) trip.update(dt, physics);
        if (outing.now === trip && goals.current !== (trip.goal ?? undefined)) goals.send(trip.goal);
      }
      if (reunion > 0 && (reunion -= dt) <= 0 && missions.run === null) setTimeout(() => missionBoard.reunion());
      if (mynah) {
        mynah.group.visible = missions.thief !== null || pending?.kind === 'chase';
        if (missions.thief) mynah.update(dt, missions.thief, app.camera.position);
      }
      wake.update(dt, physics.position, physics.mode === 'swim');
      if (hunt.on !== hunts) {
        // Someone looks for a picture. Bags, pups and missions wait until it is found.
        hunts = hunt.on;
        if (hunts) {
          missions.stop();
          pups.look(null);
          goals.send(null);
        }
        goals.show(!hunts && !lesson.active);
      } else if (hunts) goals.show(false);
      goals.update(dt, physics.position, view.yaw);
      const to = goals.shown && !hunt.on ? goals.current : undefined;
      // Close to a pup it is hide and seek, with a word and a squeak for a compass.
      const { hunting, seek: sought } = pups;
      if (!hunt.on) marks.goal = hunting || outing.now?.leads === false ? null : to ?? null;
      const { run } = missions;
      if (outing.now) missionBoard.point(to && outing.now.leads ? goals.turn : null, outing.now.job, outing.now.found);
      else missionBoard.point(to && !hunting ? goals.turn : null, sought && !run ? `Find ${sought.name}` : run ? task(run, missions.target, missions.beast ? TICKLES - missions.beast.tickled : GRABS - (missions.thief?.grabbed ?? 0)) : to ? `Fetch the kopi at ${to.name}` : '', run ? '' : sought ? pups.warmth || `${pups.found.size} of ${PUPS.length} pups` : `${goals.found} of ${GOALS.length} found`);
      if (to && !arriving && !hunting && outing.now?.leads !== false && !portrait.on && !(missions.beast && missions.time < MEETS)) pin.update(app.camera, goals.top, goals.away, goals.turn, false, ghost?.screen ?? null, missions.thief?.tired && missions.thief.gap < TIRED ? 'Now!' : outing.now?.far ?? null);
      else pin.hide();
      rope.update(dt, otter.grip, physics.rope?.anchor ?? null, physics.rope?.age ?? 1, app.camera.position);
      sound.update(physics.mode === 'ground' ? 0 : physics.speed, dt, physics.mode !== 'ground' && physics.mode !== 'swim' || physics.speed > 6, physics.boost);
    }
    // The bike's camera goes on meanwhile. Whoever takes a photo moves it by hand.
    else if (missionBoard.open || document.body.classList.contains('play-menu-open')) follow(0);
    follows(physics.position, physics.heading, physics.speed);
  };
  // Whoever only looks at the lists is still on the bike.
  putAway();
  return { begin, welcome, update, leave: stop, missions: () => missionBoard.show(), pups: () => missionBoard.showPups() };
}
