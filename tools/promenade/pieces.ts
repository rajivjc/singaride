/** The things that repeat along the promenade. Each is drawn in the pen's frame: u along the shore, y up, v towards the water. */
import { mix, paint, range, split, type P, type Paint, type Pen, type V3 } from '../../src/modules/river/pen.ts';

export const GRANITE = paint('#b3ab9c', 'granite', 0.6);
export const PALE = paint('#b2ada1', 'plaster');
export const CONCRETE = paint('#a39f95', 'plaster');
export const DARK = paint('#5c5a56', 'granite', 0.5);
/** The wall behind the piles, in the shade of the deck, and its foot. */
export const UNDER = paint('#6b665b', 'granite', 0.48);
export const WET = paint('#5a5e4a', 'plaster');
export const SHADE = paint('#55544b', 'plaster');
/** Clifford Pier's white posts, and its stairs: cement, worn, and green where the bay reaches. */
export const LIME = paint('#d6d6cd');
const CEMENT = paint('#9a958a', 'plaster');
const WORN = paint('#a6a194', 'plaster');
const WEED = paint('#5b604b', 'plaster');
export const PILE = paint('#857a68', 'plaster');
export const STEEL = paint('#a3a8a8', 'metal');
export const POST = paint('#8b9192');
export const GREY = paint('#5a5f61');
export const WHITE = paint('#cfccc3');
export const TEAK = paint('#8a6a4c', 'timber', 0.1);
export const GLOW = paint('#ffd08a', 'glow');

/** The same place always gives the same number, 0 to 1. */
export const chance = (x: number, z: number, n = 0): number => {
  const s = Math.sin(x * 12.9898 + z * 78.233 + n * 37.719) * 43758.5453;
  return s - Math.floor(s);
};

/** The inside of a bush, in shade, and how a flowering one looks from far off. */
const HEART = paint('#2c4020', 'fabric');
const BLOOM = paint('#5e3140', 'fabric');

export interface Bush { model: 'promenade-shrub' | 'promenade-bougainvillea'; at: V3; yaw: number; scale: number }

/**
 * A row of bushes. Near the rider they are plants from the trees module, listed in `out`. The lumps
 * drawn here fill their insides, and stand in for them from further off.
 */
export function bushes(far: Pen, out: Bush[], [u0, u1]: P, v: number, wide: number, y: number, flowers: number): void {
  const n = split(u1 - u0, wide * 0.62);
  const step = (u1 - u0) / n;
  for (const i of range(n)) {
    const u = u0 + (i + 0.5) * step;
    const [x, up, z] = far.place([u, y, v]);
    const luck = (k: number): number => chance(x, z, k);
    const blooms = luck(1) < flowers;
    const scale = (wide / 1.8) * (0.88 + 0.3 * luck(2));
    out.push({ model: blooms ? 'promenade-bougainvillea' : 'promenade-shrub', at: [x, up - 0.05, z], yaw: luck(3) * Math.PI * 2, scale });
    const turn = luck(4) * 6;
    const ring = (r: number, h: number): V3[] => range(6).map((k) => {
      const a = ((k % 5) / 5) * Math.PI * 2 + turn;
      return [u + Math.cos(a) * step * 0.62 * r, y + h * scale, v + Math.sin(a) * wide * 0.34 * r];
    });
    far.sheet([ring(0.8, -0.05), ring(1, 0.35), ring(0.6, 0.68), ring(0, 0.76)], blooms ? BLOOM : HEART, [u, y + 0.2, v]);
  }
}

/** A rail post, with the way along the shore as u. Bayfront's lean a little over the water. */
export function railPost(pen: Pen, y: number, high: number, lean: number, p: Paint = POST): void {
  pen.face([[-0.035, y, -0.05], [-0.035, y, 0.05], [-0.035, y + high, 0.03 + lean], [-0.035, y + high, -0.03 + lean]], p, [0, y + high / 2, lean / 2]);
  pen.face([[0.035, y, -0.05], [0.035, y, 0.05], [0.035, y + high, 0.03 + lean], [0.035, y + high, -0.03 + lean]], p, [0, y + high / 2, lean / 2]);
  pen.face([[-0.035, y, -0.05], [0.035, y, -0.05], [0.035, y + high, -0.03 + lean], [-0.035, y + high, -0.03 + lean]], p, [0, y + high / 2, lean / 2]);
  pen.face([[-0.035, y, 0.05], [0.035, y, 0.05], [0.035, y + high, 0.03 + lean], [-0.035, y + high, 0.03 + lean]], p, [0, y + high / 2, lean / 2]);
}

/** A knee-high light at the foot of the railing. */
export function footLight(far: Pen, near: Pen, y: number): void {
  far.block(0, 0, 0.13, 0.11, y, y + 0.52, GREY, 'bottom');
  near.face([[-0.05, y + 0.3, -0.058], [0.05, y + 0.3, -0.058], [0.05, y + 0.45, -0.058], [-0.05, y + 0.45, -0.058]], GLOW, [0, y + 0.4, 0]);
}

