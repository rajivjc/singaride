import { describe, expect, it } from 'vitest';
import type { Rider } from '../src/core/module.ts';
import { KINDS, type PathRow } from '../src/modules/traffic/catalogue.ts';
import { LIGHT } from '../src/modules/traffic/mesher.ts';
import { buildModels } from '../src/modules/traffic/models.ts';
import { pack } from '../src/modules/traffic/material.ts';
import { Network } from '../src/modules/traffic/network.ts';
import { Traffic, overlap } from '../src/modules/traffic/sim.ts';
import type { Tile } from '../src/world/tilefile.ts';

const DT = 1 / 60;
const TILE = { layer: 'traffic', tx: 117, ty: 116 };
/** A lane 200 m long that runs north, `x` metres into the tile. */
const lane = (id: number, more: Partial<PathRow> = {}): PathRow => ({
  id, p: [50, 0, -20, 50, 0, -120, 50, 0, -220], next: [], turn: '', road: 1, k: 0, n: 1, v: 12, w: 3.3, bus: 0, rank: 4, cross: [], stops: [], ...more,
});

function street(rows: PathRow[]): { net: Network; traffic: Traffic; rider: Rider } {
  const net = new Network();
  net.addLanes({ ...TILE, data: { paths: rows } } as unknown as Tile);
  const at = net.paths.get(1)!.place(150, 0, { x: 0, y: 0, z: 0, heading: 0 });
  const rider = { position: { x: at.x + 40, y: 0, z: at.z }, heading: 0, speed: 0 } as unknown as Rider;
  const traffic = new Traffic(net, 3);
  // Tests place their own vehicles.
  traffic.most = 0;
  traffic.update(DT, rider, 0);
  return { net, traffic, rider };
}

