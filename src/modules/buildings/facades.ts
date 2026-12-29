/**
 * The wall and roof patterns that buildings are made of. The tile builder in
 * tools/buildings and the app both read this list, so its order is part of the
 * tile files: add new patterns at the end and rebuild the tiles after a change.
 */
export interface Facade {
  name: string;
  /** Size in metres of one repeat of the pattern. */
  width: number;
  height: number;
  /** Windows across and up in one repeat. Each gets its own blinds, lights and tilt. */
  cells: [number, number];
  /** True when the building's colour tints the glass rather than the solid wall. */
  tinted?: boolean;
}

export const FACADES = [
  { name: 'plain', width: 4, height: 4, cells: [1, 1] },
  // Towers
  { name: 'curtain', width: 6, height: 8, cells: [4, 2], tinted: true },
  { name: 'fins', width: 6, height: 8, cells: [4, 2], tinted: true },
  { name: 'ribbon', width: 9, height: 8, cells: [6, 2] },
  { name: 'grid', width: 7.2, height: 7.6, cells: [2, 2] },
  { name: 'punched', width: 7.2, height: 6.8, cells: [2, 2] },
  { name: 'condo', width: 9, height: 6.4, cells: [3, 2] },
  { name: 'hdb', width: 9, height: 5.6, cells: [3, 2] },
  // Shophouses
  { name: 'shutters', width: 5.4, height: 3.8, cells: [3, 1] },
  { name: 'arches', width: 5.4, height: 3.8, cells: [3, 1] },
  { name: 'deco', width: 5.4, height: 3.8, cells: [2, 1] },
  { name: 'shopfront', width: 5.4, height: 3.6, cells: [3, 1] },
  // Street level
  { name: 'lobby', width: 8, height: 6, cells: [4, 1] },
  { name: 'mall', width: 12, height: 5.5, cells: [4, 1] },
  { name: 'carpark', width: 8, height: 6, cells: [2, 2] },
  // Older stone buildings
  { name: 'colonial', width: 8.4, height: 5, cells: [2, 1] },
  { name: 'arcade', width: 4.2, height: 5.2, cells: [1, 1] },
  { name: 'police', width: 7, height: 4.4, cells: [2, 1] },
  { name: 'church', width: 5, height: 9, cells: [1, 1] },
  // Surfaces
  { name: 'tiles', width: 2.4, height: 2.4, cells: [1, 1] },
  { name: 'roof', width: 12, height: 12, cells: [1, 1] },
  { name: 'brick', width: 2.4, height: 2.4, cells: [1, 1] },
  { name: 'planting', width: 4, height: 4, cells: [1, 1] },
  { name: 'metal', width: 3, height: 3, cells: [1, 1] },
  { name: 'greenhouse', width: 6, height: 6, cells: [2, 2], tinted: true },
  { name: 'columns', width: 5, height: 10, cells: [1, 1] },
  // Shop signs, SIGNS.across by SIGNS.up of them. The board takes the paint, the lettering is white.
  { name: 'signs', width: 4, height: 4, cells: [1, 1] },
  // More mid-rise blocks, the kind that lines most streets here
  { name: 'sunshade', width: 9, height: 7.2, cells: [6, 2] },
  { name: 'panels', width: 10.8, height: 7.2, cells: [6, 2] },
  { name: 'slots', width: 7.2, height: 7.2, cells: [4, 2] },
  { name: 'strata', width: 9.6, height: 6.8, cells: [4, 2] },
  { name: 'terrace', width: 9, height: 7.2, cells: [4, 2] },
  // Particular towers
  { name: 'climbers', width: 7.2, height: 7.2, cells: [4, 2] },
  { name: 'honeycomb', width: 5.2, height: 9, cells: [2, 2] },
  // Polished metal in the paint's colour: domes, finials.
  { name: 'gold', width: 2, height: 2, cells: [1, 1] },
  // Downtown towers
  { name: 'granite', width: 6, height: 8, cells: [4, 2] },
  { name: 'alloy', width: 6, height: 8, cells: [4, 2] },
  { name: 'spandrel', width: 6, height: 8, cells: [4, 2], tinted: true },
  { name: 'louvred', width: 6, height: 8, cells: [4, 2] },
  { name: 'foyer', width: 12, height: 9, cells: [6, 1] },
  { name: 'sheer', width: 6, height: 8, cells: [4, 2], tinted: true },
  { name: 'mullions', width: 6, height: 8, cells: [4, 2], tinted: true },
  { name: 'shelves', width: 9, height: 8, cells: [3, 2], tinted: true },
  // HDB blocks: the wall behind the common corridor, the window side, and things on the void deck
  { name: 'hdb-corridor', width: 10.5, height: 2.8, cells: [3, 1] },
  { name: 'hdb-windows', width: 10.8, height: 5.6, cells: [3, 2] },
  { name: 'lift-lobby', width: 6, height: 3.4, cells: [2, 1] },
  { name: 'letterboxes', width: 2.4, height: 1.2, cells: [1, 1] },
  // Letters and numbers, GLYPHS.across by GLYPHS.up of them, in the second colour on the paint.
  { name: 'glyphs', width: 8, height: 5, cells: [1, 1] },
  // Low blocks along the big roads
  { name: 'breeze', width: 7.2, height: 7.2, cells: [4, 2] },
  { name: 'blades', width: 9, height: 7.2, cells: [6, 2] },
  { name: 'hanging', width: 10.8, height: 7.2, cells: [9, 2] },
  { name: 'mosaic', width: 9.6, height: 7.2, cells: [8, 2] },
  // Advertisements, POSTERS.across by POSTERS.up of them, in the second colour and white.
  { name: 'posters', width: 8, height: 8, cells: [1, 1] },
  { name: 'more-posters', width: 8, height: 8, cells: [1, 1] },
  // HDB blocks from about 2000 on, and more for the void deck: its floor, a painted wall and notice boards
  { name: 'hdb-modern', width: 10.8, height: 5.6, cells: [3, 2] },
  { name: 'void-floor', width: 6, height: 6, cells: [1, 1] },
  { name: 'mural', width: 8, height: 2.6, cells: [1, 1] },
  { name: 'notices', width: 2.4, height: 1.2, cells: [1, 1] },
  // Photos of food for hawker stalls, DISHES.across by DISHES.up of them. The paint is the food's, and the second colour what goes on top.
  { name: 'dishes', width: 8, height: 8, cells: [1, 1] },
  // Sides and backs of shophouses: few windows, small ones, and never two walls alike
  { name: 'back-shutters', width: 9.6, height: 6.8, cells: [4, 2] },
  { name: 'back-casements', width: 9.6, height: 6.8, cells: [4, 2] },
  // Not for walls: bumps, stains and cracks that the material lays over every painted wall. See drawPlaster in art.ts.
  { name: 'plaster', width: 4, height: 4, cells: [1, 1] },
] as const satisfies readonly Facade[];

