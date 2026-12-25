/**
 * The bridges over the river. The map pipeline makes the decks people ride on;
 * this draws everything else, fitted to the width and height of those decks.
 *
 * Shapes follow photos and published descriptions of each bridge. Sizes marked in
 * the comments are published; the rest are judged by eye.
 */
import { mix, paint, range, split, type P, type Paint, type Pen, type V3 } from '../../src/modules/river/pen.ts';
import { distance, type River } from './ground.ts';
import { chance, type Scene } from './scene.ts';

const GLOW = paint('#fff0cf', 'glow');
const IRON = paint('#2b3230');
const GRANITE = paint('#a39d92', 'granite', 0.42);
const DRESSED = paint('#bdb6a8', 'granite', 0.6);

/** A deck between two banks, as it is in the map. */
interface Deck {
  a: P;
  dir: P;
  length: number;
  /** Edges left and right of the line a to b. Left is negative. */
  left: number;
  right: number;
  /** Height of the deck's middle at u metres from a. */
  y(u: number): number;
  /** Where the water starts and ends. */
  shoreA: number;
  shoreB: number;
}

function measure(river: River, a: P, b: P, reach = 14): Deck {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const dir: P = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
  const spot = (u: number, v: number): P => [a[0] + dir[0] * u - dir[1] * v, a[1] + dir[1] * u + dir[0] * v];
  const edge = (side: number): number => {
    const found = range(9).map((i) => {
      const u = length * (0.3 + 0.05 * i);
      const y = river.top(...spot(u, 0)).height;
      let v = 0;
      while (v < reach) {
        const t = river.top(...spot(u, side * (v + 0.05)));
        if (!t.deck || Math.abs(t.height - y) > 0.5) break;
        v += 0.05;
      }
      return v;
    });
    return side * found.sort((p, q) => p - q)[4]!;
  };
  // Heights every metre, evened out, because the map's decks are made of short flat pieces.
  const heights = range(Math.ceil(length) + 1).map((u) => river.top(...spot(Math.min(u, length), 0)).height);
  const wet = range(Math.ceil(length * 4)).map((i) => i / 4).filter((u) => river.wet(...spot(u, 0)));
  return {
    a, dir, length, left: edge(-1), right: edge(1),
    y(u) {
      const k = Math.max(0, Math.min(heights.length - 1.001, u));
      const i = Math.floor(k);
      return mix(heights[i]!, heights[i + 1]!, k - i);
    },
    shoreA: wet[0] ?? 0, shoreB: wet.at(-1) ?? length,
  };
}

const onDeck = (pen: Pen, d: Deck, draw: () => void): void => pen.at([d.a[0], 0, d.a[1]], d.dir, draw);
const world = (d: Deck, u: number, v: number): P => [d.a[0] + d.dir[0] * u - d.dir[1] * v, d.a[1] + d.dir[1] * u + d.dir[0] * v];

/** Steel plate girder along a deck edge, hiding the raw slab. */
function girder(pen: Pen, d: Deck, v: number, out: number, p: Paint, deep = 0.85, high = 0.34): void {
  const n = split(d.length, 4);
  for (const i of range(n)) {
    const [u0, u1] = [(i / n) * d.length, ((i + 1) / n) * d.length];
    const [y0, y1] = [d.y(u0), d.y(u1)];
    const plate = (from: number, to: number, w0: number, w1: number): void => {
      const c: V3 = [(u0 + u1) / 2, (y0 + y1) / 2 + (from + to) / 2, v + out * (w0 + w1) / 2];
      const at = (u: number, y: number, h: number, w: number): V3 => [u, y + h, v + out * w];
      pen.face([at(u0, y0, from, w1), at(u1, y1, from, w1), at(u1, y1, to, w1), at(u0, y0, to, w1)], p, c);
      pen.face([at(u0, y0, from, w0), at(u1, y1, from, w0), at(u1, y1, to, w0), at(u0, y0, to, w0)], p, c);
      pen.face([at(u0, y0, to, w0), at(u1, y1, to, w0), at(u1, y1, to, w1), at(u0, y0, to, w1)], p, c);
      pen.face([at(u0, y0, from, w0), at(u1, y1, from, w0), at(u1, y1, from, w1), at(u0, y0, from, w1)], p, c);
    };
    plate(-deep, high, -0.04, 0.14);
    plate(high - 0.07, high + 0.03, -0.08, 0.26);
    plate(-deep - 0.03, -deep + 0.07, -0.08, 0.26);
  }
}

interface Rail {
  height: number;
  post: number;
  colour: Paint;
  /** What fills the gap between the rails. */
  fill: 'bars' | 'lattice' | 'rings';
}

/** A railing along the deck, from u0 to u1. Rails and posts are seen from afar, the filling only close by. */
function railing({ far, near }: Scene, d: Deck, v: number, u0: number, u1: number, { height, post, colour, fill }: Rail): void {
  const n = split(u1 - u0, post);
  const at = (i: number): number => mix(u0, u1, i / n);
  onDeck(far, d, () => {
    for (const i of range(n + 1)) {
      const y = d.y(at(i));
      far.block(at(i), v, 0.1, 0.1, y - 0.1, y + height + 0.06, colour, 'bottom');
    }
    for (const i of range(n)) {
      const [p, q] = [at(i), at(i + 1)];
      far.bar([p, d.y(p) + height, v], [q, d.y(q) + height, v], 0.12, 0.07, colour);
      far.bar([p, d.y(p) + 0.36, v], [q, d.y(q) + 0.36, v], 0.06, 0.05, colour);
    }
  });
  onDeck(near, d, () => {
    for (const i of range(n + 1)) near.ball([at(i), d.y(at(i)) + height + 0.12, v], 0.07, colour, 0.08, 6);
    for (const i of range(n)) {
      const [p, q] = [at(i), at(i + 1)];
      const low = (u: number): number => d.y(u) + 0.38;
      const top = height - 0.42;
      if (fill === 'lattice') {
        const m = split(q - p, 0.42);
        for (const k of range(m)) {
          const [e, f] = [mix(p, q, k / m), mix(p, q, (k + 1) / m)];
          near.bar([e, low(e), v], [f, low(f) + top, v], 0.02, 0.035, colour);
          near.bar([f, low(f), v], [e, low(e) + top, v], 0.02, 0.035, colour);
        }
      } else {
        const m = split(q - p, 0.17);
        for (const k of range(m - 1)) {
          const u = mix(p, q, (k + 1) / m);
          near.block(u, v, 0.022, 0.022, low(u), low(u) + top, colour, 'topbottom');
        }
        if (fill === 'rings') {
          near.bar([p, low(p) + top - 0.17, v], [q, low(q) + top - 0.17, v], 0.035, 0.03, colour);
          for (const k of range(m).filter((k) => k % 3 === 0)) {
            const u = mix(p, q, (k + 1) / m);
            const y = low(u) + top - 0.085;
            const ring = range(7).map((s): V3 => [u + Math.cos((s / 6) * Math.PI * 2) * 0.07, y + Math.sin((s / 6) * Math.PI * 2) * 0.07, v]);
            near.tube(ring, 0.011, 3, colour);
          }
        }
      }
    }
  });
}

