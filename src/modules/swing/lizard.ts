import { BufferAttribute, BufferGeometry, CanvasTexture, DynamicDrawUsage, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, RepeatWrapping, Vector3 } from 'three';
import { MOVING } from '../../look/cast.ts';
import { girth, LONG, SADDLE, spine, street, STRIDE, type BeastLook } from './beast.ts';
import { kopiCart } from './cart.ts';
import { paintScales, paintSkin, SKIN, skinUv } from './skin.ts';

const { sin, cos, PI, hypot, min, max, abs, sign, floor } = Math;
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp = (v: number, lo = 0, hi = 1): number => min(hi, max(lo, v));
const soft = (t: number): number => t * t * (3 - 2 * t);

export { lookAtStart } from './beast.ts';

/** Points around its body, its legs and its toes. */
const ROUND = 20;
const LEG = { round: 12, rows: 15 };
const TOE = { round: 6, rows: 7 };
/** Rows of the body, metres from the snout: many where it bends and where one looks. */
const HEAD = [0, 0.05, 0.14, 0.28, 0.5, 0.8, 1.1, 1.4, 1.7, 1.95, 2.2, 2.45, 2.7, 3, 3.3, 3.7];
const FRONT = [...HEAD, ...Array.from({ length: 26 }, (_, i) => 4.15 + i * ((SKIN.split - 4.15) / 25))];
const TAIL = Array.from({ length: 34 }, (_, i) => SKIN.split + ((LONG - SKIN.split) * i) / 33);
/** Where the legs are: metres from the snout, half the distance between the hips, how far out the feet are, how long the bones are. */
const LEGS = [
  { at: 7.35, hip: 1.05, foot: 3.35, up: 0.1, bones: [2.15, 2.1], thick: 0.86, back: false },
  { at: 13.1, hip: 1.05, foot: 3.5, up: 0, bones: [2.3, 2.2], thick: 1, back: true },
] as const;
/** Share of a stride that a foot stays on the street, and how high it is lifted. */
const STEP = { stays: 0.62, high: 0.85 };
const TOES = [-0.95, -0.45, -0.05, 0.35, 0.8];
/** The hinge of the jaw. */
const JAW = { at: 2.62, long: 2.42 };
const EYE = { at: 1.98, side: 0.83, up: 0.35, r: 0.3 };
const TONGUE = { long: 2.1, every: 3.6, takes: 0.95 };
/** The strings that hold the cart, metres from the snout. */
const STRINGS = [7.75, 9.15];
/** The cart: where on the back, where on the street, and how high it hops on the way. */
const CART = { at: 8.45, aside: 6.3, ahead: 1.8, hop: 2.2, large: 1.25 };
const RED = [0.72, 0.03, 0.06] as const;
const PINK = [0.72, 0.2, 0.2] as const;
const CLAW = [0.09, 0.07, 0.05] as const;
const TONGUES = [0.12, 0.13, 0.25] as const;

const V = (): Vector3 => new Vector3();
const UP = new Vector3(0, 1, 0);

type Colour = readonly [number, number, number];
interface Tube { from: number; rows: number; round: number }

/** One skin over everything that bends. Its points are worked out afresh each frame, and it is drawn in one go. */
class Skin {
  readonly geometry = new BufferGeometry();
  private readonly uv: number[] = [];
  private readonly colour: number[] = [];
  private readonly index: number[] = [];
  private position!: Float32Array;
  private normal!: Float32Array;
  private readonly tubes: Tube[] = [];

  /** `look` gives where in the picture a point is, and its tint. */
  tube(rows: number, round: number, look: (row: number, k: number) => { uv: readonly [number, number]; tint?: Colour }): Tube {
    const from = this.uv.length / 2;
    for (let j = 0; j < rows; j++) {
      for (let k = 0; k < round; k++) {
        const { uv, tint = [1, 1, 1] } = look(j, k);
        this.uv.push(...uv);
        this.colour.push(...tint);
        if (j + 1 === rows) continue;
        const [a, b, c, d] = [from + j * round + k, from + j * round + ((k + 1) % round), from + (j + 1) * round + k, from + (j + 1) * round + ((k + 1) % round)];
        this.index.push(a, c, b, b, c, d);
      }
    }
    const tube = { from, rows, round };
    this.tubes.push(tube);
    return tube;
  }

