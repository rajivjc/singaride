/**
 * "Skyline": bright dance music with a kick on every beat. A guzheng's tune is chopped short and
 * doubled by a synthesiser, bamboo angklung answers off the beat, and kompang and tabla drive the drums.
 */
import type { Note, Track } from './band.ts';
import type { Drums } from './drums.ts';
import { angklung, bronze, deep, frameDrum, gong, hat, kick, pluck, rise, saws, snare } from './instruments.ts';
import { bars, beat, chart, line, shift, stabs, swell } from './score.ts';

const LOOP = ['G1 / G3 B3 D4 A4', 'A1 / A3 C#4 E4 B4', 'B1 / F#3 B3 D4 A4', 'F#1 / A3 D4 F#4 A4'];
const chords = chart([
  ...LOOP, ...LOOP, ...LOOP,
  'E1 / G3 B3 E4 G4', 'G1 / G3 B3 D4 A4', 'A1 / A3 D4 E4 B4', 'A1 / A3 C#4 E4 B4',
  ...LOOP, 'G1 / G3 B3 D4 A4', 'A1 / A3 C#4 E4 B4', 'B1 / F#3 B3 D4 A4', 'D1 / A3 D4 F#4 A4',
]);
/** The bars from `from` up to `to`. */
const of = (from: number, to: number) => chords.slice(from, to);

const HOOK = 'D5:3 A4:3 B4:2 D5:2 E5:2 F#5:2 E5:2 | B4:3 E5:3 B4:2 C#5:2 E5:2 A5:2 F#5:2 | F#5:3 D5:3 B4:2 D5:2 E5:2 F#5:2 A5:2 | F#5:3 A5:3 F#5:2 E5:2 D5:2 B4:2 A4:2';
const tune: Note[] = [...line(0, 16, HOOK), ...line(4, 16, HOOK), ...line(8, 16, HOOK), ...line(16, 16, HOOK),
  ...line(20, 16, 'D5:3 A5:3 B5:2 A5:2 F#5:2 E5:2 D5:2 | E5:3 A5:3 E5:2 C#5:2 E5:2 A5:2 B5:2 | F#5:3 B5:3 F#5:2 D5:2 F#5:2 A5:2 B5:2 | D5:16')];
/** Fast plucks that climb through the chord while the filter opens. */
const climb: Note[] = of(12, 16).flatMap((c, bar) => Array.from({ length: 16 }, (_, i) => ({ pitch: c.notes[[0, 1, 2, 3, 1, 2, 3, 2][i % 8]!]! + 12, at: c.at + i / 4, length: 0.2, loud: 0.4 + 0.1 * bar + (i % 4 ? 0 : 0.12) })));

const FULL = [...bars(4, 12), ...bars(16, 23)];
const kickNotes = [...beat(bars(2, 12), 'K... K... K... K...', { k: 0 }, 1), ...beat(bars(16, 23), 'K... K... K... K...', { k: 0 }, 1), ...swell(beat([14, 15], 'K... K... K... K...', { k: 0 }, 1), 14, 16, 0.55, 0.9), ...beat([23], 'K... .... .... ....', { k: 0 }, 1)];
const PUMP = [[0.5, 0.42], [1.5, 0.42], [2.5, 0.42], [3.5, 0.42]] as const;
const LIFT = [[0, 0.7], [0.75, 0.7], [1.5, 0.45], [2, 0.7], [2.75, 0.7], [3.5, 0.45]] as const;
/** How far the filter has opened at a beat: it closes for the quiet part and opens towards the high point. */
const open = (at: number): number => (at < 48 ? 2600 : at < 64 ? 600 + 4200 * ((at - 48) / 16) ** 1.6 : 5200);

