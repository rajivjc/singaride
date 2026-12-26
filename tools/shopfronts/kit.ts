/**
 * Shops for the ground floor of any building. Call `shop` for one unit or
 * `shopRow` for a stretch of wall. See README.md.
 */
import { ROOM_VARIANTS, halfCell, smallCell, UPRIGHTS, uprightCell, wideCell, type Cell, type RoomName, type Small } from '../../src/modules/shopfronts/atlas.ts';
import { svy21ToWgs84, worldToSvy21 } from '../../src/world/grid.ts';
import { HOUSE_FIRSTS, HOUSE_KINDS, NAMES, REAL_HOUSES, TRADES, makeShop, tradeFirst, type Front, type Name, type Quarter, type Shop, type Trade } from './catalogue.ts';
import type { City } from '../buildings/city.ts';
import { closedFront, holesIn } from './closed.ts';
import { barTables, putGoods } from './goods.ts';
import { Frame, art, cut, type Coat, type P, type ShopMesh, type V3 } from './mesh.ts';
import { HOUSE_CELLS, WIDTHS } from './widths.ts';

/** A shop that is trading: the middle of its door in tile metres, the floor's height, what kind it is and how it is closed off. */
export type OpenShop = [x: number, y: number, z: number, room: RoomName, front: Front];

/** An office building with a name of its own. `key` is the one given to `lobby`. */
export interface House {
  key: string;
  x: number;
  z: number;
  name: readonly [first: string, kind: string];
}

export interface Solids {
  /** x, z, radius, bottom y, top y. */
  circles: [number, number, number, number, number][];
  /** ax, az, bx, bz, bottom y, top y. */
  walls: [number, number, number, number, number, number][];
  /** Outlines seen from above. */
  rings: { points: P[]; bottom: number; top: number }[];
}

/** What the kit draws into. A `Site` from tools/buildings is one of these. */
export interface ShopSite {
  shops: ShopMesh;
  /** Things that are only loaded close to the rider. */
  goods: ShopMesh;
  /** Every name board so far, as `name/trade`, so that no name comes twice within a few streets. */
  placed: { x: number; z: number; shop: string }[];
  /** The office buildings that have a name so far, so that no two near each other share a word. */
  houses?: House[];
  /** The shops of this tile that aren't shut. The app gets these as `data.shops`. */
  open?: OpenShop[];
  /**
   * Places for people at market stalls, five numbers each: x, y, z in tile metres, the
   * turn (0 looks towards -z, as for `data.seats`) and 0 for a customer or 1 for the
   * seller. The app gets these as `data.standing`.
   */
  standing?: number[];
  /** What stops the bike, in tile metres. Goods that stand outside a shop are added here. */
  blockers?: Solids;
  /** Knows the mapped paths, which stay clear of loose things. */
  city?: Pick<City, 'streetsNear'>;
  /** Moves world points into the tile. */
  dx: number;
  dz: number;
}

export interface Bay {
  /** Anything that is always the same for this unit. It decides everything left to chance. */
  key: string;
  /** Where the shop's doors are, left to right as seen from the street, in tile metres. */
  a: P;
  b: P;
  /** Heights above sea level: the floor, and the underside of the beam or ceiling. */
  floor: number;
  head: number;
  /** The line of the pillars, when there is a covered walk in front. Tables and goods stand in between. */
  street?: { a: P; b: P };
  /** Square pillars at the left end of the pillar line, and at the right end too for the last unit. Draws a weathered skin around them. */
  pillars?: { wide: number; deep?: number; last?: boolean };
  /** Sets the mix of trades and languages. Worked out from the place when left out. */
  quarter?: Quarter;
  /** A trade from the catalogue, such as `tea`, or a whole shop, such as `lotus/tea`. */
  shop?: string;
  /** Colour of the doors and window frames. */
  wood?: string;
  /** Colour of the wall around the opening. */
  wall?: string;
  /** A house whose front is closed: a plain wall with a door and small windows, and on some a small sign. */
  closed?: boolean;
  /** Closed, and somebody's home: no sign, no awning and no bar tables. */
  home?: boolean;
  /** The walk has a round arch in front, so nothing hangs in it. A closed front then has tall dark glass. */
  arched?: boolean;
  /** Leave out what sticks out over the pavement: hanging signs, awnings and blinds. */
  flush?: boolean;
  /**
   * A shop in a mall: glass from floor to ceiling, nothing over the pavement, never
   * shut, and its name in flat letters on a band that all its neighbours share. This
   * is the colour of the band. It takes 0.7 m above `head`.
   */
  mall?: string;
  /** False where something else is drawn over the beam. */
  board?: boolean;
}

const WOODS = ['#2f5d50', '#2c4a6b', '#6b3a2a', '#7d2f2a', '#3f7f7a', '#4a4f54', '#8a6a3a'];
/** Painted steel and bare aluminium, in the housing estates. */
const FRAMES = ['#8d9294', '#b4b7b3', '#4a4f54', '#3d566b', '#7a7f7c'];
const CANVAS = ['#a83a30', '#2f6a55', '#2f5580', '#c08a2e', '#7a4468', '#c0623c'];
const RISERS: Small[] = ['tiles-green', 'tiles-pink', 'tiles-blue'];
const WHITE = '#ffffff';

/** The same scatter every time for the same place. */
export function dice(key: string): (n: number) => number {
  let h = 2166136261;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
  return (n) => {
    let k = Math.imul(h ^ Math.imul(n + 1, 0x9e3779b1), 0x85ebca6b);
    k = Math.imul(k ^ (k >>> 13), 0xc2b2ae35);
    return ((k ^ (k >>> 16)) >>> 0) / 4294967296;
  };
}
const pick = <T>(list: readonly T[], t: number): T => list[Math.min(list.length - 1, Math.floor(t * list.length))]!;

/** South, west, north, east. The first that holds a point wins. */
const QUARTERS: [Quarter, number, number, number, number][] = [
  ['kampong-glam', 1.2990, 103.8565, 1.3055, 103.8625],
  ['little-india', 1.3030, 103.8485, 1.3125, 103.8580],
  ['quays', 1.2848, 103.8482, 1.2882, 103.8520],
  ['quays', 1.2878, 103.8425, 1.2922, 103.8482],
  ['chinatown', 1.2755, 103.8390, 1.2865, 103.8482],
  // Toa Payoh.
  ['heartland', 1.3220, 103.8300, 1.3530, 103.8800],
];
/** The mix of trades at a place in the world. */
export function quarterAt(x: number, z: number): Quarter {
  const { e, n } = worldToSvy21(x, z);
  const { lat, lon } = svy21ToWgs84(e, n);
  return QUARTERS.find(([, s, w, no, ea]) => lat >= s && lat <= no && lon >= w && lon <= ea)?.[0] ?? 'city';
}

