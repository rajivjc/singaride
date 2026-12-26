import { BufferAttribute, BufferGeometry, Color, IcosahedronGeometry, Vector3 } from 'three';
import { KINDS, ranges, type KindId } from './catalogue.ts';
import { random, type Random } from './random.ts';
import { PlantBuilder, addCrown, resamplePoints, resampleSizes, type Clump, type CrownStyle, type Detail, type Next } from './shapes.ts';

type Grow = (b: PlantBuilder, r: Random, detail: Detail) => void;

const v = (x: number, y: number, z: number): Vector3 => new Vector3(x, y, z);
const FORWARD = new Vector3(0, 0, 1);
const SIDES = [9, 5, 3, 3] as const;

/** A curve from a to b that leaves a heading along `start`. */
function bend(a: Vector3, b: Vector3, start: Vector3, steps: number): Vector3[] {
  const reach = a.distanceTo(b) * 0.55;
  const mid = a.clone().addScaledVector(start, reach);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    return a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(mid, 2 * t * (1 - t)).addScaledVector(b, t * t);
  });
}

const taper = (from: number, to: number, count: number): number[] =>
  Array.from({ length: count }, (_, i) => from + (to - from) * (i / (count - 1)) ** 0.8);

/** A limb that gets thinner until it is gone. */
const wither = (points: Vector3[]): Next => ({ points, size: points.map(() => 0) });
/** A leaf that shrinks back to its stalk. */
const furl = (points: Vector3[]): Next => ({ points: points.map(() => points[0]!), size: points.map(() => 0) });
/** The same line with fewer points, which is what the next model draws. */
const coarser = (points: Vector3[], size: number[], count: number): Next =>
  ({ points: resamplePoints(points, count), size: resampleSizes(size, count) });

/**
 * Which of a plant's leaves each level of detail has, evenly spread. Every simpler
 * level picks from the one before.
 */
function thinned(...counts: number[]): number[][] {
  const levels = [Array.from({ length: counts[0]! }, (_, i) => i)];
  for (const n of counts.slice(1)) {
    const from = levels.at(-1)!;
    levels.push(Array.from({ length: n }, (_, i) => from[Math.floor(((i + 0.5) * from.length) / n)]!));
  }
  return levels;
}

interface TreeShape {
  bark: string;
  /** Trunk radius at the ground. */
  girth: number;
  /** Height where the trunk splits. */
  fork: number;
  limbs: number;
  clumps(r: Random): Clump[];
  crown: CrownStyle;
  /** Bird's nest ferns in the forks. */
  ferns?: number;
}

/** A trunk that splits into limbs, each ending in clumps of leaves. */
const tree = (s: TreeShape): Grow => (b, r, detail) => {
  const bark = new Color(s.bark);
  const clumps = s.clumps(r);
  const fork = v((r() - 0.5) * 0.5, s.fork, (r() - 0.5) * 0.5);
  const trunk = [v(0, -0.4, 0), v(0, 0.25, 0), v(fork.x * 0.4, s.fork * 0.5, fork.z * 0.4), fork];
  /** The middle of the crown, straight above the fork. */
  const heart = v(fork.x, clumps.reduce((sum, c) => sum + c.at.y, 0) / clumps.length, fork.z);
  if (detail === 3) b.limb([trunk[0]!, heart], [s.girth * 1.1, s.girth * 0.5], 3, bark, 0.78);
  else b.limb(trunk, [s.girth * 1.5, s.girth * 1.08, s.girth * 0.86, s.girth * 0.84], SIDES[detail], bark, 0.85);
  // Its own numbers, so that the crown doesn't depend on what else a level of detail has.
  const leaves = random(Math.floor(r() * 2 ** 31));

  if (detail === 1 || detail === 2) {
    // From far away, one straight stem into the crown looks the same as all the limbs. It grows as they wither.
    const stem = [fork, heart];
    const girth = [s.girth * 0.84, s.girth * 0.4];
    if (detail === 2) b.limb(stem, girth, 3, bark, 0.7);
    else b.limb(stem, [0, 0], 3, bark, 0.7, { points: stem, size: girth });
  }
  if (detail < 2) {
    const limbs = clumps.slice(0, s.limbs).map((c) => {
      const end = c.at.clone();
      const start = end.clone().sub(fork).setY(0).normalize().multiplyScalar(0.55).add(v(0, 1, 0)).normalize();
      const curve = (steps: number): Vector3[] => bend(fork.clone().add(v(0, -0.15, 0)), end, start, steps);
      const girth = (count: number): number[] => taper(s.girth * 0.58, s.girth * 0.12, count);
      const path = curve(detail ? 3 : 6);
      b.limb(path, girth(path.length), detail ? 4 : 6, bark, 0.7, detail ? wither(path) : coarser(curve(3), girth(4), path.length));
      return path;
    });
    // Smaller branches reach the remaining clumps from the nearest limb.
    if (detail === 0) {
      for (const c of clumps.slice(s.limbs)) {
        const from = limbs.flatMap((l) => l.slice(1, -1)).reduce((best, p) => (p.distanceTo(c.at) < best.distanceTo(c.at) ? p : best), fork);
        const path = bend(from, c.at, c.at.clone().sub(from).normalize().add(v(0, 0.4, 0)).normalize(), 3);
        b.limb(path, taper(s.girth * 0.24, s.girth * 0.07, path.length), 4, bark, 0.6, wither(path));
      }
      const green = new Color('#b9d58a');
      for (let i = 0; i < (s.ferns ?? 0); i++) {
        const limb = limbs[i % limbs.length]!;
        const at = limb[1 + Math.floor(r() * 2)]!;
        for (let k = 0; k < 9; k++) {
          const a = (k / 9) * Math.PI * 2 + r() * 0.4;
          const l = 0.7 + r() * 0.4;
          const [x, z] = [Math.cos(a) * l, Math.sin(a) * l];
          const leaf = [at, at.clone().add(v(x * 0.45, l * 0.7, z * 0.45)), at.clone().add(v(x, l * 0.75, z))];
          b.frond(leaf, 0.38, 'paddle', green, 0.75, 0, undefined, furl(leaf));
        }
      }
    }
  }
  addCrown(b, leaves, clumps, s.crown, detail);
};

