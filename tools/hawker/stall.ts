/** Cooked food stalls: a counter with glass over the food, a cook's side, photos and a lit name board. */
import { DISHES, type Dish } from '../../src/modules/buildings/facades.ts';
import { smallCell } from '../../src/modules/shopfronts/atlas.ts';
import type { Place } from '../buildings/chinese.ts';
import type { Mesh, V3 } from '../buildings/mesh.ts';
import { circle } from '../buildings/shape.ts';
import { lettering } from '../hdb/kit.ts';
import { choose, dice, plate } from '../shopfronts/kit.ts';
import { Frame, art, cut } from '../shopfronts/mesh.ts';
import { DISH_PAINT, type Counter } from './food.ts';
import { small } from './small.ts';
import { DARK, DUCT, LAMP, STEEL, TILED, CREAM, foodAt, plain, take, type Hall } from './hall.ts';

/** From the wall at the back of a stall to the front of its counter. */
export const STALL = { wide: 2.75, deep: 2.45, counter: 0.94, sign: 2.3, top: 3.02 } as const;
const TILE_PICTURES = ['tiles-green', 'tiles-pink', 'tiles-blue'] as const;
const FOODS = ['#c98a3a', '#a8442c', '#d9b86a', '#7f9a48', '#8a5a34', '#c9622f', '#d8cba0'];
const pick = <T>(list: readonly T[], t: number): T => list[Math.min(list.length - 1, Math.floor(t * list.length))]!;

/** A photo of a dish on a panel, facing the front of `at`. */
export function photo(mesh: Hall['site']['details'], at: Place, u: number, h: number, v: number, size: number, dish: Dish): void {
  const n = DISHES.names.indexOf(dish);
  const [x, y] = [(n % DISHES.across) / DISHES.across, Math.floor(n / DISHES.across) / DISHES.up];
  const [colour, accent] = DISH_PAINT[dish];
  mesh.quad(at.at(u, v, h), at.at(u + size, v, h), at.at(u + size, v, h + size), at.at(u, v, h + size), { facade: 'dishes', colour, accent }, [x, y, x + 1 / DISHES.across, y + 1 / DISHES.up]);
}

