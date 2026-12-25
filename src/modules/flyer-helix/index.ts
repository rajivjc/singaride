import {
  BufferAttribute, BufferGeometry, Group, InstancedMesh, Matrix4, Mesh, PlaneGeometry, Sphere, Vector3, type Material,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { AppContext, AppModule } from '../../core/module.ts';
import { MIRROR_ONLY } from '../../look/water.ts';
import type { Joined, Shape } from './draw.ts';
import { LETTERS } from './helix.ts';
import { createMaterials, decal, setPixel, type Finish } from './materials.ts';
import { AREAS, PIECES, areaCentre, type Area, type AreaShapes, type Name, type Shapes } from './pieces.ts';
import { BRIDGE_LENGTH, FLYER, station } from './places.ts';
import type { Delivery, Order } from './worker.ts';

/** Beyond this the haze hides everything. */
const FAR = 1500;
/** The water mirrors groups with this name. See src/look/water.ts. */
const MIRRORED = 'buildings/flyer-helix';
/** Not mirrored: waves blur the reflection, so the plain version is enough there. */
const DETAIL = 'flyer-helix detail';
/** Detailed versions are ordered this much further out than they are shown, in metres. */
const AHEAD = 50;
const WHEEL_NEAR = 330;
/** The letters in the deck are too small and flat to make out beyond this distance from the middle of the bridge. */
const LETTERS_SEEN = 300;

let materials: Record<Finish, Material>;
let specks: Group[];
let lit: Mesh;
let frames = 0;

function geometry({ position, normal, colour, thin, index, reach }: Shape): BufferGeometry {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(position, 3));
  g.setAttribute('normal', new BufferAttribute(normal, 3, true));
  g.setAttribute('color', new BufferAttribute(colour, 4, true));
  g.setAttribute('thin', new BufferAttribute(thin, 1));
  g.setIndex(new BufferAttribute(index, 1));
  g.boundingSphere = new Sphere(new Vector3(), reach);
  return g;
}

const casts = (finish: Finish): boolean => finish !== 'glass' && finish !== 'wire';
const each = (shapes: Shapes): [Finish, Shape][] => Object.entries(shapes) as [Finish, Shape][];

/**
 * A speck of every material, deep under the map from the start. The app prepares
 * shaders for what is in the scene while it loads, and the models only arrive
 * later, when preparing them would stop the ride.
 */
function samples(name: string): Group {
  const group = new Group();
  group.name = name;
  group.position.set(FLYER.x, -500, FLYER.z);
  const speck = geometry({
    position: new Float32Array([0, 0, 0, 0.01, 0, 0, 0, 0, 0.01]),
    normal: new Int8Array([0, 127, 0, 0, 127, 0, 0, 127, 0]),
    colour: new Uint8Array(12).fill(255),
    thin: new Float32Array(3),
    index: new Uint16Array([0, 2, 1]),
    reach: 0.01,
  });
  for (const finish of Object.keys(materials) as Finish[]) {
    // Instanced meshes need shaders of their own.
    for (const mesh of [new Mesh(speck, materials[finish]), new InstancedMesh(speck, materials[finish], 1)]) {
      mesh.castShadow = casts(finish);
      mesh.receiveShadow = true;
      group.add(mesh);
    }
  }
  return group;
}

// --- Models, built in a worker when first needed -------------------------------

const ordered = new Set<string>();
const received = new Set<string>();
let worker: Worker | null = null;

function order(what: Order, app: AppContext): void {
  const key = JSON.stringify(what);
  if (ordered.has(key)) return;
  ordered.add(key);
  if (!worker) {
    worker = new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }: MessageEvent<Delivery>) => receive(data, app);
    worker.onerror = (e) => {
      console.error('The Flyer and Helix models could not be built:', e.message);
      // Its code may not have arrived. Everything is asked for again in a while.
      setTimeout(() => {
        worker = null;
        for (const key of ordered) if (!received.has(key)) ordered.delete(key);
      }, 5000);
    };
  }
  worker.postMessage(what);
}

function receive(delivery: Delivery, app: AppContext): void {
  const { shapes, ...what } = delivery;
  received.add(JSON.stringify(what));
  if ('area' in delivery) {
    areas[delivery.area].plain = new Plain(delivery.area, delivery.shapes, app);
  } else if (typeof delivery.name !== 'number') {
    wheel[delivery.close ? 'detailed' : 'plain'].add(delivery.name, delivery.shapes);
  } else {
    const group = new Group();
    group.name = DETAIL;
    group.position.set(...PIECES[delivery.name]!.centre);
    for (const [finish, shape] of each(delivery.shapes)) group.add(solid(geometry(shape), finish));
    place(group, app);
    group.visible = false;
    details.set(delivery.name, group);
  }
}

