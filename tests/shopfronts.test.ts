import { expect, test } from 'vitest';
import { GAP, HALVES, ROOMS, SHEET, SIDE_NAMES, SLIM, SMALL, STEP, UPRIGHTS, WIDE, backCell, furnitureCell, halfCell, sideCell, slimCell, smallCell, uprightCell, wideCell } from '../src/modules/shopfronts/atlas.ts';
import { LANGUAGE, NAMES, TRADES, type Lang, type Line, type Quarter } from '../tools/shopfronts/catalogue.ts';
import { holesIn } from '../tools/shopfronts/closed.ts';
import { dice, lobby, shop, shopRow, type Bay, type ShopSite, type Solids } from '../tools/shopfronts/kit.ts';
import { ShopMesh } from '../tools/shopfronts/mesh.ts';
import { ALL_WARES, STALL_DEPTH, stall } from '../tools/shopfronts/stalls.ts';
import { WIDTHS } from '../tools/shopfronts/widths.ts';

const site = (): ShopSite => ({ shops: new ShopMesh(), goods: new ShopMesh(), placed: [], open: [], dx: 0, dz: 0 });
const bay = (more: Partial<Bay> = {}): Bay => ({ key: 'a', a: [10, 10], b: [15.6, 10], floor: 3, head: 6.1, street: { a: [10, 12.3], b: [15.6, 12.3] }, quarter: 'chinatown', ...more });
type Raw = { position: { values: number[] }; color: { values: number[] }; index: ArrayLike<number> };

test('every picture has its own place on the sheet', () => {
  const cells = [
    ...Array.from({ length: HALVES }, (_, i) => halfCell(i)), ...Array.from({ length: UPRIGHTS }, (_, i) => uprightCell(i)),
    ...ROOMS.flatMap((_, i) => [backCell(i), furnitureCell(i)]), ...SIDE_NAMES.map((s) => sideCell(ROOMS.findIndex((r) => r.side === s))),
    ...SMALL.map(smallCell), ...SLIM.map(slimCell), ...WIDE.map(wideCell),
  ];
  for (const [i, [x, y, w, h]] of cells.entries()) {
    expect(x - GAP).toBeGreaterThanOrEqual(0);
    expect(x + w + GAP).toBeLessThanOrEqual(SHEET);
    expect(y + h + GAP).toBeLessThanOrEqual(SHEET);
    for (const [x2, y2, w2, h2] of cells.slice(i + 1)) expect(x + w <= x2 || x2 + w2 <= x || y + h <= y2 || y2 + h2 <= y).toBe(true);
  }
});