/** `face` is the middle of the stall's back wall on the floor, and looks out over the counter. `n` numbers the stalls of a hall. */
export function stall(hall: Hall, face: Place, n: number, wide: number = STALL.wide): void {
  const { site } = hall;
  const { mesh, details } = site;
  const roll = dice(`${hall.key}/stall${n}`);
  const food = foodAt(Math.floor(n * 1.6180339 * 5) + n);
  const { deep, counter, sign, top } = STALL;
  const half = wide / 2;
  const shut = roll(1) < 0.1;
  const frame = new Frame(site.shops, face.p(-half, 0), face.p(half, 0));
  const near = frame.on(site.goods);
  const y = face.y;

  const [px, pz] = face.p(0, deep);
  const shop = choose('heartland', (k) => roll(20 + k), px - site.dx, pz - site.dz, site.placed, food.trade);
  site.placed.push({ x: px - site.dx, z: pz - site.dz, shop: shop.id });

  // The name board is a long box over the counter, in the colour of the sign, with a photo at one end or both.
  const board = plain(shop.board);
  face.box(mesh, 0, deep - 0.02, wide - 0.06, 0.2, sign, top, board, board);
  const both = roll(2) < 0.35;
  const size = top - sign - 0.08;
  const [l, r] = [half - 0.05, half - 0.05];
  photo(details, face, -l, sign + 0.04, deep + 0.09, size, food.dishes[0]!);
  if (both) photo(details, face, r - size, sign + 0.04, deep + 0.09, size, food.dishes[1]!);
  const [s0, s1] = [half - l + size + 0.05, half + r - (both ? size + 0.05 : 0)];
  // The board keeps the shape of its lettering, so it is as tall as the room beside the photos allows.
  let tall = size;
  const ratio = boardRatio(shop);
  if (tall * ratio > s1 - s0) tall = (s1 - s0) / ratio;
  plate(frame, shop, (s0 + s1 - tall * ratio) / 2, y + (sign + top) / 2 - tall / 2, tall, deep + 0.075, deep + 0.085);

  if (shut) {
    face.box(mesh, 0, deep - 0.14, wide - 0.1, 0.06, 0, sign, { ...STEEL, facade: 'metal', colour: '#9da3a3' });
    near.front(0.08, wide - 0.08, y + 0.02, y + sign, deep - 0.1, art(smallCell('shutter')));
    if (roll(3) < 0.7) near.front(half - 0.2, half + 0.2, y + 1.3, y + 1.66, deep - 0.08, art(smallCell('notice')));
    return;
  }
  const [cx, cy, cz] = face.at(0, deep, 0);
  site.open?.push([Math.round(cx * 100) / 100, cy, Math.round(cz * 100) / 100, 'eatery', 'open']);

  // The counter stops the bike. Patterned tiles below, steel on top.
  face.box(mesh, 0, deep - 0.34, wide - 0.1, 0.62, 0, counter, TILED, STEEL, false);
  const tiles = smallCell(pick(TILE_PICTURES, roll(4)));
  const across = Math.round(wide / 0.92);
  for (let i = 0; i < across; i++) {
    const w = (wide - 0.1) / across;
    near.front(0.05 + i * w, 0.05 + (i + 1) * w, y + 0.12, y + counter - 0.06, deep - 0.02, art(tiles));
  }
  details.quad(...strip(face, -half + 0.05, half - 0.05, 0, 0.12, deep - 0.015), DARK);

  // The cook's side: lit from under the board, with a hood, shelves and pots.
  face.patch(details, -half + 0.05, half - 0.05, sign - 0.07, sign - 0.02, deep - 0.18, LAMP);
  const lit = face.at(-half + 0.1, deep - 0.3, sign - 0.03);
  details.quad(lit, face.at(half - 0.1, deep - 0.3, sign - 0.03), face.at(half - 0.1, deep - 0.42, sign - 0.03), face.at(-half + 0.1, deep - 0.42, sign - 0.03), LAMP);
  small(site.goods, (inside) => {
    face.box(inside, 0.1, 0.42, wide * 0.62, 0.7, 1.72, 2.02, STEEL, STEEL);
    face.box(inside, 0, 0.36, wide - 0.2, 0.6, 0.78, 0.86, STEEL, STEEL, false);
    face.patch(inside, -half + 0.1, half - 0.1, 0, 0.78, 0.67, plain('#7e8587'));
    // A shelf for bowls and jars.
    face.box(inside, 0, 0.14, wide - 0.3, 0.24, 1.42, 1.45, STEEL, STEEL, false);
  });
  for (const u of [-0.52, 0, 0.5]) pot(hall, face, u + 0.1, 0.4, 0.86, 0.17 + roll(5 + Math.round(u * 4)) * 0.05, 0.2 + roll(9 + Math.round(u * 4)) * 0.16);
  near.front(0.2, wide - 0.2, y + 1.45, y + 1.68, 0.2, art(cut(smallCell('tins'), 0, 0, 1, 0.42)));

  small(site.goods, (mesh) => display(hall, mesh, face, food.counter, half, roll));
  // The menu hangs under the board, on the side away from the food.
  if (shop.menu) near.front(wide - 0.72, wide - 0.14, y + sign - 0.56, y + sign - 0.05, deep - 0.06, { ...art(smallCell(shop.menu)), glow: 1 });
  // The stall's number, as HDB paints it.
  const p = face.p(-half + 0.3, deep - 0.05);
  lettering(details, `01-${String(n + 1).padStart(2, '0')}`, p[0], p[1], { nx: -face.uz, nz: face.ux }, y + sign - 0.21, 0.15, { ...plain('#2b5a8a'), accent: 'white' });

  people(hall, face, roll);
}

/** Width over height of a shop's board, before it is drawn. `plate` returns the width, so a throwaway frame will do. */
function boardRatio(shop: Parameters<typeof plate>[1]): number {
  const nothing = { quad: () => undefined } as unknown as Frame['mesh'];
  return plate(new Frame(nothing, [0, 0], [1, 0]), shop, 0, 0, 1, 0, 0.1);
}

