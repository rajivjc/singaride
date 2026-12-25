import { BoxGeometry, DirectionalLight, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Scene, Vector3, type BufferAttribute, type Material } from 'three';
import { expect, test, vi } from 'vitest';
import type { Blocker, Model } from '../src/core/module.ts';
import { createEmitter } from '../src/core/events.ts';
import { createRegistry } from '../src/core/registry.ts';
import { createLight } from '../src/look/light.ts';
import { BlockerIndex } from '../src/world/blockers.ts';
import { buildTile, disposeTile } from '../src/world/build.ts';
import { GroundIndex } from '../src/world/ground.ts';
import { HOLE, surfaceId } from '../src/world/surfaces.ts';
import type { Tile } from '../src/world/tilefile.ts';
import { TiledWorld } from '../src/world/world.ts';

// Tile 117_116 has its local origin at the world origin.
const at = { layer: 'ground', tx: 117, ty: 116 };

const flat = (height: number, surface: number): Tile['ground'] => ({
  height: new Float32Array(65 * 65).fill(height),
  surface: new Uint8Array(256 * 256).fill(surface),
});

/** A 10 m square deck from (10, 10), sloping up eastwards from y to y + 1. */
const deck = (y: number) => ({
  surface: surfaceId('road'),
  position: new Float32Array([10, y, 10, 10, y, 20, 20, y + 1, 20, 20, y + 1, 10]),
  index: new Uint16Array([0, 1, 2, 0, 2, 3]),
});

function indexOf(tile: Omit<Tile, 'layer' | 'tx' | 'ty'>): GroundIndex {
  const g = new GroundIndex();
  g.add({ ...at, ...tile });
  return g;
}

test('ground height is interpolated and includes the kerb', () => {
  const ground = flat(0, surfaceId('footpath'))!;
  for (let i = 0; i < ground.height.length; i++) ground.height[i] = (i % 65) * 4 * 0.1; // 10% up to the east
  const hit = indexOf({ ground }).groundAt(50, 100, 5)!;
  expect(hit.height).toBeCloseTo(5.12);
  expect(hit.surface.name).toBe('footpath');
  expect(hit.nx / hit.ny).toBeCloseTo(-0.1);
});

test('a bridge is ridden from on top and ignored from below', () => {
  const g = indexOf({ ground: flat(3, surfaceId('road')), decks: [deck(8)] });
  expect(g.groundAt(15, 15, 8.4)).toMatchObject({ deck: true });
  expect(g.groundAt(15, 15, 8.4)!.height).toBeCloseTo(8.5);
  expect(g.groundAt(15, 15, 3)).toMatchObject({ height: 3, deck: false });
  expect(g.groundAt(25, 15, 8.4)).toMatchObject({ height: 3, deck: false });
});

test('an underpass is ridden from inside, and a hole leaves only the deck', () => {
  expect(indexOf({ ground: flat(3, 2), decks: [deck(-2)] }).groundAt(15, 15, -1.5)!.height).toBeCloseTo(-1.5);
  const open = indexOf({ ground: flat(3, HOLE), decks: [deck(2.5)] });
  expect(open.groundAt(15, 15, 3)!.height).toBeCloseTo(3);
  expect(open.groundAt(15, 15, 3)!.deck).toBe(true);
  expect(open.groundAt(100, 100, 3)).toBeNull();
});

test('a rider who slips under the map comes back to the ground', () => {
  const g = indexOf({ ground: flat(3, 2), decks: [deck(-2)] });
  expect(g.groundAt(15, 15, -50)!.height).toBe(3);
});

test('no ground is reported off the loaded area or after unloading', () => {
  const g = indexOf({ ground: flat(3, 2) });
  expect(g.groundAt(-5, 5, 3)).toBeNull();
  g.remove('ground', 117, 116);
  expect(g.groundAt(5, 5, 3)).toBeNull();
});

test('blockers are found across tile edges, once each, until unloaded', () => {
  const b = new BlockerIndex();
  b.add({
    ...at,
    tx: 118, // world x 256 to 512
    blockers: {
      points: new Float32Array([-40, 10, 20, 10, 20, 30, -40, 30, 100, 100, 110, 100, 110, 110]),
      starts: new Uint16Array([0, 4]),
      heights: new Float32Array([3, 20, 3, 9]),
      walls: new Float32Array([0, 200, 60, 200, 3, 4]),
      circles: new Float32Array([150, 10, 0.5, 3, 8]),
    },
  });
  const near = b.near(214, 20, 3);
  expect(near).toHaveLength(1);
  expect(near[0]).toMatchObject({ kind: 'ring', bottom: 3, top: 20 });
  expect(near[0]!.kind === 'ring' && [...near[0]!.points]).toEqual([216, 10, 276, 10, 276, 30, 216, 30]);
  expect(b.near(361, 105, 1)).toMatchObject([{ kind: 'ring', top: 9 }]);
  expect(b.near(300, 201, 2)).toMatchObject([{ kind: 'wall', ax: 256, bx: 316 }]);
  expect(b.near(406, 10, 1)).toMatchObject([{ kind: 'circle', x: 406 }]);
  expect(b.near(214, 20, 1)).toHaveLength(0);
  b.remove('ground', 118, 116);
  expect(b.near(300, 100, 400)).toHaveLength(0);
});