function solid(shape: BufferGeometry, finish: Finish): Mesh {
  const mesh = new Mesh(shape, materials[finish]);
  mesh.castShadow = casts(finish);
  mesh.receiveShadow = true;
  return mesh;
}

/** Adds something that never moves. */
function place(group: Group, app: AppContext): void {
  group.updateMatrixWorld(true);
  group.traverse((o) => {
    o.matrixAutoUpdate = false;
    o.matrixWorldAutoUpdate = false;
  });
  app.scene.add(group);
}

/**
 * The plain version of a whole area. The water always shows all of it. The
 * picture leaves out the pieces whose detailed version is there instead.
 */
class Plain {
  readonly group = new Group();
  private meshes: { mesh: Mesh; all: Shape['index']; ends: number[] }[] = [];
  private without = '';

  constructor(area: Area, shapes: AreaShapes, app: AppContext) {
    this.group.name = MIRRORED;
    this.group.position.set(...areaCentre(area));
    for (const [finish, shape] of Object.entries(shapes) as [Finish, Joined][]) {
      const all = geometry(shape);
      const water = solid(all, finish);
      water.castShadow = false;
      water.layers.set(MIRROR_ONLY);
      // The same corners, with a list of triangles of its own.
      const some = new BufferGeometry();
      for (const [name, attribute] of Object.entries(all.attributes)) some.setAttribute(name, attribute);
      some.setIndex(new BufferAttribute(shape.index.slice(), 1));
      some.boundingSphere = all.boundingSphere;
      const mesh = solid(some, finish);
      this.group.add(mesh, water);
      this.meshes.push({ mesh, all: shape.index, ends: shape.ends });
    }
    place(this.group, app);
  }

  /** `shown` says for each piece of the area whether it is in the picture. */
  show(shown: boolean[]): void {
    const without = shown.join();
    if (without === this.without) return;
    this.without = without;
    for (const { mesh, all, ends } of this.meshes) {
      const index = mesh.geometry.index!;
      let count = 0;
      shown.forEach((yes, i) => {
        if (!yes) return;
        const part = all.subarray(ends[i - 1] ?? 0, ends[i]);
        index.array.set(part, count);
        count += part.length;
      });
      index.needsUpdate = true;
      mesh.geometry.setDrawRange(0, count);
      mesh.visible = count > 0;
    }
  }
}

const areas: Record<Area, { plain?: Plain }> = { helix: {}, east: {} };
const details = new Map<number, Group>();

function choose(app: AppContext): void {
  const { x, z } = app.rider.position;
  for (const area of Object.keys(areas) as Area[]) {
    let inSight = false;
    const plain = AREAS[area].map((name) => {
      const { centre, size, near } = PIECES[name]!;
      const away = Math.max(0, Math.hypot(centre[0] - x, centre[2] - z) - size);
      if (away < FAR) inSight = true;
      if (away < near + AHEAD) order({ name, close: true }, app);
      const detail = details.get(name);
      if (detail) detail.visible = away < near;
      return !detail?.visible;
    });
    if (inSight) order({ area }, app);
    const model = areas[area].plain;
    if (!model) continue;
    model.group.visible = inSight;
    model.show(plain);
  }
}

// --- The wheel ---------------------------------------------------------------

const at = new Matrix4();

/** One version of the wheel: the turning rim and cables, and capsules that stay level. */
class Wheel {
  readonly group = new Group();
  private turning = new Group();
  private capsules: InstancedMesh[] = [];
  private missing = 3;

  constructor() {
    this.group.visible = false;
    this.group.add(this.turning);
  }

  get ready(): boolean {
    return this.missing === 0;
  }

  add(name: Exclude<Name, number>, shapes: Shapes): void {
    this.missing--;
    const n = FLYER.capsules;
    for (const [finish, shape] of each(shapes)) {
      const mesh = name === 'spokes' ? new Mesh(geometry(shape), materials[finish]) : new InstancedMesh(geometry(shape), materials[finish], n);
      mesh.castShadow = casts(finish);
      mesh.receiveShadow = true;
      if (mesh instanceof InstancedMesh) {
        mesh.boundingSphere = new Sphere(new Vector3(), FLYER.capsuleRadius + 5);
        for (let i = 0; i < n; i++) mesh.setMatrixAt(i, at.makeRotationZ((i / n) * Math.PI * 2));
      }
      if (name === 'capsule' && mesh instanceof InstancedMesh) {
        // Every part of a capsule moves together, so they share one list of places.
        if (this.capsules[0]) mesh.instanceMatrix = this.capsules[0].instanceMatrix;
        this.capsules.push(mesh);
        this.group.add(mesh);
      } else this.turning.add(mesh);
    }
  }

