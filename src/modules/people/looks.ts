import { ARMS, LEGS, PATTERNS, maskOf, type Arms, type Legs, type Pattern, type Piece } from './pieces.ts';
import { pick, weigh, type Random } from './random.ts';

/** What someone is out doing. It decides their clothes, pace and what they carry. */
export type Role = 'office' | 'resident' | 'elder' | 'student' | 'tourist' | 'evening' | 'jogger' | 'cyclist' | 'courier' | 'child';

export interface Look {
  mask: number;
  /** Colours as 0xrrggbb. */
  skin: number;
  top: number;
  bottom: number;
  hair: number;
  shoes: number;
  accent: number;
  pattern: Pattern;
  scale: number;
  girth: number;
  head: number;
  legs: Legs;
  left: Arms;
  right: Arms;
  /** Metres per second on the flat. */
  pace: number;
  /** Bend of the back when standing, in radians. */
  stoop: number;
}

const hex = (list: string): number[] => list.split(' ').map((c) => parseInt(c, 16));

/** Skin tones run together across Singapore's communities, so the ranges overlap. */
const SKIN = {
  a: hex('e3b591 dcab86 d5a07a ca936b bb845c'),
  b: hex('cf9a70 bf8558 ad7349 9a623c 885233'),
  c: hex('ad7349 925d3a 7b4c2b 683f25 57341f'),
  d: hex('e6b79a e0ad8c d6a07c c48f69 764a2f'),
};
/** Roughly the mix of people who live here (a, b and c), with visitors as d. */
const RESIDENTS = { a: 70, b: 16, c: 11, d: 3 };
const HAIR = hex('14110f 1b1613 221a16 2b201a');
const GREY = hex('8d8a86 b5b2ad 6a6764 d8d5d0');
const VISITOR_HAIR = hex('3a271b 6b4a2e a8814f c9a66b 1b1613 4a2f20 8a4a2a');

const OFFICE_TOP = hex('f4f5f6 dfe8f2 c4d6ea aec4dd f1e9e2 d9dde2 8fa9c6 3b4a63 e9d5d3 b9c7b8');
const OFFICE_BOTTOM = hex('23262d 2d3442 3a3f47 1c1d21 4a4640 5b5a58 8b7f6e');
const CASUAL_TOP = hex('f2f0ea 1f2226 2f4a6d b7443e e3b23c 4f7d5c 7a8ea3 d98a6a 8a5a7d 3f8a8c e8d9c0 c9d4c2 5b6b3e d5677e 95a9d0');
const CASUAL_BOTTOM = hex('2c3e57 3d5170 6d85a3 1f2023 8a7c63 4b4e45 b7a98d 5c5f66');
const BRIGHT = hex('c2313c d9722e e0a92f 3b8a5a 1f7a85 2c5fa3 6d3f8f c8447f');
const SOFT = hex('d8b7b0 b8c7d6 c9bfa6 a9b89a 8f7f9b 5d6f86 2f3a4c e6dccb 7a3f46 31564e');
const SPORT = hex('e8472f 1fa3a0 f0c419 2a63c4 e64b86 232529 f1f2f3 7bc043');
const SHOES = hex('f0efec 26272a 5a4636 8a8f96 2f3a4c');
const DARK_SHOES = hex('17171a 2b211b 3c2b20');
const BAGS = hex('1f2226 34435c 6a4b33 8b3b36 5f6b4d 9a8b74 3d3d42');

const PRINTS = (Object.keys(PATTERNS) as Pattern[]).filter((p) => p.startsWith('print'));