/** Clumps spread evenly over a disc. `at` turns distance from the middle into a height. */
function spread(r: Random, count: number, radius: number, size: [number, number], at: (d: number) => number): Clump[] {
  // Outermost first, because those get the main limbs.
  return Array.from({ length: count }, (_, i) => {
    const d = Math.sqrt((count - i - 0.5) / count);
    const a = i * 2.39996 + r() * 0.5;
    const clump = size[0] * (0.85 + r() * 0.3);
    const reach = Math.max(0, radius - clump) * d;
    return { at: v(Math.cos(a) * reach, at(d) + (r() - 0.5) * 0.8, Math.sin(a) * reach), radius: clump, height: size[1] * (0.85 + r() * 0.3) };
  });
}

/** Clumps over the outside of an egg shape from `low` to `high`, widest at `waist` (0 to 1 of the way up). */
function egg(r: Random, count: number, radius: number, low: number, high: number, waist: number, size: [number, number]): Clump[] {
  const clumps = Array.from({ length: count }, (_, i) => {
    const t = (i + 0.5) / count;
    const wide = t < waist ? 0.72 + 0.28 * Math.sin(((t / waist) * Math.PI) / 2) : Math.cos((((t - waist) / (1 - waist)) * Math.PI) / 2) ** 0.7;
    const clump = size[0] * (0.8 + r() * 0.4);
    const reach = Math.max(0, radius * wide - clump * 0.9);
    const a = i * 2.39996 + r() * 0.6;
    return {
      at: v(Math.cos(a) * reach, low + size[1] + (high - low - 2 * size[1]) * t + (r() - 0.5) * 0.6, Math.sin(a) * reach),
      radius: clump, height: size[1] * (0.85 + r() * 0.35),
    };
  });
  return clumps;
}

interface FrondStyle {
  fronds: number;
  length: number;
  width: number;
  /** How far tips hang below the crown, as a share of the length. */
  hang: number;
  colour: string;
  /** Multiplies red, green and blue, for leaves paler than the painted ones. */
  pale?: [number, number, number];
  /** 'fan' for round leaves on stalks. */
  sprite?: 'palm' | 'fan';
  /** From a frond that stands up in the middle to the lowest one. 1 brings that level. */
  open?: number;
  /** Fronds from far off. */
  few?: number;
  /** Fewer bends in each, for clumps that have very many. */
  plain?: boolean;
  /** How much wider they are from far off, to make up for those left out. */
  fill?: number;
}