/** Metres within which a name or a trade isn't used again, as long as there are others. */
const APART = { name: 320, trade: 24 };
type Placed = ShopSite['placed'];
/** The shops of a list by squares of `APART.name` metres. The list only ever grows. */
const squares = new WeakMap<Placed, { count: number; cells: Map<number, Placed[number][]> }>();
const square = (x: number, z: number): number => Math.floor(x / APART.name) * 65536 + Math.floor(z / APART.name);
function* shopsAround(placed: Placed, x: number, z: number): Generator<Placed[number]> {
  let known = squares.get(placed);
  if (!known || known.count > placed.length) squares.set(placed, (known = { count: 0, cells: new Map() }));
  for (; known.count < placed.length; known.count++) {
    const p = placed[known.count]!;
    const list = known.cells.get(square(p.x, p.z));
    if (list) list.push(p);
    else known.cells.set(square(p.x, p.z), [p]);
  }
  for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) yield* known.cells.get(square(x + dx * APART.name, z + dz * APART.name)) ?? [];
}
/** A trade that suits the place, and the name that was used least close by. */
export function choose(quarter: Quarter, roll: (n: number) => number, x: number, z: number, placed: Placed, wanted?: string): Shop {
  const near = new Map<string, number>();
  for (const p of shopsAround(placed, x, z)) {
    // Many are too far away, and this tells sooner than the distance does.
    if (Math.abs(p.x - x) > APART.name || Math.abs(p.z - z) > APART.name) continue;
    const away = Math.hypot(p.x - x, p.z - z);
    if (away > APART.name) continue;
    for (const id of [p.shop, ...p.shop.split('/')]) if (away < (near.get(id) ?? Infinity)) near.set(id, away);
  }
  const away = (id: string): number => near.get(id) ?? Infinity;
  const [first, second] = wanted?.split('/') ?? [];
  let trade: Trade | undefined = TRADES.find((t) => t.id === (second ?? first));
  if (!trade) {
    const fits = TRADES.filter((t) => t.in[quarter]);
    const fresh = fits.filter((t) => away(t.id) > APART.trade);
    const list = fresh.length > 3 ? fresh : fits;
    let left = roll(0) * list.reduce((sum, t) => sum + t.in[quarter]!, 0);
    trade = list.find((t) => (left -= t.in[quarter]!) < 0) ?? list.at(-1)!;
  }
  const { family, meat } = trade;
  const names = NAMES.filter((n) => n.family === family && !(meat && n.beast));
  // On a long street all the names run out. Then take one of those last seen furthest away, with a trade it doesn't have nearby.
  const unused = names.filter((n) => away(n.id) === Infinity);
  const sign = (n: Name): number => away(`${n.id}/${trade.id}`);
  const list = unused.length ? unused
    : [...names].sort((a, b) => away(b.id) - away(a.id)).slice(0, 7).sort((a, b) => (sign(b) === sign(a) ? 0 : sign(b) - sign(a))).slice(0, 1);
  return makeShop(NAMES.find((n) => second && n.id === first) ?? pick(list, roll(14)), trade, roll(15), quarter === 'heartland');
}

/** Splits a wall into units and puts a shop in each. `taken` is a stretch, in metres from `a`, that has another sign over the shops, so those there get no board. */
export function shopRow(site: ShopSite, bay: Bay, unit = 5.6, taken?: readonly [number, number]): void {
  const length = Math.hypot(bay.b[0] - bay.a[0], bay.b[1] - bay.a[1]);
  const n = Math.max(1, Math.round(length / unit));
  const between = (p: P, q: P, t: number): P => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  for (let i = 0; i < n; i++) {
    const cutOut = (p: P, q: P): { a: P; b: P } => ({ a: between(p, q, i / n), b: between(p, q, (i + 1) / n) });
    const free = !taken || (length * (i + 1)) / n <= taken[0] || (length * i) / n >= taken[1];
    shop(site, { ...bay, ...(free ? {} : { board: false }), key: `${bay.key}/${i}`, ...cutOut(bay.a, bay.b), ...(bay.pillars ? { pillars: { ...bay.pillars, last: i === n - 1 } } : {}), ...(bay.street ? { street: cutOut(bay.street.a, bay.street.b) } : {}) });
  }
}

const apart = (a: House, x: number, z: number): number => Math.hypot(a.x - x, a.z - z);

/**
 * The name of an office building, always the same for the same key. `p` is any point of
 * it, in tile metres. With other `firsts` than the painted ones, write the name yourself. High buildings get names such as KAPUR TOWER, others KAPUR HOUSE.
 */
export function houseName(site: ShopSite, key: string, p: P, high = false, firsts: readonly string[] = HOUSE_FIRSTS): House['name'] {
  const houses = (site.houses ??= []);
  const known = houses.find((h) => h.key === key);
  if (known) return known.name;
  const [x, z] = [p[0] - site.dx, p[1] - site.dz];
  const roll = dice(`${key}/name`);
  // The first word used furthest away, or never. Among those never used, chance decides.
  const nearest = (word: string): number => Math.min(1e6, ...houses.filter((h) => h.name[0] === word).map((h) => apart(h, x, z)));
  const first = firsts.map((word, i) => ({ word, far: nearest(word) + roll(i) })).sort((a, b) => b.far - a.far)[0]!.word;
  const near = new Set(houses.filter((h) => apart(h, x, z) < 150).map((h) => h.name[1]));
  const kinds: readonly string[] = HOUSE_KINDS[high ? 'tall' : 'low'].filter((k) => !REAL_HOUSES.includes(`${first} ${k}`));
  const taken = new Set(houses.filter((h) => h.name[0] === first).map((h) => h.name[1]));
  const fresh = kinds.filter((k) => !taken.has(k));
  const free = fresh.filter((k) => !near.has(k));
  const kind = pick(free.length ? free : fresh.length ? fresh : kinds, roll(90));
  const name = [first, kind] as const;
  houses.push({ key, x, z, name });
  return name;
}

/** How long a building's name is, on a board `high` metres high. The letters are half as high. */
export const nameLength = (name: House['name'], high: number): number =>
  name.reduce((sum, word) => { const [, , w, h] = HOUSE_CELLS[word]!; return sum + (w * high) / h; }, 0);

/** A building's name in one line, `out` metres in front of the wall and centred on `middle`. */
export function nameBoard(f: Frame, name: House['name'], middle: number, y: number, high: number, out: number, coat: Omit<Coat, 'art'>): void {
  let s = middle - nameLength(name, high) / 2;
  for (const word of name) {
    const picture = HOUSE_CELLS[word]!;
    const long = (picture[2] * high) / picture[3];
    f.front(s, s + long, y, y + high, out, art(picture, coat));
    s += long;
  }
}

export interface Hall {
  /** Anything that is always the same for this wall. It decides everything left to chance. */
  key: string;
  /** Left to right as seen from the street, in tile metres. */
  a: P;
  b: P;
  /** Heights above sea level: the ground, and the underside of the wall above. */
  floor: number;
  head: number;
  /** The metal of the window frames and of the band over the doors. */
  metal?: string;
  /** False leaves out the building's name over the door. */
  named?: boolean;
}

/**
 * The ground floor of an office building or a hotel: tall glass with a lobby behind
 * it and doors in the middle. Nothing stands out more than 0.3 m. For canopies and
 * columns in front, see the building's own file.
 */
