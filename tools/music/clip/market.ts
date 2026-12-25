/**
 * "Night market": a broken, bouncing beat in the way of UK garage, with a sliding bass. Bronze bars
 * play the hook, an electric piano answers in chopped chords, and cut-up tabla takes the place of hats.
 */
import type { Note, Track } from './band.ts';
import type { Drums } from './drums.ts';
import { angklung, bronze, deep, frameDrum, gong, hat, kick, pluck, rise, saws, snare } from './instruments.ts';
import { bars, beat, chart, line, shift, stabs, swell, swing } from './score.ts';

const LOOP = ['E1 / G3 B3 D4 G4', 'E1 / G3 B3 D4 A4', 'C1 / G3 B3 E4 G4', 'D1 / A3 D4 E4 A4'];
const chords = chart([
  ...LOOP, ...LOOP, ...LOOP,
  'C1 / G3 B3 E4 G4', 'D1 / A3 D4 E4 A4', 'A1 / G3 C4 E4 G4', 'B1 / A3 D4 E4 B4',
  ...LOOP, 'E1 / G3 B3 D4 G4', 'G1 / G3 B3 D4 A4', 'C1 / G3 B3 E4 G4', 'E1 / G3 B3 E4 B4',
]);
const of = (from: number, to: number) => chords.slice(from, to);

const HOOK = 'E5:3 G5:3 r:2 B5:1 A5:2 r:1 G5:2 E5:2 | D5:3 E5:3 r:4 G5:2 A5:2 B5:2 | E5:3 G5:3 r:2 B5:1 A5:2 r:1 G5:2 D6:2 | B5:3 A5:3 r:2 G5:2 A5:2 E5:2 D5:2';
const hook = (bar: number, loud: number): Note[] => line(bar, 16, HOOK, { loud, held: 1.1 });
const tune = swing([...hook(0, 0.8), ...hook(4, 0.75), ...hook(8, 0.8), ...hook(16, 0.85),
  ...line(20, 16, 'E5:3 G5:3 r:2 B5:1 A5:2 r:1 G5:2 E5:2 | D5:3 G5:3 r:2 B5:2 A5:2 G5:2 D6:2 | E6:3 D6:3 B5:2 A5:2 B5:2 G5:2 E5:2 | E5:2 B5:2 E6:12', { loud: 0.85, held: 1.1 })]);

const kickNotes = swing([
  ...beat([2, 3, 4, 6, 8, 10, 16, 18, 20, 22], 'K... .... ..K. ....', { k: 0 }, 1), ...beat([5, 7, 9, 11, 17, 19, 21], 'K..k .... ..K. ..k.', { k: 0 }, 1),
  ...swell(beat([14, 15], 'K... K... K... K...', { k: 0 }, 1), 14, 16, 0.5, 0.9), ...beat([23], 'K... .... .... ....', { k: 0 }, 1),
]);
/** Beat, length, semitones above the root, and where it slides from. */
const RIFF = [[0, 0.9, 0, 0], [1.25, 0.2, 12, 0], [1.75, 0.45, 0, 5], [2.5, 0.4, 0, 0], [3.25, 0.2, 10, 0], [3.5, 0.4, 12, -5]] as const;
const riff = (from: number, to: number): Note[] => swing(of(from, to).flatMap((c) => RIFF.map(([t, length, up, slide]) => ({ pitch: (c.bass < 26 ? c.bass + 12 : c.bass) + up, at: c.at + t, length, loud: up ? 0.75 : 1, ...(slide ? { from: slide } : {}) }))));
const CHOP = [[0.5, 0.2], [1.5, 0.35], [2.75, 0.2], [3.25, 0.2]] as const;
const open = (at: number): number => (at < 64 ? 500 + 3800 * (Math.max(0, at - 48) / 16) ** 1.6 : 3600);

