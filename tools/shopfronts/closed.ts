/** The front of a shophouse that isn't an open shop: a plain wall in the shade, with a door and small windows. */
import { ROOM_VARIANTS, smallCell } from '../../src/modules/shopfronts/atlas.ts';
import { art, type Coat, type Frame } from './mesh.ts';

type Roll = (n: number) => number;
/** A hole in the wall: from and to along it, then its bottom and top above the floor. */
export interface Hole { kind: 'door' | 'window' | 'pane'; s0: number; s1: number; y0: number; y1: number }

const pick = <T>(list: readonly T[], t: number): T => list[Math.min(list.length - 1, Math.floor(t * list.length))]!;
const DARK = ['#2b2b2c', '#35281f', '#2b2b2c', '#24413a', '#5a2822', '#3a3f42'];
/** Limewash, a little uneven from house to house. */
const LIME = ['#d6d3c8', '#cfcabb', '#dad8d0', '#c9c8c2'];

/** Some have dark glass, as restaurants do, in place of small windows. */
const isGlazed = (roll: Roll): boolean => roll(53) < 0.22;

/** Where the door and the windows are, on a wall of this length. Also used for the view from far away. */
export function holesIn(length: number, roll: Roll, glazed = isGlazed(roll)): Hole[] {
  if (glazed && length > 2.6) {
    // Tall glass from end to end, with the door at one side.
    const left = roll(42) < 0.5;
    const [d0, d1] = left ? [0.3, 1.25] : [length - 1.25, length - 0.3];
    return [{ kind: 'door', s0: d0, s1: d1, y0: 0, y1: 2.6 }, { kind: 'pane', s0: left ? 1.45 : 0.3, s1: left ? length - 0.3 : length - 1.45, y0: 0.12, y1: 2.6 }];
  }
  const wide = 1.05 + roll(40) * 0.45;
  const middle = length < 3.4 ? 0 : roll(41) < 0.6 ? length / 2 : 0;
  const s0 = middle ? middle - wide / 2 : roll(42) < 0.5 ? 0.45 : length - 0.45 - wide;
  const holes: Hole[] = [{ kind: 'door', s0, s1: s0 + wide, y0: 0, y1: 2.4 }];
  const [low, high] = [0.85 + roll(43) * 0.25, 2.15 + roll(44) * 0.2];
  for (const [from, to] of [[0.35, s0 - 0.3], [s0 + wide + 0.3, length - 0.35]] as const) {
    const room = to - from;
    if (room < 0.7) continue;
    const n = room > 2.6 ? 2 : 1;
    const window = Math.min(1.15, (room / n) * 0.78);
    for (let i = 0; i < n; i++) {
      const at = from + (room * (i + 0.5)) / n;
      holes.push({ kind: 'window', s0: at - window / 2, s1: at + window / 2, y0: low, y1: high });
    }
  }
  return holes;
}

/** `close` takes what is too thin to see from far off. */
export function closedFront(f: Frame, close: Frame, floor: number, head: number, paint: string, roll: Roll, glazed = isGlazed(roll)): void {
  const wall: Coat = { colour: roll(45) < 0.65 ? pick(LIME, roll(46)) : paint };
  const wood: Coat = { colour: pick(DARK, roll(47)), finish: 'gloss' };
  const edge: Coat = roll(48) < 0.5 ? wood : { colour: '#cfcabd' };
  const skin = 0.05;
  f.front(0, f.length, floor, head, skin, wall);
  close.front(0, f.length, floor, floor + 0.16, skin + 0.01, { colour: '#7d766b' });
  // In some houses the lights are on.
  const lit = roll(49) < 0.35;
  const pane: Coat = lit ? { colour: '#54412a', finish: 'gloss', glow: 2 } : { colour: '#25292b', finish: 'gloss' };
  const folded = roll(50) < 0.45;
  const steel: Coat = { colour: '#1f2122', finish: 'metal' };
  for (const { kind, s0, s1, y0, y1 } of holesIn(f.length, roll, glazed)) {
    const [low, high] = [floor + y0, floor + y1];
    if (kind === 'pane') {
      f.front(s0 - 0.07, s1 + 0.07, floor, high + 0.07, skin + 0.02, wood);
      if (lit) f.mesh.room(f.at(s0, skin + 0.04, low), f.at(s1, skin + 0.04, low), high - low, pick(['bar', 'eatery', 'cafe'] as const, roll(54)), 5, true, Math.floor(roll(8) * ROOM_VARIANTS));
      else f.front(s0, s1, low, high, skin + 0.035, pane);
      const n = Math.max(1, Math.round((s1 - s0) / 1.4));
      for (let i = 1; i < n; i++) close.front(s0 + ((s1 - s0) * i) / n - 0.025, s0 + ((s1 - s0) * i) / n + 0.025, low, high, skin + 0.055, wood);
      continue;
    }
    f.front(s0 - 0.08, s1 + 0.08, low - (kind === 'door' ? 0 : 0.08), high + 0.08, skin + 0.02, edge);
    if (kind === 'window') {
      f.front(s0, s1, low, high, skin + 0.035, pane);
      close.box(s0 - 0.12, s1 + 0.12, skin, 0.15, low - 0.13, low - 0.07, edge, { bottom: true });
      const bars = Math.round((s1 - s0) / 0.14);
      for (let i = 1; i < bars; i++) {
        const s = s0 + ((s1 - s0) * i) / bars;
        close.front(s - 0.01, s + 0.01, low, high, skin + 0.05, steel);
      }
      close.front(s0, s1, (low + high) / 2 - 0.02, (low + high) / 2 + 0.02, skin + 0.052, edge);
      if (folded && s1 - s0 < 1) for (const [p, q] of [[s0 - 0.36, s0 - 0.03], [s1 + 0.03, s1 + 0.36]] as const) close.front(p, q, low, high, skin + 0.045, art(smallCell('vent'), { colour: wood.colour }));
      continue;
    }
    const glass = roll(51) < 0.4;
    const top = high - 0.4;
    f.front(s0, s1, low, top, skin + 0.035, glass ? pane : wood);
    f.front(s0, s1, top + 0.05, high, skin + 0.035, pane);
    const middle = (s0 + s1) / 2;
    if (glass) {
      for (const s of [s0 + 0.04, middle, s1 - 0.04]) close.front(s - 0.04, s + 0.04, low, top, skin + 0.05, wood);
      close.front(s0, s1, low, low + 0.3, skin + 0.048, wood);
    } else {
      for (const [p, q] of [[s0 + 0.07, middle - 0.05], [middle + 0.05, s1 - 0.07]] as const) close.front(p, q, low + 1.05, top - 0.12, skin + 0.05, art(smallCell('vent'), { colour: wood.colour }));
      close.front(middle - 0.012, middle + 0.012, low, top, skin + 0.052, steel);
    }
    f.box(s0 - 0.1, s1 + 0.1, skin, 0.24, low, low + 0.08, { colour: '#8d857a' });
    if (roll(52) < 0.4) close.box(s1 + 0.18, s1 + 0.3, skin, 0.2, low + 2, low + 2.22, { colour: '#efe2b8', glow: 8 }, { bottom: true });
  }
}
