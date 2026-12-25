/** Market stalls: a table of goods under a canvas roof, for lanes without cars. */
import { slimCell, smallCell, wideCell, type Cell, type Slim } from '../../src/modules/shopfronts/atlas.ts';
import { dice, type ShopSite } from './kit.ts';
import { Frame, art, cut, type Coat, type P } from './mesh.ts';

export interface Stall {
  /** Anything that is always the same for this stall. */
  key: string;
  /** The back of the stall, left to right as customers see it, in tile metres. 2 to 3.6 m apart. */
  a: P;
  b: P;
  ground: number;
  /** What it sells. Left to chance when left out. */
  wares?: Wares;
}

/** From the back of the stall to the front of its table. The roof reaches 0.35 m further. */
export const STALL_DEPTH = 1.4;
const TABLE = { back: 0.6, front: STALL_DEPTH, high: 0.82 };

/** Pictures on the table, on the panel behind and on the sign: which picture, and its left or right half. */
const WARES = {
  souvenirs: { table: slimCell('magnets'), hung: slimCell('charms'), signs: [['stall-signs-1', 0], ['stall-signs-3', 1], ['stall-signs-3', 0]] },
  scarves: { table: smallCell('cloth'), hung: slimCell('scarves'), signs: [['stall-signs-1', 1]] },
  shirts: { table: smallCell('cloth'), hung: slimCell('shirts'), signs: [['stall-signs-2', 0]] },
  fans: { table: slimCell('chopsticks'), hung: slimCell('fans'), signs: [['stall-signs-2', 1]] },
  toys: { table: slimCell('toys'), hung: slimCell('charms'), signs: [['stall-signs-3', 0], ['stall-signs-1', 0]] },
  bags: { table: smallCell('cloth'), hung: slimCell('bags'), signs: [['stall-signs-3', 0], ['stall-signs-3', 1]] },
  prints: { table: slimCell('prints'), hung: slimCell('prints'), signs: [['stall-signs-1', 0], ['stall-signs-3', 1]] },
} as const satisfies Record<string, { table: Cell; hung: Cell; signs: readonly (readonly [Slim, 0 | 1])[] }>;
export type Wares = keyof typeof WARES;
export const ALL_WARES = Object.keys(WARES) as Wares[];

const ROOFS = ['#a8322a', '#a8322a', '#2f6a55', '#2f5580', '#c08a2e', '#d8cfb8'];
const SKIRTS = ['#7a1f1a', '#2b3a4a', '#23443a', '#5a3a28', '#c9bfa8'];
const pick = <T>(list: readonly T[], t: number): T => list[Math.min(list.length - 1, Math.floor(t * list.length))]!;
const isSlim = ([, , w, h]: Cell): boolean => h > w * 2;

export function stall(site: ShopSite, { key, a, b, ground: y, wares }: Stall): void {
  const f = new Frame(site.shops, a, b);
  const close = f.on(site.goods);
  const w = f.length;
  if (w < 2 || w > 3.6) throw new Error(`A stall of ${w.toFixed(1)} m doesn't fit its pictures`);
  const roll = dice(key);
  const kind = wares ?? pick(ALL_WARES, roll(0));
  const goods = WARES[kind];
  const pole: Coat = { colour: pick(['#8a2a22', '#5b5f60', '#4a3426'], roll(1)), finish: 'gloss' };
  const [back, front] = [2.62, 2.28 + roll(2) * 0.1];
  const reach = STALL_DEPTH + 0.35;
  /** The height of the roof above a line along the stall. */
  const roof = (o: number): number => y + back + ((front - back) * (o + 0.1)) / (reach + 0.1);

  // Less sky reaches what is at the back, and what is low.
  site.shops.shade = site.goods.shade = ([, h]) => 0.72 + 0.28 * Math.min(1, Math.max(0, h - y) / 0.8);
  table(f, y, goods.table, pick(SKIRTS, roll(3)));
  // The panel behind, with goods hung all over it.
  site.shops.shade = site.goods.shade = ([, h]) => 0.92 - 0.2 * Math.min(1, Math.max(0, h - y - 1) / 1.4);
  const n = Math.round((w - 0.2) / 0.72);
  for (let i = 0; i < n; i++) {
    const [p, q] = [0.1 + ((w - 0.2) * i) / n, 0.1 + ((w - 0.2) * (i + 1)) / n];
    f.front(p, q, y + 0.75, y + 2.35, 0.05, art(cut(goods.hung, 0, i % 2 ? 0.25 : 0, 1, i % 2 ? 1 : 0.75), { finish: 'cloth' }));
  }
  f.mesh.quad(f.at(w - 0.1, 0.03, y + 0.75), f.at(0.1, 0.03, y + 0.75), f.at(0.1, 0.03, y + 2.35), f.at(w - 0.1, 0.03, y + 2.35), { colour: '#6a5a48', finish: 'cloth' });
  site.shops.shade = site.goods.shade = null;

  for (const s of [0.05, w - 0.05]) {
    f.bar(s, 0.022, 0, 0.044, y, roof(0.02), pole);
    f.bar(s, 0.022, STALL_DEPTH - 0.02, STALL_DEPTH + 0.024, y, roof(STALL_DEPTH), pole);
  }
  canopy(f, w, roof, reach, pick(ROOFS, roll(4)), roll(5));

  const [name, half] = pick<readonly [Slim, 0 | 1]>(goods.signs, roll(6));
  sign(close, w, roof(reach) - 0.3, reach + 0.03, cut(slimCell(name), half / 2, 0, half / 2 + 0.5, 1));
  onTable(close, y + TABLE.high, kind, roll);
  // Bare bulbs on a wire, and more goods on the front poles.
  for (let i = 0; i < 3; i++) {
    const [x, , z] = close.at((w * (i + 0.5)) / 3, 1.05, 0);
    close.mesh.turned(x, z, [[0, roof(1.05) - 0.31], [0.045, roof(1.05) - 0.25], [0.02, roof(1.05) - 0.16], [0, roof(1.05) - 0.03]], 6, { colour: '#f6dfa8', glow: 9 });
  }
  for (const [i, s] of [0.02, w - 0.02].entries()) {
    if (roll(7 + i) < 0.3) continue;
    const strip = art(cut(goods.hung, 0, 0, 1, 0.5), { finish: 'cloth' });
    for (const right of [true, false]) close.side(s + (right ? 0.012 : -0.012), 0.72, 1.32, y + 1.15, y + 2.1, right, strip);
  }
  // Spare stock under and behind the table.
  if (roll(9) < 0.7) {
    const s = 0.2 + roll(10) * (w - 1);
    close.box(s, s + 0.46, 0.12, 0.5, y, y + 0.36, { colour: '#a07c50' }, { back: true, face: art(cut(wideCell('cartons'), 0, 0, 0.5, 0.5)) });
  }
}

