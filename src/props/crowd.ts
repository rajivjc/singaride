import { BatchedMesh, Matrix4, Vector4, type BufferGeometry, type Material } from 'three';

const colour = new Vector4();

/**
 * Many copies of many models in a single draw. Copies are listed afresh with
 * `begin`, `add` and `end`, each frame for things that move. Copies that are
 * off screen are skipped by three.js.
 */
export class Crowd {
  readonly mesh: BatchedMesh;
  private readonly ids = new Map<BufferGeometry, number>();
  private used = 0;
  private shown = 0;

  constructor(name: string, models: Iterable<BufferGeometry>, material: Material, shadow: Material | null, capacity: number) {
    const list = [...new Set(models)];
    const sum = (count: (g: BufferGeometry) => number): number => list.reduce((n, g) => n + count(g), 0);
    this.mesh = new BatchedMesh(capacity, sum((g) => g.getAttribute('position').count), sum((g) => g.index!.count), material);
    this.mesh.name = name;
    this.mesh.sortObjects = false;
    // Copies are checked one by one instead.
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.receiveShadow = true;
    if (shadow) {
      this.mesh.castShadow = true;
      this.mesh.customDepthMaterial = shadow;
    }
    for (const g of list) this.ids.set(g, this.mesh.addGeometry(g));
    const first = this.ids.get(list[0]!)!;
    for (let i = 0; i < capacity; i++) {
      this.mesh.addInstance(first);
      this.mesh.setVisibleAt(i, false);
    }
    // Makes the colour table exist before the first draw, because the shader needs it.
    this.mesh.setColorAt(0, colour.set(1, 1, 1, 0));
  }

  get full(): boolean {
    return this.used >= this.mesh.maxInstanceCount;
  }

  begin(): void {
    this.used = 0;
  }

  /** `state` is explained in material.ts. Returns false when there is no room. */
  add(model: BufferGeometry, matrix: Matrix4, r = 1, g = 1, b = 1, state = 0): boolean {
    if (this.full) return false;
    const i = this.used++;
    this.mesh.setGeometryIdAt(i, this.ids.get(model)!);
    this.mesh.setMatrixAt(i, matrix);
    this.mesh.setColorAt(i, colour.set(r, g, b, state));
    if (i >= this.shown) this.mesh.setVisibleAt(i, true);
    return true;
  }

  /** Changes a model for every copy of it. The new one must have as many corners and faces as the old. */
  replace(old: BufferGeometry, model: BufferGeometry): void {
    const id = this.ids.get(old)!;
    this.mesh.setGeometryAt(id, model);
  }

  end(): void {
    for (let i = this.used; i < this.shown; i++) this.mesh.setVisibleAt(i, false);
    this.shown = this.used;
    this.mesh.visible = this.used > 0;
  }
}
