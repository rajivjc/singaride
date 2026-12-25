import type { BufferGeometry } from 'three';
import { Shape } from '../../props/shape.ts';
import type { KindName, Light } from './catalogue.ts';
import { BLANK, PICTURES, pictureUv } from './pictures.ts';

const STEEL = { color: '#8b8f90', rough: 0.45, metal: 0.6 };
const DARK = { color: '#25282a', rough: 0.6 };
const CREAM = { color: '#c9c7bf', rough: 0.6 };
const shape = (): Shape => new Shape(BLANK);

/** The first model is for near, the second for far. */
type Pair = [BufferGeometry, BufferGeometry];
const pair = (make: (s: Shape, near: boolean) => void): Pair => {
  const [a, b] = [shape(), shape()];
  make(a, true);
  make(b, false);
  return [a.build(), b.build()];
};

/** A picture on the side of a pole. `turn` is in radians, and 0 looks towards +z. */
const stick = (s: Shape, name: string, radius: number, y: number, turn: number): void => {
  const { width, height } = PICTURES[name]!;
  const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
  const at = (x: number, dy: number) => [sin * radius + cos * x, y + dy, cos * radius - sin * x] as const;
  const [w, h] = [width / 2, height / 2];
  s.use({ color: '#ffffff', rough: 0.5 }).quad(at(-w, -h), at(w, -h), at(w, h), at(-w, h), pictureUv(name));
};

/** What a rider sees of a pole from a metre away. `radius` is the pole's, at hand height. */
const foot = (s: Shape, radius: number, variant: number, { door = false, tag = true } = {}): void => {
  const plate = Math.max(0.09, radius * 1.9);
  s.use({ color: '#74797a', rough: 0.55, metal: 0.5 }).box(-plate, 0, -plate, plate, 0.022, plate, false);
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) {
    const [bx, bz] = [x * plate * 0.76, z * plate * 0.76];
    s.use({ color: '#55595a', rough: 0.5, metal: 0.6 }).tube([[bx, 0.02, bz], [bx, 0.05, bz]], plate * 0.11, 6);
  }
  // Years of rain, dirt and mowing.
  s.use({ color: '#6f7372', rough: 0.85, metal: 0.2 }).tube([[0, 0.02, 0], [0, 0.3, 0], [0, 0.315, 0]], [radius + 0.007, radius + 0.005, radius - 0.004], 16, false);
  if (door) {
    const z = radius + 0.012;
    s.use(DARK).box(-0.062, 0.5, radius * 0.7, 0.062, 1.02, z - 0.004);
    s.use({ color: '#838889', rough: 0.45, metal: 0.55 }).box(-0.055, 0.508, radius * 0.7, 0.055, 1.012, z + 0.002);
    s.use(DARK).box(0.022, 0.74, z, 0.042, 0.78, z + 0.008);
  }
  if (tag) for (const side of [-1, 1]) stick(s, `tag-${variant}`, radius + 0.004, 1.78, side * Math.PI / 2);
  // Some poles have three stickers and some have none.
  for (let i = 0; i < [2, 0, 3, 1, 0, 2][variant]!; i++) {
    const seed = variant * 5 + i * 7;
    stick(s, `sticker-${seed % 3}`, radius + 0.003 + i * 0.001, 1.22 + (seed % 4) * 0.085, 0.5 + seed * 1.9);
  }
};
const VARIANT_COUNT = 6;