/** A picture whose long side runs along the stall instead of upwards. */
function lengthways(f: Frame, s0: number, s1: number, o0: number, o1: number, y0: number, y1: number, coat: Coat): void {
  f.mesh.quad(f.at(s1, o1, y0), f.at(s1, o0, y1), f.at(s0, o0, y1), f.at(s0, o1, y0), coat);
}

function table(f: Frame, y: number, picture: Cell, skirt: string): void {
  const [s0, s1] = [0.08, f.length - 0.08];
  // Hangs in folds, and is dirtiest at the foot.
  const cloth: Coat = art(cut(wideCell('canvas'), 0, 0.2, 1, 1), { colour: skirt, finish: 'cloth' });
  const { back, front, high } = TABLE;
  f.front(s0, s1, y + 0.03, y + high, front, cloth);
  f.side(s1, back, front, y + 0.03, y + high, true, cloth);
  f.side(s0, back, front, y + 0.03, y + high, false, cloth);
  f.mesh.quad(f.at(s1, back, y + 0.03), f.at(s0, back, y + 0.03), f.at(s0, back, y + high), f.at(s1, back, y + high), cloth);
  if (isSlim(picture)) lengthways(f, s0, s1, back, front, y + high, y + high, art(picture));
  else for (const i of [0, 1]) f.top(s0 + ((s1 - s0) * i) / 2, s0 + ((s1 - s0) * (i + 1)) / 2, back, front, y + high, art(picture, { finish: 'cloth' }));
}

/** One slope of canvas towards the lane, with a skirt on three sides. */
function canopy(f: Frame, w: number, roof: (o: number) => number, reach: number, colour: string, t: number): void {
  const [s0, s1, o0] = [-0.08, w + 0.08, -0.1];
  const canvas = (x0: number, y0: number, x1: number, y1: number): Coat => art(cut(wideCell('canvas'), x0, y0, x1, y1), { colour, finish: 'cloth' });
  const x = t * 0.3;
  const drop = 0.24;
  f.mesh.quad(f.at(s0, reach, roof(reach)), f.at(s1, reach, roof(reach)), f.at(s1, o0, roof(o0)), f.at(s0, o0, roof(o0)), canvas(x, 0, x + 0.7, 0.85));
  f.front(s0, s1, roof(reach) - drop, roof(reach), reach, canvas(x, 0.75, x + 0.7, 1));
  f.mesh.quad(f.at(s1, reach, roof(reach) - drop), f.at(s1, o0, roof(o0) - drop), f.at(s1, o0, roof(o0)), f.at(s1, reach, roof(reach)), canvas(0, 0.75, 0.5, 1));
  f.mesh.quad(f.at(s0, o0, roof(o0) - drop), f.at(s0, reach, roof(reach) - drop), f.at(s0, reach, roof(reach)), f.at(s0, o0, roof(o0)), canvas(0.5, 0.75, 1, 1));
  // Light comes through the cloth, so the underside keeps the colour.
  const under: Coat = { colour, finish: 'cloth', glow: 1 };
  f.mesh.quad(f.at(s0, o0, roof(o0) - 0.01), f.at(s1, o0, roof(o0) - 0.01), f.at(s1, reach, roof(reach) - 0.01), f.at(s0, reach, roof(reach) - 0.01), under);
  f.mesh.quad(f.at(s1, reach - 0.01, roof(reach) - drop), f.at(s0, reach - 0.01, roof(reach) - drop), f.at(s0, reach - 0.01, roof(reach)), f.at(s1, reach - 0.01, roof(reach)), under);
}

