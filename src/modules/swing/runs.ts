import { svy21ToWorld, wgs84ToSvy21 } from '../../world/grid.ts';
import { PLACES } from '../screens/places.ts';
import { street, TICKLES } from './beast.ts';
import type { Goal } from './goals.ts';
import { GRABS } from './thief.ts';
import { packTrail, readTrail, type Trail } from './trail.ts';

/** `clock` is there in time, `bus` is there before the bus, `spill` brings a drink, `show` is points for tricks, `chase` is after the mynah, `lizard` is on to the back of a giant one. */
export type RunKind = 'clock' | 'bus' | 'spill' | 'show' | 'chase' | 'lizard';

export interface Run {
  /** In links, so it never changes. */
  id: string;
  kind: RunKind;
  title: string;
  about: string;
  from: { x: number; z: number; y?: number };
  /** Places to pass, in this order. The last one is the end. None for a show, a chase or the lizard. */
  through: readonly Goal[];
  /** Places that the mynah comes by, round and round. The start is the last one. */
  round?: readonly Goal[];
  /** For gold, silver and bronze: seconds, or the points of a show, or how much of the drink has to be left. In a race the last one is when the bus gets there. */
  medals: readonly [gold: number, silver: number, bronze: number];
  /** Seconds until it is over. */
  seconds: number;
}

const at = (lat: number, lon: number): { x: number; z: number } => {
  const { e, n } = wgs84ToSvy21(lat, lon);
  return svy21ToWorld(e, n);
};
const goal = (name: string): Goal => {
  const { x, z, y } = PLACES.find((p) => p.name === name)!;
  return { name: name.replace(/^The /, 'the '), x, z, y: y ?? 3 };
};
const from = (name: string): Run['from'] => PLACES.find((p) => p.name === name)!;
export const ROOF: Goal = { name: 'the roof of Marina Bay Sands', x: 1118, z: 285, y: 204, roof: true };
/** Its street, not the view of it from over the water. */
const SANDS: Goal = { name: 'Marina Bay Sands', ...at(1.28335, 103.86050), y: 3 };
/** On Shenton Way, with towers on both sides. */
export const SHENTON = { name: 'Shenton Way', about: '', ...at(1.27850, 103.84966), heading: Math.PI / 6 };

const behind = { x: 0, y: 0, z: 0 };
street(5, 0, behind);
/** Over the middle of Orchard Road, with the lizard some way ahead. */
const BEHIND_IT: Run['from'] = { x: behind.x, z: behind.z };

/** The times come from tools/swing/runs.ts, which swings each one the simplest way there is. */
export const RUNS: readonly Run[] = [
  { id: 'merlion', kind: 'clock', title: 'Kopi for the Merlion', about: 'From Shenton Way to the bay, before it falls asleep', from: SHENTON, through: [goal('Merlion Park')], medals: [46, 58, 85], seconds: 85 },
  { id: 'thief', kind: 'chase', title: 'Stop that bird!', about: 'A mynah took your kopi. Grab it three times', from: from('Boat Quay'), through: [], round: [goal('Merlion Park'), goal('Lau Pa Sat'), goal('Boat Quay')], medals: [45, 75, 150], seconds: 150 },
  { id: 'orchard', kind: 'bus', title: 'Beat the bus down Orchard Road', about: 'It has a head start, and stops for everyone', from: from('Orchard Road'), through: [goal('National Museum')], medals: [92, 115, 150], seconds: 150 },
  { id: 'lizard', kind: 'lizard', title: 'The giant kopi thief', about: 'A lizard as long as three buses has the kopi cart. It is ticklish', from: BEHIND_IT, through: [], medals: [26, 45, 120], seconds: 120 },
  { id: 'show', kind: 'show', title: 'Show off at Boat Quay', about: 'Tricks and combos for the lunch crowd', from: from('Boat Quay'), through: [], medals: [20_000, 8000, 2500], seconds: 75 },
  { id: 'bay', kind: 'bus', title: 'Beat the bus round the bay', about: 'It takes the bridge. You have a shortcut', from: from('Esplanade'), through: [SANDS], medals: [40, 52, 75], seconds: 75 },
  { id: 'spill', kind: 'spill', title: 'Don’t spill the kopi peng', about: 'Tiong Bahru to Chinatown, with a full cup', from: from('Tiong Bahru Market'), through: [goal('Pagoda Street')], medals: [0.95, 0.75, 0.01], seconds: 150 },
  { id: 'rooftops', kind: 'chase', title: 'The mynah strikes again', about: 'Over the red roofs of Chinatown, with your kopi', from: from('Pagoda Street'), through: [], round: [goal('Tiong Bahru Market'), goal('Duxton Hill'), goal('Pagoda Street')], medals: [45, 75, 150], seconds: 150 },
  { id: 'roof', kind: 'clock', title: 'Up to the roof', about: 'From the Supertrees to the top of Marina Bay Sands', from: from('Gardens by the Bay'), through: [ROOF], medals: [28, 40, 75], seconds: 75 },
  { id: 'india', kind: 'bus', title: 'Beat the bus to Sultan Mosque', about: 'Over the shophouses of Little India and Kampong Glam', from: from('Serangoon Road'), through: [goal('Sultan Mosque')], medals: [56, 72, 95], seconds: 95 },
  { id: 'heartland', kind: 'clock', title: 'Heartland hop', about: 'Between the flats of Toa Payoh, from the dragon to the temple', from: from('Toa Payoh Dragon Playground'), through: [goal('Shuang Lin Monastery')], medals: [19, 26, 45], seconds: 45 },
  { id: 'birdhunt', kind: 'chase', title: 'One last feather', about: 'From Haji Lane to Little India and back. It has had practice', from: from('Haji Lane'), through: [], round: [goal('Raffles Hotel'), goal('National Museum'), goal('Serangoon Road'), goal('Haji Lane')], medals: [45, 75, 150], seconds: 150 },
  { id: 'tour', kind: 'clock', title: 'Grand tour of the bay', about: 'Merlion, Esplanade, Flyer, Gardens and up to the roof', from: from('Lau Pa Sat'), through: [goal('Merlion Park'), goal('Esplanade'), goal('Singapore Flyer'), goal('Gardens by the Bay'), ROOF], medals: [145, 180, 240], seconds: 240 },
  { id: 'katong', kind: 'spill', title: 'Home from Katong', about: 'The long way back to Lau Pa Sat, with kopi in hand', from: from('Koon Seng Road'), through: [goal('Lau Pa Sat')], medals: [0.7, 0.4, 0.01], seconds: 480 },
];

