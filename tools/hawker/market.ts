/** Wet market stalls: tiled counters back to back, with the seller between them. */
import type { Place } from '../buildings/chinese.ts';
import type { V3 } from '../buildings/mesh.ts';
import { circle } from '../buildings/shape.ts';
import { smallCell, type Small } from '../../src/modules/shopfronts/atlas.ts';
import { lettering } from '../hdb/kit.ts';
import { dice } from '../shopfronts/kit.ts';
import { Frame, art, cut } from '../shopfronts/mesh.ts';
import { small } from './small.ts';
import { DARK, LAMP, STEEL, TILED, fixture, plain, take, type Hall } from './hall.ts';

/** Width of a stall, depth of its counter, and the middle of the row to the front of it. */
export const MARKET = { wide: 2.9, counter: 0.98, half: 1.62, high: 0.8 } as const;
type Kind = 'fish' | 'greens' | 'fruit' | 'meat' | 'eggs' | 'dry' | 'flowers' | 'shut';
const KINDS: readonly Kind[] = ['fish', 'greens', 'greens', 'fruit', 'shut', 'meat', 'dry', 'greens', 'fish', 'shut', 'eggs', 'fruit', 'flowers', 'meat', 'shut', 'greens'];
const SIGNS: Record<Exclude<Kind, 'shut'>, readonly [words: string, colour: string]> = {
  fish: ['FRESH FISH', '#2b5a8a'], greens: ['VEGETABLES', '#2f6f4a'], fruit: ['FRUITS', '#b5562a'], meat: ['MEAT', '#8f2f2a'],
  eggs: ['EGGS & TOFU', '#a8742a'], dry: ['DRIED GOODS', '#6b4a34'], flowers: ['FLOWERS', '#8a3f66'],
};
const pick = <T>(list: readonly T[], t: number): T => list[Math.min(list.length - 1, Math.floor(t * list.length))]!;