/** A six-sided lantern, wider at the top, under a pointed cap. */
function lantern(pen: Pen, u: number, v: number, y: number, frame: Paint, k = 1): void {
  pen.turned(u, v, [[0.1 * k, y], [0.17 * k, y + 0.33 * k]], 6, GLOW);
  pen.turned(u, v, [[0.21 * k, y + 0.33 * k], [0.12 * k, y + 0.45 * k], [0.03 * k, y + 0.5 * k], [0.01, y + 0.62 * k]], 6, frame);
}

const LEAVES = ['#3f5a2c', '#4c6a33', '#35502a'].map((c) => paint(c, 'fabric'));
const PETALS = paint('#a83a6e', 'fabric');

/** Shrubs in a trough along the deck: a rough green mass from afar, leaves and flowers up close. */
function hedge({ far, near }: Scene, d: Deck, v: number, u0: number, u1: number, base: number, tall: number, flowers = false): void {
  const n = split(u1 - u0, 0.6);
  const at = (i: number): number => mix(u0, u1, i / n);
  const top = (i: number): number => d.y(at(i)) + base + tall * (0.68 + 0.34 * chance(i, v));
  onDeck(far, d, () => far.sheet(range(n + 1).map((i): V3[] => [
    [at(i), d.y(at(i)) + base, v - 0.24], [at(i), top(i) - 0.12, v - 0.27], [at(i), top(i), v],
    [at(i), top(i) - 0.14, v + 0.27], [at(i), d.y(at(i)) + base, v + 0.24],
  ]), paint('#33491f', 'fabric'), [(u0 + u1) / 2, d.y((u0 + u1) / 2) + base, v]));
  onDeck(near, d, () => {
    for (const i of range(n)) for (const k of range(16)) {
      const [a, b, c, e] = [chance(i, k, 1), chance(i, k, 2), chance(i, k, 3), chance(i, k, 4)];
      // Spread over the rounded top and sides of the mass, pointing outwards.
      const turn = mix(-0.15, 1.15, b) * Math.PI;
      const [side, up] = [Math.cos(turn), Math.sin(turn)];
      const [u, w] = [mix(at(i), at(i + 1), a), v + side * 0.25];
      const y = mix(mix(top(i), top(i + 1), a) - 0.32, mix(top(i), top(i + 1), a), Math.max(0, up));
      const s = 0.09 + 0.07 * c;
      const lean = (e - 0.5) * 0.2;
      near.face([[u - s, y - 0.03, w], [u + s, y - 0.03, w + lean * 0.3], [u + lean, y + s * (0.5 + up), w + side * s * 1.4]], flowers && c > 0.5 ? PETALS : LEAVES[k % 3]!);
    }
  });
}

/** An old cast-iron street lamp with one, three or five lanterns. */
function lamp({ far, near }: Scene, d: Deck, u: number, v: number, y: number, tall: number, globes: 1 | 3 | 5, colour: Paint): void {
  onDeck(far, d, () => {
    far.turned(u, v, [[0.17, y], [0.17, y + 0.3], [0.09, y + 0.42], [0.06, y + tall * 0.6], [0.045, y + tall]], 8, colour);
    const around = globes - 1;
    if (globes !== 1) {
      for (const i of range(around)) {
        const a = (i / around) * Math.PI * 2 + (around === 2 ? 0 : Math.PI / 4);
        const [du, dv] = [Math.cos(a) * 0.42, Math.sin(a) * 0.42];
        far.tube([[u, y + tall * 0.8, v], [u + du * 0.6, y + tall * 0.78, v + dv * 0.6], [u + du, y + tall * 0.86, v + dv]], 0.025, 4, colour);
        lantern(far, u + du, v + dv, y + tall * 0.86, colour);
      }
    }
    lantern(far, u, v, y + tall, colour, 1.25);
  });
  onDeck(near, d, () => {
    near.turned(u, v, [[0.24, y], [0.24, y + 0.1], [0.19, y + 0.14]], 8, colour);
    near.turned(u, v, [[0.05, y + tall * 0.6 - 0.05], [0.1, y + tall * 0.6], [0.05, y + tall * 0.6 + 0.05]], 8, colour);
  });
}

/** Segment of a circle rising `rise` over a span, from t = 0 to 1. */
const bow = (t: number): number => 1 - (2 * t - 1) ** 2;

/** Stops the bike along the deck, and tells nobody else. */
const stop = (scene: Scene, d: Deck, u0: number, u1: number, v: number, y0: number, y1: number): void => {
  scene.walls.push([world(d, u0, v), world(d, u1, v), y0, y1]);
};

const clearOfPaths = (river: River, at: P): boolean => river.lines.every(({ level, points }) => level !== 0 ||
  points.every((q, i) => !i || distance(at, [points[i - 1]![0], points[i - 1]![2]], [q[0], q[2]]) > 1.6));

// --- Cavenagh Bridge, 1869 ------------------------------------------------------------
// The oldest one still in its first form: 79 m long, 61 m between towers, hung from
// iron link chains and straight stays that fan out from four towers.

