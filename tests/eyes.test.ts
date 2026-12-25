import { expect, test } from 'vitest';
import { inShade } from '../src/look/eyes.ts';
import { SUN_DIRECTION } from '../src/look/sky.ts';
import { BlockerIndex } from '../src/world/blockers.ts';
import { tileOrigin } from '../src/world/grid.ts';

const o = tileOrigin(118, 116);
const flat = Math.hypot(SUN_DIRECTION.x, SUN_DIRECTION.z);
const climb = SUN_DIRECTION.y / flat;

/** A square tower 20 m wide, `away` metres towards the sun from the middle of the tile. */
function world(away: number, top: number) {
  const x = 128 + (SUN_DIRECTION.x / flat) * away;
  const z = 128 + (SUN_DIRECTION.z / flat) * away;
  const index = new BlockerIndex();
  index.add({
    layer: 'buildings', tx: 118, ty: 116,
    blockers: {
      points: new Float32Array([x - 10, z - 10, x + 10, z - 10, x + 10, z + 10, x - 10, z + 10]),
      starts: new Uint32Array([0]), heights: new Float32Array([0, top]),
    },
  } as unknown as Parameters<BlockerIndex['add']>[0]);
  return { blockersNear: (px: number, pz: number, r: number) => index.near(px, pz, r) };
}

test('a tower towards the sun gives shade, wherever along the line it stands', () => {
  for (let away = 20; away < 240; away += 7) {
    expect(inShade(world(away, away * climb + 40), o.x + 128, 1, o.z + 128), `${away} m`).toBe(true);
  }
});

test('a tower that is too low, or behind, gives none', () => {
  expect(inShade(world(150, 150 * climb - 40), o.x + 128, 1, o.z + 128)).toBe(false);
  expect(inShade(world(-60, 300), o.x + 128, 1, o.z + 128)).toBe(false);
});
