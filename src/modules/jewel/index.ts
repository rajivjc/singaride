import { Group, Mesh, type BufferGeometry, type Material } from 'three';
import type { AppContext, AppModule } from '../../core/module.ts';
import { Detail, type Place } from '../gardens/detail.ts';
import { Planting, type Patch } from '../gardens/flora.ts';
import { Lift } from '../gardens/lift.ts';
import { createMistMaterial } from '../gardens/materials.ts';
import { balustrades, bedPlants, garden, hanging, hillPlants, park, parkPlants, rooms, shops, spray, troughPlants, water } from './inside.ts';
import { GARDEN, HALF, HILLS, LINKS, MIDDLE, PARK_WALK, POOL, onOval, share } from './layout.ts';
import { SUPPORTS, linkFrame, linkGlass } from './links.ts';
import { liftStops } from './lift.ts';
import { createRailMaterial, createRoofMaterial, createStoneMaterial, createVortexMaterial } from './materials.ts';
import { edges, glass } from './shell.ts';
import { Train } from './train.ts';

const FAR = 2600;
/** Metres from the glass beyond which it is solid and nothing inside is drawn. */
const SEE_INSIDE = 210;
const RADIUS = (HALF[0] + HALF[1]) / 2;

let detail: Detail | null = null;
let planting: Planting | null = null;
let lift: Lift | null = null;
let train: Train | null = null;

const mesh = (geometry: BufferGeometry, material: Material, options: { casts?: boolean; order?: number } = {}): Mesh => {
  const m = new Mesh(geometry, material);
  m.castShadow = options.casts ?? false;
  m.receiveShadow = true;
  if (options.order) m.renderOrder = options.order;
  return m;
};
const together = (...parts: Mesh[]): Group => {
  const group = new Group();
  group.add(...parts);
  return group;
};

/** Water seen through the glass is drawn before it, but from inside the glass is behind the water. */
const wet: { m: Mesh; after: number }[] = [];
const through = (m: Mesh, after = 0): Mesh => {
  wet.push({ m, after });
  return m;
};

function places(app: AppContext, leaves: Material): Place[] {
  const frame = createStoneMaterial();
  const [clear, dark] = [createRoofMaterial(), createRoofMaterial(true)];
  const rails = createRailMaterial();
  const [fall, haze] = [createVortexMaterial(), createMistMaterial()];
  const [x, z] = MIDDLE;
  const here = { x, z, radius: RADIUS };
  train = new Train(frame);
  app.scene.add(train.root);
  // The roof lets most of the sun through, so only its steel would cast a shadow, and that is too fine to draw.
  const roof = (far: boolean) => () => together(mesh(glass(far), far ? dark : clear, far ? {} : { order: 6 }), mesh(edges(!far), frame, { casts: !far }));
  return [
    { ...here, mirrored: true, levels: [{ upTo: SEE_INSIDE, make: roof(false) }, { upTo: FAR, make: roof(true) }] },
    { ...here, levels: [{ upTo: 30, make: () => mesh(rooms(true), frame, { casts: true }) }, { upTo: SEE_INSIDE, make: () => mesh(rooms(false), frame, { casts: true }) }] },
    { ...here, levels: [{ upTo: 8, make: () => mesh(shops(true), frame) }, { upTo: 90, make: () => mesh(shops(false), frame) }] },
    { ...here, levels: [{ upTo: 20, make: () => mesh(garden(true), frame, { casts: true }) }, { upTo: SEE_INSIDE, make: () => mesh(garden(false), frame, { casts: true }) }] },
    { ...here, levels: [{ upTo: 20, make: () => mesh(park(true), frame) }, { upTo: SEE_INSIDE, make: () => mesh(park(false), frame) }] },
    { ...here, levels: [{ upTo: 6, make: () => mesh(hanging(true), leaves) }, { upTo: 120, make: () => mesh(hanging(false), leaves) }] },
    { ...here, levels: [{ upTo: 30, make: () => mesh(balustrades(), rails, { order: 5 }) }] },
    { ...here, levels: [{ upTo: SEE_INSIDE, make: () => through(mesh(water(), fall), 0.1) }] },
    { x: POOL.at[0], z: POOL.at[1], radius: 10, levels: [{ upTo: 90, make: () => through(mesh(spray(), haze)) }] },
    ...LINKS.flatMap((link, i): Place[] => {
      const [lx, lz] = link.line[Math.floor(link.line.length / 2)]!;
      const round = { x: lx, z: lz, radius: 130 };
      return [
        { ...round, mirrored: true, levels: [{ upTo: 40, make: () => mesh(linkFrame(link, SUPPORTS[i]!, true), frame, { casts: true }) }, { upTo: 1100, make: () => mesh(linkFrame(link, SUPPORTS[i]!, false), frame, { casts: true }) }] },
        { ...round, levels: [{ upTo: 700, make: () => mesh(linkGlass(link), rails, { order: 5.5 }) }] },
      ];
    }),
  ];
}

function patches(): Patch[] {
  const [x, z] = MIDDLE;
  const parts = 10;
  return [
    ...([0, 1] as const).map((side): Patch => {
      const [hx, hz] = HILLS[side].line[Math.floor(HILLS[side].line.length / 2)]!.p;
      return { x: hx, z: hz, radius: 24, near: 22, far: 150, plants: () => hillPlants(side) };
    }),
    { x, z, radius: 36, near: 22, far: 130, plants: bedPlants },
    ...Array.from({ length: parts }, (_, i): Patch => {
      const [from, to] = [(i / parts) * Math.PI * 2, ((i + 1) / parts) * Math.PI * 2];
      const [px, pz] = onOval(GARDEN, (from + to) / 2);
      return { x: px, z: pz, radius: 20, near: 16, far: 150, plants: () => troughPlants(from, to) };
    }),
    ...Array.from({ length: parts }, (_, i): Patch => {
      const [from, to] = [(i / parts) * Math.PI * 2, ((i + 1) / parts) * Math.PI * 2];
      const [px, pz] = onOval(PARK_WALK, (from + to) / 2);
      return { x: px, z: pz, radius: 20, near: 18, far: 110, plants: () => parkPlants(from, to) };
    }),
  ];
}

/** Jewel at Changi Airport: the glass roof, the waterfall, the garden inside it and the train that passes through. */
export default {
  id: 'jewel',
  // After the trees, whose material the plants here share.
  order: 161,
  // Only what carries the bike and what stops it. Everything seen is made in the browser.
  layers: [{ name: 'jewel', radius: 400 }],
  init(app: AppContext) {
    const leaves = app.materials.get('plants');
    if (!leaves) throw new Error('The trees module has not registered its "plants" material');
    detail = new Detail();
    detail.add(...places(app, leaves));
    detail.mirrored.name = 'buildings/jewel';
    detail.plain.name = 'jewel';
    planting = new Planting(patches(), leaves);
    planting.root.name = 'jewel-planting';
    lift = new Lift(app, liftStops());
    app.scene.add(detail.mirrored, detail.plain, planting.root);
  },
  update(dt, app) {
    const { x, z } = app.rider.position;
    const inside = share(HALF, [app.camera.position.x, app.camera.position.z]) < 1;
    for (const { m, after } of wet) m.renderOrder = (inside ? 7 : 4) + after;
    lift?.update(dt, app);
    detail?.update(x, z);
    planting?.update(x, z);
    train?.update(dt, Math.hypot(x - MIDDLE[0], z - MIDDLE[1]) < RADIUS + SEE_INSIDE);
  },
} satisfies AppModule;
