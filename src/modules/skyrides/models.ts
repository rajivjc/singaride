import type { BufferGeometry } from 'three';
import { Shape } from '../../props/shape.ts';

type V3 = readonly [number, number, number];
const BLANK = [0.5, 0.5] as const;
const GLASS = { color: '#1b242a', rough: 0.12, metal: 0.1 };
/** Lit from inside after dark. */
const WINDOW = { color: '#2b3233', rough: 0.12, metal: 0.1, glow: 0.1 };
const GREY = { color: '#8c9093', rough: 0.6 };
const DARK = { color: '#2c3033', rough: 0.7 };

/** Half a slice through the train, from the skirt up over the roof: [out, height above the beam]. */
const SECTION = [[1.12, -1.05], [1.33, -0.55], [1.36, 0.7], [1.34, 1.75], [1.22, 2.55], [0.86, 2.95], [0.3, 3.06]] as const;
/** Along the nose: [z, width, height of the top, height of the foot]. */
const NOSE = [[-3.9, 1, 1, 1], [-4.6, 0.985, 0.94, 1], [-5.3, 0.94, 0.77, 0.92], [-5.85, 0.86, 0.55, 0.72], [-6.2, 0.72, 0.36, 0.4]] as const;

const slice = ([z, wide, top, foot]: readonly [number, number, number, number]): V3[] => {
  const right = SECTION.map(([x, y]): V3 => [x * wide, y < 0 ? y * foot : y * top, z]);
  return [...right, ...[...right].reverse().map(([x, y]): V3 => [-x, y, z])];
};

/** One of the two cars of a train. The nose is at -z and the other car at +z. The body takes the colour of the copy. */
function car(): BufferGeometry {
  const s = new Shape(BLANK);
  const back: readonly [number, number, number, number] = [6.1, 1, 1, 1];
  s.use({ color: '#ffffff', tint: true, rough: 0.35 }).loft([...[...NOSE].reverse(), back].map(slice));
  // The windscreen follows the slope of the nose.
  s.use(GLASS);
  const at = (i: number, k: number, wide: number, lift = 0.035): V3 => {
    const [z, w, top] = NOSE[i]!;
    const [x, y] = SECTION[k]!;
    return [x * w * wide, y * top + lift, z - lift];
  };
  for (const [i, j] of [[1, 2], [2, 3]] as const) {
    const across: [number, number][] = [[4, 0.96], [5, 1], [6, 1], [6, -1], [5, -1], [4, -0.96]];
    across.slice(1).forEach(([k, side], n) => {
      const [m, before] = across[n]!;
      s.quad(at(j, m, before), at(j, k, side), at(i, k, side), at(i, m, before));
    });
  }
  // The dark bar between the two halves of the windscreen, and the grey apron under the nose.
  s.use(DARK).quad(at(3, 6, 0.1, 0.05), at(3, 6, -0.1, 0.05), at(1, 6, -0.1, 0.05), at(1, 6, 0.1, 0.05));
  for (const side of [-1, 1]) {
    const pane = (z0: number, z1: number, y0: number, y1: number, out = 1.375): void => {
      if (y0 < 1.75 && y1 > 1.75) return void (pane(z0, z1, y0, 1.75, out), pane(z0, z1, 1.75, y1, out));
      const lean = (y: number): number => side * (out - Math.max(0, y - 1.75) * 0.15);
      const [a, b] = side > 0 ? [z1, z0] : [z0, z1];
      s.quad([lean(y0), y0, a], [lean(y0), y0, b], [lean(y1), y1, b], [lean(y1), y1, a]);
    };
    s.use(WINDOW);
    pane(-3.7, -2.7, 1.15, 2.2);
    pane(-0.45, 0.75, 1.05, 2.25);
    pane(1.05, 2.25, 1.05, 2.25);
    pane(4.6, 5.8, 1.05, 2.25);
    // Two pairs of doors, each with tall panes.
    for (const z of [-1.65, 3.35]) {
      s.use(DARK);
      pane(z - 0.8, z - 0.76, 0.2, 2.35, 1.372);
      pane(z + 0.76, z + 0.8, 0.2, 2.35, 1.372);
      pane(z - 0.02, z + 0.02, 0.2, 2.35, 1.372);
      s.use(WINDOW);
      pane(z - 0.62, z - 0.14, 0.85, 2.2);
      pane(z + 0.14, z + 0.62, 0.85, 2.2);
    }
    s.use(DARK);
    pane(-3.6, 6, 0.02, 0.1);
    // Lamps in dark corners beside the windscreen.
    s.use({ color: '#fff2d6', glow: 0.9 });
    s.box(side * 0.8 - 0.14, 0.72, -5.98, side * 0.8 + 0.14, 0.84, -5.8);
  }
  // The bellows between the cars, and the boxes that hold the wheels beside the beam.
  s.use(DARK).box(-1.1, 0.1, 6.1, 1.1, 2.6, 6.3);
  for (const z of [-3, 3.6]) {
    s.use(GREY).box(-1.3, -1.35, z - 1.5, -0.55, -0.4, z + 1.5).box(0.55, -1.35, z - 1.5, 1.3, -0.4, z + 1.5);
  }
  s.use(GREY).box(-0.75, 3, 0.2, 0.75, 3.2, 2.8, false);
  return s.build();
}

