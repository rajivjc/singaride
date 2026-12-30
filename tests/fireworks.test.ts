import { readFileSync } from 'node:fs';
import { Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { closest, EDGES, ROOFS, standsOn, TOPS, Way } from '../src/modules/fireworks/roofs.ts';
import { BARGE, LASTS, Show } from '../src/modules/fireworks/show.ts';
import { Sparks } from '../src/modules/fireworks/sparks.ts';

const STEP = 1 / 30;
const roof = (id: string) => ROOFS.find((one) => one.id === id)!;

/** Plays a whole show, and gives the seconds at which each burst opened. */
function play({ calm = false, share = 1, most = 4200, flies = false } = {}) {
  const sparks = new Sparks(most);
  // When each place in the list is free again, and how many sparks went out because another one took theirs.
  const until = new Float64Array(most);
  let lost = 0;
  let next = 0;
  const light = sparks.light.bind(sparks);
  const lit = vi.spyOn(sparks, 'light').mockImplementation((from, way, colour, strength, kind, late = 0, life = kind.life) => {
    if (until[next]! > sparks.time + 0.2) lost++;
    until[next] = sparks.time + late + life;
    next = (next + 1) % most;
    light(from, way, colour, strength, kind, late, life);
  });
  const opened: number[] = [];
  const at: Vector3[] = [];
  const through = vi.fn();
  const show = new Show(sparks, share, calm, 1, { opened: (where) => { opened.push(show.time); at.push(where.clone()); }, through });
  // Slowly across the bay from Marina Bay Sands, or standing up there.
  const watcher = { position: new Vector3(1052, 206, 370), velocity: flies ? new Vector3(-20, -3, -7) : new Vector3(), flies };
  for (let i = 0; !show.over && i < 90 / STEP; i++) {
    if (flies && watcher.position.y > 30) watcher.position.addScaledVector(watcher.velocity, STEP);
    show.update(STEP, watcher);
  }
  return { show, sparks, lit, opened, at, through, lost };
}

describe('the roofs', () => {
  it('have lamps along their edges, close to where one lands', () => {
    for (const { id, x, z, within, from } of ROOFS) {
      const lamps = EDGES[id]!;
      expect(lamps.length / 3, id).toBeGreaterThan(20);
      for (let i = 0; i < lamps.length; i += 3) {
        expect(Math.hypot(lamps[i]! - x, lamps[i + 2]! - z), id).toBeLessThanOrEqual(within + 5);
        expect(lamps[i + 1], id).toBeGreaterThanOrEqual(from);
      }
    }
  });

  it('count wherever the pin leads, and there no metres are left', () => {
    for (const roof of ROOFS) {
      const { flat } = TOPS[roof.id]!;
      expect(flat.length / 3, roof.id).toBeGreaterThan(20);
      for (let i = 0; i < flat.length; i += 3) {
        const position = new Vector3(flat[i], flat[i + 1], flat[i + 2]);
        expect(standsOn(roof, { position, mode: 'ground', carrier: null }), `${roof.id} at ${position.toArray()}`).toBe(true);
        expect(closest(roof, position, new Vector3()).distanceTo(position)).toBe(0);
      }
    }
  });

  it('count on the terraces of the Mandarin Oriental and on both shells of the Esplanade, not on the tower beside the Fullerton', () => {
    const on = (id: string, x: number, y: number, z: number): boolean => standsOn(roof(id), { position: new Vector3(x, y, z), mode: 'ground', carrier: null });
    expect(on('oriental', 821, 45, -395)).toBe(true);
    expect(on('oriental', 900, 17, -350)).toBe(false);
    expect(on('esplanade', 523, 38, -337)).toBe(true);
    expect(on('esplanade', 480, 36, -250)).toBe(true);
    expect(on('fullerton', 190, 162, 125)).toBe(false);
  });

  it('are pinned on their nearest side, with the way up in words from below', () => {
    const way = new Way();
    const sands = roof('sands');
    way.update(0, sands, new Vector3(1120, 200, 100));
    expect(way.goal.z).toBeLessThan(260);
    expect(way.words).toBeNull();
    way.update(0, sands, new Vector3(way.goal.x, 100, way.goal.z));
    expect(way.words).toBe('105 m up');
  });

  it('only count for an otter that stands up there', () => {
    const sands = roof('sands');
    const up = { position: new Vector3(1083, 203, 381), mode: 'ground', carrier: null } as Parameters<typeof standsOn>[1];
    expect(standsOn(sands, up)).toBe(true);
    expect(standsOn(sands, { ...up, mode: 'air' })).toBe(false);
    expect(standsOn(sands, { ...up, position: new Vector3(sands.x, 3, sands.z) })).toBe(false);
    expect(ROOFS.filter((one) => standsOn(one, up))).toEqual([sands]);
  });
});

describe('the show', () => {
  it('ends by itself, also for somebody who only looks', () => {
    const { show, opened, through } = play();
    expect(show.over).toBe(true);
    expect(show.time).toBeLessThan(LASTS + 10);
    expect(opened.length).toBeGreaterThan(50);
    expect(show.met).toBe(0);
    expect(through).not.toHaveBeenCalled();
  });

  it('opens some right on the way of whoever flies, over the bay', () => {
    const { show, at, through } = play({ flies: true });
    expect(show.met).toBeGreaterThan(3);
    expect(through).toHaveBeenCalledTimes(show.met);
    for (const { x, z } of at) expect(Math.hypot(x - BARGE.x, z - BARGE.z)).toBeLessThan(400);
  });

  it('never opens more than three in a second, on average, and fewer for whoever wants it calm', () => {
    const most = (times: number[]): number => Math.max(...times.map((from) => times.filter((t) => t >= from && t < from + 3).length)) / 3;
    const usual = play({ flies: true }).opened;
    expect(most(usual)).toBeLessThanOrEqual(3.4);
    const calm = play({ flies: true, calm: true }).opened;
    expect(calm.length).toBeLessThan(usual.length * 0.7);
  });

  it('has room for nearly every spark until it has burnt out', () => {
    for (const [most, share] of [[2400, 0.55], [4200, 1], [7000, 1.6]] as const) {
      const { lost, lit } = play({ most, share, flies: true });
      expect(lost / lit.mock.calls.length, `${most} sparks`).toBeLessThan(0.02);
    }
  });
});

describe('what a ride loads', () => {
  it('is one line for the Play window and nothing of the game', () => {
    const index = readFileSync(new URL('../src/modules/fireworks/index.ts', import.meta.url), 'utf8');
    const loaded = [...index.matchAll(/^import (?!type).*from '(.*)'/gm)].map(([, from]) => from);
    expect(loaded).toEqual(['../play/hub.ts', './keep.ts']);
  });
});
