import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SOUNDS, type SoundKind } from '../src/modules/animals/scene.ts';
import { playAnimals } from '../src/modules/sound/animals.ts';
import { Birds, SPECIES } from '../src/modules/sound/birds.ts';
import { BEAT, Crossings, beeps } from '../src/modules/sound/crossings.ts';
import { Drums } from '../src/modules/sound/drums.ts';
import { hasEngine } from '../src/modules/sound/engines.ts';
import files from '../src/modules/sound/files.json' with { type: 'json' };
import { Places, toSegment, type Around } from '../src/modules/sound/places.ts';
import { CALLS, fade, type Player } from '../src/modules/sound/player.ts';
import { CYCLE, walkLight } from '../src/modules/street/catalogue.ts';
import type { World } from '../src/core/module.ts';
import { unpackTile, type Tile } from '../src/world/tilefile.ts';
import { SURFACES } from '../src/world/surfaces.ts';
import { cicadas } from '../tools/sound/city.ts';
import { loopFrom, seconds } from '../tools/sound/dsp.ts';

const ground = (isWater: (x: number, z: number) => boolean): Pick<World, 'groundAt'> => ({
  groundAt: (x, z) => ({ height: 1, surface: SURFACES.find((s) => s.name === (isWater(x, z) ? 'water' : 'road'))!, nx: 0, ny: 1, nz: 0, deck: false }),
});
const tile = (layer: string, rest: Partial<Tile>): Tile => ({ layer, tx: 117, ty: 117, ...rest });
const quiet: Around = { green: 0, road: 0, water: null, trees: [], eateries: [], crossings: [], fountain: null };

describe('places', () => {
  it('measures the distance to a road from its side and past its end', () => {
    expect(toSegment(5, 3, 0, 0, 10, 0)).toBe(3);
    expect(toSegment(13, 4, 0, 0, 10, 0)).toBe(5);
  });

  it('hears trees, roads, shops and crossings, and forgets them with their tile', () => {
    const places = new Places([]);
    // Tile 117_117 starts at x 0, z -256.
    places.add(tile('trees', { instances: [
      { model: 'rain-tree', transform: new Float32Array([20, 3, 200, 0, 1, 30, 3, 200, 0, 1]) },
      { model: 'shrub', transform: new Float32Array([20, 3, 201, 0, 1]) },
    ] }));
    places.add(tile('ground', { data: { lines: [
      { kind: 'road', class: 'primary', level: 0, points: [0, 3, 190, 100, 3, 190] },
      { kind: 'road', class: 'motorway', level: -1, points: [0, 3, 200, 100, 3, 200] },
    ] } }));
    places.add(tile('shopfronts', { data: { shops: [[22, 3, 205, 'kopitiam', 'open'], [22, 3, 206, 'books', 'open']] } }));
    places.add(tile('street', { data: { signals: [[25, 3, 195, 0, 'walk', 0.5, 1], [25, 3, 195, 0, 'car', 0.5, 1]] } }));
    const here = places.around(20, 3, -56, ground(() => false));
    expect(here.trees).toHaveLength(2);
    expect(here.green).toBeGreaterThan(0.2);
    // The tunnel is louder and nearer, but underground.
    expect(here.road).toBeCloseTo(0.85 * (1 - 10 / 90) ** 1.5);
    expect(here.eateries.map((s) => s.open)).toEqual([true]);
    expect(here.crossings).toHaveLength(1);
    for (const layer of ['trees', 'ground', 'shopfronts', 'street']) places.remove(layer, 117, 117);
    expect(places.around(20, 3, -56, ground(() => false))).toEqual({ ...quiet });
  });

  it('finds which way the water is', () => {
    const { water } = new Places([]).around(0, 1, 0, ground((x) => x > 10));
    expect(water!.x).toBeGreaterThan(10);
    expect(Math.abs(water!.z)).toBeLessThan(1);
    expect(water!.away).toBe(15);
  });

  it('reads the tiles that the app uses', async () => {
    const places = new Places([]);
    for (const layer of ['trees', 'ground', 'street']) {
      const file = readFileSync(`public/tiles/${layer}/117_117.tile`);
      places.add(await unpackTile(new Uint8Array(file).buffer));
    }
    const here = places.around(128, 3, -128, ground(() => false));
    expect(here.trees.length).toBeGreaterThan(5);
    expect(here.road).toBeGreaterThan(0);
  });
});

