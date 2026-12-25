/** Turns a section of music into a MIDI file, played a little unevenly, as a person would. */
import { dice } from '../sound/dsp.ts';
import type { Instrument, Piece, Section } from './pieces.ts';

export interface Note { who: Instrument; pitch: number; /** Beats. */ at: number; length: number; /** 1 to 127. */ loud: number }

const STEPS: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
/** Middle C is C4, 60. */
export function pitchOf(name: string): number {
  const m = /^([A-G])([#b]?)(\d)$/.exec(name);
  if (!m) throw new Error(`"${name}" is not a note`);
  return 12 * (Number(m[3]) + 1) + STEPS[m[1]!]! + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

export function readChord(text: string): { bass: number; notes: number[] } {
  const [bass, notes] = text.split(' / ');
  return { bass: pitchOf(bass!), notes: notes!.split(' ').map(pitchOf) };
}

export function readMelody(text: string): { pitch: number | null; at: number; length: number }[] {
  let at = 0;
  return text.split('|').flatMap((bar, i) => {
    const notes = bar.trim().split(/\s+/).map((word) => {
      const [name, beats] = word.split(':');
      const note = { pitch: name === 'r' ? null : pitchOf(name!), at, length: Number(beats) };
      at += note.length;
      return note;
    });
    if (at !== (i + 1) * 4) throw new Error(`Bar ${i + 1} of "${text}" is not 4 beats long`);
    return notes;
  });
}

/** Bass, then the notes of the chord by number. -1 is the bass, an octave up. */
const RIPPLE = [null, 0, 1, 2, -1, 1, 2, 1];

export function notesOf(piece: Piece, section: Section, seed: number): Note[] {
  const random = dice(seed);
  const notes: Note[] = [];
  const beat = 60 / piece.tempo;
  /** `ms` is how far off the beat a note may be. */
  const play = (who: Instrument, pitch: number, at: number, length: number, loud: number, ms = 14): void => {
    notes.push({ who, pitch, at: Math.max(0, at + ((random() - 0.4) * ms) / 1000 / beat), length, loud: Math.round(loud + (random() - 0.5) * 9) });
  };
  section.chords.forEach((text, bar) => {
    const { bass, notes: chord } = readChord(text);
    const at = bar * 4;
    const last = section.rests && bar === section.chords.length - 1;
    // A breath in the middle of each phrase.
    const swell = 3 * Math.sin((Math.PI * (bar % 4)) / 3);
    for (const p of chord) play('pad', p, at, last ? 6 : 4.15, 50, 0);
    if (last || section.pattern === 'roll') {
      const spread = last ? 0.16 : 0.11;
      [bass, ...chord].forEach((p, i) => play(piece.chords, p, at + i * spread, last ? 8 : 3.9, 46 + swell - i * 2));
      if (!last) [chord[1]!, chord[2]!].forEach((p, i) => play(piece.chords, p, at + 2 + i * 0.5, 1.9 - i * 0.5, 34 + swell));
    } else if (section.pattern === 'ripple') {
      RIPPLE.forEach((n, i) => {
        const pitch = n === null ? bass : n === -1 ? (bass < 45 ? bass + 12 : chord[0]!) : chord[n]!;
        play(piece.chords, pitch, at + i / 2, i === 0 ? 3.9 : 4 - i / 2, (i === 0 ? 62 : i === 4 ? 52 : 45) + swell);
      });
    } else {
      chord.forEach((p, i) => play(piece.chords, p, at + i * 0.03, 2.4, 50 + swell - i * 2));
      play(piece.chords, chord[0]!, at + 2.5, 1.4, 36 + swell);
      chord.slice(1).forEach((p) => play(piece.chords, p, at + 3, 0.95, 38 + swell));
      play('bass', bass, at, 2.4, 58);
      play('bass', bass, at + 2.5, 1.4, 46);
    }
  });
  for (const [voice, loud] of [[section.melody, 64], [section.answer, 48]] as const) {
    if (!voice) continue;
    const [who, text] = voice;
    for (const n of readMelody(text)) {
      // Higher notes a little louder, as a melody that rises wants to be.
      if (n.pitch !== null) play(who, n.pitch, n.at, n.length * 1.05, loud + (n.pitch - 74) * 0.7, 22);
    }
  }
  return notes.sort((a, b) => a.at - b.at);
}

/** General MIDI numbers, and where each sits from left (0) to right (127). */
const PLAYERS: Record<Instrument, { program: number; pan: number }> = {
  guitar: { program: 24, pan: 48 },
  piano: { program: 0, pan: 70 },
  electric: { program: 4, pan: 58 },
  vibraphone: { program: 11, pan: 82 },
  harp: { program: 46, pan: 84 },
  pad: { program: 48, pan: 64 },
  bass: { program: 32, pan: 64 },
};
const TICKS = 480;

export function midiFile(notes: readonly Note[], { tempo, volumes }: Pick<Piece, 'tempo' | 'volumes'>): Uint8Array {
  const events: { tick: number; order: number; bytes: number[] }[] = [];
  const perBeat = Math.round(60e6 / tempo);
  events.push({ tick: 0, order: 0, bytes: [0xff, 0x51, 3, perBeat >> 16, (perBeat >> 8) & 255, perBeat & 255] });
  (Object.keys(PLAYERS) as Instrument[]).forEach((who, channel) => {
    const { program, pan } = PLAYERS[who];
    // The hall is added afterwards, so the player's own echo (91) and chorus (93) are off.
    for (const bytes of [[0xc0 + channel, program], [0xb0 + channel, 10, pan], [0xb0 + channel, 7, volumes[who] ?? 0], [0xb0 + channel, 91, 0], [0xb0 + channel, 93, 0]]) {
      events.push({ tick: 0, order: 1, bytes });
    }
    for (const n of notes) {
      if (n.who !== who) continue;
      const on = Math.round(n.at * TICKS);
      events.push({ tick: on, order: 3, bytes: [0x90 + channel, n.pitch, Math.min(127, Math.max(1, n.loud))] });
      events.push({ tick: Math.max(on + 1, Math.round((n.at + n.length) * TICKS)), order: 2, bytes: [0x80 + channel, n.pitch, 0] });
    }
  });
  events.sort((a, b) => a.tick - b.tick || a.order - b.order);
  const track: number[] = [];
  let now = 0;
  for (const { tick, bytes } of events) {
    let wait = tick - now;
    now = tick;
    const parts = [wait & 127];
    while ((wait >>= 7)) parts.unshift((wait & 127) | 128);
    track.push(...parts, ...bytes);
  }
  track.push(0, 0xff, 0x2f, 0);
  const four = (n: number): number[] => [n >>> 24, (n >> 16) & 255, (n >> 8) & 255, n & 255];
  return Uint8Array.from([0x4d, 0x54, 0x68, 0x64, ...four(6), 0, 0, 0, 1, TICKS >> 8, TICKS & 255, 0x4d, 0x54, 0x72, 0x6b, ...four(track.length), ...track]);
}