/** The arm reaches forward, over the road. */
const lamp = (height: number, reach: number, both: boolean, variant = 0): Pair => pair((s, near) => {
  const sides = near ? 10 : 4;
  s.use(STEEL).tube([[0, 0, 0], [0, height - 0.9, 0]], [0.1, 0.062], sides, false);
  if (near) {
    s.tube([[0, 0, 0], [0, 1.95, 0], [0, 2.02, 0]], [0.12, 0.12, 0.092], 14, false);
    foot(s, 0.12, variant, { door: true });
  }
  for (const way of both ? [-1, 1] : [-1]) {
    s.use(STEEL).tube(
      near
        ? [[0, height - 1, 0], [0, height - 0.45, way * 0.12], [0, height - 0.12, way * 0.5], [0, height, way * 1.1], [0, height + 0.05, way * reach]]
        : [[0, height - 1, 0], [0, height - 0.1, way * 0.5], [0, height + 0.05, way * reach]],
      0.042, near ? 8 : 3, false,
    );
    const [z0, z1] = [way * (reach - 0.1), way * (reach + 0.6)].sort((a, b) => a - b) as [number, number];
    s.use({ color: '#9da1a1', rough: 0.4, metal: 0.5 }).box(-0.15, height + 0.01, z0, 0.15, height + 0.1, z1);
    s.use({ color: '#e9e6da', rough: 0.2, glow: 0.15 }).quad([-0.11, height + 0.005, z0 + 0.05], [0.11, height + 0.005, z0 + 0.05], [0.11, height + 0.005, z1 - 0.05], [-0.11, height + 0.005, z1 - 0.05]);
  }
});

/** LTA's grey for bus stops, RAL 9007. */
const ALUMINIUM = { color: '#878581', rough: 0.4, metal: 0.55 };

/**
 * Follows LTA's design criteria: posts away from the road, a roof that falls to
 * the back, a rain screen, seats with arm and back rests, and boards at the
 * end. The long side runs along the road, with the open front at -z.
 */