const strip = (at: Place, u0: number, u1: number, h0: number, h1: number, v: number): [V3, V3, V3, V3] => [at.at(u0, v, h0), at.at(u1, v, h0), at.at(u1, v, h1), at.at(u0, v, h1)];

function pot({ site }: Hall, at: Place, u: number, v: number, h: number, r: number, tall: number): void {
  const [x, z] = at.p(u, v);
  small(site.goods, (mesh) => mesh.prism(circle(x, z, r, 9), at.y + h, at.y + h + tall, STEEL, plain('#8f9594')));
}

/** What shows behind the glass on the counter. */
function display(hall: Hall, details: Mesh, face: Place, kind: Counter, half: number, roll: (n: number) => number): void {
  const { deep, counter } = STALL;
  const [u0, u1] = [-half + 0.12, half - 0.85];
  const back = deep - 0.52;
  const front = deep - 0.1;
  const glazed = kind !== 'grill' && kind !== 'steamers';
  if (glazed) {
    // Steel edges are enough: from a bicycle the glass itself can't be seen.
    const high = kind === 'roast' ? 0.86 : 0.46;
    for (const u of [u0, u1]) for (const v of [back, front]) face.box(details, u, v, 0.03, 0.03, counter, counter + high, STEEL, STEEL, false);
    for (const v of [back, front]) face.box(details, (u0 + u1) / 2, v, u1 - u0, 0.03, counter + high, counter + high + 0.03, STEEL);
    if (kind !== 'roast') face.box(details, (u0 + u1) / 2, (back + front) / 2, u1 - u0, front - back, counter + high + 0.01, counter + high + 0.03, plain('#c4cfcd'));
  }
  if (kind === 'roast') {
    // Ducks and chickens on hooks, in the light.
    const n = 5;
    for (let i = 0; i < n; i++) {
      const u = u0 + 0.18 + ((u1 - u0 - 0.36) * i) / (n - 1);
      const [x, z] = face.p(u, (back + front) / 2);
      const y = face.y + counter + 0.8;
      const colour = plain(i < 3 ? pick(['#8f3f22', '#a1502a'], roll(30 + i)) : '#d2ab66');
      details.turned(x, z, [[0, y - 0.52], [0.075, y - 0.42], [0.1, y - 0.28], [0.06, y - 0.14], [0.03, y - 0.05], [0, y]], 6, colour);
    }
    face.box(details, (u0 + u1) / 2, (back + front) / 2, u1 - u0 - 0.1, 0.34, counter, counter + 0.05, plain('#c9a06a'), undefined, false);
  } else if (kind === 'trays') {
    const n = 5;
    const w = (u1 - u0 - 0.06) / n;
    for (let i = 0; i < n; i++) {
      for (const [k, v] of [back + 0.12, front - 0.11].entries()) {
        const colour = plain(pick(FOODS, roll(40 + i * 2 + k)));
        const h = counter + 0.05 + roll(50 + i * 2 + k) * 0.05;
        face.box(details, u0 + 0.03 + w * (i + 0.5), v, w - 0.03, 0.18, counter, h, STEEL, colour, false);
      }
    }
  } else if (kind === 'pots') {
    pot(hall, face, u0 + 0.28, (back + front) / 2, counter, 0.17, 0.3);
    // Stacks of bowls.
    for (let i = 0; i < 4; i++) {
      const [x, z] = face.p(u0 + 0.66 + i * 0.24, (back + front) / 2 + (i % 2) * 0.08);
      const y = face.y + counter;
      const tall = 0.14 + roll(60 + i) * 0.22;
      details.turned(x, z, [[0.06, y], [0.095, y + 0.04], [0.09, y + tall], [0, y + tall - 0.02]], 7, plain(i % 2 ? '#c4553a' : '#d5d1c4'));
    }
  } else if (kind === 'jars') {
    for (let i = 0; i < 6; i++) {
      const [x, z] = face.p(u0 + 0.14 + ((u1 - u0 - 0.28) * i) / 5, (back + front) / 2);
      const y = face.y + counter;
      details.prism(circle(x, z, 0.085, 7), y, y + 0.24, plain(pick(['#c23f4a', '#6f9a4a', '#d8b05a', '#5a3424', '#d9d3c0', '#d98a3a'], roll(70 + i))), plain('#d5d1c4'));
    }
  } else if (kind === 'drinks') {
    // Cans in a row, a tall urn, and a cooler with a lit front at the back.
    for (let i = 0; i < 9; i++) face.box(details, u0 + 0.1 + i * 0.13, front - 0.1, 0.066, 0.066, counter, counter + 0.13, plain(pick(['#b8322a', '#2f6fa3', '#3f8a5a', '#d8a02f', '#d5d1c4'], roll(80 + i))), STEEL, false);
    pot(hall, face, u0 + 0.35, back + 0.08, counter, 0.13, 0.4);
    face.box(details, half - 0.42, 0.45, 0.66, 0.6, 0.86, 2.06, plain('#c2342c'), DARK, false);
    face.patch(details, half - 0.7, half - 0.14, 0.95, 1.95, 0.76, { ...LAMP, colour: '#c9d6d8' });
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) face.patch(details, half - 0.68 + i * 0.14, half - 0.58 + i * 0.14, 1 + j * 0.24, 1.17 + j * 0.24, 0.77, plain(pick(['#b8322a', '#2f6fa3', '#3f8a5a', '#d8a02f'], roll(90 + j * 4 + i))));
  } else if (kind === 'steamers') {
    for (let i = 0; i < 3; i++) {
      const [x, z] = face.p(u0 + 0.28 + i * 0.48, (back + front) / 2);
      const layers = 2 + Math.floor(roll(100 + i) * 4);
      for (let k = 0; k < layers; k++) details.prism(circle(x, z, k % 2 ? 0.2 : 0.21, 9), face.y + counter + k * 0.11, face.y + counter + 0.105 + k * 0.11, plain(k % 2 ? '#b98a4e' : '#c99a5c'));
    }
  } else {
    // A flat iron plate or a charcoal trough, with food on it.
    face.box(details, (u0 + u1) / 2, (back + front) / 2, u1 - u0 - 0.1, 0.4, counter, counter + 0.14, DARK, plain('#2c2a29'), false);
    for (let i = 0; i < 9; i++) face.box(details, u0 + 0.2 + i * ((u1 - u0 - 0.4) / 8), (back + front) / 2 + (roll(110 + i) - 0.5) * 0.12, 0.05, 0.26, counter + 0.14, counter + 0.17, plain(pick(['#a85a2c', '#c58a44', '#8a4424'], roll(120 + i))), undefined, false);
  }
}

