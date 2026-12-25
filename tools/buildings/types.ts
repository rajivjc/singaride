/**
 * The kinds of ordinary buildings that stand on street after street here. An entry in
 * surveys/ can start from one with `like`, and `typical` gives one to a building that
 * nobody has looked at yet.
 *
 * Each is what such buildings have in common, so sizes and colours are the usual ones,
 * not those of one building. Upper floors are the ones that repeat.
 */
import { pick } from './look.ts';
import type { Building, Design, Floor, Section } from './survey-format.ts';

const shops = (height: number, more: Partial<Floor> = {}): Floor => ({ height, kind: 'shops', canopy: 1.4, ...more });

/** Shops behind a covered walk, which most blocks on main roads have. */
const WALK = (height: number): Floor => ({ height, kind: 'columns', deep: 2.4 });

const kinds = {
  /** Shops with three or four storeys of flats above, and a stair with vent blocks. 1950s and 1960s. */
  'walk-up-1960s': {
    height: 14,
    design: [{
      wall: '#ddd6c6', trim: '#c9c2b3', glass: '#6f8187', finish: 'paint', bay: 3.2,
      sections: [
        { floors: [WALK(3.8), { height: 3.2, times: 3, kind: 'holes', window: { wide: 2.2, high: 1.4, sill: 0.9 }, panes: [4, 1], deep: 0.2, ledge: { out: 0.6, high: 0.1, at: 'top', whole: true } }] },
        { wide: 2.6, out: 0.25, rise: 1.6, floors: [{ height: 3.8, kind: 'blank' }, { height: 3.2, times: 3, kind: 'louvres' }] },
      ],
    }],
    top: { parapet: { high: 0.9 } },
  },
  /** The same age, with a balcony to every flat, long since glazed in on some floors. */
  'balcony-flats-1960s': {
    height: 14,
    design: [{
      wall: '#e2dccd', trim: '#f0ebe0', glass: '#75868a', finish: 'paint', bay: 4.2,
      floors: [shops(3.8), { height: 3.2, times: 3, kind: 'balconies', window: { wide: 2.8, high: 2.2, sill: 0.1 }, panes: [3, 1], deep: 0.3, ledge: { out: 1.1, high: 0.12, at: 'sill' } }],
    }],
    top: { parapet: { high: 0.8 }, cornice: { out: 0.5, high: 0.14 } },
  },
  /** Small tiles, and long windows set deep between plain bands. 1970s and 1980s offices. */
  'strip-office-1970s': {
    height: 22,
    design: [{
      wall: '#cfc6b4', trim: '#b5ad9d', glass: '#3a474e', finish: 'tiles', bay: 1.5, ends: [1, 1],
      floors: [{ height: 4.2, kind: 'columns', bay: 4.5 }, { height: 3.6, times: 5, kind: 'strip', window: { high: 1.6, sill: 1 }, deep: 0.6 }],
    }],
    top: { parapet: { high: 1.1 } },
  },
  /** Upright concrete ribs against the sun, windows between them. 1970s. */
  'ribbed-office-1970s': {
    height: 22,
    design: [{
      wall: '#c4bfb3', trim: '#d8d3c7', glass: '#46545b', finish: 'concrete', bay: 1.8, ribs: { wide: 0.25, out: 0.45 },
      floors: [{ ...WALK(4.4), bay: 3.6 }, { height: 3.5, times: 5, kind: 'holes', window: { wide: 1.4, high: 1.8, sill: 0.8 }, deep: 0.25 }],
    }],
    top: { parapet: { high: 1.2 }, band: { high: 0.8, colour: '#b8b2a5' } },
  },
  /** A square grid of slabs and fins, with the glass well behind it. 1970s and 1980s. */
  'sunbreaker-block-1970s': {
    height: 18,
    design: [{
      wall: '#d5cfbf', trim: '#e0dbcf', glass: '#4b5a60', finish: 'paint', bay: 3, ribs: { wide: 0.2, out: 0.7 },
      floors: [WALK(4), { height: 3.4, times: 4, kind: 'holes', window: { wide: 2.5, high: 1.8, sill: 0.8 }, panes: [2, 1], deep: 0.2, ledge: { out: 0.7, high: 0.12, at: 'top', whole: true } }],
    }],
    top: { parapet: { high: 0.9 } },
  },
  /** One shophouse plot or two, rebuilt as offices with a flat glass front. 1990s and later. */
  'infill-office-1990s': {
    height: 19,
    design: [{
      wall: '#c8cbca', trim: '#8f9698', glass: '#5d7480', finish: 'metal', bay: 1.5, ends: [0.5, 0.5],
      floors: [{ height: 4.4, kind: 'lobby', canopy: 1.5, sign: 0.45 }, { height: 3.6, times: 4, kind: 'glass', panes: [1, 2] }],
    }],
    top: { band: { high: 0.9, colour: '#a7adae' } },
  },
  /** Glass from floor to floor in thin frames. The usual office of the 1990s and later. */
  'glass-office-2000s': {
    height: 29,
    design: [{
      wall: '#a9b1b4', trim: '#8d979b', glass: '#5c7684', finish: 'metal', bay: 1.5, ends: [0.8, 0.8],
      floors: [{ height: 5, kind: 'lobby', canopy: 2 }, { height: 3.9, times: 6, kind: 'glass', panes: [1, 2] }],
    }],
    top: { band: { high: 1.2, colour: '#a7adae' } },
  },
  /** Flat aluminium panels round square windows. 1980s to 2000s. */
  'panel-office-1990s': {
    height: 26,
    design: [{
      wall: '#d3d1ca', trim: '#a9a7a0', glass: '#53656f', finish: 'metal', bay: 2.4, ends: [0.8, 0.8],
      floors: [{ height: 4.8, kind: 'lobby', canopy: 2 }, { height: 3.6, times: 6, kind: 'holes', window: { wide: 1.8, high: 1.9, sill: 0.8 }, panes: [2, 1], deep: 0.12 }],
    }],
    top: { parapet: { high: 1.2 } },
  },
  /** Small hotel: the same narrow window for every room, over a glazed lobby. */
  'budget-hotel-2000s': {
    height: 26,
    design: [{
      wall: '#dcd7cc', trim: '#8a8781', glass: '#4f5f67', finish: 'paint', bay: 3.3, ends: [0.6, 0.6],
      floors: [{ height: 4.6, kind: 'lobby', canopy: 2.4, sign: 0.7 }, { height: 3.1, times: 7, kind: 'holes', window: { wide: 1.5, high: 1.6, sill: 0.8 }, deep: 0.15, ledge: { out: 0.35, high: 0.08, at: 'sill', whole: true } }],
    }],
    top: { parapet: { high: 1.2 } },
  },
  /** Private flats: glass balconies in front of glass doors. 2000s and later. */
  'balcony-condo-2000s': {
    height: 31,
    design: [{
      wall: '#e3e0d8', trim: '#a7a49d', glass: '#8aa3ab', finish: 'paint', bay: 4.2,
      sections: [
        { floors: [{ height: 4.5, kind: 'lobby' }, { height: 3.3, times: 8, kind: 'balconies', window: { wide: 3.7, high: 2.5, sill: 0 }, panes: [3, 1], deep: 0.9, ledge: { out: 0.7, high: 0.16, at: 'sill', whole: true } }] },
        { wide: 3.4, out: 0.4, rise: 1.4, bay: 3.4, floors: [{ height: 4.5, kind: 'blank' }, { height: 3.3, times: 8, kind: 'holes', window: { wide: 1.3, high: 1.7, sill: 0.7 }, deep: 0.12 }] },
      ],
    }],
    top: { parapet: { high: 1.1 } },
  },
  /** Round corners and long mouldings of the 1930s, with steel windows. */
  'deco-flats-1930s': {
    height: 11,
    design: [{
      wall: '#ebe4d2', trim: '#f3eee1', glass: '#5b6b6d', finish: 'paint', bay: 3, ends: [0.8, 0.8],
      floors: [shops(4), { height: 3.6, times: 2, kind: 'holes', window: { wide: 1.8, high: 1.5, sill: 0.9 }, panes: [4, 3], deep: 0.15, ledge: { out: 0.55, high: 0.12, at: 'top', whole: true } }],
    }],
    top: { parapet: { high: 1.4 }, cornice: { out: 0.35, high: 0.2 } },
  },
  /** Open corridors along the whole front, with a solid rail. Schools and old public buildings. */
  'corridor-school': {
    height: 15,
    design: [{
      wall: '#e6dfcc', trim: '#cfc6b0', glass: '#6d7f84', finish: 'paint', bay: 3.6,
      floors: [{ height: 3.8, kind: 'columns' }, { height: 3.6, times: 3, kind: 'openings', window: { wide: 3.1, high: 2.1, sill: 1.1 }, deep: 0.3 }],
    }],
    top: { cornice: { out: 0.8, high: 0.16 } },
  },
  /** Workshops with roller shutters, and offices or stores above. */
  'workshop-1970s': {
    height: 12,
    design: [{
      wall: '#cdc9bd', trim: '#b2aea3', glass: '#67767a', finish: 'paint', bay: 4,
      floors: [{ height: 4.4, kind: 'shutters', canopy: 1 }, { height: 3.6, times: 2, kind: 'strip', window: { high: 1.2, sill: 1.1 }, panes: [3, 1], deep: 0.15, ledge: { out: 0.5, high: 0.1, at: 'top' } }],
    }],
    top: { parapet: { high: 0.8 } },
  },
} satisfies Record<string, Partial<Building>>;

