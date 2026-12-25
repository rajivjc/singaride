/** What stands in the covered walk in front of a shop. */
import { smallCell, wideCell, type Small } from '../../src/modules/shopfronts/atlas.ts';
import type { Goods, Shop } from './catalogue.ts';
import type { ShopSite } from './kit.ts';
import { art, cut, type Coat, type Frame, type P } from './mesh.ts';
import { nearestOn, type Street } from '../buildings/city.ts';

type Roll = (n: number) => number;
interface Spot { f: Frame; y: number; deep: number; shop: Shop; roll: Roll; walk: Walk }

/** Room that is always left to ride along the walk: the handlebars, and a hand's width. */
const LANE = 0.9;

/** What stands in the walk in front of one shop, and stops the bike. */
class Walk {
  private readonly f: Frame;
  private readonly y: number;
  private readonly deep: number;
  private readonly site: ShopSite;
  private readonly paths: Street[];
  private readonly taken: [s0: number, s1: number, o0: number, o1: number][] = [];

  constructor(f: Frame, y: number, deep: number, site: ShopSite) {
    [this.f, this.y, this.deep, this.site] = [f, y, deep, site];
    const [x, , z] = f.at(f.length / 2, deep / 2, 0);
    this.paths = site.city?.streetsNear(x - site.dx, z - site.dz, f.length).filter((s) => s.level === 0) ?? [];
  }

  /** Stops the bike from s0 to s1 along the shop and from o0 to o1 out from its doors. */
  put(s0: number, s1: number, o0: number, o1: number, tall: number): void {
    this.taken.push([s0, s1, o0, o1]);
    const points = ([[s0, o0], [s1, o0], [s1, o1], [s0, o1]] as const).map(([s, o]): P => { const [x, , z] = this.f.at(s, o, 0); return [x, z]; });
    this.site.blockers?.rings.push({ points, bottom: this.y - 0.5, top: this.y + tall });
  }

  /** The same for something round. */
  post(s: number, o: number, radius: number, tall: number): void {
    this.taken.push([s - radius, s + radius, o - radius, o + radius]);
    const [x, , z] = this.f.at(s, o, 0);
    this.site.blockers?.circles.push([x, z, radius, this.y - 0.5, this.y + tall]);
  }

  /** Whether a lane would still be free beside this. */
  private room(s0: number, s1: number, o0: number, o1: number): boolean {
    const across = this.taken.filter(([a, b]) => a < s1 + 0.4 && b > s0 - 0.4).map(([, , a, b]): P => [a, b]);
    let free = 0;
    let from = 0;
    for (const [a, b] of [...across, [o0, o1] as P].sort((p, q) => p[0] - q[0])) {
      free = Math.max(free, a - from);
      from = Math.max(from, b);
    }
    return Math.max(free, this.deep - from) >= LANE;
  }

  /** Whether this stands on a mapped road, or in the way on a mapped path. */
  private onPath(s0: number, s1: number, o0: number, o1: number): boolean {
    return [s0, (s0 + s1) / 2, s1].some((s) => {
      const [x, , z] = this.f.at(s, (o0 + o1) / 2, 0);
      return this.paths.some((p) => nearestOn(p, x - this.site.dx, z - this.site.dz).distance < (o1 - o0) / 2 + (p.kind === 'road' ? p.width : LANE) / 2);
    });
  }

  /** For loose things: puts one down only where there is room. */
  fits(s0: number, s1: number, o0: number, o1: number, tall: number): boolean {
    if (!this.room(s0, s1, o0, o1) || this.onPath(s0, s1, o0, o1)) return false;
    this.put(s0, s1, o0, o1, tall);
    return true;
  }
}

const PLASTIC = ['#b5402e', '#2f6f8f', '#d3a13a', '#3f7f5a'];
const steel: Coat = { colour: '#6f7476', finish: 'metal' };
const BRIGHT = ['#c23a34', '#2f78a8', '#3f8f5a', '#e0b83c', '#d9d6cc', '#d9708a'];
const CLOTHES = ['#a8443c', '#33506e', '#d8d2c2', '#3f6f5a', '#c79a4a', '#2c2f33', '#c98a94', '#6d86a0'];
const LEAF = ['#3f6b35', '#4f7f40', '#5f8f48', '#35592d'];

