import {
  DoubleSide, DynamicDrawUsage, Frustum, Group, InstancedBufferAttribute, InstancedMesh, MathUtils, MeshBasicMaterial,
  PerspectiveCamera, Sphere, Vector3, type BufferGeometry, type Material,
} from 'three';
import { castTogether, shadowOnly, type ShadowMap } from '../../look/cast.ts';
import { SHADOWS } from '../../look/light.ts';
import { SUN_DIRECTION } from '../../look/sky.ts';
import { NO_FAR_SHADOW } from '../../world/build.ts';
import { tileOrigin } from '../../world/grid.ts';
import type { Tile } from '../../world/tilefile.ts';
import { ARCHING, ARCHING_NAME, KINDS, KIND_IDS, RESORT, YELLOW_NAME, isShrub, ranges, type KindId } from './catalogue.ts';
import { hash } from './random.ts';
import { plainShape } from './species.ts';

/** Shrubs are too small to see beyond this. */
const SHRUB_REACH = 220;
/** Metres beyond which nobody can tell a shrub's shadow from the shade of the wood around it. */
const SHRUB_SHADE = 40;
/** Plants are sorted again after turning this far, in degrees, as well as after RESORT metres. */
const TURN = 5;
/** Wind can move leaves out of a plant's own shape by about this many metres. */
const SWAY = 1;

/** The widest shadow map gets plain shapes. Shrubs are too small to show in it. */
const FAR = SHADOWS.find((s) => s.name === 'far')!;
/** How far the rider goes before the list of trees that can cast into that map is made again. */
const RECAST = 30;
const MAPS = { close: SHADOWS.find((s) => s.name === 'close')!, middle: SHADOWS.find((s) => s.name === 'middle')! };
/** The map is square, trails the rider by up to a step, and catches shadows of trees a little outside it. */
const CAST_REACH = FAR.reach * Math.SQRT2 + FAR.step + 40 + RECAST;

/**
 * The sun is low, so a map reaches much further along the ground towards it than to
 * the sides, and a tree well outside a map's reach can still cast a shadow into it.
 * This tells whether a plant can, for any place the rider gets to before the plants
 * are sorted again and the map follows. `dx` and `dz` are from the rider to the plant.
 */
export function castsInto(map: 'close' | 'middle', id: KindId, scale: number, dx: number, dz: number): boolean {
  const { reach, step } = MAPS[map];
  const { crown, height } = KINDS[id];
  const { wide = 1, lean = 0 } = ARCHING[id] ?? {};
  const { x, y, z } = SUN_DIRECTION;
  const flat = Math.sqrt(x * x + z * z);
  const room = reach + (crown * wide + height * lean) * scale + step + RESORT;
  if (Math.abs(dx * z - dz * x) / flat > room) return false;
  // How far down the map the foot is, and how much higher in it the top is.
  const foot = ((dx * x + dz * z) / flat) * y;
  return foot > -room && foot - height * scale * flat < room;
}

/** What makes green leaves yellow-green. */
const YELLOW = [1.75, 1.4, 0.55] as const;

interface Plants {
  x: number;
  z: number;
  /** One column-major matrix per plant, in world space. */
  matrices: Float32Array;
  tints: Float32Array;
}

/** Which plants the rider can see, with room to move and turn a little before asking again. */
class Sight {
  readonly position = new Vector3();
  readonly direction = new Vector3();
  private fov = 0;
  private aspect = 0;
  private wide = new PerspectiveCamera();
  private frustum = new Frustum();
  private sphere = new Sphere();
  private now = new Vector3();

  /** Whether what was sorted for the last `look` still holds for this camera. */
  covers(camera: PerspectiveCamera): boolean {
    camera.getWorldDirection(this.now);
    if (this.now.dot(this.direction) < Math.cos(TURN * MathUtils.DEG2RAD)) return false;
    if (camera.fov > this.fov + 1 || camera.aspect !== this.aspect) return false;
    return this.now.setFromMatrixPosition(camera.matrixWorld).distanceTo(this.position) < RESORT;
  }

