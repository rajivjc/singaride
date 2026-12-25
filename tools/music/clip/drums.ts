/** Recorded drum strokes from Sonic Pi's samples, which are all CC0. */
import { join } from 'node:path';
import type { Samples } from '../../sound/dsp.ts';
import { decode, type Note } from './band.ts';

/** The tabla's own notes, in Hz, which are tuned to D before it plays along. */
const TUNED = { na_s: 279.5, tun1: 279.5, te1: 0, te2: 0, ghe1: 0, ghe3: 0 } as const;
type Stroke = keyof typeof TUNED;
const D4 = 293.66;

export interface Drums { tabla(note: Note, length: number, index: number): Samples; LETTERS: Record<string, number> }

export async function loadDrums(folder: string): Promise<Drums> {
  const strokes = Object.fromEntries(await Promise.all(Object.entries(TUNED).map(async ([name, own]) => {
    const faster = own ? D4 / own : 1;
    return [name, await decode(join(folder, `tabla_${name}.flac`), faster === 1 ? 'anull' : `aresample=44100,asetrate=${Math.round(44100 * faster)}`)];
  }))) as Record<Stroke, Samples>;
  const both = (a: Samples, b: Samples): Samples => Float32Array.from({ length: Math.max(a.length, b.length) }, (_, i) => 0.75 * (a[i] ?? 0) + 0.75 * (b[i] ?? 0));
  const [dha, dhin] = [both(strokes.ghe1, strokes.na_s), both(strokes.ghe3, strokes.tun1)];
  /** d: dha, both hands. i: dhin. g: the big drum. n: na, the ringing rim. u: tun. t: te, a dry tap. */
  const list = [dha, dhin, strokes.ghe3, strokes.na_s, strokes.tun1, strokes.te1, strokes.te2];
  return {
    LETTERS: { d: 0, i: 1, g: 2, n: 3, u: 4, t: 5 },
    tabla: (note, _, index) => list[note.pitch === 5 && index % 2 ? 6 : note.pitch]!,
  };
}
