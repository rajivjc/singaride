import { Group, Mesh, type Material } from 'three';
import { PAINT, Shape } from '../gardens/shape.ts';
import { MOVING } from '../../look/cast.ts';
import { GROUND, TRACK, place } from './layout.ts';

/** Seconds from one train to the next, and how fast it goes. */
const EVERY = 48;
const SPEED = 9;
/** Where it comes from and goes to, in metres along the building from its middle. */
const REACH = 124;

/** One white car, 11.8 m long, standing on the middle of the track. */
function car(): Shape {
  const s = new Shape();
  const [long, wide] = [11.8, 2.5];
  s.use('#f1f2ef');
  s.box(0, 0, 1, 0, long, wide, 0.35, 1.5, true);
  s.box(0, 0, 1, 0, long, wide, 2.6, 3.4);
  s.box(0, 0, 1, 0, long - 2.6, 1.7, 3.4, 3.62);
  s.use('#23292c', PAINT.metal);
  s.box(0, 0, 1, 0, long - 0.1, wide - 0.08, 1.5, 2.6);
  s.use('#f1f2ef');
  for (const x of [-5.75, -3.1, -1.1, 1.1, 3.1, 5.75]) s.box(x, 0, 1, 0, 0.4, wide + 0.01, 1.5, 2.6);
  s.use('#7c5a93', PAINT.metal);
  s.box(0, 0, 1, 0, long + 0.01, wide + 0.02, 0.95, 1.08);
  s.use('#2b2d2e');
  for (const x of [-3.9, 3.9]) s.box(x, 0, 1, 0, 1.9, 2, 0, 0.4);
  return s;
}

/** The Skytrain that crosses the garden, one way and then the other. */
export class Train {
  readonly root = new Group();
  private time = 12;

  constructor(material: Material) {
    this.root.name = 'jewel-train';
    const geometry = car().geometry();
    for (const x of [-6.1, 6.1]) {
      const mesh = new Mesh(geometry, material);
      mesh.position.x = x;
      mesh.layers.set(MOVING);
      this.root.add(mesh);
    }
    const [ax, az] = place(0, 0);
    const [bx, bz] = place(1, 0);
    this.root.rotation.y = -Math.atan2(bz - az, bx - ax);
    this.root.visible = false;
  }

  update(dt: number, near: boolean): void {
    this.time += dt;
    const lap = Math.floor(this.time / EVERY);
    const along = (this.time % EVERY) * SPEED - REACH;
    this.root.visible = near && along < REACH;
    if (!this.root.visible) return;
    const [x, z] = place(lap % 2 ? -along : along, TRACK.across);
    this.root.position.set(x, GROUND + TRACK.top - 0.05, z);
  }
}