const shelter = (planted: boolean): Pair => pair((s, near) => {
  const [half, front, back] = [4.6, -1.35, 0.95];
  /** How deep the roof looks from the side. */
  const deep = 0.3;
  /** Underside of the roof. */
  const roof = (z: number): number => 2.86 - ((z - front) / (back - front)) * 0.1;
  const slab = (x0: number, z0: number, x1: number, z1: number, up: number, thick: number): void => {
    const p = (x: number, z: number, top: number) => [x, roof(z) + up + top, z] as const;
    s.quad(p(x0, z1, thick), p(x1, z1, thick), p(x1, z0, thick), p(x0, z0, thick));
    s.quad(p(x0, z0, 0), p(x1, z0, 0), p(x1, z1, 0), p(x0, z1, 0));
    s.quad(p(x1, z0, 0), p(x0, z0, 0), p(x0, z0, thick), p(x1, z0, thick));
    s.quad(p(x0, z1, 0), p(x1, z1, 0), p(x1, z1, thick), p(x0, z1, thick));
    s.quad(p(x0, z0, 0), p(x0, z1, 0), p(x0, z1, thick), p(x0, z0, thick));
    s.quad(p(x1, z1, 0), p(x1, z0, 0), p(x1, z0, thick), p(x1, z1, thick));
  };
  s.use({ color: '#bfc0bb', rough: 0.45, metal: 0.2 });
  slab(-half, front, half, back, 0, deep - 0.06);
  s.use(ALUMINIUM);
  slab(-half - 0.06, front - 0.1, half + 0.06, front, -0.04, deep);
  slab(-half - 0.06, back, half + 0.06, back + 0.12, -0.04, deep);
  if (near) {
    for (const x of [-half - 0.06, half]) slab(x, front, x + 0.06, back, -0.04, deep);
    // Joints in the roof lining, and the band that carries the stop's name.
    s.use({ color: '#8f908b', rough: 0.6 });
    for (let x = -3.45; x < 4; x += 1.15) slab(x - 0.008, front, x + 0.008, back, -0.004, 0.003);
    s.use({ color: '#1f2629', rough: 0.45 });
    slab(-half - 0.06, front - 0.108, half + 0.06, front - 0.1, -0.025, deep - 0.03);
  }
  if (planted) {
    s.use({ color: '#4c6a2c', rough: 0.95 });
    slab(-half + 0.15, front + 0.2, half - 0.15, back - 0.1, deep - 0.06, 0.1);
    if (near) {
      for (let i = 0; i < 46; i++) {
        // Low clumps, scattered the same way every time.
        const [u, v] = [(i * 0.618) % 1, (i * 0.382 + 0.17) % 1];
        const [x, z] = [-half + 0.35 + u * (2 * half - 0.7), front + 0.35 + v * (back - front - 0.65)];
        const r = 0.12 + ((i * 7) % 5) * 0.025;
        s.use({ color: ['#56782f', '#688a38', '#456528'][i % 3]!, rough: 0.95 }).ball([x, roof(z) + deep + 0.04, z], [r * 1.3, r, r * 1.2], 7, 3, 0.4, 1);
      }
    }
  }

  // Posts at the back, with an arm each to carry the roof.
  const post = 0.55;
  for (const x of [-4.2, -1.4, 1.4, 4.2]) {
    s.use(ALUMINIUM).tube([[x, 0, post], [x, roof(post) + 0.02, post]], 0.1, near ? 16 : 5, false);
    if (!near) continue;
    s.tube([[x, 0, post], [x, 0.03, post]], 0.19, 16);
    s.use({ color: '#6f7372', rough: 0.85, metal: 0.2 }).tube([[x, 0.03, post], [x, 0.18, post], [x, 0.195, post]], [0.107, 0.105, 0.096], 16, false);
    s.use(ALUMINIUM);
    s.tube([[x, roof(post) - 0.32, post], [x, roof(-0.2) - 0.09, -0.2], [x, roof(front) - 0.05, front + 0.05]], [0.065, 0.06, 0.04], 10, false);
    s.tube([[x, roof(post) - 0.06, post], [x, roof(back) - 0.04, back]], 0.04, 6, false);
  }

  // The rain screen.
  s.use({ color: '#9fb4b3', rough: 0.12, metal: 0.1 });
  for (const [x0, x1] of [[-4.1, -1.5], [-1.3, 1.3]] as const) s.box(x0, 0.95, post + 0.05, x1, 2.25, post + 0.065);
  if (near) for (const [x0, x1] of [[-4.2, -1.4], [-1.4, 1.4]] as const) for (const y of [0.92, 2.25]) s.use(ALUMINIUM).box(x0, y, post + 0.03, x1, y + 0.045, post + 0.085);

  // Single seats in threes, with rests for the arms and back.
  for (const x0 of [-3.7, -0.95]) {
    s.use(ALUMINIUM).box(x0 - 0.05, 0.36, 0.26, x0 + 1.95, 0.41, 0.34);
    for (const x of [x0 + 0.25, x0 + 1.65]) s.box(x - 0.035, 0, 0.26, x + 0.035, 0.36, 0.34);
    for (let i = 0; i < 3; i++) {
      const x = x0 + i * 0.64;
      s.use({ color: '#a7a8a4', rough: 0.35, metal: 0.6 });
      if (!near) {
        s.box(x, 0.42, 0.06, x + 0.56, 0.46, 0.46).box(x, 0.5, 0.45, x + 0.56, 0.82, 0.48);
        continue;
      }
      for (let k = 0; k < 6; k++) s.box(x, 0.43, 0.05 + k * 0.066, x + 0.56, 0.452, 0.1 + k * 0.066);
      for (let k = 0; k < 4; k++) s.box(x, 0.54 + k * 0.075, 0.455 + k * 0.012, x + 0.56, 0.595 + k * 0.075, 0.473 + k * 0.012);
      for (const side of i === 2 ? [x - 0.045, x + 0.6] : [x - 0.045]) {
        s.use(ALUMINIUM).tube([[side, 0.42, 0.12], [side, 0.62, 0.1], [side, 0.65, 0.16], [side, 0.65, 0.44]], 0.014, 6, false);
      }
    }
  }

  // Two notice boards at the end where buses come from.
  const x = half - 1.05;
  s.use({ color: '#4a4c4b', rough: 0.4, metal: 0.4 }).box(x - 0.08, 0.35, -0.8, x + 0.08, 2.3, 0.45);
  if (near) s.use(ALUMINIUM).box(x - 0.05, 0, -0.7, x + 0.05, 0.35, -0.6).box(x - 0.05, 0, 0.25, x + 0.05, 0.35, 0.35);
  const uv = pictureUv('poster');
  s.use({ color: '#ffffff', rough: 0.15, glow: 0.1 });
  s.quad([x + 0.085, 0.45, 0.38], [x + 0.085, 0.45, -0.73], [x + 0.085, 2.2, -0.73], [x + 0.085, 2.2, 0.38], uv);
  const routes = pictureUv('routes');
  s.quad([x - 0.085, 0.45, -0.73], [x - 0.085, 0.45, 0.38], [x - 0.085, 2.2, 0.38], [x - 0.085, 2.2, -0.73], routes);
  s.use(ALUMINIUM).box(1.75, 1.02, post - 0.17, 3.05, 1.98, post - 0.1);
  s.use({ color: '#ffffff', rough: 0.3 }).quad([3, 1.06, post - 0.173], [1.8, 1.06, post - 0.173], [1.8, 1.94, post - 0.173], [3, 1.94, post - 0.173], pictureUv('timetable'));

  // The arrival screen, and lights under the roof.
  s.use(DARK).box(-0.62, 2.3, -0.32, 0.62, 2.62, -0.24);
  s.use({ color: '#ffffff', glow: 0.9 }).quad([0.58, 2.33, -0.323], [-0.58, 2.33, -0.323], [-0.58, 2.59, -0.323], [0.58, 2.59, -0.323], pictureUv('arrivals'));
  if (near) for (const lx of [-2.8, 0, 2.8]) s.use({ color: '#f3f1e6', glow: 0.5 }).box(lx - 0.6, roof(-0.55) - 0.045, -0.6, lx + 0.6, roof(-0.55) - 0.005, -0.5);
});

