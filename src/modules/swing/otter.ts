import {
  BufferAttribute, BufferGeometry, CanvasTexture, Color, DoubleSide, Euler, Group, Matrix4, Mesh, MeshPhysicalMaterial,
  MeshStandardMaterial, Quaternion, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector3, type Material, type Object3D,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MOVING } from '../../look/cast.ts';
import { FEET, THROW, type SwingPhysics } from './physics.ts';
import type { Trick } from './score.ts';
import { TOWELS, type TowelLook } from './towels.ts';

type V3 = [number, number, number];
/** Height, half width, half depth, then how far the middle sits forward (-) or back (+). */
type Ring = readonly [y: number, rx: number, rz: number, z?: number];
type Paint = string | ((x: number, y: number, z: number) => string | null);

const FUR = '#6b4a35';
const CREAM = '#d8c2a0';
const PAD = '#3b2a22';
const COTTON = '#f1efe6';
const KOPI = '#4a2412';
const STRING = '#e0304a';

const shade = new Color();

/** Gives each face a colour, or leaves it out where the paint is null. */
function painted(geometry: BufferGeometry, paint: Paint): BufferGeometry {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  const p = flat.getAttribute('position');
  const n = flat.getAttribute('normal');
  const [position, normal, color]: [number[], number[], number[]] = [[], [], []];
  for (let i = 0; i < p.count; i += 3) {
    const at = [0, 1, 2].map((k) => (p.getComponent(i, k) + p.getComponent(i + 1, k) + p.getComponent(i + 2, k)) / 3) as V3;
    const chosen = typeof paint === 'string' ? paint : paint(...at);
    if (chosen === null) continue;
    shade.set(chosen);
    for (let j = i; j < i + 3; j++) {
      position.push(p.getX(j), p.getY(j), p.getZ(j));
      normal.push(n.getX(j), n.getY(j), n.getZ(j));
      color.push(shade.r, shade.g, shade.b);
    }
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  out.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  out.setAttribute('color', new BufferAttribute(new Float32Array(color), 3));
  return out;
}

const cubic = (a: number, b: number, c: number, d: number, t: number): number =>
  b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

/** Rings stacked up an axis, on a smooth curve through them. */
function turned(rings: readonly Ring[], paint: Paint, sides = 28, steps = 5, box = 2): BufferGeometry {
  const rows: Ring[] = [];
  const at = (i: number, k: number): number => rings[Math.min(rings.length - 1, Math.max(0, i))]![k] ?? 0;
  for (let i = 0; i + 1 < rings.length; i++) {
    for (let s = 0; s < steps; s++) rows.push([0, 1, 2, 3].map((k) => {
      const v = cubic(at(i - 1, k), at(i, k), at(i + 1, k), at(i + 2, k), s / steps);
      return k === 1 || k === 2 ? Math.max(0.0005, v) : v;
    }) as unknown as Ring);
  }
  rows.push(rings.at(-1)!);
  const position: number[] = [];
  const index: number[] = [];
  for (const [y, rx, rz, z = 0] of rows) {
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2;
      const e = 2 / box;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      position.push(Math.sign(s) * Math.abs(s) ** e * rx, y, z + Math.sign(c) * Math.abs(c) ** e * rz);
    }
  }
  const up = rows.at(-1)![0] > rows[0]![0];
  for (let j = 0; j + 1 < rows.length; j++) {
    for (let k = 0; k < sides; k++) {
      const [a, b, c, d] = [j * sides + k, j * sides + ((k + 1) % sides), (j + 1) * sides + ((k + 1) % sides), (j + 1) * sides + k];
      if (up) index.push(a, b, c, a, c, d);
      else index.push(a, c, b, a, d, c);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return painted(g, paint);
}

function ball(at: V3, r: V3, paint: Paint, turn: V3 = [0, 0, 0], detail = 20): BufferGeometry {
  const g = new SphereGeometry(1, detail, Math.ceil(detail * 0.7));
  g.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(...r)));
  return painted(g, paint);
}