test('names use the script of their language', () => {
  const scripts: Record<Lang, RegExp> = { zh: /^\p{Script=Han}+$/u, ta: /^[\p{Script=Tamil} ]+$/u, ms: /^[A-Z -]+$/, en: /^[A-Za-z&,·' -]+$/ };
  for (const list of [NAMES, TRADES]) expect(new Set(list.map((s) => s.id)).size).toBe(list.length);
  // Repaint the sheet after adding a name or a trade.
  expect(NAMES.length + TRADES.length).toBe(WIDTHS.length);
  expect(WIDTHS.length).toBeLessThanOrEqual(HALVES);
  // Those without an upright board belong to the housing estates, which have none.
  for (const trade of TRADES.slice(UPRIGHTS)) expect(Object.keys(trade.in).filter((q) => q !== 'heartland'), trade.id).toEqual([]);
  const lines: Line[] = [
    ...[...NAMES, ...TRADES].map((s) => [LANGUAGE[s.family], s.big] as const),
    ...NAMES.flatMap((s) => (s.small ? [s.small] : [])), ...TRADES.flatMap((s) => [...s.small, ...(s.upright ? [[LANGUAGE[s.family], s.upright] as const] : [])]),
  ];
  // Tamil written in composed letters, or it may not match what the painter asks fonts for.
  for (const [lang, text] of lines) { expect(text).toMatch(scripts[lang]); expect(text).toBe(text.normalize('NFC')); }
});

test('every quarter has enough shops for a street', () => {
  for (const q of ['chinatown', 'kampong-glam', 'little-india', 'quays', 'heartland', 'city', 'lanes', 'mall'] satisfies Quarter[]) {
    expect(TRADES.filter((s) => s.in[q]).length, q).toBeGreaterThan(9);
  }
});

test('a place always gets the same shop, and neighbours differ', () => {
  const one = site();
  const two = site();
  const row = bay({ b: [66, 10], street: { a: [10, 12.3], b: [66, 12.3] } });
  shopRow(one, row);
  shopRow(two, row);
  expect(one.placed).toEqual(two.placed);
  expect(one.placed.length).toBeGreaterThanOrEqual(10);
  const names = one.placed.map((p) => p.shop.split('/')[0]);
  expect(new Set(names).size).toBe(names.length);
});

test('an animal is never the name of a place that sells meat', () => {
  const s = site();
  shopRow(s, bay({ b: [2010, 10], street: { a: [10, 12.3], b: [2010, 12.3] } }));
  for (const { shop: id } of s.placed) {
    const [name, trade] = id.split('/');
    expect(NAMES.find((n) => n.id === name)!.beast && TRADES.find((t) => t.id === trade)!.meat, id).toBeFalsy();
  }
});

test('every kind of shop draws within its space and faces outwards', () => {
  for (const { id } of TRADES) {
    const s = site();
    expect(shop(s, bay({ shop: id }))?.trade.id).toBe(id);
    for (const mesh of [...s.shops.out(128), ...s.goods.out(64)] as unknown as Raw[]) {
      const { position: { values: p }, color: { values: c }, index } = mesh;
      for (let i = 0; i < p.length; i += 3) {
        expect(p[i]!).toBeGreaterThan(9.9);
        expect(p[i]!).toBeLessThan(15.7);
        // From the shop doors to the edge of an awning.
        expect(p[i + 2]!).toBeGreaterThan(9.99);
        expect(p[i + 2]!).toBeLessThan(13.6);
        expect(p[i + 1]!).toBeGreaterThan(2.99);
      }
      for (let i = 0; i < index.length; i += 3) {
        const [a, b, d] = [0, 1, 2].map((k) => index[i + k]! * 3) as [number, number, number];
        if (c[a]! / STEP < 2) continue;
        const towards = (p[b]! - p[a]!) * (p[d + 1]! - p[a + 1]!) - (p[b + 1]! - p[a + 1]!) * (p[d]! - p[a]!);
        expect(towards).toBeGreaterThan(0);
      }
    }
  }
});

test('open shops are listed where their doors are', () => {
  const s = site();
  shop(s, bay({ shop: 'coffee-shop' }));
  expect(s.open).toEqual([[12.8, 3, 10, 'kopitiam', 'open']]);
  const row = site();
  shopRow(row, bay({ b: [570, 10], street: { a: [10, 12.3], b: [570, 12.3] } }));
  // Some are shut, and those aren't listed.
  expect(row.open!.length).toBeGreaterThan(80);
  expect(row.open!.length).toBeLessThan(row.placed.length);
});

test('every kind of market stall stays within its place', () => {
  for (const wares of ALL_WARES) {
    const s = site();
    stall(s, { key: wares, a: [10, 10], b: [13, 10], ground: 3, wares });
    for (const { position: { values: p } } of [...s.shops.out(128), ...s.goods.out(64)] as unknown as Raw[]) {
      for (let i = 0; i < p.length; i += 3) {
        expect(p[i]!).toBeGreaterThan(9.9);
        expect(p[i]!).toBeLessThan(13.1);
        expect(p[i + 1]!).toBeGreaterThan(2.99);
        expect(p[i + 2]!).toBeGreaterThan(9.89);
        // Below a rider's head, nothing reaches past the table.
        expect(p[i + 2]!).toBeLessThan(p[i + 1]! < 4.9 ? 10 + STALL_DEPTH + 0.03 : 10 + STALL_DEPTH + 0.4);
      }
    }
    expect(s.shops.triangles + s.goods.triangles).toBeLessThan(550);
  }
});

test('walls too short or too low for a shop are left alone', () => {
  expect(shop(site(), bay({ b: [11, 10] }))).toBeNull();
  expect(shop(site(), bay({ head: 4 }))).toBeNull();
});

test('a lobby stays close to its wall and has one way in', () => {
  for (const [length, head] of [[4, 6], [12, 8.5], [47, 9]] as const) {
    const s = site();
    expect(lobby(s, { key: `${length}`, a: [10, 10], b: [10 + length, 10], floor: 3, head })).toBe(true);
    for (const { position: { values: p } } of [...s.shops.out(128), ...s.goods.out(64)] as unknown as Raw[]) {
      for (let i = 0; i < p.length; i += 3) {
        expect(p[i]!).toBeGreaterThan(9.99);
        expect(p[i]!).toBeLessThan(10.01 + length);
        expect(p[i + 1]!).toBeGreaterThan(2.89);
        expect(p[i + 1]!).toBeLessThan(head + 0.01);
        expect(p[i + 2]!).toBeGreaterThan(9.99);
        expect(p[i + 2]!).toBeLessThan(10.4);
      }
    }
    // A few for each metre of wall.
    expect(s.shops.triangles).toBeLessThan(140 + length * 9);
  }
  expect(lobby(site(), { key: 'low', a: [10, 10], b: [20, 10], floor: 3, head: 5 })).toBe(false);
});

test('a mall keeps its names in one line, with nothing over the pavement', () => {
  const s = site();
  shopRow(s, bay({ b: [122, 10], street: undefined, mall: '#2b2e30' }));
  expect(s.open).toHaveLength(20);
  for (const { position: { values: p } } of [...s.shops.out(128), ...s.goods.out(64)] as unknown as Raw[]) {
    for (let i = 0; i < p.length; i += 3) {
      expect(p[i + 1]!).toBeGreaterThan(2.94);
      expect(p[i + 1]!).toBeLessThan(6.81);
      expect(p[i + 2]!).toBeLessThan(10.23);
    }
  }
  for (const { shop: id } of s.placed) expect(TRADES.find((t) => t.id === id.split('/')[1])!.in.mall, id).toBeTruthy();
});

test('goods outside a shop stop the bike and leave a lane for it', () => {
  for (const { id } of TRADES) {
    for (const deep of [1.8, 2.4, 3]) {
      let found = 0;
      for (let i = 0; i < 12; i++) {
        const s = { ...site(), blockers: { circles: [], walls: [], rings: [] } as Solids };
        shop(s, bay({ key: `${i}`, shop: id, street: { a: [10, 10 + deep], b: [15, 10 + deep] } }));
        const { circles, rings } = s.blockers;
        const solid = [
          ...circles.map(([x, z, r]) => [x - r, x + r, z - r, z + r] as const),
          ...rings.map(({ points }) => [Math.min(...points.map((p) => p[0])), Math.max(...points.map((p) => p[0])), Math.min(...points.map((p) => p[1])), Math.max(...points.map((p) => p[1]))] as const),
        ];
        found += solid.length;
        for (const [, , z0, z1] of solid) { expect(z0).toBeGreaterThan(10); expect(z1).toBeLessThan(10.01 + deep); }
        // Along the shop, the widest way past everything that stands there. Tables in a narrow walk leave less by themselves.
        for (let x = 10.1; x < 15; x += 0.1) {
          let [free, from] = [0, 10];
          for (const [, , z0, z1] of solid.filter(([x0, x1]) => x > x0 && x < x1).sort((a, b) => a[2] - b[2])) { free = Math.max(free, z0 - from); from = Math.max(from, z1); }
          expect(Math.max(free, 10 + deep - from), `${id} ${deep}`).toBeGreaterThan(Math.min(0.89, deep / 2 - 0.41));
        }
      }
      expect(found, id).toBeGreaterThan(0);
    }
  }
});

test('loose goods stay off a narrow street that runs close to the shops', () => {
  // The pillars stand at 12.3, so the road's edge is 1 m inside them.
  const road = (kind: string, z: number): ShopSite['city'] => ({ streetsNear: () => [{ id: 'r', kind, class: 'service', width: 4, level: 0, points: [[-90, 3, z], [90, 3, z]] }] });
  const solids = (city?: ShopSite['city']): number => {
    let n = 0;
    for (let i = 0; i < 12; i++) {
      const s = { ...site(), blockers: { circles: [], walls: [], rings: [] } as Solids, ...(city ? { city } : {}) };
      shop(s, bay({ key: `${i}`, shop: 'tailor' }));
      n += s.blockers.rings.length + s.blockers.circles.length;
    }
    return n;
  };
  expect(solids(road('road', 13.3))).toBeLessThan(solids());
  expect(solids(road('road', 16))).toBe(solids());
  expect(solids(road('path', 13.3))).toBe(solids());
});

test('a closed house has a door and windows that fit its wall, and is not listed as an open shop', () => {
  for (const wide of [2.4, 3.2, 4.5, 5.6, 8, 13]) for (const key of ['a', 'b', 'c', 'd', 'e', 'f']) {
    const s = site();
    expect(shop(s, bay({ key, b: [10 + wide, 10], street: { a: [10, 12.3], b: [10 + wide, 12.3] }, closed: true }))).toBeNull();
    expect(s.open).toEqual([]);
    const holes = holesIn(wide, dice(key)).sort((p, q) => p.s0 - q.s0);
    expect(holes.filter((h) => h.kind === 'door').length).toBe(1);
    for (const [i, h] of holes.entries()) {
      expect(h.s0).toBeGreaterThan(i ? holes[i - 1]!.s1 : 0);
      expect(h.s1).toBeLessThan(wide);
    }
    const glazed = holesIn(wide, dice(key), true);
    expect(glazed.filter((h) => h.kind === 'door').length).toBe(1);
    for (const h of glazed) expect(h.s0 > 0 && h.s1 < wide).toBe(true);
  }
});