function sign(f: Frame, w: number, y: number, o: number, picture: Cell): void {
  const wide = Math.min(2.1, w * 0.8);
  const [s0, s1] = [(w - wide) / 2, (w + wide) / 2];
  const tall = wide / 6.9;
  // The picture reads from top to bottom, so its top is the sign's left end.
  f.mesh.quad(f.at(s1, o, y), f.at(s1, o, y + tall), f.at(s0, o, y + tall), f.at(s0, o, y), art(picture));
  f.mesh.quad(f.at(s1, o - 0.02, y), f.at(s0, o - 0.02, y), f.at(s0, o - 0.02, y + tall), f.at(s1, o - 0.02, y + tall), { colour: '#6a5a48' });
}

/** Things that stand up from the table, so that it isn't a flat picture. */
function onTable(f: Frame, y: number, kind: Wares, roll: (n: number) => number): void {
  const w = f.length;
  const tray: Coat = { colour: '#6b4a30' };
  if (kind === 'scarves' || kind === 'shirts' || kind === 'bags') {
    // Folded piles of different heights.
    const n = Math.floor((w - 0.3) / 0.36);
    for (let i = 0; i < n; i++) {
      const s = 0.17 + i * 0.36;
      const at = pick([0, 1, 2, 3, 4, 5, 6, 7], roll(20 + i)) / 8;
      const cell = cut(smallCell('cloth'), at + 0.01, 0, at + 0.115, 0.5);
      f.box(s, s + 0.29, 0.68, 0.98, y, y + 0.08 + roll(40 + i) * 0.2, art(cell, { colour: '#c8c0b4', finish: 'cloth' }), { top: art(cell, { finish: 'cloth' }) });
    }
    return;
  }
  // A step at the back, with small things standing on it.
  const goods = WARES[kind];
  const [s0, s1, step] = [0.16, w - 0.16, 0.22];
  f.box(s0, s1, 0.62, 0.86, y, y + step, tray, { back: true });
  lengthways(f, s0, s1, 0.62, 0.86, y + step + 0.004, y + step + 0.004, art(cut(goods.table, 0, 0, 0.4, 1)));
  if (kind === 'prints' || kind === 'fans') {
    // Cards or open fans on small stands, leaning back.
    const n = Math.floor((s1 - s0) / 0.42);
    for (let i = 0; i < n; i++) {
      const s = s0 + 0.05 + i * 0.42;
      const at = i % 3;
      const cell = kind === 'prints' ? cut(goods.hung, 0, at / 9, 0.5, (at + 1) / 9) : cut(goods.hung, at % 2 ? 0.24 : 0, at / 7, at % 2 ? 1 : 0.76, (at + 1) / 7);
      f.mesh.quad(f.at(s, 0.84, y + step), f.at(s + 0.34, 0.84, y + step), f.at(s + 0.34, 0.74, y + step + 0.25), f.at(s, 0.74, y + step + 0.25), art(cell));
    }
    return;
  }
  const shapes: { profile: P[]; colour: string }[] = [
    // A waving cat, a small drum, a paper lantern and a lion's head, as far as anyone sees from a bicycle.
    { profile: [[0.05, 0], [0.065, 0.06], [0.04, 0.11], [0.05, 0.15], [0, 0.2]], colour: '#e6ddc6' },
    { profile: [[0.07, 0], [0.085, 0.05], [0.07, 0.1], [0, 0.1]], colour: '#b5281e' },
    { profile: [[0.03, 0], [0.085, 0.07], [0.03, 0.14], [0, 0.14]], colour: '#c8321f' },
    { profile: [[0.06, 0], [0.08, 0.06], [0.05, 0.13], [0, 0.15]], colour: '#d3a02e' },
  ];
  const n = Math.floor((s1 - s0) / 0.24);
  for (let i = 0; i < n; i++) {
    const { profile, colour } = pick(shapes, roll(60 + i));
    const [x, , z] = f.at(s0 + 0.12 + i * 0.24, 0.74, 0);
    f.mesh.turned(x, z, profile.map(([r, h]): P => [r, y + step + h]), 6, { colour, finish: 'gloss' });
  }
}
