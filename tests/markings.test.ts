import { expect, test } from 'vitest';
import { tileOrigin } from '../src/world/grid.ts';
import { surfaceId } from '../src/world/surfaces.ts';
import type { Tile } from '../src/world/tilefile.ts';
import { KerbPaint, isYellow } from '../tools/markings/kerb-paint.ts';
import { airportLines } from '../tools/markings/airport.ts';
import { KerbLayer } from '../tools/markings/kerbs.ts';
import { Tracks, findLanes } from '../tools/markings/lanes.ts';
import { Path } from '../tools/markings/line.ts';
import { Painter } from '../tools/markings/paint.ts';
import { GROUND, Roads, sizeOf, type Laid, type Point } from '../tools/markings/road.ts';
import { Sheet } from '../tools/markings/sheet.ts';
import type { Survey } from '../tools/markings/survey.ts';

const TUNNEL = 8;
const { x: X, z: Z } = tileOrigin(0, 0);
const at = (x: number, z: number): Point => [X + x, Z + z];

type Slab = [x0: number, z0: number, x1: number, z1: number, west: number, east: number];

/** One tile of grass with rectangles of road, each with its height at the west and east ends. */
function roadsWith(slabs: Slab[], stones: Slab[] = []): Roads {
  const surface = new Uint8Array(256 * 256).fill(surfaceId('grass'));
  const mesh = (material: string, pieces: Slab[]) => ({
    material,
    position: Float32Array.from(pieces.flatMap(([x0, z0, x1, z1, west, east]) => [x0, west, z0, x0, west, z1, x1, east, z1, x1, east, z0])),
    index: Uint16Array.from(pieces.flatMap((_, k) => [0, 1, 2, 0, 2, 3].map((i) => k * 4 + i))),
  });
  for (const [x0, z0, x1, z1, west] of slabs) {
    if (west !== 3) continue;
    for (let z = z0; z < z1; z++) surface.fill(surfaceId('road'), z * 256 + x0, z * 256 + x1);
  }
  const roads = new Roads();
  roads.add({
    layer: 'ground', tx: 0, ty: 0, ground: { height: new Float32Array(65 * 65).fill(3), surface },
    meshes: [mesh('road', slabs), mesh('kerb', stones)],
  } as Tile);
  return roads;
}

const size = (laid: Laid[]): number => laid.reduce((s, l) => s + sizeOf(l.corners.map(([x, , z]) => [x, z])), 0);
const box = (x0: number, z0: number, x1: number, z1: number): Point[] => [at(x0, z0), at(x1, z0), at(x1, z1), at(x0, z1)];

function painted(roads: Roads, survey: Partial<Survey>): Sheet {
  const sheet = new Sheet('road-paint', 1 / 1024);
  const whole = { lines: [], arrows: [], words: [], crossings: [], ...survey };
  new Painter(roads, new Tracks(findLanes(whole.lines)), sheet).paint(whole);
  return sheet;
}

test('paint is cut off at the edge of the road and stays whole on it', () => {
  const roads = roadsWith([[20, 100, 200, 110, 3, 3]]);
  const on = roads.lay(box(50, 104, 60, 105), GROUND);
  expect(on).toHaveLength(1);
  expect(size(on)).toBeCloseTo(10);
  expect(size(roads.lay(box(50, 109, 60, 112), GROUND))).toBeCloseTo(10);
  expect(roads.lay(box(50, 120, 60, 121), GROUND)).toHaveLength(0);
});

test('paint follows a sloping road', () => {
  const roads = roadsWith([[20, 100, 120, 110, 3, 13]]);
  const laid = roads.lay(box(50, 101, 60, 109), GROUND);
  expect(size(laid)).toBeCloseTo(80);
  for (const [x, y] of laid.flatMap((l) => l.corners)) expect(y).toBeCloseTo(3 + (x - 20) / 10);
});

test('paint on one slope is a single piece, and splits only where the slope changes', () => {
  // The slab is two triangles, which the box lies across.
  const one = roadsWith([[20, 100, 120, 110, 3, 13]]).lay(box(65, 101, 75, 109), GROUND);
  expect(one).toHaveLength(1);
  const two = roadsWith([[20, 100, 70, 110, 3, 8], [70, 100, 120, 110, 8, 8]]).lay(box(65, 101, 75, 109), GROUND);
  expect(two).toHaveLength(2);
  expect(size(two)).toBeCloseTo(80);
});

test('where roads are stacked, paint goes on the level it was surveyed on', () => {
  const roads = roadsWith([[20, 100, 200, 110, 3, 3], [20, 100, 200, 110, -6, -6], [20, 100, 200, 110, 9, 9]]);
  const height = (level: number) => new Set(roads.lay(box(50, 104, 60, 105), level).flatMap((l) => l.corners.map((c) => c[1])));
  expect(height(GROUND)).toEqual(new Set([3]));
  expect(height(TUNNEL)).toEqual(new Set([-6]));
  expect(height(9)).toEqual(new Set([9]));
});

test('a strip keeps its width round a bend and where the line doubles back', () => {
  for (const end of [[10, 10], [0, 1]] as const) {
    const path = new Path([[0, 0], [10, 0], end]);
    for (const { shape: [a, b] } of path.strips(-0.05, 0.05)) expect(Math.hypot(a![0] - b![0], a![1] - b![1])).toBeLessThan(0.15);
  }
});