function cavenagh(scene: Scene): void {
  const { river, far, near } = scene;
  const d = measure(river, [150.6, 37], [181.3, 90.9]);
  const iron = paint('#b0b4ad');
  const pillar = paint('#8f887c', 'granite', 0.5);
  const pale = paint('#aaa697', 'plaster');
  const height = 7.6;
  const [uA, uB] = [d.shoreA - 1.2, d.shoreB + 1.2];
  const span = uB - uA;
  for (const [v, out] of [[d.left, -1], [d.right, 1]] as const) {
    onDeck(far, d, () => girder(far, d, v, out, iron, 0.9, 0.3));
    railing(scene, d, v + out * 0.02, 0, d.length, { height: 1.15, post: 2, colour: iron, fill: 'lattice' });
    const w = v + out * 0.62;
    for (const [u, away] of [[uA, -1], [uB, 1]] as const) {
      const y = d.y(u);
      // The anchor block stands clear of the promenade that passes the end of the bridge.
      const anchor = u + away * ([8.5, 7.5, 6.5, 5.5].find((k) => clearOfPaths(river, world(d, u + away * k, w))) ?? 4.5);
      onDeck(far, d, () => {
        // Stone footing, down to the water in front of the bank.
        far.box(u - 1.5, u + 1.5, -0.4, y + 0.5, w - 0.75, w + 0.75, GRANITE, 'bottom');
        far.box(u - 1.65, u + 1.65, y + 0.5, y + 0.68, w - 0.9, w + 0.9, DRESSED);
        // A square stone shaft, and a paler block with a niche in each face above it.
        far.box(u - 0.95, u + 0.95, y + 0.68, y + 1.35, w - 0.72, w + 0.72, pillar, 'bottom');
        far.box(u - 0.8, u + 0.8, y + 1.35, y + 5.0, w - 0.58, w + 0.58, pillar, 'bottomtop');
        far.box(u - 0.98, u + 0.98, y + 5.0, y + 5.22, w - 0.76, w + 0.76, pale);
        far.box(u - 0.68, u + 0.68, y + 5.22, y + 6.9, w - 0.5, w + 0.5, pale, 'bottomtop');
        far.box(u - 0.9, u + 0.9, y + 6.9, y + 7.1, w - 0.7, w + 0.7, pale);
        far.box(u - 0.6, u + 0.6, y + 7.1, y + 7.3, w - 0.44, w + 0.44, pale, 'bottom');
        far.turned(u, w, [[0.5, y + 7.3], [0.09, y + 7.75], [0.12, y + 7.85], [0.03, y + 7.95], [0.015, y + 8.7]], 4, pale);
        // Eight round links side by side go down behind the tower into the paving.
        const floor = d.y(anchor);
        far.box(anchor - 0.55, anchor + 0.55, floor - 0.5, floor + 0.14, w + out * 0.35 - 0.85, w + out * 0.35 + 0.85, GRANITE, 'bottom');
        for (const k of range(8)) {
          const [high, low] = [w + (k - 3.5) * 0.155, w + out * 0.35 + (k - 3.5) * 0.215];
          far.tube([[u + away * 0.5, y + height - 0.9, high], [anchor, floor + 0.1, low]], 0.05, 6, iron);
        }
      });
      onDeck(near, d, () => {
        // The niches, and bolts across the links.
        const niche: P[] = [[u - 0.3, y + 5.5], [u + 0.3, y + 5.5], ...range(7).map((i): P => [u + Math.cos((i / 6) * Math.PI) * 0.3, y + 6.3 + Math.sin((i / 6) * Math.PI) * 0.3])];
        for (const s of [-1, 1]) near.plate(niche, w + s * 0.5, w + s * 0.515, paint('#5e5b52', 'plaster'));
        for (const t of [0.15, 0.4, 0.65, 0.9]) {
          const [bu, by, bv] = [mix(u + away * 0.5, anchor, t), mix(y + height - 0.9, d.y(anchor) + 0.1, t) + 0.05, w + out * 0.35 * t];
          const half = mix(0.62, 0.84, t);
          near.bar([bu, by, bv - half], [bu, by, bv + half], 0.12, 0.12, iron);
        }
      });
      scene.walls.push([world(d, u - 1.5, w), world(d, u + 1.5, w), y - 3, y + height]);
      // The low end of the links, as far up as a rider's head.
      const reach = mix(anchor, u, 0.3);
      for (const side of [-0.75, 0.75]) scene.walls.push([world(d, anchor, w + out * 0.35 + side), world(d, reach, w + out * 0.2 + side), 2, d.y(anchor) + 2]);
      scene.walls.push([world(d, anchor + away * 0.55, w + out * 0.35 - 0.8), world(d, anchor + away * 0.55, w + out * 0.35 + 0.8), 2, d.y(anchor) + 1]);
    }
    // Straight stays in pairs, clamped together, down to the edge of the deck.
    const stays = [0.12, 0.24, 0.36, 0.49];
    for (const [end, dir] of [[uA, 1], [uB, -1]] as const) for (const t of stays) {
      const foot = end + dir * span * t;
      const from: V3 = [end, d.y(end) + height - 0.9, w];
      const to: V3 = [foot, d.y(foot) + 0.25, w];
      onDeck(far, d, () => {
        for (const k of [-0.13, 0.13]) far.bar([from[0], from[1], w + k], [to[0], to[1], w + k], 0.07, 0.13, iron);
      });
      onDeck(near, d, () => {
        const n = split(foot - end < 0 ? end - foot : foot - end, 3.4);
        for (const i of range(n)) {
          const q = (i + 1) / (n + 0.6);
          near.bar([mix(from[0], to[0], q), mix(from[1], to[1], q), w - 0.22], [mix(from[0], to[0], q), mix(from[1], to[1], q), w + 0.22], 0.17, 0.2, iron);
        }
      });
    }
    onDeck(far, d, () => {
      for (const i of range(10)) far.block(uA + ((i + 0.5) / 10) * span, v + out * 0.4, 0.2, 0.7, d.y(uA) - 0.7, d.y(uA) - 0.35, iron);
    });
  }
  // The iron beam between each pair of towers, with its name plate, crest and lantern.
  for (const u of [uA, uB]) {
    const y = d.y(u) + 5.35;
    const [l, r] = [d.left - 0.4, d.right + 0.4];
    const mid = (l + r) / 2;
    onDeck(far, d, () => far.at([u, 0, 0], [0, 1], () => {
      for (const h of [0, 0.85]) far.box(l, r, y + h, y + h + 0.13, -0.16, 0.16, iron);
      const n = split(r - l, 1.15);
      for (const i of range(n + 1)) far.block(mix(l, r, i / n), 0, 0.12, 0.2, y + 0.13, y + 0.85, iron, 'topbottom');
      far.box(mid - 0.95, mid + 0.95, y + 0.1, y + 0.88, -0.12, 0.12, iron);
      far.plate([[mid - 0.95, y + 0.98], [mid + 0.95, y + 0.98], [mid + 0.6, y + 1.3], [mid + 0.42, y + 1.62], [mid + 0.14, y + 1.75], [mid, y + 1.98], [mid - 0.14, y + 1.75], [mid - 0.42, y + 1.62], [mid - 0.6, y + 1.3]], -0.08, 0.08, iron);
      far.bar([mid, y - 0.35, 0], [mid, y, 0], 0.03, 0.03, IRON);
      lantern(far, mid, 0, y - 1.0, IRON, 1.1);
      for (const [end, s] of [[l, 1], [r, -1]] as const) far.bar([end + s * 0.1, y - 0.9, 0], [end + s * 1.1, y, 0], 0.08, 0.1, iron);
    }));
    onDeck(near, d, () => near.at([u, 0, 0], [0, 1], () => {
      for (const s of [-1, 1]) {
        near.box(mid - 0.8, mid + 0.8, y + 0.2, y + 0.78, s * 0.12, s * 0.135, paint('#34383a', 'metal'));
        // Lines of raised lettering, too small to read.
        for (const i of range(4)) near.box(mid - 0.6 + 0.06 * (i % 2), mid + 0.6 - 0.06 * (i % 2), y + 0.28 + i * 0.12, y + 0.32 + i * 0.12, s * 0.135, s * 0.145, iron);
        near.turned(mid, s * 0.09, [[0.02, y + 1.15], [0.2, y + 1.3], [0.02, y + 1.45]], 8, iron);
      }
    }));
  }
}