export type Type = keyof typeof kinds;
export const TYPES: Record<string, Partial<Building>> = kinds;

/** Paint that each kind is usually seen in: wall, then trim. */
const PAINTS: Record<Type, readonly (readonly [wall: string, trim: string, second?: string])[]> = {
  'walk-up-1960s': [['#dedcd4', '#a9b3b0', '#a3b8b4'], ['#e0d9c8', '#c9c2b3', '#b98f72'], ['#cdd8d0', '#b4bfbd'], ['#dfc9a4', '#cdbd9b', '#e6dfcf'], ['#d9bcae', '#efe8dc'], ['#dcdbd6', '#8f9698', '#8a9aa3']],
  'balcony-flats-1960s': [['#e3e2dc', '#f0eee8', '#a98a72'], ['#cbd6d6', '#ebe8de', '#7f979c'], ['#dfd6c4', '#efe8da', '#b27d62'], ['#d6d5d0', '#a9a69e', '#6f7a7e']],
  'strip-office-1970s': [['#c9cbc8', '#aeb3b1'], ['#8b7564', '#a8937f'], ['#cdc5b5', '#b5ad9d'], ['#b9bfc1', '#d5d8d7'], ['#a8917c', '#cdbba6'], ['#7f9088', '#b7c0b9']],
  'ribbed-office-1970s': [['#bdbab0', '#cfccc3'], ['#b0a291', '#cbbfae'], ['#a9adab', '#bfc3c1'], ['#96877a', '#b5a798']],
  'sunbreaker-block-1970s': [['#c9c3b4', '#d8d3c7'], ['#b9c8c3', '#d9e0da'], ['#d8c6a8', '#e4decf'], ['#c8c5bd', '#8e8c86'], ['#b7867a', '#dcd0c6']],
  'infill-office-1990s': [['#cdd0d0', '#8f9698'], ['#8a7c70', '#b3aaa0'], ['#7d8385', '#b4b9ba'], ['#bdb8ae', '#6f6a62']],
  'glass-office-2000s': [['#a9b1b4', '#8d979b'], ['#c4c8c8', '#a2a9ab'], ['#6f787c', '#8d979b']],
  'panel-office-1990s': [['#c9ccce', '#9ba1a4'], ['#a68f80', '#8a7668'], ['#b5bcc0', '#8a9297'], ['#cfc6b8', '#a39a8c'], ['#83898c', '#a5abad']],
  'budget-hotel-2000s': [['#dddcd8', '#7f8182'], ['#c3c7c8', '#5f6668'], ['#cbb299', '#6f5d50'], ['#9a8f86', '#cfc9c1']],
  'balcony-condo-2000s': [['#e3e3df', '#c9c9c5', '#7a6152'], ['#dddcd6', '#c4c1b9', '#6d7478'], ['#dce0df', '#bfc7c8', '#7f9aa8'], ['#d6cfc3', '#bdb4a6', '#94705a'], ['#e0ddd4', '#8b8478', '#a89c8a']],
  'deco-flats-1930s': [['#ebe7db', '#f1eee5'], ['#e6dabd', '#f1eadb'], ['#c9d6cd', '#eeece3'], ['#e4d2c2', '#f0e9de']],
  'corridor-school': [['#e6e2d6', '#cfc9ba'], ['#e6e6e0', '#8fa9a6'], ['#e6d9bc', '#b98f63']],
  'workshop-1970s': [['#cfcdc5', '#b2aea3'], ['#c1c9c9', '#a3adad'], ['#d2cab6', '#b7ad95']],
};