  look(camera: PerspectiveCamera): void {
    camera.getWorldDirection(this.direction);
    this.position.setFromMatrixPosition(camera.matrixWorld);
    this.fov = camera.fov;
    this.aspect = camera.aspect;
    this.wide.copy(camera, false);
    // Tilting the head turns the corners, so this leaves more room than the turn alone needs.
    const up = Math.tan(((camera.fov / 2 + TURN * 2) * MathUtils.DEG2RAD));
    const across = Math.tan(Math.atan(Math.tan((camera.fov / 2) * MathUtils.DEG2RAD) * camera.aspect) + TURN * 2 * MathUtils.DEG2RAD);
    this.wide.fov = 2 * Math.atan(up) * MathUtils.RAD2DEG;
    this.wide.aspect = across / up;
    this.wide.updateProjectionMatrix();
    camera.matrixWorld.decompose(this.wide.position, this.wide.quaternion, this.wide.scale);
    this.wide.updateMatrixWorld(true);
    this.frustum.setFromProjectionMatrix(this.wide.projectionMatrix.multiply(this.wide.matrixWorldInverse));
  }

  /** `shape` is the sphere around the plant's model. */
  sees(m: Float32Array, at: number, shape: Sphere): boolean {
    const i = at * 16;
    const scale = m[i + 5]!;
    const { x, y, z } = shape.center;
    this.sphere.center.set(
      m[i]! * x + m[i + 4]! * y + m[i + 8]! * z + m[i + 12]!, scale * y + m[i + 13]!,
      m[i + 2]! * x + m[i + 6]! * y + m[i + 10]! * z + m[i + 14]!,
    );
    // Arching trees are wider than they are high, and lean.
    const across = Math.sqrt(m[i]! ** 2 + m[i + 2]! ** 2) + Math.sqrt(m[i + 4]! ** 2 + m[i + 6]! ** 2);
    this.sphere.radius = Math.max(scale, across) * shape.radius + SWAY + RESORT;
    return this.frustum.intersectsSphere(this.sphere);
  }
}

/** Every plant of one kind drawn with one model. */
class Pool {
  private mesh: InstancedMesh | null = null;
  private group: Group;
  private geometry: BufferGeometry;
  private material: Material;
  /** Never seen, and only casts shadows into this map. */
  private castOnly: ShadowMap | null;
  /** Whether what is drawn casts shadows too. */
  private casts: boolean;
  private sight: Sight;
  /** The plants in sight come first. This is how many there are. */
  private inSight = 0;

  constructor(group: Group, geometry: BufferGeometry, material: Material, sight: Sight, { castOnly = null, casts = false }: { castOnly?: ShadowMap | null; casts?: boolean } = {}) {
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    this.sight = sight;
    this.group = group;
    this.geometry = geometry;
    this.material = material;
    this.castOnly = castOnly;
    this.casts = casts;
  }

  fill(all: { from: Plants; at: number }[], looking: boolean): void {
    const shape = this.geometry.boundingSphere!;
    if (all.length > (this.mesh?.instanceMatrix.count ?? 0)) this.grow(Math.ceil(all.length * 1.5) + 8);
    const mesh = this.mesh;
    if (!mesh) return;
    const matrices = mesh.instanceMatrix.array as Float32Array;
    const tints = mesh.instanceColor!.array as Float32Array;
    // Those in sight go in from the front, and the others from the back.
    let [front, back] = [0, all.length];
    for (const { from, at } of all) {
      const i = !looking || this.sight.sees(from.matrices, at, shape) ? front++ : --back;
      for (let k = 0; k < 16; k++) matrices[i * 16 + k] = from.matrices[at * 16 + k]!;
      for (let k = 0; k < 3; k++) tints[i * 3 + k] = from.tints[at * 3 + k]!;
    }
    this.inSight = front;
    mesh.count = all.length;
    mesh.visible = all.length > 0;
    for (const [a, size] of [[mesh.instanceMatrix, 16], [mesh.instanceColor!, 3]] as const) {
      a.clearUpdateRanges();
      a.addUpdateRange(0, all.length * size);
      a.needsUpdate = true;
    }
  }

