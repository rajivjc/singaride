/**
 * Emerald Hill: rows of terrace houses that people live in, with arched windows between
 * moulded pillars, a ledge of green tiles and a covered walk full of pots, and the bars and
 * shops of Peranakan Place at the bottom of the hill.
 *
 * The colours are ones seen in photos of the street, but which house has which is made up.
 */
import { composeFront } from '../../../src/modules/fronts/compose.ts';
import type { Front, FrontKind } from '../../../src/modules/fronts/format.ts';
import type { Block, Correction } from '../city.ts';
import { TERRACOTTA, hash, pick, type Look } from '../look.ts';
import type { Landmark } from './index.ts';

/** The first eight letters of every terrace house on Emerald Hill, Hullet and Saunders Road. */
const HOMES = new Set(`
  0042e197 02c8f99a 0356c1f5 04532f5a 05bc7c15 0749a12f 09a31e08 0a10350e 0a59ad07 0b5861be 0bc478d5 0bdb90aa 103d6af0 108e6b04 18b14e35 18f84984
  1a1e167c 1a46922e 1ad9ac07 1b32738c 1baea718 1f9a4c4b 209a8531 20c067f0 20ff4e0e 21d2fb97 2315898d 269acd87 28c84153 2fbc35db 312b9e3b 32f543fc
  332f54e4 352966fc 3a42bb0e 3cd37ad9 42299ac0 47fa6eba 496ff476 4badf415 4c2290d0 4e0ddd49 4eb60e66 507aefae 50f2705d 58fd0dea 59921522 5b77ae2f
  5d103fcc 61b188f8 62914ff0 674741cb 683cefa1 69a49b32 6af7d234 6ea29bf5 6f263d50 717cc17c 75423cf7 76e149aa 78ad16d7 7fd7a75c 80166332 80debf25
  823a427e 84ad840f 88c83aa0 8c128e37 8c35c767 8d719705 90c28a92 9169db52 91b8de53 91cd36fb 927983d2 939f149e 975d4aa0 975ea0a7 980882e8 9873a5ff
  9dd92cd9 9ef11363 a332d8d9 a558ff63 a6b55e1c a89985b4 ab60080a ac5538c9 ac9e2596 ae320198 b05905bb b20f5de1 b78e5cb2 b7979b84 b7dc2a21 b8d017cd
  b939c3a4 ba7519d4 c07c06b7 c18e4128 c1d9b717 c34dce99 c5ca90d5 c77afb34 c928fd84 c9d94d37 cb1f26e9 ccb0a78b cda4a5eb cf5ff340 d0413b00 d2281e4a
  d2454e6c d50ab644 d591b6ad d72e2992 d883c6c9 dd5688a5 dd8cda20 dec7af50 e673342e e717ab65 e90eac6c e96a5207 f1ae4e99 f1e7b711 f550ef3f f55c05f0
  f65b4ca9 f986432d f9e17317 fe5a0615
`.trim().split(/\s+/));

interface Coat { wall: string; trim: number; wood: Look['accent']; shutter: number; kind: FrontKind }
const WHITE: Coat = { wall: '#dfdbd0', trim: 0xe6e2d8, wood: 'charcoal', shutter: 0x34302c, kind: 'late' };
const COATS: readonly Coat[] = [
  WHITE,
  { wall: '#8593c4', trim: 0xa3aedb, wood: 'white', shutter: 0xb3c4e0, kind: 'late' },
  { ...WHITE, wood: 'timber', shutter: 0x6b3f2c, kind: 'transitional' },
  { wall: '#37322d', trim: 0x4b443a, wood: 'timber', shutter: 0x7d4727, kind: 'late' },
  { ...WHITE, wall: '#e2dac4', wood: 'timber', shutter: 0x7a4a35 },
  { wall: '#9bbf9f', trim: 0xdcd8c4, wood: 'timber', shutter: 0x74574a, kind: 'late' },
  { ...WHITE, wood: 'green', shutter: 0x2f5d50, kind: 'transitional' },
  { wall: '#858d52', trim: 0xa0a66c, wood: 'white', shutter: 0xd6d0b8, kind: 'late' },
  { wall: '#a85f52', trim: 0xd9c9b4, wood: 'white', shutter: 0xd8ceb6, kind: 'late' },
  { ...WHITE, wall: '#d6d3c8', shutter: 0x474c50 },
  { wall: '#c99c5e', trim: 0xe0cfa8, wood: 'timber', shutter: 0x63392a, kind: 'late' },
  { ...WHITE, shutter: 0xd3d0c4, wood: 'white' },
];
const coatOf = (id: string): Coat => pick(COATS, hash(id) >>> 5);
const short = (block: Block): string => block.feature.id.slice(0, 8);

const corrections: Record<string, Correction> = {};
for (const id of HOMES) {
  const { wall, wood, kind } = coatOf(id);
  corrections[id] = {
    look: { kind: 'shophouse', home: true, wall: kind === 'late' ? 'arches' : 'shutters', colour: wall, accent: wood, street: 'shopfront', roof: 'gable', roofColour: pick(TERRACOTTA, hash(id) >>> 9) },
    why: 'A home on Emerald Hill, so no shop on the ground floor',
  };
}

/** Porches and sheds on the forecourts. As ordinary buildings they come out as brick huts, 8 m tall by a guess, in front of the doors. */
const PORCHES = ['2fb6c674', '515b1d02', '69dd87f2', '6b3250ab', '7a7e24a4', '83d7ba61', '848cf447', '91c7bf08', 'ba0b30ae', 'c227c616'];
for (const id of PORCHES) corrections[id] = { hide: true, why: 'A porch in front of a home on Emerald Hill' };

const GREEN_TILES = 0x5f7f68;
/** Chance decides whether a front has a tiled ledge and in which colour. Here it is always there, and green. */
function green(front: Front): Front {
  for (let k = 0; k < 200; k++) {
    const tried = { ...front, seed: (front.seed + k * 37) % 1024 };
    if (composeFront(tried).some((p) => p.part === 'ledge' && p.colour === GREEN_TILES)) return tried;
  }
  return front;
}

export default {
  corrections: {
    ...corrections,
    '06c5f181': {
      ignoreParts: true, why: 'Peranakan Place is a row of old corner shophouses',
      look: { kind: 'shophouse', wall: 'arches', colour: '#d9cdae', accent: 'green', street: 'shopfront', roof: 'gable', roofColour: '#9c4f36' },
    },
    '3f64e6bc': { height: 11.5, why: 'The old school on Emerald Hill has three floors. 29 m was a guess' },
  },
  front: (block, front) => {
    if (!HOMES.has(short(block))) return undefined;
    const { trim, shutter, kind } = coatOf(short(block));
    return green({ ...front, kind, ornament: kind === 'late' ? 2 : 1, trim, shutter });
  },
} satisfies Landmark;