/** Glass by day: a little green or blue, never as dark as a hole. */
const GLAZING = ['#86a09f', '#7f9aa6', '#8fa3a6', '#7d9490'] as const;
/** Behind some windows a blind or curtain is drawn. */
const CURTAINS = ['#cdc8bb', '#b9b3a6', '#a9b4b4'] as const;

/** What is known about a building before anyone has looked at it. */
export interface Unseen {
  /** Metres from the ground to the roof. */
  height: number;
  /** The same for the highest part of the building, when it has several. */
  tallest?: number;
  /** Outline in square metres. */
  size: number;
  /** The map's class, such as "school", and its name. */
  use: string;
  name: string;
  /** Any fixed number for this building, so that it always turns out the same. */
  hash: number;
  /** The same for everything within a street corner or two, because neighbours were often built in the same years. */
  around: number;
  /** Whether it stands on a main road or among shophouses, where the ground floor is let to shops. Elsewhere people live. */
  busy: boolean;
  /** Whether some wall faces a proper street. A building with only service lanes round it has its front there. */
  street: boolean;
  /** Whether another part of the building stands where a covered walk would be. */
  walled: boolean;
}

type Kinds = readonly [Type, ...Type[]];

/** What such buildings are, the likeliest first. */
function likely({ height: own, tallest, size, use, name, busy }: Unseen): Kinds | null {
  const height = Math.max(own, tallest ?? 0);
  const words = `${use} ${name}`.toLowerCase();
  if (own < 7 || height > 45 || size < 60) return null;
  if (/school|college|university|academy|kindergarten/.test(words)) return height < 24 ? ['corridor-school'] : ['panel-office-1990s'];
  if (/hotel|hostel|suites|\binn\b/.test(words)) return height < 14 ? ['deco-flats-1930s', 'infill-office-1990s'] : ['budget-hotel-2000s'];
  if (/apartment|residen|condo|mansion|court\b|loft/.test(words)) {
    if (height > 20) return ['balcony-condo-2000s'];
    return size > 1800 ? ['balcony-condo-2000s', 'balcony-flats-1960s'] : ['balcony-flats-1960s', 'walk-up-1960s', 'balcony-condo-2000s'];
  }
  if (/industrial|warehouse|factory|workshop/.test(words)) return height < 20 ? ['workshop-1970s'] : ['strip-office-1970s'];
  if (/hospital|clinic|government|public|civic|library/.test(words)) return ['panel-office-1990s', 'strip-office-1970s'];
  // A name like this is an office's or a club's, also on a quiet road.
  const flats = !busy && !/building|centre|center|tower|square|plaza|mall|theatre|court|guild|associat|society|council|bank|museum|studio|hall\b/.test(words);
  if (flats && height >= 12) return size < 1800 ? ['balcony-condo-2000s', 'balcony-flats-1960s', 'walk-up-1960s'] : ['balcony-condo-2000s', 'panel-office-1990s'];
  // A large plot was built on by one owner at one time, so it is no row of flats and no single shop.
  if (size > 1800) return height < 12 ? null : ['strip-office-1970s', 'glass-office-2000s', 'panel-office-1990s', 'sunbreaker-block-1970s', 'ribbed-office-1970s'];
  if (height < 12) return busy ? ['walk-up-1960s', 'deco-flats-1930s', 'infill-office-1990s'] : ['workshop-1970s', 'walk-up-1960s'];
  if (height < 19) {
    return size < 260
      ? ['infill-office-1990s', 'walk-up-1960s', 'strip-office-1970s', 'balcony-flats-1960s']
      : ['walk-up-1960s', 'sunbreaker-block-1970s', 'strip-office-1970s', 'balcony-flats-1960s'];
  }
  return ['strip-office-1970s', 'glass-office-2000s', 'panel-office-1990s', 'ribbed-office-1970s', 'glass-office-2000s', 'sunbreaker-block-1970s', 'infill-office-1990s'];
}

