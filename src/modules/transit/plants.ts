import { BufferAttribute, BufferGeometry, Color, DoubleSide, MeshStandardMaterial } from 'three';

type V3 = [number, number, number];

/** A small random number maker, so that the plants look the same on every visit. */
function dice(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const LEAF = ['#4c6b2c', '#5b7c35', '#3d5a26', '#6b8a3f'];
const BRACT = ['#c23a80', '#d2509a', '#b52f74', '#dc6aa8'];

/**
 * One clump of bougainvillea, 0.9 m wide. It sits on the soil at the origin and
 * arches out over the edge of the planter, towards +z.
 */
export function bougainvillea(leaves: number, flowers: number, seed: number): BufferGeometry {
  const roll = dice(seed);
  const position: number[] = [];
  const normal: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  const tint = new Color();

  /** Somewhere on the clump, from its back over the crown and down the outside, and the way out from there. */
  const spot = (depth: number): { at: V3; out: V3 } => {
    const s = roll() ** 0.85;
    const across = (roll() - 0.5) * 1.05;
    // A path up from the soil, over the crown and down the outside.
    const angle = 2.7 - s * 3.5;
    const wide = 0.3 + 0.12 * s;
    const bump = 0.1 * Math.sin(across * 9 + seed) + 0.08 * Math.sin(s * 11 + seed * 2);
    const r = 1 - depth * roll() + bump;
    const y = Math.sin(angle) * (angle > 0 ? 0.36 : 0.62) * r + 0.06;
    const z = 0.06 + Math.cos(angle) * wide * r;
    const out: V3 = [across * 0.5, Math.max(0.25, Math.sin(angle) + 0.35), Math.cos(angle)];
    return { at: [across, y, z], out };
  };

  /** A pointed leaf: two triangles, folded a little along the middle. */
  const blade = (at: V3, out: V3, size: number, wide: number, hex: string, shade: number): void => {
    const turn = roll() * Math.PI * 2;
    const droop = (roll() - 0.3) * 0.9;
    const d: V3 = [Math.cos(turn), -droop * 0.6 + out[1] * 0.2, Math.sin(turn) * 0.8 + out[2] * 0.35];
    const l = Math.hypot(...d);
    const a: V3 = [d[0] / l, d[1] / l, d[2] / l];
    const side: V3 = [-a[2], (roll() - 0.5) * 0.7, a[0]];
    const m = Math.hypot(...side);
    const first = position.length / 3;
    const put = (along: number, across: number, up: number): void => {
      position.push(...([0, 1, 2] as const).map((k) => at[k] + a[k] * along * size + (side[k] / m) * across * size * wide + (k === 1 ? up * size : 0)));
      const n = [out[0] + (roll() - 0.5) * 0.5, out[1] + 0.3, out[2] + (roll() - 0.5) * 0.5];
      const nl = Math.hypot(...n);
      normal.push(...n.map((v) => v / nl));
      tint.set(hex).multiplyScalar(shade * (0.88 + 0.24 * roll()));
      color.push(tint.r, tint.g, tint.b);
    };
    put(0, 0, 0);
    put(0.5, 0.5, 0.1);
    put(1, 0, -0.08);
    put(0.5, -0.5, 0.1);
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  };

  for (let i = 0; i < leaves; i++) {
    const { at, out } = spot(0.55);
    // Leaves deep inside are darker.
    const deep = Math.min(1, Math.hypot(at[1] - 0.02, at[2]) / 0.36);
    blade(at, out, 0.14 + 0.08 * roll(), 0.7, LEAF[Math.floor(roll() * LEAF.length)]!, 0.45 + 0.55 * deep);
  }
  // Flowers come in bunches of thin, papery leaves at the ends of the branches.
  for (let i = 0; i < flowers; i++) {
    const { at, out } = spot(0.12);
    const hex = BRACT[Math.floor(roll() * BRACT.length)]!;
    for (let k = 0; k < 4; k++) {
      const near: V3 = [at[0] + (roll() - 0.5) * 0.11, at[1] + 0.03 + (roll() - 0.5) * 0.09, at[2] + 0.03 + (roll() - 0.5) * 0.09];
      blade(near, out, 0.095 + 0.045 * roll(), 0.95, hex, 0.95);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(color), 3));
  g.setIndex(index);
  return g;
}

const RED = ['#7a1a36', '#942444', '#5f142a', '#a83350'];

/** One cordyline a metre tall: heads of long pointed leaves on three short stems. */
export function cordyline(seed: number): BufferGeometry {
  const roll = dice(seed);
  const position: number[] = [];
  const normal: number[] = [];
  const color: number[] = [];
  const index: number[] = [];
  const tint = new Color();
  for (const [x, y, z, size] of [[-0.22, 0.34, 0.04, 0.62], [0.2, 0.52, -0.06, 0.66], [0.04, 0.12, 0.14, 0.52]] as const) {
    const leaves = 17;
    for (let i = 0; i < leaves; i++) {
      const turn = i * 2.4 + roll() * 0.5;
      // Young leaves stand up in the middle, and old ones hang at the bottom.
      const age = i / (leaves - 1);
      const rise = 1.25 - age * 1.35;
      const long = size * (0.72 + 0.28 * Math.sin(age * Math.PI)) * (0.9 + roll() * 0.2);
      const [c, s] = [Math.cos(turn), Math.sin(turn)];
      const wide = 0.052 + 0.02 * roll();
      const hex = RED[Math.floor(roll() * RED.length)]!;
      const first = position.length / 3;
      // Narrow at the stem, widest at a third, then bending down to the tip.
      for (const [t, w] of [[0, 0.35], [0.36, 1], [0.72, 0.7], [1, 0]] as const) {
        const along = Math.cos(rise) * long * t;
        const up = Math.sin(rise) * long * t - long * 0.42 * t * t * (0.4 + age);
        for (const e of w ? [-1, 1] : [0]) {
          position.push(x + c * along - s * wide * w * e, y + up - age * 0.12, z + s * along + c * wide * w * e);
          const n = [c * 0.5, 0.85, s * 0.5 + 0.25];
          const l = Math.hypot(...n);
          normal.push(...n.map((v) => v / l));
          tint.set(hex).multiplyScalar((0.55 + 0.55 * t) * (1.05 - 0.35 * age));
          color.push(tint.r, tint.g, tint.b);
        }
      }
      for (const [a, b, d] of [[0, 2, 1], [1, 2, 3], [2, 4, 3], [3, 4, 5], [4, 6, 5]] as const) index.push(first + a, first + b, first + d);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3));
  g.setAttribute('color', new BufferAttribute(new Float32Array(color), 3));
  g.setIndex(index);
  return g;
}

/** How many leaves and bunches of flowers each kind has. */
export const PLANTS: Record<string, [leaves: number, flowers: number]> = {
  'transit-plant-full': [120, 40],
  'transit-plant-some': [140, 20],
  'transit-plant-green': [160, 5],
};

export function plantMaterial(): MeshStandardMaterial {
  const material = new MeshStandardMaterial({ name: 'transit-plant', vertexColors: true, side: DoubleSide, roughness: 0.78 });
  // Leaves keep the clump's own rounded shading on both sides, so the backs are not black.
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(vNormal);\n  nonPerturbedNormal = normal;');
  };
  return material;
}