/** A cook at every open stall, and places for a queue. Bandung's crowd decides how many of them are filled. */
function people({ site }: Hall, face: Place, roll: (n: number) => number): void {
  const stand = (u: number, v: number, sells: boolean): void => {
    const [x, y, z] = face.at(u, v, 0);
    // Customers look at the stall, against v. The cook looks out.
    const turn = sells ? Math.atan2(face.uz, -face.ux) : Math.atan2(-face.uz, face.ux);
    site.standing?.push(...[x, y, z, turn].map((k) => Math.round(k * 100) / 100), sells ? 1 : 0);
  };
  stand((roll(130) - 0.5) * 0.9, STALL.deep - 0.98, true);
  const u = roll(131) * 1.2 - 0.6;
  for (const [k, v] of [0.5, 1.15].entries()) if (!k || roll(135) < 0.5) stand(u + (roll(132 + k) - 0.5) * 0.3, STALL.deep + v, false);
  if (roll(134) < 0.4) stand(u - 0.75, STALL.deep + 0.52, false);
}

/** The end of a row of stalls: grey tiles, two big pictures of what there is to eat, and notices. `at` faces away from the stalls. */
function endWall({ site }: Hall, at: Place, n: number): void {
  const { mesh, details } = site;
  const half = STALL.deep - 0.13;
  at.patch(mesh, -half, half, 0.02, STALL.top - 0.06, 0.02, { facade: 'brick', colour: '#a9aeac' });
  at.patch(details, -half, half, 0.02, 0.16, 0.03, DARK);
  for (const [k, u] of [-1.62, 0.12].entries()) {
    const food = foodAt(n * 5 + k);
    at.box(details, u + 0.75, 0.04, 1.6, 0.05, 1.02, 2.62, plain('#d9d5c8'));
    photo(details, at, u, 1.07, 0.075, 1.5, food.dishes[0]!);
  }
  const near = new Frame(site.goods, at.p(-half, 0), at.p(half, 0));
  near.front(0.12, 0.5, at.y + 1.3, at.y + 1.72, 0.05, art(smallCell('notice')));
  near.front(half * 2 - 0.5, half * 2 - 0.12, at.y + 1.3, at.y + 1.72, 0.05, art(smallCell(n % 2 ? 'menu-rice' : 'menu-drinks')));
}

