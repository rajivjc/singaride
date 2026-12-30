import type { AppContext } from '../../core/module.ts';
import { createDialog } from '../screens/dialog.ts';
import { element } from '../screens/element.ts';
import { hub } from '../play/hub.ts';
import { SPOTS, SHEET, type Spot } from './spots.ts';

const button = (look: string, textContent: string, onclick: () => void): HTMLButtonElement => element('button', look, { type: 'button', textContent, onclick });

export interface Asked {
  url: string;
  friend: boolean;
  /** What the hints say so far. */
  hints: string[];
  /** What the next hint is called, or null if there are none left. */
  next: string | null;
}
export interface Won {
  url: string;
  /** Null for a friend's corner. */
  spot: Spot | null;
  /** How long and how many hints. */
  words: string;
  all: boolean;
}
export interface On {
  look(spot: Spot): void;
  /** Any that isn't found yet. */
  any(): void;
  hide(): void;
  hint(): void;
  stop(): void;
  share(): Promise<string>;
}

/** Everything that covers the ride. The world stands still behind it, so that no otter falls down. */
export class Windows {
  private readonly body = element('div', 'spot-body');
  private readonly panel: ReturnType<typeof createDialog>;
  private readonly app: AppContext;
  private readonly on: On;
  private release: (() => void) | null = null;

  constructor(app: AppContext, on: On) {
    this.app = app;
    this.on = on;
    this.panel = createDialog(app, 'spot-dialog', 'Find this spot', this.body);
    this.panel.dialog.addEventListener('close', () => {
      this.release?.();
      this.release = null;
      this.body.replaceChildren();
    });
  }

  close(): void {
    this.panel.dialog.close();
  }

  private show(title: string, ...parts: (Node | null)[]): void {
    this.panel.dialog.querySelector('h2')!.textContent = title;
    this.body.replaceChildren(...parts.filter((p) => p !== null));
    this.panel.open();
    this.release ??= this.app.holdStill();
    this.body.scrollTop = 0;
  }

  /** The way out of here and on to something. */
  private go(act: () => void): () => void {
    return () => {
      this.close();
      act();
    };
  }

  list(found: ReadonlySet<number>, during: boolean): void {
    const tiles = SPOTS.map((spot, i) => {
      const done = found.has(spot.id);
      const picture = element('i', '');
      picture.style.backgroundImage = `url(${SHEET.url})`;
      picture.style.backgroundSize = `${SHEET.columns * 100}% ${Math.ceil(SPOTS.length / SHEET.columns) * 100}%`;
      picture.style.backgroundPosition = `${((i % SHEET.columns) / (SHEET.columns - 1)) * 100}% ${(Math.floor(i / SHEET.columns) / Math.max(1, Math.ceil(SPOTS.length / SHEET.columns) - 1)) * 100}%`;
      const tile = element('button', done ? 'spot-tile spot-done' : 'spot-tile', { type: 'button', onclick: this.go(() => this.on.look(spot)) }, picture, element('span', '', { textContent: done ? spot.name : `Spot ${i + 1}` }));
      tile.setAttribute('aria-label', done ? `${spot.name}, found` : `Look for spot ${i + 1}`);
      return tile;
    });
    this.show(
      'Find this spot',
      element('p', '', { textContent: 'You get a picture from somewhere in the city. Go to where it was taken. “Warmer” and “colder” show the way.' }),
      element('div', 'spot-row', {},
        found.size < SPOTS.length ? button('screens-go', during ? 'Another one' : 'Give me one', this.go(this.on.any)) : null,
        button('screens-quiet', 'Hide one for a friend', this.go(this.on.hide))),
      element('p', 'spot-count', { textContent: found.size === SPOTS.length ? 'You found them all!' : `${found.size} of ${SPOTS.length} found` }),
      element('div', 'spot-grid', {}, ...tiles),
      button('screens-quiet', 'Other games', () => hub.open()),
    );
  }

  /** The picture, large. */
  asked({ url, friend, hints, next }: Asked): void {
    this.show(
      friend ? 'Your friend’s corner' : 'Where is this?',
      element('img', 'spot-large', { src: url, alt: 'The spot to look for' }),
      ...hints.map((textContent) => element('p', 'spot-hint', { textContent })),
      element('div', 'spot-row', {},
        button('screens-go', 'Keep looking', () => this.close()),
        next === null ? null : button('screens-quiet', next, this.on.hint)),
      button('spot-stop', 'Stop looking', this.go(this.on.stop)),
    );
  }

  won({ url, spot, words, all }: Won): void {
    const note = element('p', 'ride-note');
    note.setAttribute('role', 'status');
    const again = all ? null : button('screens-go', 'Next picture', this.go(this.on.any));
    this.show(
      'Found it!',
      element('img', 'spot-large', { src: url, alt: spot?.name ?? 'The spot' }),
      element('p', 'spot-name', { textContent: spot?.name ?? 'Your friend’s corner' }),
      element('p', '', { textContent: all ? `${words}. And that was the last one: you found them all!` : `${words}.` }),
      element('div', 'spot-row', {},
        again,
        button('screens-quiet', 'Hide one for a friend', this.go(this.on.hide)),
        button('screens-quiet', 'Send this one', () => void this.on.share().then((said) => { note.textContent = said; })),
        button('screens-quiet', 'Other games', () => hub.open())),
      note,
    );
    again?.focus({ preventScroll: true });
  }
}