  private grow(capacity: number): void {
    if (this.mesh) {
      this.group.remove(this.mesh);
      this.mesh.dispose();
    }
    const mesh = new InstancedMesh(this.geometry, this.material, capacity);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(DynamicDrawUsage);
    // Plants are all around the rider, so there is no useful bounding box.
    mesh.frustumCulled = false;
    mesh.matrixAutoUpdate = false;
    this.group.add(mesh);
    this.mesh = mesh;
    if (this.castOnly) {
      shadowOnly(mesh, this.castOnly);
      return;
    }
    mesh.castShadow = this.casts;
    mesh.receiveShadow = true;
    mesh.layers.set(NO_FAR_SHADOW);
    let count = 0;
    // Plants out of sight are at the end of the list, and only a camera that turned further needs them.
    mesh.onBeforeRender = (_renderer, _scene, camera) => {
      count = mesh.count;
      if (camera instanceof PerspectiveCamera && this.sight.covers(camera)) mesh.count = this.inSight;
    };
    mesh.onAfterRender = () => {
      mesh.count = count;
    };
  }
}

/** Reads plants out of a tile and places them in the world. */
export function readPlants(tile: Tile): Map<KindId, Plants> {
  const origin = tileOrigin(tile.tx, tile.ty);
  const read = new Map<KindId, { matrices: number[]; tints: number[] }>();
  for (const { model: name, transform: t } of tile.instances ?? []) {
    const yellow = name.endsWith(YELLOW_NAME);
    const model = yellow ? name.slice(0, -YELLOW_NAME.length) : name;
    const id = KIND_IDS.find((k) => model === KINDS[k].name || model === KINDS[k].name + ARCHING_NAME);
    if (!id) continue;
    const arching = model === KINDS[id].name ? undefined : ARCHING[id];
    let plants = read.get(id);
    if (!plants) read.set(id, plants = { matrices: [], tints: [] });
    for (let i = 0; i < t.length; i += 5) {
      const [x, y, z, yaw, scale] = t.subarray(i, i + 5) as unknown as [number, number, number, number, number];
      // An arching tree's yaw is the way it leans. It is turned at random, so that a row doesn't look like copies.
      const turn = arching ? hash(x * 64, z * 64, 3) * Math.PI * 2 : yaw;
      const wide = scale * (arching?.wide ?? 1);
      const lean = arching ? scale * arching.lean * (0.75 + 0.5 * hash(x * 64, z * 64, 4)) : 0;
      const [c, s] = [Math.cos(turn) * wide, Math.sin(turn) * wide];
      plants.matrices.push(c, 0, -s, 0, Math.cos(yaw) * lean, scale, -Math.sin(yaw) * lean, 0, s, 0, c, 0, origin.x + x, y, origin.z + z, 1);
      // No two trees are quite the same green.
      const light = 0.86 + 0.26 * hash(x * 64, z * 64, 1);
      const warm = (hash(x * 64, z * 64, 2) - 0.5) * 0.16;
      const [red, green, blue] = yellow ? YELLOW : [1, 1, 1];
      plants.tints.push(light * (1 + warm) * red, light * green, light * (1 - warm) * blue);
    }
  }
  return new Map([...read].map(([id, p]) => [id, {
    x: origin.x + 128, z: origin.z + 128, matrices: new Float32Array(p.matrices), tints: new Float32Array(p.tints),
  }]));
}

/** Draws every loaded plant, using simpler models further away. */
export class Forest {
  readonly group = new Group();
  private tiles = new Map<string, Map<KindId, Plants>>();
  private pools = new Map<KindId, Pool[]>();
  private casters = new Map<KindId, Pool>();
  /**
   * What casts shadows into the two smaller maps, with two models each. Only plants that can
   * reach the map are in these, or a small map would draw every tree for 190 m around. The
   * middle map has a pixel every 7 cm, too few to show the leaves of the best model.
   */
  private casting = new Map<KindId, Record<'close' | 'middle', Pool[]>>();
  private sortedAt: { x: number; z: number } | null = null;
  private castAt: { x: number; z: number } | null = null;
  private sight = new Sight();
  /** For each kind, the plants to draw with each model. */
  private lists = new Map<KindId, { from: Plants; at: number }[][]>();
  /** Simpler models start at this much of the usual distance. */
  private closeness = 1;

