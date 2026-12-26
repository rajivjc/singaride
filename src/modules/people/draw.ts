import {
  BufferAttribute, DynamicDrawUsage, Group, InstancedBufferGeometry, InstancedInterleavedBuffer, InterleavedBufferAttribute, Mesh, MeshBasicMaterial,
  PlaneGeometry, type BufferGeometry, type Material, type Vector3,
} from 'three';
import { shadowOnly } from '../../look/cast.ts';
import { LIGHTER } from './body.ts';
import type { Look } from './looks.ts';
import { PIECES } from './pieces.ts';
import { shareOut } from './wardrobe.ts';
import { createPatchMaterial, createPeopleMaterial, createPeopleShadowMaterial } from './material.ts';

/** Everything the picture needs to know about one person this frame. */
export interface Figure {
  look: Look;
  /** From poseBits. */
  pose: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  /** Radians through a stride, or a turn of the pedals. */
  phase: number;
  /** 0 standing, 1 full stride. */
  stride: number;
  lean: number;
  headTurn: number;
  headTilt: number;
  /** 0 in the shade of a building, 1 in the sun. */
  sunlit: number;
}

/**
 * Metres at which each simpler model takes over, how many of each fit, and how many draws they may take.
 * The nearest have one each, because their clothes have the most corners. The others share theirs:
 * see wardrobe.ts.
 */
const LEVELS = [{ to: 10, room: 8, draws: 8 }, { to: 26, room: 40, draws: 7 }, { to: 60, room: 110, draws: 4 }, { to: Infinity, room: 330, draws: 2 }] as const;
/** Someone this near casts a real shadow, which can fall into the picture from outside it. */
export const SHADOW_REACH = LEVELS[0].to;
/** Moving things cast real shadows only this near. See light.ts. */
const SHADOW_NEAR = 8;
const FLOATS = 12;
const INTS = 8;
/** Frames after which clothes are shared out again, because other people have come near. */
const SHARE_AGAIN = 30;

/** The corners of each piece of a model, by its bit. */
function cornersByPiece(model: BufferGeometry, all: ArrayLike<number> & Iterable<number> = model.index!.array): Uint16Array[] {
  const part = model.getAttribute('part');
  const lists: number[][] = Array.from({ length: Object.keys(PIECES).length }, () => []);
  for (const corner of all) lists[part.getW(corner)]!.push(corner);
  return lists.map((l) => Uint16Array.from(l));
}

/** Puts people in much the same clothes next to each other: first by what is on their legs, then by top, then by hair and hat. */
const outfit = (mask: number): number => ((mask >>> 5) & 63) * 32768 + (mask & 31) * 1024 + ((mask >>> 11) & 1023);

/** Some pieces, drawn for everyone who wears any of them. */
class Outfits {
  readonly mesh: Mesh;
  private readonly floats: InstancedInterleavedBuffer;
  private readonly ints: InstancedInterleavedBuffer;
  private readonly geometry: InstancedBufferGeometry;
  private readonly versions: Uint16Array[][];
  /** The pieces in the index now, as a mask, and in which version. */
  private held = 0;
  private version = 0;
  count = 0;

  /** With `shadow`, this level is seen only as the shadow it casts. */
  constructor(model: BufferGeometry, versions: Uint16Array[][], room: number, material: Material, shadow: Material | null = null) {
    const g = new InstancedBufferGeometry();
    for (const name of ['position', 'normal', 'part', 'tone']) g.setAttribute(name, model.getAttribute(name));
    this.versions = versions;
    g.setIndex(new BufferAttribute(new Uint16Array(model.index!.count), 1).setUsage(DynamicDrawUsage));
    this.floats = new InstancedInterleavedBuffer(new Float32Array(room * FLOATS), FLOATS).setUsage(DynamicDrawUsage) as InstancedInterleavedBuffer;
    this.ints = new InstancedInterleavedBuffer(new Uint32Array(room * INTS), INTS).setUsage(DynamicDrawUsage) as InstancedInterleavedBuffer;
    ['place', 'build', 'bearing'].forEach((n, i) => g.setAttribute(n, new InterleavedBufferAttribute(this.floats, 4, i * 4)));
    ['look', 'paint'].forEach((n, i) => g.setAttribute(n, new InterleavedBufferAttribute(this.ints, 4, i * 4)));
    this.geometry = g;
    this.mesh = new Mesh(g, material);
    // People are all around the rider, so there is no useful bounding box.
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.receiveShadow = true;
    if (shadow) {
      shadowOnly(this.mesh, 'near');
      this.mesh.customDepthMaterial = shadow;
    }
  }

