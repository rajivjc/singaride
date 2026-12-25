import { Color, Vector3, type BufferGeometry } from 'three';
import { random } from '../trees/random.ts';
import { PlantBuilder } from '../trees/shapes.ts';
import type { Sprite } from '../trees/leaves.ts';
import { withoutSway } from './plants.ts';
import { GROUND, LIFT, PLANTER_HEIGHT, planterRadius, trunkRadius, type Supertree } from './layout.ts';
import { PAINT, Shape } from './shape.ts';

/** 0 is nearest. */
export type Level = 0 | 1 | 2;

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const ease = (t: number): number => t * t * (3 - 2 * t);

/** Paint of the steel: maroon, a little faded. */
const STEEL = ['#66313f', '#5c2c3b', '#6f3a47', '#613440'];
const CONCRETE = '#8f8a83';

/** Plants on the trunk: leaf shapes, tints, and how common each is. */
interface Patch {
  sprite: Sprite;
  tint: string;
  /** Half the width of a leaf cluster. */
  size: number;
  share: number;
}
const PLANTS: Record<Supertree['garden'], Patch[]> = {
  grove: [
    { sprite: 'broad', tint: '#a9bd7c', size: 0.5, share: 5 },
    { sprite: 'feather', tint: '#95ad70', size: 0.55, share: 4 },
    { sprite: 'paddle', tint: '#b4c672', size: 0.62, share: 3 },
    { sprite: 'broad', tint: '#d08a72', size: 0.42, share: 1.6 },
    { sprite: 'pink', tint: '#ffc4d2', size: 0.4, share: 1 },
    { sprite: 'paddle', tint: '#c99a5e', size: 0.45, share: 1.2 },
  ],
  golden: [
    { sprite: 'broad', tint: '#f2e07a', size: 0.5, share: 4 },
    { sprite: 'feather', tint: '#dfe28a', size: 0.55, share: 3 },
    { sprite: 'yellow', tint: '#ffe9a0', size: 0.45, share: 2 },
    { sprite: 'paddle', tint: '#e0a040', size: 0.5, share: 2 },
  ],
  silver: [
    { sprite: 'feather', tint: '#dfe8dc', size: 0.55, share: 4 },
    { sprite: 'broad', tint: '#cfdccb', size: 0.5, share: 4 },
    { sprite: 'paddle', tint: '#b9cfae', size: 0.55, share: 2 },
    { sprite: 'frangipani', tint: '#ffffff', size: 0.42, share: 1 },
  ],
};
const SKIN: Record<Supertree['garden'], string> = { grove: '#2b361d', golden: '#66642c', silver: '#54634c' };

/** Share of the height where the planting stops and bare steel begins. */
const PLANTED = 0.63;
/** Share of the height where the rods leave the trunk. */
const NECK = 0.52;

/** Middle line of the canopy: radius and height at `t`, from the trunk to the rim. */
function canopy(tree: Supertree, t: number): [number, number] {
  const from = trunkRadius(tree, NECK) + 0.1;
  // Up beside the trunk first, then out into a wide, shallow bowl.
  const up = Math.sin((Math.min(1, t) * Math.PI) / 2) ** 0.8;
  return [mix(from, tree.reach, 0.22 * t + 0.78 * t ** 2.5), GROUND + tree.height * mix(NECK, 0.985, up)];
}

/** How far a point is from the way into the lift, as an angle. */
const fromDoor = (tree: Supertree, a: number): number => {
  if (!tree.lift) return Math.PI;
  const d = Math.abs(a - Math.atan2(tree.lift[1], tree.lift[0])) % (Math.PI * 2);
  return Math.min(d, Math.PI * 2 - d);
};