/** The leaves on top of one palm stem. `last` means that the next model doesn't have this stem. */
function fronds(b: PlantBuilder, r: Random, detail: Detail, heart: Vector3, s: FrondStyle, last = false): void {
  const levels = thinned(s.fronds, Math.ceil(s.fronds * 0.7), s.few ?? 7);
  const colour = new Color(s.colour);
  if (s.pale) colour.setRGB(colour.r * s.pale[0], colour.g * s.pale[1], colour.b * s.pale[2]);
  const sprite = s.sprite ?? 'palm';
  for (let i = 0; i < s.fronds; i++) {
    // Young fronds stand up in the middle and old ones hang at the outside.
    const age = (i + 0.5) / s.fronds;
    const a = i * 2.39996 + r() * 0.3;
    const rise = 0.95 - age * (s.open ?? 1);
    const l = s.length * (0.85 + r() * 0.25) * (0.8 + 0.2 * Math.sin(age * Math.PI));
    const flat = Math.sqrt(1 - Math.min(0.95, Math.abs(rise)) ** 2);
    if (!levels[detail]!.includes(i)) continue;
    const curve = (segments: number): Vector3[] => Array.from({ length: segments + 1 }, (_, k) => {
      const t = k / segments;
      const outwards = l * flat * t * (1 - 0.12 * t);
      const y = l * (rise * t - s.hang * (0.45 + age * 0.55) * t * t);
      return heart.clone().add(v(Math.cos(a) * outwards, y, Math.sin(a) * outwards));
    });
    const [segments, less] = (s.plain ? [[3, 2], [2, 1], [1]] : [[6, 3], [3, 2], [2]])[detail]! as [number, number?];
    const path = curve(segments);
    const wide = (level: number): number => s.width * (level === 2 ? s.fill ?? 1.35 : 1);
    const next = less && (!last && levels[detail + 1]!.includes(i) ? coarser(curve(less), [wide(detail + 1), wide(detail + 1)], path.length) : furl(path));
    b.frond(path, wide(detail), sprite, colour, 1.15 - age * 0.35, 0.16, undefined, next || undefined);
  }
}

interface PalmShape extends FrondStyle {
  bark: string;
  height: number;
  /** Trunk radius at the ground, middle and top. */
  girth: [number, number, number];
  lean: number;
  /** Smooth green sleeve under the crown. */
  shaft?: number;
}

const palm = (s: PalmShape): Grow => (b, r, detail) => {
  const bark = new Color(s.bark);
  const top = v(s.lean, s.height, 0);
  const [low, middle, high] = s.girth;
  const trunk = (steps: number): Vector3[] =>
    Array.from({ length: steps + 1 }, (_, i) => v(s.lean * (i / steps) ** 1.7, (i / steps) * s.height - (i ? 0 : 0.3), 0));
  const girth = (steps: number): number[] => Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps;
    return t < 0.45 ? low + (middle - low) * (t / 0.45) : middle + (high - middle) * ((t - 0.45) / 0.55);
  });
  const [steps, fewer] = [[7, 4], [4, 2], [2]][detail]! as [number, number?];
  b.limb(trunk(steps), girth(steps), SIDES[detail], bark, 0.95, fewer ? coarser(trunk(fewer), girth(fewer), steps + 1) : undefined);
  const heart = top.clone();
  if (s.shaft) {
    heart.y += s.shaft;
    b.limb([top, top.clone().lerp(heart, 0.5), heart], [high * 1.15, high * 0.95, high * 0.5], SIDES[detail], new Color('#7fa052'), 0.9);
  }
  fronds(b, r, detail, heart, s);
};

/** Some of the stems of a clump, which share their looks. */
interface Stems extends FrondStyle {
  count: number;
  /** How many are left in the two simpler models. */
  left: [number, number];
  /** Heights of the lowest and highest, up to the leaves. */
  height: [number, number];
  /** Radius of the ground they come up from, and how far out each has leant at its top. */
  foot: number;
  lean: number;
  girth: number;
  bark: string;
  /** Length and colour of the sleeve under the leaves. */
  shaft: number;
  sleeve: string;
}