export function lobby(site: ShopSite, hall: Hall): boolean {
  const f = new Frame(site.shops, hall.a, hall.b);
  const close = f.on(site.goods);
  const tall = hall.head - hall.floor;
  if (f.length < 3 || tall < 2.7) return false;
  const roll = dice(hall.key);
  const { floor } = hall;
  const metal: Coat = { colour: hall.metal ?? pick(['#33383b', '#4a4640', '#7c8284', '#5c4a38'], roll(0)), finish: 'metal' };
  const stone: Coat = { colour: pick(['#8d877b', '#6f6d69', '#a89c88', '#57585a'], roll(1)), finish: 'gloss' };
  const steel: Coat = { colour: '#b4b8b8', finish: 'metal' };
  // The band over the glass, where the name goes.
  const band = Math.min(0.75, tall * 0.16);
  const top = hall.head - band;
  const foot = floor + 0.14;
  f.box(0, f.length, 0.02, 0.2, top, hall.head, metal, { bottom: true });

  // One hall every ten metres or so, with a stone pier between them.
  const halls = Math.max(1, Math.round(f.length / 10));
  const middle = Math.floor(halls / 2);
  const pier = 0.45;
  for (let i = 0; i <= halls; i++) {
    const s = Math.max(0, Math.min(f.length - pier, (f.length * i) / halls - pier / 2));
    f.bar(s + pier / 2, pier / 2, 0.02, 0.24, floor - 0.1, top, stone);
  }
  for (let i = 0; i < halls; i++) {
    const l = i ? (f.length * i) / halls + pier / 2 : pier;
    const r = i < halls - 1 ? (f.length * (i + 1)) / halls - pier / 2 : f.length - pier;
    const kind: RoomName = i === middle || roll(20 + i) < 0.35 ? 'lobby' : 'lounge';
    // Every second hall is the mirror image of the one before it.
    const variant = i % 2 ? 3 : pick([0, 4], roll(40));
    f.mesh.room(f.at(l, 0.05, floor), f.at(r, 0.05, floor), top - floor, kind, 8, true, variant);
    const wide = i === middle ? Math.min(3.6, r - l - 0.3) : 0;
    const [d0, d1] = [(l + r - wide) / 2, (l + r + wide) / 2];
    // Uprights every metre and a half, and one bar across at the height of the doors.
    const rail = floor + Math.min(2.5, (top - floor) * 0.8);
    for (const [s0, s1] of wide ? [[l, d0], [d1, r]] as const : [[l, r]] as const) {
      f.box(s0, s1, 0.05, 0.2, floor - 0.1, foot, stone);
      const n = Math.max(1, Math.round((s1 - s0) / 1.6));
      for (let k = 1; k < n; k++) f.bar(s0 + ((s1 - s0) * k) / n, 0.03, 0.05, 0.16, foot, top, metal);
      // White dots at the height of the eyes, so that nobody walks into the glass.
      for (let s = s0 + 0.12; s < s1 - 0.1; s += 0.3) close.front(s, s + 0.07, floor + 1.35, floor + 1.42, 0.08, { colour: '#dfe4e2' });
    }
    if (top - rail > 0.3) f.box(l, r, 0.05, 0.14, rail, rail + 0.06, metal, { bottom: true });
    if (!wide) continue;
    // Two sliding doors between fixed panes, with a mat in front.
    const leaf = wide / 4;
    for (const [k, s] of [d0, d0 + leaf, d0 + leaf * 2, d0 + leaf * 3, d1].entries()) f.bar(s, k % 4 ? 0.035 : 0.06, 0.05, k % 4 ? 0.2 : 0.26, floor, rail, metal);
    f.box(d0, d1, 0.05, 0.28, rail, rail + 0.16, metal, { bottom: true });
    f.box(d0, d1, 0.05, 0.13, floor, floor + 0.09, metal);
    for (const s of [d0 + leaf * 2 - 0.11, d0 + leaf * 2 + 0.11]) close.bar(s, 0.015, 0.23, 0.27, floor + 0.8, floor + 1.6, steel);
    close.box((d0 + d1) / 2 - 0.16, (d0 + d1) / 2 + 0.16, 0.28, 0.3, rail + 0.04, rail + 0.1, { colour: '#1c1f20' });
    close.top(d0 + leaf * 0.6, d1 - leaf * 0.6, 0.02, 0.38, floor + 0.025, { colour: '#3b3d3c', finish: 'cloth' });
    if (hall.named !== false && band > 0.4) {
      const name = houseName(site, hall.key, hall.a);
      const high = Math.min(band * 0.86, 0.55);
      if (nameLength(name, high) < r - l) nameBoard(f, name, (d0 + d1) / 2, (top + hall.head - high) / 2, high, 0.22, { colour: metal.colour, ink: pick(['white', 'gold'] as const, roll(3)), finish: 'metal', glow: 1 });
    }
  }
  return true;
}

export function shop(site: ShopSite, bay: Bay): Shop | null {
  const door = new Frame(site.shops, bay.a, bay.b);
  const w = door.length;
  const tall = bay.head - bay.floor;
  if (w < 2.2 || w > 14 || tall < 2.3) return null;
  const roll = dice(bay.key);
  const [x, z] = [(bay.a[0] + bay.b[0]) / 2 - site.dx, (bay.a[1] + bay.b[1]) / 2 - site.dz];
  const cm = (v: number): number => Math.round(v * 100) / 100;
  const quarter = bay.mall ? 'mall' : bay.quarter ?? quarterAt(x, z);
  /** Another shop at this door, which nobody else nearby is called. */
  const settle = (dice: (n: number) => number, wanted?: string): Shop => {
    const found = choose(quarter, dice, x, z, site.placed, wanted);
    site.placed.push({ x, z, shop: found.id });
    return found;
  };
  if (bay.closed) {
    closedHouse(site, bay, door, roll, settle);
    return null;
  }
  const chosen = settle(roll, bay.shop);
  if (bay.mall) {
    site.open?.push([cm(x + site.dx), cm(bay.floor), cm(z + site.dz), chosen.room, 'glazed']);
    mallFront(door, door.on(site.goods), bay, bay.mall, chosen, roll);
    return chosen;
  }

  const estate = quarter === 'heartland';
  // Nobody has old timber doors under a block of flats.
  const kept: Shop = estate && chosen.front === 'timber' ? { ...chosen, front: 'glazed' } : chosen;
  const wood = bay.wood ?? pick(estate ? FRAMES : WOODS, roll(1));
  const state = bay.shop ? 'trading' : stateOf(roll(2), chosen);
  if (state !== 'shut') site.open?.push([cm(x + site.dx), cm(bay.floor), cm(z + site.dz), chosen.room, estate && chosen.front === 'timber' ? 'glazed' : chosen.front]);
  const deep = bay.street ? Math.abs(depth(bay.a, bay.street.a, bay.street.b)) : 0;
  const shade = bay.street && deep > 1 ? underRoof(bay, bay.street, deep) : null;
  site.shops.shade = site.goods.shade = shade;
  facade(door, door.on(site.goods), bay, kept, wood, state, roll);

  const front = bay.street ? new Frame(site.shops, bay.street.a, bay.street.b) : door;
  const face = bay.street ? 0 : 0.1;
  if (bay.street) {
    if (deep > 1) walkway(door, door.on(site.goods), bay, deep, estate, roll);
    if (deep > 1.4) putGoods(door.on(site.goods), bay.floor, bay.head, deep, chosen, state === 'shut', roll, site);
  }
  site.shops.shade = site.goods.shade = null;

  if (bay.pillars) pillars(front, bay, bay.pillars, roll);
  const close = front.on(site.goods);
  if (estate) {
    if (bay.board !== false) estateBoard(front, bay.head, face, chosen, roll);
    if (!bay.flush && front.length > 2.5 && roll(11) < 0.28) awning(front, 0.5, front.length - 0.5, bay.head - 0.06, face, pick(CANVAS, roll(12)), roll);
    if (bay.street && deep > 1.4 && roll(203) < 0.6) walkSign(close, bay.head, chosen, roll(204));
    return chosen;
  }
  // One sign is usual. Some shops have another, more of them in the streets of shops.
  const more = roll(9) / (quarter === 'lanes' ? 0.3 : 0.6);
  const extra = more < 1 ? pick(['upright', 'pillar', 'walk', 'beside'] as const, more) : null;
  const slung = bay.board !== false ? board(front, close, bay, face, chosen, extra === 'beside', () => settle((n) => roll(300 + n)), roll) : false;
  if (!bay.flush && !bay.arched) overhead(front, bay.head, face, chosen, slung, extra === 'upright', roll);
  if (bay.street) {
    // The shop upstairs, or this one again, on the left pillar.
    if (extra === 'pillar') pillarSign(front, bay.floor, roll(201) < 0.45 ? choose(quarter, (n) => roll(320 + n), x, z, site.placed) : chosen);
    if (deep > 1.4 && !bay.flush && !slung && extra === 'walk') walkSign(close, bay.head, chosen, roll(204));
  }
  return chosen;
}