/** A person for a role. The same random numbers give the same person. */
export function dress(role: Role, random: Random): Look {
  const chance = (p: number): boolean => random() < p;
  const visitor = role === 'tourist' && chance(0.6);
  const group = visitor ? weigh(random, { a: 45, b: 12, c: 13, d: 30 }) : weigh(random, RESIDENTS);
  const woman = chance(0.5);
  const elder = role === 'elder';
  const child = role === 'child';
  const active = role === 'jogger' || role === 'cyclist' || role === 'courier';

  const pieces = new Set<Piece>();
  const look: Look = {
    mask: 0,
    skin: pick(random, SKIN[group]),
    top: pick(random, CASUAL_TOP),
    bottom: pick(random, CASUAL_BOTTOM),
    hair: elder && chance(0.8) ? pick(random, GREY) : group === 'd' ? pick(random, VISITOR_HAIR) : pick(random, HAIR),
    shoes: pick(random, SHOES),
    accent: pick(random, BAGS),
    pattern: 'plain',
    scale: (woman ? 0.94 : 1.005) + (random() - 0.5) * 0.09 + (group === 'd' ? 0.02 : 0),
    girth: 0.94 + random() * 0.14 + (elder ? 0.05 : 0) + (chance(0.18) ? 0.12 : 0) - (woman ? 0.05 : 0),
    head: 1,
    legs: 'walk',
    left: 'swing',
    right: 'swing',
    pace: 1.12 + random() * 0.35,
    stoop: 0.02,
  };
  if (group === 'd' && look.skin === SKIN.d[4]) look.hair = pick(random, elder ? GREY : HAIR);
  const wear = (...p: Piece[]): void => p.forEach((x) => pieces.add(x));
  const womansHair = (): void => wear(pick(random, ['longHair', 'longHair', 'longHair', 'bob', 'bob', 'ponytail', 'ponytail', 'shortHair'] as const));

  // Each figure has one accent colour, so only one of a coloured headwear, print or bag is worn at once.
  let accentFree = true;
  const accent = (colours: readonly number[]): boolean => {
    if (!accentFree) return false;
    accentFree = false;
    look.accent = pick(random, colours);
    return true;
  };

  const scarf = woman && !child && !visitor && group === 'b' && chance(0.6);
  const turban = !woman && !child && !active && group === 'c' && chance(0.12);
  if (scarf) {
    accent(SOFT);
    wear('headscarf');
  } else if (turban) {
    accent(hex('1f2f55 7a1f2a 22252b c46a1f 2c5b4a'));
    wear('turban');
  } else if (woman) {
    if (elder) wear(pick(random, ['curls', 'curls', 'bob', 'shortHair'] as const));
    else if (active) wear('ponytail');
    else womansHair();
  } else if (!(elder && chance(0.2))) wear('shortHair');

  switch (role) {
    case 'office':
      look.shoes = pick(random, DARK_SHOES);
      look.bottom = pick(random, OFFICE_BOTTOM);
      look.top = pick(random, OFFICE_TOP);
      look.pace = 1.3 + random() * 0.35;
      if (woman) {
        wear(chance(0.25) ? 'shirt' : scarf ? 'shirt' : 'blouse');
        if (!pieces.has('shirt') && chance(0.4)) look.top = pick(random, SOFT);
        wear(scarf ? pick(random, ['longSkirt', 'trousers'] as const) : pick(random, ['skirt', 'trousers', 'trousers', 'cropped'] as const));
      } else {
        wear('shirt', 'trousers');
        if (chance(0.12)) look.pattern = 'stripes';
        if (look.pattern === 'stripes' && !accent(hex('b9cbe0 d8dde4'))) look.pattern = 'plain';
      }
      if (chance(0.5)) {
        // The cord lies flat on a shirt, but would sink into a blouse.
        if (pieces.has('shirt') && accent(hex('2c5fa3 b0343a 2f7a5c 22252b'))) wear('lanyard');
      } else if (chance(0.6) && accent(BAGS)) wear(woman ? 'tote' : 'backpack');
      break;
    case 'jogger':
      look.legs = 'jog';
      look.left = look.right = 'jog';
      look.stoop = 0.1;
      look.pace = 2.5 + random() * 0.8;
      look.girth = Math.min(look.girth, 1.02);
      look.top = pick(random, SPORT);
      look.bottom = pick(random, hex('17181b 22304a 2d2f34 4a2f5a'));
      look.shoes = pick(random, SPORT);
      if (scarf) wear('shirt', 'leggings');
      else if (woman) wear(chance(0.6) ? 'singlet' : 'tee', chance(0.6) ? 'leggings' : 'shorts');
      else wear(chance(0.35) ? 'singlet' : 'tee', 'shorts');
      if (chance(0.25) && accent(SPORT)) wear('cap');
      break;
    case 'cyclist':
    case 'courier':
      look.legs = 'cycle';
      look.left = look.right = 'handlebar';
      look.stoop = 0.52;
      look.pace = role === 'courier' ? 4.8 + random() : 3.6 + random() * 1.6;
      look.accent = role === 'courier' ? pick(random, hex('2f7d6b d06a2c 3558a0')) : pick(random, SPORT);
      look.top = role === 'courier' ? look.accent : pick(random, [...SPORT, ...CASUAL_TOP]);
      wear('bicycle', scarf ? 'shirt' : 'tee', chance(0.6) && !scarf ? 'shorts' : 'trousers');
      if (!scarf) {
        pieces.delete('turban');
        if (!pieces.has('ponytail')) pieces.delete('shortHair');
        wear('helmet');
      }
      if (role === 'courier') wear('deliveryBox');
      break;
    default: {
      const traditional = role !== 'tourist' && !child && chance(elder ? 0.5 : 0.3);
      if (scarf) {
        wear(traditional || chance(0.5) ? 'tunic' : 'shirt', chance(0.6) ? 'longSkirt' : 'trousers');
        look.top = pick(random, [...SOFT, ...BRIGHT]);
        if (pieces.has('longSkirt') && pieces.has('tunic')) look.bottom = look.top;
        // The print shares the scarf's colour.
        if (chance(0.45)) look.pattern = 'batik';
      } else if (group === 'c' && woman && traditional) {
        look.top = pick(random, BRIGHT);
        look.bottom = chance(0.5) ? look.top : pick(random, SOFT);
        accent(BRIGHT);
        wear('drape');
        if (chance(0.35)) wear('blouse', 'longSkirt');
        else wear('tunic', 'leggings');
      } else if (group === 'b' && !woman && traditional) {
        look.top = look.bottom = pick(random, SOFT);
        wear('tunic', 'trousers');
      } else if (woman) {
        if (elder) {
          wear('blouse', 'cropped');
          if (chance(0.7) && accent(BRIGHT)) look.pattern = 'batik';
          look.bottom = pick(random, hex('22252b 3a3f47 4a3b4f 5c5148'));
        } else {
          wear(chance(0.45) ? 'tee' : 'blouse', pick(random, ['shorts', 'shorts', 'skirt', 'trousers', 'cropped', 'longSkirt'] as const));
          // A dress is a top and skirt of one colour.
          if ((pieces.has('skirt') || pieces.has('longSkirt')) && chance(0.6)) {
            look.bottom = look.top = pick(random, [...BRIGHT, ...SOFT]);
          } else if (chance(0.15) && accent(CASUAL_TOP)) look.pattern = 'stripes';
        }
      } else {
        wear(role === 'evening' && chance(0.5) ? 'shirt' : 'tee', chance(role === 'tourist' ? 0.75 : elder ? 0.6 : 0.5) ? 'shorts' : 'trousers');
        if (chance(role === 'tourist' ? 0.2 : 0.14) && accent(BRIGHT)) look.pattern = pick(random, ['stripes', 'checks', 'batik'] as const);
      }
      if (role === 'student') {
        look.scale *= 0.95;
        if (accent(BAGS)) wear('backpack');
      }
      if (role === 'tourist') {
        look.pace = 0.85 + random() * 0.3;
        if (chance(0.35) && accent(hex('e9dcc0 d9c49a f1ede2 5b6b7d'))) {
          if (woman) wear('sunHat');
          else wear('cap');
          pieces.delete('curls');
        } else if (chance(0.45) && accent(BAGS)) wear('backpack');
        if (chance(0.3)) wear('phone');
      } else if (chance(0.3) && accent(woman ? [...BAGS, ...SOFT] : BAGS)) wear(woman ? 'tote' : 'backpack');
      else if (chance(0.25) && accent(hex('d9d4c8 c9463f f2f2ee 3f8a5c'))) wear('shopping');
    }
  }

  if (elder) {
    look.pace = 0.7 + random() * 0.3;
    look.stoop = 0.05 + random() * 0.12;
    look.scale *= 0.96;
  }
  if (child) {
    look.scale = 0.62 + random() * 0.18;
    look.head = 1.32 - (look.scale - 0.62) * 0.9;
    look.girth = 0.92 + random() * 0.1;
    look.pace = 1.05;
    for (const p of ['tote', 'shopping', 'drape'] as const) pieces.delete(p);
    look.top = pick(random, [...BRIGHT, ...SPORT]);
  }
  if (!active && chance(elder ? 0.45 : 0.24)) wear('glasses');

  // The sun is strong enough for umbrellas on a clear day.
  if (!active && !child && !pieces.has('phone') && chance(woman ? 0.1 : 0.03) && accent(BRIGHT)) {
    wear('umbrella');
    look.right = 'umbrella';
  } else if (!active && !child && !elder && chance(role === 'tourist' ? 0.2 : 0.17)) {
    wear('phone');
    look.right = 'phone';
  }
  if (pieces.has('tote') && look.left === 'swing' && chance(0.3)) look.left = 'strap';
  if (pieces.has('phone') && look.right === 'swing') pieces.delete('phone');
  // Pictures go on plain T-shirts, in ink that stands out from the cloth.
  if (pieces.has('tee') && look.pattern === 'plain' && !pieces.has('backpack') && role !== 'courier' && chance(child ? 0.6 : 0.4)) {
    const t = look.top;
    const bright = ((t >> 16) & 255) * 0.3 + ((t >> 8) & 255) * 0.59 + (t & 255) * 0.11;
    if (accent(bright > 135 ? hex('23303f 7a2f2a 1f4a44 3a2f52') : hex('f2ead8 f0c95a e9e9e6'))) look.pattern = pick(random, PRINTS);
  }
  look.mask = maskOf(pieces);
  return look;
}

export const withPiece = (mask: number, piece: Piece, on = true): number => {
  const bit = maskOf([piece]);
  return (on ? mask | bit : (mask & ~bit) | maskOf([])) >>> 0;
};

/** How the shader wants a pose: four bits each for legs, left arm, right arm and pattern. */
export const poseBits = (legs: Legs, left: Arms, right: Arms, pattern: Pattern): number =>
  LEGS[legs] | (ARMS[left] << 4) | (ARMS[right] << 8) | (PATTERNS[pattern] << 12);
