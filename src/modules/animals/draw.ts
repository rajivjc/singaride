import {
  DataTexture, DynamicDrawUsage, FloatType, Group, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, MeshBasicMaterial,
  PlaneGeometry, RGBAFormat, type BufferGeometry, type Material, type Vector3,
} from 'three';
import { shadowOnly } from '../../look/cast.ts';
import type { ModelPart } from '../bike/modelfile.ts';
import { createAnimalMaterial, createAnimalShadowMaterial, createShadeMaterial } from './material.ts';
import { KINDS, MOST_BONES, type Kind } from './rigs.ts';

/** The most animals drawn at once. */
export const MOST = 72;
/** How far off each simpler model takes over, against the animal's size, and how many fit. */
const LEVELS = [{ to: 9, room: 8 }, { to: 34, room: 24 }, { to: Infinity, room: MOST }] as const;
const SIZE: Record<Kind, number> = { mynah: 0.23, pigeon: 0.3, egret: 0.6, otter: 0.55, cat: 0.5 };
/** Moving things cast real shadows only this near. See look/light.ts. */
const SHADOW_NEAR = 8;
const ROW = MOST_BONES * 12;

/** What the picture needs to know about one animal this frame. */
export interface Sight {
  kind: Kind;
  /** Cats: one of COATS. Pigeons: 0 grey, 1 dark, 2 red-brown, 3 patched. */
  coat: number;
  /** 0 to 1, its own for life. */
  own: number;
  /** 0 dry, 1 just out of the water. */
  wet: number;
  away: number;
  /** Writes its bones into the table. */
  pose(out: Float32Array, offset: number): void;
  /** Its shade: place, facing, half its length and width, and strength. `swim` is seconds of swimming, for the wake. */
  x: number;
  /** Height of its feet, and of what is under it. */
  y: number;
  ground: number;
  z: number;
  yaw: number;
  long: number;
  wide: number;
  shade: number;
  swim: number;
}

/** Rings that spread on the water where something went in. */
export interface Ring { x: number; y: number; z: number; age: number; size: number }
const RINGS = 24;

class Level {
  readonly mesh: Mesh;
  private readonly geometry = new InstancedBufferGeometry();
  private readonly who: InstancedInterleavedBuffer;
  private readonly room: number;
  count = 0;

  constructor(name: string, model: BufferGeometry, room: number, material: Material, shadow: Material | null = null) {
    this.room = room;
    const g = this.geometry;
    for (const [key, value] of Object.entries(model.attributes)) g.setAttribute(key, value);
    g.setIndex(model.index);
    this.who = new InstancedInterleavedBuffer(new Float32Array(room * 4), 4).setUsage(DynamicDrawUsage) as InstancedInterleavedBuffer;
    g.setAttribute('who', new InterleavedBufferAttribute(this.who, 4, 0));
    g.instanceCount = 0;
    this.mesh = new Mesh(g, material);
    this.mesh.name = name;
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.receiveShadow = true;
    if (shadow) {
      shadowOnly(this.mesh, 'near');
      this.mesh.customDepthMaterial = shadow;
    }
  }

  add(row: number, s: Sight): boolean {
    if (this.count >= this.room) return false;
    this.who.array.set([row, s.coat, KINDS.indexOf(s.kind) + Math.min(0.99, s.own), s.wet], this.count++ * 4);
    return true;
  }

  end(): void {
    this.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    if (this.count) {
      this.who.clearUpdateRanges();
      this.who.addUpdateRange(0, this.count * 4);
      this.who.needsUpdate = true;
    }
  }
}

/** One draw for each kind at each level of detail that is in view, and one for all their shade. */
export class AnimalView {
  readonly group = new Group();
  private readonly table = new Float32Array(MOST * MOST_BONES * 12);
  private readonly bones: DataTexture;
  private readonly levels: Record<Kind, Level[]>;
  private readonly shadows: Record<Kind, Level>;
  private readonly shade: Mesh;
  private readonly spots: InstancedInterleavedBuffer;
  private readonly spotGeometry = new InstancedBufferGeometry();

