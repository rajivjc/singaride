import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { marks } from '../src/modules/screens/marks.ts';
import { readingTime } from '../src/modules/stories/card.ts';
import { Found } from '../src/modules/stories/found.ts';
import { DISTRICTS, STORIES } from '../src/modules/stories/list.ts';
import { SETTLE, SIDE, THICK, settling, standing, type Pose } from '../src/modules/stories/motion.ts';
import { svy21ToWorld, wgs84ToSvy21 } from '../src/world/grid.ts';
import { NOTES, READ, SOURCES } from '../tools/stories/sources.ts';

const pose = (): Pose => ({ lift: 0, turn: 0, flat: 0 });

test('every story has a source, and every source a story', () => {
  const ids = STORIES.map((s) => s.id);
  expect(new Set(ids).size).toBe(ids.length);
  expect(Object.keys(SOURCES).sort()).toEqual([...ids].sort());
  for (const urls of Object.values(SOURCES)) {
    expect(urls.length).toBeGreaterThan(0);
    for (const url of urls) expect(new URL(url).protocol).toBe('https:');
  }
  for (const id of [...Object.keys(NOTES), ...Object.keys(READ)]) expect(ids).toContain(id);
});

test('every story was read on a page that its sources list', () => {
  for (const { id } of STORIES) {
    expect(READ[id]?.pages.length, id).toBeGreaterThan(0);
    for (const page of READ[id]!.pages) expect(SOURCES[id], id).toContain(page);
  }
});

test('stories are short enough to read while riding', () => {
  for (const { id, title, text, hint } of STORIES) {
    expect(text.length, id).toBeLessThanOrEqual(170);
    expect(title.length, id).toBeLessThanOrEqual(34);
    expect(text, id).toMatch(/\.$/);
    expect(hint, id).toMatch(/\.$/);
    expect(readingTime(text)).toBeLessThan(20);
  }
});

test('every district has a few, and no two cards open at once', () => {
  for (const d of Object.keys(DISTRICTS)) expect(STORIES.filter((s) => s.district === d).length, d).toBeGreaterThanOrEqual(3);
  const at = STORIES.map(({ lat, lon }) => {
    const { e, n } = wgs84ToSvy21(lat, lon);
    return svy21ToWorld(e, n);
  });
  at.forEach((a, i) => at.slice(i + 1).forEach((b, j) => {
    expect(Math.hypot(a.x - b.x, a.z - b.z), `${STORIES[i]!.id} and ${STORIES[i + 1 + j]!.id}`).toBeGreaterThan(30);
  }));
});

test('found stories are kept, without ones that no longer exist', () => {
  const kept = new Map<string, string>([['stories-found', '["merlion","gone"]']]);
  const storage = { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) };
  const found = new Found(storage);
  expect([found.count, found.has('merlion'), found.has('gone')]).toEqual([1, true, false]);
  found.add('helix');
  expect(new Found(storage).count).toBe(2);
});

test('the ride goes on without storage', () => {
  const broken = { getItem: () => 'not json', setItem: () => { throw new Error('full'); } };
  const found = new Found(broken);
  found.add('helix');
  expect(found.has('helix')).toBe(true);
  expect(new Found(null).count).toBe(0);
});

test('a found tile settles smoothly, with its face just above the ground', () => {
  const from = standing(12.3, 4, 2, pose());
  const rest = 0.4;
  let last = { ...from };
  for (let t = 0; t <= SETTLE; t += 1 / 60) {
    const now = settling(from, rest, t / SETTLE, pose());
    expect(Math.abs(now.lift - last.lift)).toBeLessThan(0.07);
    expect(Math.abs(now.turn - last.turn)).toBeLessThan(0.12);
    last = now;
  }
  const end = settling(from, rest, 1, pose());
  expect(end.flat).toBe(1);
  const face = end.lift + (THICK * SIDE) / 2;
  expect(face).toBeGreaterThan(0.005);
  expect(face).toBeLessThan(0.03);
  const quarters = (end.turn - rest) / (Math.PI / 2);
  expect(Math.abs(quarters - Math.round(quarters))).toBeLessThan(1e-9);
});

test('maps notice when the marks change', () => {
  const before = marks.version;
  marks.set([{ x: 1, z: 2, kind: 'diamond' }]);
  expect(marks.version).toBe(before + 1);
  expect(marks.list).toHaveLength(1);
});

test('the README has the right number of stories', () => {
  expect(readFileSync('README.md', 'utf8')).toContain(`${STORIES.length} patterned tiles`);
});