/** `face` is the middle of the row on the floor, and looks out over the counter. */
function stand(hall: Hall, face: Place, n: number, wide: number): void {
  const { site } = hall;
  const { mesh, details } = site;
  const roll = dice(`${hall.key}/market${n}`);
  const kind = KINDS[(n * 7 + Math.floor(n / 16) * 3) % KINDS.length]!;
  const { counter, half: front, high } = MARKET;
  const back = front - counter;
  const half = wide / 2;
  const y = face.y;
  face.box(mesh, 0, front - counter / 2, wide - 0.05, counter, 0, high, TILED, STEEL, false);
  const near = new Frame(site.goods, face.p(-half, 0), face.p(half, 0));
  // Plain white tiles with a coloured band, and here and there a patterned front.
  if (n % 3) face.patch(details, -half + 0.03, half - 0.03, high - 0.22, high - 0.1, front + 0.012, plain(n % 3 === 1 ? '#3f7f9a' : '#4b8a6a'));
  else for (let i = 0; i < 4; i++) near.front(0.05 + (i * (wide - 0.1)) / 4, 0.05 + ((i + 1) * (wide - 0.1)) / 4, y + 0.08, y + high - 0.08, front + 0.012, art(smallCell(n % 2 ? 'tiles-blue' : 'tiles-green')));
  if (kind === 'shut') {
    // Sold out for the day: washed down, with the crates turned over on top.
    for (const [k, u] of [-0.7, 0.35].entries()) if (roll(k) < 0.7) face.box(details, u, front - 0.5, 0.62, 0.42, high, high + 0.3 + roll(k + 3) * 0.3, plain(pick(['#3f6f9a', '#a8432f', '#4b8060'], roll(k + 6))), undefined, false);
    return;
  }

  // The board hangs from a rail over the front edge.
  const [words, colour] = SIGNS[kind];
  face.box(details, 0, front - 0.18, wide - 0.5, 0.05, 2.35, 2.72, plain(colour), plain(colour), true);
  const [x, z] = face.p(0, front - 0.14);
  lettering(details, words, x, z, { nx: -face.uz, nz: face.ux }, y + 2.41, 0.25, { ...plain(colour), accent: 'white' });

  /** A crate leaning towards the customer, showing a picture of what is in it. */
  const crate = (s0: number, s1: number, o0: number, o1: number, h: number, picture: Small, tint = '#ffffff'): void => {
    near.top(s0, s1, o0, o1, y + h + 0.16, art(smallCell(picture), { colour: tint }), 0.12);
    near.front(s0, s1, y + h - 0.02, y + h + 0.05, o1, art(cut(smallCell('timber'), 0, 0, 1, 0.3)));
  };
  small(site.goods, (goods) => {
    if (kind === 'greens' || kind === 'fruit' || kind === 'flowers') {
      const pictures: readonly Small[] = kind === 'greens' ? ['greens', 'chilli', 'herbs', 'greens'] : kind === 'fruit' ? ['fruit'] : ['flowers'];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) {
        const w = (wide - 0.2) / 3;
        crate(0.1 + i * w, 0.06 + (i + 1) * w, back + 0.06 + j * 0.46, back + 0.48 + j * 0.46, high + 0.16 - j * 0.12, pick(pictures, roll(10 + i * 2 + j)), pick(['#ffffff', '#fff0d8', '#eaffea'], roll(20 + i * 2 + j)));
      }
      // More crates on the floor in front, and bags on hooks.
      if (roll(8) < 0.5) {
        face.box(goods, -half + 0.575, front + 0.25, 0.75, 0.4, 0, 0.2, plain('#8a6844'), undefined, false);
        crate(0.2, 0.95, front + 0.05, front + 0.45, 0.2, pictures[0]!);
      }
      if (kind === 'greens') for (let i = 0; i < 3; i++) face.box(goods, -half + 0.4 + i * 0.16, front - 0.22, 0.12, 0.04, 1.86, 2.3, plain(pick(['#b8322a', '#cfd3cf', '#3f7f9a'], roll(30 + i))));
    } else if (kind === 'fish') {
      // Fish in rows on crushed ice, under red lamps.
      face.box(goods, 0, front - counter / 2, wide - 0.16, counter - 0.12, high, high + 0.07, STEEL, plain('#ccd6d8'), false);
      for (let i = 0; i < 13; i++) {
        const u = -half + 0.24 + (i % 7) * 0.37 + roll(40 + i) * 0.05;
        const v = back + 0.28 + Math.floor(i / 7) * 0.4;
        const c = plain(pick(['#8f9ea3', '#b5bcbc', '#c98276', '#7d8c93', '#d08a5a'], roll(60 + i)));
        const h = high + 0.1;
        const p = (a: number, b: number, up = 0): V3 => face.at(u + a, v + b, h + up);
        // Two halves that meet in a raised back, and a tail fin.
        for (const m of [1, -1]) {
          const [a, b]: V3[] = [p(m * 0.05, 0.12), p(m * 0.066, -0.02)];
          if (m > 0) goods.quad(p(0, 0.21), a!, b!, p(0, -0.14, 0.035), c);
          else goods.quad(p(0, 0.21), p(0, -0.14, 0.035), b!, a!, c);
        }
        goods.quad(p(0, -0.1, 0.02), p(0.065, -0.22), p(0, -0.18), p(-0.065, -0.22), c);
      }
      for (const u of [-0.7, 0.7]) fixture({ site, at: face }, 'fish-lamp', u, front - 0.55, 1, 2.7);
    } else if (kind === 'meat') {
      // Cuts on hooks along a rail, and a round chopping block.
      goods.tube([face.at(-half + 0.2, front - 0.35, 1.95), face.at(half - 0.2, front - 0.35, 1.95)], 0.02, 4, STEEL);
      for (let i = 0; i < 6; i++) {
        const u = -half + 0.4 + i * 0.4;
        const long = 0.3 + roll(70 + i) * 0.3;
        face.box(goods, u, front - 0.35, 0.17, 0.08, 1.9 - long, 1.88, plain(pick(['#a8504a', '#b8645a', '#93403c'], roll(80 + i))), undefined, true);
        if (i < 5) face.box(goods, u + 0.15, back + 0.5, 0.3, 0.34, high, high + 0.05, plain(pick(['#b5615a', '#c98a7f', '#9d4640'], roll(90 + i))), undefined, false);
      }
      const [bx, bz] = face.p(half - 0.35, back + 0.3);
      goods.prism(circle(bx, bz, 0.2, 9), y + high, y + high + 0.13, plain('#a8794a'));
      fixture({ site, at: face }, 'fish-lamp', 0, front - 0.6, 1, 2.7);
    } else if (kind === 'eggs') {
      for (let i = 0; i < 4; i++) face.box(goods, -half + 0.5 + i * 0.62, front - 0.5, 0.5, 0.6, high, high + 0.12 + roll(100 + i) * 0.35, plain('#b09a80'), plain(i % 2 ? '#c99a72' : '#d9d2bd'), false);
    } else {
      for (let i = 0; i < 3; i++) crate(0.12 + i * 0.9, 0.95 + i * 0.9, back + 0.08, front - 0.06, high + 0.04, pick(['spices', 'herbs', 'spices'] as const, roll(110 + i)));
      near.front(0.2, wide - 0.2, y + 1.5, y + 1.74, back + 0.2, art(cut(smallCell('tins'), 0, 0, 1, 0.42)));
      face.box(goods, 0, back + 0.1, wide - 0.4, 0.2, 1.46, 1.49, STEEL);
    }
  });

  const at = (u: number, v: number, sells: 0 | 1): void => {
    const [px, py, pz] = face.at(u, v, 0);
    const turn = sells ? Math.atan2(face.uz, -face.ux) : Math.atan2(-face.uz, face.ux);
    site.standing?.push(...[px, py, pz, turn].map((k) => Math.round(k * 100) / 100), sells);
  };
  // People cost far more to draw than stalls, so not every stall has a seller or a customer.
  if (roll(132) < 0.6 * hall.busy) at((roll(130) - 0.5) * 1.2, back - 0.32, 1);
  if (roll(133) < 0.4 * hall.busy) at((roll(131) - 0.5) * 1.8, front + 0.5, 0);
}