describe('traffic', () => {
  it('stops behind a bike that stands in the lane, and never touches it', () => {
    const { net, traffic, rider } = street([lane(1)]);
    const path = net.paths.get(1)!;
    const at = path.place(120, 0, { x: 0, y: 0, z: 0, heading: 0 });
    Object.assign(rider.position, { x: at.x, z: at.z });
    const v = traffic.add(path, 40, 0, 'saloon')!;
    expect(v).not.toBeNull();
    for (let t = 0; t < 20; t += DT) {
      traffic.update(DT, rider, t);
      expect(overlap({ x: at.x, z: at.z, heading: at.heading }, { length: 1.8, width: 0.6 }, v, 0)).toBe(false);
    }
    expect(v.speed).toBeLessThan(0.1);
    expect(v.s).toBeGreaterThan(97);
  });

  it('waits behind something huge for as long as it takes, and drives on once it has gone', () => {
    const { net, traffic, rider } = street([lane(1)]);
    const path = net.paths.get(1)!;
    const at = path.place(120, 4, { x: 0, y: 0, z: 0, heading: 0 });
    traffic.giant = { x: at.x, z: at.z, heading: at.heading, length: 30, width: 8.4, shut: () => true };
    const v = traffic.add(path, 40, 0, 'saloon')!;
    for (let t = 0; t < 60; t += DT) {
      traffic.update(DT, rider, t);
      expect(overlap(traffic.giant, traffic.giant, v, 0)).toBe(false);
    }
    expect(v.speed).toBeLessThan(0.1);
    expect(v.s).toBeGreaterThan(90);
    traffic.giant = null;
    for (let t = 0; t < 4; t += DT) traffic.update(DT, rider, t);
    expect(v.s).toBeGreaterThan(110);
  });

  it('pulls aside for a rider who comes the other way, but not into a parked car', () => {
    for (const parked of [false, true]) {
      const net = new Network();
      // Parked on the left, 100 to 140 m along.
      const cars = parked ? [100, 110, 120, 130, 140].map((s) => [47.9, 0, -20 - s, 0, 'saloon', 1]) : [];
      net.addLanes({ ...TILE, data: { paths: [lane(1, { w: 3.7 })], parked: cars } } as unknown as Tile);
      const path = net.paths.get(1)!;
      const at = path.place(120, 0, { x: 0, y: 0, z: 0, heading: 0 });
      const rider = { position: { x: at.x, y: 0, z: at.z }, heading: at.heading + Math.PI, speed: 0 } as unknown as Rider;
      const traffic = new Traffic(net, 3);
      traffic.most = 0;
      traffic.update(DT, rider, 0);
      const v = traffic.add(path, 60, 0, 'saloon')!;
      for (let t = 0; t < 20; t += DT) traffic.update(DT, rider, t);
      expect(v.speed).toBeLessThan(0.1);
      if (parked) expect(net.parkedNear(v.x, v.z, 30).some((p) => overlap(v, v, p, 0.1))).toBe(false);
      else expect(v.offset).toBeLessThan(-0.6);
    }
  });

  it('lets a rider through who keeps pushing against a car', () => {
    const { net, traffic, rider } = street([lane(1)]);
    const path = net.paths.get(1)!;
    const v = traffic.add(path, 60, 0, 'saloon')!;
    v.speed = 0;
    // The bike's wheel turns against the bumper, so it still has some speed.
    const at = path.place(60 + v.length / 2 + 1.4, v.offset, { x: 0, y: 0, z: 0, heading: 0 });
    Object.assign(rider, { heading: at.heading + Math.PI, speed: 0.4 });
    Object.assign(rider.position, { x: at.x, z: at.z });
    const inTheWay = (): number => [...traffic.blockers(at.x, at.z, 3)].length;
    for (let t = 0; t < 2; t += DT) traffic.update(DT, rider, t);
    expect(inTheWay()).toBe(1);
    for (let t = 2; t < 6; t += DT) traffic.update(DT, rider, t);
    expect(inTheWay()).toBe(0);
  });

  it('waits at a red light and goes on green', () => {
    const { net, traffic, rider } = street([
      lane(1, { next: [2] }),
      { ...lane(2, { turn: 'S', road: -1, next: [3] }), p: [50, 0, -220, 50, 0, -235] },
      { ...lane(3, { road: 2 }), p: [50, 0, -235, 50, 0, -255] },
    ]);
    let light: 'red' | 'green' = 'red';
    net.light = (path) => (path.id === 1 ? light : null);
    const v = traffic.add(net.paths.get(1)!, 60, 0, 'taxi')!;
    for (let t = 0; t < 25; t += DT) traffic.update(DT, rider, t);
    expect(v.path.id).toBe(1);
    expect(v.s + v.length / 2).toBeLessThan(200);
    expect(v.s).toBeGreaterThan(190);
    light = 'green';
    for (let t = 25; t < 30; t += DT) traffic.update(DT, rider, t);
    expect(traffic.vehicles.includes(v) && v.path.id === 1).toBe(false);
  });

  it('stops for people on a crossing', () => {
    const { net, traffic, rider } = street([lane(1)]);
    const path = net.paths.get(1)!;
    const at = path.place(110, 0.5, { x: 0, y: 0, z: 0, heading: 0 });
    traffic.walkers = () => [at];
    const v = traffic.add(path, 40, 0, 'van')!;
    for (let t = 0; t < 12; t += DT) traffic.update(DT, rider, t);
    expect(v.speed).toBeLessThan(0.2);
    expect(v.s + v.length / 2).toBeLessThan(109.5);
  });

  it('turns only as it rolls, even when it stops while moving over', () => {
    const { net, traffic, rider } = street([lane(1)]);
    const v = traffic.add(net.paths.get(1)!, 120, 0, 'bus')!;
    rider.position.x -= 28;
    v.offset = 1.5;
    let heading = v.heading;
    for (let t = 0; t < 6; t += DT) {
      if (Math.abs(t - 1) < DT / 2) v.speed = 0;
      traffic.update(DT, rider, t);
      if (t > 0) expect(Math.abs(v.heading - heading)).toBeLessThan(0.002 + v.speed * DT * 0.2);
      heading = v.heading;
    }
  });

  it('keeps every vehicle state small enough for a 32-bit float', () => {
    const most = pack({ rolled: 0.9999, steer: 1, brake: true, left: true, right: true, free: true, awake: true, picture: 63 });
    expect(Math.fround(most)).toBe(most);
    expect(most).toBeLessThan(2 ** 24);
  });

  it('has wheels inside every body', () => {
    for (const k of Object.values(KINDS)) expect(k.front + k.rear).toBeLessThan(k.length);
  });

  it('gives every vehicle its own indicators on each side, and no broken points', () => {
    for (const [name, levels] of Object.entries(buildModels())) {
      for (const [detail, g] of Object.entries(levels)) {
        const [at, surf, normal] = [g.getAttribute('position'), g.getAttribute('surf'), g.getAttribute('normal')];
        for (let i = 0; i < at.count; i++) {
          const light = surf.getW(i);
          if (light === LIGHT.left) expect(at.getX(i), `${name} ${detail}`).toBeLessThan(0);
          if (light === LIGHT.right) expect(at.getX(i), `${name} ${detail}`).toBeGreaterThan(0);
          expect(Number.isFinite(at.getX(i) + at.getY(i) + at.getZ(i) + normal.getX(i) + normal.getY(i) + normal.getZ(i)), `${name} ${detail}`).toBe(true);
        }
      }
    }
  });
});
