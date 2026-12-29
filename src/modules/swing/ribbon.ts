import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { MOVING } from '../../look/cast.ts';

const POINTS = 24;
/** Seconds from one point to the next. */
const EVERY = 0.05;
/** Metres from the camera within which it fades away. */
const FADES = { from: 10, to: 28 };
/** Metres in one go. Further than that is a jump to somewhere else. */
const JUMP = 20;

/** A silk ribbon that shows the way something has just come. It gets narrower and fades towards its end. */
export class Ribbon {
  readonly mesh: Mesh<BufferGeometry, MeshBasicMaterial>;
  private readonly at = Array.from({ length: POINTS }, () => new Vector3());
  private readonly along = new Vector3();
  private readonly side = new Vector3();
  private readonly look = new Vector3();
  private wait = 0;
  private fresh = true;
  private time = 0;

  constructor(colour: string) {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(POINTS * 6), 3));
    const index: number[] = [];
    for (let i = 0; i < POINTS; i++) {
      if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    }
    g.setAttribute('color', new BufferAttribute(new Float32Array(POINTS * 8).fill(1), 4));
    g.setIndex(index);
    this.mesh = new Mesh(g, new MeshBasicMaterial({ color: colour, vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide }));
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(MOVING);
  }

  reset(): void {
    this.fresh = true;
  }

  /** `wide` is its width at `from`, in metres, and `seen` how much of it can be seen. */
  update(dt: number, from: Readonly<Vector3>, wide: number, seen: number, eye: Readonly<Vector3>): void {
    const { at, along, side, look } = this;
    if (this.fresh || at[0]!.distanceTo(from) > JUMP) {
      this.fresh = false;
      for (const p of at) p.copy(from);
    }
    this.time += dt;
    for (this.wait += dt; this.wait >= EVERY; this.wait -= EVERY) {
      at.unshift(at.pop()!.copy(from));
    }
    at[0]!.copy(from);
    const near = Math.max(1, eye.distanceTo(from));
    const shade = this.mesh.geometry.getAttribute('color') as BufferAttribute;
    const position = this.mesh.geometry.getAttribute('position') as BufferAttribute;
    for (let i = 0; i < POINTS; i++) {
      const p = at[i]!;
      along.subVectors(at[Math.max(0, i - 1)]!, at[Math.min(POINTS - 1, i + 1)]!);
      side.crossVectors(along, look.subVectors(eye, p));
      if (side.lengthSq() < 1e-8) side.set(0, 1, 0);
      const end = i / (POINTS - 1);
      // Just as wide on the screen wherever it is, or the end beside the camera would hide the city.
      const away = eye.distanceTo(p);
      const here = wide * Math.min(1.5, away / near);
      const clear = Math.min(1, Math.max(0, (away - FADES.from) / (FADES.to - FADES.from)));
      for (const k of [0, 1]) shade.setW(i * 2 + k, (1 - end) ** 1.3 * clear);
      // It flutters more towards its end.
      const wave = Math.sin(this.time * 9 - i * 0.55) * end * here * 0.8;
      side.normalize();
      const half = here * 0.5 * (1 - end * 0.75);
      for (const k of [0, 1]) {
        const off = wave + (k ? half : -half);
        position.setXYZ(i * 2 + k, p.x + side.x * off, p.y + side.y * off, p.z + side.z * off);
      }
    }
    position.needsUpdate = shade.needsUpdate = true;
    this.mesh.material.opacity = seen * 0.85;
  }
}