  add(f: Figure): void {
    const a = this.floats.array as Float32Array;
    const b = this.ints.array as Uint32Array;
    const i = this.count * FLOATS;
    const j = this.count * INTS;
    const { look } = f;
    a[i] = f.x;
    a[i + 1] = f.y;
    a[i + 2] = f.z;
    a[i + 3] = f.yaw;
    a[i + 4] = look.scale;
    a[i + 5] = look.girth;
    a[i + 6] = look.head;
    a[i + 7] = f.phase;
    a[i + 8] = f.stride;
    a[i + 9] = f.lean;
    a[i + 10] = f.headTurn;
    a[i + 11] = f.headTilt;
    b[j] = look.mask;
    b[j + 1] = f.pose;
    b[j + 2] = look.skin;
    b[j + 3] = look.top;
    b[j + 4] = look.bottom;
    b[j + 5] = look.hair;
    b[j + 6] = look.shoes;
    b[j + 7] = look.accent;
    this.count++;
  }

  /** Empties the draw, and sets which pieces it sends for each person added after this. */
  start(pieces: number, version = 0): void {
    this.count = 0;
    if (pieces === 0 || (pieces === this.held && version === this.version)) return;
    this.held = pieces;
    this.version = version;
    const index = this.geometry.index!;
    let n = 0;
    this.versions[version]!.forEach((corners, bit) => {
      if (((pieces >>> bit) & 1) === 0) return;
      (index.array as Uint16Array).set(corners, n);
      n += corners.length;
    });
    this.geometry.setDrawRange(0, n);
    index.clearUpdateRanges();
    index.addUpdateRange(0, n);
    index.needsUpdate = true;
  }

  end(): void {
    this.geometry.instanceCount = this.count;
    this.mesh.visible = this.count > 0;
    for (const [buffer, size] of [[this.floats, FLOATS], [this.ints, INTS]] as const) {
      buffer.clearUpdateRanges();
      buffer.addUpdateRange(0, this.count * size);
      buffer.needsUpdate = true;
    }
  }
}

/** Everyone drawn with one model. */
class Level {
  readonly groups: Outfits[];
  private readonly people: { f: Figure; version: number }[] = [];
  private readonly room: number;
  private readonly triangles: number[];
  /** With a draw for each person, nothing is sent that isn't worn, and each can have their own version of the model. */
  private readonly alone: boolean;
  /** The pieces that each draw sends, those in any of them, and for how many frames. */
  private shares: number[] = [];
  private shared = 0;
  private age = 0;

  constructor(model: BufferGeometry, room: number, draws: number, material: Material, shadow: Material | null = null) {
    this.room = room;
    this.alone = draws >= room;
    const pieces = cornersByPiece(model);
    this.triangles = pieces.map((corners) => corners.length / 3);
    const lighter = (model.userData.lighter ?? []) as Uint16Array[];
    const versions = [pieces, ...lighter.map((index) => cornersByPiece(model, index))];
    this.groups = Array.from({ length: draws }, () => new Outfits(model, versions, this.alone ? 1 : room, material, shadow));
  }

  start(): void {
    this.people.length = 0;
  }

  add(f: Figure, version = 0): boolean {
    if (this.people.length >= this.room) return false;
    this.people.push({ f, version });
    return true;
  }

  end(): void {
    const { people, groups } = this;
    if (this.alone) {
      // In the same order every frame, so that few draws change their clothes.
      people.sort((a, b) => outfit(a.f.look.mask) - outfit(b.f.look.mask));
      groups.forEach((g, i) => {
        const one = people[i];
        g.start(one ? one.f.look.mask >>> 0 : 0, one?.version);
        if (one) g.add(one.f);
        g.end();
      });
      return;
    }
    let worn = 0;
    for (const { f } of people) worn |= f.look.mask;
    if (++this.age >= SHARE_AGAIN || (worn & ~this.shared) !== 0) {
      this.age = 0;
      this.shared = worn;
      this.shares = shareOut(people.map(({ f }) => f.look.mask), this.triangles, groups.length);
    }
    groups.forEach((g, i) => {
      const pieces = this.shares[i] ?? 0;
      g.start(pieces);
      for (const { f } of people) if ((f.look.mask & pieces) !== 0) g.add(f);
      g.end();
    });
  }
}

