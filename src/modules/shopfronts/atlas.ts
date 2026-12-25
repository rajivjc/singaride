/**
 * Where everything is on the painted sheet, public/shopfronts/art.webp. The
 * painter (tools/shopfronts/art), the tile builder (tools/shopfronts/kit.ts) and
 * the app all read this file. Repaint the sheet and rebuild the tiles after a
 * change of size or order. New entries at the end of a list are safe.
 */
export const SHEET = 4096;
/** Left empty around each picture, so that neighbours don't show when it is far away. */
export const GAP = 6;

/** x, y, width and height on the sheet in pixels, from the top left. */
export type Cell = readonly [number, number, number, number];

const grid = (top: number, across: number, w: number, h: number) => (i: number): Cell =>
  [(i % across) * w + GAP, top + Math.floor(i / across) * h + GAP, w - GAP * 2, h - GAP * 2];

/** Halves of name boards: names first, then trades. Two side by side make a board. */
export const HALVES = 171;
const LARGE_HALVES = 156;
const largeHalf = grid(0, 12, 341, 120);
/** The last ones are a little smaller, in the places that the rooms leave over. */
export function halfCell(i: number): Cell {
  if (i < LARGE_HALVES) return largeHalf(i);
  const [left, top] = roomCell(ROOMS.length * 2 + SIDES.length + WIDE.length);
  const [across, k, w, h] = [5, i - LARGE_HALVES, 327, 100];
  return [left + (k % across) * w, top + Math.floor(k / across) * h, w - GAP * 2, h - GAP * 2];
}
/** Upright boards, one for each of the first trades, for pillars and for signs that hang over the pavement. */
export const UPRIGHTS = 54;
export const uprightCell = grid(1560, 36, 113, 294);
/** The last six places for upright boards lie side by side, and hold more words for the names of office buildings. */
const SPARE = 6;
/** What market stalls sell, and their signs, in the last places for upright boards. The signs lie on their side, two to a picture. */
export const SLIM = [
  'magnets', 'charms', 'scarves', 'shirts', 'fans', 'chopsticks', 'toys', 'bags', 'prints', 'stall-signs-1', 'stall-signs-2', 'stall-signs-3',
] as const;
export type Slim = (typeof SLIM)[number];
export const slimCell = (name: Slim): Cell => uprightCell(UPRIGHTS + SPARE + SLIM.indexOf(name));
/**
 * Boards are painted in grey. The board is BOARD_GREY, darker or lighter where it is
 * worn, and white is lettering. The tile says which colour each of them gets, so one
 * picture makes signs in any colour. In sRGB.
 */
export const BOARD_GREY = 0.42;
export const INKS = {
  gold: '#dfbd68', cream: '#f3e4c0', white: '#f4f2ea', red: '#a02c25', green: '#1f5a3c', blue: '#1f4a7c', black: '#2a2826',
} as const;

/** Painted rooms behind the shop windows, 4 to 3. */
export const roomCell = grid(2148, 10, 409, 300);

/** Everything small: menus, goods seen from above, tiles, shutters. */
export const SMALL = [
  'menu-drinks', 'menu-rice', 'menu-prata', 'menu-padang', 'menu-dessert', 'menu-cafe', 'open', 'welcome',
  'shutter', 'tiles-green', 'tiles-pink', 'tiles-blue', 'timber', 'crate', 'fruit', 'greens',
  'spices', 'cloth', 'flowers', 'books', 'baskets', 'herbs', 'marble', 'rattan',
  'offers', 'vent', 'tins', 'chilli', 'price-list', 'notice', 'kueh', 'fan',
] as const;
export type Small = (typeof SMALL)[number];
const small = grid(3648, 16, 256, 224);
export const smallCell = (name: Small): Cell => small(SMALL.indexOf(name));

const SIDES = ['tiled', 'shelved', 'plaster', 'panelled', 'brick', 'stone'] as const;

/**
 * Rooms that are painted, not built. Looking through the shopfront, the shader
 * works out where the line of sight meets the back wall, the sides, the floor and
 * two rows of cut-out furniture, so the room has depth without any geometry.
 */
