import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, MeshStandardMaterial, TubeGeometry, CatmullRomCurve3, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { THROW } from './physics.ts';
import { MOVING } from '../../look/cast.ts';

const ALONG = 96;
/** Two flat strands, twisted round each other, as raffia string is. */
const STRANDS = 2;
/** Metres. Real raffia is thinner still, and wouldn't show against a tower. */
const THICK = 0.017;
/** Half the width of a strand against how far it lies from the middle. */
const FLAT = 1.25;
/** Turns of the strands in a metre, and at most between two points of the line. */
const TWIST = 7;
const MOST_TWIST = 0.85;
/** Seconds in which it is gone after letting go. */
const FALL = 0.75;
/** Metres of loose end behind the hand. */
const LOOSE_END = 0.7;

const PINK = new Color('#f0487a');
const PALE = new Color('#ffc4d6');

/** The bow it ties itself into on the wall. */
function bow(): BufferGeometry {
  const curve = (...points: [number, number, number][]): BufferGeometry =>
    new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), 20, 0.05, 5);
  const side = (s: number): BufferGeometry[] => [
    curve([0, 0, 0], [s * 0.35, 0.32, 0.1], [s * 0.78, 0.24, 0.14], [s * 0.66, -0.06, 0.12], [0, 0, 0.04]),
    curve([0, 0, 0], [s * 0.18, -0.35, 0.1], [s * 0.3, -0.85, 0.02]),
  ];
  return mergeGeometries([...side(-1), ...side(1)]);
}

/** The pink raffia string that kopi to take away hangs from, only much longer. */
export class RopeView {
  readonly group = new Group();
  private readonly line: Mesh;
  private readonly bow: Mesh;
  private readonly from = new Vector3();
  private readonly to = new Vector3();
  private readonly along = new Vector3();
  private readonly u = new Vector3();
  private readonly w = new Vector3();
  private readonly p = new Vector3();
  private thrown = 0;
  private fallen = FALL;

  constructor() {
    const g = new BufferGeometry();
    const count = (ALONG + 1) * STRANDS * 2;
    const color = new Float32Array(count * 3);
    const index: number[] = [];
    for (let k = 0; k < STRANDS; k++) {
      for (let i = 0; i <= ALONG; i++) {
        const a = (k * (ALONG + 1) + i) * 2;
        PINK.toArray(color, a * 3);
        // One edge catches the light.
        (k ? PALE : PINK).toArray(color, (a + 1) * 3);
        if (i < ALONG) index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
    g.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('color', new BufferAttribute(color, 3));
    g.setIndex(index);
    this.line = new Mesh(g, new MeshStandardMaterial({ vertexColors: true, roughness: 0.38, side: DoubleSide }));
    this.bow = new Mesh(bow(), new MeshStandardMaterial({ color: PINK, roughness: 0.38 }));
    this.group.add(this.line, this.bow);
    for (const mesh of [this.line, this.bow]) {
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.layers.set(MOVING);
    }
    this.group.visible = false;
  }

  /** `anchor` is null once it has been let go. `eye` keeps it wide enough to see from afar. */
  update(dt: number, hand: Readonly<Vector3>, anchor: Readonly<Vector3> | null, age: number, eye: Readonly<Vector3>): void {
    const { line, from, to, along, u, w, p } = this;
    if (anchor) {
      this.fallen = 0;
      this.thrown = Math.min(1, age / THROW);
      from.copy(hand);
      to.copy(anchor);
    } else this.fallen += dt;
    this.group.visible = this.fallen < FALL;
    if (!this.group.visible) return;
    const gone = this.fallen / FALL;
    along.subVectors(to, from);
    const long = along.length() || 1;
    along.divideScalar(long);
    u.set(along.z, 0, -along.x);
    if (u.lengthSq() < 1e-6) u.set(1, 0, 0);
    u.normalize();
    w.crossVectors(along, u);
    const position = line.geometry.getAttribute('position') as BufferAttribute;
    const normal = line.geometry.getAttribute('normal') as BufferAttribute;
    line.position.copy(from);
    // Eased, so that it leaves the hand fast and reaches the wall softly.
    const out = 1 - (1 - this.thrown) ** 2;
    const since = age - THROW;
    // Coils while it flies. Once tied, it hums like a string that has been plucked.
    const coil = this.thrown < 1 ? 0.75 * Math.sin(this.thrown * Math.PI) : 0;
    const hum = anchor && since > 0 ? 0.34 * Math.exp(-5.5 * since) * Math.sin(since * 46) : 0;
    const twist = Math.min(TWIST * (long / ALONG) * Math.PI * 2, MOST_TWIST);
    for (let i = 0; i <= ALONG; i++) {
      // The first few points are the end that hangs from the hand.
      const t = Math.max(0, (i - 4) / (ALONG - 4));
      const tail = Math.max(0, 1 - i / 4) * LOOSE_END * (anchor ? 1 : 0);
      const s = t * out;
      const belly = Math.sin(t * Math.PI);
      // After letting go the hand's end falls and curls up towards the wall.
      p.copy(along).multiplyScalar(long * (s + gone * gone * (1 - s) * 0.7));
      p.addScaledVector(u, Math.sin(t * 26 - age * 30) * coil * t + hum * belly + Math.sin(t * 17 + gone * 9) * gone * (1 - t) * 1.6);
      p.addScaledVector(w, Math.cos(t * 26 - age * 30) * coil * t + Math.cos(t * 13 + gone * 7) * gone * (1 - t) * 1.1);
      p.y -= gone * gone * (1 - t) * 13 + belly * long * 0.004 + tail;
      p.x += tail * 0.25 * Math.sin(age * 9 + tail * 4);
      const away = Math.hypot(p.x + from.x - eye.x, p.y + from.y - eye.y, p.z + from.z - eye.z);
      const r = Math.max(THICK, away * 0.00075) * (1 - gone * gone) * (tail ? 0.7 : 1) * Math.min(1, 0.2 + away * 0.25);
      for (let k = 0; k < STRANDS; k++) {
        const a = i * twist + (k * Math.PI * 2) / STRANDS;
        const [c, n] = [Math.cos(a), Math.sin(a)];
        const at = (k * (ALONG + 1) + i) * 2;
        for (const s of [0, 1]) {
          const side = (s * 2 - 1) * FLAT;
          const [x, y] = [(c - n * side) * r, (n + c * side) * r];
          position.setXYZ(at + s, p.x + u.x * x + w.x * y, p.y + u.y * x + w.y * y, p.z + u.z * x + w.z * y);
          normal.setXYZ(at + s, u.x * c + w.x * n, u.y * c + w.y * n, u.z * c + w.z * n);
        }
      }
    }
    position.needsUpdate = normal.needsUpdate = true;

    this.bow.visible = this.thrown >= 1;
    if (!this.bow.visible) return;
    this.bow.position.copy(to);
    this.bow.lookAt(eye);
    const pop = 1 + 0.5 * Math.exp(-9 * Math.max(0, since)) * Math.cos(since * 24);
    this.bow.scale.setScalar(Math.max(0.4, to.distanceTo(eye) * 0.011) * pop * (1 - gone * gone));
  }
}
