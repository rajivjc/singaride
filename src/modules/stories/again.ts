/** What to do after reading a story. */
export interface Next {
  words: string;
  onclick(): void;
}

/** For a spot that the rider has reached, and for other modules that lead there. The stories set `show` when they start. */
export const again = {
  /** Counts a story as found and shows its card, unless that is the one on the screen. `next` adds a button to the card. */
  show: (_id: string, _next?: Next): void => {},
};
