import { Object3D, Vector3, type WebGLRenderer } from 'three';
import { expect, test } from 'vitest';
import { Visible } from '../src/look/visible.ts';

test('what is in sight can be gone through more than once', () => {
  const gl = { createQuery: () => ({}), beginQuery() {}, endQuery() {}, getQueryParameter: () => true };
  const renderer = { getContext: () => gl } as unknown as WebGLRenderer;
  const visible = new Visible();
  const water = new Object3D();
  const eye = new Vector3();
  let seen = visible.update(renderer, eye);
  for (let frame = 0; frame < 60; frame++) {
    visible.ask(renderer, water);
    water.onAfterRender(...([] as unknown as Parameters<Object3D['onAfterRender']>));
    seen = visible.update(renderer, eye);
  }
  // Water first looks for the nearest surface, and then for where they all show.
  expect([...seen]).toEqual([water]);
  expect([...seen]).toEqual([water]);
});
