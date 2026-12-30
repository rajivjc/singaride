/** Makes things away from the main thread. See index.ts. */
import { RECIPES, type Name } from './recipes.ts';

export interface Job {
  name: Name;
  small: boolean;
}
export type Answer = { name: Name; made: unknown } | { name: Name; error: string };

/** The memory behind every list of numbers in there, to hand over instead of copying. */
function* memoryOf(thing: unknown): Generator<ArrayBuffer> {
  if (ArrayBuffer.isView(thing)) yield thing.buffer as ArrayBuffer;
  else if (thing && typeof thing === 'object') for (const part of Object.values(thing)) yield* memoryOf(part);
}

self.onmessage = ({ data: { name, small } }: MessageEvent<Job>): void => {
  let answer: Answer;
  try {
    answer = { name, made: RECIPES[name](small) };
  } catch (error) {
    answer = { name, error: error instanceof Error ? error.message : String(error) };
  }
  self.postMessage(answer, { transfer: 'made' in answer ? [...new Set(memoryOf(answer.made))] : [] });
};