/** A slim column with a light on a short arm, over the walk. */
export function lamp(far: Pen, near: Pen, y: number, tall = 5.2): void {
  far.turned(0, 0, [[0.1, y], [0.1, y + 0.25], [0.065, y + 0.3], [0.05, y + tall]], 7, GREY);
  far.box(-0.08, 0.08, y + tall - 0.04, y + tall + 0.05, -1.25, 0.12, GREY);
  far.face([[-0.06, y + tall - 0.045, -1.2], [0.06, y + tall - 0.045, -1.2], [0.06, y + tall - 0.045, -0.55], [-0.06, y + tall - 0.045, -0.55]], GLOW, [0, y + tall, -0.8]);
  near.block(0, 0, 0.34, 0.34, y, y + 0.03, GREY, 'bottom');
}

/** A bench with a back, facing the water. */
export function bench(far: Pen, near: Pen, y: number, long = 1.9): void {
  for (const u of [-long / 2 + 0.2, long / 2 - 0.2]) {
    far.block(u, 0, 0.09, 0.46, y, y + 0.4, GREY, 'bottom');
    near.bar([u, y + 0.4, -0.22], [u, y + 0.86, -0.32], 0.05, 0.05, GREY);
  }
  for (const k of range(4)) far.box(-long / 2, long / 2, y + 0.4, y + 0.44, -0.24 + k * 0.125, -0.135 + k * 0.125, TEAK);
  for (const k of range(3)) near.bar([-long / 2, y + 0.56 + k * 0.13, -0.245 - k * 0.028], [long / 2, y + 0.56 + k * 0.13, -0.245 - k * 0.028], 0.03, 0.1, TEAK, true);
}

/** A planter with a seat of slats along its water side. v runs from -deep to 0. */
export function planter(far: Pen, near: Pen, plants: Bush[], y: number, long: number, deep: number, flowers: number): void {
  const [a, b] = [-long / 2, long / 2];
  far.box(a, b, y, y + 0.44, -0.55, 0, PALE, 'bottom');
  far.box(a, b, y, y + 0.85, -deep, -0.55, DARK, 'bottom');
  far.box(a + 0.14, b - 0.14, y + 0.8, y + 0.86, -deep + 0.14, -0.69, paint('#3a2f25', 'rubber'), 'bottom');
  for (const k of range(4)) near.box(a + 0.1, b - 0.1, y + 0.44, y + 0.475, -0.51 + k * 0.12, -0.41 + k * 0.12, TEAK, 'bottom');
  // A shadow gap along the ground, with a strip of light in it.
  near.face([[a + 0.05, y + 0.02, 0.006], [b - 0.05, y + 0.02, 0.006], [b - 0.05, y + 0.09, 0.006], [a + 0.05, y + 0.09, 0.006]], SHADE, [0, y, -1]);
  bushes(far, plants, [a + 0.35, b - 0.35], (-deep - 0.55) / 2, 1.35, y + 0.84, flowers);
}

/** An open white frame with a slatted roof, over seats. */
export function pergola(far: Pen, near: Pen, y: number, long: number, deep: number): void {
  const [a, b] = [-long / 2, long / 2];
  const n = split(long, 3.4);
  for (const i of range(n + 1)) {
    const u = mix(a + 0.1, b - 0.1, i / n);
    for (const v of [-deep + 0.1, -0.1]) far.block(u, v, 0.16, 0.16, y, y + 3, WHITE, 'bottom');
    far.box(u - 0.08, u + 0.08, y + 2.86, y + 3.1, -deep, 0, WHITE);
  }
  for (const v of [-deep + 0.1, -0.1]) far.box(a, b, y + 2.92, y + 3.14, v - 0.08, v + 0.08, WHITE);
  const slats = split(long, 0.42);
  for (const i of range(slats)) near.box(mix(a, b, (i + 0.3) / slats), mix(a, b, (i + 0.55) / slats), y + 3.1, y + 3.2, -deep - 0.25, 0.25, WHITE);
  far.box(a + 0.6, b - 0.6, y, y + 0.44, -deep / 2 - 0.35, -deep / 2 + 0.35, PALE, 'bottom');
  for (const k of range(5)) near.box(a + 0.65, b - 0.65, y + 0.44, y + 0.475, -deep / 2 - 0.31 + k * 0.13, -deep / 2 - 0.2 + k * 0.13, TEAK, 'bottom');
}

/** A trough of flowers hung on the water side of the railing. */
export function trough(far: Pen, plants: Bush[], y: number, long: number, paintwork: Paint = PALE): void {
  far.box(-long / 2, long / 2, y - 0.5, y + 0.06, 0.14, 0.72, paintwork);
  bushes(far, plants, [-long / 2 + 0.2, long / 2 - 0.2], 0.46, 1.05, y + 0.02, 0.75);
}

