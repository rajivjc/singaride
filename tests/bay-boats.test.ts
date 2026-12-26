import { readdirSync, readFileSync } from 'node:fs';
import { Matrix4, PerspectiveCamera, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { BERTHS, crafts, MOORED, route, ROUTES, trips } from '../src/modules/river/bay.ts';
import { Fleet } from '../src/modules/river/fleet.ts';
import { createRiverMaterial } from '../src/modules/river/material.ts';
import { GroundIndex } from '../src/world/ground.ts';
import { tileOrigin, worldToTile } from '../src/world/grid.ts';
import { unpackTile } from '../src/world/tilefile.ts';

/** The highest a boat reaches over the ground's zero. Whatever starts above it is a bridge to look under. */
const MAST = 5;
const LAYERS = 'public/tiles/';

const ground = new GroundIndex();
const walls: [number, number, number, number][] = [];
const [from, to] = [worldToTile(300, 800), worldToTile(1850, -300)];
/** The creek at Changi Point, where only moored boats lie. */
const CREEK = ['175_162', '176_161', '176_162'];
const mapped = new Set<string>();
for (const layer of readdirSync(LAYERS)) {
  for (const file of readdirSync(LAYERS + layer)) {
    const [tx, ty] = file.replace('.tile', '').split('_').map(Number) as [number, number];
    const creek = CREEK.includes(`${tx}_${ty}`);
    if (!creek && !(tx >= from.tx && tx <= to.tx && ty >= from.ty && ty <= to.ty)) continue;
    const tile = await unpackTile(new Uint8Array(readFileSync(`${LAYERS}${layer}/${file}`)).buffer);
    if (tile.ground || tile.decks?.length) ground.add(tile);
    if (layer === 'ground') mapped.add(`${tx}_${ty}`);
    if (creek) continue;
    const o = tileOrigin(tx, ty);
    const w = tile.blockers?.walls ?? [];
    for (let i = 0; i < w.length; i += 6) if (w[i + 4]! < MAST) walls.push([w[i]! + o.x, w[i + 1]! + o.z, w[i + 2]! + o.x, w[i + 3]! + o.z]);
  }
}

const toWall = (x: number, z: number): number => Math.min(...walls.map(([a, b, c, d]) => {
  const [u, v] = [c - a, d - b];
  const t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1)));
  return Math.hypot(a + u * t - x, b + v * t - z);
}));
const open = (x: number, z: number): boolean => {
  const top = ground.groundAt(x, z, 100);
  return top?.surface.name === 'water' && !top.deck;
};
const spots = (name: string, step: number): { x: number; z: number }[] => {
  const line = route(name);
  return line.getSpacedPoints(Math.round(line.getLength() / step));
};

test('the map around the bay is loaded', () => {
  expect(walls.length).toBeGreaterThan(1000);
  expect(open(560, 100)).toBe(true);
  expect(open(380, 100)).toBe(false);
});

test.each(Object.keys(ROUTES))('boats on the %s route keep 12 m from shores, jetties and bridges', (name) => {
  const close: string[] = [];
  for (const { x, z } of spots(name, 6)) {
    const around = Array.from({ length: 12 }, (_, i) => (i / 6) * Math.PI);
    if (!around.every((a) => open(x + Math.cos(a) * 12, z + Math.sin(a) * 12)) || toWall(x, z) < 12) close.push(`${x.toFixed()}, ${z.toFixed()}`);
  }
  expect(close).toEqual([]);
});

test('routes never come within 25 m of each other', () => {
  const lines = Object.keys(ROUTES).map((name) => ({ name, points: spots(name, 5) }));
  const close = lines.flatMap((a, i) => lines.slice(i + 1).filter((b) =>
    a.points.some((p) => b.points.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 25))).map((b) => `${a.name} and ${b.name}`));
  expect(close).toEqual([]);
});

test('boats that share a route go at one speed and start apart', () => {
  const all = trips().filter((t) => t.speed);
  const lengths = new Map(all.map((t) => [t.route, t.route.getLength()]));
  for (const a of all) for (const b of all) {
    if (a === b || lengths.get(a.route) !== lengths.get(b.route)) continue;
    expect(a.speed).toBe(b.speed);
    const gap = Math.abs(a.start - b.start) * lengths.get(a.route)!;
    expect(Math.hypot(gap, (a.aside ?? 0) - (b.aside ?? 0))).toBeGreaterThan(3);
  }
});

test('boats tied up touch nothing', () => {
  const all = crafts();
  for (const [name, x, z, degrees] of MOORED) {
    const tile = worldToTile(x, z);
    // Changi's ground comes with a later map build. Until then there is nothing there to touch.
    if (!mapped.has(`${tile.tx}_${tile.ty}`)) continue;
    const { length, beam } = all[name]!;
    const a = (degrees * Math.PI) / 180;
    for (const u of [-0.5, -0.25, 0, 0.25, 0.5]) for (const v of [-0.5, 0.5]) {
      const [p, q] = [u * length, v * beam];
      const at = [x + Math.cos(a) * p - Math.sin(a) * q, z + Math.sin(a) * p + Math.cos(a) * q] as const;
      expect(open(...at), `${name} at ${at}`).toBe(true);
    }
  }
});

test('dragon boat blades enter in front as a stroke starts, and pull back under water', () => {
  const { place } = crafts().dragon!.stroke!;
  const at = (stroke: number): { x: number; y: number } => new Vector3().setFromMatrixPosition(place(stroke * Math.PI * 2, new Matrix4()));
  expect(at(0).x).toBeGreaterThan(at(0.5).x);
  expect(at(0.25).y).toBeLessThan(at(0.75).y);
});

test('from far away the whole fleet is two cheap draws', () => {
  for (const [name, { full, plain }] of Object.entries(crafts())) {
    expect(full.triangles, name).toBeLessThan(9000);
    expect(plain.triangles, name).toBeLessThan(700);
  }
  const fleet = new Fleet(createRiverMaterial(), crafts(), trips(), BERTHS);
  const camera = new PerspectiveCamera();
  camera.position.set(-300, 60, 100);
  camera.lookAt(600, 0, 100);
  fleet.update(0.02, camera);
  const shown = fleet.group.children.filter((o) => o.visible);
  expect(shown.length).toBe(2);

  const [first] = fleet.moving;
  const before = { ...first! };
  fleet.update(1, camera);
  expect(fleet.moving[0]).toBe(first);
  expect(Math.hypot(first!.x - before.x, first!.z - before.z)).toBeCloseTo(before.speed, 1);
  for (const b of fleet.moving) expect(b.strokes > 0, b.kind).toBe(/dragon|kayak/.test(b.kind));
  expect(fleet.moving.every((b) => b.speed > 0)).toBe(true);
});