/** Short fur: brown, a little uneven, and pale at the throat and belly. */
const fur = (pale: (x: number, y: number, z: number) => number): Paint => (x, y, z) => {
  const n = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5;
  const grain = (n - Math.floor(n) - 0.5) * 0.05;
  return `#${tint.set(FUR).lerp(cream, Math.min(1, Math.max(0, pale(x, y, z)))).offsetHSL(0, 0, grain * 0.45).getHexString()}`;
};
const tint = new Color();
const cream = new Color(CREAM);
const plain = fur(() => 0);
const soft = (from: number, to: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

const HIPS: Ring[] = [[-0.2, 0.001, 0.001, 0.01], [-0.185, 0.09, 0.085, 0.01], [-0.1, 0.17, 0.158, 0], [0, 0.192, 0.176, -0.008], [0.09, 0.188, 0.17, -0.012]];
const TORSO: Ring[] = [
  [-0.09, 0.15, 0.14, -0.006], [0.02, 0.189, 0.172, -0.012], [0.18, 0.19, 0.166, -0.014], [0.34, 0.178, 0.148, -0.006],
  [0.48, 0.16, 0.13, 0], [0.6, 0.134, 0.118, 0], [0.7, 0.118, 0.11, -0.004], [0.8, 0.1, 0.1, -0.012],
];
const belly = fur((x, y, z) => soft(-0.04, -0.11, z) * soft(0.135, 0.07, Math.abs(x)) * (0.55 + 0.45 * soft(0.25, 0.6, y)));

function head(): BufferGeometry[] {
  const at = 0.11;
  const face = fur((x, y, z) => soft(at + 0.02, at - 0.035, y + Math.max(0, z) * 0.35) * soft(0.09, 0, z) * (0.85 + Math.abs(x)));
  const parts = [
    // Broad and rather flat on top, as an otter's head is.
    turned([
      [at - 0.115, 0.001, 0.001, -0.01], [at - 0.105, 0.075, 0.07, -0.014], [at - 0.06, 0.122, 0.122, -0.014], [at, 0.139, 0.142, -0.008],
      [at + 0.05, 0.128, 0.134, 0], [at + 0.09, 0.092, 0.1, 0.006], [at + 0.108, 0.045, 0.05, 0.01], [at + 0.112, 0.001, 0.001, 0.01],
    ], face, 44, 6),
    ball([0, at - 0.03, -0.125], [0.078, 0.05, 0.062], CREAM, [0, 0, 0], 24),
    ball([0, at + 0.006, -0.12], [0.047, 0.036, 0.068], plain, [0.18, 0, 0], 20),
    ball([0, at + 0.008, -0.184], [0.03, 0.019, 0.015], '#1d1512', [0.2, 0, 0], 16),
    // An open smile under the pads.
    ball([0, at - 0.066, -0.142], [0.032, 0.013, 0.03], '#5e2a2a', [0.1, 0, 0], 14),
    ball([0, at - 0.073, -0.147], [0.022, 0.008, 0.024], '#c9727a', [0.1, 0, 0], 12),
  ];
  for (const s of [-1, 1]) {
    parts.push(
      ball([s * 0.034, at - 0.033, -0.158], [0.035, 0.027, 0.028], CREAM, [0, 0, 0], 18),
      ball([s * 0.067, at + 0.034, -0.119], [0.0195, 0.022, 0.014], '#120c0a', [0, s * 0.45, 0], 16),
      ball([s * 0.071, at + 0.043, -0.1315], [0.0055, 0.006, 0.004], '#ffffff', [0, 0, 0], 8),
      ball([s * 0.128, at + 0.05, 0.022], [0.018, 0.03, 0.026], plain, [0, 0, s * -0.35], 14),
      ball([s * 0.137, at + 0.05, 0.012], [0.01, 0.019, 0.016], PAD, [0, 0, s * -0.35], 10),
    );
    for (let i = 0; i < 4; i++) {
      parts.push(turned([[0, 0.0011, 0.0011], [0.1, 0.0004, 0.0004]], '#f3ead9', 4, 1).rotateZ(s * (-1.35 - i * 0.16)).rotateY(s * (0.15 - i * 0.1)).translate(s * 0.05, at - 0.026 - i * 0.007, -0.168));
    }
  }
  return parts;
}

const THIGH = 0.21;
const SHIN = 0.2;
const UPPER = 0.2;
const FORE = 0.19;

const thigh = (): BufferGeometry[] => [
  turned([[0.075, 0.001, 0.001], [0.06, 0.06, 0.07], [0, 0.097, 0.112], [-0.1, 0.088, 0.1], [-0.21, 0.06, 0.066], [-0.25, 0.035, 0.04], [-0.26, 0.001, 0.001]], plain, 26),
];
const shin = (): BufferGeometry[] => [
  turned([[0.05, 0.001, 0.001], [0.035, 0.042, 0.046], [0, 0.06, 0.066], [-0.1, 0.05, 0.055], [-0.2, 0.042, 0.046], [-0.235, 0.001, 0.001]], plain, 24),
];
/** Broad, with a web between the toes. */
const foot = (): BufferGeometry[] => {
  const parts = [
    ball([0, -0.035, -0.045], [0.056, 0.03, 0.1], plain, [-0.1, 0, 0], 20),
    ball([0, -0.054, -0.1], [0.066, 0.013, 0.07], PAD, [0, 0, 0], 18),
  ];
  for (let i = 0; i < 5; i++) {
    const a = (i - 2) * 0.27;
    parts.push(ball([Math.sin(a) * 0.115, -0.049, -0.055 - Math.cos(a) * 0.1], [0.015, 0.016, 0.034], plain, [0, -a, 0], 10));
    parts.push(ball([Math.sin(a) * 0.15, -0.056, -0.055 - Math.cos(a) * 0.137], [0.005, 0.005, 0.01], PAD, [0, -a, 0], 6));
  }
  return parts;
};
const upperArm = (): BufferGeometry[] => [
  turned([[0.07, 0.001, 0.001], [0.05, 0.045, 0.05], [0, 0.066, 0.072], [-0.1, 0.055, 0.06], [-0.2, 0.045, 0.049], [-0.235, 0.001, 0.001]], plain, 24),
];
const forearm = (): BufferGeometry[] => [
  turned([[0.04, 0.001, 0.001], [0.03, 0.034, 0.036], [0, 0.046, 0.049], [-0.09, 0.043, 0.046], [-0.19, 0.036, 0.039], [-0.215, 0.001, 0.001]], plain, 24),
];
/** Curled round something, with the arm above it. */
function paw(side: number): BufferGeometry[] {
  const parts = [ball([0, -0.042, 0], [0.044, 0.05, 0.046], plain, [0, 0, 0], 18), ball([0, -0.05, -0.028], [0.03, 0.034, 0.022], PAD, [0, 0, 0], 14)];
  for (let i = 0; i < 4; i++) parts.push(ball([-side * 0.012, -0.024 - i * 0.02, -0.044 + i * 0.003], [0.034, 0.0125, 0.02], plain, [0, 0, side * 0.1], 10));
  parts.push(ball([-side * 0.034, -0.034, -0.026], [0.014, 0.03, 0.016], plain, [0.5, 0, side * 0.4], 10));
  return parts;
}
/** Thick at the root and tapering, in pieces that follow one another. */
const TAIL = [0.105, 0.094, 0.079, 0.062, 0.044, 0.022];
const TAIL_PIECE = 0.15;
const tailPiece = (i: number): BufferGeometry => {
  const [r, next] = [TAIL[i]!, TAIL[i + 1]!];
  return turned([[-0.55 * r, 0.001, 0.001], [-0.4 * r, r * 0.8, r * 0.62], [0, r, r * 0.8], [TAIL_PIECE, next, next * 0.8], [TAIL_PIECE + next * 0.75, 0.001, 0.001]], plain, 24, 4).rotateX(Math.PI / 2);
};

/** Kopi to take away: a clear bag on a string of raffia, with a straw. Hangs from the origin. */
function kopiBag(): { drink: BufferGeometry; bag: BufferGeometry } {
  const full: Ring[] = [[-0.33, 0.001, 0.001], [-0.325, 0.042, 0.03], [-0.29, 0.056, 0.042], [-0.23, 0.055, 0.041], [-0.2, 0.05, 0.036]];
  return {
    drink: mergeGeometries([
      turned(full, KOPI, 24, 4),
      turned([[-0.2, 0.05, 0.036], [-0.197, 0.001, 0.001]], '#8a5a38', 24, 1),
      ...[-1, 1].map((s) => turned([[-0.13, 0.0035, 0.0035], [0, 0.0035, 0.0035]], STRING, 6, 1).rotateZ(s * 0.14)),
      turned([[-0.137, 0.016, 0.014], [-0.123, 0.016, 0.014]], STRING, 12, 1),
      turned([[-0.3, 0.0042, 0.0042], [0.01, 0.0042, 0.0042]], (_x, y) => (Math.sin(y * 260) > 0 ? '#ffffff' : '#e23a3a'), 8, 12).rotateX(0.16).translate(0.01, 0, 0.02),
    ]),
    bag: turned([[-0.336, 0.001, 0.001], [-0.33, 0.045, 0.032], [-0.29, 0.06, 0.045], [-0.2, 0.056, 0.04], [-0.15, 0.026, 0.02], [-0.13, 0.015, 0.013], [-0.1, 0.032, 0.02]], '#ffffff', 28, 4),
  };
}

/** The same drink, to be hung up somewhere and seen from far away. */
export function bigKopi(): Group {
  const { drink, bag } = kopiBag();
  const group = new Group();
  group.add(
    new Mesh(drink, new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, emissive: '#5a3a20', emissiveIntensity: 0.6 })),
    new Mesh(bag, new MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.3, roughness: 0.15, side: DoubleSide, depthWrite: false })),
  );
  return group;
}