/** Stalls back to back in a long row, with wide gaps to walk and ride through. Returns how many there are now. */
export function spine(hall: Hall, v: number, from: number, to: number, first: number, options: { group?: number; gap?: number; sides?: readonly number[]; ducts?: number } = {}): number {
  const { site: { mesh, details }, at } = hall;
  const { group = 6, gap = 3, sides = [1, -1], ducts = 3.42 } = options;
  const { wide, deep, sign, top } = STALL;
  const room = to - from;
  const groups = Math.max(1, Math.round((room + gap) / (group * wide + gap)));
  const each = (room - gap * (groups - 1)) / groups;
  const count = Math.max(1, Math.floor(each / wide));
  const own = each / count;
  let n = first;
  for (let g = 0; g < groups; g++) {
    const start = from + g * (each + gap);
    const m = start + each / 2;
    const row = at.moved(m, v);
    const [v0, v1] = [sides.includes(-1) ? -deep : 0, sides.includes(1) ? deep : 0];
    const middle = (v0 + v1) / 2;
    // Back wall, side walls and a lid.
    row.box(mesh, 0, 0, each, 0.14, 0, sign, TILED, TILED, false);
    row.box(mesh, 0, middle, each, v1 - v0 - 0.2, top - 0.02, top + 0.06, CREAM);
    for (let i = 0; i <= count; i++) {
      const u = -each / 2 + i * own;
      const end = i === 0 || i === count;
      row.box(mesh, u + (i === 0 ? 0.05 : i === count ? -0.05 : 0), middle, 0.1, v1 - v0 - 0.24, 0, top - 0.02, end ? CREAM : TILED, CREAM, false);
    }
    if (sides.length > 1) for (const way of [-1, 1]) endWall(hall, way < 0 ? row.moved(-each / 2, 0).turned() : row.moved(each / 2, 0).turned().turned().turned(), first * 3 + g * 2 + way + 1);
    for (let i = 0; i < count; i++) {
      for (const side of sides) {
        const spot = row.moved(-each / 2 + (i + 0.5) * own, side * 0.07);
        stall(hall, side > 0 ? spot : spot.turned().turned(), n++, own);
      }
    }
    take(hall, m, v + middle, each / 2, (v1 - v0) / 2 + 1.75);
    // Exhaust ducts lie on top, with a joint every few metres, and bend up through the roof.
    if (ducts) {
      for (const side of sides) {
        const d = side * 1.15;
        const line = (u: number, h: number): V3 => row.at(u, d, h);
        const [a, b] = [-each / 2 + 0.3, each / 2 - 0.3];
        mesh.tube([line(a, ducts), line(b - 0.5, ducts), line(b - 0.12, ducts + 0.14), line(b, ducts + 0.5), line(b, ducts + 1.5)], 0.27, 8, DUCT);
        for (let u = a + 1.4; u < b - 1; u += 2.7) details.tube([line(u, ducts), line(u + 0.07, ducts)], 0.295, 8, STEEL);
        for (let i = 0; i < count; i += 2) row.box(details, -each / 2 + (i + 0.5) * own, d, 0.3, 0.3, top, ducts, DUCT);
      }
    }
  }
  return n;
}

