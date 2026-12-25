/** One short ride: three spots to find, each where a story waits. */
export interface DayRide {
  id: string;
  /** Shown before the ride and on the shared card, so it must not give an answer away. */
  title: string;
  /** Where in the city it is, in a few words. */
  area: string;
  /** Ids from src/modules/stories/list.ts, in riding order. The clue is the story's own hint. */
  finds: readonly [string, string, string];
}

/**
 * One a day, in this order, and then from the top again. Two days in a row are never in the same
 * part of the city. After a change run `node tools/today/routes.ts`, which plans the way between the
 * spots and rides it. Add new rides at the end: that leaves the order of the days before them alone.
 */
export const RIDES: readonly DayRide[] = [
  { id: 'three-animals', title: 'Three animals', area: 'Where the river meets the bay', finds: ['merlion', 'river-cats', 'elephant'] },
  { id: 'three-prayers', title: 'Three ways to pray', area: 'Telok Ayer and Chinatown', finds: ['no-nails', 'nagore', 'two-directions'] },
  { id: 'to-the-mosque', title: 'Before the long voyage', area: 'Kampong Glam', finds: ['haji-lane', 'bussorah', 'bottles'] },
  { id: 'three-crossings', title: 'Three ways across', area: 'Singapore River', finds: ['no-cattle', 'first-bridge', 'storytellers'] },
  { id: 'old-hill', title: 'Round the old hill', area: 'Fort Canning', finds: ['singapore-stone', 'forbidden-hill', 'time-ball'] },
  { id: 'strange-shapes', title: 'Three strange shapes', area: 'Marina Bay', finds: ['helix', 'artscience', 'skypark'] },
  { id: 'hungry-work', title: 'Hungry work', area: 'Chinatown', finds: ['maxwell', 'rickshaws', 'sago-lane'] },
  { id: 'round-the-green', title: 'Round the great green', area: 'Civic District', finds: ['fountain', 'surrender', 'year-3000'] },
  { id: 'looking-out-to-sea', title: 'Looking out to sea', area: 'Collyer Quay', finds: ['telescopes', 'fullerton-light', 'red-lamp'] },
  { id: 'sea-garden', title: 'A garden by the sea', area: 'Marina South', finds: ['supertrees', 'flower-dome', 'barrage'] },
  { id: 'old-tales', title: 'Old tales, all true', area: 'Bras Basah', finds: ['tiger', 'convent-gate', 'wet-rice'] },
  { id: 'farm-to-sky', title: 'From farm to sky', area: 'Duxton and Tanjong Pagar', finds: ['water-cart', 'nutmeg', 'pinnacle'] },
  { id: 'four-five', title: 'Four, five and a parade', area: 'Marina Centre', finds: ['war-memorial', 'suntec', 'float'] },
  { id: 'follow-the-water', title: 'Follow the water', area: 'Boat Quay and Clarke Quay', finds: ['carp', 'boat-eyes', 'clean-river'] },
  { id: 'one-street', title: 'Three surprises on one street', area: 'Hill Street', finds: ['orchid', 'fire-station', 'windows'] },
  { id: 'bazaar', title: 'A beach, a bazaar and a palace', area: 'Kampong Glam', finds: ['beach-road', 'arab-street', 'istana'] },
  { id: 'not-what-it-says', title: 'Not what the name says', area: 'Chinatown', finds: ['pagoda-street', 'two-directions', 'club-street'] },
  { id: 'round-things', title: 'Round, spiky and twisted', area: 'Marina Bay', finds: ['durian', 'flyer', 'helix'] },
  { id: 'put-back', title: 'Gone, moved and put back', area: 'Raffles Place', finds: ['change-alley', 'missing-hill', 'lau-pa-sat'] },
  { id: 'gifts', title: 'Gifts and copies', area: 'Empress Place', finds: ['elephant', 'white-raffles', 'empress-place'] },
  { id: 'talking', title: 'Where people talked', area: 'Hong Lim and Clarke Quay', finds: ['speakers', 'storytellers', 'clean-river'] },
  { id: 'builders', title: 'What the builders left', area: 'Civic District', finds: ['cathedral', 'coleman', 'orchid'] },
  { id: 'travellers', title: 'Three that have travelled', area: 'From the city to the bay', finds: ['lau-pa-sat', 'merlion', 'fountain'] },
  { id: 'yellow-and-gold', title: 'Yellow, gold and every colour', area: 'Kampong Glam', finds: ['istana', 'bottles', 'haji-lane'] },
  { id: 'top-of-the-bay', title: 'Round the top of the bay', area: 'Marina Bay', finds: ['new-land', 'durian', 'float'] },
  { id: 'last-trades', title: 'Trades that are gone', area: 'Chinatown', finds: ['rickshaws', 'water-cart', 'sago-lane'] },
  { id: 'never-read', title: 'Kept, lost and never read', area: 'Bras Basah', finds: ['convent-gate', 'wet-rice', 'singapore-stone'] },
  { id: 'river-mouth', title: 'At the river’s mouth', area: 'Singapore River', finds: ['river-cats', 'no-cattle', 'white-raffles'] },
  { id: 'farm-and-dinner', title: 'A farm, dinner and a temple', area: 'Duxton to Telok Ayer', finds: ['nutmeg', 'maxwell', 'no-nails'] },
  { id: 'dates', title: 'Dates to remember', area: 'Hill Street to the Padang', finds: ['windows', 'coleman', 'year-3000'] },
  { id: 'the-old-shore', title: 'Along the old shore', area: 'Raffles Place and Telok Ayer', finds: ['nagore', 'missing-hill', 'telescopes'] },
];
