/**
 * The music, written out. All of it was composed for this app.
 *
 * A melody is a list of `note:beats`, with `r` for a rest. Bars are 4 beats, and `|` is only there to
 * make them easy to read. A chord is `bass / notes`, and lasts one bar.
 */
export type Instrument = 'guitar' | 'piano' | 'electric' | 'vibraphone' | 'harp' | 'pad' | 'bass';
/** How the chords are played: broken up over the bar, rolled softly, or both spread wide. */
export type Pattern = 'ripple' | 'roll' | 'rock';

export interface Section {
  chords: readonly string[];
  /** Who plays the melody, and what. */
  melody?: readonly [Instrument, string];
  /** A second, quieter voice. */
  answer?: readonly [Instrument, string];
  pattern: Pattern;
  /** The last chord is left to ring instead of being played as the others. */
  rests?: boolean;
}
export interface Piece {
  /** Beats a minute. */
  tempo: number;
  chords: Instrument;
  /** How loud each player is, up to 127. Twice as much is 12 dB more. */
  volumes: Partial<Record<Instrument, number>>;
  sections: Record<string, Section>;
}

export const PIECES: Record<string, Piece> = {
  // D major. Light and open, for a morning by the river.
  morning: {
    tempo: 74,
    chords: 'guitar',
    volumes: { guitar: 88, piano: 118, vibraphone: 127, pad: 42 },
    sections: {
      start: {
        pattern: 'ripple',
        chords: ['D3 / A3 E4 F#4', 'G2 / D3 B3 F#4', 'D3 / A3 E4 F#4', 'A2 / E3 B3 D4'],
        melody: ['piano', 'r:4 | r:2 A5:2 | r:4 | r:1 E5:3'],
      },
      a: {
        pattern: 'ripple',
        chords: ['D3 / A3 E4 F#4', 'G2 / D3 B3 F#4', 'B2 / F#3 A3 D4', 'A2 / E3 B3 C#4', 'G2 / D3 B3 D4', 'F#2 / D3 A3 D4', 'E2 / B2 G3 D4', 'A2 / E3 B3 D4'],
        melody: ['piano', 'r:1 A4:1 D5:1 E5:1 | F#5:3 E5:1 | D5:2 B4:2 | A4:4 | r:1 B4:1 D5:1 E5:1 | F#5:2 A5:2 | G5:1.5 F#5:0.5 E5:2 | r:1 E5:3'],
      },
      b: {
        pattern: 'ripple',
        chords: ['B2 / F#3 A3 D4', 'F#2 / C#3 A3 E4', 'G2 / D3 B3 D4', 'D3 / A3 D4 F#4', 'E2 / B2 G3 D4', 'F#2 / C#3 A3 E4', 'G2 / D3 B3 D4', 'A2 / E3 A3 C#4'],
        melody: ['piano', 'F#5:3 D5:1 | E5:2 C#5:2 | D5:3 B4:1 | A4:4 | r:1 G4:1 B4:1 E5:1 | E5:2 C#5:2 | D5:2 E5:1 F#5:1 | E5:4'],
        answer: ['vibraphone', 'r:4 | r:4 | r:4 | r:2 F#5:1 D5:1 | r:4 | r:4 | r:4 | r:2 A4:1 C#5:1'],
      },
      c: {
        pattern: 'ripple',
        chords: ['G2 / D3 B3 F#4', 'A2 / E3 A3 C#4', 'F#2 / C#3 A3 E4', 'B2 / F#3 A3 D4', 'G2 / D3 B3 D4', 'F#2 / D3 A3 D4', 'E2 / B2 G3 D4', 'A2 / E3 B3 D4'],
        melody: ['vibraphone', 'B4:2 D5:2 | C#5:2 E5:2 | A5:3 E5:1 | D5:4 | r:2 D5:1 B4:1 | A4:2 F#5:2 | G5:1 F#5:1 D5:2 | E5:4'],
      },
      end: {
        pattern: 'ripple',
        rests: true,
        chords: ['G2 / D3 B3 D4', 'F#2 / D3 A3 D4', 'E2 / B2 G3 D4', 'D3 / A3 E4 F#4'],
        melody: ['piano', 'r:1 B4:1 D5:1 F#5:1 | A5:3 F#5:1 | E5:2 D5:1 B4:1 | D5:4'],
      },
    },
  },
  // F major. Warmer and a little sleepy, as the lamps come on.
  dusk: {
    tempo: 66,
    chords: 'electric',
    volumes: { electric: 70, bass: 74, vibraphone: 106, guitar: 112, pad: 42 },
    sections: {
      start: {
        pattern: 'rock',
        chords: ['Bb2 / F3 A3 D4', 'F2 / E3 A3 C4', 'Bb2 / F3 A3 D4', 'C3 / F3 Bb3 D4'],
        melody: ['vibraphone', 'r:4 | r:2 C5:2 | r:4 | r:2 G4:2'],
      },
      a: {
        pattern: 'rock',
        chords: ['F2 / E3 A3 C4', 'A2 / E3 G3 C4', 'Bb2 / F3 A3 D4', 'C3 / F3 Bb3 D4', 'D3 / F3 A3 C4', 'A2 / E3 G3 C4', 'G2 / F3 Bb3 D4', 'C3 / F3 Bb3 D4'],
        melody: ['vibraphone', 'r:1 C5:1 A4:1 G4:1 | E5:3 C5:1 | D5:2 F5:2 | D5:1 C5:1 G4:2 | r:1 A4:1 C5:1 D5:1 | E5:2 G5:2 | F5:1.5 D5:0.5 Bb4:2 | C5:4'],
      },
      b: {
        pattern: 'rock',
        chords: ['Bb2 / F3 A3 D4', 'A2 / E3 G3 C4', 'G2 / F3 Bb3 D4', 'F2 / E3 A3 C4', 'Bb2 / F3 A3 D4', 'A2 / E3 G3 C4', 'G2 / F3 Bb3 D4', 'C3 / F3 Bb3 D4'],
        melody: ['guitar', 'D5:2 F5:2 | E5:3 C5:1 | Bb4:2 D5:2 | C5:2 A4:2 | r:1 F4:1 A4:1 D5:1 | C5:2 E5:2 | D5:1 C5:1 Bb4:2 | G4:4'],
        answer: ['vibraphone', 'r:4 | r:4 | r:4 | r:2 E5:1 C5:1 | r:4 | r:4 | r:4 | r:2 D5:1 F5:1'],
      },
      c: {
        pattern: 'rock',
        chords: ['D3 / F3 A3 C4', 'Bb2 / F3 A3 D4', 'F2 / E3 A3 C4', 'C3 / G3 C4 E4', 'D3 / F3 A3 C4', 'Bb2 / F3 A3 D4', 'G2 / F3 Bb3 D4', 'C3 / F3 Bb3 D4'],
        melody: ['vibraphone', 'A4:3 F4:1 | D5:3 C5:1 | A4:4 | G4:2 E4:2 | r:2 E5:1 F5:1 | D5:2 C5:1 A4:1 | Bb4:2 A4:2 | G4:4'],
      },
      end: {
        pattern: 'rock',
        rests: true,
        chords: ['G2 / F3 Bb3 D4', 'C3 / F3 Bb3 D4', 'Bb2 / F3 A3 D4', 'F2 / E3 A3 G4'],
        melody: ['vibraphone', 'r:1 Bb4:1 D5:1 F5:1 | D5:2 C5:2 | D5:1 C5:1 A4:2 | C5:4'],
      },
    },
  },
  // E flat major. Slow, with a lot of room in it.
  night: {
    tempo: 56,
    chords: 'piano',
    volumes: { piano: 104, harp: 127, pad: 46 },
    sections: {
      start: {
        pattern: 'roll',
        chords: ['Eb2 / Bb2 G3 F4', 'Ab2 / Eb3 C4 G4', 'Eb2 / Bb2 G3 F4', 'Ab2 / Eb3 C4 G4'],
        answer: ['harp', 'r:4 | r:2 Eb5:1 G5:1 | r:4 | r:2 C5:1 Bb4:1'],
      },
      a: {
        pattern: 'roll',
        chords: ['Eb2 / Bb2 G3 F4', 'C3 / G3 Bb3 Eb4', 'Ab2 / Eb3 G3 C4', 'G2 / Eb3 Bb3 F4', 'F2 / C3 Ab3 Eb4', 'Ab2 / Eb3 G3 C4', 'Bb2 / F3 Ab3 Eb4', 'Bb2 / F3 Bb3 D4'],
        melody: ['piano', 'r:2 Bb4:1 Eb5:1 | G5:3 F5:1 | Eb5:3 C5:1 | Bb4:4 | r:1 Ab4:1 C5:1 Eb5:1 | G5:2 Eb5:2 | F5:3 Eb5:1 | F5:2 D5:2'],
      },
      b: {
        pattern: 'roll',
        chords: ['Ab2 / Eb3 G3 C4', 'G2 / D3 Bb3 F4', 'F2 / C3 Ab3 Eb4', 'Eb2 / Bb2 G3 F4', 'Ab2 / Eb3 G3 C4', 'G2 / D3 Bb3 F4', 'F2 / C3 Ab3 Eb4', 'Bb2 / F3 Ab3 Eb4'],
        melody: ['piano', 'C5:2 Eb5:2 | D5:3 Bb4:1 | C5:2 Ab4:2 | G4:4 | r:1 C5:1 Eb5:1 G5:1 | F5:2 D5:2 | Eb5:1 C5:1 G4:2 | F4:4'],
        answer: ['harp', 'r:4 | r:4 | r:4 | r:2 Bb4:1 Eb5:1 | r:4 | r:4 | r:4 | r:2 C5:1 F5:1'],
      },
      c: {
        pattern: 'roll',
        chords: ['C3 / G3 Bb3 Eb4', 'Ab2 / Eb3 G3 C4', 'Eb2 / Bb2 G3 F4', 'D3 / F3 Bb3 D4', 'C3 / G3 Bb3 Eb4', 'Ab2 / Eb3 G3 C4', 'F2 / C3 Ab3 Eb4', 'Bb2 / F3 Ab3 Eb4'],
        melody: ['harp', 'r:1 G4:1 D5:1 Eb5:1 | C5:4 | r:1 Bb4:1 F5:1 G5:1 | F5:3 D5:1 | Eb5:4 | r:1 G5:1 Eb5:1 C5:1 | Ab4:4 | Bb4:4'],
      },
      end: {
        pattern: 'roll',
        rests: true,
        chords: ['Ab2 / Eb3 G3 C4', 'G2 / D3 Bb3 F4', 'F2 / C3 Ab3 Eb4', 'Eb2 / Bb2 G3 F4'],
        melody: ['piano', 'r:1 C5:1 Eb5:1 G5:1 | F5:2 D5:2 | Eb5:1 C5:1 Ab4:2 | Bb4:4'],
      },
    },
  },
};
