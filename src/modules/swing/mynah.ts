import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, ConeGeometry, DoubleSide, Group, Mesh, MeshStandardMaterial, Points,
  PointsMaterial, Shape, ShapeGeometry, SphereGeometry, SRGBColorSpace, Sprite, SpriteMaterial, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MOVING } from '../../look/cast.ts';
import { bigKopi } from './otter.ts';
import { Ribbon } from './ribbon.ts';
import type { Thief } from './thief.ts';

const BLACK = '#33302f';
const BROWN = '#5a4334';
const GREY = '#6b5c50';
const WHITE = '#f4f2ea';
const YELLOW = '#ffb81c';
/** Metres from the camera from which on it is drawn larger, and how much at least and at most. It never looks as large as the otter. */
const LARGER = { from: 21, least: 0.42, most: 7 };
/** What it drips is wider than its size asks for, as that tells from afar where it is. */
const TRAIL = 0.55;
/** A soft light around it from afar: metres from the camera where that begins and where it is at its strongest, and how strong. */
const HALO = { from: 10, to: 35, most: 0.75 };
/** What drips out of the bag all the way. */
const DRIPS = '#ffbe6e';
/** How far it leans back, in radians, so that its wings are seen from behind. */
const LEANS = 0.42;
const FEATHERS = 26;
const FALL = 1.8;
/** Beats of the wings in a second. */
const BEATS = { flies: 4.2, tired: 2.2, darts: 8 };

const shade = new Color();
function tinted(geometry: BufferGeometry, colour: string): BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.deleteAttribute('uv');
  shade.set(colour);
  const n = flat.getAttribute('position').count;
  flat.setAttribute('color', new BufferAttribute(new Float32Array(n * 3).map((_, i) => shade.toArray()[i % 3]!), 3));
  return flat;
}
const ball = (r: number, x: number, y: number, z: number, colour: string, sx = 1, sy = 1, sz = 1): BufferGeometry =>
  tinted(new SphereGeometry(r, 18, 12).scale(sx, sy, sz).translate(x, y, z), colour);

function haloPicture(): CanvasTexture {
  const canvas = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const pen = canvas.getContext('2d')!;
  const soft = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  soft.addColorStop(0, '#ffe9b8ff');
  soft.addColorStop(0.45, '#ffd98a90');
  soft.addColorStop(1, '#ffd98a00');
  pen.fillStyle = soft;
  pen.fillRect(0, 0, 64, 64);
  const picture = new CanvasTexture(canvas);
  picture.colorSpace = SRGBColorSpace;
  return picture;
}

/** Looks towards -z. The dark parts, and those that are seen at night as well. */
function body(): [dark: BufferGeometry, bright: BufferGeometry] {
  const dark = mergeGeometries([
    ball(0.24, 0, 0, 0, BLACK, 1, 0.92, 1.75),
    ball(0.2, 0, -0.05, 0.08, GREY, 1, 0.9, 1.7),
    ball(0.19, 0, 0.13, -0.46, BLACK, 0.95, 1, 1.08),
    // Its crest, never combed.
    ...[0, 1, 2].map((i) => tinted(new ConeGeometry(0.035, 0.17, 6).rotateX(-0.5 - i * 0.35).translate(0, 0.33 - i * 0.02, -0.55 + i * 0.09), BLACK)),
    ...[-1, 1].map((s) => ball(0.028, s * 0.185, 0.18, -0.605, '#111111')),
    tinted(new BoxGeometry(0.24, 0.03, 0.42).rotateX(-0.08).translate(0, 0.03, 0.58), BLACK),
  ])!;
  const bright = mergeGeometries([
    tinted(new ConeGeometry(0.065, 0.27, 10).rotateX(-Math.PI / 2).translate(0, 0.09, -0.77), YELLOW),
    // The yellow patch round the eye that makes a mynah look cross.
    ...[-1, 1].flatMap((s) => [
      ball(0.08, s * 0.12, 0.17, -0.56, YELLOW, 0.7, 0.8, 1.3),
      ball(0.05, s * 0.155, 0.18, -0.585, WHITE),
      tinted(new BoxGeometry(0.03, 0.03, 0.26).rotateX(0.25).translate(s * 0.09, -0.24, 0.12), YELLOW),
    ]),
    tinted(new BoxGeometry(0.34, 0.04, 0.16).rotateX(-0.08).translate(0, 0.055, 0.81), WHITE),
  ])!;
  return [dark, bright];
}