/** A towel worn as if it were a cape. The words are ours. */
function towelPicture(): CanvasTexture {
  const canvas = Object.assign(document.createElement('canvas'), { width: 256, height: 512 });
  TOWELS[0]!.paint(canvas.getContext('2d')!);
  const picture = new CanvasTexture(canvas);
  picture.colorSpace = SRGBColorSpace;
  picture.anisotropy = 4;
  return picture;
}

const ACROSS = 6;
const DOWN = 11;
const TOWEL = { wide: 0.36, long: 0.82 };
/** What a boost does to it: so much longer, and how brightly it shines. */
const STREAMS = { longer: 1.1, shines: 0.5 };
/** Spread for gliding. */
const WING = { wide: 1.12, long: 1.05 };

/** Cloth on a few threads, in world space. */
class Towel {
  readonly mesh: Mesh<BufferGeometry, MeshStandardMaterial>;
  private readonly picture = towelPicture();
  private readonly at: Vector3[] = [];
  private readonly was: Vector3[] = [];
  private fresh = true;
  private time = 0;
  private readonly push = new Vector3();
  private readonly gap = new Vector3();

  constructor() {
    const g = new BufferGeometry();
    const uv: number[] = [];
    const index: number[] = [];
    for (let j = 0; j <= DOWN; j++) {
      for (let i = 0; i <= ACROSS; i++) {
        this.at.push(new Vector3());
        this.was.push(new Vector3());
        uv.push(i / ACROSS, 1 - j / DOWN);
        const k = j * (ACROSS + 1) + i;
        if (j < DOWN && i < ACROSS) index.push(k, k + ACROSS + 1, k + 1, k + 1, k + ACROSS + 1, k + ACROSS + 2);
      }
    }
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.at.length * 3), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
    g.setIndex(index);
    this.mesh = new Mesh(g, new MeshStandardMaterial({ map: this.picture, roughness: 0.95, side: DoubleSide, emissive: '#ff9d1f', emissiveIntensity: 0 }));
    this.mesh.frustumCulled = false;
  }

  reset(): void {
    this.fresh = true;
  }

  /** The same cloth with another pattern. */
  wear(look: TowelLook): void {
    const pen = (this.picture.image as HTMLCanvasElement).getContext('2d')!;
    pen.clearRect(0, 0, 256, 512);
    look.paint(pen);
    this.picture.needsUpdate = true;
  }

  /** Hangs from a line across the shoulders, or between the paws once `wing` is 1. */
  update(dt: number, line: (across: number, out: Vector3) => Vector3, velocity: Readonly<Vector3>, spine: Readonly<Vector3>, back: Readonly<Vector3>, up: Readonly<Vector3>, wing: number, burst: number): void {
    const { at, was, gap } = this;
    const wide = TOWEL.wide + (WING.wide - TOWEL.wide) * wing;
    // With kopi it streams far behind and shines.
    const long = (TOWEL.long + (WING.long - TOWEL.long) * wing) * (1 + STREAMS.longer * burst * (1 - wing * 0.6));
    this.mesh.material.emissiveIntensity = STREAMS.shines * burst;
    const row = ACROSS + 1;
    this.time += dt;
    if (this.fresh) {
      this.fresh = false;
      at.forEach((p, k) => {
        line((k % row) / ACROSS, p).addScaledVector(back, 0.03).addScaledVector(up, (-Math.floor(k / row) / DOWN) * TOWEL.long);
        was[k]!.copy(p);
      });
    }
    const steps = Math.max(1, Math.round(dt / (1 / 90)));
    const h = dt / steps;
    if (h <= 0) return;
    // The body moves on by itself. Cloth that only followed its edge would stretch at this speed.
    for (let k = 0; k < at.length; k++) {
      at[k]!.addScaledVector(velocity, dt);
      was[k]!.addScaledVector(velocity, dt);
    }
    const speed = velocity.length();
    for (let s = 0; s < steps; s++) {
      for (let k = row; k < at.length; k++) {
        const j = Math.floor(k / row) / DOWN;
        const i = (k % row) / ACROSS;
        const p = at[k]!;
        const flutter = Math.sin(this.time * 17 - j * 7 + i * 1.5) * Math.min(26, speed * 1.4) * j;
        this.push.copy(velocity).multiplyScalar(-Math.min(1, 26 / (speed + 1)) * 1.5);
        this.push.y += 24 * wing - 9;
        this.push.addScaledVector(back, flutter);
        gap.subVectors(p, was[k]!).multiplyScalar(0.965);
        was[k]!.copy(p);
        p.add(gap).addScaledVector(this.push, h * h);
      }
      for (let k = 0; k < row; k++) line(k / ACROSS, at[k]!);
      for (let again = 0; again < 7; again++) {
        for (let k = 0; k < at.length; k++) {
          const [i, j] = [k % row, Math.floor(k / row)];
          if (i < ACROSS) this.keep(k, k + 1, wide / ACROSS);
          if (j < DOWN) this.keep(k, k + row, long / DOWN);
          if (j + 2 <= DOWN) this.keep(k, k + row * 2, (long / DOWN) * 2, 0.25);
        }
        // Out of the back.
        for (let k = row; k < at.length; k++) {
          gap.subVectors(at[k]!, spine);
          const along = gap.dot(up);
          if (along > 0.62 || along < -0.3) continue;
          const behind = gap.dot(back);
          if (behind < 0.185) at[k]!.addScaledVector(back, 0.185 - behind);
        }
      }
    }
    const position = this.mesh.geometry.getAttribute('position') as BufferAttribute;
    // Close to the origin, or the picture trembles far from the middle of the map.
    this.mesh.position.copy(at[0]!);
    at.forEach((p, k) => position.setXYZ(k, p.x - at[0]!.x, p.y - at[0]!.y, p.z - at[0]!.z));
    position.needsUpdate = true;
    this.mesh.geometry.computeVertexNormals();
  }

  private keep(a: number, b: number, long: number, stiff = 1): void {
    const { at, gap } = this;
    const row = ACROSS + 1;
    gap.subVectors(at[b]!, at[a]!);
    const d = gap.length() || 1;
    const off = ((d - long) / d) * stiff;
    const [fixedA, fixedB] = [a < row, b < row];
    if (fixedA && fixedB) return;
    if (!fixedA) at[a]!.addScaledVector(gap, off * (fixedB ? 1 : 0.5));
    if (!fixedB) at[b]!.addScaledVector(gap, -off * (fixedA ? 1 : 0.5));
  }
}