// --- Anderson Bridge, 1910 --------------------------------------------------------------
// Three steel arches along the deck with ribs across, and rusticated granite
// archways over the footpaths at each end.

function anderson(scene: Scene): void {
  const { river, far, near } = scene;
  const d = measure(river, [206.3, -29.1], [258.4, 12.8], 26);
  const steel = paint('#bfc3bf');
  const wide = d.right - d.left;
  // The map's walking lines run 1.5 m outside the outer arches.
  const foot = wide > 15 ? 4.8 : 0;
  const [uA, uB] = [d.shoreA + 0.5, d.shoreB - 0.5];
  const span = uB - uA;
  const panels = 18;
  const rise = 7.4;
  const chord = (t: number): number => 1.9 + (rise - 1.9) * bow(t);
  const base = (t: number): number => d.y(uA + t * span);
  const trusses = [d.left + foot, ...(foot ? [(d.left + d.right) / 2] : []), d.right - foot];

  for (const v of trusses) {
    onDeck(far, d, () => {
      const joint = (i: number): V3 => [uA + (i / panels) * span, base(i / panels) + chord(i / panels), v];
      const low = (i: number): V3 => [uA + (i / panels) * span, base(i / panels) + 0.32, v];
      const fine = panels * 2;
      far.bars(range(fine + 1).map((i): V3 => [uA + (i / fine) * span, base(i / fine) + chord(i / fine), v]), 0.62, 0.42, steel);
      far.bars(range(panels + 1).map(low), 0.5, 0.5, steel);
      for (const i of range(panels + 1)) {
        far.bar(low(i), joint(i), i % panels ? 0.3 : 0.6, i % panels ? 0.2 : 0.5, steel);
        if (i === panels) continue;
        // Pairs of flat bars cross in every panel.
        for (const [p, q, k] of [[joint(i), low(i + 1), 0.13], [low(i), joint(i + 1), -0.13]] as const) far.bar([p[0], p[1], p[2] + k], [q[0], q[1], q[2] + k], 0.05, 0.17, steel);
      }
    });
    onDeck(near, d, () => {
      // Lacing on the uprights, gusset plates and rivets.
      for (const i of range(panels + 1)) {
        const u = uA + (i / panels) * span;
        const [y0, y1] = [base(i / panels) + 0.32, base(i / panels) + chord(i / panels)];
        near.plate([[u - 0.42, y0 - 0.2], [u + 0.42, y0 - 0.2], [u + 0.3, y0 + 0.55], [u - 0.3, y0 + 0.55]], v - 0.27, v + 0.27, steel);
        near.block(u, v, 0.7, 0.66, y1 - 0.3, y1 + 0.24, steel);
        for (const s of [-1, 1]) for (const k of range(6)) near.ball([u + (k % 2 ? 0.16 : -0.16), y0 + 0.05 + (k >> 1) * 0.2, v + s * 0.275], 0.028, steel, 0.028, 4);
        const m = split(y1 - y0, 0.4);
        for (const k of range(m)) {
          const s = k % 2 ? 1 : -1;
          for (const face of [-0.11, 0.11]) near.bar([u + face, mix(y0, y1, k / m), v - s * 0.16], [u + face, mix(y0, y1, (k + 1) / m), v + s * 0.16], 0.02, 0.05, steel);
        }
      }
    });
    for (const side of [-0.6, 0.6]) stop(scene, d, uA - 0.3, uB + 0.3, v + side, d.y(uA) - 0.8, d.y(uA) + 1.3);
    for (const u of [uA - 0.3, uB + 0.3]) scene.walls.push([world(d, u, v - 0.6), world(d, u, v + 0.6), d.y(u) - 0.8, d.y(u) + 1.3]);
  }
  // Light latticed hoops spring from truss to truss where these are high enough.
  const hoops = range(panels + 1).filter((i) => i % 2 === 1 && chord(i / panels) > 4.6);
  for (const [k, v0] of trusses.slice(0, -1).entries()) {
    const v1 = trusses[k + 1]!;
    const middle = (v0 + v1) / 2;
    const half = (v1 - v0) / 2;
    const place = (i: number, a: number, r: number): V3 => [uA + (i / panels) * span, base(i / panels) + chord(i / panels) + Math.sin(a) * r * 0.8, middle - Math.cos(a) * r];
    onDeck(far, d, () => {
      for (const i of hoops) {
        const fine = 14;
        for (const r of [half, half - 0.42]) far.bars(range(fine + 1).map((j) => place(i, (j / fine) * Math.PI, r)), 0.09, 0.14, steel);
        for (const j of range(fine)) {
          const [a, b] = [(j / fine) * Math.PI, ((j + 1) / fine) * Math.PI];
          far.bar(place(i, a, j % 2 ? half : half - 0.42), place(i, b, j % 2 ? half - 0.42 : half), 0.04, 0.06, steel);
        }
      }
      for (const a of [0.3, 0.5, 0.7]) far.bars(hoops.map((i) => place(i, a * Math.PI, half - 0.2)), 0.06, 0.08, steel);
      // Asphalt between painted kerbs, with a dashed line down the middle.
      const [road, line] = [paint('#4b4c4c', 'rubber'), paint('#c9c7bf')];
      const across = (u: number, l: number, r: number, h: number): V3[] => [[u, d.y(u) + h, l], [u, d.y(u) + h, r]];
      const n = Math.ceil(span);
      const at = (j: number): number => uA + (j / n) * span;
      far.sheet(range(n + 1).map((j) => across(at(j), v0 + 0.6, v1 - 0.6, 0.02)), road, [(uA + uB) / 2, -50, middle]);
      for (const j of range(n)) {
        if (j % 6 < 2) far.sheet([across(at(j), middle - 0.06, middle + 0.06, 0.03), across(at(j + 1), middle - 0.06, middle + 0.06, 0.03)], line, [at(j), -50, middle]);
        for (const [e, s] of [[v0, 1], [v1, -1]] as const) {
          far.box(at(j), at(j + 1), d.y(at(j)) - 0.1, Math.max(d.y(at(j)), d.y(at(j + 1))) + 0.17, Math.min(e + s * 0.28, e + s * 0.6), Math.max(e + s * 0.28, e + s * 0.6), j % 2 ? line : paint('#262727'), 'bottom');
        }
      }
    });
  }
  // A tall pillar with a cluster of lanterns, at each end of the middle truss.
  if (foot) for (const u of [uA - 1.7, uB + 1.7]) {
    const [y, v] = [d.y(u), (d.left + d.right) / 2];
    const stone = paint('#cbc8bd', 'plaster');
    onDeck(far, d, () => {
      far.block(u, v, 1.7, 1.7, y - 0.4, y + 0.5, stone, 'bottom');
      far.block(u, v, 1.35, 1.35, y + 0.5, y + 1.5, stone, 'bottom');
      far.block(u, v, 0.95, 0.95, y + 1.5, y + 4.9, stone, 'topbottom');
      far.block(u, v, 1.2, 1.2, y + 4.9, y + 5.1, stone);
      far.block(u, v, 1.6, 1.6, y + 5.1, y + 5.3, stone);
      far.block(u, v, 0.8, 0.8, y + 5.3, y + 5.6, stone, 'bottom');
    });
    lamp(scene, d, u, v, y + 5.6, 1.9, 5, IRON);
    const [x, z] = world(d, u, v);
    scene.posts.push([x, z, 1.05, y - 1, y + 3]);
  }

  for (const [v, out] of [[d.left, -1], [d.right, 1]] as const) {
    onDeck(far, d, () => girder(far, d, v, out, steel, 1.0, 0.3));
    railing(scene, d, v + out * 0.04, d.shoreA, d.shoreB, { height: 1.2, post: 2.2, colour: steel, fill: 'rings' });
    if (!foot) continue;
    // Granite archway over each footpath, on a pier that stands in the water's edge.
    for (const u of [d.shoreA - 1.4, d.shoreB + 1.4]) {
      const y = d.y(u);
      const middle = v - out * foot / 2;
      const [l, r] = [middle - foot / 2 - 0.45, middle + foot / 2 + 0.45];
      const top = y + 5.8;
      onDeck(far, d, () => far.at([u, 0, 0], [0, 1], () => {
        const arch = range(13).map((i): P => [middle - Math.cos((i / 12) * Math.PI) * 1.45, y + 2.5 + Math.sin((i / 12) * Math.PI) * 1.45]);
        far.plate([[l, y - 0.05], [middle - 1.45, y - 0.05], ...arch, [middle + 1.45, y - 0.05], [r, y - 0.05], [r, top], [l, top]], -0.95, 0.95, GRANITE);
        far.box(l - 0.25, r + 0.25, top, top + 0.3, -1.2, 1.2, DRESSED);
        far.box(l - 0.1, r + 0.1, top + 0.3, top + 0.95, -1.05, 1.05, GRANITE);
        far.box(l - 0.3, r + 0.3, top + 0.95, top + 1.2, -1.25, 1.25, DRESSED);
        far.plate([[l, top + 1.2], [r, top + 1.2], [middle, top + 2.05]], -0.9, 0.9, DRESSED);
        far.box(l, r, -0.4, y - 0.05, -0.95, 0.95, GRANITE, 'bottom');
        // Fluted half columns either side of the opening.
        for (const s of [-1, 1]) for (const face of [-1, 1]) {
          const at = middle + s * 2.0;
          far.turned(at, face * 0.95, [[0.36, y], [0.36, y + 0.3], [0.29, y + 0.36], [0.25, top - 0.4], [0.35, top - 0.2], [0.35, top]], 10, DRESSED);
        }
      }));
      onDeck(near, d, () => near.at([u, 0, 0], [0, 1], () => {
        // Wedge stones round the arch, standing proud, and the red granite plaque.
        for (const i of range(11)) {
          const [a0, a1] = [((i + 0.06) / 11) * Math.PI, ((i + 0.94) / 11) * Math.PI];
          const big = i === 5 ? 2.2 : 1.97;
          near.plate([[middle - Math.cos(a0) * 1.46, y + 2.5 + Math.sin(a0) * 1.46], [middle - Math.cos(a1) * 1.46, y + 2.5 + Math.sin(a1) * 1.46], [middle - Math.cos(a1) * big, y + 2.5 + Math.sin(a1) * big], [middle - Math.cos(a0) * big, y + 2.5 + Math.sin(a0) * big]], -1.03, 1.03, DRESSED);
        }
        for (const s of [-1, 1]) near.box(middle - 0.75, middle + 0.75, top + 0.42, top + 0.84, s * 1.05, s * 1.09, paint('#6d3a33', 'metal'));
      }));
      for (const s of [-1, 1]) {
        const at = middle + s * (foot / 2 - 0.1);
        stop(scene, d, u - 1, u + 1, at - s * 0.55, y - 1, y + 4);
        stop(scene, d, u - 1, u + 1, at + s * 0.6, y - 1, y + 4);
        for (const e of [-1, 1]) scene.walls.push([world(d, u + e, at - s * 0.55), world(d, u + e, at + s * 0.6), y - 1, y + 4]);
      }
    }
  }
  for (const u of [uA + span * 0.02, uA + span * 0.5, uB - span * 0.02]) for (const v of [d.left + 0.1, d.right - 0.1]) if (foot) lamp(scene, d, u, v, d.y(u), 3.6, 1, IRON);
}