/** `deep` is how far it is from the doors to the pillars. People walk along the middle. */
export function putGoods(f: Frame, floor: number, head: number, deep: number, shop: Shop, shut: boolean, roll: Roll, site: ShopSite): void {
  const spot: Spot = { f, y: floor, deep, shop, roll, walk: new Walk(f, floor, deep, site) };
  if (!shut) PUT[shop.goods](spot);
  // A strip light under the ceiling, as in almost every five-foot way.
  const m = f.length / 2;
  f.box(m - 0.6, m + 0.6, deep * 0.45, deep * 0.45 + 0.09, head - 0.09, head - 0.01, { colour: '#e6e4d6', glow: 9 }, { bottom: true, back: true });
  const menu = !shut && shop.menu !== undefined && shop.front !== 'glazed';
  if (menu) menuStand(spot);
  clutter(spot, menu ? (roll(20) < 0.5 ? 'left' : 'right') : null, shut);
}

/** High tables with stools against the wall, as bars and cafes put out for the evening. */
export function barTables(f: Frame, y: number, deep: number, places: number[], roll: Roll, site: ShopSite): void {
  const walk = new Walk(f, y, deep, site);
  const wood: Coat = { colour: ['#7a5232', '#5f4330', '#8a5f38'][Math.floor(roll(70) * 3)]! };
  const legs: Coat = { colour: '#26282a', finish: 'metal' };
  for (const s of places) {
    const [s0, s1, o0, o1] = [s - 0.55, s + 0.55, 0.22, 0.66];
    if (s0 < 0.15 || s1 > f.length - 0.15 || !walk.fits(s0, s1, o0, o1, 1.05)) continue;
    f.box(s0, s1, o0, o1, y + 1, y + 1.05, wood, { bottom: true });
    for (const p of [s0 + 0.06, s1 - 0.06]) for (const o of [o0 + 0.04, o1 - 0.06]) f.bar(p, 0.018, o, o + 0.036, y, y + 1, legs);
    for (const p of [s - 0.27, s + 0.27]) {
      f.box(p - 0.15, p + 0.15, o1 + 0.04, o1 + 0.32, y + 0.7, y + 0.74, wood, { bottom: true });
      for (const q of [p - 0.12, p + 0.12]) f.bar(q, 0.014, o1 + 0.16, o1 + 0.19, y, y + 0.7, legs);
    }
  }
}

const CHINESE = (shop: Shop): boolean => shop.family === 'old' || shop.family === 'daily';
/** What is left lying by the pillars, on the street side of the walk. `taken` is where the menu stands. */
function clutter(spot: Spot, taken: 'left' | 'right' | null, shut: boolean): void {
  const { f, y, deep, shop, roll } = spot;
  const edge = deep - 0.45;
  const sides = [['left', 0.56], ['right', f.length - 0.1]] as const;
  for (const [i, [side, end]] of sides.entries()) {
    if (side === taken || roll(140 + i) > 0.82) continue;
    // The left end grows to the right, the right end to the left.
    const from = (wide: number): number => (i ? end - wide : end);
    const t = roll(142 + i);
    const long = f.length > 4.4 && !taken;
    if (long && t < 0.16 && shop.goods !== 'bicycles') parked(spot, from(1.72), deep - 0.22, BIKES[Math.floor(roll(144 + i) * 4)]!);
    else if (t < 0.4) cartons(spot, from(0.95), edge, 150 + i * 10);
    else if (t < 0.6) drinkCrates(spot, from(0.92), edge, 150 + i * 10);
    else if (t < 0.74) bin(spot, from(0.55), edge, roll(146 + i));
    else if (t < 0.86 && shop.goods === 'tables') spareStools(spot, from(0.8), edge + 0.2, 150 + i * 10);
    else pails(spot, from(0.8), edge + 0.22, roll(146 + i));
  }
  if (shut) return;
  if ((shop.goods === 'tables' || shop.goods === 'plants') && CHINESE(shop) && roll(148) < 0.45) altar(spot, f.length - 0.52);
  if (roll(149) < 0.4) fan(f, f.length * 0.2, y + 2.25);
}

const BIKES = ['#b5352b', '#2f6f8f', '#3f7f5a', '#d3a13a'];

/** Cardboard boxes, not quite in line. */
function cartons({ f, y, roll, walk }: Spot, s: number, o: number, n: number): void {
  if (!walk.fits(s, s + 0.95, o, o + 0.4, 0.6)) return;
  const face = (k: number): Coat => art(cut(wideCell('cartons'), (k % 2) / 2, Math.floor(k / 2) / 2, (k % 2) / 2 + 0.5, Math.floor(k / 2) / 2 + 0.5));
  const card: Coat = { colour: '#a07c50' };
  for (const [col, high] of [[0, 1 + Math.floor(roll(n) * 3)], [1, 1 + Math.floor(roll(n + 1) * 2)]] as const) {
    let at = y + 0.02;
    for (let k = 0; k < high; k++) {
      const [w, h, d] = [0.38 + roll(n + 2 + k) * 0.08, 0.27 + roll(n + 4 + col) * 0.08, 0.34];
      const p = s + col * 0.48 + roll(n + 6 + k) * 0.03;
      const q = o + roll(n + 5 + k) * 0.06;
      f.box(p, p + w, q, q + d, at, at + h, card, { face: face(Math.floor(roll(n + 7 + k + col) * 4)), back: true });
      at += h;
    }
  }
}