const JOINTS = ['hips', 'chest', 'neck', 'armL', 'armR', 'elbowL', 'elbowR', 'legL', 'legR', 'kneeL', 'kneeR', 'footL', 'footR'] as const;
type Joint = (typeof JOINTS)[number];
/** Turns about x, y and z. Legs and arms hang down at 0; a positive x swings them forwards. */
type Pose = Partial<Record<Joint, V3>>;

const FLY: Pose = {
  hips: [-0.25, 0, 0], chest: [0.05, 0, 0], neck: [0.25, 0, 0], armL: [0.3, 0, -1.25], armR: [0.3, 0, 1.25], elbowL: [0.7, 0, 0], elbowR: [0.6, 0, 0],
  legL: [0.95, 0, -0.12], legR: [-0.15, 0, 0.12], kneeL: [-1.25, 0, 0], kneeR: [-0.75, 0, 0], footL: [-0.4, 0, 0], footR: [-0.6, 0, 0],
};
const TUCK: Pose = {
  hips: [0, 0, 0], chest: [-0.55, 0, 0], neck: [-0.35, 0, 0], armL: [1, 0, -0.35], armR: [1, 0, 0.35], elbowL: [1.3, 0, 0], elbowR: [1.3, 0, 0],
  legL: [2.1, 0, -0.1], legR: [2.1, 0, 0.1], kneeL: [-2.2, 0, 0], kneeR: [-2.2, 0, 0], footL: [-0.4, 0, 0], footR: [-0.4, 0, 0],
};
/** Long and thin, with the paws crossed. */
const SPIN: Pose = {
  hips: [0.05, 0, 0], chest: [0.02, 0, 0], neck: [0, 0, 0], armL: [1.1, -0.7, 0], armR: [1.1, 0.7, 0], elbowL: [1.7, 0, 0], elbowR: [1.7, 0, 0],
  legL: [-0.05, 0, 0.04], legR: [0.1, 0, -0.04], kneeL: [-0.1, 0, 0], kneeR: [-0.35, 0, 0], footL: [-0.8, 0, 0], footR: [-0.8, 0, 0],
};
/** On the way down the legs trail behind, and on the way up they kick forwards. */
const TRAIL: Pose = {
  hips: [-0.35, 0, 0], chest: [0.12, 0, 0], neck: [0.3, 0, 0], armL: [-0.35, 0, -0.75], armR: [2.9, 0, 0.1], elbowL: [0.45, 0, 0], elbowR: [0.15, 0, 0],
  legL: [-0.35, 0, -0.06], legR: [0.35, 0, 0.06], kneeL: [-0.85, 0, 0], kneeR: [-1.35, 0, 0], footL: [-0.7, 0, 0], footR: [-0.6, 0, 0],
};
const KICK: Pose = {
  hips: [0.3, 0, 0], chest: [-0.12, 0, 0], neck: [-0.1, 0, 0], armL: [0.5, 0, -0.9], armR: [2.9, 0, 0.1], elbowL: [0.5, 0, 0], elbowR: [0.15, 0, 0],
  legL: [1.15, 0, -0.1], legR: [0.75, 0, 0.1], kneeL: [-0.3, 0, 0], kneeR: [-0.55, 0, 0], footL: [-0.3, 0, 0], footR: [-0.4, 0, 0],
};
const CROUCH: Pose = {
  hips: [-0.45, 0, 0], chest: [-0.4, 0, 0], neck: [0.55, 0, 0], armL: [-0.5, 0, -0.95], armR: [0.9, 0, 0.25], elbowL: [0.3, 0, 0], elbowR: [0.2, 0, 0],
  legL: [1.75, 0, -0.3], legR: [0.5, 0, 0.35], kneeL: [-2, 0, 0], kneeR: [-1.75, 0, 0], footL: [0.65, 0, 0], footR: [0.6, 0, 0],
};
/** Flat on the air, with a corner of the towel in each paw. */
const SOAR: Pose = {
  hips: [-0.05, 0, 0], chest: [0.12, 0, 0], neck: [0.6, 0, 0], armL: [0.35, 0, -1.75], armR: [0.35, 0, 1.75], elbowL: [0.22, 0, 0], elbowR: [0.22, 0, 0],
  legL: [-0.2, 0, -0.16], legR: [-0.3, 0, 0.16], kneeL: [-0.35, 0, 0], kneeR: [-0.2, 0, 0], footL: [-0.7, 0, 0], footR: [-0.7, 0, 0],
};
const STAND: Pose = {
  hips: [0, 0, 0], chest: [0.02, 0, 0], neck: [0, 0, 0], armL: [0.1, 0, -0.14], armR: [0.02, 0, 0.16], elbowL: [0.35, 0, 0], elbowR: [0.2, 0, 0],
  legL: [0.02, 0, -0.07], legR: [-0.02, 0, 0.07], kneeL: [-0.03, 0, 0], kneeR: [-0.03, 0, 0], footL: [0, 0, 0], footR: [0, 0, 0],
};
/** The straw at the mouth. */
const SIP: Pose = {
  ...STAND, chest: [0.06, 0, 0], neck: [-0.16, 0, 0], armL: [1.25, -0.62, 0], elbowL: [1.25, 0, 0], armR: [0.25, 0, 0.3], elbowR: [0.9, 0, -0.5],
};