const signPole = pair((s, near) => {
  s.use(STEEL).tube([[0, 0, 0], [0, 3, 0]], 0.038, near ? 10 : 4, near);
  if (near) foot(s, 0.038, 1, { tag: false });
});

const signalPole = (variant = 0): Pair => pair((s, near) => {
  s.use(STEEL).tube([[0, 0, 0], [0, 3.55, 0]], 0.057, near ? 12 : 4, near);
  // The push button.
  s.use({ color: '#d9a411', rough: 0.5 }).box(-0.07, 0.98, -0.15, 0.07, 1.2, -0.05);
  if (!near) return;
  s.use(DARK).tube([[0, 1.11, -0.15], [0, 1.11, -0.158]], 0.038, 14);
  s.use({ color: '#8e1d1d', glow: 0.4 }).disc([0, 1.11, -0.16], 0.024, '-z', 12);
  foot(s, 0.057, variant);
});

export const MODELS: Record<KindName, Pair> = {
  'lamp-main': lamp(10, 1.9, false),
  'lamp-main-double': lamp(10, 1.9, true),
  'lamp-street': lamp(8, 1.4, false),
  'lamp-park': pair((s, near) => {
    s.use(DARK).tube([[0, 0, 0], [0, 3.6, 0]], [0.075, 0.05], near ? 10 : 4, false);
    if (near) s.tube([[0, 0, 0], [0, 0.5, 0]], [0.11, 0.09], 10);
    s.use({ color: '#ece6d6', rough: 0.3, glow: 0.2 }).tube([[0, 3.6, 0], [0, 4, 0]], [0.12, 0.17], near ? 12 : 5, false);
    s.use(DARK).tube([[0, 4, 0], [0, 4.06, 0], [0, 4.2, 0]], [0.27, 0.27, 0.05], near ? 14 : 5);
  }),
  'signal-pole': signalPole(),
  // The arm reaches forward.
  'signal-mast': pair((s, near) => {
    s.use(STEEL).tube([[0, 0, 0], [0, 5.6, 0]], [0.12, 0.085], near ? 12 : 5, near);
    s.tube([[0, 5.25, 0], [0, 5.55, -1.2], [0, 5.65, -5.2]], [0.075, 0.065, 0.05], near ? 8 : 4);
    if (near) foot(s, 0.12, 2, { door: true });
  }),
  'sign-pole': signPole,
  'bus-pole': pair((s, near) => {
    s.use(STEEL).tube([[0, 0, 0], [0, 2.85, 0]], 0.045, near ? 10 : 4, near);
    if (near) foot(s, 0.045, 4, { tag: false });
    s.use({ color: '#2f6e4c', rough: 0.45 }).box(-0.03, 2.2, -0.62, 0.03, 2.8, -0.05);
    // A plain bus, seen from the front, on both sides.
    for (const side of [-1, 1]) {
      const face = (x: number, y0: number, y1: number, half: number): void => {
        const [a, b] = [-0.335 + half * side, -0.335 - half * side];
        s.quad([x, y0, a], [x, y0, b], [x, y1, b], [x, y1, a]);
      };
      s.use({ color: '#d8d5cc', rough: 0.5 });
      face(side * 0.032, 2.32, 2.7, 0.165);
      s.use(DARK);
      face(side * 0.034, 2.48, 2.64, 0.135);
    }
    if (near) s.use(CREAM).box(-0.02, 1.1, -0.42, 0.02, 1.9, -0.05);
  }),
  'bus-shelter': shelter(false),
  'bus-shelter-green': shelter(true),
  'taxi-pole': signPole,
  bollard: pair((s, near) => {
    s.use({ color: '#6d7173', rough: 0.4, metal: 0.6 }).tube([[0, 0, 0], [0, 0.78, 0], [0, 0.84, 0]], [0.055, 0.055, 0.035], near ? 10 : 4);
    s.use({ color: '#d9b02a', rough: 0.5 }).tube([[0, 0.62, 0], [0, 0.7, 0]], 0.0575, near ? 10 : 4, false);
  }),
  // A row of these keeps cars out of a bus stop.
  'bollard-stop': pair((s, near) => {
    const sides = near ? 16 : 6;
    s.use({ color: '#5f6466', rough: 0.45, metal: 0.5 }).tube([[0, 0, 0], [0, 0.93, 0], [0, 0.98, 0], [0, 1, 0]], [0.08, 0.08, 0.065, 0.03], sides);
    if (near) s.tube([[0, 0, 0], [0, 0.025, 0]], 0.13, 16);
    const [left, bottom, right, top] = pictureUv('chevrons');
    const ring = (k: number, y: number) => [Math.sin((k / sides) * Math.PI * 2) * 0.082, y, Math.cos((k / sides) * Math.PI * 2) * 0.082] as const;
    s.use({ color: '#ffffff', rough: 0.4 });
    for (let k = 0; k < sides; k++) {
      const u = (i: number): number => left + ((right - left) * i) / sides;
      s.quad(ring(k, 0.58), ring(k + 1, 0.58), ring(k + 1, 0.86), ring(k, 0.86), [u(k), bottom, u(k + 1), top]);
    }
  }),
  'control-box': pair((s, near) => {
    s.use({ color: '#7f8a80', rough: 0.55, metal: 0.2 }).box(-0.4, 0.1, -0.2, 0.4, 1.35, 0.2);
    s.use({ color: '#8f8c84', rough: 0.9 }).box(-0.45, 0, -0.25, 0.45, 0.1, 0.25);
    if (!near) return;
    s.use({ color: '#8a958b', rough: 0.5, metal: 0.2 }).box(-0.43, 1.35, -0.23, 0.43, 1.4, 0.23);
    s.use(DARK).box(-0.004, 0.16, -0.203, 0.004, 1.3, -0.2);
    s.box(0.05, 0.7, -0.225, 0.08, 0.86, -0.2);
    for (const y of [0.3, 0.35, 0.4, 0.45]) s.box(-0.3, y, -0.203, -0.1, y + 0.015, -0.2);
  }),
  mirror: pair((s, near) => {
    s.use({ color: '#c65f1d', rough: 0.5 }).tube([[0, 0, 0], [0, 2.8, 0]], 0.04, near ? 8 : 4);
    s.ball([0, 2.45, -0.1], [0.4, 0.4, 0.09], near ? 18 : 8, near ? 6 : 3);
    s.use({ color: '#cfd6da', rough: 0.06, metal: 1 }).ball([0, 2.45, -0.14], [0.35, 0.35, 0.09], near ? 18 : 8, near ? 6 : 3);
  }),
  'exit-totem': pair((s) => {
    s.use({ color: '#4a4f52', rough: 0.4, metal: 0.4 }).box(-0.16, 0, -0.09, 0.16, 2.72, 0.09);
    s.use({ color: '#2b2f31', rough: 0.4, metal: 0.3 }).box(-0.82, 2.7, -0.1, 0.82, 3.35, 0.1);
  }),
  bin: pair((s, near) => {
    const sides = near ? 16 : 6;
    s.use({ color: '#2f5f43', rough: 0.55 }).tube([[0, 0.04, 0], [0, 0.82, 0]], [0.22, 0.26], sides);
    s.use(DARK).tube([[0, 0.82, 0], [0, 0.9, 0]], 0.2, sides, false);
    s.use({ color: '#2a553c', rough: 0.5 }).tube([[0, 0.9, 0], [0, 0.94, 0], [0, 1, 0]], [0.28, 0.28, 0.12], sides);
  }),
  bench: pair((s, near) => {
    s.use({ color: '#7d5b3c', rough: 0.75 });
    if (near) for (let i = 0; i < 4; i++) s.box(-0.8, 0.42, -0.2 + i * 0.115, 0.8, 0.46, -0.11 + i * 0.115);
    else s.box(-0.8, 0.42, -0.2, 0.8, 0.46, 0.24);
    s.use(DARK);
    for (const x of [-0.6, 0.6]) s.box(x - 0.03, 0, -0.18, x + 0.03, 0.42, 0.22);
  }),
  hydrant: pair((s, near) => {
    const sides = near ? 12 : 5;
    s.use({ color: '#c99a16', rough: 0.5 }).tube([[0, 0, 0], [0, 0.62, 0], [0, 0.7, 0], [0, 0.76, 0]], [0.085, 0.085, 0.11, 0.03], sides);
    if (near) s.tube([[-0.18, 0.5, 0], [0.18, 0.5, 0]], 0.05, 10).tube([[0, 0.45, 0], [0, 0.45, -0.17]], 0.065, 10);
  }),
  'bike-rack': pair((s, near) => {
    for (const x of near ? [-0.8, 0, 0.8] : [0]) {
      s.use(STEEL).tube([[x, 0, -0.35], [x, 0.7, -0.35], [x, 0.82, -0.22], [x, 0.82, 0.22], [x, 0.7, 0.35], [x, 0, 0.35]], 0.027, near ? 8 : 4, false);
    }
  }),
};