  finish(): void {
    const n = this.uv.length / 2;
    this.position = new Float32Array(n * 3);
    this.normal = new Float32Array(n * 3);
    const g = this.geometry;
    g.setAttribute('position', new BufferAttribute(this.position, 3).setUsage(DynamicDrawUsage));
    g.setAttribute('normal', new BufferAttribute(this.normal, 3).setUsage(DynamicDrawUsage));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.colour), 3));
    g.setIndex(this.index);
  }

  /** A point of a tube: from its middle to the side and along `n`. */
  put({ from, round }: Tube, row: number, k: number, x: number, y: number, z: number): void {
    const i = (from + row * round + k) * 3;
    this.position[i] = x;
    this.position[i + 1] = y;
    this.position[i + 2] = z;
  }

  /** Light falls on it by the way its points lie. */
  shade(): void {
    const { position: p, normal: n } = this;
    for (const { from, rows, round } of this.tubes) {
      for (let j = 0; j < rows; j++) {
        const [above, below] = [from + max(0, j - 1) * round, from + min(rows - 1, j + 1) * round];
        const row = from + j * round;
        for (let k = 0; k < round; k++) {
          const [a, b] = [(above + k) * 3, (below + k) * 3];
          const [c, d] = [(row + ((k + round - 1) % round)) * 3, (row + ((k + 1) % round)) * 3];
          const [ax, ay, az] = [p[b]! - p[a]!, p[b + 1]! - p[a + 1]!, p[b + 2]! - p[a + 2]!];
          let [bx, by, bz] = [p[d]! - p[c]!, p[d + 1]! - p[c + 1]!, p[d + 2]! - p[c + 2]!];
          if (abs(bx) + abs(by) + abs(bz) < 1e-5) {
            // At a tip all points of a row are one. The row beside it knows better.
            const near = from + (j === 0 ? 1 : max(0, j - 1)) * round;
            const [e, f] = [(near + ((k + round - 1) % round)) * 3, (near + ((k + 1) % round)) * 3];
            [bx, by, bz] = [p[f]! - p[e]!, p[f + 1]! - p[e + 1]!, p[f + 2]! - p[e + 2]!];
          }
          const [x, y, z] = [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx];
          const long = hypot(x, y, z) || 1;
          const i = (row + k) * 3;
          n[i] = x / long;
          n[i + 1] = y / long;
          n[i + 2] = z / long;
        }
      }
    }
    const { attributes } = this.geometry;
    attributes.position!.needsUpdate = attributes.normal!.needsUpdate = true;
  }
}

/** The rows of a tube: its middle, and how far it goes to the side and up. */
class Row {
  readonly at = V();
  side = 0;
  up = 0;
  down = 0;
}
const rowsOf = (n: number): Row[] => Array.from({ length: n }, () => new Row());

const [along, aside, over, point] = [V(), V(), V(), V()];

/** The giant monitor lizard, as drawn. It weighs nothing on the graphics card: a skin, a cart and a shade under it. */
export class LizardView {
  readonly group = new Group();
  private readonly skin = new Skin();
  private readonly front: Tube;
  private readonly tail: Tube;
  private readonly jaw: Tube;
  private readonly legs: { leg: Tube; foot: Tube; toes: Tube[]; bone: (typeof LEGS)[number]; s: number; phase: number }[] = [];
  private readonly eyes: { ball: Tube; lid: Tube; glint: Tube; s: number }[] = [];
  private readonly tongue: Tube;
  private readonly forks: Tube[];
  private readonly strings: Tube[];
  private readonly rows = rowsOf(max(FRONT.length, TAIL.length));
  private readonly limb = rowsOf(LEG.rows);
  private readonly small = rowsOf(10);
  private readonly cart: Mesh;
  private readonly shadow: Mesh<BufferGeometry, MeshBasicMaterial>;
  private readonly pictures: CanvasTexture[];
  private readonly materials: (MeshStandardMaterial | MeshBasicMaterial)[];
  /** Everything is drawn around a point near by, or it would tremble far from the middle of the map. */
  private readonly origin = V();