/** Awnings over bars and restaurants with a closed front are plain and dark. */
const DARK_CANVAS = ['#2a2b2d', '#2a2b2d', '#3d2a24', '#22403a', '#6e2a28'];

function closedHouse(site: ShopSite, bay: Bay, door: Frame, roll: (n: number) => number, settle: (dice: (n: number) => number) => Shop): void {
  const deep = bay.street ? Math.abs(depth(bay.a, bay.street.a, bay.street.b)) : 0;
  const covered = bay.street !== undefined && deep > 1;
  const close = door.on(site.goods);
  site.shops.shade = site.goods.shade = covered ? underRoof(bay, bay.street!, deep) : null;
  closedFront(door, close, bay.floor, bay.head, bay.wall ?? '#d8cfba', roll, bay.home ? false : bay.arched || undefined);
  const space = bay.head - bay.floor - 2.62;
  if (bay.board !== false && !bay.home && space > 0.25 && roll(60) < 0.4) {
    const shop = settle(roll);
    const { ratio } = halves(shop);
    const tall = Math.min(space, 0.34, (door.length * 0.6) / ratio);
    plate(door, shop, (door.length - tall * ratio) / 2, bay.floor + 2.54, tall, 0.05, 0.1);
  }
  if (covered) {
    walkway(door, close, bay, deep, false, roll);
    if (deep > 1.8 && !bay.home && roll(61) < 0.35) barTables(close, bay.floor, deep, holesIn(door.length, roll, bay.arched || undefined).filter((h) => h.kind === 'window').map((h) => (h.s0 + h.s1) / 2), roll, site);
  }
  site.shops.shade = site.goods.shade = null;
  const front = bay.street ? new Frame(site.shops, bay.street.a, bay.street.b) : door;
  if (bay.pillars) pillars(front, bay, bay.pillars, roll);
  if (!bay.flush && !bay.arched && !bay.home && front.length > 2.8 && roll(62) < 0.28) awning(front, 0.5, front.length - 0.5, bay.head - 0.06, bay.street ? 0 : 0.1, pick(DARK_CANVAS, roll(63)), (n) => (n === 233 ? 1 : roll(n)));
}

/** Metres that a mall's band of names takes above the glass. */
const BAND = 0.7;
function mallFront(f: Frame, close: Frame, bay: Bay, band: string, shop: Shop, roll: (n: number) => number): void {
  const w = f.length;
  const { floor, head } = bay;
  const metal: Coat = { colour: pick(['#2c2f31', '#8d9293', '#4a3f34', '#d5d3cc'], roll(1)), finish: 'metal' };
  const steel: Coat = { colour: '#b4b8b8', finish: 'metal' };
  const pier = 0.16;
  // Half a pier at each end, so that two shops share one.
  const stone: Coat = { colour: bay.wall ?? '#d9d6cd', finish: 'gloss' };
  f.front(0, pier, floor - 0.05, head, 0.14, stone);
  f.front(w - pier, w, floor - 0.05, head, 0.14, stone);
  f.side(pier, 0.05, 0.14, floor, head, true, stone);
  f.side(w - pier, 0.05, 0.14, floor, head, false, stone);
  const [l, r] = [pier, w - pier];
  f.mesh.room(f.at(l, 0.05, floor), f.at(r, 0.05, floor), head - floor, shop.room, 4, true, Math.floor(roll(8) * ROOM_VARIANTS));
  f.box(l, r, 0.05, 0.1, head - 0.07, head, metal, { bottom: true });
  f.box(l, r, 0.05, 0.12, floor - 0.05, floor + 0.08, metal);

  // A door at one side or in the middle, as high as the glass is or nearly so.
  const leaf = 0.95;
  const door = pick([l + 0.25, (l + r - leaf) / 2, r - 0.25 - leaf], roll(4));
  for (const s of [door, door + leaf]) f.bar(s, 0.03, 0.05, 0.12, floor, head - 0.07, metal);
  close.bar(door + (door < w / 2 ? leaf - 0.12 : 0.12), 0.015, 0.11, 0.15, floor + 0.75, floor + 1.65, steel);
  // Panes meet edge to edge, with only a thin joint between them.
  for (const [s0, s1] of [[l, door], [door + leaf, r]] as const) {
    const n = Math.round((s1 - s0) / 1.7);
    for (let i = 1; i < n; i++) f.front(s0 + ((s1 - s0) * i) / n - 0.012, s0 + ((s1 - s0) * i) / n + 0.012, floor + 0.08, head - 0.07, 0.07, metal);
  }

  // The band runs on from shop to shop. The letters are on it, all at one height and of one size.
  f.box(0, w, 0.02, 0.2, head, head + BAND, { colour: band }, { bottom: true });
  if (bay.board === false) return;
  const { cells, split, ratio } = halves(shop);
  const wide = Math.min(w - 0.5, 0.52 * ratio);
  const tall = wide / ratio;
  const [s0, y] = [(w - wide) / 2, head + (BAND - tall) / 2];
  const light = parseInt(band.slice(3, 5), 16) > 130;
  const flat = (cell: Cell): Coat => art(cell, { colour: band, ink: light ? 'black' : 'white', glow: light ? 0 : 1 });
  f.front(s0, s0 + wide * split, y, y + tall, 0.22, flat(cells[0]));
  f.front(s0 + wide * split, s0 + wide, y, y + tall, 0.22, flat(cells[1]));
}

