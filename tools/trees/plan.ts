/**
 * What to plant where. This is the file to change when something looks wrong to
 * someone who knows the place. Run `npm run trees` afterwards.
 */
import type { KindId } from '../../src/modules/trees/catalogue.ts';

/** Kinds and how often each is picked. */
export type Mix = Partial<Record<KindId, number>>;

export interface StreetPlan {
  /** Metres between trees. */
  spacing: number;
  /** One kind is picked for each street, since real avenues are planted alike. */
  trees: Mix;
  /** Trees that lean out and meet over the road, only for roads where photos show it. The first that fits is planted. */
  arching?: KindId[];
  /** For places too narrow for a big tree, such as the middle of a dual carriageway or close to a shopfront. */
  narrow: Mix;
  /** Share of the kerb with a row of shrubs. */
  shrubs: number;
  /** Share of the kerb with a bed of clipped shrubs, where the pavement is wide enough for one. */
  beds?: number;
  /** For streets where photos show slim trees on a narrow pavement. They stand right behind the kerb and stay small. */
  tight?: KindId;
  /** For streets where photos show planting right behind the kerb. It has no stone edge, unlike the beds of other streets. */
  edge?: 'hedge' | 'doubleHedge' | 'deepBed';
  /** Beds on one side of the street only: the compass direction from the road towards it. */
  bedsTowards?: number;
  /** Narrowest carriageway that has trees, where a divided road has narrower ones than usual. */
  minWidth?: number;
}

const BIG: Mix = { rain: 5, angsana: 3, mahogany: 2, yellowFlame: 2 };
const SMALL: Mix = { seaApple: 3, trumpet: 2, yellowFlame: 1 };

/** By road class. Classes that are not here get no trees. */
export const STREETS: Record<string, StreetPlan> = {
  motorway: { spacing: 17, trees: { rain: 4, mahogany: 1 }, narrow: { royalPalm: 1 }, shrubs: 0.7 },
  trunk: { spacing: 16, trees: { rain: 4, angsana: 1 }, narrow: { royalPalm: 2, trumpet: 1 }, shrubs: 0.7 },
  primary: { spacing: 15, trees: BIG, narrow: { royalPalm: 2, trumpet: 1, seaApple: 1 }, shrubs: 0.6, beds: 0.4 },
  secondary: { spacing: 14, trees: BIG, narrow: SMALL, shrubs: 0.5, beds: 0.3 },
  tertiary: { spacing: 13, trees: { angsana: 3, yellowFlame: 3, rain: 2, seaApple: 2 }, narrow: SMALL, shrubs: 0.4 },
  residential: { spacing: 13, trees: { yellowFlame: 2, angsana: 2, seaApple: 2, trumpet: 1 }, narrow: SMALL, shrubs: 0.25 },
  unclassified: { spacing: 14, trees: { angsana: 2, yellowFlame: 2, seaApple: 1 }, narrow: SMALL, shrubs: 0.25 },
};

