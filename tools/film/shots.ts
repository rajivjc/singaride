/**
 * The launch clip, shot by shot, on the beat of its music: 128 beats a minute, so a bar lasts 1.875 seconds.
 * One picture always melts into the next across a bar line, while the camera keeps moving. Nothing flashes
 * and no turn is sharp, so that people who are sensitive to movement can watch it as well.
 */
import type { TimeOfDay } from '../../src/look/evening.ts';

export const FPS = 30;
export const BAR = 60 / 128 * 4;
/** Seconds that a picture takes to melt into the next, unless the next one says otherwise. */
export const FADE = 0.5;
/** The sign with the address is up for the last of the clip, in seconds. */
export const SIGN = { seconds: 6, fade: 1.2 };

type Point = [lat: number, lon: number];
/** Metres in the world's own frame: east, up, south. */
type Metres = [x: number, y: number, z: number];

interface Common {
  /** How long it has the screen, from the middle of one change to the middle of the next. */
  bars: number;
  /** Seconds in which it takes over from the shot before. */
  fade?: number;
  time: TimeOfDay;
  /** Seconds that pass before the film starts, so that it opens on a bike already rolling and boats under way. */
  before: number;
}

/** The bike rides through `through` by itself, at `speed` metres a second. */
export interface Ride extends Common {
  kind: 'ride';
  /** Where it starts, and which way it faces in degrees. */
  at: Point;
  heading: number;
  through: Point[];
  speed: number;
  view: 'chase' | 'rider';
}

/** The camera leaves the bike and flies from one place to another, always at the same pace. */
export interface Flight extends Common {
  kind: 'flight';
  from: Metres;
  to: Metres;
  lookFrom: Metres;
  lookTo: Metres;
  fov: number;
  /** Goes on along the same way as the shot before, in another light. */
  goesOn?: boolean;
  /** Comes to rest at the end. */
  settles?: boolean;
  /** Changes of light, in seconds into the shot. Only dusk to night is slow by itself. */
  then?: { at: number; time: TimeOfDay };
}

export type Shot = Ride | Flight;

/** Over the bay towards the towers of Raffles Place. The day turns to dusk on the way, so it is filmed twice. */
const SKYLINE: Pick<Flight, 'kind' | 'from' | 'to' | 'lookFrom' | 'lookTo' | 'fov'> = {
  kind: 'flight', from: [900, 46, 60], to: [800, 66, 118], lookFrom: [250, 92, 380], lookTo: [240, 92, 410], fov: 44,
};

export const SHOTS: Record<string, Shot> = {
  sands: {
    kind: 'flight', bars: 2, time: 'morning', before: 2,
    from: [846, 9, 6], to: [812, 30, 68], lookFrom: [1000, 56, 214], lookTo: [1008, 70, 254], fov: 50,
  },
  merlion: {
    kind: 'flight', bars: 2, time: 'morning', before: 3,
    from: [447, 7, 52], to: [436, 6, 37], lookFrom: [398, 15, 38], lookTo: [394, 17, 56], fov: 52,
  },
  bridge: {
    kind: 'ride', bars: 2, time: 'morning', before: 4, at: [1.287873, 103.854343], heading: 184,
    through: [[1.287575, 103.854338], [1.287240, 103.854367]], speed: 5.5, view: 'chase',
  },
  esplanade: {
    kind: 'flight', bars: 1, time: 'morning', before: 2,
    from: [668, 40, -118], to: [644, 46, -142], lookFrom: [512, 12, -300], lookTo: [503, 14, -312], fov: 45,
  },
  padang: {
    kind: 'flight', bars: 1, time: 'morning', before: 2,
    from: [212, 15, -236], to: [188, 21, -246], lookFrom: [80, 24, -330], lookTo: [62, 23, -337], fov: 50,
  },
  quay: {
    kind: 'flight', bars: 1, time: 'morning', before: 2,
    from: [-92, 7, -22], to: [-106, 10, -10], lookFrom: [-160, 15, 110], lookTo: [-178, 16, 106], fov: 50,
  },
  chinatown: {
    kind: 'ride', bars: 1, time: 'morning', before: 4, at: [1.283313, 103.844511], heading: 119,
    through: [[1.283026, 103.845018], [1.282565, 103.845826]], speed: 4.5, view: 'rider',
  },
  haji: {
    kind: 'ride', bars: 1, time: 'morning', before: 3, at: [1.30104, 103.85888], heading: 142,
    through: [[1.30068, 103.85917], [1.30030, 103.85947]], speed: 4.5, view: 'chase',
  },
  mosque: {
    kind: 'flight', bars: 1, time: 'morning', before: 2,
    from: [964, 32, -1710], to: [953, 29, -1699], lookFrom: [902, 24, -1668], lookTo: [900, 25, -1667], fov: 48,
  },
  day: { ...SKYLINE, bars: 1, time: 'morning', before: 2 },
  dusk: { ...SKYLINE, bars: 1.5, time: 'dusk', before: 3.4, fade: 1.4, goesOn: true },
  helix: {
    kind: 'flight', bars: 1.5, time: 'dusk', before: 2,
    from: [985, 20, -140], to: [1008, 27, -128], lookFrom: [1330, 66, -200], lookTo: [1330, 70, -170], fov: 52,
  },
  supertrees: {
    kind: 'flight', bars: 3, time: 'dusk', before: 2,
    from: [1512, 25, 611], to: [1556, 50, 632], lookFrom: [1300, 68, 500], lookTo: [1240, 82, 494], fov: 53,
  },
  night: {
    kind: 'flight', bars: 5, time: 'dusk', before: 2, fade: 1, settles: true,
    from: [560, 14, 80], to: [440, 40, 40], lookFrom: [1070, 78, 385], lookTo: [1065, 70, 372], fov: 45,
    then: { at: 0.5, time: 'night' },
  },
};

const names = Object.keys(SHOTS);

/** When each shot is on, in seconds: `start` is where it begins to appear, `seconds` how long it is filmed for. */
const parts = names.map((name, i) => {
  const sum = (n: number): number => names.slice(0, n).reduce((bars, other) => bars + SHOTS[other]!.bars, 0) * BAR;
  const into = i === 0 ? 0 : (SHOTS[name]!.fade ?? FADE);
  const out = i === names.length - 1 ? 0 : (SHOTS[names[i + 1]!]!.fade ?? FADE);
  const start = sum(i) - into / 2;
  return { name, start, fade: into, seconds: sum(i + 1) + out / 2 - start };
});

const goesOn = (name: string | undefined): boolean => {
  const shot = name === undefined ? undefined : SHOTS[name];
  return shot?.kind === 'flight' && shot.goesOn === true;
};

/** `way` is which stretch of its flight a shot shows. */
export const TIMELINE = parts.map((part, i) => {
  let [first, last] = [i, i];
  while (goesOn(names[first])) first--;
  while (goesOn(names[last + 1])) last++;
  const began = parts[first]!.start;
  const whole = parts[last]!.start + parts[last]!.seconds - began;
  const from = part.start - began;
  return { ...part, way: [from / whole, (from + part.seconds) / whole] as [number, number] };
});
export const TOTAL = TIMELINE.at(-1)!.start + TIMELINE.at(-1)!.seconds;
