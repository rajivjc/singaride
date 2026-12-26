/**
 * What can be planted. Shared by the app, which draws these, and tools/trees,
 * which decides where they go, so this file must not import three.js.
 *
 * Sizes are metres for a plant at scale 1.
 */
export interface Kind {
  /** Model name in tile files. */
  name: string;
  height: number;
  /** How far leaves reach from the trunk. A test compares this with the model. */
  crown: number;
  /** Lowest leaves or branches a rider could hit. */
  clearance: number;
  /** Radius that stops a bike. 0 for plants a bike brushes past. */
  trunk: number;
  /** Smallest and largest scale to plant at. */
  scale: [number, number];
}

const kind = (
  name: string, height: number, crown: number, clearance: number, trunk: number, scale: [number, number],
): Kind => ({ name, height, crown, clearance, trunk, scale });

export const KINDS = {
  /** Samanea saman. The wide umbrella over Singapore's older roads. */
  rain: kind('rain-tree', 16, 10.9, 5, 0.55, [0.75, 1.15]),
  /** Pterocarpus indicus. Dense dome with drooping edges. */
  angsana: kind('angsana', 15, 6.9, 4, 0.45, [0.75, 1.15]),
  /** Khaya species. Tall and upright. */
  mahogany: kind('mahogany', 20, 6.1, 6, 0.45, [0.75, 1.15]),
  /** Syzygium grande. Narrow and very dense, once planted as a firebreak. */
  seaApple: kind('sea-apple', 12, 4, 3, 0.3, [0.75, 1.2]),
  /** Peltophorum pterocarpum. Yellow flowers on top. */
  yellowFlame: kind('yellow-flame', 13, 6, 4, 0.35, [0.8, 1.15]),
  /** Tabebuia rosea. Pink in flower. */
  trumpet: kind('trumpet-tree', 11, 4.4, 3.5, 0.25, [0.8, 1.2]),
  /** Plumeria. Small, with stubby branches and white flowers. */
  frangipani: kind('frangipani', 5, 2.9, 1.6, 0.18, [0.8, 1.2]),
  /** Salix babylonica. Long thin branches hang to just above a rider's head. Planted beside ponds. */
  willow: kind('willow', 9, 4.2, 2, 0.22, [0.75, 1.15]),
  /** Roystonea regia. Smooth pale trunk. */
  royalPalm: kind('royal-palm', 14, 3.5, 8, 0.3, [0.8, 1.15]),
  /** Cocos nucifera. Leaning trunk. */
  coconut: kind('coconut-palm', 11, 5.1, 6, 0.2, [0.8, 1.2]),
  /** Phoenix. Low and stout, with a full round head of stiff grey-green fronds. */
  datePalm: kind('date-palm', 5.9, 2.8, 2.5, 0.35, [0.8, 1.2]),
  /** Bambusa. A dense clump of thin stems that arch outwards under feathery leaves. */
  bamboo: kind('bamboo', 8.9, 3.5, 1.5, 0.75, [0.7, 1.2]),
  /** Phoenix sylvestris. A rough trunk under a round head of stiff bluish leaves. */
  wildDatePalm: kind('wild-date-palm', 8.6, 3.2, 4.2, 0.3, [0.75, 1.25]),
  /** Ravenala madagascariensis. A flat fan. */
  travellers: kind('travellers-palm', 6.5, 4.1, 1.5, 0.3, [0.8, 1.15]),
  /** Livistona. Round pleated leaves on a slim trunk, dead ones hanging below. */
  fanPalm: kind('fan-palm', 11, 2.3, 7, 0.2, [0.7, 1.4]),
  /** The same while young, with leaves nearly down to the lawn. */
  lowFanPalm: kind('low-fan-palm', 3.1, 2.4, 0.8, 0.25, [0.7, 1.3]),
  /** Bismarckia nobilis. Large stiff fans, silver all over, low on a stout trunk. */
  silverPalm: kind('silver-palm', 8, 3.5, 2.4, 0.32, [0.75, 1.15]),
  /** Cyrtostachys renda, the sealing-wax palm. A clump of thin stems with red sleeves. */
  waxPalm: kind('sealing-wax-palm', 5.5, 2.65, 1, 0.6, [0.6, 1.2]),
  /** A few tall slim palms out of a mound of lower ones, as on the islands in the Botanic Gardens. */
  palmClump: kind('palm-clump', 13.6, 5.3, 0.5, 1.9, [0.7, 1.15]),
  /** Cyrtophyllum fragrans. Tall, with a thick furrowed trunk that forks low into upright limbs. */
  tembusu: kind('tembusu', 23, 7.6, 6, 0.8, [0.75, 1.2]),
  shrub: kind('shrub', 1, 1.05, 0, 0, [0.7, 1.3]),
  bougainvillea: kind('bougainvillea', 1.1, 1.1, 0, 0, [0.7, 1.2]),
  /** Two metres of a stone-edged bed of clipped shrubs. The long side is along x. */
  kerbBed: kind('kerb-bed', 0.95, 1.12, 0, 0, [1, 1]),
  /** Two metres of clipped hedge, without an edge. The long side is along x. */
  hedge: kind('hedge', 0.95, 1.12, 0, 0, [1, 1]),
  /** Two metres of soil with a hedge and, on the +z side, low pale leaves. The long side is along x. */
  doubleHedge: kind('double-hedge', 0.95, 1.4, 0, 0, [1, 1]),
  /** Two metres of deep planting: dark shrubs with some red leaves, lower on the +z side. The long side is along x. */
  deepBed: kind('deep-bed', 1.45, 1.45, 0, 0, [1, 1]),
  /** Two metres of dense clipped hedge, higher than a car. The long side is along x. */
  tallHedge: kind('tall-hedge', 3.2, 1.55, 0, 0, [1, 1]),
  /** Four metres of old creepers and saplings, for the steep sides of a road. The leaves face +z, and the long side is along x. */
  thicket: kind('thicket', 8.3, 2.95, 0, 0, [0.6, 1.3]),
  /** The same with red young leaves. */
  redThicket: kind('red-thicket', 8.3, 2.95, 0, 0, [0.6, 1.3]),
  /** Soil with a stone edge, where a trunk comes up through paving. */
  treePit: kind('tree-pit', 0.1, 0.85, 0, 0, [1, 1]),
  /** Casuarina equisetifolia. Tall and wispy, with hanging twigs like needles. Along the beaches. */
  casuarina: kind('casuarina', 18, 4.85, 4, 0.35, [0.7, 1.15]),
} satisfies Record<string, Kind>;