  constructor() {
    const map = paintSkin();
    const scales = paintScales();
    scales.wrapS = scales.wrapT = RepeatWrapping;
    scales.repeat.set(30, 20);
    const look = new MeshStandardMaterial({ map, bumpMap: scales, bumpScale: 1.6, vertexColors: true, roughness: 0.66 });
    const plain = new MeshBasicMaterial({ color: '#000', vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    this.pictures = [map, scales];
    this.materials = [look, plain];

    const { skin } = this;
    const white = skinUv.white;
    const round = (k: number, n: number): number => 1 - abs(1 - (2 * k) / n);
    this.front = skin.tube(FRONT.length, ROUND, (j, k) => {
      const v = round(k, ROUND);
      // The roof of its mouth.
      if (FRONT[j]! < JAW.at - 0.1 && FRONT[j]! > 0.1 && v > 0.78) return { uv: white, tint: PINK };
      return { uv: skinUv.body(FRONT[j]!, v) };
    });
    this.tail = skin.tube(TAIL.length, ROUND, (j, k) => ({ uv: skinUv.tail(TAIL[j]!, round(k, ROUND)) }));
    // Its upper side is the floor of the mouth.
    this.jaw = skin.tube(10, 14, (j, k) => {
      const v = round(k, 14);
      return v < 0.36 ? { uv: white, tint: PINK } : { uv: skinUv.jaw(j / 9, v) };
    });
    for (const bone of LEGS) {
      for (const s of [-1, 1]) {
        const leg = skin.tube(LEG.rows, LEG.round, (j, k) => ({ uv: skinUv.leg(j / (LEG.rows - 1), round(k, LEG.round)) }));
        const foot = skin.tube(6, LEG.round, (j, k) => ({ uv: skinUv.leg(0.8 + j * 0.035, round(k, LEG.round)) }));
        const toes = TOES.map(() => skin.tube(TOE.rows, TOE.round, (j, k) => (j > 4 ? { uv: white, tint: CLAW } : { uv: skinUv.leg(0.86 + j * 0.02, round(k, TOE.round)) })));
        this.legs.push({ leg, foot, toes, bone, s, phase: bone.back === s > 0 ? 0 : 0.5 });
      }
    }
    for (const s of [-1, 1]) {
      // Rows go from the middle of the pupil to the back.
      const ball = skin.tube(10, 14, (j) => ({ uv: white, tint: j < 4 ? [0.012, 0.01, 0.01] : j < 7 ? [0.95, 0.5, 0.05] : [0.12, 0.09, 0.05] }));
      const lid = skin.tube(7, 14, () => ({ uv: skinUv.body(2.75, 0.2) }));
      const glint = skin.tube(4, 8, () => ({ uv: white, tint: [2.4, 2.4, 2.4] }));
      this.eyes.push({ ball, lid, glint, s });
    }
    this.tongue = skin.tube(8, 6, () => ({ uv: white, tint: TONGUES }));
    this.forks = [-1, 1].map(() => skin.tube(5, 5, () => ({ uv: white, tint: TONGUES })));
    this.strings = STRINGS.map(() => skin.tube(22, 5, () => ({ uv: white, tint: RED })));
    skin.finish();

    const body = new Mesh(skin.geometry, look);
    this.cart = new Mesh(kopiCart(), look);
    this.cart.scale.setScalar(CART.large);
    this.shadow = new Mesh(shade(), plain);
    this.group.name = 'giant-lizard';
    this.group.add(body, this.cart, this.shadow);
    this.group.traverse((o) => {
      // Its points move about, so nobody knows its outline. It is only there while one is near.
      o.frustumCulled = false;
      o.layers.set(MOVING);
      o.castShadow = o !== this.shadow;
      o.receiveShadow = o !== this.shadow;
    });
  }

  /** Gives everything back that it took on the graphics card. */
  dispose(): void {
    this.group.removeFromParent();
    this.skin.geometry.dispose();
    this.cart.geometry.dispose();
    this.shadow.geometry.dispose();
    for (const one of [...this.pictures, ...this.materials]) one.dispose();
  }

  /** The place on its back, for a camera. */
  readonly middle = V();

  /** The shaders are there, so it can be seen. */
  get ready(): boolean {
    return this.group.children.every(({ layers }) => layers.mask !== 0);
  }

  update(look: Readonly<BeastLook>): void {
    const { origin, group } = this;
    spine(look, SADDLE, origin);
    this.middle.copy(origin);
    origin.set(Math.round(origin.x), 0, Math.round(origin.z));
    group.position.copy(origin);
    this.drawBody(look, FRONT, this.front);
    this.drawBody(look, TAIL, this.tail);
    this.drawHead(look);
    for (const leg of this.legs) this.drawLeg(look, leg);
    this.drawStrings(look);
    this.skin.shade();
    this.placeCart(look);
    this.drawShade(look);
  }

  private spine(look: Readonly<BeastLook>, d: number, out: Vector3): Vector3 {
    spine(look, d, out);
    return out.sub(this.origin);
  }

  /** Where it goes at a point of its body, what is to its right there, and what is up. */
  private frame(look: Readonly<BeastLook>, d: number): void {
    this.spine(look, max(0, d - 0.35), along);
    this.spine(look, min(LONG, d + 0.35), point);
    along.sub(point).normalize();
    aside.crossVectors(along, UP).normalize();
    over.crossVectors(aside, along);
  }

  private drawBody(look: Readonly<BeastLook>, places: readonly number[], tube: Tube): void {
    const { skin, rows } = this;
    places.forEach((d, j) => {
      this.frame(look, d);
      const at = this.spine(look, d, rows[j]!.at);
      const { side, up, down } = girth(d);
      const head = clamp((3.6 - d) / 1.2);
      const tail = clamp((d - 14) / 4);
      const tip = d === 0 || d === LONG ? 0 : 1;
      for (let k = 0; k < ROUND; k++) {
        const a = (k / ROUND) * 2 * PI;
        let [x, y] = [sin(a), cos(a)];
        // A flat head with a ridge over the eyes, and a tail like a blade that stands up.
        x = sign(x) * abs(x) ** lerp(1, 0.78, head);
        if (y > 0) y **= lerp(1, 0.8, head);
        x *= 1 - tail * 0.55 * max(0, y) ** 2;
        const [wide, high] = [x * side * tip, (y > 0 ? y * up : y * down) * tip];
        skin.put(tube, j, k, at.x + aside.x * wide + over.x * high, at.y + aside.y * wide + over.y * high, at.z + aside.z * wide + over.z * high);
      }
    });
  }

  /** Points along a line, thick to the side and up. `n` is about where its upper side looks. */
  private sweep(tube: Tube, rows: readonly Row[], n: Readonly<Vector3>, square = 1): void {
    for (let j = 0; j < tube.rows; j++) {
      const { at, side, up, down } = rows[j]!;
      along.subVectors(rows[min(tube.rows - 1, j + 1)]!.at, rows[max(0, j - 1)]!.at).normalize();
      aside.crossVectors(n, along).normalize();
      over.crossVectors(along, aside);
      for (let k = 0; k < tube.round; k++) {
        const a = (k / tube.round) * 2 * PI;
        const [x, y] = [sign(sin(a)) * abs(sin(a)) ** square * side, cos(a) * (cos(a) > 0 ? up : down)];
        this.skin.put(tube, j, k, at.x + aside.x * x + over.x * y, at.y + aside.y * x + over.y * y, at.z + aside.z * x + over.z * y);
      }
    }
  }

  private drawHead(look: Readonly<BeastLook>): void {
    const { small } = this;
    const { time, laugh, lie } = look;
    // Everything on the head goes by the same three directions.
    this.frame(look, 1.7);
    const [f, r, u] = [along.clone(), aside.clone(), over.clone()];
    const hinge = this.spine(look, JAW.at, V());
    const place = (out: Vector3, ahead: number, side: number, up: number): Vector3 => out.copy(hinge).addScaledVector(f, ahead).addScaledVector(r, side).addScaledVector(u, up);

    // Its mouth stands open a little, and wide when it laughs.
    const open = 0.03 + laugh * (0.42 + 0.16 * sin(time * 19));
    for (let j = 0; j < 10; j++) {
      const t = j / 9;
      const out = JAW.long * t - 0.35;
      const row = small[j]!;
      place(row.at, out * cos(open), 0, -0.13 - max(0, out) * sin(open) - 0.07 * (1 - t));
      const { side } = girth(clamp(JAW.at - out, 0.06, JAW.at));
      row.side = side * lerp(0.6, 0.97, min(1, t * 4)) * (j === 9 ? 0.02 : 1);
      row.up = j === 9 ? 0.01 : 0.07;
      row.down = j === 9 ? 0.01 : j === 0 ? 0.05 : lerp(0.4, 0.15, t);
    }
    this.sweep(this.jaw, small, u, 0.85);

    // It blinks now and then, and shuts its eyes with joy.
    const blink = clamp(1 - abs((time % 4.3) - 4) / 0.12);
    const shut = clamp(max(blink, laugh * 0.62, 0));
    const [out, top, front, middle] = [V(), V(), V(), V()];
    for (const { ball, lid, glint, s } of this.eyes) {
      place(middle, JAW.at - EYE.at, s * EYE.side, EYE.up);
      out.copy(r).multiplyScalar(s * 0.9).addScaledVector(f, 0.42).addScaledVector(u, 0.12).normalize();
      this.dome(ball, middle, out, u, EYE.r, 0, 2.2);
      // A light in it, or it would look at nobody.
      top.copy(middle).addScaledVector(out, EYE.r * 0.9).addScaledVector(u, EYE.r * 0.36).addScaledVector(f, EYE.r * 0.16);
      this.dome(glint, top, out, u, shut < 0.4 ? EYE.r * 0.17 : 0, 0, PI);
      // The lid turns over the ball from behind and above.
      const turn = lerp(2.05, 0.1, shut);
      front.crossVectors(out, u).normalize();
      top.copy(out).applyAxisAngle(front, turn);
      this.dome(lid, middle, top, out, EYE.r * 1.09, 0, 1.55);
    }

    // It tastes the air, twice in a row.
    const t = time % TONGUE.every;
    const flick = t < TONGUE.takes ? abs(sin((t / TONGUE.takes) * 2 * PI)) : 0;
    const long = TONGUE.long * max(flick * (1 - laugh), laugh * 0.55, 0) * (1 - 0.3 * lie);
    const wag = laugh > 0.2 ? 0.25 : sin(time * 31) * 0.22;
    const tip = (out: Vector3, x: number, side: number): Vector3 => place(out, JAW.at - 0.25 + x, side, -0.2 - open * 0.55 - wag * x * x * 0.35 - (laugh * x * x) / 4);
    for (let j = 0; j < 8; j++) {
      const row = small[j]!;
      tip(row.at, -0.7 + ((j / 7) * (0.7 + long * 0.72)), 0);
      row.side = lerp(0.13, 0.07, j / 7);
      row.up = row.down = 0.035;
    }
    this.sweep(this.tongue, small, u);
    this.forks.forEach((fork, i) => {
      for (let j = 0; j < 5; j++) {
        const row = small[j]!;
        const x = j / 4;
        tip(row.at, long * (0.7 + 0.3 * x), (i ? 1 : -1) * (0.03 + 0.2 * long * 0.5 * x ** 1.4));
        row.side = lerp(0.055, 0.008, x);
        row.up = row.down = lerp(0.03, 0.006, x);
      }
      this.sweep(fork, small, u);
    });
  }

  /** Part of a ball around `axis`, from one angle to another. */
  private dome(tube: Tube, middle: Readonly<Vector3>, axis: Readonly<Vector3>, up: Readonly<Vector3>, r: number, from: number, to: number): void {
    // Rows go backwards, so what is to the side has to be the other way round.
    aside.crossVectors(up, axis).normalize();
    over.crossVectors(axis, aside);
    for (let j = 0; j < tube.rows; j++) {
      const b = lerp(from, to, j / (tube.rows - 1));
      const [out, round] = [cos(b) * r, sin(b) * r];
      for (let k = 0; k < tube.round; k++) {
        const a = -(k / tube.round) * 2 * PI;
        const [x, y] = [sin(a) * round, cos(a) * round];
        this.skin.put(tube, j, k, middle.x + axis.x * out + aside.x * x + over.x * y, middle.y + axis.y * out + aside.y * x + over.y * y, middle.z + axis.z * out + aside.z * x + over.z * y);
      }
    }
  }

  private drawLeg(look: Readonly<BeastLook>, { leg, foot, toes, bone, s, phase }: LizardView['legs'][number]): void {
    const { limb, small } = this;
    const { lie, stride } = look;
    this.frame(look, bone.at);
    const [f, r] = [along.clone().setY(0).normalize(), aside.clone()];
    const middle = this.spine(look, bone.at, V());
    const inner = middle.clone().addScaledVector(r, s * bone.hip * 0.45);
    const hip = middle.clone().addScaledVector(r, s * bone.hip);
    hip.y += bone.up;
    // Where the foot is: on the street it stays where it was put, and then it is lifted to the next place.
    const t = (((stride + phase) % 1) + 1) % 1;
    const reach = (STEP.stays * STRIDE) / 2;
    const lifted = t > STEP.stays;
    const u = lifted ? (t - STEP.stays) / (1 - STEP.stays) : t / STEP.stays;
    const ahead = lifted ? lerp(-reach, reach, soft(u)) : lerp(reach, -reach, u);
    const high = lifted ? STEP.high * sin(PI * u) * (1 - lie) : 0;
    const ground = V();
    const heading = street(look.s + SADDLE - bone.at + ahead * (1 - 0.35 * lie) + (bone.back ? 0 : 0.5), s * (bone.foot + lie * 0.75), ground);
    ground.sub(this.origin);
    const ankle = ground.clone();
    ankle.y += 0.5 + high;

    // Two bones, and an elbow that points outwards and up, as lizards have it.
    const way = ankle.clone().sub(hip);
    const far = min(way.length(), bone.bones[0] + bone.bones[1] - 0.05);
    way.normalize();
    const a = (bone.bones[0] ** 2 - bone.bones[1] ** 2 + far * far) / (2 * far);
    const bend = Math.sqrt(max(0.02, bone.bones[0] ** 2 - a * a));
    const pole = r.clone().multiplyScalar(s).addScaledVector(UP, 0.6).addScaledVector(f, bone.back ? 0.35 : -0.5);
    pole.addScaledVector(way, -pole.dot(way)).normalize();
    const knee = hip.clone().addScaledVector(way, a).addScaledVector(pole, bend);
    const line = [inner, hip, knee, ankle];
    const thick = bone.thick;
    const radii = [0.95, 0.88, 0.5, 0.34];
    for (let j = 0; j < LEG.rows; j++) {
      const x = (j / (LEG.rows - 1)) * 3;
      const i = min(2, floor(x));
      const k = x - i;
      const [p0, p1, p2, p3] = [line[max(0, i - 1)]!, line[i]!, line[i + 1]!, line[min(3, i + 2)]!];
      const row = limb[j]!;
      for (const axis of ['x', 'y', 'z'] as const) row.at[axis] = curve(p0[axis], p1[axis], p2[axis], p3[axis], k);
      // Muscles above and below the knee.
      const swell = 1 + 0.12 * sin(k * PI) * (i > 0 ? 1 : 0);
      const wide = lerp(radii[i]!, radii[i + 1]!, soft(k)) * thick * swell;
      row.side = wide * 0.92;
      row.up = row.down = wide;
    }
    this.sweep(leg, limb, pole);

    // The foot is flat on the street, and its toes hang while it is in the air.
    const out = heading + s * 0.32;
    const ahead2 = V().set(sin(out), 0, -cos(out));
    const right = V().set(cos(out), 0, sin(out));
    const dip = lifted ? -0.55 * sin(PI * min(1, u * 1.4)) : 0;
    const spot = (to: Vector3, forward: number, sideways: number, up: number): Vector3 =>
      to.copy(ankle).addScaledVector(ahead2, forward * cos(dip)).addScaledVector(right, sideways).addScaledVector(UP, up + forward * sin(dip) - 0.5);
    const palm = [[-0.22, 0.42, 0.24, 0.26], [0, 0.36, 0.36, 0.32], [0.25, 0.27, 0.46, 0.25], [0.5, 0.2, 0.52, 0.18], [0.72, 0.16, 0.46, 0.13], [0.86, 0.12, 0.3, 0.05]] as const;
    palm.forEach(([forward, up, side, tall], j) => {
      const row = small[j]!;
      spot(row.at, forward, 0, up);
      row.side = side * thick;
      row.up = tall;
      row.down = min(tall, up - 0.02);
    });
    this.sweep(foot, small, UP);
    toes.forEach((toe, i) => {
      const turn = TOES[i]! * (s > 0 ? 1 : -1);
      const long = (bone.back ? [0.8, 1.05, 1.25, 1.4, 0.85] : [0.8, 1, 1.12, 1.1, 0.85])[i]!;
      const from = [0.5 + 0.16 * cos(turn), 0.4 * sin(turn)] as const;
      const shape = [[0, 0.17, 0.17], [0.22, 0.25, 0.16], [0.45, 0.27, 0.14], [0.66, 0.19, 0.12], [0.78, 0.13, 0.11], [0.9, 0.13, 0.07], [1.08, 0.02, 0.008]] as const;
      shape.forEach(([x, up, wide], j) => {
        const row = small[j]!;
        spot(row.at, from[0] + cos(turn) * x * long, from[1] + sin(turn) * x * long, up);
        row.side = row.up = wide;
        row.down = min(wide, up);
      });
      this.sweep(toe, small, UP);
    });
  }

  /** Two loops of raffia that hold the cart, until it is free. */
  private drawStrings(look: Readonly<BeastLook>): void {
    this.strings.forEach((tube, i) => {
      const d = STRINGS[i]!;
      this.frame(look, d);
      const middle = this.spine(look, d, V());
      const { side, up, down } = girth(d);
      const [f, r, u] = [along.clone(), aside.clone(), over.clone()];
      for (let j = 0; j < tube.rows; j++) {
        const a = (j / (tube.rows - 1)) * 2 * PI;
        const [x, y] = [sin(a), cos(a)];
        const out = V().copy(r).multiplyScalar(x).addScaledVector(u, y).normalize();
        const on = middle.clone().addScaledVector(r, x * (side + 0.03)).addScaledVector(u, y > 0 ? y * (up + 0.03) : y * (down + 0.03));
        const thick = look.cart > 0 ? 0 : 0.075;
        for (let k = 0; k < tube.round; k++) {
          const b = (k / tube.round) * 2 * PI;
          this.skin.put(tube, j, k, on.x + (f.x * sin(b) + out.x * cos(b)) * thick, on.y + (f.y * sin(b) + out.y * cos(b)) * thick, on.z + (f.z * sin(b) + out.z * cos(b)) * thick);
        }
      }
    });
  }

  private placeCart(look: Readonly<BeastLook>): void {
    const { cart } = this;
    this.frame(look, CART.at);
    const on = this.spine(look, CART.at, point).addScaledVector(over, girth(CART.at).up - 0.06);
    const heading = Math.atan2(along.x, -along.z);
    const pitch = Math.asin(clamp(along.y, -1, 1));
    const shaken = look.laugh * (1 - look.cart);
    cart.position.copy(on);
    cart.position.y += shaken * 0.22 * abs(sin(look.time * 14));
    cart.rotation.set(pitch, -heading, shaken * 0.09 * sin(look.time * 21), 'YXZ');
    if (look.cart <= 0) return;
    // Down over its shoulder with a hop, and on to its wheels.
    const t = look.cart;
    const down = V();
    const there = street(look.down + CART.ahead, CART.aside, down);
    down.sub(this.origin);
    // It stays where it was put down, however far the lizard goes.
    const from = t < 1 ? on : down;
    cart.position.lerpVectors(from, down, soft(t));
    cart.position.y = lerp(from.y, down.y, t * t) + CART.hop * sin(PI * t) * (1 - t * 0.35) + 0.16 * abs(sin(PI * 3 * clamp((t - 0.8) * 5))) * (1 - t);
    cart.rotation.set(pitch * (1 - t), -lerp(heading, heading + Math.atan2(sin(there - heading), cos(there - heading)) + 0.5, soft(t)), 0.3 * sin(PI * t), 'YXZ');
  }

  /** The soft shade under it, where the light of the sky doesn't reach. */
  private drawShade(look: Readonly<BeastLook>): void {
    const { position } = this.shadow.geometry.attributes;
    for (let j = 0; j < SHADE.rows; j++) {
      const d = -0.6 + ((LONG + 0.8) * j) / (SHADE.rows - 1);
      this.frame(look, clamp(d, 0, LONG));
      const at = this.spine(look, clamp(d, 0, LONG), point);
      const s = look.s + SADDLE - d;
      const ground = V();
      street(s, 0, ground);
      const wide = girth(clamp(d, 0, LONG)).side * 1.35 + 0.75;
      for (let k = 0; k < SHADE.across.length; k++) {
        const x = SHADE.across[k]! * wide;
        position!.setXYZ(j * SHADE.across.length + k, at.x + aside.x * x, ground.y + 0.04, at.z + aside.z * x);
      }
    }
    position!.needsUpdate = true;
  }
}

const curve = (a: number, b: number, c: number, d: number, t: number): number => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

const SHADE = { rows: 26, across: [-1, -0.55, 0, 0.55, 1], dark: [0, 0.42, 0.55, 0.42, 0] };
function shade(): BufferGeometry {
  const { rows, across, dark } = SHADE;
  const [colour, index]: [number[], number[]] = [[], []];
  for (let j = 0; j < rows; j++) {
    const ends = min(1, min(j, rows - 1 - j) / 3);
    // The higher the body, the fainter.
    for (const much of dark) colour.push(0, 0, 0, much * ends);
    if (j + 1 === rows) continue;
    for (let k = 0; k + 1 < across.length; k++) {
      const a = j * across.length + k;
      index.push(a, a + across.length, a + 1, a + 1, a + across.length, a + across.length + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(rows * across.length * 3), 3).setUsage(DynamicDrawUsage));
  g.setAttribute('color', new BufferAttribute(new Float32Array(colour), 4));
  g.setIndex(index);
  return g;
}