  constructor(models: (id: KindId) => BufferGeometry[], material: Material) {
    this.group.name = 'trees';
    // Riding moves trees from one model to another.
    castTogether(this.group);
    const shade = new MeshBasicMaterial({ side: DoubleSide });
    for (const id of KIND_IDS) {
      const shapes = models(id);
      // What has a single model is too low for a list of its own.
      const single = shapes.length === 1;
      this.pools.set(id, shapes.map((g) => new Pool(this.group, g, material, this.sight, { casts: single })));
      if (!isShrub(id)) this.casters.set(id, new Pool(this.group, plainShape(id, shapes[2]!), shade, this.sight, { castOnly: 'far' }));
      const cast = (castOnly: 'close' | 'middle', first: number): Pool[] =>
        shapes.slice(first, first + 2).map((g) => new Pool(this.group, g, material, this.sight, { castOnly }));
      if (!single) this.casting.set(id, { close: cast('close', 0), middle: cast('middle', 1) });
    }
  }

  add(id: string, tile: Tile): void {
    this.tiles.set(id, readPlants(tile));
    this.sortedAt = this.castAt = null;
  }

  remove(id: string): void {
    if (this.tiles.delete(id)) this.sortedAt = this.castAt = null;
  }

  simplify(closeness: number): void {
    this.closeness = closeness;
    this.sortedAt = null;
  }

  update(x: number, z: number, camera?: PerspectiveCamera): void {
    const still = this.sortedAt && Math.hypot(x - this.sortedAt.x, z - this.sortedAt.z) < RESORT;
    if (still && (!camera || this.sight.covers(camera))) return;
    if (camera) this.sight.look(camera);
    if (!still) this.sort(x, z);
    for (const [id, pools] of this.pools) {
      pools.forEach((pool, detail) => pool.fill(this.lists.get(id)![detail]!, camera !== undefined));
    }
  }

  /** Chooses a model for every plant by how far away it is. */
  private sort(x: number, z: number): void {
    this.sortedAt = { x, z };
    if (!this.castAt || Math.hypot(x - this.castAt.x, z - this.castAt.z) >= RECAST) {
      this.castAt = { x, z };
      for (const [id, pool] of this.casters) pool.fill(this.within(id, x, z, CAST_REACH), false);
    }
    for (const id of KIND_IDS) {
      const until = ranges(id).map((d) => d * this.closeness);
      const reach = isShrub(id) ? SHRUB_REACH : Infinity;
      const lists: { from: Plants; at: number }[][] = [[], ...until.map(() => [])];
      const shade = isShrub(id) ? SHRUB_SHADE : Infinity;
      /** For each model, the plants near enough to cast a shadow that shows. A wooded hill has 20,000 shrubs, and few are. */
      const near: { from: Plants; at: number }[][] = lists.map(() => []);
      for (const p of this.within(id, x, z, reach)) {
        let detail = 0;
        for (const d of until) if (p.d >= d) detail++;
        lists[detail]!.push(p);
        if (p.d <= shade) near[detail]!.push(p);
      }
      this.lists.set(id, lists);
      const casting = this.casting.get(id);
      if (!casting) continue;
      const into = (map: 'close' | 'middle') => ({ from, at }: { from: Plants; at: number }): boolean => {
        const m = from.matrices;
        return castsInto(map, id, m[at * 16 + 5]!, m[at * 16 + 12]! - x, m[at * 16 + 14]! - z);
      };
      // Creepers stand close together before a wall that casts the same shadow, so plain ones will do.
      const plain = id === 'thicket' || id === 'redThicket';
      for (const [map, split] of [['close', plain ? 0 : 1], ['middle', plain ? 0 : 2]] as const) {
        const [better, plainer] = casting[map];
        better!.fill(near.slice(0, split).flat().filter(into(map)), false);
        plainer!.fill(near.slice(split).flat().filter(into(map)), false);
      }
    }
  }

  /** Every plant of a kind up to `reach` metres away, and how far each is. */
  private within(id: KindId, x: number, z: number, reach: number): { from: Plants; at: number; d: number }[] {
    const out: { from: Plants; at: number; d: number }[] = [];
    for (const kinds of this.tiles.values()) {
      const from = kinds.get(id);
      // 182 m is from the middle of a tile to its corner.
      if (!from || Math.hypot(from.x - x, from.z - z) > reach + 182) continue;
      for (let at = 0; at < from.tints.length / 3; at++) {
        const [dx, dz] = [from.matrices[at * 16 + 12]! - x, from.matrices[at * 16 + 14]! - z];
        const d = Math.sqrt(dx * dx + dz * dz);
        if (d < reach) out.push({ from, at, d });
      }
    }
    return out;
  }
}