/** Steel, concrete and the green skin of one tree, standing at (x, z). */
export function frameOf(tree: Supertree, seed: number, level: Level): BufferGeometry {
  const s = new Shape();
  const r = random(seed * 31 + 7);
  const { x, z, height } = tree;
  const steel = new Color(STEEL[seed % STEEL.length]!);
  const pale = steel.clone().lerp(new Color('#b08a90'), 0.4);

  // The trunk: a green skin with bumps, on a concrete core that shows above it.
  const sides = [40, 18, 10][level]!;
  const rows = [26, 10, 5][level]!;
  const bumps = (a: number, y: number): number => 1 + 0.035 * Math.sin(a * 5 + y * 0.9 + seed) + 0.03 * Math.sin(a * 9 - y * 1.7);
  s.use(SKIN[tree.garden], PAINT.planted);
  const skin = Array.from({ length: rows + 1 }, (_, i): [number, number, number] => {
    const t = (i / rows) * PLANTED;
    return [trunkRadius(tree, t) - (i === rows ? 0.5 : 0), GROUND + t * height, 0.75 + 0.25 * Math.min(1, i / 3)];
  });
  if (tree.lift) doorway(s, tree, skin, sides, bumps);
  else s.turned(x, z, skin, sides, bumps);

  s.use(CONCRETE);
  const core = trunkRadius(tree, 0.4) * 0.62;
  s.turned(x, z, [[core, GROUND + height * (PLANTED - 0.04), 0.6], [core, GROUND + height * 0.8, 0.9], [core * 1.5, GROUND + height * 0.86], [core * 1.5, GROUND + height * 0.88], [0, GROUND + height * 0.885]], [20, 12, 8][level]!);

  // Upright ribs just outside the skin, from the ground to where they become the canopy.
  const ribs = [26, 18, 12][level]! + (height > 45 ? 6 : 0);
  const thick = 0.075 + height * 0.0017;
  s.use(steel, PAINT.metal);
  if (level < 2) {
    for (let i = 0; i < ribs; i++) {
      const a = ((i + 0.5) / ribs) * Math.PI * 2;
      // Only every other rib shows on the trunk. Plants cover the rest.
      if (fromDoor(tree, a) < 0.62) continue;
      const covered = i % 2 === 1;
      const path = Array.from({ length: level ? 5 : 10 }, (_, k, n = level ? 4 : 9) => {
        const t = covered ? mix(0.4, NECK, k / n) : (k / n) * NECK;
        const out = trunkRadius(tree, t) + 0.1 + (k === n ? 0 : 0.02);
        return new Vector3(x + Math.cos(a) * out, GROUND + t * height, z + Math.sin(a) * out);
      });
      s.rod(path, thick * 0.72, level ? 3 : 5);
    }
    for (const t of level ? [0.3] : [0.16, 0.28, 0.4]) s.hoop(x, GROUND + t * height, z, trunkRadius(tree, t) + 0.1, thick * 0.6, level ? 18 : 36, level ? 3 : 5);
  }

  // Each rib splits in two. The halves cross their neighbours, so the canopy is a net of diamonds.
  const step = (Math.PI * 2) / ribs;
  const parts = [15, 9, 6][level]!;
  const strand = (i: number, side: number, from: number, to: number, count: number): Vector3[] =>
    Array.from({ length: count + 1 }, (_, k) => {
      const t = mix(from, to, k / count);
      const [out, y] = canopy(tree, t);
      const swing = side * step * 1.45 * ease(Math.max(0, (t - 0.2) / 0.8));
      const a = (i + 0.5) * step + swing;
      return new Vector3(x + Math.cos(a) * out, y, z + Math.sin(a) * out);
    });
  const lighter = (t: number): number => 0.8 + 0.35 * t;
  const thin = [5, 4, 3][level]!;
  for (let i = 0; i < ribs; i++) {
    s.use(i % 3 ? steel : pale, PAINT.metal);
    for (const side of [-1, 1]) {
      s.rod(strand(i, side, side < 0 ? 0 : 0.18, 0.94 + r() * 0.06, side < 0 ? parts : parts - 2), (t) => thick * (1.05 - 0.62 * t), thin, lighter);
      if (level === 2) continue;
      // Twigs fill the gaps at the rim, each a little different in length.
      const twig = strand(i, side, 0.6, 0.93 + r() * 0.09, level ? 3 : 5);
      const spread = step * side * (0.42 + r() * 0.16);
      twig.forEach((p, k) => {
        const turn = spread * (k / (twig.length - 1)) ** 0.8;
        const [dx, dz] = [p.x - x, p.z - z];
        p.set(x + dx * Math.cos(turn) - dz * Math.sin(turn), p.y + (k / twig.length) * 0.5, z + dx * Math.sin(turn) + dz * Math.cos(turn));
      });
      s.rod(twig, (t) => thick * (0.5 - 0.24 * t), thin === 5 ? 4 : 3, lighter);
      if (level) continue;
      // Near the rim every twig forks once more into loose ends.
      for (const lean of [-1, 1]) {
        const from = twig[3]!;
        const [dx, dz] = [from.x - x, from.z - z];
        const l = Math.hypot(dx, dz);
        const long = tree.reach * (0.13 + r() * 0.08);
        const off = lean * (0.5 + r() * 0.5);
        const tip = new Vector3(from.x + ((dx - dz * off) / l) * long, from.y + long * (0.12 + r() * 0.3), from.z + ((dz + dx * off) / l) * long);
        s.rod([from, from.clone().lerp(tip, 0.5).setY(from.y + (tip.y - from.y) * 0.3), tip], (t) => thick * (0.3 - 0.13 * t), 3, lighter);
      }
    }
  }
  s.use(steel, PAINT.metal);
  for (const t of level === 2 ? [0.55, 0.86] : [0.2, 0.42, 0.6, 0.76, 0.9]) {
    const [out, y] = canopy(tree, t);
    s.hoop(x, y, z, out, thick * (t < 0.5 ? 0.75 : 0.5), [ribs * 2, ribs, 14][level]!, [5, 3, 3][level]!);
  }

  // A second, smaller bowl inside, which is what makes the real crowns look so dense.
  if (level < 2) {
    s.use(pale, PAINT.metal);
    const inner = Math.round(ribs * 0.6);
    for (let i = 0; i < inner; i++) {
      const a = (i / inner) * Math.PI * 2;
      const lean = (i % 2 ? 1 : -1) * 0.22;
      const path = Array.from({ length: level ? 5 : 8 }, (_, k, n = level ? 4 : 7) => {
        const t = 0.12 + (k / n) * 0.88;
        const [out, y] = canopy(tree, t);
        const at = a + lean * (k / n);
        const pull = mix(0.8, 0.66, k / n);
        return new Vector3(x + Math.cos(at) * out * pull, y + 0.5 + (k / n) * 0.7, z + Math.sin(at) * out * pull);
      });
      s.rod(path, (t) => thick * (0.72 - 0.4 * t), level ? 3 : 4, lighter);
    }
    const [out, y] = canopy(tree, 0.97);
    s.hoop(x, y + 1.15, z, out * 0.67, thick * 0.5, level ? 16 : 40, level ? 3 : 4);
    if (height > 34 && height < 45) panels(s, tree);
  }
  if (height > 45) observatory(s, tree, level);
  planter(s, tree, level);
  return s.geometry();
}