/** Close-up models that differ in number tag and stickers. */
export const VARIANTS: Partial<Record<KindName, BufferGeometry[]>> = Object.fromEntries(
  (['lamp-main', 'lamp-main-double', 'lamp-street', 'signal-pole'] as const).map((kind) => [kind, Array.from({ length: VARIANT_COUNT }, (_, i) => {
    if (kind === 'signal-pole') return signalPole(i)[0];
    return (kind === 'lamp-street' ? lamp(8, 1.4, false, i) : lamp(10, 1.9, kind === 'lamp-main-double', i))[0];
  })]),
);

// Deep colours, because bright ones wash out to white on screen.
const RED = '#f00000';
const AMBER = '#ff8a00';
const GREEN = '#00d36b';

/** Three lights on a black board with a white edge. The face looks towards +z. */
const head = (lit: Light, near: boolean): BufferGeometry => {
  const s = shape();
  s.use({ color: '#cfccc2', rough: 0.6 }).box(-0.33, -0.66, -0.03, 0.33, 0.66, -0.012);
  s.use({ color: '#0d0f10', rough: 0.75 }).box(-0.295, -0.625, -0.012, 0.295, 0.625, 0).box(-0.18, -0.53, 0, 0.18, 0.53, 0.13);
  // Straps that hold it to the pole or arm.
  if (near) s.use(STEEL).box(-0.04, -0.4, -0.09, 0.04, -0.34, -0.03).box(-0.04, 0.34, -0.09, 0.04, 0.4, -0.03);
  for (const [name, y, colour, dead] of [['red', 0.345, RED, '#2b0b09'], ['amber', 0, AMBER, '#2a1a08'], ['green', -0.345, GREEN, '#07231a']] as const) {
    const on = name === lit;
    // A little larger from far away, where a lit lamp seems to spread.
    const radius = on && !near ? 0.155 : 0.135;
    s.use(on ? { color: colour, glow: (near ? 2.2 : 3) * (name === 'red' ? 0.6 : 1), rough: 0.3 } : { color: dead, rough: 0.25 }).disc([0, y, 0.134], radius, 'z', near ? 22 : 10);
    if (!near) continue;
    // The hood over each light: most of a tube, longest at the top.
    const steps = 14;
    s.use({ color: '#0c0e0f', rough: 0.8 });
    const at = (i: number, wide: number, out: boolean) => {
      const t = Math.PI * (-0.2 + (1.4 * i) / steps);
      const z = out ? 0.2 + 0.16 * Math.max(0, Math.sin(t)) : 0.13;
      return [Math.cos(t) * wide, y + Math.sin(t) * wide, z] as const;
    };
    for (let i = 0; i < steps; i++) {
      s.quad(at(i, 0.158, true), at(i, 0.158, false), at(i + 1, 0.158, false), at(i + 1, 0.158, true));
      s.quad(at(i, 0.148, false), at(i, 0.148, true), at(i + 1, 0.148, true), at(i + 1, 0.148, false));
      s.quad(at(i, 0.158, true), at(i + 1, 0.158, true), at(i + 1, 0.148, true), at(i, 0.148, true));
    }
  }
  return s.build();
};

