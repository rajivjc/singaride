import { Group, Mesh, Vector2, type BufferGeometry, type Material } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { AppContext, AppModule } from '../../core/module.ts';
import { shadowOnly, type ShadowMap } from '../../look/cast.ts';
import { castsFrom } from '../../look/light.ts';
import { Detail, type Place } from './detail.ts';
import { cloudGround, cloudKerbs, cloudPlants, flowerGround, flowerPlants, glass, mist, mountainLeaves, ribs, waterfall } from './domes.ts';
import { Planting, type Patch } from './flora.ts';
import './gardens.css';
import { BLOCK, bankPlants, banks, bedGround, bedPlants, plazas, squares } from './ground.ts';
import { DOMES, DOOR, GROUND, SKYWAY_PATH, SUPERTREES, onFloor } from './layout.ts';
import { Lift } from './lift.ts';
import { createFallMaterial, createFrameMaterial, createGlassMaterial, createMistMaterial, shared, type Opening } from './materials.ts';
import { skywayFrame } from './skyway.ts';
import { frameOf, leavesOf, type Level } from './supertree.ts';

const FAR = 1500;
/** Metres from a dome beyond which its glass is solid and nothing inside it is drawn. */
const SEE_INSIDE = 190;
let detail: Detail | null = null;
let planting: Planting | null = null;
let lift: Lift | null = null;
const picture = new Vector2();

const solid = (geometry: BufferGeometry, material: Material): Mesh => {
  const mesh = new Mesh(geometry, material);
  mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
};

/** Things too low to cast a shadow worth drawing, or whose shadow is drawn by something else. */
const shaded = (geometry: BufferGeometry, material: Material): Mesh => {
  const mesh = solid(geometry, material);
  mesh.castShadow = false;
  return mesh;
};

/** The three groups of Supertrees, by their places in SUPERTREES. */
const GROVES = (['grove', 'golden', 'silver'] as const).map((garden) => {
  const trees = SUPERTREES.flatMap((tree, i) => (tree.garden === garden ? [i] : []));
  const [x, z] = (['x', 'z'] as const).map((k) => trees.reduce((sum, i) => sum + SUPERTREES[i]![k], 0) / trees.length) as [number, number];
  return { trees, x, z, radius: Math.max(...trees.map((i) => Math.hypot(SUPERTREES[i]!.x - x, SUPERTREES[i]!.z - z) + SUPERTREES[i]!.reach)) };
});

function supertrees(frame: Material, leaves: Material): Place[] {
  const all = SUPERTREES.flatMap((tree, i): Place[] => {
    const at = { x: tree.x, z: tree.z };
    const steel = (level: Level) => () => shaded(frameOf(tree, i, level), frame);
    const plants = (level: 0 | 1) => () => shaded(leavesOf(tree, i, level), leaves);
    return [
      { ...at, mirrored: true, levels: [{ upTo: 55, make: steel(0) }, { upTo: 300, make: steel(1) }, { upTo: FAR, make: steel(2) }] },
      { ...at, levels: [{ upTo: 32, make: plants(0) }, { upTo: 280, make: plants(1) }] },
    ];
  });
  // Every group casts its shadows as one piece. Tree by tree, they would be most of the draws here.
  const shadows = GROVES.flatMap(({ trees, x, z, radius }): Place[] => {
    const cast = (geometry: BufferGeometry, material: Material, ...maps: ShadowMap[]) =>
      together(...maps.map((map) => {
        const mesh = new Mesh(geometry, material);
        shadowOnly(mesh, map);
        return mesh;
      }));
    const steel = (level: Level): BufferGeometry => mergeGeometries(trees.map((i) => frameOf(SUPERTREES[i]!, i, level)));
    const plants = (): BufferGeometry => mergeGeometries(trees.map((i) => leavesOf(SUPERTREES[i]!, i, 1)));
    const upTo = castsFrom('middle', Math.max(...trees.map((i) => SUPERTREES[i]!.height)));
    return [
      { x, z, radius, levels: [{ upTo, make: () => cast(steel(1), frame, 'close', 'middle') }] },
      { x, z, radius, levels: [{ upTo, make: () => cast(plants(), leaves, 'close', 'middle') }] },
      { x, z, radius, levels: [{ upTo: 450, make: () => cast(steel(2), frame, 'far') }] },
    ];
  });
  return [...all, ...shadows];
}

function skyway(frame: Material): Place {
  const [x, z] = SKYWAY_PATH[Math.floor(SKYWAY_PATH.length / 2)]!;
  return {
    x: x + 30, z, radius: 45, mirrored: true,
    levels: [{ upTo: 60, make: () => solid(skywayFrame(true), frame) }, { upTo: 900, make: () => solid(skywayFrame(false), frame) }],
  };
}

function floors(frame: Material): Place[] {
  return GROVES.map(({ trees, x, z, radius }) => ({ x, z, radius, levels: [{ upTo: 260, make: () => shaded(plazas(trees), frame) }] }));
}

