/** Collects triangles for one material in every tile. */
import type { ArrayInput, TileMesh } from '../../src/world/tilefile.ts';
import type { Laid, RoadTile } from './road.ts';

/** 8 mm steps, which is fine enough for a 10 cm line, and reach past the tile's far edge. */
const STEP = 1 / 125;

interface Buffers {
  position: number[];
  uv: number[];
  color: number[];
  index: number[];
}

/** What a vertex carries besides its position. */
export interface Ink {
  uv: readonly [number, number];
  color: readonly [number, number, number];
}

export class Sheet {
  readonly material: string;
  /** Largest value `uv` can hold, over 32767. */
  private readonly uvStep: number;
  private readonly tiles = new Map<string, Buffers>();

  constructor(material: string, uvStep: number) {
    this.material = material;
    this.uvStep = uvStep;
  }

  private buffers(tile: RoadTile): Buffers {
    let b = this.tiles.get(tile.id);
    if (!b) this.tiles.set(tile.id, (b = { position: [], uv: [], color: [], index: [] }));
    return b;
  }

  /** Adds a convex shape. `ink` takes world x and z. The winding is put right here, to face up. */
  add({ tile, corners }: Laid, ink: (x: number, z: number) => Ink): void {
    const b = this.buffers(tile);
    const first = b.position.length / 3;
    let turn = 0;
    corners.forEach(([x, y, z], i) => {
      const next = corners[(i + 1) % corners.length]!;
      turn += x * next[2] - next[0] * z;
      this.vertex(b, x, y, z, ink(x + tile.x, z + tile.z));
    });
    for (let i = 2; i < corners.length; i++) {
      if (turn < 0) b.index.push(first, first + i - 1, first + i);
      else b.index.push(first, first + i, first + i - 1);
    }
  }

  /** Adds an upright or sloping quad as given, counter-clockwise from the front. Positions are local. */
  quad(tile: RoadTile, corners: readonly (readonly [number, number, number])[], inks: readonly Ink[]): void {
    const b = this.buffers(tile);
    const first = b.position.length / 3;
    corners.forEach(([x, y, z], i) => this.vertex(b, x, y, z, inks[i]!));
    b.index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }

  private vertex(b: Buffers, x: number, y: number, z: number, { uv, color }: Ink): void {
    b.position.push(x, y, z);
    b.uv.push(...uv);
    b.color.push(...color);
  }

  mesh(id: string): TileMesh<ArrayInput, ArrayInput> | null {
    const b = this.tiles.get(id);
    if (!b?.index.length) return null;
    return {
      material: this.material,
      position: { values: b.position, type: 'i16', scale: STEP },
      uv: { values: b.uv, type: 'i16', scale: this.uvStep },
      color: { values: b.color, type: 'u8', scale: 1 / 255 },
      index: b.position.length / 3 > 65535 ? Uint32Array.from(b.index) : Uint16Array.from(b.index),
    };
  }

  get ids(): Iterable<string> {
    return this.tiles.keys();
  }

  get triangles(): number {
    return [...this.tiles.values()].reduce((n, b) => n + b.index.length / 3, 0);
  }
}