/** Changes for single streets, by their name on the map. */
export const STREET_CHANGES: Record<string, Partial<StreetPlan>> = {
  // On these, photos show crowns that reach over the road or meet above it. Those of
  // Nicoll Highway, River Valley Road and East Coast Parkway show big trees and open sky.
  'Connaught Drive': { trees: { rain: 1 }, arching: ['rain', 'angsana', 'yellowFlame'], spacing: 16 },
  'Bras Basah Road': { arching: ['rain', 'angsana', 'yellowFlame'], spacing: 12, beds: 0.75, edge: 'hedge' },
  // Old trees close together, whose crowns nearly meet over six lanes, and beds along every kerb.
  'Sheares Avenue': { trees: { rain: 1 }, narrow: { angsana: 1, seaApple: 1 }, arching: ['rain', 'angsana'], spacing: 11, beds: 0.92, shrubs: 0, edge: 'deepBed' },
  'Beach Road': { arching: ['rain', 'angsana', 'yellowFlame'], beds: 0.8, edge: 'hedge' },
  'Clemenceau Avenue': { arching: ['rain', 'angsana', 'yellowFlame'] },
  // Rain trees down the middle.
  'Victoria Street': { arching: ['rain', 'angsana', 'yellowFlame'], beds: 0.8, edge: 'hedge' },
  // Slim trees and a clipped hedge along nearly the whole kerb.
  'Middle Road': { trees: { seaApple: 1 }, narrow: { seaApple: 1 }, spacing: 10, beds: 0.7, shrubs: 0.2, tight: 'seaApple', edge: 'hedge' },
  // Two rows by the kerb: low and pale in front, dark and higher behind, with young trees between.
  'Bencoolen Street': { spacing: 10, beds: 0.85, shrubs: 0, tight: 'angsana', edge: 'doubleHedge' },
  // Slim, dense young trees over a hedge, on nearly every block.
  'North Bridge Road': { trees: { seaApple: 1 }, narrow: { seaApple: 1 }, spacing: 9, beds: 0.75, shrubs: 0.3, tight: 'seaApple', edge: 'hedge' },
  // Beds up to a rider's shoulder, some with red leaves, under big trees.
  'Anson Road': { trees: { angsana: 2, rain: 1 }, narrow: { seaApple: 1 }, spacing: 11, beds: 0.85, edge: 'deepBed' },
  // Hedges before the shops and hotels. The old police station and the fire station stand on bare paving.
  'Hill Street': { beds: 0.75, edge: 'hedge', bedsTowards: 125 },
  'Queen Street': { spacing: 10, beds: 0.55, edge: 'hedge' },
  'Waterloo Street': { spacing: 11, beds: 0.45, edge: 'hedge' },
  'Prinsep Street': { spacing: 11, beds: 0.6, edge: 'deepBed' },
  'Selegie Road': { beds: 0.45, edge: 'hedge' },
  // Tall palms and clipped beds on both sides, nearly from end to end.
  'Cecil Street': { trees: { royalPalm: 1 }, narrow: { royalPalm: 1 }, spacing: 10, beds: 0.7, shrubs: 0.4 },
  'Parliament Place': { beds: 0.85, edge: 'hedge' },
  // Thick shrub beds against the road, too.
  'Orchard Road': { trees: { angsana: 1 }, arching: ['angsana', 'yellowFlame'], spacing: 11, beds: 0.85, shrubs: 0.85 },
  // Photos show dense, upright, dark green trees on both sides and beds with red leaves along every kerb.
  'Bayfront Avenue': { trees: { seaApple: 1 }, narrow: { seaApple: 1 }, spacing: 10, beds: 0.95, shrubs: 0, edge: 'deepBed' },
  // A clipped hedge along both kerbs from end to end, under a close row of trees.
  'Marina Boulevard': { trees: { angsana: 1 }, narrow: { seaApple: 1 }, spacing: 10, beds: 0.95, shrubs: 0, edge: 'hedge' },
  'Fullerton Road': { trees: { angsana: 1 }, narrow: { seaApple: 1 }, spacing: 12, beds: 0.7, shrubs: 0, edge: 'hedge' },
  'Collyer Quay': { trees: { angsana: 1 }, narrow: { seaApple: 1 }, spacing: 12, beds: 0.6, shrubs: 0, edge: 'hedge' },
  // Plain green trees. The palms, beds and the bank by the plaza are in data/trees/placed.
  'Neil Road': { trees: { angsana: 1 }, narrow: { seaApple: 1 } },
  'Tanjong Pagar Road': { trees: { angsana: 1 }, narrow: { seaApple: 1 } },
  // Old rain trees on both sides, whose crowns nearly meet over the lanes, above shrubs and grass.
  'Tiong Bahru Road': { trees: { rain: 1 }, narrow: { angsana: 1, seaApple: 1 }, arching: ['rain', 'angsana'], spacing: 13, beds: 0.35, shrubs: 0.7 },
  'Outram Road': { trees: { rain: 1 }, narrow: { angsana: 1, seaApple: 1 }, arching: ['rain', 'angsana'], spacing: 13, beds: 0.55, shrubs: 0.6, edge: 'hedge' },
  'Kim Tian Road': { trees: { angsana: 1 }, narrow: { seaApple: 1 }, spacing: 11, shrubs: 0.5, minWidth: 4 },
  // By the Flyer, big old trees over thick shrubs.
  'Raffles Avenue': { trees: { rain: 2, mahogany: 3 }, beds: 0.5, shrubs: 0.9 },
  "Saint Andrew's Road": { trees: { rain: 1 }, spacing: 16 },
  'East Coast Parkway': { trees: { rain: 1 } },
  // Wide old rain trees on both sides, whose crowns meet over the lanes, above flowering shrubs.
  'East Coast Park Service Road': { trees: { rain: 1 }, narrow: { rain: 1, angsana: 1 }, arching: ['rain', 'angsana'], spacing: 20, beds: 0.35, shrubs: 0.8, edge: 'hedge' },
  // Dense dark green on both sides. The tall hedges and rows are in data/trees/placed.
  'Cluny Road': { trees: { angsana: 2, seaApple: 3, mahogany: 1 }, narrow: { seaApple: 1 }, spacing: 9, shrubs: 0.15, beds: 0 },
  // Old broadleaf trees and young slim ones, also on the middle strip. Rows from photos are in placed/napier-road.json.
  'Napier Road': { trees: { angsana: 2, rain: 1, mahogany: 1 }, narrow: { mahogany: 1 }, spacing: 14, shrubs: 0.15, beds: 0 },
  // Rows from photos are in placed/holland-road.json.
  'Holland Road': { trees: { rain: 2, angsana: 2 }, narrow: { angsana: 1 }, spacing: 15, shrubs: 0.2, beds: 0 },
  // Quiet roads between old gardens, with upright green trees and none in flower. The woods, banks,
  // palms and bamboo along them are in data/trees/placed.
  'Nassim Hill': { trees: { angsana: 2, seaApple: 1 }, narrow: { seaApple: 1 }, spacing: 11, minWidth: 4 },
  'Nassim Road': { trees: { rain: 1, angsana: 2 }, narrow: { seaApple: 1 }, spacing: 13 },
  'Dalvey Road': { trees: { angsana: 2, mahogany: 1 }, narrow: { seaApple: 1 }, spacing: 11, minWidth: 4 },
  'Dalvey Estate': { trees: { angsana: 2, mahogany: 2 }, narrow: { seaApple: 1 }, spacing: 11, minWidth: 4 },
  'Peirce Road': { trees: { mahogany: 2, angsana: 1 }, narrow: { seaApple: 1 }, spacing: 11, minWidth: 4 },
  'Cluny Hill': { trees: { angsana: 1 }, narrow: { seaApple: 1 }, spacing: 10, minWidth: 4 },
  'Tyersall Road': { trees: { angsana: 1 }, narrow: { seaApple: 1 }, spacing: 11, minWidth: 4 },
  'Kheam Hock Road': { trees: { angsana: 2, mahogany: 1 }, narrow: { seaApple: 1 }, spacing: 10, minWidth: 4 },
  'Lermit Road': { trees: { angsana: 1 }, narrow: { seaApple: 1 }, spacing: 11, minWidth: 4 },
  // Plain green crowns of about 10 m, none in flower. On Adis Road young trees stand close together.
  'Sophia Road': { trees: { angsana: 1 }, narrow: { seaApple: 1 }, spacing: 11 },
  'Wilkie Road': { trees: { seaApple: 2, angsana: 1 }, narrow: { seaApple: 1 }, spacing: 10 },
  // Changi Airport: old rain trees with crowns like umbrellas, over clipped hedges.
  'Airport Boulevard': { trees: { rain: 1 }, narrow: { rain: 3, royalPalm: 1 }, arching: ['rain'], spacing: 14, shrubs: 0.5, beds: 0.75, edge: 'hedge' },
  'T1 Boulevard': { trees: { rain: 1 }, narrow: { rain: 3, royalPalm: 1 }, arching: ['rain'], spacing: 14, shrubs: 0.5, beds: 0.75, edge: 'hedge' },
  'T1 Departure Crescent': { trees: { rain: 1 }, narrow: { rain: 3, royalPalm: 1 }, arching: ['rain'], spacing: 14, shrubs: 0.5, beds: 0.75, edge: 'hedge' },
  'T2 Arrival Drive': { trees: { rain: 1 }, narrow: { rain: 3, royalPalm: 1 }, arching: ['rain'], spacing: 14, shrubs: 0.5, beds: 0.75, edge: 'hedge' },
  'T3 Arrival Drive': { trees: { rain: 1 }, narrow: { rain: 3, royalPalm: 1 }, arching: ['rain'], spacing: 14, shrubs: 0.5, beds: 0.75, edge: 'hedge' },
  // Tall old trees on both sides and clipped hedges by the path, in photos of 2022 to 2025.
  'Changi Village Road': { trees: { rain: 2, angsana: 2, mahogany: 1 }, narrow: { angsana: 1, seaApple: 1 }, arching: ['rain', 'angsana'], spacing: 9, beds: 0.55, shrubs: 0.5, edge: 'hedge' },
  // Woods and gardens come right down to the kerb here.
  'Netheravon Road': { trees: { rain: 2, angsana: 2, mahogany: 2 }, narrow: { mahogany: 1, seaApple: 2 }, arching: ['rain', 'angsana'], spacing: 8, beds: 0.7, shrubs: 0.9 },
  'Lorong Bekukong': { trees: { angsana: 1, seaApple: 2 }, narrow: { seaApple: 1 }, spacing: 8, beds: 0.6, shrubs: 0.8, edge: 'hedge' },
  'Telok Paku Road': { trees: { rain: 2, mahogany: 1, angsana: 1 }, narrow: { mahogany: 1, seaApple: 1 }, arching: ['rain'], spacing: 12, beds: 0.15, shrubs: 0.3 },
  'Loyang Avenue': { trees: { mahogany: 3, angsana: 1 }, narrow: { mahogany: 1, seaApple: 1 }, spacing: 11, beds: 0.25, shrubs: 0.4 },
  // Small trees with yellow leaves between big ones, over grass and hedges.
  'Nicoll Drive': { trees: { yellowFlame: 2, seaApple: 1, rain: 1 }, narrow: { yellowFlame: 1 }, spacing: 11, beds: 0.35, shrubs: 0.4, edge: 'hedge' },
  'Adis Road': { trees: { seaApple: 1 }, narrow: { seaApple: 1 }, spacing: 7.5 },
  // Slim dark trees over a clipped hedge, along nearly the whole kerb of the offices.
  'Harbourfront Place': { trees: { seaApple: 1 }, narrow: { seaApple: 1 }, spacing: 11, beds: 0.92, shrubs: 0, edge: 'hedge' },
  // Pale lilies in front of a darker hedge.
  'Harbourfront Avenue': { trees: { seaApple: 1 }, narrow: { seaApple: 1 }, spacing: 11, beds: 0.92, shrubs: 0, edge: 'doubleHedge' },
  'Harbourfront Walk': { trees: { rain: 1 }, narrow: { seaApple: 1 }, spacing: 14, beds: 0.75, shrubs: 0, edge: 'hedge' },
  'Maritime Square': { trees: { seaApple: 1 }, narrow: { seaApple: 1 }, spacing: 10, beds: 0.6, shrubs: 0, edge: 'hedge' },
  'Seah Im Road': { trees: { rain: 1 }, narrow: { angsana: 1 }, spacing: 15, shrubs: 0.4 },
  // Plain green trees in turf, and a thick growth of shrubs under the viaduct.
  'Telok Blangah Road': { trees: { angsana: 2, seaApple: 2, rain: 1 }, narrow: { seaApple: 1 }, spacing: 12, beds: 0.35, shrubs: 0.75 },
  // Roads through the forest of Mount Faber and Sentosa, with crowns that nearly meet above them.
  'Mount Faber Road': { trees: { rain: 2, angsana: 3 }, narrow: { angsana: 1 }, arching: ['angsana'], spacing: 9, beds: 0.7, edge: 'hedge' },
  // Old rain trees that meet above the road. The hedges between the lanes are in tools/buildings/landmarks/kampong-bahru-road.ts.
  'Kampong Bahru Road': { trees: { rain: 3, angsana: 2 }, narrow: { seaApple: 1 }, arching: ['rain', 'angsana'], spacing: 12, beds: 0, shrubs: 0.2 },
  'Mount Faber Loop': { trees: { rain: 2, angsana: 2 }, narrow: { angsana: 1 }, spacing: 10, beds: 0.6, edge: 'hedge' },
  'Siloso Road': { trees: { rain: 2, angsana: 3 }, narrow: { angsana: 1 }, arching: ['angsana'], spacing: 16, shrubs: 0.3 },
  'Imbiah Road': { trees: { rain: 2, angsana: 3 }, narrow: { angsana: 1 }, spacing: 10, beds: 0.6, shrubs: 0.8 },
  // Behind walls of creepers, with a clipped hedge between the lanes. The walls are in tools/trees/thickets.ts.
  'Artillery Avenue': { trees: { rain: 3, angsana: 1 }, narrow: { seaApple: 1 }, spacing: 14, beds: 0.8, shrubs: 0, edge: 'hedge' },
  'Gateway Avenue': { trees: { rain: 2, seaApple: 1 }, narrow: { seaApple: 1 }, spacing: 14, beds: 0.9, shrubs: 0, edge: 'hedge' },
  'Sentosa Gateway': { trees: { seaApple: 1 }, narrow: { seaApple: 1 }, spacing: 14, beds: 0.9, shrubs: 0, edge: 'hedge' },
  // Palms all the way along the sand.
  'Siloso Beach Walk': { trees: { coconut: 1 }, narrow: { coconut: 1 }, spacing: 8, beds: 0.3, shrubs: 0.5 },
  'Palawan Beach Walk': { trees: { coconut: 1 }, narrow: { coconut: 1 }, spacing: 8, beds: 0.3, shrubs: 0.5 },
  // Inland from the sand: forest, with frangipani on the lawns in front of it and low beds along the kerb.
  'Tanjong Beach Walk': { trees: { angsana: 1, seaApple: 2 }, narrow: { frangipani: 1 }, spacing: 13, beds: 0.6, shrubs: 0, edge: 'doubleHedge' },
  // Slim dark trees in the grass between the carriageway and the walls of leaves.
  'Allanbrooke Road': { trees: { seaApple: 3, angsana: 1 }, narrow: { seaApple: 1 }, spacing: 11, beds: 0.15, shrubs: 0.2 },
  // Next to no trees: the hedges, dark columns and gardens are in tools/buildings/landmarks/keppel-bay-drive.ts.
  'Keppel Bay Drive': { trees: { angsana: 1 }, narrow: { angsana: 1 }, spacing: 400, beds: 0, shrubs: 0 },
};