/** Trading, with the shutter half down or the old doors closed, or shut for the day. */
type State = 'trading' | 'half' | 'shut';
function stateOf(t: number, shop: Shop): State {
  if (t < 0.13) return 'shut';
  return t < 0.3 && shop.front !== 'glazed' ? 'half' : 'trading';
}
/** Under the first floor it gets darker towards the doors, most of all along the ceiling. */
function underRoof(bay: Bay, street: { a: P; b: P }, deep: number): (p: V3) => number {
  return ([x, y, z]) => {
    const inside = Math.max(0, Math.min(1, Math.abs(Math.min(0, depth([x, z], street.a, street.b))) / deep));
    const up = Math.max(0, Math.min(1, (y - bay.floor) / (bay.head - bay.floor)));
    return 1 - 0.42 * inside * (2 - inside) * (0.5 + 0.5 * up * up);
  };
}

/** The ceiling and the tiled floor of the covered walk. */
function walkway(f: Frame, close: Frame, bay: Bay, deep: number, estate: boolean, roll: (n: number) => number): void {
  const plaster: Coat = { colour: pick(['#cdc6b4', '#c2bfae', '#cfc2a4', '#b9bdb2'], roll(205)) };
  for (const [o0, o1] of [[0, deep * 0.6], [deep * 0.6, deep - 0.02]] as const) f.under(0, f.length, o0, o1, bay.head - 0.025, plaster);
  const n = Math.max(1, Math.round(f.length / 1.7));
  const red = roll(206) < (estate || bay.quarter === 'kampong-glam' || bay.quarter === 'little-india' ? 0.6 : 0.88);
  const tiles = estate && !red ? art(smallCell('marble'), { colour: '#b9b5ab' }) : art(wideCell(red ? 'walk-red' : 'walk-cement'));
  for (let i = 0; i < n; i++) for (const row of [0, 1]) close.top((f.length * i) / n, (f.length * (i + 1)) / n, (deep * row) / 2, (deep * (row + 1)) / 2, bay.floor + 0.02, tiles);
}

/** A weathered skin on the pillars that hold up the first floor, with a foot, a head and sometimes tiles. */
function pillars(f: Frame, bay: Bay, { wide, deep = wide, last }: { wide: number; deep?: number; last?: boolean }, roll: (n: number) => number): void {
  const skin = 0.015;
  const tiled = !bay.arched && roll(207) < (bay.quarter === 'kampong-glam' || bay.quarter === 'little-india' ? 0.14 : 0.04) ? art(smallCell(pick(RISERS, roll(208))), { finish: 'gloss', colour: '#dcd6c8' }) : null;
  const foot: Coat = { colour: pick(['#5a554c', '#6a5a4c', '#4d5350'], roll(209)) };
  const cap: Coat = { colour: shaded(bay.wall ?? '#d8cfba') };
  for (const [i, s] of (last ? [0, f.length - wide] : [0]).entries()) {
    const from = roll(210 + i) * 0.8;
    const faces = (y0: number, y1: number, out: number, coat: Coat): void => {
      f.front(s - out, s + wide + out, y0, y1, out, coat);
      f.side(s + wide + out, -deep - out, out, y0, y1, true, coat);
      f.side(s - out, -deep - out, out, y0, y1, false, coat);
      f.mesh.quad(f.at(s + wide + out, -deep - out, y0), f.at(s - out, -deep - out, y0), f.at(s - out, -deep - out, y1), f.at(s + wide + out, -deep - out, y1), coat);
    };
    // Most were painted lately, and a few have been left for years. The picture is dirtiest at its foot.
    const age = roll(212 + i);
    const [y0, y1] = age < 0.94 ? [0, 0.68] : [0.2, 1];
    const wall = bay.wall ?? '#d8cfba';
    if (age > 0.18 && age < 0.82) faces(bay.floor - 0.1, bay.head, skin, { colour: wall });
    else faces(bay.floor - 0.1, bay.head, skin, art(cut(wideCell('plaster'), from, y0, from + 0.2, y1), { colour: wall }));
    if (tiled) for (let k = 0; k < 3; k++) faces(bay.floor + 0.14 + k * 0.42, bay.floor + 0.14 + (k + 1) * 0.42, 0.025, tiled);
    else faces(bay.floor - 0.1, bay.floor + 0.12, 0.03, foot);
    faces(bay.head - 0.15, bay.head - 0.03, 0.045, cap);
    f.under(s - 0.045, s + wide + 0.045, -deep - 0.045, 0.045, bay.head - 0.15, cap);
  }
}

const depth = (p: P, a: P, b: P): number =>
  ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / (Math.hypot(b[0] - a[0], b[1] - a[1]) || 1);