/** The right one, from the shoulder outwards. */
function wing(): [dark: BufferGeometry, bright: BufferGeometry] {
  const flat = (points: [number, number][], colour: string, lift: number): BufferGeometry => {
    const shape = new Shape();
    points.forEach(([x, z], i) => (i ? shape.lineTo(x, z) : shape.moveTo(x, z)));
    return tinted(new ShapeGeometry(shape).rotateX(Math.PI / 2).translate(0, lift, 0), colour);
  };
  const outline: [number, number][] = [[0, -0.2], [0.45, -0.3], [0.85, -0.22], [1.2, 0.05], [1.05, 0.12], [1.02, 0.22], [0.85, 0.2], [0.8, 0.3], [0.62, 0.25], [0.55, 0.34], [0.3, 0.28], [0, 0.26]];
  // White windows, on both sides.
  const patch: [number, number][] = [[0.42, -0.16], [0.82, -0.12], [1.02, 0.06], [0.84, 0.17], [0.42, 0.18]];
  return [flat(outline, BROWN, 0), mergeGeometries([flat(patch, WHITE, 0.014), flat(patch, WHITE, -0.014)])!];
}

/** The thief to be seen: a mynah smaller than the otter, with the bag in its feet, and feathers when it is grabbed. */
export class MynahView {
  readonly group = new Group();
  private readonly bird = new Group();
  private readonly wings: [Group, Group];
  private readonly kopi = bigKopi();
  private readonly ribbon = new Ribbon(DRIPS);
  private readonly feathers: Points<BufferGeometry, PointsMaterial>;
  private readonly halo = new Sprite(new SpriteMaterial({ map: haloPicture(), transparent: true, depthWrite: false, opacity: 0 }));
  private readonly speeds = new Float32Array(FEATHERS * 3);
  private fallen = FALL;
  private beat = 0;
  private yaw = 0;
  private bank = 0;
  private pitch = 0;
  private readonly bagAt = new Vector3();