/** A lion under a palm on a round plaque, on the face at v = f * out. */
function lion(pen: Pen, y: number, f: number, out: number): void {
  const [plaque, relief] = [paint('#26292b'), paint('#64696b')];
  const disc = (r: number): P[] => range(18).map((i) => [Math.cos((i / 18) * Math.PI * 2) * r, y + 0.95 + Math.sin((i / 18) * Math.PI * 2) * r]);
  const at = (k: number): number => f * (out + k);
  pen.plate(disc(0.52), at(0), at(0.04), plaque);
  const cast = (outline: P[], k = 0.09): void => pen.plate(outline.map(([u, h]): P => [u, y + h]), at(0.04), at(k), relief);
  // The palm: a stout trunk and drooping fronds that run together at the crown.
  cast([[-0.035, 0.84], [0.045, 0.84], [0.03, 1.22], [-0.02, 1.22]], 0.075);
  for (const [lean, tip] of [[-0.4, 1.04], [-0.3, 1.24], [-0.12, 1.38], [0.12, 1.38], [0.3, 1.24], [0.4, 1.04]] as const) {
    cast([[-0.03, 1.17], [0.04, 1.17], [lean * 0.7 + 0.05, tip - 0.01 + Math.abs(lean) * 0.12], [lean, tip], [lean * 0.55 - 0.05, tip + 0.02 + Math.abs(lean) * 0.2]], 0.08);
  }
  // The lion walks to the right, with a deep chest and a full mane.
  cast([
    [-0.3, 0.84], [-0.27, 0.72], [-0.33, 0.6], [-0.32, 0.54], [-0.21, 0.54], [-0.17, 0.67], [-0.06, 0.7], [0.05, 0.67], [0.03, 0.54], [0.14, 0.54],
    [0.17, 0.68], [0.24, 0.62], [0.24, 0.54], [0.33, 0.54], [0.32, 0.7], [0.27, 0.82], [0.12, 0.89], [-0.1, 0.87], [-0.24, 0.89],
  ], 0.1);
  cast(range(12).map((i): P => [0.24 + Math.cos((i / 12) * Math.PI * 2) * 0.135, 0.87 + Math.sin((i / 12) * Math.PI * 2) * 0.15]), 0.12);
  cast([[0.27, 0.95], [0.27, 0.8], [0.37, 0.8], [0.42, 0.85], [0.39, 0.92], [0.33, 0.97]], 0.14);
  cast([[-0.28, 0.87], [-0.27, 0.81], [-0.38, 0.86], [-0.39, 1.0], [-0.33, 1.02], [-0.345, 0.91]], 0.08);
}