/** The wall with its opening: doors, windows, what is above them and the room behind. `close` takes what is too thin to see from far off. */
function facade(f: Frame, close: Frame, bay: Bay, shop: Shop, wood: string, state: State, roll: (n: number) => number): void {
  const w = f.length;
  const { floor, head } = bay;
  const high = Math.min(2.55, head - floor - 0.12);
  const lintel = floor + high;
  const jamb = Math.min(0.3, w * 0.06);
  const [l, r] = [jamb, w - jamb];
  const wall: Coat = { colour: bay.wall ?? '#d8cfba' };
  const frame: Coat = { colour: wood, finish: 'gloss' };
  const steel: Coat = { colour: '#8d9294', finish: 'metal' };
  const skin = 0.05;
  const variant = Math.floor(roll(8) * ROOM_VARIANTS);

  f.front(0, l, floor, head, skin, wall);
  f.front(r, w, floor, head, skin, wall);
  const above = head - lintel;

  const slats = art(smallCell('shutter'), { finish: 'metal', colour: pick(['#ffffff', '#9fc0be', '#d8b98a', '#a9bd92', '#a7b4cf', '#c99a8c'], roll(3)) });
  if (state === 'shut') {
    if (shop.front === 'glazed' || roll(215) < 0.55) {
      f.front(l, r, floor, lintel, skin, slats);
      f.box(l, r, skin, 0.24, lintel - 0.05, head, steel, { bottom: true });
    } else {
      // Loose boards slotted in one by one, as old shops close.
      const n = Math.round((r - l) / 0.9);
      for (let i = 0; i < n; i++) f.front(l + ((r - l) * i) / n, l + ((r - l) * (i + 1)) / n, floor, lintel, skin, art(smallCell('timber'), { colour: tinted(wood) }));
      f.box(l, r, skin, 0.14, floor, floor + 0.1, frame);
      f.box(l, r, skin, 0.14, lintel - 0.08, lintel, frame, { bottom: true });
      f.front(l, r, lintel, head, skin, art(cut(wideCell('plaster'), 0, 0, 1, 0.3), { colour: bay.wall ?? '#d8cfba' }));
      close.front(l, r, floor + 1.15, floor + 1.22, skin + 0.04, steel);
    }
    return;
  }

  if (shop.front === 'open') {
    f.mesh.room(f.at(l, skin, floor), f.at(r, skin, floor), high, shop.room, 6, false, variant);
    // The rolled-up shutter in its box, and folding gates pushed to the sides.
    if (above > 0.15) f.box(l, r, skin, 0.3, lintel, Math.min(head, lintel + 0.34), { colour: wood }, { bottom: true });
    if (above > 0.36) f.front(l, r, lintel + 0.34, head, skin, wall);
    if (state === 'half') {
      const low = floor + 1.25 + roll(216) * 0.8;
      const seen = Math.min(1, (lintel - low) / 2.2);
      f.front(l, r, low, lintel, 0.13, { ...slats, art: cut(slats.art!, 0, 1 - seen, 1, 1) });
      f.box(l, r, 0.11, 0.17, low - 0.05, low, steel, { bottom: true });
    }
    for (const [from, way] of [[l, 1], [r, -1]] as const) {
      for (let i = 0; i < 3; i++) {
        const s = from + way * (0.03 + i * 0.08);
        close.front(s - 0.015, s + 0.015, floor, lintel, 0.14, steel);
        close.side(s + way * 0.015, skin, 0.14, floor, lintel, way > 0, steel);
      }
    }
    return;
  }

  const glazed = shop.front === 'glazed';
  f.mesh.room(f.at(l, skin, floor), f.at(r, skin, floor), high, shop.room, 5, true, variant);
  if (above > 0.2) {
    // Air holes over timber fronts, a plain panel over new ones.
    const bays = Math.max(1, Math.round((r - l) / 1.5));
    f.front(l, r, lintel, head, skin, frame);
    if (!glazed) for (let i = 0; i < bays; i++) f.front(l + ((r - l) * i) / bays + 0.06, l + ((r - l) * (i + 1)) / bays - 0.06, lintel + 0.08, head - 0.06, skin + 0.02, art(smallCell('vent')));
  }
  f.box(l, r, skin, 0.13, lintel - 0.09, lintel, frame, { bottom: true });

  // A door, then windows on what is left of the wall.
  const doorWide = glazed ? 0.95 : 1.35;
  const spot = glazed ? pick([l + 0.1, (l + r - doorWide) / 2, r - 0.1 - doorWide], roll(4)) : (l + r - doorWide) / 2;
  const post = (s: number, thick = 0.07): void => f.bar(s, thick / 2, skin, 0.13, floor, lintel - 0.09, frame);
  post(l + 0.035);
  post(r - 0.035);
  post(spot);
  post(spot + doorWide);
  const riser = glazed ? 0.42 : 0.8;
  const tiles = art(smallCell(glazed ? RISERS[Math.floor(roll(5) * 3)]! : 'timber'), { finish: glazed ? 'gloss' : 'matt', ...(glazed ? {} : { colour: wood === '#6b3a2a' ? WHITE : '#d9cdb8' }) });
  for (const [s0, s1] of [[l + 0.07, spot - 0.035], [spot + doorWide + 0.035, r - 0.07]] as const) {
    if (s1 - s0 < 0.25) continue;
    const n = Math.max(1, Math.round((s1 - s0) / (glazed ? 1.7 : 0.9)));
    for (let i = 0; i < n; i++) f.front(s0 + ((s1 - s0) * i) / n, s0 + ((s1 - s0) * (i + 1)) / n, floor, floor + riser, 0.11, tiles);
    f.box(s0, s1, skin, 0.17, floor + riser, floor + riser + 0.06, frame);
    for (let i = 1; i < n; i++) f.front(s0 + ((s1 - s0) * i) / n - 0.025, s0 + ((s1 - s0) * i) / n + 0.025, floor + riser, lintel - 0.09, 0.1, frame);
    if (!glazed) for (let s = s0 + 0.13; s < s1 - 0.05; s += 0.16) close.front(s - 0.01, s + 0.01, floor + riser, lintel - 0.09, 0.09, steel);
    if (glazed && shop.menu && s1 - s0 > 1.2 && roll(6) < 0.6) f.front(s0 + 0.12, s0 + 0.82, floor + 1.05, floor + 1.66, 0.08, art(smallCell(shop.menu)));
  }
  if (glazed) {
    const [s0, s1] = [spot + 0.035, spot + doorWide - 0.035];
    f.front(s0, s1, floor, floor + 0.22, 0.09, frame);
    f.front(s0, s1, floor + 2.1, floor + 2.18, 0.09, frame);
    for (const s of [s0 + 0.03, s1 - 0.03]) f.front(s - 0.03, s + 0.03, floor + 0.22, floor + 2.1, 0.09, frame);
    close.box(s1 - 0.17, s1 - 0.14, 0.09, 0.15, floor + 0.85, floor + 1.35, steel, { bottom: true });
    f.front(s0 + 0.24, s0 + 0.6, floor + 1.4, floor + 1.71, 0.08, art(smallCell(roll(7) < 0.5 ? 'open' : 'welcome')));
  } else {
    // Two old doors, folded back against the windows, or one or both of them closed.
    const leaf = doorWide / 2;
    const ajar = roll(217) < 0.5;
    const leaves = state === 'half' ? [ajar ? spot - leaf : spot + 0.02, spot + leaf + 0.02] : [spot - leaf, spot + doorWide + 0.04];
    for (const s of leaves) {
      const e = s + leaf - 0.04;
      f.box(s, e, 0.18, 0.23, floor + 0.04, floor + 2.25, frame);
      close.front(s + 0.09, e - 0.09, floor + 1.02, floor + 2.12, 0.245, art(smallCell('vent'), { colour: tinted(wood) }));
      close.front(s + 0.09, e - 0.09, floor + 0.17, floor + 0.9, 0.245, { colour: shaded(wood) });
    }
    f.box(spot, spot + doorWide, skin, 0.2, floor, floor + 0.09, { colour: '#8d857a' });
  }
}

/** The two halves of a name board, left to right, cut to the lettering, and how wide the whole is for its height. `ends` are empty board, to its left and right. */
function halves(shop: Shop): { cells: [Cell, Cell]; ends: [Cell, Cell]; split: number; ratio: number } {
  const [n, t] = [NAMES.indexOf(shop.name), NAMES.length + TRADES.indexOf(shop.trade)];
  const [i, j] = tradeFirst(shop.family) ? [t, n] : [n, t];
  // The lettering of the left half ends at the seam, and that of the right half starts there.
  const cells: [Cell, Cell] = [cut(halfCell(i), 1 - WIDTHS[i]!, 0, 1, 1), cut(halfCell(j), 0, 0, WIDTHS[j]!, 1)];
  const [[, , w0, h], [, , w1]] = cells;
  const ends: [Cell, Cell] = [cut(halfCell(i), 0, 0, Math.min(0.1, 1 - WIDTHS[i]!) + 0.01, 1), cut(halfCell(j), Math.max(0.9, WIDTHS[j]!) - 0.01, 0, 1, 1)];
  return { cells, ends, split: w0 / (w0 + w1), ratio: (w0 + w1) / h };
}
const lettered = (shop: Shop, cell: Cell): Coat =>
  art(cell, { colour: shop.board, ink: shop.ink, glow: shop.style === 'lightbox' ? 2 : 0, ...(shop.style === 'enamel' || shop.style === 'lacquer' ? { finish: 'gloss' as const } : {}) });