/** Many slim palms from one root. */
const clump = (...groups: Stems[]): Grow => (b, r, detail) => {
  for (const s of groups) {
    const levels = thinned(s.count, ...s.left);
    const [bark, sleeve] = [new Color(s.bark), new Color(s.sleeve)];
    for (let i = 0; i < s.count; i++) {
      // Its own numbers, so that a stem doesn't depend on which others there are.
      const own = random(Math.floor(r() * 2 ** 31));
      if (!levels[detail]!.includes(i)) continue;
      const last = detail < 2 && !levels[detail + 1]!.includes(i);
      const a = i * 2.39996 + own() * 0.5;
      const out = Math.sqrt((i + 0.5) / s.count);
      const [x, z] = [Math.cos(a) * out, Math.sin(a) * out];
      // The outer ones are lower.
      const high = s.height[1] - (s.height[1] - s.height[0]) * (0.75 * out + 0.25 * own());
      const base = v(x * s.foot, -0.2, z * s.foot);
      const neck = v(x * (s.foot + s.lean), high, z * (s.foot + s.lean));
      const heart = neck.clone().addScaledVector(neck.clone().sub(base).normalize(), s.shaft);
      const sides = [5, 4, 3][detail]!;
      const stem = [base, base.clone().lerp(neck, 0.5).add(v(-x * s.lean * 0.2, 0, -z * s.lean * 0.2)), neck];
      const same = (points: Vector3[], size: number[]): Next => (last ? wither(points) : { points, size });
      const girth = [s.girth * 1.15, s.girth, s.girth * 0.9];
      b.limb(stem, girth, sides, bark, 0.9, same(stem, girth));
      const sheath = [neck, neck.clone().lerp(heart, 0.4), heart];
      const round = [s.girth * 1.1, s.girth * 1.35, s.girth * 0.5];
      b.limb(sheath, round, sides, sleeve, 1, same(sheath, round));
      fronds(b, own, detail, heart, s, last);
    }
  }
};

/** A short trunk with a loose crown, from which long switches of narrow leaves hang on every side. */
const willow: Grow = (b, r, detail) => {
  const colour = new Color('#efeeb2');
  tree({
    bark: '#6f6353', girth: 0.22, fork: 2.9, limbs: 6,
    clumps: (c) => spread(c, 11, 3.1, [1.15, 0.8], (d) => 8 - 1.7 * d ** 2),
    crown: { sprite: 'feather', colour: '#d9e8a4', leaf: 0.6, cards: 130 },
  })(b, r, detail);
  const own = random(77);
  const levels = thinned(78, 44, 20);
  const width: readonly number[] = [0.8, 1.05, 1.6];
  for (let i = 0; i < 78; i++) {
    const a = i * 2.39996 + own() * 0.4;
    const out = 1 + 2.75 * Math.sqrt((i + 0.5) / 78) + own() * 0.3;
    const top = 8.5 - 1.9 * (out / 4) ** 2 + own() * 0.5;
    const tip = 2.05 + own() * own() * 3.2;
    const sway = (own() - 0.5) * 0.5;
    const shade = 0.68 + 0.4 * (out / 4) + own() * 0.16;
    if (!levels[detail]!.includes(i)) continue;
    /** Arches out of the crown, then falls straight. */
    const curve = (steps: number): Vector3[] => Array.from({ length: steps + 1 }, (_, k) => {
      const t = k / steps;
      const reach = Math.min(4.05, out * (0.62 + 0.38 * Math.min(1, t * 2.4) ** 0.6) + 0.1 * t);
      const turn = a + sway * t * 0.35;
      return v(Math.cos(turn) * reach, top + (tip - top) * t ** 1.35, Math.sin(turn) * reach);
    });
    const [steps, fewer] = [[4, 3], [3, 2], [2]][detail]! as [number, number?];
    const path = curve(steps);
    const next = fewer && (levels[detail + 1]!.includes(i) ? coarser(curve(fewer), [width[detail + 1]!, width[detail + 1]!], path.length) : furl(path));
    b.frond(path, width[detail]!, 'palm', colour, shade, 0.1, v(Math.cos(a), 0.2, Math.sin(a)), next || undefined);
  }
};

/** Many thin stems from one root, close together at the ground, that arch outwards and carry their leaves in the upper half. */
const bamboo: Grow = (b, r, detail) => {
  const green = new Color('#747f42');
  const count = 22;
  const levels = thinned(count, 13, 7);
  for (let i = 0; i < count; i++) {
    const own = random(Math.floor(r() * 2 ** 31));
    if (!levels[detail]!.includes(i)) continue;
    const a = i * 2.39996 + own() * 0.6;
    const out = Math.sqrt((i + 0.5) / count);
    const [x, z] = [Math.cos(a) * out, Math.sin(a) * out];
    const high = 8.2 - 1.6 * out - own() * 0.8;
    const curve = (steps: number): Vector3[] => bend(v(x * 0.75, -0.2, z * 0.75), v(x * 2.3, high, z * 2.3), v(x * 0.12, 1, z * 0.12).normalize(), steps);
    const girth = (points: number, level: number): number[] => taper(level === 2 ? 0.06 : 0.045, 0.012, points);
    const [steps, fewer] = [[4, 2], [2, 2], [2]][detail]! as [number, number?];
    const path = curve(steps);
    const last = detail < 2 && !levels[detail + 1]!.includes(i);
    const next = last ? wither(path) : fewer && coarser(curve(fewer), girth(fewer + 1, detail + 1), path.length);
    b.limb(path, girth(path.length, detail), detail === 0 ? 4 : 3, green, 0.75 + own() * 0.35, next || undefined);
  }
  addCrown(b, r, [
    ...spread(r, 11, 3.3, [1.05, 1.5], (d) => 7.1 - 1.7 * d ** 2),
    ...spread(r, 7, 2.3, [0.9, 1.3], (d) => 4.6 - 0.9 * d),
    ...spread(r, 3, 1.4, [0.7, 0.8], () => 2.8),
  ], { sprite: 'feather', colour: '#a8c27a', leaf: 0.42, cards: 470, droop: 0.9 }, detail);
};