/** Solar panels lying on the inner bowl of some trees. */
function panels(s: Shape, tree: Supertree): void {
  const [out, y] = canopy(tree, 0.97);
  const [r0, r1] = [out * 0.34, out * 0.64];
  const n = 14;
  s.use('#1c2740', PAINT.metal);
  for (let i = 0; i < n; i++) {
    const [a, b] = [((i + 0.07) / n) * Math.PI * 2, ((i + 0.93) / n) * Math.PI * 2];
    const p = (r: number, t: number, h: number): [number, number, number] => [tree.x + Math.cos(t) * r, y + h, tree.z + Math.sin(t) * r];
    s.quad(p(r0, a, 1), p(r0, b, 1), p(r1, b, 1.35), p(r1, a, 1.35), true);
  }
}

/** The round lookout at the top of the tallest tree: two glass floors and a roof deck. */
function observatory(s: Shape, { x, z, height }: Supertree, level: Level): void {
  const top = GROUND + height;
  const n = [48, 24, 14][level]!;
  s.use('#c9c4ba').turned(x, z, [[2.6, top - 11, 0.6], [6.4, top - 7.6, 0.75], [6.6, top - 7.3]], n);
  s.use('#5f7580', PAINT.metal).turned(x, z, [[6.3, top - 7.3], [7, top - 4.4]], n);
  s.use('#d1ccc2').turned(x, z, [[7.6, top - 4.5, 0.8], [7.7, top - 4.1], [7, top - 4.05]], n);
  s.use('#5f7580', PAINT.metal).turned(x, z, [[6.9, top - 4.1], [7.6, top - 1.2]], n);
  s.use('#d1ccc2').turned(x, z, [[8.6, top - 1.3, 0.8], [8.8, top - 0.9], [8.7, top - 0.75], [0, top - 0.75]], n);
  if (level === 2) return;
  s.use('#e0dbd0', PAINT.metal);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    s.rod([new Vector3(x + Math.cos(a) * 6.35, top - 7.3, z + Math.sin(a) * 6.35), new Vector3(x + Math.cos(a) * 7.68, top - 1.2, z + Math.sin(a) * 7.68)], 0.05, 4);
    s.rod([new Vector3(x + Math.cos(a) * 8.6, top - 0.8, z + Math.sin(a) * 8.6), new Vector3(x + Math.cos(a) * 8.6, top + 0.35, z + Math.sin(a) * 8.6)], 0.03, 3);
  }
  for (const y of [0.35, -0.1]) s.hoop(x, top + y, z, 8.6, 0.035, 48, 4);
  s.use('#8b8378').turned(x, z, [[2.4, top - 0.75], [2.4, top + 2], [3, top + 2.05], [3, top + 2.3], [0, top + 2.35]], 24);
}