const edging = ({ style, board }: Shop): Coat =>
  style === 'lacquer' ? { colour: '#a87c36', finish: 'gloss' } : { colour: style === 'lightbox' ? '#83888a' : style === 'modern' ? '#2b2a28' : shaded(board) };

/** A name board: a box in the colour of its frame, with the lettered halves a little proud of it. */
export function plate(f: Frame, shop: Shop, s0: number, y0: number, tall: number, o0: number, o1: number, back = false): number {
  const { cells, split, ratio } = halves(shop);
  const wide = tall * ratio;
  const edge = Math.min(0.045, tall * 0.08);
  f.box(s0, s0 + wide, o0, o1, y0, y0 + tall, edging(shop), { bottom: true, back });
  const [l, r, y, top] = [s0 + edge, s0 + wide - edge, y0 + edge, y0 + tall - edge];
  const m = l + (r - l) * split;
  f.front(l, m, y, top, o1 + 0.02, lettered(shop, cells[0]));
  f.front(m, r, y, top, o1 + 0.02, lettered(shop, cells[1]));
  return wide;
}

/**
 * The name over the door. It keeps the picture's shape, so lettering is never
 * stretched. Boards differ in size and height, and some hang below the beam
 * between the pillars. Then the answer is true, and nothing else fits there.
 */
function board(f: Frame, close: Frame, bay: Bay, face: number, shop: Shop, beside: boolean, upstairs: () => Shop, roll: (n: number) => number): boolean {
  const { head } = bay;
  const lit = shop.style === 'lightbox';
  const newer = shop.style === 'modern';
  const steel: Coat = { colour: '#3f4245' };
  const { ratio } = halves(shop);

  const clear = f.length - 1.15;
  if (bay.street && !bay.arched && clear > 2 && head - bay.floor > 2.95 && roll(220) < 0.24) {
    const tall = Math.min((clear * 0.94) / ratio, 0.62);
    const wide = tall * ratio;
    const s0 = f.length / 2 + (bay.pillars?.last ? 0 : 0.24) - wide / 2;
    const y1 = head - 0.1;
    plate(f, shop, s0, y1 - tall, tall, -0.17, -0.09, true);
    for (const s of [s0 + 0.2, s0 + wide - 0.2]) close.front(s - 0.015, s + 0.015, y1, head, -0.12, steel);
    return true;
  }

  // Away from the streets of shops the boards are small.
  const size = bay.quarter === 'lanes' ? 0.68 : 1;
  const tall = size * Math.min((f.length * (0.6 + roll(221) * 0.28)) / ratio, 0.56 + roll(227) * 0.14, 4.4 / ratio);
  const wide = tall * ratio;
  const y = head + roll(222) * Math.max(0, 0.7 - tall);
  // Most are in the middle. A narrow one may stand to one side, beside a smaller plate for the floor above.
  const aside = beside && wide < f.length * 0.7;
  const s0 = aside ? 0.12 : (f.length - wide) / 2;
  const s1 = s0 + wide;
  const out = face + (lit ? 0.17 : newer ? 0.12 : 0.08);
  plate(f, shop, s0, y, tall, face, out);
  if ((newer || shop.style === 'timber') && roll(224) < 0.7) {
    // Lamps on bent arms, lighting the board from above.
    for (const t of [0.22, 0.78]) {
      const s = s0 + wide * t;
      close.box(s - 0.012, s + 0.012, face, out + 0.3, y + tall + 0.1, y + tall + 0.125, steel, { bottom: true });
      const [x, , z] = close.at(s, out + 0.3, 0);
      close.mesh.turned(x, z, [[0.1, y + tall], [0.05, y + tall + 0.09], [0, y + tall + 0.13]], 7, steel);
      close.mesh.quad(close.at(s - 0.06, out + 0.24, y + tall + 0.01), close.at(s + 0.06, out + 0.24, y + tall + 0.01), close.at(s + 0.06, out + 0.36, y + tall + 0.01), close.at(s - 0.06, out + 0.36, y + tall + 0.01), { colour: '#efe2b8', glow: 8 });
    }
  }
  if (aside && f.length - s1 > 1.15) {
    const other = upstairs();
    const small = Math.min(1.6, f.length - s1 - 0.25) / halves(other).ratio;
    plate(f, other, s1 + 0.13, y + roll(226) * 0.2, Math.min(small, 0.4), face, face + 0.03);
  }
  return false;
}

/** The board of a shop under a block of flats: a box from one end of the shop to the other, in line with those beside it. */
function estateBoard(f: Frame, head: number, face: number, shop: Shop, roll: (n: number) => number): void {
  const { cells, split, ratio, ends } = halves(shop);
  const [l, r, y0, y1, out] = [0.05, f.length - 0.05, head + 0.02, head + 0.68, face + 0.18];
  f.box(l, r, face, out, y0, y1, edging(shop), { bottom: true });
  const [s0, s1, low, high] = [l + 0.03, r - 0.03, y0 + 0.03, y1 - 0.03];
  const wide = Math.min(s1 - s0, (high - low) * ratio);
  // A picture of what they sell at one end, where there is room.
  const aside = shop.menu && s1 - s0 - wide > 1.3;
  const left = roll(223) < 0.5;
  const from = aside ? (left ? s0 + 0.12 : s1 - 0.12 - wide) : (s0 + s1 - wide) / 2;
  // The empty ends of the two pictures fill the rest, so that no seam shows.
  const at = [s0, from, from + wide * split, from + wide, s1];
  [ends[0], ...cells, ends[1]].forEach((cell, i) => { if (at[i + 1]! - at[i]! > 0.02) f.front(at[i]!, at[i + 1]!, low, high, out + 0.02, lettered(shop, cell)); });
  if (aside) {
    const p = left ? s1 - 0.85 : s0 + 0.1;
    f.front(p, p + 0.75, low + 0.02, high - 0.02, out + 0.035, art(smallCell(shop.menu!), { glow: 2 }));
  }
}

/** A small board across the covered walk, for people on foot. */
function walkSign(f: Frame, head: number, shop: Shop, t: number): void {
  const { cells, split, ratio } = halves(shop);
  const wide = 1.2;
  const tall = wide / ratio;
  const y = head - 0.22 - tall;
  const [s, o1] = [f.length * (0.25 + t * 0.12), -0.5];
  const edge = edging(shop);
  // Each side reads from its own left.
  const near = o1 - wide * split;
  f.side(s + 0.025, near, o1, y, y + tall, true, lettered(shop, cells[0]));
  f.side(s + 0.025, o1 - wide, near, y, y + tall, true, lettered(shop, cells[1]));
  const far = o1 - wide * (1 - split);
  f.side(s - 0.025, o1 - wide, far, y, y + tall, false, lettered(shop, cells[0]));
  f.side(s - 0.025, far, o1, y, y + tall, false, lettered(shop, cells[1]));
  f.front(s - 0.025, s + 0.025, y, y + tall, o1, edge);
  f.under(s - 0.025, s + 0.025, o1 - wide, o1, y, edge);
  for (const o of [o1 - 0.15, o1 - wide + 0.15]) f.bar(s, 0.008, o - 0.008, o + 0.008, y + tall, head, { colour: '#3f4245' });
}