export interface AreaPlan {
  /** Metres between trees where they stand closest. Real gaps are wider. */
  spacing: number;
  /** Share of the area that is in a clump of trees rather than open. */
  cover: number;
  trees: Mix;
  /** For a named place: plant its nameless lawns like the rest of it, instead of as open lawn. */
  lawnsToo?: boolean;
  /** Trees along open water beside the area, where they differ from WATERFRONT. Metres are from the edge of the water. */
  palms?: { from: number; to: number; trees: Mix };
  /** How much larger its trees are than the usual ones of their kind. */
  tall?: number;
  /** What fills the space under the trees near paths and along the outside, where riders can see it. */
  undergrowth?: Undergrowth;
}

export interface Undergrowth {
  plants: Mix;
  /** Metres from a path or from the outside that it reaches. */
  deep: number;
  /** Metres between plants. */
  spacing: number;
  /** How much larger the plants are than the usual ones of their kind. */
  tall: number;
}

/** Metres into a wood from where it is thinner, and the share of trees left there. On a hillside the crowns further up stay in view, so more are left. */
export const DEEP_IN_WOODS = { from: 16, share: 0.07, onHills: 0.45 };

/** Photos show rows of slim coconut palms where the lawn meets the sand, and wide rain trees on open lawn behind, with darker trees among them. */
const SEASIDE: Partial<AreaPlan> = {
  spacing: 10.5, cover: 0.5, lawnsToo: true,
  trees: { rain: 4, seaApple: 2.5, coconut: 2, casuarina: 1.5, angsana: 1.5, yellowFlame: 0.5 },
  palms: { from: 14, to: 30, trees: { coconut: 5, casuarina: 1 } },
};