/** The low stone ring round the foot, which doubles as a bench. */
function planter(s: Shape, tree: Supertree, level: Level): void {
  const r = planterRadius(tree);
  const top = GROUND + PLANTER_HEIGHT;
  const n = [56, 28, 14][level]!;
  if (!tree.lift) {
    s.use('#b7b0a3').turned(tree.x, tree.z, [[r, GROUND - 0.1, 0.8], [r, top], [r - 0.42, top], [r - 0.42, top - 0.14]], n);
    s.use('#4b3b2a').turned(tree.x, tree.z, [[r - 0.4, top - 0.13], [0, top - 0.12]], n);
    return;
  }
  // Open where the lift is.
  const half = Math.asin((LIFT.half + 0.3) / r);
  const door = Math.atan2(tree.lift[1], tree.lift[0]);
  const at = (a: number, d: number, y: number): [number, number, number] => [tree.x + Math.cos(a) * d, y, tree.z + Math.sin(a) * d];
  for (let i = 0; i < n; i++) {
    const [a, b] = [i, i + 1].map((k) => door + half + (k / n) * (Math.PI * 2 - half * 2)) as [number, number];
    s.use('#b7b0a3');
    s.quad(at(b, r, GROUND - 0.1), at(a, r, GROUND - 0.1), at(a, r, top), at(b, r, top));
    s.quad(at(a, r, top), at(a, r - 0.42, top), at(b, r - 0.42, top), at(b, r, top));
    s.use('#4b3b2a').quad(at(a, r - 0.42, top - 0.1), at(a, 1.2, top - 0.1), at(b, 1.2, top - 0.1), at(b, r - 0.42, top - 0.1));
  }
}

