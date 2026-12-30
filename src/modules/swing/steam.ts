import { InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Vector3, type PerspectiveCamera } from 'three';
import { MOVING } from '../../look/cast.ts';
import { haloPicture } from './halo.ts';
import type { Column } from './uplift.ts';

const PUFFS = 44;
/** Metres a second upwards, metres across at the bottom and at the top, and how far they sway. */
const PUFF = { fast: 9, low: 7, high: 13, sways: 1.6 };
/** Close by they are smaller, or they would hide everything: metres from the camera. */
const CLEAR = { from: 7, to: 30 };
/** Seconds in which the column comes and goes. */
const COMES = 0.8;

/** Warm steam of kopi that rises beside a high goal, in one draw. */
export class Steam {
  readonly mesh = new InstancedMesh(
    new PlaneGeometry(1, 1),
    new MeshBasicMaterial({ map: haloPicture('#fff4df', '#ffe3b5'), transparent: true, opacity: 0.45, depthWrite: false, fog: false }),
    PUFFS,
  );
  private time = 0;
  private there = 0;
  private column: Column | null = null;
  private readonly put = new Matrix4();
  private readonly at = new Vector3();
  private readonly size = new Vector3();

  constructor() {
    this.mesh.frustumCulled = false;
    this.mesh.layers.set(MOVING);
    this.mesh.visible = false;
  }

  update(dt: number, column: Column | null, camera: PerspectiveCamera): void {
    // The old one goes before another one comes.
    if (column === this.column) this.there = Math.min(1, this.there + (column ? dt / COMES : 0));
    else if ((this.there -= dt / COMES) <= 0) [this.column, this.there] = [column, 0];
    const { column: on, mesh, at, size, put } = this;
    mesh.visible = on !== null;
    if (!on) return;
    this.time += dt;
    const high = on.to - on.from;
    for (let i = 0; i < PUFFS; i++) {
      const up = (i / PUFFS + (this.time * PUFF.fast) / high) % 1;
      const sway = this.time * 0.8 + i * 2.4;
      at.set(on.x + Math.sin(sway) * PUFF.sways, on.from + up * high, on.z + Math.cos(sway * 1.3) * PUFF.sways);
      const near = Math.min(1, Math.max(0, (camera.position.distanceTo(at) - CLEAR.from) / (CLEAR.to - CLEAR.from)));
      // Small where it begins and where it ends.
      const soft = Math.min(1, up * 8, (1 - up) * 5);
      size.setScalar(Math.max(1e-4, (PUFF.low + (PUFF.high - PUFF.low) * up) * soft * this.there * near));
      mesh.setMatrixAt(i, put.compose(at, camera.quaternion, size));
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
}
