import { element } from './element.ts';
import type { Place, Spot } from './places.ts';

/** Places where other modules put a button of their own. */
export const extras = {
  /** At the start of the row of round buttons, or on touch screens, where that row is full, of a second one. */
  row: element('div', 'screens-extras'),
  /** Above the list of places beside the big map. */
  atlas: element('div', 'screens-atlas-extras'),
  /** On the start screen, above its buttons. */
  start: element('div', 'screens-start-extras'),
  /** Takes the rider somewhere behind a cover, from the start screen too. Null until that can work. */
  travel: null as ((to: Place | Spot) => void) | null,
};
