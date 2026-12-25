import { IcosahedronGeometry, BufferAttribute, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from 'three';
import type { Ball } from './sport.ts';

const RADIUS = 0.11;

/** A football, white with a dark patch at each of the twelve corners it is built from. */
export class BallView {
  readonly mesh: Mesh;
  private readonly axis = new Vector3();
  private readonly spin = new Quaternion();

  constructor() {
    const g = new IcosahedronGeometry(RADIUS, 7);
    const corners = new IcosahedronGeometry(1, 0).getAttribute('position');
    const at = g.getAttribute('position');
    const paint = new Float32Array(at.count * 3);
    const p = new Vector3();
    const c = new Vector3();
    for (let i = 0; i < at.count; i++) {
      p.fromBufferAttribute(at, i).normalize();
      let near = 0;
      for (let k = 0; k < corners.count; k++) near = Math.max(near, c.fromBufferAttribute(corners, k).dot(p));
      paint.fill(near > 0.94 ? 0.03 : 0.82, i * 3, i * 3 + 3);
    }
    g.setAttribute('color', new BufferAttribute(paint, 3));
    this.mesh = new Mesh(g, new MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }));
    this.mesh.name = 'football';
    this.mesh.visible = false;
    this.mesh.receiveShadow = true;
  }

  /** Shows the ball nearest to the camera, if there is one near enough to see. */
  show(balls: Iterable<Ball>, x: number, z: number, dt: number): void {
    let best: Ball | null = null;
    let least = 120;
    for (const b of balls) {
      const d = Math.hypot(b.x - x, b.z - z);
      if (d < least) [best, least] = [b, d];
    }
    this.mesh.visible = best !== null;
    if (!best) return;
    this.mesh.position.set(best.x, best.y, best.z);
    const v = Math.hypot(best.vx, best.vz);
    if (v < 0.05) return;
    this.axis.set(best.vz / v, 0, -best.vx / v);
    this.mesh.quaternion.premultiply(this.spin.setFromAxisAngle(this.axis, Math.min(v * dt / RADIUS, 1.2)));
  }
}
