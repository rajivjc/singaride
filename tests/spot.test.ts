import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { test } from 'vitest';
import { decode, encode } from '../src/modules/spot/code.ts';
import { FOUND, levelAt, Trend, wayInWords } from '../src/modules/spot/heat.ts';
import { SHEET, SPOTS, pictureOf } from '../src/modules/spot/spots.ts';
import { FAR, NEAR, canBeFound, startFor } from '../src/modules/spot/start.ts';

test('a corner survives the way through a link', () => {
  for (const view of [
    { x: 423.9, y: 5.3, z: 10.9, heading: 2.3, pitch: 0.05, fov: 45 },
    { x: -15_123.4, y: 61.2, z: -20_001.7, heading: -1.2, pitch: -0.7, fov: 72.5 },
  ]) {
    const code = encode(view);
    assert.match(code, /^[\w-]{22}$/);
    const back = decode(code)!;
    assert.ok(Math.hypot(back.x - view.x, back.y - view.y, back.z - view.z) < 0.15);
    assert.ok(Math.abs(Math.cos(back.heading) - Math.cos(view.heading)) < 1e-3 && Math.abs(Math.sin(back.heading) - Math.sin(view.heading)) < 1e-3);
    assert.ok(Math.abs(back.pitch - view.pitch) < 1e-3 && Math.abs(back.fov - view.fov) < 0.3);
  }
});

test('made-up links are turned away', () => {
  for (const bad of ['', '3', 'AAAAAAAAAAAAAAAAAAAAAA', '<script>alert(1)</script>', '______________________', encode({ x: 0, y: 5, z: 0, heading: 0, pitch: 0, fov: 60 }).slice(1)]) {
    assert.equal(decode(bad), null, bad);
  }
});

test('warmer and colder need more than a wobble', () => {
  const trend = new Trend();
  assert.deepEqual([400, 395, 402, 370, 372, 400].map((m) => trend.look(m)), [0, 0, 0, 1, 0, -1]);
  assert.equal(levelAt(2000).name, 'Freezing');
  assert.equal(levelAt(FOUND + 1).name, 'Boiling');
  assert.equal(wayInWords(0, -10), 'north');
  assert.equal(wayInWords(10, 0), 'east');
  assert.equal(wayInWords(-10, 10), 'south-west');
});

test('nobody has to find a corner in a building or in the water', () => {
  const ground = (rideable: boolean) => ({ height: 3, surface: { rideable }, normal: { x: 0, y: 1, z: 0 } }) as never;
  const wall = { kind: 'ring', points: [-60, -60, 60, -60, 60, 60, -60, 60], bottom: 0, top: 40 } as never;
  assert.equal(canBeFound({ groundAt: () => ground(true), blockersNear: () => [] }, 0, 0), true);
  assert.equal(canBeFound({ groundAt: () => ground(false), blockersNear: () => [] }, 0, 0), false);
  assert.equal(canBeFound({ groundAt: () => ground(true), blockersNear: () => [wall] }, 0, 0), false);
});

test('every picture of ours is there and has a start near by', () => {
  assert.equal(new Set(SPOTS.map((s) => s.id)).size, SPOTS.length);
  assert.ok(existsSync(`public/${SHEET.url}`));
  for (const spot of SPOTS) {
    assert.ok(existsSync(`public/${pictureOf(spot)}`), spot.name);
    const start = startFor(spot);
    assert.ok(start, `${spot.name} has no start`);
    const metres = Math.hypot(start.x - spot.x, start.z - spot.z);
    assert.ok(metres >= NEAR && metres <= FAR, spot.name);
    assert.notEqual(start.name, spot.name, 'The sign on the way must not give it away');
  }
});