export const AREAS: Record<string, AreaPlan | null> = {
  wood: {
    spacing: 6.5, cover: 1, trees: { angsana: 3, seaApple: 4, mahogany: 3, rain: 1 },
    undergrowth: { plants: { shrub: 14, travellers: 0.4 }, deep: 6, spacing: 2, tall: 2 },
  },
  /** Low, dark trees close together on the mud, with fan palms along the way through. */
  mangrove: {
    spacing: 6, cover: 1, trees: { seaApple: 6, angsana: 2, mahogany: 1 },
    undergrowth: { plants: { shrub: 12, lowFanPalm: 3, travellers: 0.5 }, deep: 7, spacing: 2, tall: 1.9 },
  },
  park: { spacing: 9, cover: 0.55, trees: { rain: 4, angsana: 2, yellowFlame: 2, trumpet: 2, frangipani: 2, seaApple: 1, travellers: 0.5, mahogany: 1, coconut: 0.5 } },
  lawn: { spacing: 13, cover: 0.3, trees: { angsana: 2, yellowFlame: 2, trumpet: 1, rain: 1, seaApple: 1 } },
  field: { spacing: 16, cover: 0.12, trees: { angsana: 2, rain: 1, seaApple: 1 } },
  campus: { spacing: 13, cover: 0.35, trees: { seaApple: 2, frangipani: 2, yellowFlame: 1, trumpet: 1, royalPalm: 1 } },
  /** Sand that belongs to nothing else on the map. */
  beach: { spacing: 8, cover: 0.35, trees: { coconut: 7, seaApple: 1 } },
  /** Pitches, building sites and other places that stay clear. */
  open: null,
  /** Anywhere the map says nothing about. */
  other: { spacing: 15, cover: 0.2, trees: { seaApple: 2, frangipani: 2, trumpet: 1, yellowFlame: 1 } },
};