/** Plastic crates for bottles, stacked. */
function drinkCrates({ f, y, roll, walk }: Spot, s: number, o: number, n: number): void {
  if (!walk.fits(s, s + 0.88, o, o + 0.32, 0.6)) return;
  for (const col of [0, 1]) {
    const colour = ['#a8382c', '#2f5f8a', '#c9952e', '#3f7a52'][Math.floor(roll(n + col) * 4)]!;
    const shell: Coat = { colour, finish: 'gloss' };
    const high = 1 + Math.floor(roll(n + 2 + col) * 4);
    for (let k = 0; k < high; k++) {
      const [p, y0] = [s + col * 0.46 + (k % 2) * 0.012, y + 0.02 + k * 0.29];
      f.box(p, p + 0.42, o, o + 0.32, y0, y0 + 0.275, shell, { back: true, top: { colour: '#2a2420' } });
      // Hand holes and the slots between the bars.
      for (const [a, b, c, d] of [[0.13, 0.29, 0.19, 0.235], [0.04, 0.38, 0.05, 0.14]] as const) f.front(p + a, p + b, y0 + c, y0 + d, o + 0.324, { colour: '#2a1f1b' });
    }
    // Empty bottles in the top one.
    for (let i = 0; i < 3; i++) {
      const [x, , z] = f.at(s + col * 0.46 + 0.09 + i * 0.12, o + 0.17, 0);
      f.mesh.turned(x, z, [[0.034, y + high * 0.29], [0.01, y + high * 0.29 + 0.15]], 4, { colour: i % 2 ? '#4a6a4a' : '#6a4326', finish: 'gloss' });
    }
  }
}

/** The green bin on two wheels. */
function bin({ f, y, walk }: Spot, s: number, o: number, t: number): void {
  if (!walk.fits(s, s + 0.48, o, o + 0.42, 0.96)) return;
  const green: Coat = { colour: t < 0.75 ? '#2f5a3c' : '#3a4448', finish: 'gloss' };
  const lid: Coat = { colour: t < 0.75 ? '#264a32' : '#2c3438', finish: 'gloss' };
  // Narrower at the foot.
  const low = [[s + 0.06, o + 0.06], [s + 0.42, o + 0.06], [s + 0.42, o + 0.36], [s + 0.06, o + 0.36]] as const;
  const high = [[s, o], [s + 0.48, o], [s + 0.48, o + 0.42], [s, o + 0.42]] as const;
  for (const [i, j] of [[3, 2], [2, 1], [1, 0], [0, 3]] as const) f.mesh.quad(f.at(...low[i], y + 0.06), f.at(...low[j], y + 0.06), f.at(...high[j], y + 0.9), f.at(...high[i], y + 0.9), green);
  f.box(s - 0.02, s + 0.5, o - 0.03, o + 0.45, y + 0.9, y + 0.96, lid, { back: true, bottom: true });
  f.front(s + 0.14, s + 0.34, y + 0.48, y + 0.66, o + 0.4, { colour: '#c9ccc0' });
  for (const p of [s + 0.02, s + 0.4]) f.box(p, p + 0.06, o + 0.02, o + 0.2, y, y + 0.17, { colour: '#1f2122' }, { back: true });
}

function spareStools({ f, y, roll, walk }: Spot, s: number, o: number, n: number): void {
  if (!walk.fits(s + 0.03, s + 0.79, o - 0.17, o + 0.17, 0.8)) return;
  for (const col of [0, 1]) {
    const colour = PLASTIC[Math.floor(roll(n + col) * PLASTIC.length)]!;
    const [x, , z] = f.at(s + 0.2 + col * 0.42, o, 0);
    for (let k = 0; k < 2 + Math.floor(roll(n + 3 + col) * 5); k++) {
      // Of the ones on top, only the rims show.
      if (k === 0) stool(f, x, z, y, colour);
      else f.mesh.turned(x, z, [[0.135, y + 0.36 + k * 0.085], [0.155, y + 0.44 + k * 0.085], [0, y + 0.45 + k * 0.085]], 6, { colour, finish: 'gloss' });
    }
  }
}