/** Draws everyone in a few draws for each level of detail, and one for the patches of shade. */
export class PeopleView {
  readonly group = new Group();
  private levels: Level[] = [];
  private shadows!: Level;
  private readonly patches: Mesh;
  private readonly patchData: InstancedInterleavedBuffer;
  private readonly patchGeometry = new InstancedBufferGeometry();
  private patchCount = 0;
  /** Below 1, the simpler models take over nearer than usual. */
  reach = 1;
  /** Everyone near gets the finest model. For photos, which can be zoomed in. */
  finest = false;

  constructor(sun: Vector3) {
    this.group.name = 'people';
    const plane = new PlaneGeometry(1, 1);
    this.patchGeometry.setAttribute('position', plane.getAttribute('position'));
    this.patchGeometry.setIndex(plane.index);
    this.patchData = new InstancedInterleavedBuffer(new Float32Array(450 * 6), 6).setUsage(DynamicDrawUsage) as InstancedInterleavedBuffer;
    this.patchGeometry.setAttribute('spot', new InterleavedBufferAttribute(this.patchData, 4, 0));
    this.patchGeometry.setAttribute('depth', new InterleavedBufferAttribute(this.patchData, 2, 4));
    this.patches = new Mesh(this.patchGeometry, createPatchMaterial(sun));
    this.patches.frustumCulled = false;
    this.patches.matrixAutoUpdate = false;
    this.group.add(this.patches);
  }

  /** Takes the models from `sculpt`, one for each level of detail. Nobody can be drawn before this. */
  furnish(models: readonly BufferGeometry[]): void {
    const material = createPeopleMaterial();
    this.levels = LEVELS.map(({ room, draws }, i) => new Level(models[i]!, room, draws, material));
    // Fingers and folds don't show in a shadow, so the second model casts it for the first.
    this.shadows = new Level(models[1]!, LEVELS[0].room, 3, new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), createPeopleShadowMaterial());
    this.group.add(...[...this.levels, this.shadows].flatMap((l) => l.groups.map((g) => g.mesh)));
  }

  /**
   * Figures nearest first, so that the best models go to the closest. `away` is each one's distance.
   * Those not `seen` are outside the picture, and only their shadows are drawn.
   */
  show(figures: readonly Figure[], away: ArrayLike<number>, seen?: readonly boolean[]): void {
    for (const l of this.levels) l.start();
    this.shadows.start();
    this.patchCount = 0;
    const p = this.patchData.array as Float32Array;
    figures.forEach((f, n) => {
      const d = away[n]!;
      if (seen && !seen[n]) {
        if (d < LEVELS[0].to * this.reach) this.shadows.add(f);
        return;
      }
      let level = LEVELS.findIndex(({ to }) => d < to * this.reach);
      const version = this.finest ? 0 : LIGHTER.filter(({ from }) => d >= from * this.reach).length;
      while (level < this.levels.length && !this.levels[level]!.add(f, version)) level++;
      if (level === 0) this.shadows.add(f);
      // Swimmers lie in the water, where no shade falls under them.
      if (this.patchCount >= 450 || f.look.legs === 'swim') return;
      const i = this.patchCount++ * 6;
      p[i] = f.x;
      p[i + 1] = f.y;
      p[i + 2] = f.z;
      p[i + 3] = 1.7 * f.look.scale;
      const real = level === 0 ? 1 - Math.min(1, Math.max(0, d - SHADOW_NEAR + 1.5) / 1.5) : 0;
      p[i + 4] = 0.5 * f.sunlit * (1 - real);
      p[i + 5] = 0.42 * (1 - real * 0.5);
    });
    for (const l of this.levels) l.end();
    this.shadows.end();
    this.patchGeometry.instanceCount = this.patchCount;
    this.patches.visible = this.patchCount > 0;
    this.patchData.clearUpdateRanges();
    this.patchData.addUpdateRange(0, this.patchCount * 6);
    this.patchData.needsUpdate = true;
  }
}