/** The trunk of a tree with a lift: its skin stops at a steel porch that leads to the doors. */
function doorway(s: Shape, tree: Supertree, skin: [number, number, number][], sides: number, bumps: (a: number, y: number) => number): void {
  const { x, z } = tree;
  const [ux, uz] = tree.lift!;
  const top = GROUND + LIFT.height;
  // Below the porch roof the skin leaves out the porch. Above it is whole.
  const [, y0] = skin[0]!;
  const lower: [number, number, number][] = [...skin.filter(([, y]) => y < top), [trunkRadius(tree, LIFT.height / tree.height), top + 0.2, 1]];
  const door = Math.atan2(uz, ux);
  const n = sides;
  const half = Math.asin(Math.min(0.9, (LIFT.half + 0.15) / trunkRadius(tree, LIFT.height / tree.height)));
  for (let i = 0; i + 1 < lower.length; i++) {
    for (let k = 0; k < n; k++) {
      const [a, b] = [k, k + 1].map((j) => door + half + (j / n) * (Math.PI * 2 - half * 2)) as [number, number];
      const p = (row: number, t: number): number => {
        const [r, y, shade] = lower[row]!;
        const far = r * bumps(t, y);
        return s.vertex(x + Math.cos(t) * far, y, z + Math.sin(t) * far, Math.cos(t), 0.1, Math.sin(t), 0, shade);
      };
      const [c, d, e, f] = [p(i, a), p(i + 1, a), p(i + 1, b), p(i, b)];
      s.triangle(c, d, e);
      s.triangle(c, e, f);
    }
  }
  s.turned(x, z, [lower.at(-1)!, ...skin.filter(([, y]) => y > top + 0.4)], sides, bumps);

  // The porch: two side walls, a roof, the lift doors at the back, and a lit strip above them.
  const front = planterRadius(tree) + 0.35;
  const mid = (LIFT.back + front) / 2;
  const deep = front - LIFT.back;
  s.use('#77716c', PAINT.metal);
  for (const side of [-1, 1]) {
    const off = side * (LIFT.half + 0.12);
    s.box(x + ux * mid - uz * off, z + uz * mid + ux * off, ux, uz, deep, 0.24, y0 - 0.1, top);
  }
  s.box(x + ux * (mid + 0.15), z + uz * (mid + 0.15), ux, uz, deep + 0.3, LIFT.half * 2 + 0.7, top, top + 0.28, true);
  const wall = (d: number, w0: number, w1: number, h0: number, h1: number): void => {
    const p = (w: number, h: number): [number, number, number] => [x + ux * d - uz * w, h, z + uz * d + ux * w];
    s.quad(p(w1, h0), p(w0, h0), p(w0, h1), p(w1, h1));
  };
  s.use('#8d8a86', PAINT.metal);
  wall(LIFT.back, -LIFT.half, LIFT.half, GROUND, top);
  s.use('#b9bcbd', PAINT.metal);
  for (const [a, b] of [[-1.05, -0.02], [0.02, 1.05]] as const) wall(LIFT.back + 0.04, a, b, GROUND + PAVE, GROUND + 2.35);
  s.use('#ffe2ae', PAINT.glow);
  wall(LIFT.back + 0.05, -1.05, 1.05, GROUND + 2.45, GROUND + 2.62);
}
const PAVE = 0.13;

