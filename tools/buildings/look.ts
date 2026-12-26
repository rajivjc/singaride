/** Decides what each building looks like from what the map knows about it. */
import type { FacadeName } from '../../src/modules/buildings/facades.ts';
import { ACCENT, SEEDS } from '../../src/modules/buildings/facades.ts';
import type { Correction, Feature } from './city.ts';

export type Kind =
  | 'shophouse' | 'tower' | 'block' | 'house' | 'pavilion' | 'canopy' | 'hut'
  | 'church' | 'mosque' | 'chinese-temple' | 'hindu-temple';

export interface Look {
  kind: Kind;
  wall: FacadeName;
  colour: string;
  accent: keyof typeof ACCENT;
  /** False keeps advertising banners off the front. */
  banners?: boolean;
  /** The street level, when it differs from the floors above. */
  street: FacadeName | null;
  /** False leaves out planters, benches and bollards along the walls: for a building whose sides nobody can reach. */
  furniture?: boolean;
  /** What a shophouse has on the ground floor. A `home` is a terrace house: a porch and a front door, no sign, and only one wall on the street. Left to chance, by district and street, when left out. */
  ground?: 'shop' | 'closed' | 'home';
  /** People live here. A house gets a garden wall, and a shophouse has doors with half-doors, shuttered windows and pots on the ground floor instead of a shop. */
  home?: boolean;
  /** Directions (x east, z south) in which a shophouse has a plain wall, with no shops or windows, for a mural. */
  bare?: [number, number][];
  /** Dark timbers across the pointed gables of a house and its porch. */
  timbers?: boolean;
  roof: 'flat' | 'gable' | 'hip' | 'pyramid' | 'dome' | 'round' | 'slope';
  /** A roof runs along the longer side of a building. `across` turns it, so that the gable is on the long side. */
  ridge?: 'across';
  roofColour: string;
  /** Planted terraces and roof gardens. */
  green: boolean;
  /** 0 to 127. */
  seed: number;
}

/** Painted plaster on conserved shophouses: mostly cream and white, some pastel, and now and then a strong colour. */
export const SHOPHOUSE = [
  '#f2ead8', '#efe3c4', '#f6f3ea', '#ece4d2', '#f3ecda', '#e6ddc6', '#f6f3ea', '#eadfc4', '#dfd9c8', '#f1e6cc',
  '#f4d9a4', '#e9c39a', '#c3d6cb', '#b9d0da', '#e8d5a2', '#dcb6a0', '#d3cfc4', '#a9c4b8',
  '#3f9a97', '#a8452f', '#c9983a', '#3f6b52', '#3d6a8c', '#c46a4a',
];
const SHUTTERS = ['green', 'green', 'blue', 'timber', 'timber', 'oxblood', 'turquoise', 'white', 'charcoal', 'ochre'] as const;
const GLASS = ['#7f9fb0', '#6d8c9c', '#8fa9ad', '#5f7f8c', '#7d9a92', '#93a7b8', '#566d7c', '#a3b4b8'];
const STONE = ['#d9cfbf', '#cfc4b2', '#dcd8cf', '#c7b8a6', '#b9b4ac', '#d8c3b0', '#e4dfd3', '#c9c6c0'];
const PLASTER = ['#d8d3c5', '#d4cfc3', '#cfc2aa', '#d6c3a4', '#c4cac6', '#d9d5c9', '#cfae94', '#b9c4c4', '#c9a27e', '#b7b9a8', '#d9c089'];
const HDB = ['#f1ece0', '#efe2cc', '#e9e6df', '#f0dcc6', '#dfe6e4'];
const HDB_ACCENT = ['coral', 'turquoise', 'ochre', 'blue', 'oxblood', 'mauve'] as const;
/** Old tiles on shophouses, darkened by rain and moss. */
const AGED = ['#8a4d38', '#7a4635', '#91583f', '#6c4436', '#80523f', '#74503f'];
export const TERRACOTTA = ['#a9573a', '#9c4f36', '#b0623f', '#8f4a36', '#a5654a', '#96553f'];