export const skyline = {
  kicks: kickNotes.map((n) => n.at),
  tracks: (drums: Drums): Record<string, Track> => ({
    kick: { play: () => kick(), level: -17.5, hall: 0, loose: 0, notes: kickNotes },
    bass: {
      play: (n, s) => deep(n.pitch, s, { edge: 1.7 }), level: -19.5, hall: 0, loose: 0, duck: 0.85,
      notes: [...of(4, 12), ...of(16, 23)].flatMap((c) => [0.25, 0.5, 0.75, 1.5, 1.75, 2.5, 2.75, 3.25, 3.5, 3.75].map((t) => ({ pitch: c.bass + (t === 3.75 || t === 1.75 ? 24 : t % 1 === 0.5 ? 0 : 12), at: c.at + t, length: t === 0.5 || t === 2.5 ? 0.24 : 0.2, loud: t % 0.5 ? 0.75 : 1 })))
        .concat([{ pitch: 26, at: 92, length: 3.6, loud: 1 }]),
    },
    guzheng: { play: (n, s, i) => pluck(n.pitch, n.at >= 92 ? 2.5 : Math.min(0.24, s), i, n.length > 0.6 && n.at < 90 ? 1 : 0), level: -18.5, pan: -0.1, hall: 0.16, loose: 3, echo: [0.75, 0.3], duck: 0.25, notes: tune },
    double: { play: (n, s, i) => saws(n.pitch, Math.min(0.2, s), i, 5200, { voices: 3, spread: 0.07, close: 0.07 }), level: -22, wide: true, hall: 0.2, loose: 0, duck: 0.3, notes: [...tune.filter((n) => n.at >= 16 && n.at < 48), ...tune.filter((n) => n.at >= 64 && n.at < 92), ...shift(tune.filter((n) => n.at >= 64 && n.at < 92), 12, 0.6)] },
    climb: { play: (n, s, i) => saws(n.pitch, s, i, open(n.at) + 500, { voices: 3, spread: 0.08, close: 0.09 }), level: -23, wide: true, hall: 0.3, loose: 0, echo: [0.75, 0.35], notes: climb },
    chords: {
      play: (n, s, i) => saws(n.pitch, s, i, open(n.at), { voices: 7, spread: 0.16 }), level: -20, wide: true, hall: 0.25, loose: 0, duck: 0.75,
      notes: [...stabs(of(4, 12), PUMP, 0.6), ...stabs(of(16, 23), LIFT, 0.85), ...shift(stabs(of(16, 23), LIFT, 0.85), 12, 0.45), ...stabs(of(23, 24), [[0, 3.8]], 0.85)],
    },
    pad: { play: (n, s, i) => saws(n.pitch, s, i, open(n.at) * 0.4, { voices: 7, spread: 0.14, attack: 0.2 }), level: -25, wide: true, hall: 0.4, loose: 0, duck: 0.6, notes: [...stabs(of(0, 4), [[0, 4]], 0.7), ...swell(stabs(of(12, 16), [[0, 4]], 0.9), 12, 16, 0.6, 1.2)] },
    angklung: { play: (n, s, i) => angklung(n.pitch, Math.min(s, 0.3), 100 + i), level: -23.5, pan: 0.4, hall: 0.22, loose: 4, echo: [0.5, 0.25], notes: [...stabs(of(2, 4), [[1.5, 0.4], [3.5, 0.4]], 0.6), ...stabs(of(8, 12), [[0.5, 0.3], [1.25, 0.3], [2.5, 0.3], [3.25, 0.3]], 0.6), ...stabs(of(16, 23), [[0.5, 0.3], [1.25, 0.3], [2.5, 0.3], [3.25, 0.3]], 0.7)].filter((n) => n.pitch > 60).map((n) => ({ ...n, pitch: n.pitch + 12 })) },
    bronze: { play: (n, s) => bronze(n.pitch, s), level: -26.5, pan: -0.45, hall: 0.35, loose: 3, notes: [...line(0, 16, 'D6:8 A5:8 | E6:8 B5:8 | F#6:8 D6:8 | A5:8 D6:8'), ...line(12, 16, 'G5:8 B5:8 | D6:8 A5:8 | E6:8 D6:8 | E6:8 C#6:8'), ...line(16, 16, 'D6:8 A5:8 | E6:8 B5:8 | F#6:8 D6:8 | A5:8 D6:8 | D6:8 A5:8 | E6:8 B5:8 | F#6:8 D6:8 | D6:2 F#6:2 A6:12')] },
    gong: { play: (n, s) => gong(n.pitch, s), level: -28, hall: 0.4, notes: [{ pitch: 43, at: 0, length: 6, loud: 0.8 }, { pitch: 43, at: 64, length: 6, loud: 1 }, { pitch: 38, at: 92, length: 4, loud: 1 }] },
    snare: { play: (_n, _s, i) => snare(i % 5), level: -22, hall: 0.12, loose: 0, notes: [...beat([...bars(4, 12), ...bars(16, 23)], '.... S... .... S...', { s: 0 }, 1), ...swell(beat([14], 'S... S... S... S...', { s: 0 }, 0.8), 14, 16, 0.4, 0.9), ...swell(beat([15], 'S.S. S.S. SSSS SSSS', { s: 0 }, 0.8), 14, 16, 0.4, 0.9)] },
    hats: { play: (n, _s, i) => hat(n.pitch === 1, i % 9), level: -27, pan: 0.15, hall: 0.05, loose: 2, notes: [...beat(FULL, 'hhOh hhOh hhOh hhOh', { h: 0, o: 1 }, 0.9), ...beat([2, 3], '..O. ..O. ..O. ..O.', { o: 1 }, 0.7), ...beat([0, 1], '..h. ..h. ..h. ..hh', { h: 0 }, 0.6)] },
    kompang: { play: (n, _s, i) => frameDrum(n.pitch === 0 ? 'dung' : 'tak', i), level: -23, pan: -0.3, hall: 0.15, loose: 5, notes: [...beat([2, 3, ...bars(8, 12), ...bars(16, 23)], '..tD ..t. .tD. t.tt', { d: 0, t: 1 }, 0.8), ...swell(beat(bars(12, 16), 'D..t ..t. D..t ..tt', { d: 0, t: 1 }, 0.7), 12, 16, 0.5, 1)] },
    tabla: { play: drums.tabla, level: -23.5, pan: 0.3, hall: 0.1, loose: 4, notes: [...beat([1], '.... .... n.tn .ntn', drums.LETTERS, 0.8), ...beat([...bars(4, 11), ...bars(16, 22)], '.tnt .nt. .tnt n.tn', drums.LETTERS, 0.8), ...beat([3, 11, 22], '.tnt .nt. nntn Nntn', drums.LETTERS, 0.8), ...swell(beat([14, 15], 'n.tn n.tn nntn nntn', drums.LETTERS, 0.8), 14, 16, 0.6, 1)] },
    rise: { play: (_n, s) => rise(s, 9), level: -25, wide: true, hall: 0.25, notes: [{ pitch: 0, at: 4, length: 4, loud: 0.5 }, { pitch: 0, at: 52, length: 12, loud: 1 }] },
  }),
};
