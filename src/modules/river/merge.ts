import { BufferAttribute, BufferGeometry, Matrix3, Sphere, Vector3, type Matrix4 } from 'three';

export interface Placed {
  shape: BufferGeometry;
  /** Where it goes, measured from the middle of the merged shape. */
  matrix: Matrix4;
}

const point = new Vector3();
const turn = new Matrix3();

/**
 * Joins many small shapes into one, so that they are a single draw. It works a few
 * thousand corners at a time, because all of them at once would hold up a frame.
 */
export class Merge {
  private readonly position: Float32Array;
  private readonly normal: Int8Array;
  private readonly color: Uint8Array;
  private readonly uv: Float32Array;
  private readonly index: Uint16Array | Uint32Array;
  private next = 0;
  private corners = 0;
  private entries = 0;
  /** Metres from the middle to the furthest corner, squared. */
  private furthest = 0;

  private readonly things: Placed[];

  constructor(things: Placed[]) {
    this.things = things;
    const sum = (count: (g: BufferGeometry) => number): number => things.reduce((n, t) => n + count(t.shape), 0);
    const corners = sum((g) => g.getAttribute('position').count);
    this.position = new Float32Array(corners * 3);
    // Rows of four bytes, which graphics cards prefer.
    this.normal = new Int8Array(corners * 4);
    this.color = new Uint8Array(corners * 4);
    this.uv = new Float32Array(corners * 2);
    this.index = new (corners > 65535 ? Uint32Array : Uint16Array)(sum((g) => g.index!.count));
  }

  /** Adds things until about `corners` more are in. Returns the joined shape once it is whole. */
  step(corners: number): BufferGeometry | null {
    const until = this.corners + corners;
    while (this.next < this.things.length && this.corners < until) this.add(this.things[this.next++]!);
    return this.next < this.things.length ? null : this.finish();
  }

  private add({ shape, matrix }: Placed): void {
    const [position, normal, color, uv] = (['position', 'normal', 'color', 'uv'] as const).map((n) => shape.getAttribute(n)) as BufferAttribute[];
    const first = this.corners;
    // Copies are only turned and made larger or smaller evenly.
    turn.setFromMatrix4(matrix);
    for (let i = 0; i < position!.count; i++) {
      const to = first + i;
      point.fromBufferAttribute(position!, i).applyMatrix4(matrix).toArray(this.position, to * 3);
      this.furthest = Math.max(this.furthest, point.lengthSq());
      point.fromBufferAttribute(normal!, i).applyMatrix3(turn).normalize().multiplyScalar(127);
      this.normal.set([Math.round(point.x), Math.round(point.y), Math.round(point.z)], to * 4);
      this.color.set([Math.round(color!.getX(i) * 255), Math.round(color!.getY(i) * 255), Math.round(color!.getZ(i) * 255), 255], to * 4);
      this.uv.set([uv!.getX(i), uv!.getY(i)], to * 2);
    }
    const index = shape.index!;
    for (let i = 0; i < index.count; i++) this.index[this.entries++] = first + index.getX(i);
    this.corners += position!.count;
  }

  private finish(): BufferGeometry {
    const out = new BufferGeometry();
    out.setAttribute('position', new BufferAttribute(this.position, 3));
    out.setAttribute('normal', new BufferAttribute(this.normal, 4, true));
    out.setAttribute('color', new BufferAttribute(this.color, 4, true));
    out.setAttribute('uv', new BufferAttribute(this.uv, 2));
    out.setIndex(new BufferAttribute(this.index, 1));
    out.boundingSphere = new Sphere(new Vector3(), Math.sqrt(this.furthest) + 0.01);
    return out;
  }
}
