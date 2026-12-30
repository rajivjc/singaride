import {
  BufferAttribute, Color, ConeGeometry, DoubleSide, Euler, Group, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, SphereGeometry, TorusGeometry, Vector3,
  type BufferGeometry, type PerspectiveCamera,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MOVING } from '../../look/cast.ts';
import { FEET, type SwingPhysics } from './physics.ts';
import { haloPicture } from './halo.ts';
import { PUPS, type Pups } from './pups.ts';

const FUR = '#7a543b';
const CREAM = '#ead8b8';
const DARK = '#17110e';
/** Metres from the camera from which on one that hides is drawn larger, and how much at most. */
const LARGER = { from: 10, least: 2.1, most: 7 };
/** The light around one that hides: how wide it is for a pup of size 1 that is looked for, and for the others, how far it swells and shrinks, and how strong it is. */
const HALO = { wide: 2.3, others: 1.3, swells: 0.12, strong: 0.9 };
/** A soft shaft of light over the one that is looked for, for when a roof or a tree is in the way. All for a pup of size 1. */
const SHAFT = { wide: 0.42, high: 5, up: 2.3 };
/** Metres from the player within which it waves instead of only hopping. */
const WAVES = 70;
/** Where the arm that waves begins, and how far round it goes when it does, in radians. */
const SHOULDER = new Vector3(0.115, 0.34, -0.05);
const WAVE = { up: 2.5, by: 0.45, fast: 9 };
/** Metres within which those that hide are drawn at all. */
const SEEN = 420;
/** Metres from the otter's middle to where a pup that swims has its feet. */
const DEEP = 0.28;
/** Seconds in which one that was just found grows into its place. */
const HOP = 0.28;
/** How far one leans forward as it glides, in radians. */
const GLIDES = 1.05;

const shade = new Color();
function tinted(geometry: BufferGeometry, colour: string): BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.deleteAttribute('uv');
  const [r, g, b] = shade.set(colour).toArray();
  const n = flat.getAttribute('position').count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set([r, g, b], i * 3);
  flat.setAttribute('color', new BufferAttribute(c, 3));
  return flat;
}
const ball = (at: [number, number, number], size: [number, number, number], colour: string, fine = 12): BufferGeometry =>
  tinted(new SphereGeometry(1, fine, Math.ceil(fine * 0.7)).scale(...size).translate(...at), colour);

/** Sits up, as they do when they look out for somebody. It looks towards -z, and stands on 0. */
const pupShape = (): BufferGeometry => mergeGeometries([
  ball([0, 0.2, 0.02], [0.135, 0.21, 0.13], FUR, 16),
  ball([0, 0.2, -0.045], [0.1, 0.165, 0.09], CREAM, 14),
  ball([0, 0.49, -0.01], [0.145, 0.125, 0.14], FUR, 16),
  ball([0, 0.455, -0.11], [0.082, 0.056, 0.062], CREAM),
  ball([0, 0.485, -0.17], [0.03, 0.02, 0.016], DARK, 8),
  ...[-1, 1].flatMap((s) => [
    ball([s * 0.068, 0.525, -0.122], [0.024, 0.029, 0.018], DARK, 10),
    ball([s * 0.074, 0.536, -0.138], [0.007, 0.008, 0.005], '#ffffff', 6),
    ball([s * 0.128, 0.565, 0.015], [0.032, 0.038, 0.02], FUR, 8),
    ball([s * 0.085, 0.03, -0.08], [0.05, 0.03, 0.08], FUR, 10),
  ]),
  ball([-0.13, 0.27, -0.07], [0.035, 0.085, 0.04], FUR, 10),
  tinted(new ConeGeometry(0.06, 0.42, 10).rotateX(Math.PI / 2).scale(1, 0.6, 1).translate(0, 0.045, 0.3), FUR),
])!;
/** The other arm, which hangs from 0. */
const armShape = (): BufferGeometry => ball([0.015, -0.07, -0.02], [0.035, 0.085, 0.04], FUR, 10);
const scarfShape = (): BufferGeometry => mergeGeometries([
  tinted(new TorusGeometry(0.108, 0.036, 8, 20).rotateX(Math.PI / 2).scale(1, 0.9, 1).translate(0, 0.385, 0), '#ffffff'),
  tinted(new ConeGeometry(0.075, 0.2, 8).rotateX(Math.PI * 0.86).scale(1, 1, 0.4).translate(0.09, 0.3, 0.1), '#ffffff'),
])!;