  turnTo(angle: number): void {
    this.turning.rotation.z = angle;
    const list = this.capsules[0]!.instanceMatrix;
    for (let i = 0; i < FLYER.capsules; i++) {
      // Moved but never turned, so people inside stay upright.
      const a = angle + (i / FLYER.capsules) * Math.PI * 2;
      at.makeTranslation(Math.cos(a) * FLYER.capsuleRadius, Math.sin(a) * FLYER.capsuleRadius, 0).toArray(list.array, i * 16);
    }
    list.needsUpdate = true;
  }
}

const wheel = { angle: 0, plain: new Wheel(), detailed: new Wheel() };

function turnWheel(app: AppContext, dt: number): void {
  const { x, z } = app.rider.position;
  const away = Math.hypot(x - FLYER.x, z - FLYER.z);
  // On from the north-east and up, over the top, and down towards the city.
  wheel.angle = (wheel.angle + (dt * Math.PI * 2) / FLYER.turn) % (Math.PI * 2);
  for (const name of ['rim', 'spokes', 'capsule'] as const) {
    if (away < FAR + 60) order({ name, close: false }, app);
    if (away < WHEEL_NEAR + AHEAD) order({ name, close: true }, app);
  }
  const close = away < WHEEL_NEAR && wheel.detailed.ready;
  const shown = away > FAR + 60 ? null : close ? wheel.detailed : wheel.plain;
  for (const each of [wheel.plain, wheel.detailed]) each.group.visible = each === shown && each.ready;
  if (shown?.ready) shown.turnTo(wheel.angle);
}

/** Lit letters set into the deck, c with g and a with t. */
function letters(app: AppContext): Mesh {
  const glyphs = decal(256, 128, (c) => {
    ['cg', 'at'].forEach((pair, row) => [...pair].forEach((letter, i) => {
      const [x, y] = [i * 64 + row * 128 + 32, 64];
      c.fillStyle = '#26292b';
      c.beginPath();
      c.arc(x, y, 30, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = i ? '#6fd08a' : '#e0705c';
      c.font = 'bold 50px sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.fillText(letter, x, y - 3);
    }));
  });
  glyphs.emissiveMap = glyphs.map;
  glyphs.emissive.set('#ffffff');
  glyphs.emissiveIntensity = 0.35;
  const centre = station(BRIDGE_LENGTH / 2);
  const planes = LETTERS.map(({ s, pair }) => {
    const p = station(s);
    const plane = new PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2);
    const uv = plane.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) + pair) / 2, uv.getY(i));
    return plane.rotateY(Math.atan2(p.wz, -p.wx)).translate(p.x - centre.x, p.y + 0.012 - centre.y, p.z - centre.z);
  });
  const mesh = new Mesh(mergeGeometries(planes), glyphs);
  mesh.name = 'flyer-helix letters';
  mesh.position.set(centre.x, centre.y, centre.z);
  mesh.receiveShadow = true;
  // Before the glass railings, which the letters are seen through.
  mesh.renderOrder = -1;
  app.scene.add(mesh);
  return mesh;
}

/** The Singapore Flyer, the Helix Bridge, the F1 pit building and the pit straight. */
export default {
  id: 'flyer-helix',
  // The bridge deck, railings and other things to ride on or bump into.
  layers: [{ name: 'flyer-helix', radius: 700 }],
  init(app) {
    materials = createMaterials();
    const axis = new Group();
    axis.name = MIRRORED;
    axis.position.set(FLYER.x, FLYER.hub, FLYER.z);
    axis.rotation.y = Math.atan2(-FLYER.uz, FLYER.ux);
    axis.add(wheel.plain.group, wheel.detailed.group);
    app.scene.add(axis);
    specks = [samples(MIRRORED), samples(DETAIL)];
    app.scene.add(...specks);
    lit = letters(app);
  },
  update(dt, app) {
    setPixel(app.camera.fov, app.renderer.domElement.height);
    // By now every shader has been prepared and used once.
    if (frames < 30 && ++frames === 30) for (const group of specks) group.visible = false;
    const { x, z } = app.rider.position;
    lit.visible = Math.hypot(lit.position.x - x, lit.position.z - z) < LETTERS_SEEN || frames < 30;
    choose(app);
    turnWheel(app, dt);
  },
} satisfies AppModule;
