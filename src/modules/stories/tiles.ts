import {
  BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, DynamicDrawUsage, Euler, Group, InstancedBufferAttribute, InstancedMesh, Matrix4,
  MeshBasicMaterial, MeshStandardMaterial, Quaternion, SRGBColorSpace, Vector3, type WebGLRenderer,
} from 'three';
import type { World } from '../../core/module.ts';
import type { District } from './list.ts';
import { SETTLE, SIDE, THICK, settling, standing, type Pose } from './motion.ts';
import { SHEET, cellOf } from './patterns.ts';

export interface Spot {
  x: number;
  z: number;
  /** Any height above the deck, for a tile on a bridge. */
  y?: number;
  turn: number;
  district: District;
  found: boolean;
}

interface Placed extends Spot {
  phase: number;
  /** Null until the ground here has loaded. */
  ground: number | null;
  /** Seconds since it was found, while it settles. */
  settling: number | null;
  from: Pose;
}

/** Metres. Further off, a tile is a few pixels. */
const SEEN = 130;
/** Seconds between looks at which tiles are near. */
const LOOK = 0.4;

/** A flat tile with a gilded, sloping edge, one metre a side, its face towards +z and the same face on its back. */
function tileGeometry(): BufferGeometry {
  const position: number[] = [];
  const uv: number[] = [];
  /** 1 on the edge, which is gilded. */
  const gilt: number[] = [];
  const quad = (points: number[][], edge: number): void => {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const [x, y, z] = points[i] as [number, number, number];
      position.push(x, y, z);
      uv.push(0.5 + x * 0.985, 0.5 + y * 0.985);
      gilt.push(edge);
    }
  };
  const [h, t, worn] = [0.5, THICK / 2, 0.035];
  for (const side of [1, -1]) {
    // Turned round the upright, so that the back is not a mirror image.
    const at = (x: number, y: number, z: number): number[] => [x * side, y, z * side];
    const inner = h - worn;
    quad([at(-inner, -inner, t), at(inner, -inner, t), at(inner, inner, t), at(-inner, inner, t)], 0);
    const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
    ring.forEach(([ax, ay], i) => {
      const [bx, by] = ring[(i + 1) % 4]!;
      quad([at(ax * h, ay * h, t - worn), at(bx * h, by * h, t - worn), at(bx * inner, by * inner, t), at(ax * inner, ay * inner, t)], 1);
      if (side === 1) quad([at(ax * h, ay * h, worn - t), at(bx * h, by * h, worn - t), at(bx * h, by * h, t - worn), at(ax * h, ay * h, t - worn)], 1);
    });
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  geometry.setAttribute('gilt', new BufferAttribute(new Float32Array(gilt), 1));
  geometry.computeVertexNormals();
  return geometry;
}

function glaze(map: CanvasTexture): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ name: 'story-tiles', map, roughness: 0.22, metalness: 0 });
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float gilt;\nattribute vec3 cell;\nvarying vec2 vStory;')
      .replace('#include <uv_vertex>', `#include <uv_vertex>
        vMapUv = (clamp(uv, 0.01, 0.99) + cell.xy) / vec2(${SHEET.across}.0, ${SHEET.down}.0);
        vStory = vec2(gilt, cell.z);`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vStory;')
      .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.47, 0.05), step(0.5, vStory.x));')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, 0.38, step(0.5, vStory.x));')
      // One that waits is lit a little from within, more so in the evening.
      .replace('#include <emissivemap_fragment>', `
        #ifdef FOG_EXP2
          totalEmissiveRadiance += diffuseColor.rgb * vStory.y * mix(0.45, 0.9, step(0.5, vStory.x));
        #else
          totalEmissiveRadiance += diffuseColor.rgb * vStory.y * mix(0.16, 0.45, step(0.5, vStory.x));
        #endif`);
  };
  return material;
}

/** Every tile in the city, in one draw, and the soft patch of shade under each in another. */
export class StoryTiles {
  readonly group = new Group();
  private readonly tiles: InstancedMesh;
  private readonly shade: InstancedMesh;
  private readonly cells: InstancedBufferAttribute;
  private readonly spots: Placed[];
  private near: number[] = [];
  private seconds = 0;
  private wait = 0;
  private readonly rider = { x: 0, z: 0 };
  private readonly pose: Pose = { lift: 0, turn: 0, flat: 0 };
  private readonly matrix = new Matrix4();
  private readonly at = new Vector3();
  private readonly turned = new Quaternion();
  private readonly angles = new Euler(0, 0, 0, 'YXZ');
  private readonly size = new Vector3();

