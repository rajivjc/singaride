import type { Registry } from './module.ts';

export function createRegistry<T>(): Registry<T> {
  const items = new Map<string, T>();
  return {
    register: (name, value) => void items.set(name, value),
    get: (name) => items.get(name),
  };
}
