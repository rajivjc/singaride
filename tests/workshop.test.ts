import { expect, test, vi } from 'vitest';
import { BoxGeometry, BufferAttribute } from 'three';
import { Workshop, type Helper } from '../src/workshop/index.ts';
import type { Name } from '../src/workshop/recipes.ts';
import { flatten, unflatten } from '../src/workshop/shapes.ts';

vi.mock('../src/workshop/recipes.ts', () => ({
  RECIPES: Object.fromEntries(['facades', 'vehicles', 'people', 'leaves'].map((n) => [n, () => `${n} made here`])),
}));

function stub(work: (name: Name, helper: Helper) => void): { create: () => Helper; made: Helper[]; terminated(): number } {
  const made: Helper[] = [];
  let ended = 0;
  return {
    made,
    terminated: () => ended,
    create: () => {
      const helper: Helper = { onmessage: null, onerror: null, terminate: () => void ended++, postMessage: ({ name }) => queueMicrotask(() => work(name, helper)) };
      made.push(helper);
      return helper;
    },
  };
}
const answer = (helper: Helper, data: object): void => helper.onmessage!({ data } as MessageEvent);

test('shapes keep the simpler ways to join their corners', () => {
  const box = new BoxGeometry();
  box.userData.lighter = [Uint16Array.of(0, 1, 2)];
  expect(unflatten(flatten(box)).userData.lighter).toEqual([Uint16Array.of(0, 1, 2)]);
  expect('lighter' in flatten(new BoxGeometry())).toBe(false);
});

test('two helpers make everything between them and then stop', async () => {
  const asked: Name[] = [];
  const s = stub((name, helper) => {
    asked.push(name);
    answer(helper, { name, made: `${name} from a worker` });
  });
  const shop = new Workshop(s.create);
  shop.begin();
  shop.begin();
  expect(await shop.get('leaves')).toBe('leaves from a worker');
  expect(await shop.get('facades')).toBe('facades from a worker');
  expect(asked.toSorted()).toEqual(['facades', 'leaves', 'people', 'vehicles']);
  expect(s.made).toHaveLength(2);
  expect(s.terminated()).toBe(2);
});

test('what a worker cannot make is made here', async () => {
  const s = stub((name, helper) => answer(helper, name === 'facades' ? { name, error: 'no canvas' } : { name, made: 'there' }));
  const shop = new Workshop(s.create);
  expect(await shop.get('facades')).toBe('facades made here');
  expect(await shop.get('vehicles')).toBe('there');
});

test('everything is made here without workers', async () => {
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  const refused = new Workshop(() => {
    throw new Error('not allowed');
  });
  const broken = new Workshop(stub((_, helper) => helper.onerror!({ message: 'not found' } as ErrorEvent)).create);
  for (const shop of [refused, broken]) {
    for (const name of ['facades', 'vehicles', 'people', 'leaves'] as const) expect(await shop.get(name)).toBe(`${name} made here`);
  }
});

test('a shape comes back as it was', () => {
  const box = new BoxGeometry(1, 2, 3);
  box.setAttribute('tone', new BufferAttribute(new Uint8Array(72), 3, true));
  const back = unflatten(structuredClone(flatten(box)));
  for (const [name, a] of Object.entries(box.attributes)) {
    const b = back.getAttribute(name) as BufferAttribute;
    expect([b.itemSize, b.normalized, b.array.constructor]).toEqual([a.itemSize, a.normalized, a.array.constructor]);
    expect(b.array).toEqual(a.array);
  }
  expect(back.index!.array).toEqual(box.index!.array);
});