const GARDENS: Partial<AreaPlan> = {
  cover: 0.62, trees: { rain: 5, angsana: 4, mahogany: 3, seaApple: 2, tembusu: 1, yellowFlame: 1, frangipani: 0.5, travellers: 0.5, trumpet: 0.3 },
};

/** Changes for single parks, by their name on the map. Null keeps one clear. */
export const AREA_CHANGES: Record<string, Partial<AreaPlan> | null> = {
  Padang: null,
  'Esplanade Park': { trees: { rain: 4, angsana: 1, frangipani: 1 }, cover: 0.6 },
  'Fort Canning Park': { spacing: 8, cover: 0.8, trees: { rain: 3, angsana: 3, mahogany: 3, seaApple: 2, frangipani: 1 } },
  // Photos show big, wide trees close around it on every side.
  "Saint Andrew's Cathedral": { spacing: 11, cover: 0.8, trees: { rain: 5, angsana: 3, yellowFlame: 1, seaApple: 1 }, lawnsToo: true },
  'East Coast Park': SEASIDE,
  ...Object.fromEntries(['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((zone) => [`East Coast Park (Zone ${zone})`, SEASIDE])),
  // Casuarinas along the sand and wide rain trees behind them, with open lawn between.
  'Changi Beach Park': { spacing: 9, cover: 0.6, trees: { casuarina: 5, rain: 3, seaApple: 2, coconut: 1, angsana: 1 }, lawnsToo: true },
  // Photos of Beaulieu House show old, broad green trees behind it and open lawn in front. Fewer of them than in
  // other parks, as the wood of Gibraltar Crescent is in the same view.
  'Sembawang Park': { spacing: 11.5, cover: 0.45, trees: { rain: 5, angsana: 2, seaApple: 2, mahogany: 1, yellowFlame: 0.7, coconut: 0.5 } },
  // Photos show old, broad green trees round open lawns, and few in flower.
  'Singapore Botanic Gardens': GARDENS,
  'Singapore Botanic Gardens Gallop Extension': GARDENS,
  // Never cleared: trees up to 50 m stand high over a closed roof of leaves, dark and thick with growth below.
  'Rain Forest': {
    spacing: 7.5, tall: 1.35, trees: { mahogany: 5, tembusu: 2, angsana: 3, seaApple: 3 },
    undergrowth: { plants: { shrub: 14, lowFanPalm: 1.5, travellers: 0.7 }, deep: 10, spacing: 2, tall: 2.2 },
  },
  // As it was before 2024: dark trees around the ponds and the tower, and young ones on open lawn.
  'Toa Payoh Town Park': { spacing: 10, cover: 0.4, trees: { seaApple: 4, angsana: 3, trumpet: 2, yellowFlame: 2, frangipani: 1, rain: 1 }, lawnsToo: true },
  // Hills under forest, open only at the lookouts.
  'Mount Faber Park': {
    spacing: 16.5, cover: 0.85, trees: { rain: 5, angsana: 2, mahogany: 3, seaApple: 2 }, lawnsToo: true,
    undergrowth: { plants: { shrub: 14, travellers: 0.5 }, deep: 9, spacing: 2.2, tall: 2.2 },
  },
  'Telok Blangah Hill Park': { spacing: 16, cover: 0.85, trees: { rain: 5, angsana: 2, mahogany: 3, seaApple: 2 } },
  // The islets off the beaches.
  'Siloso Beach Island': { spacing: 6.5, cover: 0.9, trees: { coconut: 5, seaApple: 2 } },
  'Siloso East Island': { spacing: 6.5, cover: 0.9, trees: { coconut: 5, seaApple: 2 } },
  'Sentosa Sensoryscape': { spacing: 8, cover: 0.6, trees: { frangipani: 2, travellers: 2, seaApple: 2, trumpet: 1 } },
  'The Lawn@Marina Bay': null,
  'The Promontory@Marina Bay': null,
};

/**
 * What stands along the front of the gardens of homes, behind the footpath. Photos of quiet
 * streets show something green there at nearly every plot, and most often a hedge.
 */
export const FRONTS = {
  /** Metres of street that are planted alike, roughly. */
  size: 16,
  /** Share of fronts with a clipped hedge, and with loose shrubs two deep. The rest is open lawn. */
  hedge: 0.45,
  shrubs: 0.4,
  /** Metres between the small trees that stand among them. */
  spacing: 7,
  trees: { frangipani: 3, travellers: 2, royalPalm: 1, coconut: 1 } as Mix,
};

/** Rows of palms beside open water. */
export const WATERFRONT = {
  /** Metres from the edge of the water. */
  from: 5,
  to: 7,
  spacing: 9,
  trees: { coconut: 3, royalPalm: 2 } as Mix,
  /** Where there is sand at the water. */
  beach: { casuarina: 3, coconut: 2 } as Mix,
};