const fan: Grow = (b, r, detail) => {
  const base = 2.2;
  b.limb([v(0, -0.3, 0), v(0, base, 0)], [0.24, 0.2], SIDES[detail], new Color('#8d8064'), 0.9);
  const levels = thinned(17, 11, 7);
  const wide = (level: number): number => (level === 2 ? 2.2 : 1.5);
  for (const i of levels[0]!) {
    const [l, lean, shade] = [3.7 + r() * 0.5, (r() - 0.5) * 0.5, 0.85 + r() * 0.3];
    /** The leaves that are left spread out again to fill the fan. */
    const curve = (level: number): Vector3[] | null => {
      const at = levels[level]?.indexOf(i) ?? -1;
      if (at < 0) return null;
      const a = ((at / (levels[level]!.length - 1)) * 2 - 1) * 1.25;
      const from = v(Math.sin(a) * 0.15, base - 0.3, i % 2 ? 0.05 : -0.05);
      return [0, 0.5, 0.8, 1].map((t) => from.clone().add(v(Math.sin(a) * l * t, Math.cos(a) * l * t - Math.abs(a) * 0.7 * t ** 3, lean * t)));
    };
    const path = curve(detail);
    if (!path) continue;
    const next = curve(detail + 1);
    b.frond(path, wide(detail), 'paddle', new Color('#e6f0c8'), shade, 0, FORWARD,
      next ? { points: next, size: next.map(() => wide(detail + 1)) } : furl(path));
  }
};

const bush = (crown: CrownStyle): Grow => (b, r, detail) =>
  addCrown(b, r, [
    { at: v(0, 0.45, 0), radius: 0.7, height: 0.5 },
    { at: v(0.3, 0.4, 0.25), radius: 0.5, height: 0.4 },
    { at: v(-0.3, 0.4, -0.2), radius: 0.5, height: 0.45 },
  ], crown, detail);

const STONE = new Color('#a9a498');
const SOIL = new Color('#4a3b2c');

const kerbBed: Grow = (b, r, detail) => {
  const rect = (x: number, z: number): Vector3[] => [v(-x, 0, -z), v(x, 0, -z), v(x, 0, z), v(-x, 0, z)];
  b.bed(rect(BED.long, BED.deep), rect(BED.long, BED.deep - 0.1), 0.14, STONE, SOIL);
  const clumps = [-0.78, -0.4, 0, 0.4, 0.78].map((x, i) => ({ at: v(x, 0.42, i % 2 ? 0.06 : -0.06), radius: 0.36, height: 0.36 }));
  addCrown(b, r, clumps, { sprite: 'broad', colour: '#bfdc94', leaf: 0.17, cards: 210 }, detail);
};
/** Half the size of a kerb bed. */
const BED = { long: 1, deep: 0.45 };

const hedge: Grow = (b, r, detail) => {
  const clumps = [-0.78, -0.47, -0.16, 0.16, 0.47, 0.78].map((x, i) => ({ at: v(x, 0.44, i % 2 ? 0.05 : -0.05), radius: 0.37, height: 0.42 }));
  addCrown(b, r, clumps, { sprite: 'broad', colour: '#b4d488', leaf: 0.21, cards: 120 }, detail);
};

const tallHedge: Grow = (b, r, detail) => {
  const clumps = [0.42, 1.08, 1.74, 2.4].flatMap((y, k) =>
    [-0.68, 0, 0.68].map((x, i) => ({ at: v(x + (k % 2 ? 0.1 : -0.1), y, (i + k) % 2 ? 0.05 : -0.05), radius: 0.6, height: 0.72 })));
  addCrown(b, r, clumps, { sprite: 'broad', colour: '#93b978', leaf: 0.34, cards: 250 }, detail);
};

