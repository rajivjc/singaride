import { Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, type Camera, type Material, type Object3D, type Scene } from 'three';
import { clearLeaves, leaflessCopy } from '../trees/material.ts';

const NOWHERE = new Matrix4().makeScale(0, 0, 0);

/**
 * Keeps leaves out of the camera's way. That takes another shader for every plant in sight, and going over
 * to it at once would stop the picture for a quarter of a second. So plants of no size go into the scene
 * first, one of each sort: the app gets their shader ready in the background, as for anything new, and the
 * real plants share it.
 */
export class Leaves {
  private readonly scene: Scene;
  private readonly camera: Camera;
  private groups: Group[] = [];

  constructor(scene: Scene, camera: Camera) {
    this.scene = scene;
    this.camera = camera;
  }

  prepare(): void {
    if (this.groups.length) return;
    const sorts = new Set<string>();
    const copies = new Map<Material, Material>();
    for (const root of this.scene.children) {
      const group = new Group();
      // The water mirrors things by the name of what they are part of.
      group.name = root.name;
      root.traverse((o) => {
        if (!(o instanceof Mesh) || Array.isArray(o.material) || o.material.name !== 'plants') return;
        // Some only cast shadows, and those are drawn with another material.
        if (!o.layers.test(this.camera.layers)) return;
        const { geometry, castShadow, receiveShadow } = o as Mesh;
        const tinted = o instanceof InstancedMesh && o.instanceColor !== null;
        const sort = [root.name.split('/')[0], o instanceof InstancedMesh, tinted, castShadow, receiveShadow, o.layers.mask, Object.keys(geometry.attributes).sort()].join(' ');
        if (sorts.has(sort)) return;
        sorts.add(sort);
        const material = copies.get(o.material) ?? leaflessCopy(o.material);
        copies.set(o.material, material);
        let one: Mesh;
        if (o instanceof InstancedMesh) {
          const mesh = new InstancedMesh(geometry, material, 1);
          mesh.setMatrixAt(0, NOWHERE);
          if (tinted) mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(3), 3);
          one = mesh;
        } else {
          one = new Mesh(geometry, material);
          one.scale.setScalar(0);
        }
        one.frustumCulled = false;
        Object.assign(one, { castShadow, receiveShadow });
        one.layers.mask = o.layers.mask;
        group.add(one);
      });
      if (group.children.length) this.groups.push(group);
    }
    if (this.groups.length) this.scene.add(...this.groups);
  }

  /** What has to be ready before `clear`. */
  get understudies(): readonly Object3D[] {
    return this.groups;
  }

  clear(metres: number): void {
    clearLeaves(metres);
    this.dismiss();
  }

  back(): void {
    clearLeaves(0);
    this.dismiss();
  }

  private dismiss(): void {
    for (const group of this.groups) {
      group.removeFromParent();
      // The shapes belong to the real plants.
      for (const one of group.children) if (one instanceof InstancedMesh) one.dispose();
    }
    this.groups = [];
  }
}