/** Beds between the paths and the planted banks of the lakes. */
function gardenGround(frame: Material): Place[] {
  return squares(BLOCK).flatMap((block): Place[] => {
    const { x, z, beds, shores } = block;
    const radius = BLOCK * 0.6;
    const places: Place[] = [];
    if (beds.length) places.push({ x, z, radius, levels: [{ upTo: 220, make: () => shaded(bedGround(block), frame) }] });
    if (shores.length) places.push({ x, z, radius, mirrored: true, levels: [{ upTo: 600, make: () => shaded(banks(block), frame) }] });
    return places;
  });
}

function patches(): Patch[] {
  const [flower, cloud] = DOMES.map((dome) => onFloor(dome, 0.5, 0.5)) as [[number, number], [number, number]];
  return [
    ...squares().map((square): Patch => ({ x: square.x, z: square.z, radius: 20, near: 10, far: 185, plants: () => [...bedPlants(square), ...bankPlants(square)] })),
    { x: flower[0], z: flower[1], radius: 60, near: 25, far: SEE_INSIDE, plants: flowerPlants },
    { x: cloud[0], z: cloud[1], radius: 45, near: 25, far: SEE_INSIDE, plants: cloudPlants },
  ];
}

const together = (...parts: Mesh[]): Group => {
  const group = new Group();
  group.add(...parts);
  return group;
};

function domes(frame: Material, leaves: Material): Place[] {
  const shells = DOMES.map((dome): Place => {
    const [x, z] = onFloor(dome, 0.5, 0.5);
    const holes = dome.doors.map((d): Opening => [d.x, d.z, DOOR.half + 0.1, DOOR.height]);
    const [clear, dark] = [createGlassMaterial(dome.tint, holes, GROUND), createGlassMaterial(dome.tint, holes, GROUND, true)];
    const panes = (far: boolean): Mesh => {
      const mesh = new Mesh(glass(dome), far ? dark : clear);
      if (far) return mesh;
      // After everything that can be seen through it.
      mesh.renderOrder = 5;
      return mesh;
    };
    const make = (near: boolean, far = false) => () => together(solid(ribs(dome, near), frame), panes(far));
    return { x, z, radius: 60, mirrored: true, levels: [{ upTo: 130, make: make(true) }, { upTo: SEE_INSIDE, make: make(false) }, { upTo: FAR, make: make(false, true) }] };
  });
  const [flower, cloud] = DOMES.map((dome) => onFloor(dome, 0.5, 0.5)) as [[number, number], [number, number]];
  const fall = createFallMaterial();
  const water = (): Mesh => {
    const mesh = new Mesh(waterfall(), fall);
    mesh.renderOrder = 4;
    return mesh;
  };
  const haze = createMistMaterial();
  const spray = (): Mesh => {
    const mesh = new Mesh(mist(), haze);
    // In front of the fall, and still behind the glass.
    mesh.renderOrder = 4.5;
    return mesh;
  };
  return [
    ...shells,
    { x: flower[0], z: flower[1], radius: 60, levels: [{ upTo: SEE_INSIDE, make: () => solid(flowerGround(), frame) }] },
    {
      x: cloud[0], z: cloud[1], radius: 45, mirrored: true,
      levels: [
        { upTo: 50, make: () => together(solid(cloudGround(true), frame), solid(cloudKerbs(), frame), water(), spray()) },
        { upTo: SEE_INSIDE, make: () => together(solid(cloudGround(false), frame), water()) },
      ],
    },
    {
      x: cloud[0], z: cloud[1], radius: 45,
      levels: [
        { upTo: 25, make: () => solid(mountainLeaves(true), leaves) },
        { upTo: SEE_INSIDE, make: () => shaded(mountainLeaves(false), leaves) },
      ],
    },
  ];
}

/** Gardens by the Bay: the Supertrees and skyway, the two glass domes, and the planting around them. */
export default {
  id: 'gardens',
  // After the trees, whose material the plants here share.
  order: 160,
  // Only what carries the bike and what stops it. Everything seen is made in the browser.
  layers: [{ name: 'gardens', radius: 400 }],
  init(app: AppContext) {
    const frame = createFrameMaterial();
    const leaves = app.materials.get('plants');
    if (!leaves) throw new Error('The trees module has not registered its "plants" material');
    detail = new Detail();
    detail.add(...supertrees(frame, leaves), skyway(frame), ...domes(frame, leaves), ...floors(frame), ...gardenGround(frame));
    planting = new Planting(patches(), leaves);
    planting.root.name = 'gardens-planting';
    lift = new Lift(app);
    app.scene.add(detail.mirrored, detail.plain, planting.root);
  },
  update(dt, app) {
    const { rider, renderer } = app;
    lift?.update(dt, app);
    shared.time.value = (shared.time.value + dt) % 3600;
    shared.screen.value = renderer.getDrawingBufferSize(picture).y;
    detail?.update(rider.position.x, rider.position.z);
    planting?.update(rider.position.x, rider.position.z);
  },
} satisfies AppModule;