export const ROOMS = [
  { name: 'kopitiam', side: 'tiled', floor: '#9c8f7c', ceiling: '#d9d6c8', lamp: 'cool', checks: 0.3 },
  { name: 'eatery', side: 'tiled', floor: '#8c5f4a', ceiling: '#d8d2c2', lamp: 'cool', checks: 0.4 },
  { name: 'bakery', side: 'plaster', floor: '#a08f78', ceiling: '#e0d6c0', lamp: 'warm', checks: 0.3 },
  { name: 'medicine', side: 'panelled', floor: '#7d4a38', ceiling: '#cfc3aa', lamp: 'warm', checks: 0.3 },
  { name: 'provisions', side: 'shelved', floor: '#8f8a80', ceiling: '#d5d5cc', lamp: 'cool', checks: 0 },
  { name: 'cloth', side: 'plaster', floor: '#80604a', ceiling: '#ddd5c4', lamp: 'warm', checks: 0 },
  { name: 'books', side: 'shelved', floor: '#6f523c', ceiling: '#d6cdba', lamp: 'warm', checks: 0 },
  { name: 'tools', side: 'shelved', floor: '#7f7d78', ceiling: '#c9c8c0', lamp: 'cool', checks: 0 },
  { name: 'salon', side: 'plaster', floor: '#b9b4a8', ceiling: '#dedcd2', lamp: 'cool', checks: 0.45 },
  { name: 'jewels', side: 'panelled', floor: '#6b2f2c', ceiling: '#e2d2a8', lamp: 'warm', checks: 0 },
  { name: 'cafe', side: 'brick', floor: '#8d8378', ceiling: '#55524d', lamp: 'warm', checks: 0 },
  { name: 'bar', side: 'brick', floor: '#54402f', ceiling: '#3c352f', lamp: 'warm', checks: 0 },
  { name: 'gallery', side: 'plaster', floor: '#a39c90', ceiling: '#dedcd6', lamp: 'cool', checks: 0 },
  { name: 'flowers', side: 'plaster', floor: '#85807a', ceiling: '#d2d6cc', lamp: 'cool', checks: 0 },
  { name: 'lobby', side: 'stone', floor: '#a9a294', ceiling: '#e2ded4', lamp: 'warm', checks: 1.2 },
  { name: 'lounge', side: 'panelled', floor: '#5f5a54', ceiling: '#c9c3b6', lamp: 'warm', checks: 0 },
] as const satisfies readonly { name: string; side: (typeof SIDES)[number]; floor: string; ceiling: string; lamp: 'warm' | 'cool'; checks: number }[];
export type RoomName = (typeof ROOMS)[number]['name'];
/** Larger pictures, in the places the rooms leave over: floors, weathered plaster and canvas, people. */
export const WIDE = ['walk-red', 'walk-cement', 'plaster', 'canvas', 'people', 'altar', 'cartons', 'houses'] as const;
export type Wide = (typeof WIDE)[number];
/** How many people stand side by side in the picture of that name. */
export const PEOPLE = 6;
export const roomId = (name: RoomName): number => ROOMS.findIndex((r) => r.name === name);

export const SIDE_NAMES = SIDES;
/**
 * Where the words for the names of office buildings are, in rows. Painted in grey, like
 * the boards. The painter writes the place of each word to tools/shopfronts/widths.ts.
 */
export const houseCells = (): Cell[] => {
  const [x, y, w, h] = uprightCell(UPRIGHTS);
  return [wideCell('houses'), [x, y, w * SPARE + GAP * 2 * (SPARE - 1), h]];
};
export const backCell = (room: number): Cell => roomCell(room);
export const furnitureCell = (room: number): Cell => roomCell(ROOMS.length + room);
export const wideCell = (name: Wide): Cell => roomCell(ROOMS.length * 2 + SIDES.length + WIDE.indexOf(name));
export const sideCell = (room: number): Cell => roomCell(ROOMS.length * 2 + SIDES.indexOf(ROOMS[room]!.side));

/**
 * What a corner's colour means. Each of the three numbers is a whole step of two
 * and a part from 0 to 1. The steps in red say how the face is painted:
 *
 * | red | face | parts | steps in green | steps in blue |
 * | --- | --- | --- | --- | --- |
 * | 0 | plain paint | colour, sRGB | finish, see FINISH | |
 * | 1 | picture from the sheet, `uv` 0 to 1 | tint, sRGB | finish, plus FINISHES times the ink's place in INKS, from 1, for a sign | glow, in tenths |
 * | 2 | open room, `uv` in metres from its bottom left | width, height, depth over ROOM_SPAN | room | variant, 0 to ROOM_VARIANTS - 1 |
 * | 3 | the same behind glass | as above | room | variant |
 */
export const KIND = { paint: 0, art: 1, room: 2, glazedRoom: 3 } as const;
export const STEP = 2;
export const ROOM_SPAN = 12;
/** Other wall colours for the same room, with the furniture turned round in every second one. */
export const ROOM_VARIANTS = 6;
export const FINISH = { matt: 0, gloss: 1, metal: 2, cloth: 3 } as const;
export const FINISHES = 4;
/** How finely the tile stores colours and texture positions. */
export const COLOUR_SCALE = 1 / 512;
export const UV_SCALE = 1 / 4096;
