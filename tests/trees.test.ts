import { BoxGeometry, InstancedMesh, Layers, Matrix4, MeshBasicMaterial, PerspectiveCamera, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { ARCHING, ARCHING_NAME, KINDS, KIND_IDS, YELLOW_NAME, isShrub, modelNames, overhang, ranges, type KindId } from '../src/modules/trees/catalogue.ts';
import { SUN_DIRECTION } from '../src/look/sky.ts';
import { Forest, castsInto, readPlants } from '../src/modules/trees/forest.ts';
import { growModels, plainShape } from '../src/modules/trees/species.ts';
import { CAST_LAYERS } from '../src/look/cast.ts';
import { NO_FAR_SHADOW } from '../src/world/build.ts';
import { tileId, tileOrigin, worldToTile } from '../src/world/grid.ts';
import { surfaceId } from '../src/world/surfaces.ts';
import type { Tile } from '../src/world/tilefile.ts';
import { obstacles } from '../tools/trees/obstacles.ts';
import { Planter, type Area, type Line, type Plant, type Source } from '../tools/trees/plant.ts';
import { readClearing, readPlaced } from '../tools/trees/requests.ts';

const ROAD = surfaceId('road');
const GRASS = surfaceId('grass');

/** Park everywhere, with a 10 m road running east through the middle of each tile. */
function source(tx: number, ty: number, areas: Area[]): Source {
  const surface = new Uint8Array(256 * 256).fill(GRASS);
  surface.fill(ROAD, 123 * 256, 133 * 256);
  const lines = [{ id: 'r', kind: 'road', class: 'primary', name: 'Test Road', width: 10, level: 0, points: [0, 3, 128, 256, 3, 128] }];
  return {
    ground: { layer: 'ground', tx, ty, ground: { height: new Float32Array(65 * 65).fill(3), surface }, data: { lines } },
    buildings: [{ polygons: [[[20, 20, 60, 20, 60, 60, 20, 60]]] }],
    areas, trees: [],
  };
}
const whole = (kind: string, name?: string): Area[] => [{ kind, name, polygons: [[[0, 0, 256, 0, 256, 256, 0, 256]]] }];
const planter = (areas: Area[], known: (tx: number, ty: number) => boolean = () => true): Planter =>
  new Planter((tx, ty) => (known(tx, ty) ? source(tx, ty, areas) : undefined));

const local = (p: Plant, tx: number, ty: number) => ({ x: p.x - tileOrigin(tx, ty).x, z: p.z - tileOrigin(tx, ty).z });

test('trunks keep clear of roads and buildings, and stay in their own tile', () => {
  const plants = planter(whole('park')).plants(117, 117);
  expect(plants.length).toBeGreaterThan(50);
  for (const p of plants) {
    const { x, z } = local(p, 117, 117);
    expect(worldToTile(p.x, p.z)).toEqual({ tx: 117, ty: 117 });
    if (KINDS[p.kind].trunk) expect(Math.abs(z - 128)).toBeGreaterThan(5.9);
    expect(x > 20 && x < 60 && z > 20 && z < 60).toBe(false);
  }
});

test('leaves reach neither into buildings nor, for shrubs, over the road', () => {
  for (const p of planter(whole('park')).plants(117, 117)) {
    const { x, z } = local(p, 117, 117);
    const reach = KINDS[p.kind].crown * p.scale;
    const toBuilding = Math.hypot(Math.max(20 - x, 0, x - 60), Math.max(20 - z, 0, z - 60));
    if (KINDS[p.kind].trunk) expect(toBuilding).toBeGreaterThanOrEqual(reach - 0.5);
    else expect(Math.abs(z - 128) - 5).toBeGreaterThanOrEqual(reach - 0.5);
  }
});

test('models are as wide as the planter thinks', () => {
  for (const id of KIND_IDS) {
    const p = growModels(id)[0]!.getAttribute('position');
    let reach = 0;
    for (let i = 0; i < p.count; i++) reach = Math.max(reach, Math.hypot(p.getX(i), p.getZ(i)));
    expect(Math.abs(reach - KINDS[id].crown), id).toBeLessThan(0.15);
  }
});

test('a tile comes out the same whichever area is built, and trees keep apart across the edge', () => {
  const wide = planter(whole('park'));
  const narrow = planter(whole('park'), (tx, ty) => Math.abs(tx - 117) <= 4 && Math.abs(ty - 117) <= 4);
  expect(narrow.plants(117, 117)).toEqual(wide.plants(117, 117));
  const trees = [...wide.plants(117, 117), ...wide.plants(118, 117)].filter((p) => KINDS[p.kind].trunk);
  trees.forEach((a, i) => {
    for (const b of trees.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThanOrEqual(4);
  });
  // Plants about 50 tiles, which takes a few seconds when the computer is busy.
}, 30_000);

test('the old forest has taller trees, and growth under them where riders can see it', () => {
  const [forest, wood] = [planter(whole('wood', 'Rain Forest')), planter(whole('wood'))].map((p) => p.plants(117, 117).filter((q) => q.rank > 1)) as [Plant[], Plant[]];
  const tallest = (plants: Plant[]): number => Math.max(...plants.map((p) => KINDS[p.kind].height * p.scale));
  expect(tallest(forest)).toBeGreaterThan(tallest(wood) * 1.2);
  const low = forest.filter((p) => p.rank === 4);
  expect(low.length).toBeGreaterThan(150);
  for (const p of low) {
    const fromRoad = Math.abs(local(p, 117, 117).z - 128) - 5;
    expect(fromRoad).toBeLessThan(11);
    expect(fromRoad).toBeGreaterThanOrEqual(KINDS[p.kind].crown * p.scale - 0.5);
  }
  expect(wood.some((p) => p.rank === 4 && Math.abs(local(p, 117, 117).z - 128) > 12)).toBe(false);
  // Plants two sets of tiles, which can near the usual 5 seconds on a busy machine.
}, 20_000);

test('pitches and places kept clear by name have only the street trees', () => {
  for (const areas of [whole('open'), whole('park', 'Padang')]) {
    for (const p of planter(areas).plants(117, 117)) {
      expect(Math.abs(local(p, 117, 117).z - 128)).toBeLessThan(10);
    }
  }
});

test('a road with a footpath along its kerb still gets street trees', () => {
  const FOOTPATH = surfaceId('footpath');
  /** Street trees on the south side of the road, with a footpath this wide and people walking 3 m from the kerb. */
  const beside = (width: number): Plant[] => {
    const known = (tx: number, ty: number): Source => {
      const s = source(tx, ty, whole('open'));
      s.ground.ground!.surface.fill(FOOTPATH, 133 * 256, (133 + width) * 256);
      const walk = { id: 'w', kind: 'path', class: 'footway', width: 3, level: 0, points: [0, 3, 137, 256, 3, 137] };
      (s.ground.data!.lines as unknown[]).push(walk);
      return s;
    };
    return new Planter(known).plants(117, 117).filter((p) => KINDS[p.kind].trunk && local(p, 117, 117).z > 133);
  };
  for (const width of [3, 5]) {
    const trees = beside(width).map((p) => local(p, 117, 117).z);
    expect(trees.length).toBeGreaterThan(8);
    // At the kerb with room to walk past, or behind the footpath.
    for (const z of trees) expect(z < 135 || z > 133 + width + 1).toBe(true);
  }
});

test('beds of shrubs lie along the road, off the path, with trees and other beds clear of them', () => {
  const FOOTPATH = surfaceId('footpath');
  const known = (tx: number, ty: number): Source => {
    const s = source(tx, ty, whole('open'));
    s.ground.ground!.surface.fill(FOOTPATH, 133 * 256, 139 * 256);
    (s.ground.data!.lines as unknown[]).push({ id: 'w', kind: 'path', class: 'footway', width: 3, level: 0, points: [0, 3, 137, 256, 3, 137] });
    return s;
  };
  const plants = new Planter(known).plants(117, 117);
  const beds = plants.filter((p) => p.kind === 'kerbBed');
  expect(beds.length).toBeGreaterThan(10);
  for (const bed of beds) {
    const { z } = local(bed, 117, 117);
    if (z > 128) expect(Math.abs(z - 137)).toBeGreaterThan(1.4);
    // The long side is the model's x, which must run east here.
    expect(Math.abs(Math.cos(bed.yaw))).toBeCloseTo(1);
    for (const p of plants) if (p !== bed) expect(Math.hypot(p.x - bed.x, p.z - bed.z)).toBeGreaterThan(1.6);
  }
  // Trees in the paving are marked, so that they get an opening with soil.
  for (const p of plants.filter((q) => KINDS[q.kind].trunk)) {
    const { z } = local(p, 117, 117);
    expect(p.paved).toBe(z >= 133 && z < 139);
  }
});

test('a place that includes its lawns is planted all over, but pitches in it stay clear', () => {
  const count = (areas: Area[]): number => planter(areas).plants(117, 117).filter((p) => p.rank === 3).length;
  const place = whole('campus', "Saint Andrew's Cathedral");
  expect(count([...place, ...whole('lawn')])).toBe(count(place));
  expect(count([...place, ...whole('open')])).toBe(0);
  // Several tiles are planted, which can near the usual 5 seconds on a busy machine.
}, 20_000);

test('plants keep clear of what other layers have put down', () => {
  const street: Tile = {
    layer: 'street', tx: 117, ty: 117,
    // A tall post and a low wall by the road, and a round tower in the park.
    blockers: { circles: new Float32Array([100, 135, 0.1, 3, 12, 128, 200, 20, 3, 40]), walls: new Float32Array([150, 136, 190, 136, 3, 4]) },
    decks: [{ surface: ROAD, position: new Float32Array([200, 3.3, 170, 240, 3.3, 170, 200, 3.3, 230]), index: new Uint16Array([0, 1, 2]) }],
    instances: [{ model: 'bus-shelter', transform: new Float32Array([60, 3, 138, 0, 1]) }],
  };
  const known = (tx: number, ty: number): Source => {
    const s = source(tx, ty, whole('park'));
    return tx === 117 && ty === 117 ? { ...s, around: obstacles(s.ground, [street]) } : s;
  };
  const plants = new Planter(known).plants(117, 117);
  expect(plants.length).toBeGreaterThan(50);
  for (const p of plants) {
    const { x, z } = local(p, 117, 117);
    const [trunk, reach] = [KINDS[p.kind].trunk > 0, KINDS[p.kind].crown * p.scale];
    expect(Math.hypot(x - 100, z - 135)).toBeGreaterThan(trunk ? 1.4 : 0.9);
    expect(Math.hypot(Math.max(150 - x, 0, x - 190), z - 136)).toBeGreaterThan(trunk ? 1.4 : 0.9);
    // The floor of the shelter, and the way from it to the kerb.
    expect(Math.abs(x - 60) < 4.75 && z > 132.75 && z < 139.25).toBe(false);
    if (!trunk) continue;
    expect(Math.hypot(x - 128, z - 200) - 20).toBeGreaterThanOrEqual(reach - 0.5);
    expect(x > 200 && z > 170 && (x - 200) / 40 + (z - 170) / 60 < 1).toBe(false);
  }
});

test('on a road with a canopy, trees lean over the road and keep out of buildings', () => {
  const known = (tx: number, ty: number): Source => {
    const s = source(tx, ty, whole('open'));
    (s.ground.data!.lines as Line[])[0]!.name = 'Beach Road';
    // A long front 9 m behind the southern kerb.
    s.buildings = [{ polygons: [[[0, 142, 256, 142, 256, 160, 0, 160]]] }];
    return s;
  };
  const trees = new Planter(known).plants(117, 117).filter((p) => p.arching);
  const south = trees.filter((p) => local(p, 117, 117).z > 128);
  expect(south.length).toBeGreaterThan(8);
  expect(trees.length - south.length).toBeGreaterThan(8);
  for (const p of trees) {
    const { z } = local(p, 117, 117);
    // North is towards smaller z.
    const middle = z - Math.sin(p.yaw) * overhang(p.kind, p.scale);
    expect(Math.abs(middle - 128)).toBeLessThan(Math.abs(z - 128) - 2);
    expect(142 - middle).toBeGreaterThanOrEqual(KINDS[p.kind].crown * ARCHING[p.kind]!.wide * p.scale - 0.5);
  }
});

test('clearings stay empty, and plants asked for by place are exactly there', () => {
  const o = tileOrigin(117, 117);
  // World to SVY21, for a tile whose corner is a whole number of metres.
  const [e, n] = [117 * 256 + o.x, 117 * 256 - o.z];
  const requests = {
    clearings: [readClearing({ name: 'Round', circle: [e + 90, n - 200, 30] }), readClearing({ name: 'Square', polygon: [e + 180, n - 30, e + 220, n - 30, e + 220, n - 70, e + 180, n - 70] })],
    placed: readPlaced({ name: 'Palms', kind: 'royalPalm', scale: 1.1, at: [[e + 200, n - 200], [e + 207, n - 200]] }),
  };
  const plants = new Planter((tx, ty) => source(tx, ty, whole('park')), requests).plants(117, 117);
  const palms = plants.filter((p) => p.kind === 'royalPalm' && p.scale === 1.1).map((p) => local(p, 117, 117)).sort((a, b) => a.x - b.x);
  expect(palms).toEqual([{ x: 200, z: 200 }, { x: 207, z: 200 }]);
  for (const p of plants) {
    const { x, z } = local(p, 117, 117);
    const reach = KINDS[p.kind].crown * p.scale;
    expect(Math.hypot(x - 90, z - 200) - 30).toBeGreaterThanOrEqual(reach - 0.5);
    expect(Math.hypot(Math.max(180 - x, 0, x - 220), Math.max(30 - z, 0, z - 70))).toBeGreaterThanOrEqual(reach - 0.5);
  }
  expect(() => readPlaced({ name: 'Sunk', kind: 'shrub', lift: -1, at: [] })).toThrow('lift');
  expect(() => readPlaced({ name: 'Wrong', kind: 'oak', at: [] })).toThrow('oak');
});

test('a plant asked for in a raised bed stands on its soil', () => {
  const o = tileOrigin(117, 117);
  const [e, n] = [o.x + 29952, 29952 - o.z];
  const height = (lift?: number): number => {
    const placed = readPlaced({ name: 'Bed', kind: 'shrub', scale: 1.05, lift, at: [[e + 200, n - 200]] });
    const plants = new Planter((tx, ty) => source(tx, ty, whole('park')), { clearings: [], placed }).plants(117, 117);
    return plants.find((p) => p.scale === 1.05)!.y;
  };
  expect(height(0.64) - height()).toBeCloseTo(0.64);
});

test('a bed asked for along a wall runs in that direction', () => {
  const { x, z } = tileOrigin(117, 117);
  const placed = readPlaced({ name: 'Wall', kind: 'kerbBed', heading: 135, at: [[x + 29952 + 200, 29952 - z - 200]] });
  const bed = new Planter((tx, ty) => source(tx, ty, []), { clearings: [], placed }).plants(117, 117).find((p) => p.x === x + 200 && p.z === z + 200)!;
  const long = new Vector3(1, 0, 0).applyAxisAngle(new Vector3(0, 1, 0), bed.yaw);
  // South-east.
  expect(long.x).toBeCloseTo(Math.SQRT1_2);
  expect(long.z).toBeCloseTo(Math.SQRT1_2);
});

test('a tree asked for in paving gets an opening with soil, but not in a raised bed', () => {
  const { x, z } = tileOrigin(117, 117);
  const at = (dz: number): [number, number][] => [[x + 29952 + 200, 29952 - z - dz]];
  const placed = [
    ...readPlaced({ name: 'Paving', kind: 'trumpet', at: at(200) }), ...readPlaced({ name: 'Bed', kind: 'trumpet', lift: 0.6, at: at(215) }),
    ...readPlaced({ name: 'Grass', kind: 'trumpet', at: at(240) }),
  ];
  const paved = (tx: number, ty: number): Source => {
    const s = source(tx, ty, []);
    s.ground.ground!.surface.fill(surfaceId('plaza'), 190 * 256, 225 * 256);
    return s;
  };
  const plants = new Planter(paved, { clearings: [], placed }).plants(117, 117);
  expect([200, 215, 240].map((dz) => plants.find((p) => p.x === x + 200 && p.z === z + dz)?.paved)).toEqual([true, false, false]);
});

/** Stand-ins, as many as each kind has models. */
const boxes = (id: KindId) => [0, ...ranges(id)].map(() => new BoxGeometry());

/** What the camera sees of a forest, without what only casts shadows. */
const seen = (forest: Forest) => (forest.group.children as InstancedMesh[]).filter((m) => m.visible && m.layers.isEnabled(NO_FAR_SHADOW));

test('the forest places trees in the world, picks models by distance, and lets go of old tiles', () => {
  const tile: Tile = {
    layer: 'trees', tx: 118, ty: 116,
    instances: [{ model: 'rain-tree', transform: new Float32Array([10, 3, 20, 0, 1, 200, 3, 20, 0, 1]) }],
  };
  const matrices = readPlants(tile).get('rain')!.matrices;
  expect([...matrices.slice(12, 15)]).toEqual([266, 3, 20]);

  const forest = new Forest(boxes, new MeshBasicMaterial());
  const drawn = () => seen(forest).reduce((sum, m) => sum + m.count, 0);
  forest.add(tileId(118, 116), tile);
  forest.update(266, 20);
  expect(seen(forest).filter((m) => m.count === 1)).toHaveLength(2);
  expect(drawn()).toBe(2);
  forest.remove(tileId(118, 116));
  forest.update(266, 20);
  expect(drawn()).toBe(0);
});

test('an arching tree is drawn with the usual model, wider and leaning the way it was planted', () => {
  const transform = new Float32Array([10, 3, 20, Math.PI / 2, 1]);
  const tile: Tile = { layer: 'trees', tx: 118, ty: 116, instances: [{ model: 'rain-tree', transform }, { model: `rain-tree${ARCHING_NAME}`, transform }] };
  const { matrices } = readPlants(tile).get('rain')!;
  expect(matrices).toHaveLength(32);
  const at = (i: number, x: number, y: number, z: number): Vector3 => new Vector3(x, y, z).applyMatrix4(new Matrix4().fromArray(matrices, i * 16));
  // Both stand in the same spot, and only the second one's top is somewhere else: north of it.
  expect(at(0, 0, 0, 0).distanceTo(at(1, 0, 0, 0))).toBeLessThan(1e-4);
  const lean = at(1, 0, 10, 0).sub(at(0, 0, 10, 0));
  expect(lean.z).toBeLessThan(-2);
  expect(lean.x).toBeCloseTo(0);
  expect(lean.y).toBeCloseTo(0);
  expect(at(1, 1, 0, 0).distanceTo(at(1, 0, 0, 0))).toBeCloseTo(ARCHING.rain!.wide);
});

test('a tree asked for with yellow leaves is the usual model in another colour', () => {
  const [plain, yellow] = [undefined, true].map((y) => readPlaced({ name: 'Lawn', kind: 'rain', yellow: y, at: [[30000, 30000]] })[0]!);
  expect(plain!.yellow).toBeUndefined();
  expect(yellow!.yellow).toBe(true);
  const transform = new Float32Array([10, 3, 20, 0, 1]);
  const tile: Tile = { layer: 'trees', tx: 118, ty: 116, instances: [{ model: 'rain-tree', transform }, { model: `rain-tree${YELLOW_NAME}`, transform }] };
  // The rest of the app has to know the name too.
  for (const { model } of tile.instances!) expect(modelNames('rain')).toContain(model);
  const { matrices, tints } = readPlants(tile).get('rain')!;
  expect([...matrices.slice(16)]).toEqual([...matrices.slice(0, 16)]);
  // More red than green and hardly any blue, where the usual tree has about the same of each.
  expect(tints[3]! / tints[0]!).toBeGreaterThan(1.5);
  expect(tints[5]! / tints[2]!).toBeLessThan(0.7);
});

test('the small shadow maps have only the plants whose shadow reaches them', () => {
  const forest = new Forest(boxes, new MeshBasicMaterial());
  const o = tileOrigin(118, 116);
  // One tree beside the rider, and one 120 m away across the light.
  const flat = Math.hypot(SUN_DIRECTION.x, SUN_DIRECTION.z);
  const transform = new Float32Array([130, 0, 128, 0, 1, 128 - (SUN_DIRECTION.z / flat) * 120, 0, 128 + (SUN_DIRECTION.x / flat) * 120, 0, 1]);
  forest.add(tileId(118, 116), { layer: 'trees', tx: 118, ty: 116, instances: [{ model: 'rain-tree', transform }] });
  forest.update(o.x + 128, o.z + 128);
  const cast = (map: 'close' | 'middle'): number => (forest.group.children as InstancedMesh[])
    .filter((m) => m.visible && m.castShadow && m.layers.isEnabled(CAST_LAYERS[map])).reduce((sum, m) => sum + m.count, 0);
  // Both are drawn. Only the near one is in the small maps, once in each.
  expect(seen(forest).reduce((sum, m) => sum + m.count, 0)).toBe(2);
  expect(seen(forest).some((m) => m.castShadow)).toBe(false);
  expect(cast('close')).toBe(1);
  expect(cast('middle')).toBe(1);
});

test('a tree towards the low sun casts into the close shadow map from far outside it', () => {
  const flat = Math.hypot(SUN_DIRECTION.x, SUN_DIRECTION.z);
  const [x, z] = [SUN_DIRECTION.x / flat, SUN_DIRECTION.z / flat];
  expect(castsInto('close', 'rain', 1, x * 60, z * 60)).toBe(true);
  expect(castsInto('close', 'rain', 1, -z * 60, x * 60)).toBe(false);
  expect(castsInto('close', 'rain', 1, x * 150, z * 150)).toBe(false);

  const forest = new Forest(boxes, new MeshBasicMaterial());
  const o = tileOrigin(118, 116);
  const transform = new Float32Array([128 + x * 60, 0, 128 + z * 60, 0, 1, 128 - z * 60, 0, 128 + x * 60, 0, 1]);
  forest.add(tileId(118, 116), { layer: 'trees', tx: 118, ty: 116, instances: [{ model: 'rain-tree', transform }] });
  forest.update(o.x + 128, o.z + 128);
  const casters = (forest.group.children as InstancedMesh[]).filter((m) => m.visible && m.layers.isEnabled(CAST_LAYERS.close));
  expect(casters.map((m) => m.count)).toEqual([1]);
});

test('each model turns into the next one before they change over', () => {
  for (const id of KIND_IDS.filter((k) => k !== 'treePit' && k !== 'kerbBed')) {
    const models = growModels(id);
    for (const detail of ranges(id).keys()) {
      const [here, next] = [models[detail]!.getAttribute('position'), models[detail + 1]!.getAttribute('position')];
      const later = models[detail]!.getAttribute('later');
      const turned = Array.from({ length: here.count }, (_, i) => [here.getX(i) + later.getX(i), here.getY(i) + later.getY(i), here.getZ(i) + later.getZ(i)] as const);
      let found = 0;
      for (let i = 0; i < next.count; i++) {
        if (turned.some(([x, y, z]) => Math.hypot(x - next.getX(i), y - next.getY(i), z - next.getZ(i)) < 0.05)) found++;
      }
      // Trunks have fewer sides and fronds fewer bends, so only leaves on cards match corner for corner.
      expect(found / next.count, `${id} ${detail}`).toBeGreaterThan(isShrub(id) ? 0.999 : 0.6);
      expect(later.getW(0)).toBe(ranges(id)[detail]);
    }
  }
});

test('the widest shadow map gets one plain shape for each tree in reach, and nothing else', () => {
  const forest = new Forest(growModels, new MeshBasicMaterial());
  const trees = new Float32Array([10, 3, 20, 0, 1, 200, 3, 20, 0, 1]);
  forest.add(tileId(118, 116), { layer: 'trees', tx: 118, ty: 116, instances: [{ model: 'rain-tree', transform: trees }, { model: 'shrub', transform: trees }] });
  // A kilometre away, well outside the map.
  forest.add(tileId(122, 116), { layer: 'trees', tx: 122, ty: 116, instances: [{ model: 'rain-tree', transform: trees }] });
  forest.update(266, 20);
  const map = new Layers();
  map.set(0);
  map.enable(CAST_LAYERS.far);
  const cast = (forest.group.children as InstancedMesh[]).filter((m) => m.visible && m.layers.test(map));
  expect(cast.map((m) => m.count)).toEqual([2]);
  expect(cast[0]!.geometry.getAttribute('position').count / 3).toBeLessThan(30);
});

test('plain shapes are about as wide and high as the tree', () => {
  for (const id of KIND_IDS.filter((k) => KINDS[k].trunk > 0)) {
    const model = growModels(id)[2]!;
    model.computeBoundingBox();
    const plain = plainShape(id, model);
    plain.computeBoundingBox();
    expect(plain.boundingBox!.max.y, id).toBeLessThanOrEqual(model.boundingBox!.max.y + 0.01);
    expect(plain.boundingBox!.max.y, id).toBeGreaterThan(model.boundingBox!.max.y * 0.7);
    expect(plain.boundingBox!.max.x - plain.boundingBox!.min.x, id).toBeLessThan(KINDS[id].crown * 2.1);
  }
});

test('the picture leaves out trees behind the rider, and their shadows stay', () => {
  const big = (id: KindId) => [0, ...ranges(id)].map(() => new BoxGeometry(8, 8, 8));
  const forest = new Forest(big, new MeshBasicMaterial());
  // Two far trees, 300 m to the north and to the south of the middle.
  const transform = new Float32Array([128, 0, -172, 0, 1, 128, 0, 428, 0, 1]);
  forest.add(tileId(118, 116), { layer: 'trees', tx: 118, ty: 116, instances: [{ model: 'rain-tree', transform }] });
  const at = tileOrigin(118, 116);
  const camera = new PerspectiveCamera(70, 1.6);
  camera.position.set(at.x + 128, 2, at.z + 128);
  camera.updateMatrixWorld();
  forest.update(camera.position.x, camera.position.z, camera);
  const mesh = forest.group.children.find((m) => m.visible && m.layers.isEnabled(NO_FAR_SHADOW)) as InstancedMesh;
  const drawnBy = (view: PerspectiveCamera): number => {
    const args = [null, null, view, mesh.geometry, mesh.material, null] as unknown as Parameters<InstancedMesh['onBeforeRender']>;
    mesh.onBeforeRender(...args);
    const { count } = mesh;
    mesh.onAfterRender(...args);
    return count;
  };
  expect(mesh.count).toBe(2);
  expect(drawnBy(camera)).toBe(1);
  expect(mesh.count).toBe(2);
  // Turned round since they were sorted: all of them, until they are sorted again.
  camera.rotation.y = Math.PI;
  camera.updateMatrixWorld();
  expect(drawnBy(camera)).toBe(2);
  forest.update(camera.position.x, camera.position.z, camera);
  expect(drawnBy(camera)).toBe(1);
});

test('front gardens of homes have a hedge or shrubs behind the footpath, and other lawns do not', () => {
  const street = (kind: string): Plant[] => {
    const homes: Area[] = [{ kind: 'campus', class: kind, polygons: [[[0, 136, 256, 136, 256, 256, 0, 256]]] }];
    return new Planter((tx, ty) => {
      const s = source(tx, ty, homes);
      s.ground.ground!.surface.fill(surfaceId('footpath'), 133 * 256, 136 * 256);
      return s;
    }).plants(117, 117);
  };
  const front = (plants: Plant[]): number => plants.filter((p) => {
    const { z } = local(p, 117, 117);
    return isShrub(p.kind) && z > 136 && z < 140;
  }).length;
  const homes = street('residential');
  expect(homes.filter((p) => p.kind === 'hedge').length).toBeGreaterThan(20);
  expect(front(homes)).toBeGreaterThan(front(street('school')) + 60);
  for (const p of homes) if (p.kind === 'hedge') expect(local(p, 117, 117).z).toBeGreaterThan(136.4);
});