/** Pail, tin and broom. */
function pails({ f, y, walk }: Spot, s: number, o: number, t: number): void {
  if (!walk.fits(s, s + 0.8, o - 0.15, o + 0.15, 0.4)) return;
  const [x, , z] = f.at(s + 0.18, o, 0);
  f.mesh.turned(x, z, [[0.11, y], [0.15, y + 0.28], [0.12, y + 0.26], [0, y + 0.1]], 9, { colour: t < 0.5 ? '#a8382c' : '#3a6f8f', finish: 'gloss' });
  const [x2, , z2] = f.at(s + 0.52, o - 0.03, 0);
  f.mesh.turned(x2, z2, [[0.13, y], [0.13, y + 0.34], [0, y + 0.34]], 9, { colour: '#b9b3a2', finish: 'metal' });
  const cane: Coat = { colour: '#9a7a4a' };
  f.mesh.quad(f.at(s + 0.69, o + 0.05, y + 0.25), f.at(s + 0.715, o + 0.05, y + 0.25), f.at(s + 0.775, o - 0.1, y + 1.35), f.at(s + 0.75, o - 0.1, y + 1.35), cane);
  f.box(s + 0.6, s + 0.8, o, o + 0.08, y, y + 0.26, { colour: '#7a5a30' }, { back: true });
}

/** A small red shrine on the ground beside the door, with its light on. */
function altar({ f, y, walk }: Spot, s: number): void {
  if (!walk.fits(s, s + 0.46, 0.07, 0.33, 0.55)) return;
  const red: Coat = { colour: '#7f1d17', finish: 'gloss' };
  f.box(s, s + 0.46, 0.07, 0.33, y + 0.02, y + 0.12, red);
  f.box(s + 0.02, s + 0.44, 0.07, 0.29, y + 0.12, y + 0.5, red, { face: art(wideCell('altar'), { glow: 3 }) });
  f.box(s - 0.02, s + 0.48, 0.07, 0.33, y + 0.5, y + 0.55, { colour: '#b88a34', finish: 'gloss' });
}

/** A fan on a bracket over the door. */
function fan(f: Frame, s: number, y: number): void {
  const dark: Coat = { colour: '#3a3f42', finish: 'metal' };
  f.box(s - 0.03, s + 0.03, 0.05, 0.28, y - 0.03, y + 0.03, dark, { bottom: true });
  f.mesh.dial(f.at(s, 0.36, y), f.right, 0.24, 12, art(smallCell('fan')));
  f.mesh.dial(f.at(s, 0.28, y), [-f.right[0], -f.right[1]], 0.24, 12, dark);
}

function menuStand({ f, y, deep, shop, roll, walk }: Spot): void {
  const s = roll(20) < 0.5 ? 0.75 : f.length - 1.6;
  const o = deep - 0.42;
  if (!walk.fits(s, s + 0.85, o - 0.46, o, 1.1)) return;
  const picture = art(smallCell(shop.menu!));
  const back: Coat = { colour: '#5a4030' };
  // Leans back a little, so that it can be read from the street.
  f.mesh.quad(f.at(s, o, y + 0.35), f.at(s + 0.85, o, y + 0.35), f.at(s + 0.85, o - 0.14, y + 1.09), f.at(s, o - 0.14, y + 1.09), picture);
  f.mesh.quad(f.at(s + 0.85, o - 0.03, y + 0.35), f.at(s, o - 0.03, y + 0.35), f.at(s, o - 0.17, y + 1.09), f.at(s + 0.85, o - 0.17, y + 1.09), back);
  for (const p of [s + 0.04, s + 0.77]) {
    f.box(p, p + 0.04, o - 0.03, o + 0.01, y, y + 0.36, back);
    f.mesh.quad(f.at(p, o - 0.45, y), f.at(p + 0.04, o - 0.45, y), f.at(p + 0.04, o - 0.17, y + 1.05), f.at(p, o - 0.17, y + 1.05), back);
    f.mesh.quad(f.at(p + 0.04, o - 0.46, y), f.at(p, o - 0.46, y), f.at(p, o - 0.18, y + 1.05), f.at(p + 0.04, o - 0.18, y + 1.05), back);
  }
}