/** The green or red man. */
const walkHead = (lit: 'walk' | 'wait' | 'off'): BufferGeometry => {
  const s = shape();
  s.use({ color: '#141617', rough: 0.5 }).box(-0.16, -0.31, 0, 0.16, 0.31, 0.14);
  const man = (y: number, on: boolean, colour: string, walking: boolean): void => {
    s.use(on ? { color: colour, glow: colour === RED ? 1.4 : 2.2 } : { color: '#262321', rough: 0.3 });
    const z = 0.143;
    s.disc([0, y + 0.075, z], 0.021, 'z', 10);
    s.quad([-0.022, y - 0.02, z], [0.022, y - 0.02, z], [0.022, y + 0.05, z], [-0.022, y + 0.05, z]);
    const step = walking ? 0.045 : 0.012;
    s.quad([-step - 0.012, y - 0.1, z], [-step + 0.012, y - 0.1, z], [0.012, y - 0.02, z], [-0.014, y - 0.02, z]);
    s.quad([step - 0.012, y - 0.1, z], [step + 0.012, y - 0.1, z], [0.014, y - 0.02, z], [-0.012, y - 0.02, z]);
  };
  man(0.15, lit === 'wait', RED, false);
  man(-0.15, lit === 'walk', GREEN, true);
  return s.build();
};

