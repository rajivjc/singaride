/** Short ways to write notes down. Bars and beats count from 0. */
import { pitchOf } from '../midi.ts';
import type { Note } from './band.ts';

export interface Line { loud?: number; /** Moves every note by this many semitones. */ up?: number; /** Share of its length that a note sounds. */ held?: number }

/**
 * A melody from bar `bar` on: `note:length` in steps, `r` for a rest, `|` between bars.
 * `steps` is how many there are in a bar. `~` before a note slides into it from below.
 */
export function line(bar: number, steps: number, text: string, { loud = 0.7, up = 0, held = 0.98 }: Line = {}): Note[] {
  const notes: Note[] = [];
  text.split('|').forEach((part, i) => {
    let at = 0;
    for (const word of part.trim().split(/\s+/)) {
      const [name, length] = word.split(':');
      const beats = (Number(length) * 4) / steps;
      const start = (bar + i) * 4 + (at * 4) / steps;
      at += Number(length);
      if (name === 'r') continue;
      const slide = name!.startsWith('~');
      const accent = at === Number(length) ? 0.06 : 0;
      notes.push({ pitch: pitchOf(name!.replace('~', '')) + up, at: start, length: beats * held, loud: loud + accent, ...(slide ? { from: -2 } : {}) });
    }
    if (at !== steps) throw new Error(`Bar ${i + 1} of "${text}" has ${at} steps, not ${steps}`);
  });
  return notes;
}

/** The same bar of drumming again and again: one letter a step, `.` for nothing, capitals louder. */
export function beat(bars: readonly number[], pattern: string, letters: Record<string, number>, loud = 0.7): Note[] {
  const steps = pattern.replaceAll(' ', '');
  return bars.flatMap((bar) => [...steps].flatMap((letter, i) => {
    const pitch = letters[letter.toLowerCase()];
    return pitch === undefined ? [] : [{ pitch, at: bar * 4 + (i * 4) / steps.length, length: 4 / steps.length, loud: letter === letter.toLowerCase() ? loud * 0.62 : loud }];
  }));
}

/** Notes named together, such as `G3 B3 D4`. */
export const notesIn = (text: string): number[] => text.trim().split(/\s+/).map(pitchOf);

export const bars = (from: number, to: number): number[] => Array.from({ length: to - from }, (_, i) => from + i);
/** Loudness that grows or falls from one bar to another. */
export const swell = (notes: Note[], from: number, to: number, start: number, end: number): Note[] =>
  notes.map((n) => ({ ...n, loud: n.loud * (start + (end - start) * Math.min(1, Math.max(0, (n.at / 4 - from) / (to - from)))) }));

export interface Chord { at: number; beats: number; bass: number; notes: number[] }
/** Chords as `bass / notes`, one for each bar. */
export const chart = (bars: readonly string[]): Chord[] => bars.map((text, bar) => {
  const [bass, notes] = text.split('/');
  return { at: bar * 4, beats: 4, bass: notesIn(bass!)[0]!, notes: notesIn(notes!) };
});

/** Chords struck in a rhythm. Each entry is [beat, length]. */
export const stabs = (chords: readonly Chord[], rhythm: readonly (readonly [number, number])[], loud: number): Note[] =>
  chords.flatMap((c) => rhythm.flatMap(([t, length]) => c.notes.map((pitch) => ({ pitch, at: c.at + t, length, loud }))));

/** Every second sixteenth comes a little late, which makes it bounce. */
export const swing = (notes: readonly Note[], late = 0.045): Note[] =>
  notes.map((n) => (Math.round(n.at * 4) % 2 ? { ...n, at: n.at + late } : n));

/** Moves everything up or down. */
export const shift = (notes: readonly Note[], semitones: number, loud = 1): Note[] => notes.map((n) => ({ ...n, pitch: n.pitch + semitones, loud: n.loud * loud }));