test('a tile is drawn in place, and freed without touching shared parts', () => {
  const materials = createRegistry<Material>();
  const models = createRegistry<Model>();
  const material = new MeshBasicMaterial();
  const geometry = new BoxGeometry();
  materials.register('land', material);
  models.register('post', { parts: [{ geometry, material }] });
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

  const group = buildTile(
    {
      ...at,
      tx: 118,
      meshes: [{ material: 'mystery', position: new Float32Array([0, 0, 0, 0, 0, 1, 1, 0, 1]), index: new Uint16Array([0, 1, 2]) }],
      instances: [
        { model: 'post', transform: new Float32Array([1, 2, 3, 0, 2, 4, 5, 6, 0, 1]) },
        { model: 'missing', transform: new Float32Array(5) },
      ],
    },
    { materials, models },
  );
  expect(warn).toHaveBeenCalledTimes(2);
  const [mesh, posts] = group.children as [Mesh, InstancedMesh];
  expect(mesh.material).toBe(material);
  expect(mesh.geometry.getAttribute('normal').getY(0)).toBeCloseTo(1);
  expect(posts.count).toBe(2);
  const m = new Matrix4();
  posts.getMatrixAt(0, m);
  const p = new Vector3().setFromMatrixPosition(m.premultiply(posts.matrixWorld));
  expect(p.toArray()).toEqual([257, 2, 3]);

  const shared = vi.fn();
  const own = vi.fn();
  geometry.addEventListener('dispose', shared);
  mesh.geometry.addEventListener('dispose', own);
  disposeTile(group);
  expect(own).toHaveBeenCalledOnce();
  expect(shared).not.toHaveBeenCalled();
});

test('still things are in the last three shadow maps, small ones not in the widest', () => {
  const materials = createRegistry<Material>();
  materials.register('land', new MeshBasicMaterial());
  const mesh = { material: 'land', position: new Float32Array(9), index: new Uint16Array([0, 1, 2]) };
  const scene = new Scene();
  createLight(scene, { shadowMap: { render() {} }, clear() {} } as never);
  const maps = scene.children.flatMap((o) => (o instanceof DirectionalLight ? [o.shadow.camera.layers] : []));
  const seenBy = (farShadows: boolean): boolean[] => {
    const [child] = buildTile({ ...at, meshes: [mesh] }, { materials, models: createRegistry<Model>() }, farShadows).children;
    return maps.map((l) => child!.layers.test(l));
  };
  expect(seenBy(true)).toEqual([false, true, true, true]);
  expect(seenBy(false)).toEqual([false, true, true, false]);
});

test('water keeps its shape once the graphics card has it, and other things let go', () => {
  const materials = createRegistry<Material>();
  materials.register('land', new MeshBasicMaterial());
  materials.register('water', new MeshBasicMaterial());
  const shape = () => ({ position: new Float32Array(9), index: new Uint16Array([0, 1, 2]) });
  const { children } = buildTile(
    { ...at, meshes: [{ material: 'water', ...shape() }, { material: 'land', ...shape() }] }, { materials, models: createRegistry<Model>() },
  );
  const left = (children as Mesh[]).map(({ geometry }) => {
    const position = geometry.getAttribute('position') as BufferAttribute;
    position.onUploadCallback();
    return position.array.length;
  });
  expect(left).toEqual([9, 0]);
});

test('a plain stand-in casts the far shadow of the whole tile, and is never seen', () => {
  const materials = createRegistry<Material>();
  materials.register('land', new MeshBasicMaterial());
  const mesh = { material: 'land', position: new Float32Array(9), index: new Uint16Array([0, 1, 2]) };
  const scene = new Scene();
  createLight(scene, { shadowMap: { render() {} }, clear() {} } as never);
  const maps = scene.children.flatMap((o) => (o instanceof DirectionalLight ? [o.shadow.camera.layers] : []));
  const [real, standIn] = buildTile({ ...at, meshes: [mesh, { ...mesh, shadowOnly: true }] }, { materials, models: createRegistry<Model>() }).children;
  expect(maps.map((l) => real!.layers.test(l))).toEqual([false, true, true, false]);
  expect(maps.map((l) => standIn!.layers.test(l))).toEqual([false, false, false, true]);
  expect(standIn!.castShadow).toBe(true);
});

test('moving shapes join the still ones until they are taken out', () => {
  const registries = { materials: createRegistry<Material>(), models: createRegistry<Model>() };
  const world = new TiledWorld('tiles', new Scene(), registries, createEmitter());
  const car: Blocker = { kind: 'circle', x: 5, z: 5, radius: 1, bottom: 0, top: 2 };
  const stop = world.addBlockerSource((x) => (x < 10 ? [car] : []));
  expect(world.blockersNear(4, 5, 2)).toEqual([car]);
  expect(world.blockersNear(40, 5, 2)).toEqual([]);
  stop();
  expect(world.blockersNear(4, 5, 2)).toEqual([]);
});

test('instances that a module draws itself build without a complaint', () => {
  const models = createRegistry<Model>();
  models.register('rain-tree', { parts: [] });
  const complain = vi.spyOn(console, 'error').mockImplementation(() => {});
  const tile: Tile = { ...at, instances: [{ model: 'rain-tree', transform: new Float32Array([1, 3, 1, 0, 1]) }] };
  const group = buildTile(tile, { materials: createRegistry<Material>(), models });
  expect(group.children).toHaveLength(0);
  expect(complain).not.toHaveBeenCalled();
  complain.mockRestore();
});