describe('birds', () => {
  it('sing often in a park, rarely by a bare road, and never without trees', () => {
    const count = (around: Around): number => {
      let seed = 1;
      const birds = new Birds(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
      let calls = 0;
      for (let i = 0; i < 600 * 10; i++) birds.update(0.1, { x: 0, y: 1, z: 0 }, around, { call: () => { calls++; } });
      return calls;
    };
    const trees = Array.from({ length: 30 }, (_, i) => ({ x: 10 + i * 2, y: 10, z: i }));
    const park = count({ ...quiet, trees, green: 1 });
    const road = count({ ...quiet, trees, road: 1 });
    expect(park).toBeGreaterThan(90);
    // More often than this is tiring.
    expect(park).toBeLessThan(180);
    expect(road).toBeLessThan(park / 2);
    expect(road).toBeGreaterThan(8);
    expect(count(quiet)).toBe(0);
  });

  it('have a recording for every kind', () => {
    for (const s of SPECIES) expect(CALLS.some((c) => c.startsWith(s.calls)), s.calls).toBe(true);
    for (const name of Object.keys(files.birds)) expect(statSync(`public/sound/birds/${name}.mp3`).size, name).toBeGreaterThan(1000);
  });
});

describe('animals', () => {
  const ear = { x: 0, y: 1, z: 0 };
  const played = (list: { kind: SoundKind; x: number; y: number; z: number }[]): string[] => {
    const names: string[] = [];
    playAnimals(list, ear, { call: (name) => { names.push(name); } }, () => 0.999);
    return names;
  };

  it('each have a sound, and distant ones are left out', () => {
    for (const kind of SOUNDS) expect(played([{ kind, x: 1, y: 1, z: 0 }]), kind).toHaveLength(1);
    expect(played([{ kind: 'cat-purr', x: 30, y: 1, z: 0 }])).toEqual([]);
  });

  it('are heard nearest first when many act at once', () => {
    const list = Array.from({ length: 9 }, (_, i) => ({ kind: (i === 8 ? 'splash' : 'otter-squeak') as SoundKind, x: 20 - i, y: 1, z: 0 }));
    const names = played(list);
    expect(names).toHaveLength(4);
    expect(names[0]).toMatch(/^splash/);
  });

  it('let a myna that can be seen call instead of a tree', () => {
    const calls: { name: string; x: number }[] = [];
    let seed = 1;
    const birds = new Birds(() => (seed = (seed * 16807) % 2147483647) / 2147483647);
    const around = { ...quiet, trees: [{ x: 40, y: 10, z: 0 }] };
    for (let i = 0; i < 3000; i++) birds.update(0.1, ear, around, { call: (name, at) => { calls.push({ name, x: at.x }); } }, [{ x: -12, y: 0, z: 0 }]);
    const mynas = calls.filter((c) => c.name.startsWith('myna-'));
    expect(mynas.length).toBeGreaterThan(5);
    expect(mynas.every((c) => c.x === -12)).toBe(true);
  });
});

describe('boats', () => {
  it('with a drummer keep the beat, and paddled ones have no engine', () => {
    const boat = (kind: string) => ({ kind, x: 20, y: 1, z: 0, speed: 3, strokes: 0.4 });
    const dragon = boat('dragon');
    const beats: number[] = [];
    const drums = new Drums();
    for (let i = 0; i < 1000; i++) {
      dragon.strokes += 0.0095;
      drums.update({ x: 0, y: 1, z: 0 }, [dragon, boat('bumboat')], { call: () => { beats.push(dragon.strokes % 1); } });
    }
    expect(beats).toHaveLength(9);
    expect(Math.max(...beats)).toBeLessThan(0.01);
    expect(['bumboat', 'cruiser', 'launch', 'sweeper', 'dragon', 'red-kayak'].filter((k) => hasEngine(boat(k)))).toEqual(['bumboat', 'cruiser', 'launch', 'sweeper']);
  });
});

describe('crossings', () => {
  it('beep quickly on green and slowly on red, without gaps or doubles', () => {
    const start = [0.1, 0.2, 0.3, 0.4, 0.5].find((s) => beeps({ start: s }))!;
    const context = { currentTime: 0 };
    const booked: { name: string; when: number }[] = [];
    const player = { context, call: (name: string, _at: unknown, { when }: { when: number }) => booked.push({ name, when }) } as unknown as Player;
    const crossings = new Crossings();
    const around: Around = { ...quiet, crossings: [{ x: 1, y: 0, z: 1, start, street: 0, away: 10 }] };
    // Uneven frames, one of them long.
    for (let i = 0; context.currentTime < CYCLE; i++) {
      crossings.update(around, context.currentTime, player);
      context.currentTime += i % 50 === 0 ? 0.15 : 0.016;
    }
    for (let i = 1; i < booked.length; i++) {
      const { when } = booked[i - 1]!;
      expect(booked[i]!.when - when).toBeCloseTo(BEAT[walkLight(start, 0, when)], 5);
      expect(booked[i]!.name).toBe(walkLight(start, 0, booked[i]!.when) === 'wait' ? 'crossing-wait' : 'crossing-walk');
    }
  });
});

describe('files', () => {
  it('fade to nothing at their reach', () => {
    expect(fade(3, 50)).toBeGreaterThan(0.98);
    expect(fade(20, 50)).toBeGreaterThan(fade(35, 50));
    expect(fade(50, 50)).toBe(0);
  });

  it('are all there, and small', () => {
    const names = [...Object.keys(files.loops), 'short'];
    const total = names.reduce((sum, n) => sum + statSync(`public/sound/${n}.mp3`).size, 0);
    expect(total).toBeLessThan(1.2e6);
  });

  it('repeat without a click', () => {
    const x = cicadas();
    const steps = Array.from({ length: 4000 }, (_, i) => Math.abs(x[i + 1]! - x[i]!));
    expect(Math.abs(x[0]! - x.at(-1)!)).toBeLessThanOrEqual(Math.max(...steps) * 1.5);

    const tone = seconds(6).map((_, i) => Math.sin(i / 9));
    const loop = loopFrom(tone, 2, 3, 1);
    expect(Math.abs(loop[0]! - loop.at(-1)!)).toBeLessThan(0.2);
  });
});