const damp = (rate: number, dt: number): number => 1 - Math.exp(-rate * dt);
const X = new Vector3(1, 0, 0);
const UP = new Vector3(0, 1, 0);
const HANGING = new Vector3(0, -1, 0);
/** What each trick turns about, and how often and which way. */
const AXES: Record<Trick, Vector3> = { somersault: X, backflip: X, twist: UP, roll: new Vector3(0, 0, 1) };
const TURNS: Record<Trick, number> = { somersault: -1, backflip: 1, twist: 2, roll: -1 };

/** After dark: how much of its own colour the fur gives off, and how bright its edge is, seen against a dark city. */
const SEEN = { own: 0.45, edge: 0.34 };

/** Keeps dark fur easy to see at dusk and at night. By day, and on everything else, nothing changes. */
function seenAtNight(material: MeshStandardMaterial): MeshStandardMaterial {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', /* glsl */ `#include <emissivemap_fragment>
      if (EVENING) {
        float edge = 1.0 - saturate(dot(normal, normalize(vViewPosition)));
        totalEmissiveRadiance += diffuseColor.rgb * ${SEEN.own.toFixed(2)} + vec3(1.0, 0.82, 0.6) * ${SEEN.edge.toFixed(2)} * edge * edge * edge;
      }`);
  };
  material.customProgramCacheKey = () => 'otter';
  return material;
}

/** One of Singapore's river otters, with a towel for a cape. The rope is in the right paw and the kopi in the left. */
export class Otter {
  readonly group = new Group();
  /** Where the rope leaves the hand, in the world. */
  readonly grip = new Vector3();
  private readonly joints = Object.fromEntries(JOINTS.map((name) => [name, new Group()])) as Record<Joint, Group>;
  private readonly turns = Object.fromEntries(JOINTS.map((name) => [name, new Vector3(...(STAND[name] ?? [0, 0, 0]))])) as Record<Joint, Vector3>;
  private readonly body = new Group();
  private readonly handL = new Group();
  private readonly handR = new Group();
  private readonly bag = new Group();
  private readonly tail = TAIL.slice(1).map(() => new Group());
  private readonly towel = new Towel();
  /** Follows the kopi. */
  private burst = 0;
  private readonly stance = new Quaternion();
  private readonly wanted = new Quaternion();
  private readonly swinging = new Vector3();
  private readonly swingSpeed = new Vector3();
  private readonly lastVelocity = new Vector3();
  private readonly a = new Vector3();
  private readonly b = new Vector3();
  private readonly c = new Vector3();
  private readonly m = new Matrix4();
  private readonly corner = new Vector3();
  private readonly left = new Vector3();
  private readonly right = new Vector3();
  /** How far the right arm points along the string, the left paw holds on to it too, and the towel is spread: 0 to 1 each. */
  private reach = 0;
  private both = 0;
  private wing = 0;
  private heading = 0;
  /** Leaning into a turn while gliding. */
  private bank = 0;
  private stride = 0;
  private flipping = 0;
  private trick: Trick = 'somersault';
  private seconds = 1;
  private finished: (() => void) | null = null;
  private crouch = 0;
  private still = 0;
  private drop = 0;
  private time = 0;

  constructor() {
    const material = seenAtNight(new MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }));
    const film = new MeshPhysicalMaterial({ color: '#ffffff', transparent: true, opacity: 0.28, roughness: 0.12, side: DoubleSide, depthWrite: false });
    const { joints: j } = this;
    const put = (to: Object3D, parts: BufferGeometry[], look: Material = material): void => void to.add(new Mesh(mergeGeometries(parts), look));
    this.group.add(this.body);
    this.body.add(j.hips);
    j.hips.add(j.chest, j.legL, j.legR);
    j.hips.position.y = -0.22;
    put(j.hips, [turned(HIPS, fur((x, _y, z) => soft(-0.04, -0.13, z) * soft(0.13, 0.05, Math.abs(x)) * 0.55), 40, 6)]);
    put(j.chest, [turned(TORSO, belly, 48, 7)]);
    j.neck.position.set(0, 0.76, -0.01);
    j.chest.add(j.neck);
    put(j.neck, head());
    for (const [s, arm, elbow, leg, knee, ankle] of [
      [-1, j.armL, j.elbowL, j.legL, j.kneeL, j.footL], [1, j.armR, j.elbowR, j.legR, j.kneeR, j.footR],
    ] as const) {
      arm.position.set(s * 0.158, 0.52, -0.012);
      j.chest.add(arm);
      put(arm, upperArm());
      elbow.position.y = -UPPER;
      arm.add(elbow);
      put(elbow, forearm());
      const hand = s < 0 ? this.handL : this.handR;
      hand.position.y = -FORE;
      elbow.add(hand);
      put(hand, paw(s));
      if (s < 0) {
        this.bag.position.set(0, -0.06, -0.01);
        hand.add(this.bag);
      }
      leg.position.set(s * 0.108, -0.1, -0.01);
      put(leg, thigh());
      knee.position.y = -THIGH;
      leg.add(knee);
      put(knee, shin());
      ankle.position.y = -SHIN;
      knee.add(ankle);
      put(ankle, foot());
    }
    let from: Group = j.hips;
    for (const [i, piece] of this.tail.entries()) {
      piece.position.set(0, i ? 0 : -0.09, i ? TAIL_PIECE : 0.1);
      put(piece, [tailPiece(i)]);
      from.add(piece);
      from = piece;
    }
    const { drink, bag } = kopiBag();
    put(this.bag, [drink]);
    const clear = new Mesh(bag, film);
    this.bag.add(clear);
    this.group.add(this.towel.mesh);
    // A roll of towel round the neck, that the rest hangs from.
    const roll = new Mesh(painted(new TorusGeometry(0.12, 0.034, 10, 36).rotateX(Math.PI / 2 - 0.3).scale(1.06, 1, 1).translate(0, 0.62, 0), COTTON), material);
    j.chest.add(roll);
    this.group.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      o.castShadow = o !== clear;
      o.receiveShadow = true;
      o.frustumCulled = false;
      o.layers.set(MOVING);
    });
  }

  wear(look: TowelLook): void {
    this.towel.wear(look);
  }

  /** Straight there, after a jump to another place. */
  reset(): void {
    this.towel.reset();
    this.still = 0;
    this.finished = null;
    this.flipping = this.reach = this.both = this.wing = 0;
  }

  landed(impact: number): void {
    this.crouch = Math.min(1, impact / 16);
    this.finished = null;
    this.flipping = 0;
  }

  /** Head over heels, or round its own length. `done` is called if nothing comes in between. */
  whirl(trick: Trick, seconds: number, done: () => void): void {
    this.trick = trick;
    this.seconds = seconds;
    this.flipping = 1;
    this.finished = done;
  }

  update(dt: number, physics: Readonly<SwingPhysics>): void {
    const { velocity: v, mode, rope, heading, position } = physics;
    const { a, b, c, m } = this;
    this.time += dt;
    const flat = Math.hypot(v.x, v.z);
    this.group.position.set(0, 0, 0);

    const turn = Math.atan2(Math.sin(heading - this.heading), Math.cos(heading - this.heading));
    this.heading = heading;
    if (dt > 0) this.bank += (Math.max(-0.7, Math.min(0.7, (turn / dt) * 0.4)) - this.bank) * damp(5, dt);

    // Which way is up for the body, and which way it faces.
    const forward = a.set(Math.sin(heading), 0, -Math.cos(heading));
    const up = b.copy(UP);
    if (mode === 'rope' && rope) {
      up.subVectors(rope.pivot, position).normalize().lerp(UP, 0.25).normalize();
      c.subVectors(rope.anchor, position).normalize();
      up.addScaledVector(c, 0.3).normalize();
    } else if (mode === 'wall') {
      // Belly to the wall.
      up.copy(UP).addScaledVector(physics.wall, 0.12).normalize();
      forward.copy(physics.wall).negate();
    } else if (physics.gliding) {
      // Leans into the turns.
      up.multiplyScalar(0.42).addScaledVector(forward, 0.9).normalize();
      c.set(Math.cos(heading), 0, Math.sin(heading));
      forward.multiplyScalar(0.3).sub(UP).addScaledVector(c, -this.bank);
    } else if (mode === 'swim') {
      // Flat on the water, with the head up.
      up.copy(forward).addScaledVector(UP, 0.2).normalize();
      forward.copy(UP).negate();
    } else if (mode === 'ground') up.addScaledVector(forward, Math.min(0.22, flat * 0.018)).normalize();
    // Forward and up at right angles. Front is -z.
    c.crossVectors(forward, up).normalize();
    forward.crossVectors(up, c);
    this.wanted.setFromRotationMatrix(m.makeBasis(c, up, forward.negate()));
    this.stance.slerp(this.wanted, damp(mode === 'ground' ? 14 : 8, dt));

    this.flipping = Math.max(0, this.flipping - dt / this.seconds);
    if (mode !== 'air' && this.flipping > 0) {
      this.flipping = 0;
      this.finished = null;
    }
    const f = 1 - this.flipping;
    const flip = this.flipping > 0 ? f * f * (3 - 2 * f) * Math.PI * 2 : 0;
    if (this.flipping === 0 && this.finished) {
      const done = this.finished;
      this.finished = null;
      done();
    }

    this.crouch *= Math.exp(-(flat > 3 ? 7 : 3.4) * dt);
    this.still = mode === 'ground' && flat < 0.5 ? this.still + dt : 0;
    const pose = this.poseFor(physics, dt, flat);
    const rate = damp(mode === 'ground' && flat > 1 ? 22 : 10, dt);
    for (const name of JOINTS) {
      const turn = this.turns[name];
      const [x, y, z] = pose[name] ?? [0, 0, 0];
      turn.x += (x - turn.x) * rate;
      turn.y += (y - turn.y) * rate;
      turn.z += (z - turn.z) * rate;
      this.joints[name].rotation.set(turn.x, turn.y, turn.z, 'YXZ');
    }

    this.waveTail(physics, flat, dt);
    this.body.position.copy(position);
    this.body.quaternion.copy(this.stance).multiply(this.wanted.setFromAxisAngle(AXES[this.trick], flip * TURNS[this.trick]));
    if (mode === 'ground') this.stand(dt);
    else this.drop *= Math.exp(-10 * dt);
    this.body.position.y += this.drop;
    this.body.updateMatrixWorld(true);

    // First the throw. Once the string is tied the other paw takes hold as well.
    const tied = mode === 'rope' && rope !== null;
    this.reach = tied ? Math.min(1, this.reach + dt / 0.1) : Math.max(0, this.reach - dt / 0.2);
    this.both += ((tied && rope.age > THROW ? 1 : 0) - this.both) * damp(16, dt);
    if (tied) this.holdOn(rope.anchor);
    this.wing += ((physics.gliding && this.flipping < 0.2 ? 1 : 0) - this.wing) * damp(7, dt);
    this.swingBag(dt, v);
    this.group.updateMatrixWorld(true);
    this.grip.set(0, -0.055, -0.01).applyMatrix4(this.handR.matrixWorld);

    const { chest } = this.joints;
    const back = b.set(0, 0, 1).transformDirection(chest.matrixWorld);
    const along = c.set(0, 1, 0).transformDirection(chest.matrixWorld);
    const spine = a.set(0, 0, 0).applyMatrix4(chest.matrixWorld);
    const { left, right, wing } = this;
    left.set(0, -0.05, 0).applyMatrix4(this.handL.matrixWorld);
    right.set(0, -0.05, 0).applyMatrix4(this.handR.matrixWorld);
    this.towel.update(dt, (across, out) => {
      const x = across * 2 - 1;
      out.set(x * 0.155, 0.6 - x * x * 0.012, 0.135 - x * x * 0.055).applyMatrix4(chest.matrixWorld);
      if (wing < 0.01) return out;
      // Taut between the paws, over the shoulders.
      this.corner.lerpVectors(left, right, across).addScaledVector(back, (1 - x * x) * 0.2);
      return out.lerp(this.corner, wing);
    }, v, spine, back, along, wing, this.burst += (physics.boost - this.burst) * damp(6, dt));
  }

  /** Rests on the floor behind a standing otter, and steers in the air. */
  private waveTail({ mode, velocity: v }: Readonly<SwingPhysics>, flat: number, dt: number): void {
    const resting = mode === 'ground' && flat < 1;
    const swims = mode === 'swim';
    const bends = swims ? [-1.25, 0.05, 0.02, 0, 0] : resting ? [0.85, -0.2, -0.3, -0.25, -0.12] : mode === 'ground' ? [0.1, -0.05, -0.08, -0.08, -0.05] : [0.25 + Math.max(-0.5, Math.min(0.5, v.y * 0.02)), 0.02, -0.05, -0.08, -0.08];
    const quick = damp(8, dt);
    this.tail.forEach((piece, i) => {
      const wave = Math.sin(this.time * (resting ? 1.8 : 6) - i * 0.8) * (resting ? 0.06 : 0.1);
      piece.rotation.x += (bends[i]! + (resting ? 0 : wave * 0.7) - piece.rotation.x) * quick;
      piece.rotation.y += (wave * 1.3 - piece.rotation.y) * quick;
    });
  }

  /** Puts the lower foot on the floor, whatever the legs do. */
  private stand(dt: number): void {
    this.body.updateMatrixWorld(true);
    const { a } = this;
    let lowest = Infinity;
    for (const ankle of [this.joints.footL, this.joints.footR]) lowest = Math.min(lowest, a.set(0, -0.067, -0.05).applyMatrix4(ankle.matrixWorld).y);
    const off = this.body.position.y - FEET - lowest;
    this.drop += (off - this.drop) * damp(26, dt);
  }

  private poseFor({ mode, rope, gliding, velocity: v, position }: Readonly<SwingPhysics>, dt: number, flat: number): Pose {
    if (mode === 'rope' && rope) {
      const past = ((position.x - rope.pivot.x) * v.x + (position.z - rope.pivot.z) * v.z) / Math.max(1, flat) / rope.length;
      return mix(TRAIL, KICK, Math.min(1, Math.max(0, past * 1.5 + 0.55)));
    }
    if (mode === 'swim') {
      this.stride += dt * (4 + flat * 0.5);
      const pose = mix(FLY, running(this.stride, 0.7), 0.6);
      pose.neck = [0.9, 0, 0];
      return pose;
    }
    if (mode === 'air') return this.flipping > 0.15 ? (this.trick === 'twist' || this.trick === 'roll' ? SPIN : TUCK) : gliding ? SOAR : FLY;
    if (mode === 'wall') {
      this.stride += dt * v.y * 0.62;
      return climbing(this.stride);
    }
    if (flat > 0.8) {
      const speed = flat;
      this.stride += dt * (5 + speed * 0.95);
      return mix(running(this.stride, Math.min(1, speed / 8)), CROUCH, this.crouch * 0.6);
    }
    const sip = Math.min(1, Math.max(0, (this.still - 1) * 2.2));
    const breath = Math.sin(this.time * 1.7) * 0.02;
    const rest = mix(STAND, SIP, sip * sip * (3 - 2 * sip));
    rest.chest![0] += breath;
    return mix(rest, CROUCH, Math.min(1, this.crouch * 1.5));
  }

  /** The right arm along the string, and the left paw on it just below. */
  private holdOn(anchor: Readonly<Vector3>): void {
    const { armL, armR, elbowL, elbowR } = this.joints;
    this.point(armR, elbowR, anchor, this.reach);
    armR.updateMatrixWorld(true);
    if (this.both < 0.01) return;
    const { left, right } = this;
    right.set(0, -0.055, -0.01).applyMatrix4(this.handR.matrixWorld);
    left.subVectors(right, anchor).normalize().multiplyScalar(0.13).add(right);
    this.point(armL, elbowL, left, this.both);
    armL.updateMatrixWorld(true);
  }

  private point(arm: Group, elbow: Group, at: Readonly<Vector3>, much: number): void {
    const { a, m } = this;
    a.copy(at).applyMatrix4(m.copy(this.joints.chest.matrixWorld).invert()).sub(arm.position).normalize();
    arm.quaternion.slerp(this.wanted.setFromUnitVectors(HANGING, a), much);
    elbow.rotation.x += (0.12 - elbow.rotation.x) * much;
    elbow.rotation.y *= 1 - much;
    elbow.rotation.z *= 1 - much;
  }

  /** The kopi hangs from the hand by its string and swings, but never spills. */
  private swingBag(dt: number, v: Readonly<Vector3>): void {
    const { a, swinging: s, swingSpeed: w } = this;
    if (dt > 0) {
      a.subVectors(v, this.lastVelocity).divideScalar(dt).clampLength(0, 40);
      this.lastVelocity.copy(v);
      const steps = Math.ceil(dt / (1 / 120));
      const h = dt / steps;
      const [tx, tz] = [-a.x * 0.022 - v.x * 0.012, -a.z * 0.022 - v.z * 0.012];
      for (let i = 0; i < steps; i++) {
        w.x += ((tx - s.x) * 60 - w.x * 4) * h;
        w.z += ((tz - s.z) * 60 - w.z * 4) * h;
        s.addScaledVector(w, h);
      }
      s.clampLength(0, 1.1);
    }
    a.set(-s.x, 1, -s.z).normalize();
    const parent = this.bag.parent!;
    this.wanted.setFromUnitVectors(UP, a);
    const facing = new Quaternion().setFromAxisAngle(UP, Math.PI - Math.atan2(v.x, v.z));
    this.bag.quaternion.copy(parent.getWorldQuaternion(new Quaternion()).invert()).multiply(this.wanted).multiply(Math.hypot(v.x, v.z) > 1 ? facing : new Quaternion().setFromRotationMatrix(this.m.extractRotation(this.body.matrixWorld)));
  }
}

function mix(from: Pose, to: Pose, t: number): Pose {
  const out: Pose = {};
  for (const name of JOINTS) {
    const [a, b] = [from[name] ?? [0, 0, 0], to[name] ?? [0, 0, 0]];
    out[name] = [0, 1, 2].map((k) => a[k]! + (b[k]! - a[k]!) * t) as V3;
  }
  return out;
}

function running(stride: number, hard: number): Pose {
  const [s, c] = [Math.sin(stride), Math.cos(stride)];
  const leg = (sn: number, cs: number): [V3, V3, V3] => [
    [0.2 * hard + sn * 0.85 * hard, 0, 0], [-0.25 - Math.max(0, cs) * 1.5 * hard, 0, 0], [sn * 0.35, 0, 0],
  ];
  const [legL, kneeL, footL] = leg(s, c);
  const [legR, kneeR, footR] = leg(-s, -c);
  return {
    hips: [-0.06, s * 0.12, 0], chest: [-0.06, -s * 0.25, 0], neck: [0.1, s * 0.13, 0],
    armL: [-s * 0.45 + 0.35, 0, -0.35], elbowL: [1.05, 0, 0], armR: [s * 0.95, 0, 0.18], elbowR: [1.45, 0, 0],
    legL, kneeL, footL, legR, kneeR, footR,
  };
}

/** Paw over paw, and the feet push in turn. */
function climbing(stride: number): Pose {
  const s = Math.sin(stride);
  return {
    hips: [-0.12, 0, s * 0.1], chest: [0.06, 0, -s * 0.16], neck: [0.3, 0, 0],
    armL: [2.35 + s * 0.6, 0, -0.3], elbowL: [0.75 - s * 0.6, 0, 0], armR: [2.35 - s * 0.6, 0, 0.3], elbowR: [0.75 + s * 0.6, 0, 0],
    legL: [1.05 - s * 0.6, 0, -0.5], kneeL: [-1.5 + s * 0.55, 0, 0], legR: [1.05 + s * 0.6, 0, 0.5], kneeR: [-1.5 - s * 0.55, 0, 0],
    footL: [0.3, 0, 0], footR: [0.3, 0, 0],
  };
}
