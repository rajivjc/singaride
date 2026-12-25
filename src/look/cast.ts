import { BatchedMesh, type Object3D } from 'three';

/**
 * The sun has four shadow maps, and each draws only some of three.js's layers.
 * Still things need nothing from here: with `castShadow` on they are in the close
 * and middle maps, and in the far one unless they are on the NO_FAR_SHADOW layer of build.ts.
 */
export type ShadowMap = 'near' | 'close' | 'middle' | 'far';

/** The camera sees none of these layers, so what is in just one of them casts a shadow without being drawn. */
export const CAST_LAYERS: Record<ShadowMap, number> = { near: 2, close: 3, middle: 4, far: 5 };

/** For things that move and cast their own shadows. The camera and the near map see it, the other maps don't. */
export const MOVING = 6;

/**
 * Makes everything in `root` cast shadows into one map and never show itself.
 * Turn `castShadow` off on whatever shows the real thing. Of many copies, include
 * only those whose shadows can reach the map, listed again as the rider moves.
 */
export function shadowOnly(root: Object3D, map: ShadowMap): void {
  root.traverse((o) => {
    o.castShadow = true;
    o.layers.set(CAST_LAYERS[map]);
    // Checking each copy would cost more than drawing the few that are out of view.
    if (o instanceof BatchedMesh) o.frustumCulled = o.perObjectFrustumCulled = o.sortObjects = false;
  });
}

const TOGETHER = 'castTogether';

/**
 * For a group whose copies move from one mesh to another, or whose meshes are replaced.
 * A shadow map is drawn over several frames, and without this a copy that moved
 * meanwhile could miss it, and have no shadow until the map is drawn again.
 */
export function castTogether(group: Object3D): void {
  group.userData[TOGETHER] = true;
}
export const castsTogether = (o: Object3D): boolean => o.userData[TOGETHER] === true;