/** Two in three buildings are what most around them are, and the others are the next likely thing. */
const settleOn = <T>(list: readonly T[], { hash, around }: Unseen): T => pick(list, (around % 7) + (hash % 3 === 0 ? 1 : 0));

/** Paint that has faded a little more or less than next door's. */
function faded(colour: string, by: number): string {
  const n = parseInt(colour.slice(1), 16);
  const part = (shift: number): string => Math.round(Math.min(238, ((n >> shift) & 255) * by)).toString(16).padStart(2, '0');
  return `#${part(16)}${part(8)}${part(0)}`;
}

/** Changes how often the upper floors repeat, so that they fill the height at about their usual size. */
export function fit(floors: Floor[], height: number): Floor[] {
  const still = floors.filter((f) => !f.times).reduce((sum, f) => sum + f.height, 0);
  const rows = floors.filter((f) => f.times);
  const usual = rows.reduce((sum, f) => sum + f.height * f.times!, 0);
  if (!usual) return floors;
  const more = Math.max(0, height - still) / usual;
  return floors.map((f) => (f.times ? { ...f, times: Math.max(1, Math.round(f.times * more)) } : f));
}

const HOMES = new Set<Type>(['balcony-condo-2000s', 'balcony-flats-1960s', 'walk-up-1960s']);