/** White posts and crosses under Clifford Pier, from `u0` to `u1` along the edge. */
export function crosses(far: Pen, [u0, u1]: P, top: number): void {
  const n = split(u1 - u0, 4.2);
  const at = (i: number): number => mix(u0, u1, i / n);
  far.box(u0, u1, top - 0.3, top, 0.2, 0.42, LIME, 'top');
  for (const i of range(n + 1)) far.block(at(i), 0.3, 0.34, 0.34, -0.4, top - 0.3, LIME, 'top bottom');
  for (const i of range(n)) {
    far.bar([at(i) + 0.17, 0.75, 0.27], [at(i + 1) - 0.17, top - 0.34, 0.27], 0.1, 0.2, LIME);
    far.bar([at(i) + 0.17, top - 0.34, 0.37], [at(i + 1) - 0.17, 0.75, 0.37], 0.1, 0.2, LIME);
  }
}

/** Half the length of the landing, and how far the stairs stand out from the edge. */
export const LANDING = 1.25;
const [INNER, OUTER] = [0.55, 2.05];
const [RISE, TREAD] = [0.175, 0.3];

/**
 * Landing stairs: a small platform level with the deck, and a flight down to the water on
 * each side of it, along the edge. A chain hangs across the way in.
 */
export function stairs(far: Pen, near: Pen, y: number): void {
  far.box(-LANDING, LANDING, y - 0.3, y, 0, OUTER, CEMENT);
  for (const u of [-LANDING + 0.2, LANDING - 0.2]) far.block(u, OUTER - 0.25, 0.3, 0.3, -0.4, y - 0.3, CEMENT, 'top bottom');
  const n = 16;
  for (const side of [-1, 1]) {
    const u = (i: number): number => side * (LANDING + i * TREAD);
    const h = (i: number): number => y - i * RISE;
    for (const i of range(n)) {
      const skin = h(i + 1) < 1.35 ? WEED : i % 2 ? CEMENT : WORN;
      const [a, b] = [Math.min(u(i), u(i + 1)), Math.max(u(i), u(i + 1))];
      const top = h(i + 1);
      const inside: V3 = [(a + b) / 2, top - 0.2, (INNER + OUTER) / 2];
      far.face([[a, top, INNER], [b, top, INNER], [b, top, OUTER], [a, top, OUTER]], skin, inside);
      far.face([[u(i), top, INNER], [u(i), top, OUTER], [u(i), h(i), OUTER], [u(i), h(i), INNER]], skin, [u(i + 1), top, (INNER + OUTER) / 2]);
      // The sides follow the steps on top and slope below.
      for (const v of [INNER, OUTER]) far.face([[u(i), top, v], [u(i + 1), top, v], [u(i + 1), h(i + 1) - 0.38, v], [u(i), h(i) - 0.38, v]], skin, inside);
      // A worn edge on each step.
      const lip = u(i + 1) - side * 0.05;
      if (skin !== WEED) near.face([[lip, top + 0.004, INNER], [u(i + 1), top + 0.004, INNER], [u(i + 1), top + 0.004, OUTER], [lip, top + 0.004, OUTER]], LIME, inside);
    }
    far.face([[u(0), h(0) - 0.38, INNER], [u(n), h(n) - 0.38, INNER], [u(n), h(n) - 0.38, OUTER], [u(0), h(0) - 0.38, OUTER]], CEMENT, [0, y + 3, 1]);
    // Handrail on the water side, down to the last dry step.
    const dry = 11;
    const v = OUTER - 0.08;
    for (const up of [0.5, 0.95]) (up > 0.9 ? far : near).bar([u(0), h(0) + up, v], [u(dry), h(dry) + up, v], 0.045, 0.045, LIME);
    for (let i = 0; i <= dry; i += 3) far.block(u(i) + side * 0.12, v, 0.05, 0.05, h(i + 1), h(i) + 0.93, LIME, 'top bottom');
    // A pile halfway down.
    far.block(u(8), OUTER - 0.4, 0.28, 0.28, -0.4, h(8) - 0.3, CEMENT, 'top bottom');
    for (const post of [side * LANDING * 0.96]) far.turned(post, -0.12, [[0.075, y], [0.06, y + 0.08], [0.05, y + 1.02], [0.075, y + 1.06], [0, y + 1.12]], 7, LIME);
  }
  for (const up of [0.5, 0.95]) {
    far.bar([-LANDING, y + up, OUTER - 0.08], [LANDING, y + up, OUTER - 0.08], 0.045, 0.045, LIME);
    const link = (t: number): V3 => [mix(-LANDING, LANDING, t) * 0.96, y + up - 0.17 * (1 - (2 * t - 1) ** 2), -0.12];
    far.tube(range(9).map((i) => link(i / 8)), 0.022, 5, LIME);
  }
}