  constructor() {
    // A little light of its own, or it would be a black dot against a dark tower.
    const look = new MeshStandardMaterial({ vertexColors: true, roughness: 0.65, side: DoubleSide, emissive: '#4a4038', emissiveIntensity: 0.4 });
    const glow = new MeshStandardMaterial({ vertexColors: true, roughness: 0.65, side: DoubleSide, emissive: '#8a7a58', emissiveIntensity: 0.9 });
    const part = ([dark, bright]: readonly [BufferGeometry, BufferGeometry]): Group => new Group().add(new Mesh(dark, look), new Mesh(bright, glow));
    const shapes = wing();
    const [left, right] = [part(shapes), part(shapes)];
    right.scale.set(1.35, 1, 1.35);
    left.scale.set(-1.35, 1, 1.35);
    right.position.set(0.14, 0.08, -0.1);
    left.position.set(-0.14, 0.08, -0.1);
    this.wings = [left, right];
    this.kopi.scale.setScalar(2.2);
    this.kopi.position.set(0, -0.26, 0.1);
    this.bird.add(part(body()), left, right, this.kopi);
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(FEATHERS * 3), 3));
    g.setAttribute('color', new BufferAttribute(new Float32Array(FEATHERS * 3).map((_, i) => (Math.floor(i / 3) % 3 ? 0.03 : 0.95)), 3));
    this.feathers = new Points(g, new PointsMaterial({ vertexColors: true, size: 0.55, opacity: 0, transparent: true, depthWrite: false }));
    this.halo.renderOrder = -1;
    this.group.add(this.halo, this.bird, this.ribbon.mesh, this.feathers);
    this.group.traverse((o) => {
      o.frustumCulled = false;
      o.castShadow = false;
      o.layers.set(MOVING);
    });
  }

  /** At the start of another chase. */
  reset({ x, y, z }: Readonly<Vector3>): void {
    this.bird.position.set(x, y, z);
    this.ribbon.reset();
    this.fallen = FALL;
    this.group.visible = true;
  }

  grabbed({ x, y, z }: Readonly<Vector3>): void {
    this.fallen = 0;
    const p = this.feathers.geometry.getAttribute('position') as BufferAttribute;
    for (let i = 0; i < FEATHERS; i++) {
      const round = Math.random() * Math.PI * 2;
      const out = 1.5 + Math.random() * 4;
      p.setXYZ(i, x, y, z);
      this.speeds.set([Math.cos(round) * out, 1 + Math.random() * 3.5, Math.sin(round) * out], i * 3);
    }
    p.needsUpdate = true;
  }

  update(dt: number, thief: Readonly<Pick<Thief, 'position' | 'velocity' | 'tired'>>, eye: Readonly<Vector3>): void {
    const { bird, wings, kopi } = this;
    const { position: p, velocity: v } = thief;
    const speed = v.length();
    const flat = Math.hypot(v.x, v.z);
    const ease = Math.min(1, dt * 6);
    if (flat > 1) {
      const wanted = Math.atan2(-v.x, -v.z);
      const by = Math.atan2(Math.sin(wanted - this.yaw), Math.cos(wanted - this.yaw));
      this.yaw += by * ease;
      this.bank += (Math.min(0.9, Math.max(-0.9, by * 2.5)) - this.bank) * ease;
      this.pitch += (Math.min(0.7, Math.max(-0.7, Math.atan2(v.y, flat))) - this.pitch) * ease;
    }
    this.beat += dt * Math.PI * 2 * (thief.tired ? BEATS.tired : speed > 32 ? BEATS.darts : BEATS.flies);
    const size = Math.min(LARGER.most, Math.max(LARGER.least, eye.distanceTo(p) / LARGER.from));
    bird.scale.setScalar(size);
    bird.position.copy(p);
    // Out of breath it wobbles.
    if (thief.tired) bird.position.y += Math.sin(this.beat * 0.5) * 0.25 * size;
    bird.rotation.set(this.pitch * 0.6 + LEANS, this.yaw, this.bank, 'YXZ');
    const flap = Math.sin(this.beat) * (thief.tired ? 0.45 : 0.75) + 0.15;
    wings[1].rotation.z = flap;
    wings[0].rotation.z = -flap;
    kopi.rotation.set(-this.pitch * 0.6 - LEANS + Math.sin(this.beat * 0.5) * 0.12 + Math.min(0.5, speed * 0.015), 0, -this.bank);
    this.halo.position.copy(p).addScaledVector(this.bagAt.subVectors(p, eye).normalize(), size);
    this.halo.scale.setScalar(4.6 * size);
    this.halo.material.opacity = HALO.most * Math.min(1, Math.max(0, (eye.distanceTo(p) - HALO.from) / (HALO.to - HALO.from)));
    this.bagAt.set(p.x, p.y - 0.9 * size, p.z);
    this.ribbon.update(dt, this.bagAt, TRAIL * size, 1, eye);
    const { feathers } = this;
    // Clear and not hidden, or its shader would only be made at the first grab.
    feathers.material.opacity = Math.min(1, Math.max(0, FALL - this.fallen) * 2);
    if (this.fallen >= FALL) return;
    this.fallen += dt;
    const at = feathers.geometry.getAttribute('position') as BufferAttribute;
    for (let i = 0; i < FEATHERS; i++) {
      const k = i * 3;
      const slow = Math.exp(-2.2 * dt);
      this.speeds[k]! *= slow;
      this.speeds[k + 2]! *= slow;
      this.speeds[k + 1] = Math.max(-1.6, this.speeds[k + 1]! - 6 * dt);
      const sway = Math.sin(this.fallen * 7 + i) * 0.9;
      at.setXYZ(i, at.getX(i) + (this.speeds[k]! + sway) * dt, at.getY(i) + this.speeds[k + 1]! * dt, at.getZ(i) + this.speeds[k + 2]! * dt);
    }
    at.needsUpdate = true;
  }
}
