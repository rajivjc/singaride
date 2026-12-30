import { BatchedMesh, BoxGeometry, DirectionalLight, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene, type WebGLRenderer } from 'three';
import { expect, test, vi } from 'vitest';
import { createRehearse } from '../src/look/rehearse.ts';

function setup(render: () => void) {
  const scene = new Scene();
  const camera = new PerspectiveCamera();
  const mesh = new Mesh(new BoxGeometry(), new MeshBasicMaterial());
  mesh.visible = false;
  const light = new DirectionalLight();
  scene.add(mesh, light);
  const renderer = { render: vi.fn(render), shadowMap: { autoUpdate: true }, setRenderTarget: vi.fn(), setScissor: vi.fn(), setScissorTest: vi.fn() };
  return { scene, camera, mesh, light, renderer, rehearse: createRehearse(renderer as unknown as WebGLRenderer, scene, camera) };
}

test.each([
  ['a rehearsal', () => {}],
  ['a rehearsal that fails', () => {
    throw new Error('no luck');
  }],
])('everything is as it was after %s', (_name, render) => {
  const { scene, camera, mesh, light, renderer, rehearse } = setup(render);
  const { onBeforeRender } = mesh;
  try {
    rehearse(mesh, null);
  } catch (error) {
    expect((error as Error).message).toBe('no luck');
  }
  expect(renderer.render).toHaveBeenCalledOnce();
  expect(scene.matrixWorldAutoUpdate).toBe(true);
  expect([camera, mesh, light].map((o) => o.layers.mask)).toEqual([1, 1, 1]);
  expect(mesh.visible).toBe(false);
  expect(mesh.frustumCulled).toBe(true);
  expect(mesh.geometry.drawRange).toEqual({ start: 0, count: Infinity });
  expect(mesh.onBeforeRender).toBe(onBeforeRender);
  expect(renderer.shadowMap.autoUpdate).toBe(true);
  expect(renderer.setRenderTarget).toHaveBeenLastCalledWith(null);
  expect(renderer.setScissorTest).toHaveBeenLastCalledWith(false);
});

test('copies in one mesh that were never drawn can be rehearsed', () => {
  const { scene, renderer, rehearse } = setup(() => {});
  const crowd = new BatchedMesh(4, 24, 36, new MeshBasicMaterial());
  crowd.addInstance(crowd.addGeometry(new BoxGeometry()));
  scene.add(crowd);
  const inside = crowd as unknown as { _multiDrawCount: number; _indirectTexture: { version: number } };
  let drawn = 0;
  renderer.render.mockImplementation(() => void (drawn = inside._multiDrawCount));
  expect(inside._indirectTexture.version).toBe(0);
  rehearse(crowd, null);
  expect(drawn).toBe(1);
  expect(inside._multiDrawCount).toBe(0);
  expect(inside._indirectTexture.version).toBeGreaterThan(0);
});