// --- Elgin Bridge, 1929 -------------------------------------------------------------------
// Three concrete bowstring arches, one between the roadways and one on each side,
// with cast-iron lamps and roundels of a lion under a palm.

function elgin(scene: Scene): void {
  const { river, far, near } = scene;
  const west = measure(river, [-163.3, -236.1], [-187.2, -199.2], 8);
  const east = measure(river, [-155.1, -231.1], [-178.6, -193.7], 8);
  const cream = paint('#d9d9d3', 'plaster');
  // One frame for the whole bridge: the line midway between the two roads.
  const a: P = [(west.a[0] + east.a[0]) / 2, (west.a[1] + east.a[1]) / 2];
  const l = Math.hypot(west.dir[0] + east.dir[0], west.dir[1] + east.dir[1]);
  const d: Deck = { ...west, a, dir: [(west.dir[0] + east.dir[0]) / l, (west.dir[1] + east.dir[1]) / l] };
  const across = (p: P): number => -(p[0] - a[0]) * d.dir[1] + (p[1] - a[1]) * d.dir[0];
  const mid = d.length / 2;
  const edges = [world(west, mid, west.left), world(west, mid, west.right), world(east, mid, east.left), world(east, mid, east.right)].map(across).sort((p, q) => p - q);
  const [uA, uB] = [d.shoreA + 0.2, d.shoreB - 0.2];
  const span = uB - uA;
  const rise = 5.6;
  const line = (u: number): number => d.y(u);
  const arches = [edges[0]! - 0.28, (edges[1]! + edges[2]!) / 2, edges[3]! + 0.28];
  for (const v of arches) {
    const y = (t: number): number => mix(line(uA), line(uB), t) + 0.2 + rise * bow(t);
    onDeck(far, d, () => {
      const n = 24;
      for (const i of range(n)) {
        const [t0, t1] = [i / n, (i + 1) / n];
        const thick = (t: number): number => 1.35 - 0.5 * bow(t);
        far.plate([[uA + t0 * span, y(t0) - thick(t0) / 2], [uA + t1 * span, y(t1) - thick(t1) / 2], [uA + t1 * span, y(t1) + thick(t1) / 2], [uA + t0 * span, y(t0) + thick(t0) / 2]], v - 0.42, v + 0.42, cream);
      }
      for (const i of range(9)) {
        const t = (i + 1) / 10;
        const u = uA + t * span;
        far.block(u, v, 0.34, 0.3, line(u) + 0.2, y(t) - 0.2, cream, 'topbottom');
      }
      // The beam that ties the feet of the arch together, seen as a low parapet.
      const m = 12;
      for (const i of range(m)) {
        const [u0, u1] = [uA + (i / m) * span, uA + ((i + 1) / m) * span];
        far.plate([[u0, line(u0) - 1.1], [u1, line(u1) - 1.1], [u1, line(u1) + 0.62], [u0, line(u0) + 0.62]], v - 0.36, v + 0.36, cream);
      }
      for (const [u, s] of [[uA, -1], [uB, 1]] as const) {
        far.box(u - 0.9 + s * 0.9, u + 0.9 + s * 0.9, 2, line(u) + 1.75, v - 0.62, v + 0.62, cream, 'bottom');
        far.box(u - 1.02 + s * 0.9, u + 1.02 + s * 0.9, line(u) + 1.75, line(u) + 1.92, v - 0.74, v + 0.74, cream);
      }
    });
    onDeck(near, d, () => {
      for (const [u, s] of [[uA, -1], [uB, 1]] as const) {
        // A dark iron roundel on both faces of each end block, and on the face that meets the road.
        const y0 = line(u);
        near.at([u + s * 0.9, 0, v], [1, 0], () => {
          for (const f of [-1, 1]) lion(near, y0, f, 0.62);
        });
        near.at([u + s * 0.9, 0, v], [0, 1], () => lion(near, y0, -s, 0.9));
      }
    });
    for (const [u, s] of [[uA, -1], [uB, 1]] as const) lamp(scene, d, u + s * 0.9, v, line(u) + 1.92, 3.3, 5, IRON);
    stop(scene, d, uA - 1.8, uB + 1.8, v - 0.36, line(uA) - 3, line(uA) + 3);
    stop(scene, d, uA - 1.8, uB + 1.8, v + 0.36, line(uA) - 3, line(uA) + 3);
  }
  // Beams and crossed braces from arch to arch, well above the traffic.
  onDeck(far, d, () => {
    const y = (t: number): number => mix(line(uA), line(uB), t) + 0.2 + rise * bow(t);
    const beams = [0.3, 0.4, 0.5, 0.6, 0.7];
    for (const k of [0, 1]) {
      const [v0, v1] = [arches[k]! + 0.3, arches[k + 1]! - 0.3];
      for (const [i, t] of beams.entries()) {
        const u = uA + t * span;
        far.box(u - 0.17, u + 0.17, y(t) - 0.25, y(t) + 0.15, v0, v1, cream, 'ends');
        const next = beams[i + 1];
        if (next === undefined) continue;
        const n = uA + next * span;
        far.bar([u, y(t) - 0.05, v0], [n, y(next) - 0.05, v1], 0.2, 0.2, cream);
        far.bar([u, y(t) - 0.05, v1], [n, y(next) - 0.05, v0], 0.2, 0.2, cream);
      }
    }
  });
  // The footways outside the arches have their own decks and slope.
  for (const [p, q] of [[[-161.5, -244.6], [-193.6, -195.4]], [[-150.7, -230.2], [-177, -186.5]]] as [P, P][]) {
    const f = measure(river, p, q, 4);
    const out = across(world(f, f.length / 2, 0)) < 0 ? -1 : 1;
    const v = out < 0 ? f.left : f.right;
    onDeck(far, f, () => girder(far, f, v, out, cream, 0.95, 0.3));
    railing(scene, f, v + out * 0.05, 0, f.length, { height: 1.15, post: 1.9, colour: cream, fill: 'bars' });
  }
}

