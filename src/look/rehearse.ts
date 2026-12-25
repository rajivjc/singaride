import {
  BatchedMesh, InstancedBufferGeometry, InstancedMesh, Light, WebGLRenderTarget, type Fog, type FogExp2, type Mesh, type Object3D, type PerspectiveCamera, type Scene, type Texture, type WebGLRenderer,
} from 'three';

/** A layer for nothing else. The camera of a rehearsal sees only this. */
const STAGE = 30;

export type Rehearse = (mesh: Mesh, haze: Fog | FogExp2, to: WebGLRenderTarget | null) => void;

/**
 * Shaders being ready is not enough. The first time one is drawn, the graphics card still has
 * to finish it, for that kind of picture and that kind of shape, and a frame with forty of
 * them takes a second. So this draws a single mesh, with another time of day's haze and
 * into one pixel. Call it before the frame itself is drawn, which then covers it.
 */
export function createRehearse(renderer: WebGLRenderer, scene: Scene, camera: PerspectiveCamera): Rehearse {
  return (mesh, haze, to) => {
    const undo: (() => void)[] = [];
    const change = <T extends object, K extends keyof T>(of: T, key: K, value: T[K]): void => {
      const old = of[key];
      of[key] = value;
      undo.push(() => (of[key] = old));
    };
    // An error halfway must not leave the camera looking at the empty stage.
    try {
      change(scene, 'fog', haze);
      change(scene, 'matrixWorldAutoUpdate', false);
      change(renderer.shadowMap, 'autoUpdate', false);
      change(camera.layers, 'mask', 0);
      camera.layers.set(STAGE);
      // Shaders depend on the lights, so those have to be there too.
      for (const o of [mesh, ...scene.children.filter((child) => child instanceof Light)]) {
        change(o.layers, 'mask', o.layers.mask);
        o.layers.enable(STAGE);
      }
      for (let o: Object3D | null = mesh; o; o = o.parent) change(o, 'visible', true);
      change(mesh, 'frustumCulled', false);
      // One triangle is enough, but there has to be one. Many things leave out all that is not in
      // view, or have nothing to show yet, and then would not be drawn at all.
      change(mesh.geometry.drawRange, 'start', 0);
      change(mesh.geometry.drawRange, 'count', 3);
      change(mesh, 'onBeforeRender', () => {});
      change(mesh, 'onAfterRender', () => {});
      if (mesh instanceof InstancedMesh) change(mesh as InstancedMesh, 'count', 1);
      else if (mesh.geometry instanceof InstancedBufferGeometry) change(mesh.geometry, 'instanceCount', 1);
      if (mesh instanceof BatchedMesh) {
        const parts = mesh as unknown as {
          _multiDrawStarts: Int32Array; _multiDrawCounts: Int32Array; _multiDrawCount: number; _indirectTexture: Texture;
        };
        change(parts, '_multiDrawStarts', new Int32Array(1));
        change(parts, '_multiDrawCounts', Int32Array.of(3));
        change(parts, '_multiDrawCount', 1);
        // The list of copies, which three.js only sends when it first draws some. Without it the graphics card refuses to draw.
        if (!parts._indirectTexture.version) parts._indirectTexture.needsUpdate = true;
      }
      if (!to) {
        renderer.setScissor(0, 0, 1, 1);
        renderer.setScissorTest(true);
      }
      renderer.setRenderTarget(to);
      renderer.render(scene, camera);
    } finally {
      for (const back of undo.reverse()) back();
      renderer.setRenderTarget(null);
      renderer.setScissorTest(false);
    }
  };
}