/** Two lines of stalls back to back along u. Returns how many there are now. */
export function marketRow(hall: Hall, v: number, from: number, to: number, first: number): number {
  const { at, site } = hall;
  const count = Math.max(1, Math.floor((to - from) / MARKET.wide));
  const own = (to - from) / count;
  const row = at.moved((from + to) / 2, v);
  let n = first;
  for (let i = 0; i < count; i++) {
    const spot = row.moved(-(to - from) / 2 + (i + 0.5) * own, 0);
    stand(hall, spot, n++, own);
    stand(hall, spot.turned().turned(), n++, own);
  }
  // A frame over the row carries the boards, the lamps and the light.
  for (const side of [-1, 1]) row.box(site.details, 0, side * (MARKET.half - 0.18), to - from, 0.05, 2.74, 2.79, DARK, DARK, true);
  for (let i = 0; i <= count; i += 2) for (const side of [-1, 1]) row.box(site.mesh, -(to - from) / 2 + 0.03 + i * (own - 0.06 / count), side * (MARKET.half - 0.18), 0.06, 0.06, MARKET.high, 2.76, STEEL);
  for (let i = 0; i < count; i += 2) row.box(site.details, -(to - from) / 2 + (i + 0.5) * own, 0, 1.3, 0.14, 2.66, 2.73, LAMP, DARK, true);
  for (let i = 1; i < count; i += 3) {
    const [x, y, z] = row.at(-(to - from) / 2 + (i + 0.5) * own, 0, 2.66);
    site.glow?.push(...[x, y, z].map((k) => Math.round(k * 100) / 100));
  }
  take(hall, (from + to) / 2, v, (to - from) / 2, MARKET.half + 0.9);
  return n;
}
