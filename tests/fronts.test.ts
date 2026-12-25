import { describe, expect, it } from 'vitest';
import { packFront, packRear, unpackFront, unpackRear, type Front, type Rear } from '../src/modules/fronts/format.ts';
import { createParts } from '../src/modules/fronts/models.ts';
import { Fronts } from '../tools/buildings/fronts.ts';
import type { Block } from '../tools/buildings/city.ts';

const front: Front = {
  x: 12.34, z: 250.01, yaw: -1.234, width: 4.85, y: 6.6, floors: 2, storey: 3.7,
  kind: 'late', ornament: 2, body: 0xe9dcc0, trim: 0xe6e0d0, shutter: 0x2f6f62, seed: 511,
};
const block = {} as Block;

describe('shophouse fronts', () => {
  it('come back from a tile as they were written', () => {
    expect(unpackFront(packFront(front))).toEqual(front);
    const rear: Rear = { kind: 'stair', x: 1.5, y: 3, z: 9.25, yaw: 0.5, size: 7.2, colour: 0xa7a294 };
    expect(unpackRear(packRear(rear))).toEqual(rear);
  });

  it('take the look of the first district that claims them', () => {
    const fronts = new Fronts([() => undefined, (_, f) => ({ ...f, kind: 'early' }), (_, f) => ({ ...f, kind: 'deco' })]);
    fronts.add(block, front);
    expect(fronts.rows.map((row) => unpackFront(row).kind)).toEqual(['early']);
  });

  it('can be left off a bare wall', () => {
    const fronts = new Fronts([() => null]);
    fronts.add(block, front);
    expect(fronts.rows).toEqual([]);
  });

  // Without a direction to face, a surface has no light, and it blinks black as the bike moves.
  it('are built of surfaces that all face somewhere', () => {
    for (const [name, part] of Object.entries(createParts())) {
      for (const shape of [part.near, part.far]) {
        if (!shape) continue;
        const { normal } = shape.attributes;
        const lost = Array.from({ length: normal!.count }, (_, i) => Math.hypot(normal!.getX(i), normal!.getY(i), normal!.getZ(i))).filter((l) => !(Math.abs(l - 1) < 1e-3));
        expect(lost, name).toEqual([]);
      }
    }
  });
});