export const runCalled = (id: string | null): Run | undefined => RUNS.find((run) => run.id === id);

export type Medal = 'gold' | 'silver' | 'bronze';
export const MEDALS: readonly Medal[] = ['gold', 'silver', 'bronze'];
/** Points and what is left of a drink are better the more there is, times the less. */
export const more = ({ kind }: Run): boolean => kind === 'show' || kind === 'spill';
export const better = (run: Run, a: number, b: number): boolean => (more(run) ? a > b : a < b);
export const medalFor = (run: Run, value: number): Medal | null => MEDALS.find((_, i) => !better(run, run.medals[i]!, value)) ?? null;

export const clock = (seconds: number): string => {
  const whole = Math.max(0, Math.ceil(seconds - 1e-6));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};
/** What there is to do now, in a few words. `next` is the place it goes to, `left` how often the mynah still has to be grabbed or the lizard tickled. */
export function task({ kind, through }: Run, next: Goal | null, left = kind === 'lizard' ? TICKLES : GRABS): string {
  if (kind === 'lizard') return left === TICKLES ? 'Land on the lizard’s back' : left > 1 ? `Tickle it ${left} more times` : 'One more tickle!';
  if (kind === 'chase') return left === GRABS ? 'Catch the mynah' : left > 1 ? `Grab it ${left} more times` : 'One more grab!';
  if (!next) return 'Show off with tricks';
  const place = next.name.replace(/^the (?!roof)/, '');
  if (kind === 'bus') return `Beat the bus to ${place}`;
  if (kind === 'spill') return `Bring the kopi to ${place}`;
  return through.length > 1 ? `${through.indexOf(next) + 1} of ${through.length}: get to ${place}` : `Get to ${place}`;
}
/** A result as people read it. */
export function worded(run: Run, value: number): string {
  if (run.kind === 'show') return `${Math.round(value).toLocaleString('en')} points`;
  if (run.kind === 'spill') return `${Math.ceil(value * 100)}% left`;
  const tenths = Math.round(value * 10);
  return `${Math.floor(tenths / 600)}:${String(Math.floor((tenths % 600) / 10)).padStart(2, '0')}.${tenths % 10}`;
}

/** What a friend's link asks to beat, and the way that friend took. */
export interface Dare { run: Run; beat: number | null; trail: Trail | null }
/** Metres from the start of a mission to where someone's way through it may begin. */
const BEGINS = 150;
/** Letters. A way that takes more stays out of the link, which some apps would cut. */
const MOST = 1800;

/** From an address such as ?swing&run=orchard&beat=83.4, sent by a friend. */
export function challengeIn(params: URLSearchParams): Dare | null {
  const run = runCalled(params.get('run'));
  if (!run) return null;
  const beat = Number(params.get('beat') || NaN);
  const trail = readTrail(params.get('way'));
  const fits = trail && Math.hypot(trail[0]!.x - run.from.x, trail[0]!.z - run.from.z) < BEGINS;
  return { run, beat: Number.isFinite(beat) && beat > 0 && beat < 1e7 ? beat : null, trail: fits ? trail : null };
}
export function challenge(run: Run, value: number, site = 'https://singaride.com/', trail: Trail = []): string {
  const way = trail.length > 1 ? packTrail(trail) : '';
  return `${site}?swing&run=${run.id}&beat=${run.kind === 'show' ? Math.round(value) : run.kind === 'spill' ? value.toFixed(2) : value.toFixed(1)}${way && way.length <= MOST ? `&way=${way}` : ''}`;
}
