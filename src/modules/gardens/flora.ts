import { Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Vector3, type BufferGeometry, type Material } from 'three';
import { NO_FAR_SHADOW } from '../../world/build.ts';
import type { Sprite } from '../trees/leaves.ts';
import { random, type Random } from '../trees/random.ts';
import { PlantBuilder, addCrown } from '../trees/shapes.ts';
import { withoutSway } from './plants.ts';

/** Plants that grow only in the Gardens. Sizes are metres at scale 1. */
export const FLORA = ['bed', 'pinkBed', 'yellowBed', 'fern', 'reeds', 'pads', 'heliconia', 'baobab', 'olive', 'cypress', 'cactus', 'agave', 'palm', 'forest'] as const;
export type Flora = (typeof FLORA)[number];

export interface Plant {
  kind: Flora;
  x: number;
  y: number;
  z: number;
  scale: number;
  turn: number;
  /** Multiplies the plant's own colours. */
  tint?: string;
}

const v = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
const UP = v(0, 1, 0);

/** Upright leaf clusters over a patch about 1.6 m across. */
function cushion(b: PlantBuilder, r: Random, sprites: [Sprite, string][], count: number, size: number, spread = 0.62): void {
  const colour = new Color();
  for (let i = 0; i < count; i++) {
    const a = r() * Math.PI * 2;
    const d = Math.sqrt(r()) * spread;
    const [sprite, tint] = sprites[i % sprites.length]!;
    const turn = r() * Math.PI;
    const s = size * (0.75 + r() * 0.5);
    const lean = v(Math.cos(a) * d * 0.7, 1, Math.sin(a) * d * 0.7).normalize();
    const right = v(Math.cos(turn), 0, Math.sin(turn)).multiplyScalar(s);
    b.card(v(Math.cos(a) * d, s * (0.55 + r() * 0.3), Math.sin(a) * d), right, lean.clone().multiplyScalar(s), sprite, v(lean.x, 1, lean.z).normalize(), colour.set(tint), 0.7 + r() * 0.45);
  }
}

/** Long leaves in a ring, arching outwards from `y`. */
function fountain(b: PlantBuilder, r: Random, y: number, count: number, length: number, width: number, rise: number, fall: number, sprite: Sprite, tint: string, parts: number): void {
  const colour = new Color(tint);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + r() * 0.5;
    const l = length * (0.8 + r() * 0.4);
    const path = Array.from({ length: parts + 1 }, (_, k) => {
      const t = k / parts;
      return v(Math.cos(a) * l * t * 0.92, y + l * (rise * t - fall * t * t), Math.sin(a) * l * t * 0.92);
    });
    b.frond(path, width, sprite, colour, 0.75 + r() * 0.35, 0.05);
  }
}