const doubleHedge: Grow = (b, r, detail) => {
  const rect = (x: number, z: number): Vector3[] => [v(-x, 0, -z), v(x, 0, -z), v(x, 0, z), v(-x, 0, z)];
  b.bed(rect(1.02, 0.95), rect(1.02, 0.95), 0.06, SOIL, SOIL);
  const row = (z: number, y: number, radius: number, height: number): Clump[] =>
    [-0.8, -0.48, -0.16, 0.16, 0.48, 0.8].map((x, i) => ({ at: v(x, y, z + (i % 2 ? 0.05 : -0.05)), radius, height }));
  addCrown(b, r, row(-0.45, 0.44, 0.37, 0.42), { sprite: 'broad', colour: '#a5c87c', leaf: 0.21, cards: 105 }, detail);
  addCrown(b, r, row(0.42, 0.2, 0.42, 0.24), { sprite: 'broad', colour: '#fff0f4', bright: 2.6, leaf: 0.21, cards: 105 }, detail);
};

const deepBed: Grow = (b, r, detail) => {
  const rect = (x: number, z: number): Vector3[] => [v(-x, 0, -z), v(x, 0, -z), v(x, 0, z), v(-x, 0, z)];
  b.bed(rect(1.02, 0.95), rect(1.02, 0.95), 0.06, SOIL, SOIL);
  const row = (z: number, y: number, radius: number, height: number, xs: number[]): Clump[] =>
    xs.map((x, i) => ({ at: v(x, y + (i % 2) * 0.12, z + (i % 2 ? 0.08 : -0.08)), radius, height }));
  addCrown(b, r, row(-0.42, 0.68, 0.5, 0.62, [-0.72, 0.1, 0.72]), { sprite: 'broad', colour: '#a3c47c', leaf: 0.25, cards: 95 }, detail);
  addCrown(b, r, row(0.1, 0.45, 0.42, 0.42, [-0.35, 0.45]), { sprite: 'broad', colour: '#e88a8a', leaf: 0.22, cards: 50 }, detail);
  addCrown(b, r, row(0.5, 0.26, 0.42, 0.3, [-0.72, -0.24, 0.24, 0.72]), { sprite: 'broad', colour: '#d2e89c', leaf: 0.21, cards: 70 }, detail);
};

/** Uneven masses of leaves in four rows, leaning back as they go up. */
const thicket = (colour: string, bloom?: CrownStyle['bloom']): Grow => (b, r, detail) => {
  const clumps: Clump[] = [];
  for (const [row, y] of [0.7, 2.3, 4, 5.6, 7].entries()) {
    const count = row === 4 ? 2 : 3;
    for (let i = 0; i < count; i++) {
      const x = ((i + 0.5) / count - 0.5) * 3.6 + (row % 2 ? 0.35 : -0.3) + (r() - 0.5) * 0.5;
      clumps.push({ at: v(x, y + (r() - 0.5) * 1.3, 0.35 - row * 0.12 + (r() - 0.5) * 1.1), radius: 0.95 + r() * 0.3, height: 0.95 + r() * 0.35 });
    }
  }
  addCrown(b, r, clumps, { sprite: 'broad', colour, leaf: 0.42, cards: 300, droop: 0.4, bloom }, detail);
};

const treePit: Grow = (b) => {
  const sides = 12;
  const ring = (radius: number): Vector3[] => Array.from({ length: sides }, (_, i) => {
    const a = (i / sides) * Math.PI * 2;
    return v(Math.cos(a) * radius, 0, Math.sin(a) * radius);
  });
  b.bed(ring(0.85), ring(0.74), 0.07, STONE, SOIL);
};

