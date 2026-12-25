import {
  BatchedMesh, DirectionalLight, Frustum, InstancedBufferGeometry, InstancedMesh, Mesh, Object3D, Scene, type Camera,
  type DirectionalLightShadow, type Vector3, type WebGLRenderer,
} from 'three';
import { castsTogether } from './cast.ts';

/** Triangles to draw into a shadow map in one frame. */
const SLICE = 300_000;

/** About how many triangles a mesh draws. */
export function triangles(mesh: Mesh): number {
  const { geometry: g } = mesh;
  // A batch doesn't say how much of it is showing. This is a usual amount for street things.
  if (mesh instanceof BatchedMesh) return 40_000;
  const one = (g.index?.count ?? g.getAttribute('position')?.count ?? 0) / 3;
  if (mesh instanceof InstancedMesh) return one * mesh.count;
  return g instanceof InstancedBufferGeometry ? one * Math.min(g.instanceCount, 1000) : one;
}

/** Shares out things to draw, in order, into parts of about `size` triangles. */
export function slices<T>(things: T[], count: (thing: T) => number, size: number): T[][] {
  const out: T[][] = [[]];
  let sum = 0;
  for (const thing of things) {
    const n = count(thing);
    if (sum > 0 && sum + n > size) {
      out.push([]);
      sum = 0;
    }
    out.at(-1)!.push(thing);
    sum += n;
  }
  return out;
}

function isIn(scene: Scene, o: Object3D | null): boolean {
  for (; o; o = o.parent) if (o === scene) return true;
  return false;
}

interface Job {
  sun: DirectionalLight;
  from: Vector3;
  target: Vector3;
  /** What is still to be drawn, or null before the first part. */
  parts: Object3D[][] | null;
}

export interface Redraw {
  /** The sun whose map is part way through. */
  readonly doing: DirectionalLight | null;
  /**
   * Draws a sun's shadow map again from a new place, a part in each frame. With `atOnce`
   * it is all drawn in the next frame, and a map that was part way through is given up.
   */
  start(sun: DirectionalLight, from: Vector3, target: Vector3, atOnce: boolean): void;
  /** Gives up the map that is part way through, and the spare. For when the size of the maps changes. */
  forget(): void;
}

/**
 * Redraws the shadow maps of still things without holding up a frame. Each is drawn in
 * parts into a spare map, while the old one stays in use. When all parts are in, the two
 * are swapped. All the maps must be the same size, because they share the spare.
 *
 * three.js always draws a whole map, so this stands in front of its shadow drawing and
 * hands it one part at a time as if that were the scene.
 */
export function createRedraw(renderer: Pick<WebGLRenderer, 'shadowMap' | 'clear'>, scene: Scene): Redraw {
  const { shadowMap } = renderer;
  const drawShadows = shadowMap.render;
  const spare = new DirectionalLight();
  spare.target = new Object3D();
  spare.shadow.autoUpdate = false;
  const part = new Scene();
  const frustum = new Frustum();
  let job: Job | null = null;
  let urgent: Job[] = [];

  const aim = ({ sun: { shadow }, from, target }: Job): void => {
    spare.shadow.mapSize.copy(shadow.mapSize);
    spare.shadow.camera.copy(shadow.camera);
    spare.position.copy(from);
    spare.target.position.copy(target);
    spare.updateMatrixWorld();
    spare.target.updateMatrixWorld();
  };

  /** Everything the spare map should have in it, in parts. */
  const collect = (): Object3D[][] => {
    const shadow = spare.shadow as DirectionalLightShadow;
    shadow.updateMatrices(spare);
    frustum.copy(shadow.getFrustum());
    const casts = (o: Object3D): o is Mesh => o instanceof Mesh && o.castShadow && o.layers.test(shadow.camera.layers) &&
      (!o.frustumCulled || frustum.intersectsObject(o));
    const found: { from: Object3D; count: number }[] = [];
    const look = (o: Object3D): void => {
      if (!o.visible) return;
      if (castsTogether(o)) {
        let count = 0;
        o.traverseVisible((m) => {
          if (casts(m)) count += triangles(m);
        });
        // What is in the group is looked up when its turn comes.
        found.push({ from: o, count });
        return;
      }
      if (casts(o)) found.push({ from: o, count: triangles(o) });
      o.children.forEach(look);
    };
    look(scene);
    return slices(found, (f) => f.count, SLICE).map((part) => part.map((f) => f.from));
  };

  /** Returns true when the map is finished and in use. */
  const drawPart = (now: Job, camera: Camera, whole: boolean): boolean => {
    const first = !now.parts;
    if (!now.parts) {
      aim(now);
      now.parts = whole ? [collect().flat()] : collect();
    }
    // Tiles may have left since the parts were made.
    part.children = now.parts.shift()!.filter((o) => isIn(scene, o));
    const { clear } = renderer;
    if (!first) renderer.clear = () => {};
    spare.shadow.needsUpdate = true;
    drawShadows.call(shadowMap, [spare], part, camera);
    renderer.clear = clear;
    part.children = [];
    if (now.parts.length) return false;

    const { shadow } = now.sun;
    [shadow.map, spare.shadow.map] = [spare.shadow.map, shadow.map];
    shadow.matrix.copy(spare.shadow.matrix);
    return true;
  };

  shadowMap.render = (lights, whole, camera) => {
    if (!shadowMap.enabled || !shadowMap.autoUpdate) return;
    for (const now of urgent) drawPart(now, camera, true);
    urgent = [];
    if (job && drawPart(job, camera, false)) job = null;
    // The map of moving things.
    drawShadows.call(shadowMap, lights, whole, camera);
  };

  return {
    get doing() {
      return job?.sun ?? null;
    },
    start(sun, from, target, atOnce) {
      const next: Job = { sun, from: from.clone(), target: target.clone(), parts: null };
      if (!atOnce) {
        job = next;
        return;
      }
      job = null;
      urgent = [...urgent.filter((u) => u.sun !== sun), next];
    },
    forget() {
      job = null;
      urgent = [];
      spare.shadow.map?.dispose();
      spare.shadow.map = null;
    },
  };
}