export type KindId = keyof typeof KINDS;

export const KIND_IDS = Object.keys(KINDS) as KindId[];

/**
 * Big street trees grow towards the light over the road, so that crowns from both
 * sides meet. Such a tree is the usual model, made wider and leaning towards the road.
 */
export interface Arching {
  /** How much wider the tree is than a round one of the same height. */
  wide: number;
  /** Metres it leans for each metre up, on average. */
  lean: number;
  scale: [number, number];
}
export const ARCHING: Partial<Record<KindId, Arching>> = {
  rain: { wide: 1.1, lean: 0.28, scale: [0.95, 1.12] },
  angsana: { wide: 1.35, lean: 0.28, scale: [1.05, 1.2] },
  yellowFlame: { wide: 1.15, lean: 0.28, scale: [0.95, 1.2] },
};
/** Arching trees have their own model name in tile files, and their yaw points at the road. */
export const ARCHING_NAME = '-over-road';
/** Any kind can be planted with yellow-green leaves, as some rain trees have. The model name in tile files then ends in this. */
export const YELLOW_NAME = '-yellow';
/** Every model name in tile files that means this kind. */
export const modelNames = (id: KindId): string[] => ['', ARCHING_NAME].flatMap((a) => ['', YELLOW_NAME].map((y) => KINDS[id].name + a + y));
/** How high the middle of a crown is, as a share of the tree's height. */
const CROWN_AT = 0.72;
/** How far the middle of an arching crown is from its trunk. */
export const overhang = (id: KindId, scale: number): number => ARCHING[id]!.lean * KINDS[id].height * CROWN_AT * scale;

/**
 * A plant nearer than the first number of metres uses its first model, then its
 * second and so on, and beyond the last number its last. On slower computers all are nearer.
 */
const TREE_RANGES = [55, 140] as const;
const SHRUB_RANGES = [28, 80] as const;
/** Far taller than a shrub, so its better models are used for longer. */
const THICKET_RANGES = [40, 100] as const;
/** Most trees in view are further away than this. There they have a fourth model, if there are enough of them to be worth one more draw. */
const FAR_OFF = 400;
const COMMON = new Set<KindId>(['rain', 'angsana', 'mahogany', 'seaApple', 'yellowFlame']);
export const isShrub = (id: KindId): boolean => KINDS[id].trunk === 0;
export function ranges(id: KindId): readonly number[] {
  // Too plain to need simpler models, which would cost a draw each.
  if (id === 'treePit') return [];
  if (id === 'thicket' || id === 'redThicket') return THICKET_RANGES;
  if (isShrub(id)) return SHRUB_RANGES;
  return COMMON.has(id) ? [...TREE_RANGES, FAR_OFF] : TREE_RANGES;
}
/** Plants are given their models again after this many metres of riding. */
export const RESORT = 5;

/** Height of the part of a trunk that stops a bike. */
export const TRUNK_STOP = 3;
