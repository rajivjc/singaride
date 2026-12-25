import { BufferAttribute, BufferGeometry, Matrix4, Mesh, PerspectiveCamera, Vector3 } from 'three';
import { expect, test } from 'vitest';
import { regionOf } from '../src/look/region.ts';

/** A camera at the middle of the map, 2 m up, looking north over water at height 0. */
const camera = new PerspectiveCamera(60, 2, 0.1, 5000);
camera.position.set(0, 2, 0);
camera.updateMatrixWorld();
const toPicture = new Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
  .multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse);

function pond(x0: number, z0: number, x1: number, z1: number): Mesh {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([0, 0, 0, x1 - x0, 0, 0, x1 - x0, 0, z1 - z0, 0, 0, z1 - z0]), 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]);
  const mesh = new Mesh(geometry);
  mesh.position.set(x0, 0, z0);
  mesh.updateMatrixWorld();
  return mesh;
}
const look = (...ponds: Mesh[]) => regionOf(ponds, toPicture, camera.position);

test('water on the left takes up only the left, from the horizon down', () => {
  const region = look(pond(-400, -400, -5, 200))!;
  expect(region.left).toBeCloseTo(0);
  expect(region.right).toBeGreaterThan(0.45);
  expect(region.right).toBeLessThan(0.5);
  expect(region.top).toBeCloseTo(0.5);
  expect(region.bottom).toBeLessThan(0.3);
  expect(region.bottom).toBeGreaterThan(0);
});

test('water all around, also underfoot, takes up everything below the horizon', () => {
  const region = look(pond(-900, -900, 900, 900))!;
  for (const [side, at] of [['left', 0], ['bottom', 0], ['right', 1], ['top', 0.5]] as const) expect(region[side]).toBeCloseTo(at);
});

test('water behind the camera or off to the side takes up nothing', () => {
  expect(look(pond(-50, 5, 50, 90))).toBeNull();
  expect(look(pond(500, -90, 600, -50))).toBeNull();
  expect(look()).toBeNull();
});

test('every spot of water in the picture lies inside', () => {
  const region = look(pond(20, -300, 90, -30), pond(-8, -60, 3, -9))!;
  for (const at of [[20, -300], [90, -200], [25, -31], [-8, -60], [3, -9], [0, -20]] as const) {
    const p = new Vector3(at[0], 0, at[1]).applyMatrix4(toPicture);
    if (p.x < 0 || p.x > 1) continue;
    expect(p.x).toBeGreaterThanOrEqual(region.left - 1e-6);
    expect(p.x).toBeLessThanOrEqual(region.right + 1e-6);
    expect(p.y).toBeGreaterThanOrEqual(region.bottom - 1e-6);
    expect(p.y).toBeLessThanOrEqual(region.top + 1e-6);
  }
});
