import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hub, type Now } from '../src/modules/play/hub.ts';
import { PUPS } from '../src/modules/swing/pups.ts';
import { RUNS } from '../src/modules/swing/runs.ts';
import { PUPS_IN_ALL, RUNS_IN_ALL } from '../src/modules/swing/sizes.ts';

const game = (id: string): Now & { stop: ReturnType<typeof vi.fn> } => ({ id, title: id, needs: null, stop: vi.fn(() => hub.end(id)) });

describe('one game at a time', () => {
  beforeEach(() => { hub.now = null; });

  it('ends the one before', () => {
    const [spot, missions] = [game('spot'), game('missions')];
    hub.begin(spot);
    hub.begin(missions);
    expect(spot.stop).toHaveBeenCalledOnce();
    expect(hub.now).toBe(missions);
  });

  it('goes on when the same one begins its next round', () => {
    const [first, second] = [game('missions'), game('missions')];
    hub.begin(first);
    hub.begin(second);
    expect(first.stop).not.toHaveBeenCalled();
    expect(hub.now).toBe(second);
  });

  it('only ends what is on', () => {
    const spot = game('spot');
    hub.begin(spot);
    hub.end('missions', 'pups');
    expect(hub.now).toBe(spot);
    hub.end('spot');
    expect(hub.now).toBeNull();
  });
});

it('knows how many missions and pups there are without loading them', () => {
  expect(RUNS_IN_ALL).toBe(RUNS.length);
  expect(PUPS_IN_ALL).toBe(PUPS.length);
});