  constructor(models: Map<string, ModelPart>, sun: Vector3) {
    this.group.name = 'animals';
    this.bones = new DataTexture(this.table, MOST_BONES * 3, MOST, RGBAFormat, FloatType);
    const material = createAnimalMaterial(this.bones);
    const hidden = new MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    const depth = createAnimalShadowMaterial(this.bones);
    const part = (name: string): ModelPart => {
      const found = models.get(name);
      if (!found) throw new Error(`The animals' file has no ${name}`);
      return found;
    };
    const each = <T>(make: (kind: Kind) => T): Record<Kind, T> => Object.fromEntries(KINDS.map((k) => [k, make(k)])) as Record<Kind, T>;
    this.levels = each((kind) => [part(kind).full, part(kind).mid, part(`${kind}-far`).full].map((g, i) => new Level(`${kind}-${i}`, g, LEVELS[i]!.room, material)));
    this.shadows = each((kind) => new Level(`${kind}-shadow`, part(`${kind}-far`).full, 16, hidden, depth));
    const plane = new PlaneGeometry(1, 1);
    this.spotGeometry.setAttribute('position', plane.getAttribute('position'));
    this.spotGeometry.setIndex(plane.index);
    this.spots = new InstancedInterleavedBuffer(new Float32Array((MOST + RINGS) * 8), 8).setUsage(DynamicDrawUsage) as InstancedInterleavedBuffer;
    this.spotGeometry.setAttribute('spot', new InterleavedBufferAttribute(this.spots, 4, 0));
    this.spotGeometry.setAttribute('shape', new InterleavedBufferAttribute(this.spots, 4, 4));
    this.shade = new Mesh(this.spotGeometry, createShadeMaterial(sun));
    this.shade.name = 'animal-shade';
    this.shade.frustumCulled = false;
    this.shade.matrixAutoUpdate = false;
    this.group.add(...KINDS.flatMap((k) => [...this.levels[k].map((l) => l.mesh), this.shadows[k].mesh]), this.shade);
    this.show([]);
  }

  /** Nearest first, so that the best models go to the closest. */
  show(sights: readonly Sight[], rings: readonly Ring[] = []): void {
    for (const k of KINDS) for (const l of [...this.levels[k], this.shadows[k]]) l.count = 0;
    let spots = 0;
    const count = Math.min(MOST, sights.length);
    for (let row = 0; row < count; row++) {
      const s = sights[row]!;
      s.pose(this.table, row * ROW);
      const sizes = s.away / SIZE[s.kind];
      const levels = this.levels[s.kind];
      let level = LEVELS.findIndex(({ to }) => sizes < to);
      while (level < levels.length && !levels[level]!.add(row, s)) level++;
      if (s.away < SHADOW_NEAR) this.shadows[s.kind].add(row, s);
      const real = 1 - Math.min(1, Math.max(0, s.away - SHADOW_NEAR + 1.5) / 1.5);
      const strength = s.swim > 0 ? s.shade : s.shade * (1 - real * 0.45);
      if (strength > 0.01) this.spots.array.set([s.x, s.ground, s.z, s.yaw, s.long, s.wide, strength, s.swim], spots++ * 8);
    }
    for (const r of rings.slice(-RINGS)) this.spots.array.set([r.x, r.y, r.z, 0, r.size, r.size, 0.8, -Math.max(0.001, r.age)], spots++ * 8);
    for (const k of KINDS) for (const l of [...this.levels[k], this.shadows[k]]) l.end();
    this.spotGeometry.instanceCount = spots;
    this.shade.visible = spots > 0;
    this.spots.needsUpdate = spots > 0;
    if (count) this.bones.needsUpdate = true;
  }
}