const PUT: Record<Goods, (spot: Spot) => void> = {
  tables({ f, y, deep, roll, walk }) {
    const colour = PLASTIC[Math.floor(roll(21) * PLASTIC.length)]!;
    const n = Math.max(1, Math.floor((f.length - 1) / 2.2));
    for (let i = 0; i < n; i++) {
      const s = ((i + 0.5) * f.length) / n;
      const [x, , z] = f.at(s, deep * 0.5, 0);
      // The stools are light, and would close the walk.
      walk.post(s, deep * 0.5, 0.4, 0.75);
      f.mesh.turned(x, z, [[0.24, y], [0.035, y + 0.06], [0.035, y + 0.7]], 6, { colour: '#3f3a36' });
      f.mesh.turned(x, z, [[0.38, y + 0.7], [0.4, y + 0.745]], 12, { colour: '#6b4a34' });
      f.mesh.disc(x, z, y + 0.745, 0.4, 12, art(smallCell('marble'), { finish: 'gloss' }));
      f.mesh.turned(x + 0.12, z + 0.05, [[0.03, y + 0.745], [0.045, y + 0.82]], 6, { colour: '#d8d2c0', finish: 'gloss' });
      f.mesh.turned(x - 0.14, z - 0.08, [[0.03, y + 0.745], [0.03, y + 0.87], [0, y + 0.87]], 5, { colour: '#a83226', finish: 'gloss' });
      for (let k = 0; k < 3; k++) {
        const a = k * 2.09 + roll(30 + i * 4 + k) * 1.4;
        const r = 0.6 + roll(40 + i * 4 + k) * 0.12;
        stool(f, x + Math.cos(a) * r, z + Math.sin(a) * r, y, colour);
      }
    }
  },
  crates(spot) {
    const { f, y, roll, walk } = spot;
    const kinds: Small[] = ['fruit', 'greens', 'tins', 'chilli'];
    const wood = art(smallCell('crate'));
    for (const [s0, s1] of [[0.4, f.length * 0.36], [f.length * 0.64, f.length - 0.4]] as const) {
      walk.put(s0, s1, 0.1, 0.8, 0.75);
      const n = Math.max(1, Math.round((s1 - s0) / 0.62));
      for (let i = 0; i < n; i++) {
        const [p, q] = [s0 + ((s1 - s0) * i) / n + 0.02, s0 + ((s1 - s0) * (i + 1)) / n - 0.02];
        for (let row = 0; row < 2; row++) {
          const [o0, o1, h] = [0.08 + row * 0.44, 0.5 + row * 0.44, 0.74 - row * 0.3];
          f.front(p, q, y + h - 0.32, y + h - 0.1, o1, wood);
          if (row) f.front(p, q, y, y + h - 0.32, o1 - 0.03, { colour: '#4f4338' });
          f.side(q, o0, o1, y, y + h - 0.08, true, wood);
          f.side(p, o0, o1, y, y + h - 0.08, false, wood);
          f.top(p, q, o0, o1, y + h, art(smallCell(kinds[Math.floor(roll(50 + i * 2 + row) * kinds.length)]!)), 0.12);
        }
      }
    }
  },
  sacks({ f, y, roll, walk }) {
    for (let i = 0; i < 7; i++) {
      const s = i < 4 ? 0.55 + i * 0.52 : f.length - 0.55 - (i - 4) * 0.52;
      if (i < 4 ? s > f.length * 0.42 : s < f.length * 0.6) continue;
      const [x, , z] = f.at(s, 0.42 + (i % 2) * 0.12, 0);
      const tall = 0.48 + roll(60 + i) * 0.16;
      walk.post(s, 0.42 + (i % 2) * 0.12, 0.25, tall);
      f.mesh.turned(x, z, [[0.21, y], [0.25, y + 0.14], [0.25, y + tall + 0.05]], 7, art(cut(smallCell('baskets'), 0, 0, 0.5, 0.5), { colour: '#efe4cc' }));
      const k = Math.floor(roll(70 + i) * 8);
      f.mesh.disc(x, z, y + tall + 0.02, 0.245, 7, art(k === 7 ? smallCell('chilli') : cut(smallCell('spices'), (k % 4) / 4 + 0.05, Math.floor(k / 4) / 2 + 0.1, (k % 4) / 4 + 0.2, Math.floor(k / 4) / 2 + 0.4)));
    }
  },
  cloth(spot) {
    const { f, y, roll, walk } = spot;
    for (const [s0, s1] of [[0.4, f.length * 0.34], [f.length * 0.66, f.length - 0.4]] as const) {
      walk.put(s0, s1, 0.1, 0.35, 1.35);
      const turn = roll(80 + Math.round(s0)) * 0.4;
      const cell = cut(smallCell('cloth'), turn, 0, turn + 0.6, 1);
      f.box(s0, s1, 0.12, 0.44, y + 0.08, y + 1.35, { colour: '#7b5a80', finish: 'cloth' }, { face: art(cell, { finish: 'cloth' }), top: art(cut(cell, 0, 0, 1, 0.2)) });
      f.box(s0 - 0.03, s1 + 0.03, 0.08, 0.5, y, y + 0.08, { colour: '#5a4030' });
      // Lengths hung up to show the pattern.
      const t = roll(84) * 0.85;
      const strip = art(cut(smallCell('cloth'), Math.floor(t * 8) / 8 + 0.01, 0, Math.floor(t * 8) / 8 + 0.115, 1), { finish: 'cloth' });
      f.front(s0 + 0.1, s0 + 0.65, y + 1.42, y + 2.4, 0.36, strip);
      f.box(s0, s1, 0.33, 0.35, y + 2.4, y + 2.43, steel, { bottom: true });
    }
  },
  flowers({ f, y, roll, walk }) {
    const n = Math.floor((f.length - 0.8) / 0.55);
    for (let i = 0; i < n; i++) {
      // The middle stays free, to walk in.
      const s = 0.45 + i * 0.55;
      if (Math.abs(s - f.length / 2) < 0.6) continue;
      const [x, , z] = f.at(s, 0.35 + (i % 2) * 0.3, 0);
      const tall = 0.3 + (i % 2 ? 0 : 0.18);
      walk.post(s, 0.35 + (i % 2) * 0.3, 0.17, tall + 0.4);
      f.mesh.turned(x, z, [[0.12, y], [0.17, y + tall]], 8, { colour: ['#8f9694', '#4f6a72', '#a9a596'][i % 3]!, finish: 'metal' });
      // Bunches of different heights, so that a bucket is not one round ball.
      for (let k = 0; k < 3; k++) {
        const a = k * 2.09 + i;
        const [bx, bz, top] = [x + Math.cos(a) * 0.1, z + Math.sin(a) * 0.1, y + tall + 0.26 + roll(90 + i * 3 + k) * 0.2];
        const t = roll(95 + i * 3 + k) * 0.5;
        f.mesh.turned(bx, bz, [[0.05, y + tall - 0.04], [0.15, top - 0.08], [0, top]], 6, art(cut(smallCell('flowers'), t, t, t + 0.5, t + 0.5)));
      }
    }
  },
  baskets(spot) {
    const { f, y, roll, walk } = spot;
    const weave = art(cut(smallCell('baskets'), 0, 0, 1, 0.5));
    for (const from of [0.4, f.length - 1.75]) {
      walk.put(from, from + 1.35, 0.1, 0.6, 0.76);
      f.box(from, from + 1.35, 0.1, 0.72, y, y + 0.62, { colour: '#6b4a30' }, { top: { colour: '#7a5638' } });
      const kind: Small = roll(100) < 0.5 ? 'herbs' : 'kueh';
      for (let i = 0; i < 3; i++) {
        const [x, , z] = f.at(from + 0.25 + i * 0.43, 0.42, 0);
        f.mesh.turned(x, z, [[0.16, y + 0.62], [0.205, y + 0.76]], 9, weave);
        f.mesh.disc(x, z, y + 0.73, 0.19, 9, art(cut(smallCell(kind), (i % 3) / 3 + 0.02, 0.03, (i % 3) / 3 + 0.31, 0.47)));
      }
      const [x, , z] = f.at(from + 0.3, 0.95, 0);
      f.mesh.turned(x, z, [[0.17, y], [0.24, y + 0.38]], 9, weave);
      f.mesh.disc(x, z, y + 0.3, 0.22, 9, { colour: '#4a3420' });
    }
  },
  books(spot) {
    const { f, y, roll, walk } = spot;
    const shelf = art(smallCell('books'));
    for (const from of [0.4, f.length - 1.5]) {
      walk.put(from, from + 1.1, 0.1, 0.35, 1);
      f.box(from, from + 1.1, 0.1, 0.42, y, y + 0.95, { colour: '#6b4a30' }, { face: shelf });
      for (let i = 0; i < 4; i++) f.box(from + 0.06 + i * 0.26, from + 0.27 + i * 0.26, 0.14, 0.38, y + 0.95, y + 1 + roll(110 + i) * 0.12, { colour: ['#8a2f2a', '#2f4f6f', '#c9a860', '#3f5f45'][i]! });
    }
  },
  /** Fruit, tins and greens as above, and packets over the door. */
  groceries(spot) {
    PUT.crates(spot);
    hung(spot);
  },
  /** Pails and basins in stacks, and a rack of small things. */
  housewares(spot) {
    const { f, y, roll, walk } = spot;
    hung(spot);
    const n = Math.max(1, Math.floor((f.length * 0.4) / 0.46));
    walk.put(0.35, 0.35 + n * 0.46, 0.1, 0.55, 1);
    for (let i = 0; i < n; i++) {
      const [x, , z] = f.at(0.58 + i * 0.46, 0.34, 0);
      const high = 2 + Math.floor(roll(160 + i) * 4);
      const [low, wide] = i % 2 ? [0.16, 0.09] : [0.24, 0.13];
      // One in the other, so only the rims of the upper ones show.
      for (let k = 0; k < high; k++) {
        const at = y + k * wide;
        f.mesh.turned(x, z, [[0.13, at], [0.21, at + low], [0.17, at + low - 0.02], [0, at + 0.06]], 8, { colour: BRIGHT[Math.floor(roll(170 + i * 5 + k) * BRIGHT.length)]!, finish: 'gloss' });
      }
    }
    const [s0, s1] = [f.length * 0.64, f.length - 0.35];
    walk.put(s0, s1, 0.1, 0.5, 1.7);
    f.box(s0, s1, 0.1, 0.5, y + 0.05, y + 1.65, steel, { face: art(smallCell('tins')) });
  },
  /** Clothes on hangers, on steel rails with wheels. */
  rails({ f, y, roll, walk }) {
    for (const [k, [s0, s1]] of ([[0.35, f.length * 0.37], [f.length * 0.63, f.length - 0.35]] as const).entries()) {
      walk.put(s0, s1, 0.15, 0.6, 1.55);
      f.box(s0, s1, 0.36, 0.39, y + 1.52, y + 1.55, steel, { bottom: true, back: true });
      f.box(s0, s1, 0.36, 0.39, y + 0.12, y + 0.15, steel, { back: true });
      for (const s of [s0, s1 - 0.03]) f.box(s, s + 0.03, 0.36, 0.39, y, y + 1.52, steel, { back: true });
      const n = Math.max(3, Math.floor((s1 - s0 - 0.1) / 0.15));
      for (let i = 0; i < n; i++) {
        const s = s0 + 0.12 + ((s1 - s0 - 0.24) * i) / (n - 1);
        const [t, shade] = [roll(190 + k * 20 + i), roll(210 + k * 20 + i)];
        const column = Math.floor(t * 8) / 8 + 0.01;
        const coat: Coat = shade < 0.6 ? { colour: CLOTHES[Math.floor((shade / 0.6) * CLOTHES.length)]!, finish: 'cloth' } : art(cut(smallCell('cloth'), column, 0, column + 0.1, 0.35), { finish: 'cloth' });
        const low = y + 0.55 + roll(230 + k * 20 + i) * 0.4;
        // They hang half turned to whoever comes to the door, and are widest below the shoulders.
        const [ds, dl] = [k ? 0.16 : -0.16, 0.18];
        for (const way of [1, -1]) {
          const at = (part: number, high: number): [number, number, number] => f.at(s + ds * part * way, 0.375 + dl * part * way, high);
          const [hem, arm, neck] = [0.8, 1, 0.3];
          f.mesh.quad(at(-hem, low), at(hem, low), at(arm, y + 1.34), at(-arm, y + 1.34), coat);
          f.mesh.quad(at(-arm, y + 1.34), at(arm, y + 1.34), at(neck, y + 1.5), at(-neck, y + 1.5), coat);
        }
      }
    }
  },
  bicycles(spot) {
    const { f, roll } = spot;
    for (let i = 0; i < 2; i++) parked(spot, 0.5 + i * (f.length - 2.6), 0.45, BIKES[Math.floor(roll(120 + i) * 4)]!);
  },
  plants({ f, y, deep, roll, walk }) {
    for (let i = 0; i < 2; i++) {
      if (roll(130 + i) < 0.25) continue;
      const [s, o] = [i ? f.length - 0.55 : 0.55, 0.45 + roll(134 + i) * (deep * 0.12)];
      if (!walk.fits(s - 0.2, s + 0.2, o - 0.2, o + 0.2, 0.9)) continue;
      const [x, , z] = f.at(s, o, 0);
      plant(f, x, z, y, 0.6 + roll(132 + i) * 0.6, i + roll(133) * 6);
    }
  },
};

