import { readFile } from 'node:fs/promises';
import { Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import type { Blocker, GroundHit } from '../src/core/module.ts';
import { Flight } from '../src/modules/animals/flight.ts';
import { CAT_HOLDS, FourPoser, fourMotion, OTTER_HOLDS } from '../src/modules/animals/fourlegs.ts';
import { chance, homesIn, PLACED_HOMES, type Home } from '../src/modules/animals/homes.ts';
import { Life, wake } from '../src/modules/animals/life.ts';
import { Perch } from '../src/modules/animals/perch.ts';
import { KINDS, MOST_BONES, RIGS, type Kind } from '../src/modules/animals/rigs.ts';
import { SOUNDS, type Scene, type SoundKind } from '../src/modules/animals/scene.ts';
import { shore, WATER, type Ground } from '../src/modules/animals/spots.ts';
import { birdMotion, BirdPoser, type BirdKind } from '../src/modules/animals/twolegs.ts';
import { unpackModel } from '../src/modules/bike/modelfile.ts';
import type { Tile } from '../src/world/tilefile.ts';

const GROUND = 3;
/** Paving everywhere, with water north of z = -20 and a wall along x = 6. */
const wall: Blocker = { kind: 'wall', ax: 6, az: -15, bx: 6, bz: 60, bottom: 3, top: 8 };
const world: Ground = {
  groundAt: (_x, z): GroundHit => ({ height: z < -20 ? WATER : GROUND, surface: { name: z < -20 ? 'water' : 'plaza' } as GroundHit['surface'], nx: 0, ny: 1, nz: 0, deck: false }),
  blockersNear: (x, z, r) => (Math.abs(x - 6) < r && z > -15 - r ? [wall] : []),
  status: () => 'ready',
};
function stage(): Scene & { heard: SoundKind[]; splashes: number } {
  const scene = {
    world, now: 0, heard: [] as SoundKind[], splashes: 0,
    rider: { x: 0, y: GROUND, z: 40, speed: 0, fx: 0, fz: -1, still: 0, rang: false },
    say: (kind: SoundKind) => void scene.heard.push(kind),
    splash: () => void scene.splashes++,
  };
  return scene;
}
const home = (kind: Kind, count: number, z = 0, seed = 0.4): Home => ({ id: kind, kind, x: 0, z, count, reach: 10, seed });
function play(scene: Scene, thing: { update(dt: number, scene: Scene): void }, seconds: number, each?: () => void): void {
  for (let i = 0; i < seconds * 60; i++) {
    scene.now += 1 / 60;
    scene.rider.x += (scene.rider.fx * scene.rider.speed) / 60;
    scene.rider.z += (scene.rider.fz * scene.rider.speed) / 60;
    scene.rider.still = scene.rider.speed < 0.15 ? scene.rider.still + 1 / 60 : 0;
    thing.update(1 / 60, scene);
    scene.rider.rang = false;
    each?.();
  }
}

describe('the bodies', () => {
  it('fit in the table on the graphics card, with parents first', () => {
    for (const k of KINDS) {
      expect(RIGS[k].length).toBeLessThanOrEqual(MOST_BONES);
      RIGS[k].forEach((b, i) => expect(b.parent).toBeLessThan(i));
    }
  });

  it('are all in the model file, in three sizes', async () => {
    const parts = await unpackModel(new Uint8Array(await readFile('src/modules/animals/animals.model')));
    for (const k of KINDS) {
      const sizes = [parts.get(k)!.full, parts.get(k)!.mid, parts.get(`${k}-far`)!.full].map((g) => g.index!.count / 3);
      expect(sizes[0]).toBeGreaterThan(sizes[1]!);
      expect(sizes[1]).toBeGreaterThan(sizes[2]!);
      expect(sizes[2]).toBeLessThan(900);
    }
  });

  it('never come apart, whatever they do', () => {
    const out = new Float32Array(MOST_BONES * 12);
    for (const kind of ['cat', 'otter'] as const) {
      const poser = new FourPoser(kind);
      for (const hold of Object.values(kind === 'cat' ? CAT_HOLDS : OTTER_HOLDS)) {
        for (let i = 0; i < 12; i++) {
          poser.pose({ ...fourMotion(1, 2, 3, 0.4, 1, hold), gait: i % 2, haste: (i % 3) / 2, step: i / 12, wash: (i % 4) / 3, lookYaw: 1.2, time: i }, out, 0);
          expect(out.every((v) => Number.isFinite(v) && Math.abs(v) < 9)).toBe(true);
        }
      }
    }
    for (const kind of ['mynah', 'pigeon', 'egret'] as BirdKind[]) {
      const poser = new BirdPoser(kind);
      for (let i = 0; i < 24; i++) {
        poser.pose({ ...birdMotion(1, 2, 3, 0.4, 1), open: (i % 5) / 4, tuck: (i % 3) / 2, beat: i / 8, step: i / 7, gait: i % 2, thrust: 0.05, nod: 2, crouch: 0.03 }, out, 0);
        expect(out.every((v) => Number.isFinite(v) && Math.abs(v) < 9)).toBe(true);
      }
    }
  });
});

describe('homes', () => {
  const tile = {
    layer: 'ground', tx: 114, ty: 117,
    data: { lines: [{ kind: 'footpath', class: 'x', points: Array.from({ length: 60 }, (_, i) => [i * 12, 0, (i % 7) * 9]).flat() }, { kind: 'road', class: 'x', points: [0, 0, 0, 200, 0, 200] }] },
  } as unknown as Tile;

  it('are the same on every ride', () => {
    expect(homesIn(tile).length).toBeGreaterThan(0);
    expect(homesIn(tile)).toEqual(homesIn(tile));
    expect(chance(1, 2)).toBe(chance(1, 2));
  });
  it('have names of their own', () => {
    const ids = [...PLACED_HOMES, ...homesIn(tile)].map((h) => h.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
  it('wake as the rider comes and are forgotten behind them', () => {
    const scene = stage();
    const life = new Life({ pick: (o) => o.high });
    const near = PLACED_HOMES.find((h) => h.kind === 'pigeon')!;
    Object.assign(scene.rider, { x: near.x, z: near.z + 40 });
    const flat = { ...world, groundAt: (x: number, z: number, y: number) => ({ ...world.groundAt(x, z, y)!, height: GROUND, surface: { name: 'plaza' } as GroundHit['surface'] }), blockersNear: () => [] };
    scene.world = flat;
    play(scene, life, 3);
    expect(life.groups.length).toBeGreaterThan(0);
    scene.rider.x += 5000;
    play(scene, life, 1);
    expect(life.groups).toHaveLength(0);
  });
});

describe('a path through the air', () => {
  it('starts and ends where it should, and slows down to land', () => {
    const f = new Flight([{ x: 0, y: 0, z: 0 }, { x: 5, y: 4, z: 0 }, { x: 15, y: 4, z: 6 }, { x: 20, y: 0, z: 0 }], { cruise: 9, push: 9, touch: 1, brake: 5 });
    let top = 0;
    let t = 0;
    while (!f.step(1 / 60) && t < 20) {
      top = Math.max(top, f.speed);
      t += 1 / 60;
    }
    expect(f.at).toEqual({ x: 20, y: 0, z: 0 });
    expect(top).toBeGreaterThan(7);
    expect(f.speed).toBeLessThan(1.6);
  });
});

describe('pigeons', () => {
  it('feed in peace, scatter from a fast bike and land again', () => {
    const scene = stage();
    const flock = wake(home('pigeon', 10), world)!;
    play(scene, flock, 5);
    expect(flock.members.every((b) => b.y === GROUND)).toBe(true);
    scene.rider.speed = 6;
    let flying = 0;
    play(scene, flock, 8, () => (flying = Math.max(flying, flock.members.filter((b) => b.y > GROUND + 0.5).length)));
    expect(flying).toBeGreaterThan(6);
    expect(scene.heard).toContain('wings-flock');
    play(scene, flock, 25);
    expect(flock.members.every((b) => Math.abs(b.y - GROUND) < 0.05)).toBe(true);
  });
  it('mind the bell', () => {
    const scene = stage();
    scene.rider.z = 9;
    const flock = wake(home('pigeon', 6), world)!;
    scene.rider.rang = true;
    play(scene, flock, 1.5);
    expect(flock.members.some((b) => b.y > GROUND + 0.5)).toBe(true);
  });
});

describe('mynahs on the ground', () => {
  it('quarrel in front of an audience', () => {
    const scene = stage();
    scene.rider.z = 12;
    play(scene, wake(home('mynah', 3), world)!, 90);
    expect(scene.heard).toContain('myna-call');
  });
});

describe('cats', () => {
  /** The first home whose cat is friendly enough. */
  const cat = (seed: number) => wake({ ...home('cat', 1, 0, seed), x: 4 }, world)!;

  it('sit by a wall and get out of the way of a bike', () => {
    const scene = stage();
    const c = cat(0.4);
    const at = { ...c.members[0]! };
    expect(Math.abs(at.x - 6)).toBeLessThan(1.2);
    Object.assign(scene.rider, { x: at.x, z: at.z + 12, speed: 5 });
    let least = 9;
    play(scene, c, 4, () => (least = Math.min(least, Math.hypot(c.members[0]!.x - scene.rider.x, c.members[0]!.z - scene.rider.z))));
    expect(least).toBeGreaterThan(0.4);
  });
  it('come over to a rider who stops, meow and purr, and go home when they leave', () => {
    let friendly = 0;
    for (let i = 0; i < 8; i++) {
      const scene = stage();
      const c = cat(i / 8);
      const { x, z } = c.members[0]!;
      Object.assign(scene.rider, { x: x - 4, z: z + 3 });
      play(scene, c, 16);
      const [m] = c.members;
      const d = Math.hypot(m!.x - scene.rider.x, m!.z - scene.rider.z);
      if (!scene.heard.includes('cat-purr')) continue;
      friendly++;
      expect(scene.heard).toContain('cat-meow');
      expect(d).toBeLessThan(3.8);
      scene.rider.speed = 4;
      play(scene, c, 25);
      expect(Math.hypot(m!.x - 6, 0)).toBeLessThan(1.6);
    }
    expect(friendly).toBeGreaterThan(2);
  });
});

describe('otters', () => {
  it('run to the water, dive in one by one and swim', () => {
    const scene = stage();
    const at = shore(world, 0, -18, 10, 0.2)!;
    expect(at.dz).toBeCloseTo(-1);
    const family = wake(home('otter', 5, -18), world)!;
    scene.rider.z = 5;
    play(scene, family, 5);
    expect(family.members.every((o) => o.y >= GROUND - 0.01)).toBe(true);
    scene.rider.speed = 6;
    play(scene, family, 3);
    scene.rider.speed = 0;
    play(scene, family, 5);
    expect(scene.splashes).toBeGreaterThanOrEqual(5);
    expect(scene.heard).toContain('splash');
    expect(family.members.every((o) => o.z < -20 && o.y < WATER)).toBe(true);
  });
  it('are back on land once nobody can see them', () => {
    const scene = stage();
    const family = wake(home('otter', 5, -18), world)!;
    scene.rider.z = -8;
    scene.rider.rang = true;
    play(scene, family, 8);
    expect(family.members.every((o) => o.y < WATER)).toBe(true);
    scene.rider.z = 80;
    play(scene, family, 14);
    expect(family.members.every((o) => o.y >= GROUND - 0.01)).toBe(true);
  });
});

describe('an egret', () => {
  it('flies off over the water and comes back', () => {
    const scene = stage();
    const e = wake(home('egret', 1, -18), world)!;
    const [b] = e.members;
    const start = { x: b!.x, z: b!.z };
    scene.rider.z = -10;
    scene.rider.rang = true;
    let out = 0;
    play(scene, e, 12, () => (out = Math.min(out, b!.z)));
    expect(out).toBeLessThan(-40);
    scene.rider.z = 60;
    play(scene, e, 60);
    expect(Math.hypot(b!.x - start.x, b!.z - start.z)).toBeLessThan(3);
    expect(b!.y).toBeCloseTo(GROUND);
  });
});

describe('the mynah on the handlebar', () => {
  function ride() {
    const scene = stage();
    const steering = new Object3D();
    steering.position.set(0, GROUND + 0.95, 39.5);
    const perch = new Perch(0.37);
    const cat = { near: false };
    return { scene, perch, steering, cat, on: { update: (dt: number, s: Scene) => perch.update(dt, s, steering, cat.near) } };
  }
  it('comes a few seconds after the bike stops and lands on the bar', () => {
    const { scene, perch, steering, on } = ride();
    play(scene, on, 3);
    expect(perch.here).toBe(false);
    play(scene, on, 6);
    expect(perch.mood).toBe('perched');
    expect(perch.bird.x - steering.position.x).toBeCloseTo(0.112, 1);
    expect(perch.bird.y - steering.position.y).toBeCloseTo(0.16, 1);
    // It looks back at the rider, who faces north.
    expect(Math.cos(perch.bird.yaw)).toBeLessThan(-0.6);
    play(scene, on, 25);
    expect(scene.heard).toContain('myna-chirp');
  });
  it('leaves when the bike rides off, the bell rings or a cat comes, and stays away for a while', () => {
    for (const go of ['speed', 'bell', 'cat'] as const) {
      const { scene, perch, on, cat } = ride();
      play(scene, on, 9);
      expect(perch.mood).toBe('perched');
      if (go === 'speed') scene.rider.speed = 4;
      else if (go === 'bell') scene.rider.rang = true;
      else cat.near = true;
      play(scene, on, 0.2);
      expect(perch.mood).toBe('leaving');
      scene.rider.speed = 0;
      play(scene, on, 15);
      expect(perch.here).toBe(false);
    }
  });
});

it('only names sounds that are on the list', () => {
  expect(new Set(SOUNDS).size).toBe(SOUNDS.length);
});
