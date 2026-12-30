import type { AppModule } from '../../core/module.ts';
import { Band } from './band.ts';

/** Loudness against the city: there when the street is quiet, and under it when a bus goes by. */
const LEVEL = 0.32;

let band: Band | null = null;
let context: AudioContext | null = null;
let arrived = false;

/** True during a piece, and false in the rests between them. */
export const musicPlaying = (): boolean => band?.sounding ?? false;

let elsewhere = false;
/** For something with music of its own: the ride's stays quiet meanwhile. */
export const quietMusic = (on: boolean): void => {
  elsewhere = on;
};
/** Something else has music of its own just now, and its own wind. The city stays behind both. */
export const musicElsewhere = (): boolean => elsewhere;

/** Calm music for the ride: a piece each for morning, dusk and night, with quiet in between. */
export default {
  id: 'music',
  order: 310,
  credits: [
    { text: 'Music composed for this app, played with the MuseScore General instruments by S. Christian Collins, Frank Wen, Michael Cowgill and others', url: 'https://musescore.org/en/handbook/3/soundfonts-and-sfz-files', licence: 'MIT' },
  ],
  init(app) {
    app.sound.onStart((ctx, output) => {
      context = ctx;
      const level = new GainNode(ctx, { gain: LEVEL });
      level.connect(output);
      band = new Band(ctx, level);
    }, 'music');
    app.events.on('spawn', () => {
      arrived = true;
    });
    // Another light, another piece.
    app.events.on('time', () => {
      if (!band?.active) return;
      band.stop(3);
      band.start(app.time.now, 2.5);
    });
  },
  update(_dt, { sound, time }) {
    // The first view comes first. After that, there is room to fetch music.
    if (!band || !arrived || context?.state !== 'running') return;
    const wanted = !sound.muted && sound.parts.music && !elsewhere;
    if (wanted && !band.active) band.start(time.now, 1.5);
    else if (!wanted && band.active) band.stop(1);
    band.update();
  },
} satisfies AppModule;