/** Half of a cabin seen from the end: [out, height below the rope]. Widest at the waist. */
const EGG = [[0.62, -5.75], [0.8, -5.62], [1.12, -4.62], [1.08, -4.4], [0.84, -3.62], [0.7, -3.52]] as const;

/** A closed cabin for eight, hanging from the rope at the origin: dark glass in a painted frame, or a ball of mirror metal. */
function cabin(round: boolean): BufferGeometry {
  const s = new Shape(BLANK);
  const paint = { color: '#ffffff', tint: true, rough: round ? 0.12 : 0.35, metal: round ? 0.85 : 0.1 };
  if (round) {
    s.use(paint).ball([0, -4.6, 0], [1.2, 1.2, 1.2], 16, 10);
    // Dark seams around the door.
    s.use(DARK);
    for (const [x, r] of [[-0.95, 0.75], [0.95, 0.75], [0, 1.2]] as const) s.tube(Array.from({ length: 19 }, (_, i): V3 => [x, -4.6 + Math.sin((i / 9) * Math.PI) * r, Math.cos((i / 9) * Math.PI) * r]), 0.03, 4, false);
  } else {
    const end = (z: number, grow = 0): V3[] => {
      const right = EGG.map(([x, y]): V3 => [x + grow, y + (y < -4.5 ? -grow : grow), z]);
      return [...right, ...[...right].reverse().map(([x, y]): V3 => [-x, y, z])];
    };
    s.use({ color: '#1d2427', rough: 0.14, metal: 0.1, glow: 0.12 }).loft([end(-1), end(1)]);
    s.use(paint);
    for (const z of [-1.01, 1.01]) {
      const hoop = end(z, 0.02);
      s.tube([...hoop, hoop[0]!], 0.065, 5, false);
      // The stripe under the window, with a pale sweep in it.
      const f = Math.sign(z);
      const bar = (x0: number, x1: number, y0: number, y1: number, out: number): void => {
        const q: [V3, V3, V3, V3] = [[x0, y0, z + f * out], [x1, y0, z + f * out], [x1, y1, z + f * out], [x0, y1, z + f * out]];
        if (f > 0) s.quad(...q);
        else s.quad(q[1], q[0], q[3], q[2]);
      };
      bar(-1.02, 1.02, -4.95, -4.68, 0.02);
      s.use({ color: '#d5d6d0', rough: 0.5 });
      bar(-1.0, -0.25, -4.86, -4.74, 0.03);
      s.use(paint);
    }
    // Rails across the glass on both sides.
    s.use({ color: '#0f1314', rough: 0.5 });
    for (const x of [-1, 1]) for (const [out, y] of [[1.03, -5], [1.11, -4.5], [0.98, -4], [0.9, -3.72]] as const) s.tube([[x * out, y, -0.98], [x * out, y, 0.98]], 0.03, 4, false);
  }
  s.use(GREY).box(-0.6, -3.5, -0.75, 0.6, -3.4, 0.75, false);
  s.use(DARK).tube([[0, -3.42, 0], [0, -2.9, 0], [0, -2.45, 0.12], [0, -1.9, 0.42], [0, -0.7, 0.42], [0, -0.25, 0.2], [0, 0, 0]], [0.09, 0.09, 0.08, 0.08, 0.08, 0.08, 0.06], 6);
  s.box(-0.16, -0.12, -0.45, 0.16, 0.16, 0.45);
  return s.build();
}

/** Four seats side by side under a bar. */
function chair(): BufferGeometry {
  const s = new Shape(BLANK);
  s.use(GREY).tube([[0, 0, 0], [0, -0.5, 0.35], [0, -2.4, 0.5]], 0.05, 6);
  s.tube([[-1.05, -3.6, 0.2], [-1.05, -2.4, 0.5], [1.05, -2.4, 0.5], [1.05, -3.6, 0.2]], 0.04, 5);
  s.use({ color: '#ffffff', tint: true, rough: 0.55 });
  for (const x of [-0.78, -0.26, 0.26, 0.78]) s.box(x - 0.23, -3.66, -0.35, x + 0.23, -3.56, 0.12).box(x - 0.23, -3.56, 0.08, x + 0.23, -2.95, 0.17);
  s.use(DARK).tube([[-1.05, -3.2, 0.2], [-1, -3.25, -0.5], [1, -3.25, -0.5], [1.05, -3.2, 0.2]], 0.03, 4);
  return s.build();
}

export const buildModels = (): Record<'car' | 'cabin' | 'shiny' | 'chair', BufferGeometry> =>
  ({ car: car(), cabin: cabin(false), shiny: cabin(true), chair: chair() });