/** Bags of snacks, brushes and balls, tied up in a row under the ceiling, above everybody's head. */
function hung({ f, y, roll }: Spot): void {
  const [s0, s1, o, top] = [0.45, f.length - 0.45, 0.4, y + 2.42];
  f.box(s0, s1, o - 0.012, o + 0.012, top, top + 0.024, steel, { bottom: true, back: true });
  const n = Math.floor((s1 - s0) / 0.3);
  for (let i = 0; i < n; i++) {
    const [t, colour] = [roll(260 + i), BRIGHT[Math.floor(roll(290 + i) * BRIGHT.length)]!];
    const s = s0 + ((s1 - s0) * (i + 0.5)) / n;
    if (t < 0.14) {
      const [x, , z] = f.at(s, o, 0);
      f.mesh.turned(x, z, [[0, top - 0.34], [0.12, top - 0.28], [0.15, top - 0.18], [0.12, top - 0.08], [0, top - 0.02]], 8, { colour, finish: 'gloss' });
    } else if (t < 0.85) {
      const [half, low] = [0.08 + (t % 0.1) * 0.5, top - 0.2 - (t % 0.2)];
      const coat: Coat = t < 0.35 ? art(cut(smallCell('tins'), 0, 0, 0.25, 0.5)) : { colour, finish: 'gloss' };
      f.box(s - half, s + half, o - 0.03, o + 0.03, low, top - 0.03, coat, { bottom: true, back: true });
    }
  }
}

