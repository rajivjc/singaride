import { BufferAttribute, BufferGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, Points, PointsMaterial, RingGeometry, type Vector3 } from 'three';
import { MOVING } from '../../look/cast.ts';

const RINGS = 12;
const RING_TIME = 1.5;
const DROPS = 70;
const DROP_TIME = 0.9;

/** Rings on the water where the otter swims, and drops where it jumps in and out. */
export class Wake {
  readonly group = new Group();
  private readonly rings: { mesh: Mesh<RingGeometry, MeshBasicMaterial>; age: number; big: number }[] = [];
  private readonly drops: Points<BufferGeometry, PointsMaterial>;
  private readonly speeds = new Float32Array(DROPS * 3);
  private next = 0;
  private since = 0;
  private wet = DROP_TIME;

  constructor() {
    const flat = new RingGeometry(0.82, 1, 40).rotateX(-Math.PI / 2);
    for (let i = 0; i < RINGS; i++) {
      const mesh = new Mesh(flat, new MeshBasicMaterial({ color: '#eef6f2', transparent: true, depthWrite: false, side: DoubleSide }));
      mesh.visible = false;
      this.rings.push({ mesh, age: RING_TIME, big: 1 });
      this.group.add(mesh);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(DROPS * 3), 3));
    this.drops = new Points(g, new PointsMaterial({ color: '#eef6f2', size: 0.09, transparent: true, depthWrite: false }));
    this.drops.visible = false;
    this.group.add(this.drops);
    this.group.traverse((o) => {
      o.frustumCulled = false;
      o.layers.set(MOVING);
    });
  }

  private ring({ x, y, z }: Readonly<Vector3>, big: number): void {
    const ring = this.rings[this.next++ % RINGS]!;
    ring.age = 0;
    ring.big = big;
    ring.mesh.position.set(x, y + 0.03 + (this.next % RINGS) * 0.002, z);
  }

  /** Into the water or out of it. */
  splash(at: Readonly<Vector3>, velocity: Readonly<Vector3>, hard: number): void {
    this.ring(at, 1.6 + hard * 0.08);
    this.ring(at, 0.9);
    this.wet = 0;
    const p = this.drops.geometry.getAttribute('position') as BufferAttribute;
    for (let i = 0; i < DROPS; i++) {
      const a = Math.random() * Math.PI * 2;
      const out = Math.random() * (1.5 + hard * 0.12);
      p.setXYZ(i, at.x, at.y, at.z);
      this.speeds.set([Math.cos(a) * out + velocity.x * 0.35, 1.5 + Math.random() * (3 + hard * 0.12), Math.sin(a) * out + velocity.z * 0.35], i * 3);
    }
    p.needsUpdate = true;
  }

  update(dt: number, at: Readonly<Vector3>, swims: boolean): void {
    this.since += dt;
    if (swims && this.since > 0.22) {
      this.since = 0;
      this.ring(at, 0.9);
    }
    for (const ring of this.rings) {
      ring.age += dt;
      const t = ring.age / RING_TIME;
      ring.mesh.visible = t < 1;
      ring.mesh.scale.setScalar(ring.big * (0.35 + 1.5 * Math.sqrt(Math.min(1, t))));
      ring.mesh.material.opacity = 0.42 * Math.max(0, 1 - t) ** 1.5;
    }
    this.wet += dt;
    this.drops.visible = this.wet < DROP_TIME;
    if (!this.drops.visible) return;
    this.drops.material.opacity = 1 - this.wet / DROP_TIME;
    const p = this.drops.geometry.getAttribute('position') as BufferAttribute;
    for (let i = 0; i < DROPS; i++) {
      this.speeds[i * 3 + 1]! -= 12 * dt;
      p.setXYZ(i, p.getX(i) + this.speeds[i * 3]! * dt, p.getY(i) + this.speeds[i * 3 + 1]! * dt, p.getZ(i) + this.speeds[i * 3 + 2]! * dt);
    }
    p.needsUpdate = true;
  }
}
