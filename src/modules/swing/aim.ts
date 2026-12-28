import { DoubleSide, Group, Mesh, MeshBasicMaterial, RingGeometry, SphereGeometry, Vector3 } from 'three';
import { MOVING } from '../../look/cast.ts';

const damp = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);

/** Metres from the hand to the first dot of the way to the ring, between two dots, and how many there are. */
const DOTS = { from: 1.1, apart: 0.75, count: 7 };

/** A ring on the wall where the next string would be tied. The wall is often out of the picture, so a few dots by the hand show the way there. */
export class AimView {
  readonly group = new Group();
  private readonly dots: Mesh<SphereGeometry, MeshBasicMaterial>[] = [];
  private readonly mesh = new Mesh(new RingGeometry(0.62, 1, 40), new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, side: DoubleSide, depthWrite: false }));
  private readonly dot = new Mesh(new RingGeometry(0, 0.34, 24), new MeshBasicMaterial({ color: '#f0487a', transparent: true, opacity: 0, side: DoubleSide, depthWrite: false }));
  private readonly at = new Vector3();
  private shown = 0;

  constructor() {
    this.mesh.add(this.dot);
    const ball = new SphereGeometry(0.045, 10, 8);
    for (let i = 0; i < DOTS.count; i++) this.dots.push(new Mesh(ball, new MeshBasicMaterial({ color: i % 2 ? '#ffffff' : '#ff9dbb', transparent: true, depthWrite: false })));
    this.group.add(this.mesh, ...this.dots);
    for (const mesh of [this.mesh, this.dot, ...this.dots]) {
      mesh.frustumCulled = false;
      mesh.layers.set(MOVING);
    }
    this.group.visible = false;
  }

  update(dt: number, target: Readonly<Vector3> | null, hand: Readonly<Vector3>, eye: Readonly<Vector3>): void {
    const { group, mesh, dot, at } = this;
    if (target) {
      if (this.shown < 0.05) at.copy(target);
      else at.lerp(target, damp(14, dt));
    }
    this.shown += ((target ? 1 : 0) - this.shown) * damp(12, dt);
    group.visible = this.shown > 0.03;
    if (!group.visible) return;
    const long = at.distanceTo(hand) || 1;
    for (const [i, one] of this.dots.entries()) {
      one.position.copy(hand).lerp(at, Math.min(1, (DOTS.from + i * DOTS.apart) / long));
      one.material.opacity = this.shown * (1 - i / DOTS.count) * 0.95;
    }
    const away = at.distanceTo(eye);
    // Off the wall a little, or half of it would be inside.
    mesh.position.copy(eye).sub(at).multiplyScalar(Math.min(0.5, 1.5 / Math.max(1, away))).add(at);
    mesh.lookAt(eye);
    mesh.scale.setScalar(Math.max(0.5, away * 0.017) * (1.6 - 0.6 * this.shown));
    mesh.material.opacity = 0.9 * this.shown;
    dot.material.opacity = this.shown;
  }
}
