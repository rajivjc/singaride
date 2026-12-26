import { describe, expect, it } from 'vitest';
import { type Note, SteeringHint, WalkingNote } from '../src/modules/bike/notes.ts';

function record() {
  const log: string[] = [];
  const note: Note = { show: ([text]) => void log.push(String(text)), hide: () => void log.push('hidden') };
  return { log, note };
}
const each = (seconds: number, step: (dt: number) => void) => {
  for (let i = 0; i < Math.round(seconds * 60); i++) step(1 / 60);
};

describe('the hint about steering', () => {
  it('comes when someone steers a bike that stands still, and goes when it moves', () => {
    const { log, note } = record();
    const hint = new SteeringHint(note, () => ['hint']);
    each(5, (dt) => hint.update(false, true, dt));
    expect(log).toEqual([]);
    each(0.5, (dt) => hint.update(true, true, dt));
    expect(log).toEqual(['hint']);
    each(5, (dt) => hint.update(false, false, dt));
    expect(log).toEqual(['hint', 'hidden']);
  });

  it('comes after several short presses too', () => {
    const { log, note } = record();
    const hint = new SteeringHint(note, () => ['hint']);
    for (let press = 0; press < 5; press++) {
      each(0.12, (dt) => hint.update(true, true, dt));
      each(0.12, (dt) => hint.update(false, true, dt));
    }
    expect(log).toEqual(['hint']);
  });

  it('stays away from someone who steers and rides off, or steers while riding', () => {
    const { log, note } = record();
    const hint = new SteeringHint(note, () => ['hint']);
    each(0.2, (dt) => hint.update(true, true, dt));
    each(0.1, (dt) => hint.update(false, true, dt));
    each(20, (dt) => hint.update(true, false, dt));
    expect(log).toEqual([]);
  });
});

describe('the note about walking pace', () => {
  it('comes on the way in, goes on the way out, and is not repeated at the edge', () => {
    const { log, note } = record();
    const walking = new WalkingNote(note);
    each(1, (dt) => walking.update(null, dt));
    each(3, (dt) => walking.update('park', dt));
    each(10, (dt) => walking.update(null, dt));
    each(3, (dt) => walking.update('park', dt));
    expect(log).toEqual(['Walking pace here. No cycling in the park.', 'hidden']);
    each(130, (dt) => walking.update(null, dt));
    each(3, (dt) => walking.update('park', dt));
    expect(log.filter((l) => l !== 'hidden')).toHaveLength(2);
  });
});