  constructor(spots: readonly Spot[], sheet: HTMLCanvasElement, renderer: WebGLRenderer) {
    this.spots = spots.map((s, i) => ({ ...s, phase: i * 2.4, ground: null, settling: null, from: { lift: 0, turn: 0, flat: 0 } }));
    const map = new CanvasTexture(sheet);
    map.colorSpace = SRGBColorSpace;
    map.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const geometry = tileGeometry();
    this.cells = new InstancedBufferAttribute(new Float32Array(spots.length * 3), 3);
    this.spots.forEach((s, i) => {
      const { across, down } = cellOf(s.district);
      // Pictures are stored bottom row first.
      this.cells.setXYZ(i, across, SHEET.down - 1 - down, s.found ? 0 : 1);
    });
    geometry.setAttribute('cell', this.cells);
    this.tiles = new InstancedMesh(geometry, glaze(map), spots.length);

    const disc = new CircleGeometry(0.42, 20).rotateX(-Math.PI / 2);
    // Dark in the middle and clear at the rim.
    const alpha = new Float32Array(disc.attributes.position!.count * 4).fill(0);
    alpha[3] = 1;
    disc.setAttribute('color', new BufferAttribute(alpha, 4));
    this.shade = new InstancedMesh(
      disc,
      new MeshBasicMaterial({ name: 'story-shade', vertexColors: true, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      spots.length,
    );
    const nowhere = new Matrix4().makeScale(0, 0, 0);
    for (const mesh of [this.tiles, this.shade]) {
      mesh.instanceMatrix.setUsage(DynamicDrawUsage);
      // They are all over the city, so there is no one place to test.
      mesh.frustumCulled = false;
      for (let i = 0; i < spots.length; i++) mesh.setMatrixAt(i, nowhere);
    }
    this.tiles.receiveShadow = true;
    this.group.name = 'stories';
    this.group.add(this.tiles, this.shade);
    this.group.visible = false;
  }

  /** The closest tile still waiting within `reach` metres on the same level, or -1. */
  waitingNear(x: number, y: number, z: number, reach: number): number {
    let best = -1;
    let closest = reach;
    for (const i of this.near) {
      const s = this.spots[i]!;
      if (s.found || s.ground === null || Math.abs(s.ground - y) > 2.5) continue;
      const away = Math.hypot(s.x - x, s.z - z);
      if (away < closest) [best, closest] = [i, away];
    }
    return best;
  }

  /** Lets a tile down into the ground. */
  find(i: number): void {
    const s = this.spots[i]!;
    s.found = true;
    s.settling = 0;
    standing(this.seconds, s.phase, this.facing(s), s.from);
    this.cells.setZ(i, 0);
    this.cells.needsUpdate = true;
  }

  update(dt: number, x: number, z: number, world: Pick<World, 'groundAt'>): void {
    [this.rider.x, this.rider.z] = [x, z];
    this.seconds += dt;
    this.wait -= dt;
    const look = this.wait <= 0;
    if (look) {
      this.wait = LOOK;
      this.look(x, z, world);
    }
    let moved = look;
    for (const i of this.near) {
      const s = this.spots[i]!;
      if (s.ground === null || (s.found && s.settling === null && !look)) continue;
      if (s.settling !== null) s.settling += dt;
      this.place(i, s);
      if (s.settling !== null && s.settling >= SETTLE) s.settling = null;
      moved = true;
    }
    if (!moved || !this.group.visible) return;
    this.tiles.instanceMatrix.needsUpdate = true;
    this.shade.instanceMatrix.needsUpdate = true;
  }

  private look(x: number, z: number, world: Pick<World, 'groundAt'>): void {
    this.near.length = 0;
    this.spots.forEach((s, i) => {
      if (Math.abs(s.x - x) > SEEN || Math.abs(s.z - z) > SEEN) return;
      s.ground ??= world.groundAt(s.x, s.z, s.y ?? -Infinity)?.height ?? null;
      // A bridge can arrive after the ground below it.
      if (s.y !== undefined && s.ground !== null) s.ground = world.groundAt(s.x, s.z, s.y)?.height ?? s.ground;
      this.near.push(i);
    });
    this.group.visible = this.near.some((i) => this.spots[i]!.ground !== null);
  }

  private facing(s: Placed): number {
    return -Math.atan2(this.rider.x - s.x, this.rider.z - s.z);
  }

  private place(i: number, s: Placed): void {
    const pose = s.found ? settling(s.from, s.turn, s.settling === null ? 1 : s.settling / SETTLE, this.pose) : standing(this.seconds, s.phase, this.facing(s), this.pose);
    this.angles.set((-Math.PI / 2) * pose.flat, -pose.turn, (Math.PI / 4) * (1 - pose.flat));
    this.at.set(s.x, s.ground! + pose.lift, s.z);
    this.matrix.compose(this.at, this.turned.setFromEuler(this.angles), this.size.setScalar(SIDE));
    this.tiles.setMatrixAt(i, this.matrix);
    this.at.y = s.ground! + 0.012;
    this.matrix.compose(this.at, this.turned.identity(), this.size.setScalar(1 - pose.flat));
    this.shade.setMatrixAt(i, this.matrix);
  }
}