// --- Coleman Bridge, 1990 -------------------------------------------------------------------
// Two road bridges side by side, built with arches, lamps and iron railings that
// recall the bridge of 1886.

function coleman(scene: Scene): void {
  const { river, far } = scene;
  const cream = paint('#aea99c', 'plaster');
  const trim = paint('#b9b4a7', 'plaster');
  const rail = paint('#5f6c69');
  const spans: [P, P][] = [[[-315.9, -306.9], [-357.6, -253.3]], [[-290.3, -309.8], [-327.1, -263]]];
  for (const [p, q] of spans) {
    const d = measure(river, p, q, 9);
    const [uA, uB] = [d.shoreA - 0.4, d.shoreB + 0.4];
    const span = uB - uA;
    const pier = 1.5;
    const bay = (span - 2 * pier) / 3;
    for (const [v, out] of [[d.left, -1], [d.right, 1]] as const) {
      onDeck(far, d, () => {
        for (const k of range(3)) {
          const [u0, u1] = [uA + k * (bay + pier), uA + k * (bay + pier) + bay];
          const crown = Math.min(d.y(u0), d.y(u1), d.y((u0 + u1) / 2)) - 0.95;
          const foot = Math.min(1.7, crown - 0.8);
          const arch = range(17).map((i): P => [mix(u0, u1, i / 16), foot + (crown - foot) * Math.sqrt(bow(i / 16))]);
          const top = range(9).map((i): P => { const u = mix(u1, u0, i / 8); return [u, d.y(u) + 0.36]; });
          far.plate([...arch, ...top], v + out * 0.02, v + out * 0.4, cream);
          // The ring of the arch, a little proud.
          for (const i of range(16)) far.bar([arch[i]![0], arch[i]![1] + 0.16, v + out * 0.45], [arch[i + 1]![0], arch[i + 1]![1] + 0.16, v + out * 0.45], 0.1, 0.34, trim);
          if (out < 0) far.sheet(arch.map(([u, y]) => [[u, y, d.left - 0.4], [u, y, d.right + 0.4]] as V3[]), cream, [(u0 + u1) / 2, crown + 40, 0]);
        }
        for (const k of range(4)) {
          const u = uA - pier / 2 + k * (bay + pier);
          const w = v + out * 0.35;
          const top = d.y(u) + 1.25;
          // Eight-sided piers, as on the old bridge.
          far.turned(u, w, [[1.12, 0], [1.12, 1.6], [0.9, 1.75], [0.78, 1.8], [0.72, top - 0.3], [0.9, top - 0.2], [0.9, top], [0.05, top + 0.02]], 8, trim);
          if (out < 0 && k > 0 && k < 3) far.box(u - pier / 2, u + pier / 2, -0.5, d.y(u) - 0.7, d.left - 0.3, d.right + 0.3, cream, 'bottomtop');
        }
        const n = 14;
        for (const i of range(n)) {
          const [u0, u1] = [uA + (i / n) * span, uA + ((i + 1) / n) * span];
          far.bar([u0, d.y(u0) + 0.38, v + out * 0.24], [u1, d.y(u1) + 0.38, v + out * 0.24], 0.62, 0.14, trim);
        }
      });
      for (const k of range(4)) {
        const u = uA - pier / 2 + k * (bay + pier);
        lamp(scene, d, u, v + out * 0.35, d.y(u) + 1.25, 3.4, 5, IRON);
      }
      for (const k of range(3)) {
        const u = uA + k * (bay + pier);
        railing(scene, d, v + out * 0.2, u, u + bay, { height: 1.2, post: 1.8, colour: rail, fill: 'lattice' });
        // Troughs of bougainvillea along the outer face.
        onDeck(far, d, () => far.bars([u + 0.3, u + bay / 2, u + bay - 0.3].map((q): V3 => [q, d.y(q) + 0.5, v + out * 0.62]), 0.36, 0.5, trim));
        hedge(scene, d, v + out * 0.62, u + 0.3, u + bay - 0.3, 0.62, 0.5, true);
      }
      // On land the approaches carry on with plain railings.
      if (uA > 2.5) railing(scene, d, v + out * 0.1, 0, uA - pier - 0.4, { height: 1.15, post: 1.8, colour: rail, fill: 'bars' });
      if (d.length - uB > 2.5) railing(scene, d, v + out * 0.1, uB + pier + 0.4, d.length, { height: 1.15, post: 1.8, colour: rail, fill: 'bars' });
    }
  }
  // The narrow foot and cycle decks alongside.
  for (const [p, q] of [[[-328.7, -317.3], [-357.4, -276.5]], [[-286.7, -297.6], [-308.9, -270.1]]] as [P, P][]) {
    const f = measure(river, p, q, 4);
    for (const [v, out] of [[f.left, -1], [f.right, 1]] as const) {
      // The road beside it has a parapet of its own.
      const beside = river.top(...world(f, f.length / 2, v + out * 0.6));
      if (beside.deck && Math.abs(beside.height - f.y(f.length / 2)) < 1.5) continue;
      onDeck(far, f, () => girder(far, f, v, out, cream, 0.75, 0.25));
      railing(scene, f, v + out * 0.05, 0, f.length, { height: 1.15, post: 1.9, colour: rail, fill: 'bars' });
    }
  }
}