/** Its scarf, spread out between its arms as it glides. One side of it is the pup's back. */
function capeShape(): BufferGeometry {
  const sheet = new PlaneGeometry(0.62, 0.56, 6, 3);
  const at = sheet.getAttribute('position');
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i);
    const down = 0.5 - at.getY(i) / 0.56;
    // Narrow at the neck, and full of air.
    at.setXYZ(i, x * (0.45 + 0.55 * down), at.getY(i) + 0.13, 0.13 + 0.12 * Math.sin(down * Math.PI * 0.7) - x * x * 0.7);
  }
  sheet.computeVertexNormals();
  return tinted(sheet, '#ffffff');
}

/**
 * Where the pup that was found as number `k` goes, seen from the otter: metres aside, up and back. In the air
 * they are two lines like those of geese, down and outwards, so the way ahead and the pin above it stay free. On
 * the ground and the water they are at its sides and never behind it, where the thumbs and their buttons are.
 */
export function placeOf(k: number, flies: boolean, out: Vector3): Vector3 {
  const side = k % 2 ? 1 : -1;
  const row = Math.floor(k / 2);
  if (flies) return out.set(side * (0.78 + row * 0.29), -0.15 - row * 0.25, 0.15 + row * 0.12);
  return out.set(side * (0.62 + row * 0.27), 0, row % 2 ? -0.75 : -0.15);
}

/** The pups, all in five draws: those that still hide, and those that have come along. */
export class Raft {
  readonly group = new Group();
  private readonly pups: InstancedMesh;
  private readonly scarfs: InstancedMesh;
  private readonly capes: InstancedMesh;
  private readonly arms: InstancedMesh;
  private readonly halos: InstancedMesh;
  private readonly at = PUPS.map(() => new Vector3());
  /** Where each one that has come along is, seen from the otter as in `placeOf`. */
  private readonly off = PUPS.map(() => new Vector3());
  /** How far each has grown into its place, from 0 to 1. */
  private readonly out = PUPS.map(() => 0);
  private time = 0;
  /** From 0 on the ground to 1 in the air. */
  private air = 0;
  private readonly to = new Vector3();
  private readonly spot = new Vector3();
  private readonly size = new Vector3();
  private readonly turn = new Quaternion();
  private readonly put = new Matrix4();
  private readonly arm = new Matrix4();
  private readonly armTurn = new Matrix4();
  private readonly lean = new Euler(0, 0, 0, 'YXZ');