/** The stackable plastic stool that is everywhere. */
function stool(f: Frame, x: number, z: number, y: number, colour: string): void {
  f.mesh.turned(x, z, [[0.17, y], [0.13, y + 0.4], [0.155, y + 0.44], [0, y + 0.45]], 6, { colour, finish: 'gloss' });
}

function plant(f: Frame, x: number, z: number, y: number, tall: number, turn: number): void {
  f.mesh.turned(x, z, [[0.14, y], [0.2, y + 0.32], [0.22, y + 0.34], [0, y + 0.3]], 8, { colour: turn % 2 < 1 ? '#9a553c' : '#4d6672', finish: 'gloss' });
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + turn;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const reach = tall * (0.3 + (i % 3) * 0.1);
    const [w, h] = [tall * 0.12, y + 0.3];
    const mid = (side: number): [number, number, number] => [x + c * reach * 0.55 - s * w * side, h + tall * 0.66, z + s * reach * 0.55 + c * w * side];
    const tip: [number, number, number] = [x + c * reach, h + tall * (0.85 - (i % 2) * 0.2), z + s * reach];
    const coat: Coat = { colour: LEAF[i % LEAF.length]!, finish: 'gloss' };
    f.mesh.quad([x, h, z], mid(1), tip, mid(-1), coat);
    f.mesh.quad([x, h, z], mid(-1), tip, mid(1), coat);
  }
}

