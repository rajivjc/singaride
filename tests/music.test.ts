import { readdirSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import files from '../src/modules/music/files.json' with { type: 'json' };
import { REST, playlist } from '../src/modules/music/plan.ts';
import { CALLS, SOFT } from '../src/modules/sound/player.ts';
import { hears, turn } from '../src/modules/screens/sound.ts';
import { pitchOf, readChord, readMelody } from '../tools/music/midi.ts';
import { PIECES } from '../tools/music/pieces.ts';

describe('the written music', () => {
  const sections = Object.entries(PIECES).flatMap(([piece, { sections }]) => Object.entries(sections).map(([part, s]) => ({ name: `${piece}-${part}`, s })));

  it('reads notes', () => {
    expect([pitchOf('C4'), pitchOf('Bb2'), pitchOf('F#5')]).toEqual([60, 46, 78]);
    expect(() => readMelody('C5:3 | D5:4')).toThrow('Bar 1');
  });

  it('has a melody as long as its chords, in every part', () => {
    for (const { name, s } of sections) {
      for (const voice of [s.melody, s.answer]) {
        if (voice) expect(voice[1].split('|').length, name).toBe(s.chords.length);
      }
    }
  });

  it('never holds a note that grates against the chord', () => {
    for (const { name, s } of sections) {
      for (const [, text] of [s.melody, s.answer].filter((v) => v !== undefined)) {
        for (const n of readMelody(text)) {
          if (n.pitch === null) continue;
          const { bass, notes } = readChord(s.chords[Math.floor(n.at / 4)]!);
          for (const c of [bass, ...notes]) expect((n.pitch - c) % 12, `${name}, beat ${n.at}`).not.toBe(1);
        }
      }
    }
  });
});

describe('playing', () => {
  it('has a file for every part, small enough to fetch along the way', () => {
    const there = readdirSync('public/music').sort();
    expect(there).toEqual(Object.entries(files).flatMap(([piece, parts]) => Object.keys(parts).map((part) => `${piece}-${part}.mp3`)).sort());
    for (const f of there) expect(statSync(`public/music/${f}`).size, f).toBeLessThan(4e5);
  });

  it('starts with the piece for the time of day, and rests between pieces', () => {
    const list = playlist('dusk', () => 0.5);
    const steps = Array.from({ length: 24 }, () => list.next().value);
    expect(steps.filter((s) => s.part === 'start').map((s) => s.piece)).toEqual(['dusk', 'morning', 'dusk', 'night']);
    expect(steps[0]!.rest).toBe(0);
    for (const s of steps.slice(1)) {
      if (s.part === 'start') expect(s.rest).toBeGreaterThanOrEqual(REST[0]);
      else expect(s.rest).toBe(0);
    }
  });
});

describe('softer sounds', () => {
  it('leave out everything shrill or sudden, but keep a few birds', () => {
    const kept = CALLS.filter((c) => SOFT.test(c)).map((c) => c.replace(/-\d+$/, ''));
    expect([...new Set(kept)].sort()).toEqual(['bulbul', 'cat-purr', 'dove', 'oriole']);
  });
});

describe('the sound switches', () => {
  const mix = (muted: boolean, world: boolean, music: boolean) => ({ muted, parts: { world, music } });
  const heard = (m: ReturnType<typeof mix>) => [hears(m, 'world'), hears(m, 'music')];

  it('turns the music off and leaves the city', () => {
    const m = mix(false, true, true);
    turn(m, 'music', false);
    expect(heard(m)).toEqual([true, false]);
  });

  it('brings back only what was asked for when everything was off', () => {
    const m = mix(true, true, true);
    turn(m, 'music', true);
    expect(heard(m)).toEqual([false, true]);
  });

  it('counts as muted once both are off, and unmuting is never silent', () => {
    const m = mix(false, true, true);
    turn(m, 'music', false);
    turn(m, 'world', false);
    expect(m.muted).toBe(true);
    m.muted = false;
    expect(heard(m)).toEqual([true, false]);
  });
});