export const HEADS = {
  near: { red: head('red', true), amber: head('amber', true), green: head('green', true) },
  far: { red: head('red', false), amber: head('amber', false), green: head('green', false) },
  walk: { walk: walkHead('walk'), wait: walkHead('wait'), off: walkHead('off') },
} as const;

/** Corners from -1 to 1, anticlockwise from the front. */
const outline = (name: string): [number, number][] => {
  const round = (sides: number, turn: number): [number, number][] =>
    Array.from({ length: sides }, (_, i) => [Math.cos(((i + turn) / sides) * Math.PI * 2) * 0.96, Math.sin(((i + turn) / sides) * Math.PI * 2) * 0.96]);
  if (/^10|^50(05|06|07|11)$/.test(name)) return round(20, 0);
  if (name === '5001') return round(8, 0.5);
  if (name === '5002') return [[0, -0.9], [0.95, 0.9], [-0.95, 0.9]];
  if (/^2/.test(name) && PICTURES[name]!.width === 0.75) return [[-0.95, -0.8], [0.95, -0.8], [0, 0.92]];
  return [[-0.98, -0.98], [0.98, -0.98], [0.98, 0.98], [-0.98, 0.98]];
};

/** Every sign face, centred, looking towards +z. */
export const FACES: Record<string, BufferGeometry> = Object.fromEntries(
  Object.entries(PICTURES).map(([name, { width: w, height: h, double }]) => {
    const s = shape();
    const uv = pictureUv(name);
    const [x, y] = [w / 2, h / 2];
    s.use({ color: '#ffffff', rough: 0.4 }).quad([-x, -y, 0.012], [x, -y, 0.012], [x, y, 0.012], [-x, y, 0.012], uv);
    if (double) s.quad([x, -y, -0.012], [-x, -y, -0.012], [-x, y, -0.012], [x, y, -0.012], uv);
    else {
      // Bare metal in the same outline as the front.
      const back = outline(name).map(([u, v]) => [-u * x, v * y, -0.012] as const);
      s.use({ color: '#7f8384', rough: 0.5, metal: 0.4 }).fan(back);
    }
    return [name, s.build()];
  }),
);