/** Leaves on the trunk and round its foot, for the shared plant material. */
export function leavesOf(tree: Supertree, seed: number, level: 0 | 1): BufferGeometry {
  const b = new PlantBuilder();
  const r = random(seed * 17 + 3);
  const { x, z, height } = tree;
  const patches = PLANTS[tree.garden];
  const total = patches.reduce((sum, p) => sum + p.share, 0);
  const pick = (v: number): Patch => {
    let left = v * total;
    for (const p of patches) if ((left -= p.share) < 0) return p;
    return patches[0]!;
  };
  // Plants grow in patches a few metres across, as on the real panels.
  // Some patches are lush, some thin, and a few have died back to the dark panel behind.
  const seeds = Array.from({ length: 54 }, () => {
    const mood = r();
    const [full, big] = mood < 0.14 ? [0.32, 0.7] : mood < 0.4 ? [0.65, 0.8] : mood < 0.8 ? [0.9, 1] : [1, 1.45];
    return { a: r() * Math.PI * 2, h: r() * PLANTED * height, plant: pick(r()), full, big };
  });
  const nearest = (a: number, h: number): (typeof seeds)[number] => {
    let best = Infinity;
    let found = seeds[0]!;
    for (const p of seeds) {
      const d = Math.abs(a - p.a) % (Math.PI * 2);
      const far = Math.hypot(Math.min(d, Math.PI * 2 - d) * 3.2, (h - p.h) * 0.8) + r() * 0.7;
      if (far < best) [best, found] = [far, p];
    }
    return found;
  };

  const [at, out, right, up, normal] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
  const tint = new Color();
  const count = Math.round(height * trunkRadius(tree, 0.3) * (level ? 5 : 19));
  const grow = level ? 1.75 : 1;
  for (let i = 0; i < count; i++) {
    const h = ((i + r()) / count) ** 1.12 * PLANTED * height;
    const a = r() * Math.PI * 2;
    if (h < LIFT.height + 1.2 && fromDoor(tree, a) < 0.75) continue;
    const { plant, full, big } = nearest(a, h);
    if (r() > full) continue;
    out.set(Math.cos(a), 0, Math.sin(a));
    const far = trunkRadius(tree, h / height);
    const size = plant.size * grow * big * (0.65 + r() * 0.7);
    at.set(x + out.x * (far + size * 0.22), GROUND + h, z + out.z * (far + size * 0.22));
    // Leaves stick out and hang a little, each its own way.
    right.set(-out.z, 0, out.x).applyAxisAngle(out, (r() - 0.5) * 1.6);
    up.set(0, 1, 0).multiplyScalar(0.75).addScaledVector(out, 0.35 + r() * 0.55).normalize();
    up.addScaledVector(right, (r() - 0.5) * 0.8).normalize();
    right.addScaledVector(up, -right.dot(up)).normalize();
    normal.copy(out).addScaledVector(up, 0.35).normalize();
    b.card(at, right.multiplyScalar(size), up.multiplyScalar(size), plant.sprite, normal, tint.set(plant.tint), 0.7 + r() * 0.45);
  }

  // Ferns that arch out from the wall, and trailing plants that hang from it in tresses.
  const clusters = Math.round(height * (level ? 0.4 : 0.8));
  for (let i = 0; i < clusters; i++) {
    const a = r() * Math.PI * 2;
    const h = (0.12 + r() * 0.86) * PLANTED * height;
    if (h < LIFT.height + 4 && fromDoor(tree, a) < 0.9) continue;
    const hangs = i % 5 < 2;
    const tone = hangs ? (tree.garden === 'silver' ? '#b9c9bd' : '#93a766') : tree.garden === 'golden' ? '#c9c66a' : '#9dbb6c';
    const strands = hangs ? (level ? 3 : 6) : level ? 4 : 8;
    for (let k = 0; k < strands; k++) {
      const turn = a + (hangs ? (k / strands - 0.5) * 0.5 : 0);
      out.set(Math.cos(turn), 0, Math.sin(turn));
      right.set(-out.z, 0, out.x);
      const far = trunkRadius(tree, h / height) + 0.08;
      const long = hangs ? 1.6 + r() * 2.4 : 0.9 + r() * 0.7;
      // Fern fronds fan out on both sides. Trailing stems drop almost straight.
      const fan = hangs ? (r() - 0.5) * 0.25 : ((k + 0.5) / strands - 0.5) * 2.4;
      const bends = level ? 2 : 4;
      const path = Array.from({ length: bends + 1 }, (_, m) => {
        const t = m / bends;
        const away = hangs ? 0.3 * Math.sin(Math.min(1, t * 2) * Math.PI * 0.5) : Math.sin(t * 2) * 0.62 * long;
        const drop = hangs ? -long * t ** 1.3 : long * (0.55 * t - 1.15 * t * t);
        return new Vector3(x + out.x * (far + away) + right.x * fan * long * t, GROUND + h + drop, z + out.z * (far + away) + right.z * fan * long * t);
      });
      b.frond(path, hangs ? 0.2 : 0.34, hangs ? 'feather' : 'palm', tint.set(tone), 0.65 + r() * 0.45, 0.04, out.clone());
    }
  }

  // Low bushes in the planter.
  const ring = planterRadius(tree) - 0.75;
  for (let i = 0; i < (level ? 22 : 64); i++) {
    const a = (i / (level ? 22 : 64)) * Math.PI * 2 + r() * 0.1;
    if (fromDoor(tree, a) < 0.8) continue;
    const plant = pick(r());
    const size = (level ? 0.62 : 0.42) * (0.8 + r() * 0.5);
    out.set(Math.cos(a), 0, Math.sin(a));
    at.set(x + out.x * ring, GROUND + PLANTER_HEIGHT + size * 0.55, z + out.z * ring);
    right.set(-out.z, 0, out.x).multiplyScalar(size);
    up.set(out.x * 0.4, 0.9, out.z * 0.4).multiplyScalar(size);
    normal.set(out.x * 0.5, 0.85, out.z * 0.5).normalize();
    b.card(at, right, up, plant.sprite, normal, tint.set(plant.tint), 0.75 + r() * 0.35);
  }
  return withoutSway(b.geometry());
}

