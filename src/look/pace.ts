import { Quaternion, Vector3, type Object3D, type PerspectiveCamera } from 'three';

/** Metres and radians that the view may have moved since the last picture. Beyond that its edges would show. */
const MOVED = 1;
const TURNED = 0.0045;
/** The same for how much of the view fits in, as a share. */
const ZOOMED = 0.004;
/** Seconds between two pictures, on average over about a second. Below the first the water may rest, and from the second on it doesn't: at 30 pictures a second one that is a frame old would show. */
const QUICK = 1 / 48;
const SLOW = 1 / 42;

/**
 * Tells when the water can keep what it mirrored in the frame before. The water looks things up by where they
 * are in the world, so a picture that is one frame old still fits, and ripples hide the rest. Every other
 * picture is enough on a calm ride, where they come quickly. While the view turns, or other water comes in sight, each one is drawn.
 */
export function createPace(): { rests(camera: PerspectiveCamera, inSight: readonly Object3D[] | 'all', level: number, dt: number): boolean; forget(): void } {
  const eye = new Vector3();
  const at = new Vector3();
  const turn = new Quaternion();
  const now = new Quaternion();
  let [wide, high, right, up, last] = [0, 0, 0, 0, 0];
  let shown: readonly Object3D[] = [];
  let fresh = false;
  let usual = SLOW;
  let quick = false;

  return {
    rests(camera, inSight, level, dt) {
      usual += (Math.min(dt, 0.1) - usual) * Math.min(1, dt);
      quick = usual < (quick ? SLOW : QUICK);
      camera.updateMatrixWorld();
      at.setFromMatrixPosition(camera.matrixWorld);
      now.setFromRotationMatrix(camera.matrixWorld);
      const { elements } = camera.projectionMatrix;
      const same = quick && fresh && inSight !== 'all' && level === last && inSight.length === shown.length
        && inSight.every((o, i) => o === shown[i])
        && at.distanceTo(eye) < MOVED && now.angleTo(turn) < TURNED
        && Math.abs(elements[0]! / wide - 1) < ZOOMED && Math.abs(elements[5]! / high - 1) < ZOOMED
        // A large photo is drawn in pieces, each with the view moved aside.
        && elements[8] === right && elements[9] === up;
      if (same) {
        fresh = false;
        return true;
      }
      eye.copy(at);
      turn.copy(now);
      [wide, high, right, up, last] = [elements[0]!, elements[5]!, elements[8]!, elements[9]!, level];
      shown = inSight === 'all' ? [] : inSight;
      fresh = inSight !== 'all';
      return false;
    },
    forget() {
      fresh = false;
    },
  };
}