export const market = {
  kicks: kickNotes.map((n) => n.at),
  tracks: (drums: Drums): Record<string, Track> => ({
    kick: { play: () => kick(), level: -19, hall: 0, loose: 0, notes: kickNotes },
    bass: { play: (n, s) => deep(n.pitch, s, { edge: 2, from: n.from ?? 0 }), level: -18.5, hall: 0, loose: 0, duck: 0.6, notes: [...riff(4, 12), ...riff(16, 23), { pitch: 28, at: 92, length: 3.6, loud: 1 }] },
    growl: { play: (n, s, i) => saws(n.pitch, s, i, 900, { voices: 3, spread: 0.2, close: 0.25 }), level: -24, wide: true, hall: 0.03, loose: 0, duck: 0.6, notes: shift(riff(16, 23), 12) },
    bronze: { play: (n, s) => bronze(n.pitch, Math.min(s, 0.5)), level: -19, pan: -0.12, hall: 0.25, loose: 3, echo: [0.75, 0.32], duck: 0.15, notes: tune },
    guzheng: { play: (n, s, i) => pluck(n.pitch, Math.min(0.22, s), 40 + i), level: -22, pan: 0.2, hall: 0.15, loose: 3, duck: 0.2, notes: [...shift(tune.filter((n) => n.at >= 32 && n.at < 48), -12), ...shift(tune.filter((n) => n.at >= 64 && n.at < 92), 0)] },
    keys: { play: 5, level: -22.5, pan: 0.1, hall: 0.18, loose: 3, echo: [0.75, 0.28], duck: 0.4, tone: 'highpass=180,tremolo=f=5.3:d=0.25', notes: swing([...stabs(of(2, 12), CHOP, 0.62), ...stabs(of(16, 23), CHOP, 0.7)]) },
    pad: { play: (n, s, i) => saws(n.pitch, s, i, open(n.at), { voices: 7, spread: 0.13, attack: 0.15 }), level: -24.5, wide: true, hall: 0.35, loose: 0, duck: 0.65, notes: [...stabs(of(0, 4), [[0, 4]], 0.6), ...swell(stabs(of(12, 16), [[0, 4]], 0.9), 12, 16, 0.6, 1.2), ...stabs(of(16, 24), [[0, 3.9]], 0.75)] },
    climb: { play: (n, s, i) => bronze(n.pitch, Math.min(s, 0.3) + (i % 2) * 0.02), level: -25, pan: -0.35, hall: 0.35, loose: 2, echo: [0.5, 0.35], notes: swing(of(12, 16).flatMap((c, bar) => Array.from({ length: 16 }, (_, i) => ({ pitch: c.notes[[0, 2, 1, 3][i % 4]!]! + 12, at: c.at + i / 4, length: 0.25, loud: 0.45 + 0.12 * bar })))) },
    angklung: { play: (n, s, i) => angklung(n.pitch, s, 200 + i), level: -25, pan: 0.45, hall: 0.25, loose: 4, notes: [...line(8, 16, 'r:8 B5:8 | r:8 A5:8 | r:8 B5:8 | r:8 A5:8', { loud: 0.7 }), ...line(16, 16, 'G5:8 B5:8 | G5:8 A5:8 | G5:8 B5:8 | A5:8 E5:8 | G5:8 B5:8 | G5:8 D6:8 | G5:8 B5:8 | B5:16', { loud: 0.7 })] },
    gong: { play: (n, s) => gong(n.pitch, s), level: -27, hall: 0.4, notes: [{ pitch: 40, at: 0, length: 6, loud: 0.8 }, { pitch: 40, at: 32, length: 6, loud: 0.6 }, { pitch: 40, at: 64, length: 6, loud: 1 }, { pitch: 40, at: 92, length: 4, loud: 1 }] },
    snare: { play: (_n, _s, i) => snare(i % 5), level: -20.5, hall: 0.12, loose: 0, notes: swing([...beat([...bars(2, 12), ...bars(16, 23)], '.... S... .... S...', { s: 0 }, 1), ...beat([7, 11, 19, 22], '.... ...s .... ...s', { s: 0 }, 0.6), ...swell(beat([14], 'S... S... S... S...', { s: 0 }, 0.8), 14, 16, 0.35, 0.85), ...swell(beat([15], 'S.S. S.S. SSSS SSSS', { s: 0 }, 0.8), 14, 16, 0.35, 0.85)]) },
    hats: { play: (n, _s, i) => hat(n.pitch === 1, i % 9), level: -28, pan: -0.2, hall: 0.05, loose: 2, notes: swing([...beat([...bars(2, 12), ...bars(16, 23)], '..Hh ..Oh ..Hh .hO.', { h: 0, o: 1 }, 0.9), ...beat([0, 1], '..h. ..h. ..h. .hh.', { h: 0 }, 0.6)]) },
    tabla: { play: drums.tabla, level: -21, pan: 0.25, hall: 0.1, loose: 4, notes: swing([...beat([1], '.... .... n.tn .ntn', drums.LETTERS, 0.8), ...beat([2, 4, 6, 8, 10, 16, 18, 20], '..nt N.t. .nt. N.tn', drums.LETTERS, 0.85), ...beat([3, 5, 7, 9, 11, 17, 19, 21, 22], '..nt N.tU .nt. nntn', drums.LETTERS, 0.85), ...swell(beat([14, 15], 'n.tn n.tn nntn nntn', drums.LETTERS, 0.8), 14, 16, 0.6, 1)]) },
    kompang: { play: (n, _s, i) => frameDrum(n.pitch === 0 ? 'dung' : 'tak', i), level: -24, pan: -0.35, hall: 0.15, loose: 5, notes: swing([...beat([...bars(8, 12), ...bars(16, 23)], '...t ..D. t..t ..t.', { d: 0, t: 1 }, 0.8), ...swell(beat(bars(12, 16), 'D..t ..t. D..t ..tt', { d: 0, t: 1 }, 0.7), 12, 16, 0.5, 1)]) },
    rise: { play: (_n, s) => rise(s, 19), level: -26, wide: true, hall: 0.25, notes: [{ pitch: 0, at: 4, length: 4, loud: 0.5 }, { pitch: 0, at: 52, length: 12, loud: 1 }] },
  }),
};
