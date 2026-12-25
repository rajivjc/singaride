/** The whole playground, near and far. */
import { body, ladder, tunnel } from './dragon.ts';
import { Pen, type Lines } from './pen.ts';
import { around, pit } from './pit.ts';

export type Detail = 'near' | 'middle' | 'far';

/** What is the same from every distance. */
export function drawSolid(): Lines {
  const pen = new Pen();
  body(pen);
  pit(pen);
  return pen.done();
}

/** Steel pipes: the tunnel, the ladder and what stands on the grass. */
export function drawSteel(detail: Detail): Lines {
  const pen = new Pen();
  tunnel(pen, detail);
  if (detail !== 'far') ladder(pen, detail === 'near' ? 8 : 4);
  if (detail !== 'far') around(pen);
  return pen.done();
}