// --- Read Bridge, 1889 ------------------------------------------------------------------------
// Low and level, with a solid wall and a hedge on one side and an open one on the other.

function read(scene: Scene): void {
  const { river, far } = scene;
  const d = measure(river, [-638.9, -255.7], [-641.7, -196.2]);
  const cream = paint('#d0c8ac', 'plaster');
  const stone = paint('#a8a396', 'plaster');
  const [uA, uB] = [d.shoreA, d.shoreB];
  const span = uB - uA;
  const n = split(d.length, 2.4);
  const at = (i: number): number => (i / n) * d.length;
  for (const [v, out] of [[d.left, -1], [d.right, 1]] as const) {
    onDeck(far, d, () => {
      girder(far, d, v, out, cream, 1.0, 0.32);
      for (const i of range(n)) {
        const [p, q] = [at(i), at(i + 1)];
        const wall = (y0: number, y1: number, w0: number, w1: number): void =>
          far.plate([[p, d.y(p) + y0], [q, d.y(q) + y0], [q, d.y(q) + y1], [p, d.y(p) + y1]], v + out * w0, v + out * w1, cream);
        // Solid on one side. Upright slabs with gaps on the other.
        if (out < 0) wall(0.3, 1.02, 0, 0.14);
        else for (const k of range(9)) {
          const u = mix(p, q, (k + 0.5) / 9);
          far.block(u, v + 0.07, 0.13, 0.1, d.y(u) + 0.3, d.y(u) + 1.0, cream, 'topbottom');
        }
        wall(1.0, 1.12, -0.05, 0.19);
      }
      for (const i of range(n + 1)) if (i % 4 === 0) far.block(at(i), v + out * 0.07, 0.34, 0.3, d.y(at(i)) - 0.2, d.y(at(i)) + 1.2, cream, 'bottom');
    });
    if (out < 0) {
      onDeck(far, d, () => far.bars(range(n + 1).map((i): V3 => [at(i), d.y(at(i)) + 0.55, v - 0.42]), 0.5, 0.5, cream));
      hedge(scene, d, v - 0.42, 0.2, d.length - 0.2, 0.75, 0.85);
    }
  }
  onDeck(far, d, () => {
    // Two short piers with rounded ends.
    for (const t of [1 / 3, 2 / 3]) {
      const u = uA + t * span;
      const y = d.y(u) - 0.95;
      const [l, r] = [d.left + 0.7, d.right - 0.7];
      far.box(u - 0.55, u + 0.55, -0.4, y, l, r, stone, 'bottomtop');
      for (const v of [l, r]) far.turned(u, v, [[0.55, -0.4], [0.55, y]], 12, stone);
      far.box(u - 0.8, u + 0.8, y - 0.35, y + 0.2, l - 0.6, r + 0.6, stone);
    }
  });
}

// --- Ord Bridge, 1886 ---------------------------------------------------------------------------
// Two lattice girders that stand above the deck and serve as its parapets.

function ord(scene: Scene): void {
  const { river, far, near } = scene;
  const d = measure(river, [-768.2, -400.8], [-746.4, -438]);
  const green = paint('#6f8b78');
  for (const [v, out] of [[d.left, -1], [d.right, 1]] as const) {
    const w = v + out * 0.18;
    const n = split(d.length, 1.55);
    const at = (i: number): number => (i / n) * d.length;
    const [low, high] = [-0.55, 1.45];
    onDeck(far, d, () => {
      far.bars(range(n + 1).map((i): V3 => [at(i), d.y(at(i)) + low, w]), 0.42, 0.16, green);
      far.bars(range(n + 1).map((i): V3 => [at(i), d.y(at(i)) + high, w]), 0.42, 0.14, green);
      for (const i of range(n + 1)) if (i % 3 === 0) far.block(at(i), w, 0.16, 0.36, d.y(at(i)) + low, d.y(at(i)) + high, green);
      for (const i of range(n)) {
        const [p, q] = [at(i), at(i + 1)];
        far.bar([p, d.y(p) + low, w - 0.05], [q, d.y(q) + high, w - 0.05], 0.03, 0.12, green);
        far.bar([q, d.y(q) + low, w + 0.05], [p, d.y(p) + high, w + 0.05], 0.03, 0.12, green);
      }
      for (const u of [0.2, d.length - 0.2]) far.block(u, w, 1.0, 1.0, 1.5, d.y(u) + 1.85, DRESSED, 'bottom');
    });
    onDeck(near, d, () => {
      for (const i of range(n)) {
        const [p, q] = [at(i), at(i + 1)];
        const half = (p + q) / 2;
        near.bar([half, d.y(half) + low, w - 0.05], [q, (d.y(q) * 2 + low + high) / 2, w - 0.05], 0.025, 0.08, green);
        near.ball([half, d.y(half) + (low + high) / 2, w - 0.08], 0.05, green, 0.05, 6);
        near.ball([half, d.y(half) + (low + high) / 2, w + 0.08], 0.05, green, 0.05, 6);
      }
    });
    for (const u of [0.2, d.length - 0.2]) lamp(scene, d, u, w, d.y(u) + 1.85, 2.6, 1, IRON);
  }
}

export function bridges(scene: Scene): void {
  for (const build of [cavenagh, anderson, elgin, coleman, read, ord]) build(scene);
}
