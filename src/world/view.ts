import { Vector3, type PerspectiveCamera } from 'three';

/** Radians added on each side. The camera may also turn this far before a view must be aimed again. */
export const MARGIN = 0.14;

const looking = new Vector3();

/** Which places the camera can see, looking at the map from above. Leaning is ignored. */
export class View {
  private heading = Infinity;
  private x = 0;
  private z = 0;
  private widest = 0;

  /** Things that reach up to `slack` metres from their place still count when only an end shows. */
  aim(camera: PerspectiveCamera, slack: number): this {
    camera.getWorldDirection(looking);
    this.heading = Math.atan2(looking.z, looking.x);
    const half = Math.atan(1 / camera.projectionMatrix.elements[0]!) + MARGIN;
    // Looking steeply down, everything around can be in the picture.
    this.widest = Math.abs(looking.y) > 0.5 || half > 1.4 ? Math.PI : half;
    // From a little further back, the same angle takes in what is just outside it.
    const back = slack / Math.sin(Math.min(half, Math.PI / 2));
    this.x = camera.position.x - Math.cos(this.heading) * back;
    this.z = camera.position.z - Math.sin(this.heading) * back;
    return this;
  }

  has(x: number, z: number): boolean {
    return this.widest === Math.PI || Math.abs(turnBetween(Math.atan2(z - this.z, x - this.x), this.heading)) < this.widest;
  }

  /** Whether the camera has turned so far since `aim` that something could be missing. */
  turned(camera: PerspectiveCamera): boolean {
    camera.getWorldDirection(looking);
    return !(Math.abs(turnBetween(Math.atan2(looking.z, looking.x), this.heading)) < MARGIN);
  }
}

const turnBetween = (a: number, b: number): number => {
  const d = (a - b) % (2 * Math.PI);
  return d > Math.PI ? d - 2 * Math.PI : d < -Math.PI ? d + 2 * Math.PI : d;
};