/** Made-up shops: local food, trades, and the crew that built this. */
export const SIGNS = {
  across: 4,
  up: 8,
  names: [
    'KOPITIAM', 'PRATA', 'SATAY', 'LAPIS & CO', 'KAYA TOAST', 'CHENDOL', 'OTAH OTAH', 'ROJAK',
    'KACANG PUTEH', 'KOPI-O', 'TEH TARIK', 'CHICKEN RICE', 'LAKSA', 'NASI LEMAK', 'BAK KUT TEH', 'POPIAH',
    'TAILOR', 'CLAN HALL', 'TEA MERCHANT', 'BATIK', 'BICYCLES', 'BOOKS', 'BARBER', 'FLORIST',
    'SPICES', 'GOLDSMITH', 'CLOCKS', 'HARDWARE', 'MEDICAL HALL', 'PROVISIONS', 'ICE KACANG', 'KUEH',
  ],
} as const;

/** Invented advertisements, each twice as tall as it is wide. */
export const POSTERS = { across: 4, up: 2 } as const;

/** Made-up photos of dishes, as they hang over hawker stalls. */
export const DISHES = {
  across: 4,
  up: 4,
  names: [
    'chicken-rice', 'laksa', 'dry-noodles', 'satay', 'nasi-lemak', 'prata', 'carrot-cake', 'fish-soup',
    'ice-kacang', 'kopi', 'roast-duck', 'fried-noodles', 'curry', 'kueh', 'dumplings', 'fruit',
  ],
} as const;
export type Dish = (typeof DISHES.names)[number];

/** Block numbers and street names. Read along each row, from the bottom row up. */
export const GLYPHS = { across: 8, up: 5, letters: "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ.-'&" } as const;

export type FacadeName = (typeof FACADES)[number]['name'];

const ids = new Map<string, number>(FACADES.map((f, i) => [f.name, i]));
export const facadeId = (name: FacadeName): number => ids.get(name)!;
export const facade = (name: FacadeName): Facade => FACADES[facadeId(name)]!;

/** Second colours: shutters, doors, panels, planting. Order matters, as above. */
export const ACCENTS = [
  '#dedacd', // trim white
  '#2f5d50', // shutter green
  '#2c4a6b', // shutter blue
  '#6b3a2a', // timber
  '#8f2f2a', // oxblood
  '#3f8f8a', // turquoise
  '#c98a2b', // ochre
  '#4a4f54', // charcoal
  '#5f8a45', // planting
  '#7b6a9a', // mauve
  '#d0d4d6', // aluminium
  '#c65f3f', // coral
  '#66703c', // olive
  '#3f5a2e', // moss
  '#dedacd', // lamp: trim white, and the paint itself shines after dark
  '#dedacd', // floodlit: trim white, and the paint is lit from below after dark
  '#dedacd', // window: trim white, and a warm room shines through after dark
] as const;

export const ACCENT = {
  white: 0, green: 1, blue: 2, timber: 3, oxblood: 4, turquoise: 5,
  ochre: 6, charcoal: 7, planting: 8, mauve: 9, aluminium: 10, coral: 11, olive: 12, moss: 13, lamp: 14, floodlit: 15, window: 16,
} as const;

/**
 * Each corner's colour carries two numbers. The part from 0 to 1 is the colour
 * (sRGB), and the multiple of two on top is, for red, green and blue in turn: the
 * pattern, a random number for the building, and the second colour.
 */
export const COLOUR_STEP = 2;
export const SEEDS = 128;
/** Added to the accent's number for a surface that lies on another one: see tools/buildings/settle.ts. */
export const ON_TOP = 32;
