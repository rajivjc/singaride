import { AdditiveBlending, Color, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, type Vector3 } from 'three';
import { Halos } from '../../look/halos.ts';
import { EDGES, type Roof } from './roofs.ts';

/** Metres that the beam of a roof reaches up, and how wide it is. */
const BEAM = { high: 420, wide: 2.6 };
/** Metres to a beam within which it fades away. Close by it would stand in front of everything. */
const CLEAR = { from: 25, to: 110 };
/** Seconds in which a roof lights up, from the first lamp to the last. */
const SPREADS = 1.4;
const LAMP = { size: 8, strength: 2.6 };

interface Lit { roof: Roof; age: number; colour: Color; order: number[]; beam: Mesh<CylinderGeometry, MeshBasicMaterial> }

/**
 * The lamps along the edge of every roof that is lit, with a beam into the sky, and one more beam on the
 * roof that comes next. The glow of the lamps is the same as that of the city's own.
 */
export class RoofLights {
  readonly group = new Group();
  private readonly halos: Halos;
  private readonly shape = new CylinderGeometry(1, 1, 1, 16, 1, true).translate(0, 0.5, 0);
  private readonly next: Lit['beam'];
  private readonly lit: Lit[] = [];
  private readonly shade = new Color();
  private time = 0;
  private settled = false;

  constructor() {
    const lamps = Object.values(EDGES).reduce((sum, { length }) => sum + length / 3, 0);
    this.halos = new Halos('fireworks', lamps);
    this.next = this.beam('#ffc26b');
    // Prepared with everything else on the way there, and so not at the first roof.
    this.group.add(this.halos.points, this.next);
    // Water mirrors what is called `halos`.
    this.group.name = 'halos roofs';
  }

  private beam(colour: string): Lit['beam'] {
    const beam = new Mesh(this.shape, new MeshBasicMaterial({ color: colour, transparent: true, opacity: 0, blending: AdditiveBlending, side: DoubleSide, depthWrite: false, fog: false }));
    beam.frustumCulled = false;
    beam.renderOrder = 11;
    return beam;
  }

  has(roof: Roof): boolean {
    return this.lit.some((it) => it.roof === roof);
  }

  /** `x` and `z` are where the otter landed. The light runs round from there. */
  light(roof: Roof, x: number, z: number): void {
    const at = EDGES[roof.id] ?? [];
    const far = Array.from({ length: at.length / 3 }, (_, i) => Math.hypot(at[i * 3]! - x, at[i * 3 + 2]! - z));
    const most = Math.max(1, ...far);
    const beam = this.beam(roof.colour);
    beam.position.set(roof.x, roof.y, roof.z);
    this.group.add(beam);
    this.lit.push({ roof, age: 0, colour: new Color(roof.colour), order: far.map((f) => (f / most) * SPREADS), beam });
    this.settled = false;
  }

  /** All out. */
  clear(): void {
    for (const { beam } of this.lit) {
      beam.removeFromParent();
      beam.material.dispose();
    }
    this.lit.length = 0;
    this.settled = false;
  }

  /** `next` is the place to go to, and `eye` where the camera is. */
  update(dt: number, next: Readonly<{ x: number; y: number; z: number }> | null, eye: Readonly<Vector3>): void {
    this.time += dt;
    const away = (roof: Readonly<{ x: number; z: number }>): number => Math.hypot(roof.x - eye.x, roof.z - eye.z);
    const seen = (roof: Readonly<{ x: number; z: number }>): number => Math.min(1, Math.max(0, (away(roof) - CLEAR.from) / (CLEAR.to - CLEAR.from)));
    this.next.visible = next !== null;
    if (next) {
      this.next.position.set(next.x, next.y, next.z);
      const wide = Math.max(0.6, away(next) * 0.004);
      this.next.scale.set(wide, BEAM.high, wide);
      this.next.material.opacity = (0.16 + 0.05 * Math.sin(this.time * 2.4)) * seen(next);
    }
    for (const it of this.lit) {
      it.age += dt;
      const up = 1 - Math.exp(-2.2 * it.age);
      it.beam.scale.set(BEAM.wide, BEAM.high * up, BEAM.wide);
      it.beam.material.opacity = 0.2 * up * seen(it.roof);
    }
    if (this.settled) return;
    const { halos, shade } = this;
    halos.begin();
    this.settled = true;
    for (const { roof, age, colour, order } of this.lit) {
      const at = EDGES[roof.id] ?? [];
      if (age < SPREADS + 1) this.settled = false;
      for (const [i, late] of order.entries()) {
        const on = Math.min(1, Math.max(0, (age - late) * 3));
        if (on > 0) halos.add({ x: at[i * 3]!, y: at[i * 3 + 1]!, z: at[i * 3 + 2]!, size: LAMP.size, colour: shade.copy(colour).multiplyScalar(LAMP.strength * on) });
      }
    }
    halos.end();
    halos.points.visible = this.lit.length > 0;
  }

  dispose(): void {
    this.clear();
    this.group.removeFromParent();
    this.shape.dispose();
    this.next.material.dispose();
    // Its material belongs to all the city's lamps.
    this.halos.points.geometry.dispose();
  }
}