export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  h ^= h >>> 15;
  h = Math.imul(h, 2246822519);
  return (h ^ (h >>> 13)) >>> 0;
}

export const pick = <T>(list: readonly T[], n: number): T => list[n % list.length]!;

/** 0 black to 1 white. */
export function brightness(colour: string): number {
  const n = parseInt(colour.slice(1), 16);
  return ((n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11) / 255;
}

const isColour = (c: string | undefined): c is string => /^#[0-9a-f]{6}$/i.test(c ?? '');
/** The map uses pure colours as shorthand, such as #FF3333 for any tiled roof. */
const isReal = (c: string | undefined): c is string => {
  if (!isColour(c)) return false;
  const n = parseInt(c.slice(1), 16);
  const rgb = [n >> 16, (n >> 8) & 255, n & 255];
  return Math.max(...rgb) - Math.min(...rgb) < 120;
};
const isRed = (c: string | undefined): boolean => {
  if (!isColour(c)) return false;
  const n = parseInt(c.slice(1), 16);
  return (n >> 16) > ((n >> 8) & 255) * 1.35 && (n >> 16) > (n & 255) * 1.35;
};

/** Walls of plants and planted terraces are rare, so only a landmark, a survey or corrections.json gives one. */
export function decide(feature: Feature, owner: Feature, size: number, correction?: Correction): Look {
  const h = hash(owner.id);
  const own = hash(feature.id);
  const name = `${owner.name ?? ''} ${feature.name ?? ''}`.toLowerCase();
  const kindOf = feature.class ?? owner.class ?? '';
  const height = feature.height - feature.base;
  const wallColour = [feature.wallColour, owner.wallColour].find(isReal);
  const roofColour = [feature.roofColour, owner.roofColour].find(isColour);
  const tiled = isRed(roofColour);

  const look: Look = {
    kind: 'block', wall: 'punched', colour: wallColour ?? pick(PLASTER, h), accent: 'charcoal', street: null,
    roof: 'flat', roofColour: '#b3b0a8', green: false, seed: own % SEEDS,
  };
  const shape = feature.roofShape ?? '';
  if (shape === 'hipped') look.roof = 'hip';
  else if (shape === 'gabled') look.roof = 'gable';
  else if (shape === 'pyramidal') look.roof = 'pyramid';
  else if (shape === 'dome') look.roof = 'dome';
  else if (shape === 'round') look.roof = 'round';
  else if (shape === 'skillion') look.roof = 'slope';
  if (look.roof !== 'flat') look.roofColour = tiled ? pick(TERRACOTTA, h) : isReal(roofColour) ? roofColour : '#9aa0a2';

  const set = (changes: Partial<Look>): void => void Object.assign(look, changes);
  const glassy = (): void => set({
    wall: pick(['curtain', 'fins', 'curtain'] as const, h >>> 4),
    colour: wallColour ?? pick(GLASS, h >>> 8), street: 'lobby',
  });

  // The canopy over South Beach has whole towers as its parts, so go by height too.
  if (['roof', 'carport', 'shelter', 'pavilion', 'bridge_structure'].includes(kindOf) && height < 16) {
    set({ kind: 'canopy', wall: 'plain', colour: '#d5d6d3' });
  } else if (/masjid|mosque/.test(name) && !/annexe/.test(name) || kindOf === 'mosque') {
    set({ kind: 'mosque', wall: 'church', colour: wallColour ?? '#f1ecdd', accent: 'green' });
  } else if (/\bsri\b|vinayagar|perumal|mariamman/.test(name)) {
    set({ kind: 'hindu-temple', wall: 'plain', colour: '#efe2c0' });
  } else if (/temple|\btua pek\b|kwan im|tien hock|thian hock/.test(name) || kindOf === 'temple') {
    set({ kind: 'chinese-temple', wall: 'shopfront', colour: '#e6d8bd', accent: 'oxblood', roof: 'gable', roofColour: '#7d5a3c' });
  } else if (/church|cathedral|chapel/.test(name) || kindOf === 'church') {
    set({ kind: 'church', wall: 'church', colour: wallColour ?? '#efeadc', roof: 'gable', roofColour: pick(TERRACOTTA, h) });
  } else if (height < 5 && size < 60) {
    set({ kind: 'hut', wall: 'plain', colour: pick(STONE, h) });
  } else if (/food cent|hawker|market/.test(name) && height < 22) {
    set({ wall: 'carpark', colour: '#e8e2d2', street: null, roofColour: '#a8a59b' });
  } else if (kindOf === 'parking' || /car ?park|parking/.test(name)) {
    set({ wall: 'carpark', colour: pick(STONE, h) });
  } else if (looksLikeShophouse(feature, owner, size, tiled)) {
    set({
      kind: 'shophouse', wall: pick(['shutters', 'arches', 'shutters', 'deco', 'arches'] as const, own >>> 3),
      colour: wallColour && brightness(wallColour) > 0.45 ? wallColour : pick(SHOPHOUSE, own >>> 6),
      accent: pick(SHUTTERS, own >>> 10), street: 'shopfront', roof: 'gable', roofColour: pick(AGED, own >>> 14),
    });
  } else if (/^bl(oc)?k \d|\bhdb\b/.test(name) || (kindOf === 'residential' && height > 20 && size > 700 && !owner.name)) {
    set({ kind: 'tower', wall: 'hdb', colour: pick(HDB, h), accent: pick(HDB_ACCENT, h >>> 5), street: 'carpark' });
  } else if (/hotel|suites|hostel/.test(name) || kindOf === 'hotel') {
    if (height > 24) set({ kind: 'tower', wall: pick(['punched', 'grid', 'slots', 'panels'] as const, h >>> 4), colour: wallColour ?? pick(PLASTER, h), street: 'lobby' });
    else set({ wall: pick(['punched', 'grid', 'slots'] as const, h >>> 4), street: 'lobby' });
    look.accent = accentFor(look.wall, h);
  } else if (['apartments', 'residential', 'dormitory'].includes(kindOf) || /residen|apartment|condo|loft|court$/.test(name)) {
    if (height > 14) set({ kind: 'tower', wall: 'condo', colour: wallColour ?? pick(PLASTER, h), street: height > 30 ? 'lobby' : null });
    else set({ wall: 'punched' });
  } else if (['house', 'detached'].includes(kindOf)) {
    set({ kind: 'house', wall: 'punched', roof: 'hip', roofColour: pick(TERRACOTTA, h) });
  } else if (height > 55) {
    set({ kind: 'tower' });
    if (wallColour ? brightness(wallColour) < 0.6 : h % 5 < 3) glassy();
    else set({ wall: pick(['ribbon', 'grid', 'slots', 'sunshade'] as const, h >>> 4), colour: wallColour ?? pick(STONE, h), street: 'lobby' });
  } else if (kindOf === 'retail' || /mall|plaza|shopping|square|centre/.test(name)) {
    set({ wall: height > 24 ? 'ribbon' : height < 8 ? 'mall' : pick(['blades', 'mosaic', 'panels', 'strata', 'mosaic', 'blades'] as const, h >>> 4), street: 'mall' });
    look.accent = accentFor(look.wall, h);
    look.colour = wallColour ?? paintFor(look.wall, h);
  } else if (['university', 'school', 'college', 'public', 'library', 'office', 'commercial', 'government', 'civic'].includes(kindOf) || height > 24) {
    set({ wall: pick(['ribbon', 'sunshade', 'slots', 'curtain', 'panels', 'grid', 'strata', 'slots', 'blades', 'panels'] as const, h >>> 4), street: 'lobby' });
    look.accent = accentFor(look.wall, h);
    if (look.wall === 'curtain') look.colour = wallColour ?? pick(GLASS, h >>> 8);
    else if (!wallColour) look.colour = paintFor(look.wall, h);
  } else if (height < 8) {
    set({ kind: size < 400 ? 'house' : 'block', wall: size < 400 ? 'punched' : 'mall', roof: size < 400 ? 'hip' : 'flat', roofColour: size < 400 ? pick(TERRACOTTA, h) : look.roofColour });
  } else {
    // Ordinary blocks of a few storeys, usually with shops or a lobby below.
    look.wall = pick(['strata', 'breeze', 'sunshade', 'mosaic', 'punched', 'panels', 'slots', 'blades', 'grid', 'breeze', 'strata'] as const, h >>> 4);
    look.colour = wallColour ?? paintFor(look.wall, h, PLASTER);
    set({ accent: accentFor(look.wall, h), street: height > 10 ? pick(['mall', 'lobby', 'shopfront'] as const, h >>> 12) : null });
  }
  return { ...look, ...correction?.look };
}

/** Metal for blades, pale tiles for mosaic, and stone or plaster for the rest. */
function paintFor(wall: FacadeName, h: number, others = STONE): string {
  if (wall === 'blades') return pick(['#c9cccb', '#a98d6c', '#e2e1db', '#8e8a83', '#b79f80'], h >>> 14);
  if (wall === 'mosaic') return pick(['#d9d2bd', '#c9d3cd', '#d8bfa4', '#cfd3d6', '#d6cba6'], h >>> 14);
  return pick(others, h);
}

/** Quiet second colours on offices, brighter ones on old shop blocks, leaves on terraces. */
function accentFor(wall: FacadeName, h: number): Look['accent'] {
  if (wall === 'terrace') return 'planting';
  if (wall === 'hanging') return pick(['planting', 'moss', 'olive', 'planting'] as const, h >>> 9);
  if (wall === 'breeze') return pick(['turquoise', 'white', 'oxblood', 'green', 'ochre', 'white'] as const, h >>> 9);
  if (wall === 'mosaic') return pick(['turquoise', 'oxblood', 'ochre', 'blue', 'green', 'timber'] as const, h >>> 9);
  if (wall === 'blades') return pick(['aluminium', 'timber', 'charcoal', 'aluminium'] as const, h >>> 9);
  if (wall === 'strata') return pick(['coral', 'turquoise', 'ochre', 'white', 'blue', 'white'] as const, h >>> 9);
  if (wall === 'panels') return pick(['timber', 'aluminium', 'turquoise', 'timber', 'charcoal', 'coral'] as const, h >>> 9);
  return pick(['charcoal', 'timber', 'charcoal', 'green'] as const, h >>> 9);
}

function looksLikeShophouse(f: Feature, owner: Feature, size: number, tiled: boolean): boolean {
  const height = f.height - f.base;
  if (f.base > 0 || height > 18.5 || height < 5.5) return false;
  if (['train_station', 'service', 'transportation', 'sports_centre', 'toilets', 'kiosk'].includes(f.class ?? '')) return false;
  if (tiled && size < 2500) return true;
  // Flats of four storeys and more on a small plot.
  if (['apartments', 'residential'].includes(f.class ?? '') && height > 12.5) return false;
  return size > 34 && size < 420 && f.id === owner.id;
}

/** The four designs for small buildings that stand alone, see pavilions.ts. */
export const PAVILIONS = {
  bungalow: { wall: 'plain', roof: 'hip', colours: ['#dcd5c4', '#d9c9a4', '#c9d0c6', '#d8c3ad'], roofs: TERRACOTTA },
  cafe: { wall: 'plain', roof: 'flat', colours: ['#cfcbc0'], roofs: ['#a9a79f'] },
  club: { wall: 'plain', roof: 'hip', colours: ['#d9d6ca', '#d3cbb8', '#c6cfd0', '#dbcdb0'], roofs: ['#6f7d74', '#9c4f36', '#7b8287', '#8f4a36'] },
  store: { wall: 'brick', roof: 'gable', colours: ['#a9704f', '#9a6249', '#b58a68'], roofs: ['#7f8689', '#8d9190'] },
} as const satisfies Record<string, { wall: FacadeName; roof: Look['roof']; colours: readonly string[]; roofs: readonly string[] }>;

/** Buildings within about 60 m of each other belong together, so they share a design. */
export function pavilionStyle(x: number, z: number): { style: keyof typeof PAVILIONS; seed: number } {
  const seed = hash(`pavilion${Math.round(x / 60)},${Math.round(z / 60)}`);
  return { style: pick(['bungalow', 'cafe', 'club', 'store'] as const, seed), seed };
}
