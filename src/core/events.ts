import type { AppEvents, EventMap } from './module.ts';

export interface Emitter extends AppEvents {
  emit<K extends keyof EventMap>(type: K, payload: EventMap[K]): void;
}

export function createEmitter(): Emitter {
  const listeners = new Map<string, Set<(payload: never) => void>>();
  return {
    on(type, fn) {
      const set = listeners.get(type) ?? new Set();
      listeners.set(type, set);
      set.add(fn);
      return () => void set.delete(fn);
    },
    emit(type, payload) {
      for (const fn of listeners.get(type) ?? []) fn(payload as never);
    },
  };
}