  constructor() {
    const look = (glow: string): MeshStandardMaterial => new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, emissive: glow, emissiveIntensity: 0.25 });
    this.pups = new InstancedMesh(pupShape(), look('#7a5a40'), PUPS.length);
    this.scarfs = new InstancedMesh(scarfShape(), look('#888888'), PUPS.length);
    const cloth = look('#888888');
    cloth.side = DoubleSide;
    this.capes = new InstancedMesh(capeShape(), cloth, PUPS.length);
    PUPS.forEach(({ colour }, i) => {
      for (const mesh of [this.scarfs, this.capes]) mesh.setColorAt(i, new Color(colour));
    });
    this.arms = new InstancedMesh(armShape(), this.pups.material, PUPS.length);
    this.halos = new InstancedMesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: haloPicture('#ffd25e', '#ffb21c'), transparent: true, depthWrite: false, opacity: HALO.strong, fog: false }), PUPS.length * 2);
    this.halos.renderOrder = -1;
    for (const mesh of [this.pups, this.scarfs, this.capes, this.arms, this.halos]) {
      mesh.frustumCulled = false;
      mesh.layers.set(MOVING);
      this.group.add(mesh);
    }
  }

  update(dt: number, pups: Readonly<Pups>, physics: Readonly<SwingPhysics>, camera: PerspectiveCamera): void {
    this.time += dt;
    const { time, to, spot, size, turn, put } = this;
    const { position: p, heading, mode, speed } = physics;
    const swims = mode === 'swim';
    // On the water only their heads and shoulders show.
    const floor = swims ? p.y - DEEP : p.y - FEET;
    const flies = !swims && mode !== 'ground';
    const glides = flies && mode !== 'wall';
    this.air += ((glides ? 1 : 0) - this.air) * (1 - Math.exp(-dt * 6));
    const { air } = this;
    // As the player sees them, so that nobody stands under a thumb after a turn.
    const view = Math.atan2(p.x - camera.position.x, camera.position.z - p.z);
    const [s, c] = [Math.sin(view), Math.cos(view)];
    let k = 0;
    PUPS.forEach(({ id, goal }, i) => {
      const at = this.at[i]!;
      let scale = 0;
      let round = 0;
      let lift = 0;
      let tilt = 0;
      let roll = 0;
      const found = pups.found.has(id);
      const sought = pups.seek?.id === id;
      if (found) {
        placeOf(k, flies, to);
        // The later one came, the more easily it sways.
        const off = this.off[i]!.lerp(to, 1 - Math.exp(-dt * (5.5 - k * 0.3)));
        const before = this.out[i]!;
        if (before === 0) off.set(0, 0, 0);
        scale = this.out[i] = Math.min(1, before + dt / HOP);
        const sway = air * Math.sin(time * 1.9 + i * 2.1);
        const aside = off.x + sway * 0.07;
        at.set(p.x - s * off.z + c * aside, floor + off.y + (flies ? 0.35 : 0), p.z + c * off.z + s * aside);
        const hop = Math.abs(Math.sin(time * (speed > 1 ? 11 : 2.6) + i * 1.7)) * (speed > 1 ? 0.13 : 0.035);
        lift = (swims ? Math.sin(time * 3 + i) * 0.03 : (1 - air) * hop) + Math.sin(scale * Math.PI) * 0.5 + air * Math.cos(time * 2.3 + i) * 0.06;
        round = -heading;
        tilt = -air * GLIDES;
        roll = -air * (off.x * 0.12 + sway * 0.2);
        k++;
      } else {
        at.set(goal.x, goal.y, goal.z);
        const far = camera.position.distanceTo(at);
        if (far < SEEN) scale = Math.min(LARGER.most, Math.max(LARGER.least, far / LARGER.from));
        // Turned to whoever comes, and hopping so that they look.
        round = Math.atan2(at.x - p.x, at.z - p.z);
        lift = Math.max(0, Math.sin(time * 5 + i)) * 0.3 * scale;
      }
      spot.set(at.x, at.y + lift, at.z);
      put.compose(spot, turn.setFromEuler(this.lean.set(tilt, round, roll)), size.setScalar(Math.max(1e-4, scale)));
      this.pups.setMatrixAt(i, put);
      this.scarfs.setMatrixAt(i, put);
      const waves = !found && p.distanceTo(at) < WAVES;
      this.arm.makeTranslation(SHOULDER).multiply(this.armTurn.makeRotationZ(waves ? WAVE.up + Math.sin(time * WAVE.fast) * WAVE.by : 0));
      this.arms.setMatrixAt(i, this.arm.premultiply(put));
      // Out of sight on the ground.
      size.setScalar(Math.max(1e-4, found ? scale * this.air : 0));
      this.capes.setMatrixAt(i, put.compose(spot, turn, size));
      // Right behind it, and turned to the camera.
      const wide = found ? 0 : scale * (sought ? HALO.wide : HALO.others) * (1 + HALO.swells * Math.sin(time * 2.4 + i));
      spot.set(at.x, at.y + 0.35 * scale, at.z).addScaledVector(to.subVectors(at, camera.position).normalize(), 0.3 * scale);
      this.halos.setMatrixAt(i, put.compose(spot, camera.quaternion, size.setScalar(Math.max(1e-4, wide))));
      spot.y += SHAFT.up * scale;
      size.set(SHAFT.wide, SHAFT.high, 1).multiplyScalar(sought ? Math.max(1e-4, scale) : 1e-4);
      this.halos.setMatrixAt(PUPS.length + i, put.compose(spot, turn.setFromEuler(this.lean.set(0, -view, 0)), size));
    });
    for (const mesh of [this.pups, this.scarfs, this.capes, this.arms, this.halos]) mesh.instanceMatrix.needsUpdate = true;
  }
}