/** A bicycle left in the walk, if it isn't in the way there. */
function parked({ f, y, walk }: Spot, s: number, o: number, colour: string): void {
  if (walk.fits(s + 0.02, s + 1.7, o - 0.1, o + 0.1, 1)) bicycle(f, s, o, y, colour);
}

/** Parked along the wall, seen from the side. */
function bicycle(f: Frame, s: number, o: number, y: number, colour: string): void {
  const black: Coat = { colour: '#25272a' };
  const paint: Coat = { colour, finish: 'gloss' };
  const bar = (s0: number, y0: number, s1: number, y1: number, t: number, coat: Coat): void => {
    const l = Math.hypot(s1 - s0, y1 - y0);
    const [ns, ny] = [(-(y1 - y0) / l) * t, ((s1 - s0) / l) * t];
    for (const [a, b, out] of [[1, -1, 0.02], [-1, 1, -0.02]] as const) {
      f.mesh.quad(f.at(s + s0 - ns * a, o + out, y + y0 - ny * a), f.at(s + s1 - ns * a, o + out, y + y1 - ny * a), f.at(s + s1 - ns * b, o + out, y + y1 - ny * b), f.at(s + s0 - ns * b, o + out, y + y0 - ny * b), coat);
    }
  };
  for (const c of [0.34, 1.36]) {
    for (let i = 0; i < 12; i++) {
      const [a, b] = [(i / 12) * Math.PI * 2, ((i + 1) / 12) * Math.PI * 2];
      bar(c + Math.cos(a) * 0.32, 0.34 + Math.sin(a) * 0.32, c + Math.cos(b) * 0.32, 0.34 + Math.sin(b) * 0.32, 0.02, black);
    }
    for (const a of [0.3, 1.35, 2.4]) bar(c - Math.cos(a) * 0.3, 0.34 - Math.sin(a) * 0.3, c + Math.cos(a) * 0.3, 0.34 + Math.sin(a) * 0.3, 0.004, steel);
  }
  for (const [a, b, c, d] of [[0.34, 0.34, 0.78, 0.3], [0.78, 0.3, 0.66, 0.82], [0.34, 0.34, 0.69, 0.74], [0.68, 0.76, 1.18, 0.8], [0.78, 0.3, 1.2, 0.7], [1.16, 0.94, 1.36, 0.34]] as const) bar(a, b, c, d, 0.018, paint);
  bar(0.55, 0.86, 0.8, 0.87, 0.03, black);
  bar(1.12, 0.97, 1.28, 0.99, 0.016, black);
  f.box(s + 0.35, s + 1.4, o - 0.3, o - 0.24, y, y + 0.05, steel);
}