const GROW: Record<KindId, Grow> = {
  rain: tree({
    bark: '#6d6152', girth: 0.55, fork: 4.2, limbs: 7, ferns: 7,
    clumps: (r) => spread(r, 26, 10.5, [2.9, 1.35], (d) => 13.6 - 4.2 * d ** 2.2),
    crown: { sprite: 'feather', colour: '#dff0b4', leaf: 0.95, cards: 860 },
  }),
  angsana: tree({
    bark: '#6b5d4c', girth: 0.45, fork: 3.6, limbs: 6, ferns: 2,
    clumps: (r) => [
      ...spread(r, 13, 6.5, [2.4, 1.9], (d) => 11.6 - 4.6 * d ** 2),
      ...spread(r, 4, 3.6, [2.2, 1.7], () => 13),
    ],
    crown: { sprite: 'broad', colour: '#d9ecb0', leaf: 0.85, cards: 720, droop: 0.5 },
  }),
  mahogany: tree({
    bark: '#7b7267', girth: 0.45, fork: 7.5, limbs: 5,
    clumps: (r) => egg(r, 19, 5.5, 8.6, 20, 0.45, [2.2, 1.9]),
    crown: { sprite: 'broad', colour: '#c3dca6', leaf: 0.8, cards: 760 },
  }),
  seaApple: tree({
    bark: '#8a7763', girth: 0.28, fork: 2.8, limbs: 4,
    clumps: (r) => egg(r, 15, 3.4, 3, 12, 0.35, [1.7, 1.5]),
    crown: { sprite: 'broad', colour: '#a9cc94', leaf: 0.7, cards: 620 },
  }),
  yellowFlame: tree({
    bark: '#80776b', girth: 0.34, fork: 3.6, limbs: 6,
    clumps: (r) => spread(r, 16, 5.8, [2.1, 1.35], (d) => 11.4 - 3.6 * d ** 2),
    crown: { sprite: 'feather', colour: '#d3e8ac', leaf: 0.78, cards: 640, bloom: { sprite: 'yellow', share: 0.3 } },
  }),
  trumpet: tree({
    bark: '#82786c', girth: 0.24, fork: 3.6, limbs: 5,
    clumps: (r) => egg(r, 13, 3.9, 4.6, 11, 0.4, [1.6, 1.2]),
    crown: { sprite: 'broad', colour: '#d6e9b2', leaf: 0.62, cards: 440, bloom: { sprite: 'pink', share: 0.7 } },
  }),
  frangipani: tree({
    bark: '#9a9285', girth: 0.17, fork: 1.2, limbs: 9,
    clumps: (r) => spread(r, 9, 2.6, [0.85, 0.55], (d) => 4.4 - 1.5 * d ** 2),
    crown: { sprite: 'frangipani', colour: '#f0f6da', leaf: 0.55, cards: 150 },
  }),
  willow,
  royalPalm: palm({
    bark: '#b5afa2', height: 10.6, girth: [0.3, 0.27, 0.2], lean: 0, fronds: 21, length: 3.9, width: 1.5, hang: 0.85,
    colour: '#d6ebae', shaft: 1.5,
  }),
  coconut: palm({
    bark: '#94866f', height: 9, girth: [0.24, 0.15, 0.13], lean: 1.6, fronds: 22, length: 4.3, width: 1.35, hang: 0.95,
    colour: '#e6efb0',
  }),
  datePalm: palm({
    bark: '#8f7650', height: 4.2, girth: [0.27, 0.25, 0.3], lean: 0, fronds: 40, length: 3, width: 0.95, hang: 0.5,
    colour: '#d6dfc6', open: 1.2, few: 13,
  }),
  wildDatePalm: palm({
    bark: '#6d5f4e', height: 6.3, girth: [0.31, 0.24, 0.3], lean: 0.25, fronds: 36, length: 3.3, width: 1.05, hang: 0.72,
    colour: '#d3d8c4', few: 14,
  }),
  travellers: fan,
  bamboo,
  fanPalm: palm({
    bark: '#8d8475', height: 9.6, girth: [0.21, 0.15, 0.14], lean: 0.3, fronds: 34, length: 2.1, width: 1.75, hang: 0.4,
    colour: '#cfe3a8', sprite: 'fan', open: 1.75, few: 13,
  }),
  lowFanPalm: palm({
    bark: '#6f614e', height: 1.5, girth: [0.2, 0.19, 0.07], lean: 0, fronds: 18, length: 2.65, width: 1.65, hang: 0.4,
    colour: '#d9ecb0', sprite: 'fan', open: 1.45, few: 11,
  }),
  silverPalm: palm({
    bark: '#82796b', height: 4.9, girth: [0.36, 0.29, 0.22], lean: 0, fronds: 30, length: 3.3, width: 2.5, hang: 0.25,
    colour: '#ffffff', pale: [2.7, 1.4, 5.6], sprite: 'fan', open: 1.45, few: 13,
  }),
  waxPalm: clump({
    count: 14, left: [9, 6], height: [1.2, 4.1], foot: 0.6, lean: 0.5, girth: 0.042, bark: '#87906a', shaft: 1.15, sleeve: '#ee3218',
    fronds: 7, few: 4, length: 1.9, width: 0.66, hang: 0.5, colour: '#d6eda2', open: 0.45, plain: true, fill: 1.8,
  }),
  palmClump: clump({
    count: 7, left: [6, 5], height: [8.5, 13], foot: 1, lean: 1.5, girth: 0.085, bark: '#a9a48f', shaft: 0.9, sleeve: '#93ad63',
    fronds: 11, few: 6, length: 2.6, width: 1.3, hang: 0.75, colour: '#c0dc9a', plain: true,
  }, {
    count: 26, left: [17, 11], height: [0.3, 8], foot: 2.3, lean: 0.5, girth: 0.07, bark: '#6f7354', shaft: 0.5, sleeve: '#7f9a54',
    fronds: 9, few: 5, length: 2.7, width: 1.6, hang: 0.95, colour: '#a9c98a', plain: true, fill: 2,
  }),
  tembusu: tree({
    bark: '#6a5d50', girth: 0.78, fork: 2.6, limbs: 7,
    clumps: (r) => egg(r, 30, 7.2, 7.5, 23, 0.4, [2.3, 1.8]),
    crown: { sprite: 'broad', colour: '#d3e6a4', leaf: 0.78, cards: 900 },
  }),
  shrub: bush({ sprite: 'broad', colour: '#cfe6a2', leaf: 0.27, cards: 90 }),
  bougainvillea: bush({ sprite: 'broad', colour: '#cbe3a5', leaf: 0.27, cards: 90, bloom: { sprite: 'pink', share: 0.75, colour: '#f59adf' } }),
  kerbBed,
  hedge,
  tallHedge,
  doubleHedge,
  deepBed,
  thicket: thicket('#a5c687'),
  redThicket: thicket('#b4c882', { sprite: 'broad', share: 0.4, colour: '#ff7a48', bright: 2.3 }),
  treePit,
  casuarina: tree({
    bark: '#7d7166', girth: 0.3, fork: 5, limbs: 9,
    clumps: (r) => egg(r, 27, 4.4, 3.8, 18.4, 0.26, [1.05, 1.5]),
    crown: { sprite: 'needles', colour: '#dfe6cf', leaf: 1.05, cards: 640, droop: 1.6, hanging: 0.55 },
  }),
};