test('a dashed line starts and ends on paint', () => {
  const sheet = painted(roadsWith([[20, 100, 200, 110, 3, 3]]), { lines: [{ code: 'B', level: GROUND, path: new Path([at(30, 105), at(80, 105)]) }] });
  // 2 m painted and 4 m left out, so nine dashes of two triangles in 50 m.
  expect(sheet.triangles).toBe(18);
  const xs = (sheet.mesh([...sheet.ids][0]!)!.position.values as number[]).filter((_, i) => i % 3 === 0);
  expect(Math.min(...xs)).toBeCloseTo(30, 2);
  expect(Math.max(...xs)).toBeCloseTo(80, 2);
});

test('only a crossing without a green man or lines along its sides is a zebra', () => {
  const roads = roadsWith([[20, 100, 200, 110, 3, 3]]);
  const [a, b] = [at(60, 100), at(60, 110)];
  const beside = (x: number) => ({ code: 'A4', level: GROUND, path: new Path([at(x, 100), at(x, 110)]) });
  const lines = [beside(58.5), beside(61.5)];
  expect(painted(roads, { crossings: [{ signal: false, a, b }] }).triangles).toBeGreaterThan(15);
  expect(painted(roads, { crossings: [{ signal: true, a, b }] }).triangles).toBe(0);
  expect(painted(roads, { lines, crossings: [{ signal: false, a, b }] }).triangles).toBe(painted(roads, { lines }).triangles);
});

test('the channel runs along the road also above a tunnel, and a coat only goes where a kerb stands', () => {
  const kerbs = (roads: Roads) => {
    const sheet = new Sheet('road-kerb', 1 / 160);
    new KerbLayer(roads, sheet, new Sheet('road-wear', 1 / 128)).build();
    return { triangles: sheet.triangles, high: (sheet.mesh([...sheet.ids][0]!)!.position.values as number[]).filter((v, i) => i % 3 === 1 && v > 3.1).length };
  };
  const road: Slab = [20, 100, 200, 110, 3, 3];
  const open = kerbs(roadsWith([road]));
  expect(open.triangles).toBeGreaterThan(0);
  expect(open.high).toBe(0);
  expect(kerbs(roadsWith([road, [20, 105, 200, 130, -4, -4]]))).toEqual(open);
  // Stone along part of the north side.
  expect(kerbs(roadsWith([road], [[50, 99.85, 90, 100, 3.125, 3.125]])).high).toBeGreaterThan(0);
});

test('a lane carries on where its lines have a gap', () => {
  const line = (code: string, x0: number, x1: number, z: number) => ({ code, level: GROUND, path: new Path([at(x0, z), at(x1, z)]) });
  const lanes = findLanes([line('F', 20, 60, 100), line('B', 20, 60, 103.4), line('F', 68, 120, 100), line('B', 68, 120, 103.4)]);
  expect(lanes).toHaveLength(1);
  // 100 m of lane, and 7 m more into the junction at each end.
  expect(lanes[0]!.path.length).toBeCloseTo(114, 0);
  expect(lanes[0]!.width).toBeCloseTo(3.4);
});

test('kerbs are painted along big roads, apart from the ones named as exceptions', () => {
  const paint = (width: number, ...lines: [name: string, size: string, z: number, y?: number][]) => {
    const roads = roadsWith([[20, 90, 200, 150, 3, 3]]);
    roads.tiles.get('0_0')!.tile.data = {
      lines: lines.map(([name, size, z, y = 3]) => ({ kind: 'road', name, class: size, width, points: [20, y, z, 200, y, z] })),
    };
    return new KerbPaint(roads);
  };
  expect(paint(10, ['Beach Road', 'secondary', 100]).at(at(80, 105))).toBe(true);
  expect(paint(10, ['Adis Road', 'residential', 100]).at(at(80, 105))).toBe(false);
  expect(paint(10, ['Orchard Road', 'primary', 100]).at(at(80, 105))).toBe(false);
  expect(paint(10, ['Handy Road', 'residential', 100]).at(at(80, 105))).toBe(true);
  // The nearer road decides, and one overhead doesn't count.
  const both = paint(10, ['Beach Road', 'secondary', 100], ['Adis Road', 'residential', 140]);
  expect([both.at(at(80, 106)), both.at(at(80, 134))]).toEqual([true, false]);
  expect(paint(10, ['', 'trunk', 100, 9]).at(at(80, 105))).toBe(false);
});

test('only the kerbs of Changi Airport are yellow', () => {
  expect(isYellow([45200 - 29952, 29952 - 37600])).toBe(true);
  expect(isYellow([30000 - 29952, 29952 - 30000])).toBe(false);
});

test('only the roads of Changi Airport get lane lines that the survey does not have', () => {
  const roads = roadsWith([[20, 90, 200, 101, 3, 3]]);
  const road = roads.tiles.get('0_0')!;
  road.tile.data = { lines: [{ kind: 'road', class: 'secondary', name: 'T2 Arrival Drive', width: 11, points: [30, 3, 95, 190, 3, 95] }] };
  expect(airportLines(roads, [])).toEqual([]);
});