/** The upright board of a trade, for those that have one painted. */
function upright(shop: Shop): Coat | null {
  const i = TRADES.indexOf(shop.trade);
  return i < UPRIGHTS ? lettered(shop, uprightCell(i)) : null;
}
const SLIM = (() => { const [, , w, h] = uprightCell(0); return w / h; })();
/** What hangs out over the pavement, where riders coming along the street can see it. */
function overhead(f: Frame, head: number, face: number, shop: Shop, slung: boolean, hung: boolean, roll: (n: number) => number): void {
  const picture = upright(shop);
  const steel: Coat = { colour: '#4b4f52' };
  if (picture && hung && f.length > 3) {
    const tall = 1.1 + roll(230) * 0.45;
    const wide = tall * SLIM;
    const [y, s] = [head + 0.95 + roll(231) * (1.55 - tall), 0.3];
    const [o0, o1] = [face + 0.22, face + 0.22 + wide];
    const edge: Coat = { colour: shop.board };
    f.side(s + 0.05, o0, o1, y, y + tall, true, picture);
    f.side(s - 0.05, o0, o1, y, y + tall, false, picture);
    f.front(s - 0.05, s + 0.05, y, y + tall, o1, edge);
    f.under(s - 0.05, s + 0.05, o0, o1, y, edge);
    f.top(s - 0.05, s + 0.05, o0, o1, y + tall, edge);
    for (const h of [y + 0.12, y + tall - 0.16]) f.box(s - 0.02, s + 0.02, face, o0, h, h + 0.04, steel, { bottom: true });
  }
  const cover = roll(11);
  const [s0, s1] = [0.5, f.length - 0.5];
  if (s1 - s0 < 1.5 || slung) return;
  if (cover < 0.42) awning(f, s0, s1, head - 0.06 - (face === 0 ? roll(232) * 0.22 : 0), face, pick(CANVAS, roll(12)), roll);
  else if (cover < 0.62 && face === 0) {
    // Bamboo blinds let down against the sun, with the pole they roll up on.
    const n = s1 - s0 > 3.4 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const [p, q] = [s0 + ((s1 - s0) * i) / n + 0.04, s0 + ((s1 - s0) * (i + 1)) / n - 0.04];
      // Some are rolled right up, and some hang lower on one side where the cord has slipped.
      const drop = roll(240 + i) < 0.28 ? 0.1 : 0.35 + roll(242 + i) * 0.85;
      const slip = drop > 0.1 && roll(244 + i) < 0.35 ? (roll(246 + i) - 0.5) * 0.36 : 0;
      const [left, right] = [head - drop - slip / 2, head - drop + slip / 2];
      const cane = art(cut(smallCell('rattan'), 0, 0, 1, Math.min(1, drop / 1.1)));
      const top = head - 0.02;
      f.mesh.quad(f.at(p, -0.1, left), f.at(q, -0.1, right), f.at(q, -0.1, top), f.at(p, -0.1, top), cane);
      f.mesh.quad(f.at(q, -0.12, right), f.at(p, -0.12, left), f.at(p, -0.12, top), f.at(q, -0.12, top), cane);
      // The roll at the foot is thicker the more of the blind is on it.
      const thick = 0.1 + (1.2 - drop) * 0.06;
      const [o0, o1] = [-0.11 - thick / 2, -0.11 + thick / 2];
      const wound = art(cut(smallCell('rattan'), 0, 0, 1, 0.14));
      f.mesh.quad(f.at(p, o1, left - thick), f.at(q, o1, right - thick), f.at(q, o1, right), f.at(p, o1, left), wound);
      f.mesh.quad(f.at(q, o0, right - thick), f.at(p, o0, left - thick), f.at(p, o0, left), f.at(q, o0, right), wound);
      f.mesh.quad(f.at(p, o0, left - thick), f.at(q, o0, right - thick), f.at(q, o1, right - thick), f.at(p, o1, left - thick), wound);
    }
  }
}

const channels = (hex: string, change: (v: number) => number): string =>
  `#${[1, 3, 5].map((i) => Math.round(Math.min(255, change(parseInt(hex.slice(i, i + 2), 16)))).toString(16).padStart(2, '0')).join('')}`;
/** For a picture that is dark already. */
const tinted = (hex: string): string => channels(hex, (v) => 90 + v * 0.8);
const shaded = (hex: string): string => channels(hex, (v) => v * 0.8);
/** Halfway to pale canvas. */
const mixed = (hex: string): string => channels(hex, (v) => (v + 210) / 2);

/** Canvas on a folding frame, striped or plain, that has hung in the sun and rain. */
function awning(f: Frame, s0: number, s1: number, y: number, face: number, colour: string, roll: (n: number) => number): void {
  const striped = roll(233) < 0.5;
  const n = striped ? Math.max(3, Math.round((s1 - s0) / 0.55)) | 1 : Math.max(1, Math.round((s1 - s0) / 1.6));
  const [out, fall] = [face + 0.8 + roll(13) * 0.33, 0.3 + roll(234) * 0.25];
  const age = roll(235) * 0.45;
  const skirt = 0.2;
  const weathered = (hex: string, i: number, y0: number, y1: number): Coat => {
    const w = striped ? 1 / n : 1;
    const x = striped ? i / n : 0;
    return art(cut(wideCell('canvas'), x, y0, x + w, y1), { colour: channels(hex, (v) => v + (196 - v) * age), finish: 'cloth' });
  };
  for (let i = 0; i < n; i++) {
    const [p, q] = [s0 + ((s1 - s0) * i) / n, s0 + ((s1 - s0) * (i + 1)) / n];
    const hex = striped && i % 2 ? '#e6dfcd' : colour;
    f.top(p, q, face + 0.03, out, y, weathered(hex, i, 0, 0.8), fall);
    f.front(p, q, y - fall - skirt, y - fall, out, weathered(hex, i, 0.7, 1));
  }
  // From below, the stripes run together in the shade.
  const under: Coat = { colour: shaded(striped ? mixed(colour) : colour), finish: 'cloth' };
  f.mesh.quad(f.at(s0, face + 0.03, y - 0.015), f.at(s1, face + 0.03, y - 0.015), f.at(s1, out, y - fall - 0.015), f.at(s0, out, y - fall - 0.015), under);
  f.mesh.quad(f.at(s1, out - 0.01, y - fall - skirt), f.at(s0, out - 0.01, y - fall - skirt), f.at(s0, out - 0.01, y - fall), f.at(s1, out - 0.01, y - fall), under);
}

/** An upright board on the left pillar. */
function pillarSign(f: Frame, floor: number, shop: Shop): void {
  const face = upright(shop);
  if (!face) return;
  const wide = 0.34;
  const tall = wide / SLIM;
  const s = 0.24;
  f.box(s - wide / 2, s + wide / 2, 0, 0.07, floor + 1.45, floor + 1.45 + tall, { colour: shop.board }, { bottom: true, face });
}