const GROW: Record<Flora, (b: PlantBuilder, r: Random, far: boolean) => void> = {
  bed: (b, r, far) => cushion(b, r, [['broad', '#c8dc9a'], ['feather', '#bcd494'], ['paddle', '#d4e08c']], far ? 5 : 10, far ? 0.75 : 0.5),
  pinkBed: (b, r, far) => cushion(b, r, [['pink', '#ffffff'], ['pink', '#ffe4ec']], far ? 5 : 10, far ? 0.62 : 0.42),
  yellowBed: (b, r, far) => cushion(b, r, [['yellow', '#ffffff'], ['yellow', '#ffe9b8']], far ? 5 : 10, far ? 0.62 : 0.42),
  /** Tree fern: a dark stem with a wide flat crown. */
  fern: (b, r, far) => {
    b.limb([v(0, -0.2, 0), v(0.06, 1.3, 0.04), v(0.02, 2.7, 0)], [0.17, 0.12, 0.13], far ? 4 : 8, new Color('#5a4433'));
    fountain(b, r, 2.65, far ? 7 : 15, 2.3, 0.85, 0.62, 0.72, 'palm', '#bfe08a', far ? 2 : 5);
    if (!far) fountain(b, r, 2.7, 6, 1.4, 0.6, 1.1, 0.7, 'palm', '#d6ee9c', 4);
  },
  reeds: (b, r, far) => {
    const colour = new Color();
    for (let i = 0; i < (far ? 5 : 15); i++) {
      const [a, d, turn] = [r() * 6.3, Math.sqrt(r()) * 0.6, r() * 3.2];
      const h = 0.75 + r() * 0.6;
      const w = far ? 0.3 : 0.15;
      b.card(v(Math.cos(a) * d, h * 0.85, Math.sin(a) * d), v(Math.cos(turn) * w, 0, Math.sin(turn) * w), v((r() - 0.5) * 0.35, h, (r() - 0.5) * 0.35), 'paddle', v(Math.cos(a) * 0.4, 1, Math.sin(a) * 0.4).normalize(), colour.set(i % 4 ? '#c6d48c' : '#d9c98a'), 0.7 + r() * 0.4);
    }
  },
  /** Lily pads lying on the water. */
  pads: (b, r, far) => {
    const green = new Color();
    for (let i = 0; i < (far ? 4 : 9); i++) {
      const [a, d, turn] = [r() * 6.3, Math.sqrt(r()) * 1.7, r() * 6.3];
      const s = (far ? 0.6 : 0.42) * (0.7 + r() * 0.6);
      b.card(v(Math.cos(a) * d, 0.02 + i * 0.004, Math.sin(a) * d), v(Math.cos(turn) * s, 0, Math.sin(turn) * s), v(Math.sin(turn) * s, 0, -Math.cos(turn) * s), i % 5 === 4 ? 'pink' : 'broad', UP, green.set('#b5cf86'), 0.8 + r() * 0.3);
    }
  },
  heliconia: (b, r, far) => {
    fountain(b, r, 0, far ? 5 : 11, 1.9, 0.5, 1.35, 0.62, 'paddle', '#c4dc84', far ? 1 : 4);
    if (!far) cushion(b, r, [['pink', '#ff9c78']], 4, 0.26, 0.4);
  },
  /** A fat smooth trunk with a small crown on stubby branches. */
  baobab: (b, r, far) => {
    const bark = new Color('#9a8878');
    b.limb([v(0, -0.2, 0), v(0, 0.5, 0), v(0.05, 2.4, 0), v(0.1, 4.6, 0.05), v(0.1, 5.8, 0)], [1.35, 1.25, 1.32, 1, 0.62], far ? 7 : 16, bark);
    const clumps = Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * 6.283 + r() * 0.6;
      const d = i ? 1.7 + r() * 1.1 : 0.2;
      return { at: v(Math.cos(a) * d, 7.2 + r() * 1.4, Math.sin(a) * d), radius: 1.05, height: 0.7 };
    });
    for (const c of clumps) b.limb([v(0.1, 5.4, 0), v(c.at.x * 0.55, 6.5, c.at.z * 0.55), c.at], [0.42, 0.2, 0.07], far ? 3 : 7, bark, 0.85);
    addCrown(b, r, clumps, { sprite: 'broad', colour: '#d3dfa6', leaf: 0.55, cards: 130 }, far ? 1 : 0);
  },
  olive: (b, r, far) => {
    const bark = new Color('#7d7263');
    b.limb([v(0, -0.2, 0), v(0.18, 0.8, 0.05), v(-0.1, 1.7, 0.1), v(0.05, 2.3, 0)], [0.42, 0.32, 0.28, 0.2], far ? 5 : 9, bark);
    const clumps = Array.from({ length: 6 }, (_, i) => {
      const a = (i / 6) * 6.283 + r();
      const d = i ? 1.1 : 0;
      return { at: v(Math.cos(a) * d, 3.2 + r() * 0.9, Math.sin(a) * d), radius: 1, height: 0.8 };
    });
    for (const c of clumps) b.limb([v(0.05, 2.1, 0), c.at], [0.13, 0.04], far ? 3 : 5, bark, 0.8);
    addCrown(b, r, clumps, { sprite: 'feather', colour: '#ccd6c4', leaf: 0.5, cards: 170 }, far ? 1 : 0);
  },
  cypress: (b, r, far) => {
    b.limb([v(0, -0.2, 0), v(0, 1.2, 0)], [0.16, 0.13], far ? 4 : 7, new Color('#6d5a48'));
    const clumps = Array.from({ length: 6 }, (_, i) => ({ at: v(0, 1.5 + i * 1.05, 0), radius: 0.85 * (1 - (i / 6) ** 1.6 * 0.75), height: 0.95 }));
    addCrown(b, r, clumps, { sprite: 'feather', colour: '#94b07c', leaf: 0.4, cards: 230 }, far ? 1 : 0);
  },
  cactus: (b, r, far) => {
    const green = new Color('#6f8a55');
    const sides = far ? 5 : 10;
    b.limb([v(0, -0.1, 0), v(0, 1.4, 0), v(0, 2.9, 0), v(0, 3.15, 0)], [0.2, 0.23, 0.2, 0.05], sides, green);
    for (let i = 0; i < 3; i++) {
      const a = i * 2.1 + r();
      const [c, s, h] = [Math.cos(a), Math.sin(a), 0.9 + r() * 0.7];
      b.limb([v(c * 0.15, h, s * 0.15), v(c * 0.55, h + 0.1, s * 0.55), v(c * 0.62, h + 0.6, s * 0.62), v(c * 0.62, h + 1.2, s * 0.62), v(c * 0.62, h + 1.3, s * 0.62)], [0.12, 0.14, 0.14, 0.12, 0.03], Math.max(4, sides - 2), green);
    }
  },
  agave: (b, r, far) => fountain(b, r, 0.02, far ? 8 : 18, 0.95, 0.26, 1.05, 0.35, 'paddle', '#cfdcd6', far ? 1 : 3),
  palm: (b, r, far) => {
    b.limb([v(0, -0.2, 0), v(0.05, 2.5, 0), v(0.15, 5.6, 0.1)], [0.3, 0.2, 0.17], far ? 5 : 9, new Color('#8a7d6b'));
    fountain(b, r, 5.5, far ? 9 : 18, 2.9, 0.95, 0.85, 0.95, 'palm', '#cfe49a', far ? 3 : 6);
  },
  /** A slender rainforest tree, 5.5 m tall, with its leaves in flat layers. */
  forest: (b, r, far) => {
    const bark = new Color('#94866f');
    b.limb([v(0, -0.2, 0), v(0.08, 1.8, 0.05), v(-0.04, 3.6, 0.06), v(0.06, 5, 0)], [0.1, 0.08, 0.06, 0.03], far ? 3 : 6, bark);
    const clumps = Array.from({ length: 6 }, (_, i) => {
      const a = i * 2.4 + r();
      const d = i === 5 ? 0.1 : 0.75 + r() * 0.35;
      return { at: v(Math.cos(a) * d, 1.7 + i * 0.68, Math.sin(a) * d), radius: 1.05 - i * 0.07, height: 0.42 };
    });
    if (!far) for (const c of clumps) b.limb([v(0, c.at.y - 0.35, 0), c.at], [0.035, 0.015], 3, bark, 0.8);
    addCrown(b, r, clumps, { sprite: 'feather', colour: '#a9c886', leaf: 0.44, cards: 104 }, far ? 1 : 0);
  },
};

