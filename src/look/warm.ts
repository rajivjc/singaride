import { InstancedMesh, Line, Mesh, Points, type Material, type Object3D } from 'three';

export interface WarmUp {
  /** Call when something has been added to the scene. */
  added(root: Object3D): void;
  /** Call every frame, before drawing. True if this frame draws something for the first time. */
  update(): boolean;
}

/**
 * The graphics card prepares a material the first time it is drawn, which can
 * take several frames' worth of time. Without this, that happens when the rider
 * turns a corner and sees one. Here the first thing to use a material is drawn
 * once as soon as it arrives, on screen or not, so nearly all of that work
 * happens while the map is loading.
 */
export function createWarmUp(): WarmUp {
  const met = new Set<string>();
  let next: Object3D[] = [];
  let forced: Object3D[] = [];

  return {
    added(root) {
      root.traverseVisible((o) => {
        if (!(o instanceof Mesh || o instanceof Points || o instanceof Line) || !o.frustumCulled) return;
        let isNew = false;
        for (const material of [o.material as Material | Material[]].flat()) {
          // Instanced meshes need a program of their own.
          const key = `${material.uuid}${o instanceof InstancedMesh}`;
          if (met.has(key)) continue;
          met.add(key);
          isNew = true;
        }
        if (isNew) next.push(o);
      });
    },
    update() {
      for (const o of forced) o.frustumCulled = true;
      forced = next;
      next = [];
      for (const o of forced) o.frustumCulled = false;
      return forced.length > 0;
    },
  };
}