/** The wall on a service lane: a few small windows, doors for goods, and vents. */
function backOf(height: number, first: number): Section[] {
  const above = (floor: Partial<Floor>): Floor[] => fit([{ height: first, kind: 'blank' }, { height: 3.4, times: 3, kind: 'holes', window: { wide: 1.1, high: 1.1, sill: 1.1 }, deep: 0.12, ...floor }], height);
  const over = (ground: Partial<Floor>, floor: Partial<Floor> = {}): Floor[] => above(floor).map((f, i) => (i ? f : { ...f, ...ground }));
  return [
    { bay: 3.6, floors: over({ kind: 'holes', window: { wide: 0.9, high: 0.6, sill: 2.3 } }) },
    { wide: 3.6, bay: 3.6, floors: over({ kind: 'shutters' }) },
    { wide: 2.2, bay: 2.2, floors: over({ kind: 'louvres' }, { kind: 'louvres' }) },
    { wide: '1/3', bay: 4.2, floors: over({ kind: 'blank' }) },
  ];
}

/** A likely front for a building that nobody has surveyed, or null where the older patterns do better. */
export function typical(unseen: Unseen): (Building & { garden: boolean }) | null {
  const types = likely(unseen);
  if (!types) return null;
  const type = settleOn(types, unseen);
  const base: Partial<Building> = kinds[type];
  const { hash, height } = unseen;
  // All the paints of a kind are calm enough to stand beside each other.
  const [paint, edging, second] = pick(PAINTS[type], hash >>> 9);
  const by = 0.88 + ((hash >>> 17) % 13) / 100;
  const wall = faded(paint, by);
  // In full sun pale paint turns white, so no edging is quite as pale as its paint card.
  const trim = faded(edging, 0.88);
  const glass = pick(GLAZING, hash >>> 11);
  const lived = HOMES.has(type) && (!unseen.busy || type === 'balcony-condo-2000s');
  const curtains = HOMES.has(type) || type === 'budget-hotel-2000s' ? [glass, glass, faded(glass, 0.9), pick(CURTAINS, hash >>> 15)] : undefined;
  // Where people live, the ground floor has windows and one entrance, not a row of shops.
  const home = (floors: Floor[], entrance = false): Floor[] => floors.map((f, i): Floor => {
    if (i) return f;
    return { height: f.height, ...(entrance ? { kind: 'lobby' } : { kind: 'holes', window: { wide: 2, high: 1.5, sill: 1.1 }, bay: 4 }) };
  });
  const upper = (floors: Floor[]): Floor[] => fit(floors, height).map((f, i): Floor => {
    if (!i) return unseen.walled && f.kind === 'columns' ? shops(f.height) : f;
    return f.kind === 'holes' && curtains ? { ...f, mix: curtains } : f;
  });
  const design = base.design!.map((d): Design => {
    const { floors, sections, ...rest } = d;
    let parts = sections?.map((s): Section => ({ ...s, ...(s.wide && second && { wall: faded(second, by) }), ...(s.floors && { floors: upper(s.floors) }) }));
    if (parts && hash >>> 13 & 1) parts.reverse();
    // A long front has several stairs or bays.
    if (parts) parts = Array.from({ length: Math.max(1, Math.min(4, Math.round(Math.sqrt(unseen.size) / 13))) }, () => parts!).flat();
    if (lived) {
      // One bay, 5 m wide, has the entrance.
      const own = floors ? upper(floors) : parts!.find((s) => !s.wide)!.floors!;
      const bays = parts?.map((s): Section => ({ ...s, floors: home(s.floors!) })) ?? [{ floors: home(own) }, { wide: '1/4', floors: home(own) }];
      parts = [bays[0]!, { wide: 5, bay: 5, floors: home(own, true) }, ...bays.slice(1)];
    }
    return { ...rest, wall, trim, glass, ...(parts ? { sections: parts } : { floors: upper(floors!) }) };
  });
  if (unseen.street) {
    design[0] = { ...design[0]!, faces: ['a main road', 'a street'] };
    design.push({ wall, trim, glass, finish: 'paint', sections: backOf(height, 3.8) });
  }
  return { ...base, sides: 'same', like: type, height, front: `Nobody has looked at it. Drawn as ${type}.`, known: {}, sources: [], design, garden: lived };
}