/** Models of one kind, from nearest to furthest. */
export function growModels(id: KindId): BufferGeometry[] {
  const until = ranges(id);
  return Array.from({ length: until.length + 1 }, (_, i) => {
    const detail = i as Detail;
    const b = new PlantBuilder();
    GROW[id](b, random(KINDS[id].name.length * 7919 + 4), detail);
    const geometry = b.geometry(until[detail] ?? 0);
    // The material uses this to look for shadows from beyond the plant's own leaves.
    const size = new Float32Array(geometry.getAttribute('position').count).fill(KINDS[id].crown);
    return geometry.setAttribute('crownSize', new BufferAttribute(size, 1));
  });
}

/** Share of a crown's width that its shadow has, since light gets between the leaves and fronds at the edge. */
const SOLID = 0.9;
const SOLID_PALM = 0.7;
const PALMS = new Set<KindId>(['royalPalm', 'coconut', 'datePalm', 'wildDatePalm', 'travellers', 'fanPalm', 'lowFanPalm', 'silverPalm', 'waxPalm', 'palmClump']);

/**
 * A plain crown on a stem, as wide and high as `model`. The widest shadow map has
 * a pixel every 37 cm and is only seen from far off, so no more than this shows in it.
 */
export function plainShape(id: KindId, model: BufferGeometry): BufferGeometry {
  const { crown } = KINDS[id];
  const p = model.getAttribute('position');
  const middle = new Vector3();
  let [low, high, count] = [Infinity, -Infinity, 0];
  // Stems are thin, so whatever is well away from the middle is part of the crown.
  for (let i = 0; i < p.count; i++) {
    if (Math.hypot(p.getX(i), p.getZ(i)) < crown * 0.4) continue;
    [low, high] = [Math.min(low, p.getY(i)), Math.max(high, p.getY(i))];
    middle.add(new Vector3(p.getX(i), 0, p.getZ(i)));
    count++;
  }
  middle.divideScalar(count).setY((low + high) / 2);
  const across = crown * (PALMS.has(id) ? SOLID_PALM : SOLID);
  const ball = new IcosahedronGeometry(1, 0).scale(across, (high - low) / 2, across).translate(middle.x, middle.y, middle.z).getAttribute('position').array;
  const r = Math.max(0.2, KINDS[id].trunk);
  const stem: number[] = [];
  for (let i = 0; i < 3; i++) {
    const [a, b] = [i, i + 1].map((k) => [Math.cos((k / 3) * 2 * Math.PI) * r, Math.sin((k / 3) * 2 * Math.PI) * r] as const) as [readonly [number, number], readonly [number, number]];
    stem.push(a[0], 0, a[1], middle.x, middle.y, middle.z, b[0], 0, b[1]);
  }
  return new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array([...ball, ...stem]), 3));
}
