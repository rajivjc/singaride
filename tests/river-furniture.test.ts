import { InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Vector3, type Object3D } from 'three';
import { expect, test } from 'vitest';
import { Furniture } from '../src/modules/river/furniture.ts';
import { Merge } from '../src/modules/river/merge.ts';
import { MODELS } from '../src/modules/river/models.ts';
import { tileId, tileOrigin } from '../src/world/grid.ts';

const shape = Object.values(MODELS)[0]!.full().geometry();
const corners = shape.getAttribute('position').count;

test('joined shapes keep every corner, colour and face where it was', () => {
  const matrices = [new Matrix4().makeTranslation(3, 1, -2), new Matrix4().makeRotationY(1.2).setPosition(-8, 0, 5)];
  const work = new Merge(matrices.map((matrix) => ({ shape, matrix })));
  expect(work.step(1)).toBeNull();
  const joined = work.step(1)!;
  expect(joined.index!.count).toBe(shape.index!.count * 2);
  const [was, is] = [new Vector3(), new Vector3()];
  matrices.forEach((matrix, copy) => {
    for (let i = 0; i < corners; i++) {
      was.fromBufferAttribute(shape.getAttribute('position'), i).applyMatrix4(matrix);
      expect(is.fromBufferAttribute(joined.getAttribute('position'), copy * corners + i).distanceTo(was)).toBeLessThan(1e-4);
      was.fromBufferAttribute(shape.getAttribute('normal'), i).transformDirection(matrix);
      expect(is.fromBufferAttribute(joined.getAttribute('normal'), copy * corners + i).distanceTo(was)).toBeLessThan(0.02);
      for (const k of [0, 1, 2]) {
        expect(joined.getAttribute('color').getComponent(copy * corners + i, k)).toBeCloseTo(shape.getAttribute('color').getComponent(i, k), 2);
      }
    }
    for (let i = 0; i < shape.index!.count; i++) {
      expect(joined.index!.getX(copy * shape.index!.count + i)).toBe(shape.index!.getX(i) + copy * corners);
    }
  });
});

test('tables are detailed close by, plain further off, and gone with their tile', () => {
  const furniture = new Furniture(new MeshBasicMaterial());
  const [tx, ty] = [116, 116];
  const o = tileOrigin(tx, ty);
  // The corner of a joined square, which are 64 m wide.
  const [x, z] = [Math.ceil(o.x / 64) * 64, Math.ceil(o.z / 64) * 64];
  const transform = Array.from({ length: 8 }, (_, i) => [x - o.x + 8 + i * 30, 3, z - o.z + 10, i, 1]).flat();
  furniture.add({ layer: 'river-details', tx, ty, instances: Object.keys(MODELS).map((model) => ({ model, transform: new Float32Array(transform) })) } as unknown as Parameters<Furniture['add']>[0]);
  const shown = (): string[] => furniture.group.children.filter((o: Object3D) => o instanceof Mesh && !(o instanceof InstancedMesh) && o.visible).map((o) => o.name.split(' ')[1]!);
  const ride = (at: number): void => { for (let i = 0; i < 200; i++) furniture.update(at, z + 10); };
  ride(x + 8);
  expect(shown().sort()).toEqual(['full', 'plain', 'plain', 'plain']);
  ride(x + 1000);
  expect(shown()).toEqual([]);
  furniture.remove(tileId(tx, ty));
  expect(furniture.group.children.every((o) => o instanceof InstancedMesh)).toBe(true);
});