const made = new Map<string, BufferGeometry>();
function geometry(kind: Flora, far: boolean): BufferGeometry {
  const key = `${kind}${far ? '-far' : ''}`;
  let g = made.get(key);
  if (!g) {
    const b = new PlantBuilder();
    GROW[kind](b, random(FLORA.indexOf(kind) * 97 + 5), far);
    g = withoutSway(b.geometry(), kind === 'baobab' || kind === 'olive' ? 1.4 : 0.5);
    made.set(key, g);
  }
  return g;
}

/** Plants that come and go together. Distances are in metres from the edge of the patch. */
export interface Patch {
  x: number;
  z: number;
  radius: number;
  /** How near the rider must be for the full plants, and for the simple ones. */
  near: number;
  far: number;
  plants(): Plant[];
}

/** Low plants stand so close together that from afar every third one, drawn larger, looks the same. */
const THINNED: ReadonlySet<Flora> = new Set(['bed', 'pinkBed', 'yellowBed', 'reeds', 'pads', 'heliconia', 'agave']);
const THIN_BEYOND = 45;
const THIN = { keep: 3, larger: 1.5 };

/** Where the plants of one kind in one patch stand, ready to copy. */
interface Stand {
  matrices: Float32Array;
  colours: Float32Array;
}
/** What a patch shows: nothing, the full plants, the simple ones, or fewer of those. */
type Shown = -1 | 0 | 1 | 2;

interface Slot {
  patch: Patch;
  /** Null until the rider first comes near enough. */
  stands: { full: Map<Flora, Stand>; thin: Map<Flora, Stand> } | null;
  shown: Shown;
}

const [at, turned, size, matrix, tint] = [new Vector3(), new Quaternion(), new Vector3(), new Matrix4(), new Color()];

function stands(plants: Plant[], larger = 1): Map<Flora, Stand> {
  const out = new Map<Flora, Stand>();
  for (const kind of FLORA) {
    const mine = plants.filter((p) => p.kind === kind);
    if (!mine.length) continue;
    const [matrices, colours] = [new Float32Array(mine.length * 16), new Float32Array(mine.length * 3)];
    mine.forEach((p, i) => {
      matrix.compose(at.set(p.x, p.y, p.z), turned.setFromAxisAngle(UP, p.turn), size.setScalar(p.scale * larger)).toArray(matrices, i * 16);
      const light = 0.88 + 0.24 * (((p.x * 7.13 + p.z * 3.7) % 1) + 1) % 1;
      tint.set(p.tint ?? '#ffffff').multiplyScalar(light).toArray(colours, i * 3);
    });
    out.set(kind, { matrices, colours });
  }
  return out;
}

/** The stands of a patch as they are close by, and thinned out. */
function bothStands(plants: Plant[]): Slot['stands'] {
  const full = stands(plants);
  const low = stands(plants.filter((p, i) => THINNED.has(p.kind) && i % THIN.keep === 0), THIN.larger);
  return { full, thin: new Map([...full].flatMap(([kind, stand]) => (THINNED.has(kind) ? (low.has(kind) ? [[kind, low.get(kind)!] as const] : []) : [[kind, stand] as const]))) };
}

/** Patches change this many metres late on the way out, so that they don't flicker at the edge. */
const SLACK = 6;

/**
 * All the low planting of the Gardens. Each kind is one draw for the full plants and one
 * for the simple ones, however many patches are in reach. The lists are filled again only
 * when a patch comes nearer or goes.
 */
export class Planting {
  readonly root = new Group();
  private readonly slots: Slot[];
  private readonly meshes = new Map<string, InstancedMesh>();
  private readonly material: Material;

  constructor(patches: Patch[], material: Material) {
    this.material = material;
    this.slots = patches.map((patch) => ({ patch, stands: null, shown: -1 }));
  }

  update(x: number, z: number): void {
    let next: { slot: Slot; level: Shown; far: number } | null = null;
    const changed = new Set<string>();
    const mark = (slot: Slot): void => {
      if (slot.shown >= 0) for (const kind of slot.stands!.full.keys()) changed.add(`${kind} ${Math.min(1, slot.shown)}`);
    };
    for (const slot of this.slots) {
      const { patch, shown } = slot;
      const far = Math.max(0, Math.hypot(patch.x - x, patch.z - z) - patch.radius);
      const within = (limit: number, level: number): boolean => far < limit + (shown >= 0 && shown <= level ? SLACK : 0);
      const level: Shown = within(patch.near, 0) ? 0 : within(THIN_BEYOND, 1) ? 1 : within(patch.far, 2) ? 2 : -1;
      if (level === shown) continue;
      if (!slot.stands) {
        // Working out where plants stand takes time, so only the nearest new patch is done in a frame.
        if (level >= 0 && (!next || far < next.far)) next = { slot, level, far };
        continue;
      }
      mark(slot);
      slot.shown = level;
      mark(slot);
    }
    if (next) {
      next.slot.stands = bothStands(next.slot.patch.plants());
      next.slot.shown = next.level;
      mark(next.slot);
    }
    for (const key of changed) this.fill(key, x, z);
  }

  private fill(key: string, x: number, z: number): void {
    const [kind, level] = [key.slice(0, -2) as Flora, Number(key.at(-1))];
    // Nearest first, so that what they hide is not worked out in full.
    const mine = [...this.slots].sort((a, b) => Math.hypot(a.patch.x - x, a.patch.z - z) - Math.hypot(b.patch.x - x, b.patch.z - z)).flatMap(({ shown, stands: made }) => (shown >= 0 && Math.min(1, shown) === level && (shown === 2 ? made!.thin : made!.full).get(kind)) || []);
    const count = mine.reduce((n, s) => n + s.matrices.length / 16, 0);
    let mesh = this.meshes.get(key);
    if (!mesh || mesh.instanceMatrix.count < count) {
      if (mesh) {
        this.root.remove(mesh);
        mesh.dispose();
      }
      // Room to grow, so that it is not made again for each new patch.
      const room = Math.ceil(count * 1.5);
      mesh = new InstancedMesh(geometry(kind, level === 1), this.material, room);
      mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(room * 3), 3);
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      mesh.instanceColor.setUsage(DynamicDrawUsage);
      mesh.castShadow = level === 0;
      mesh.layers.set(NO_FAR_SHADOW);
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      this.meshes.set(key, mesh);
      this.root.add(mesh);
    }
    let i = 0;
    for (const { matrices, colours } of mine) {
      mesh.instanceMatrix.array.set(matrices, i * 16);
      mesh.instanceColor!.array.set(colours, i * 3);
      i += matrices.length / 16;
    }
    mesh.count = count;
    mesh.visible = count > 0;
    for (const attribute of [mesh.instanceMatrix, mesh.instanceColor!]) {
      attribute.clearUpdateRanges();
      attribute.addUpdateRange(0, count * attribute.itemSize);
      attribute.needsUpdate = true;
    }
    if (count) mesh.computeBoundingSphere();
  }
}
