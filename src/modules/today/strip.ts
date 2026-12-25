import { element, icon } from '../screens/element.ts';
import type { District } from '../stories/list.ts';
import { tilePicture } from '../stories/picture.ts';
import { inWords } from './guide.ts';

/** Three small tiles, glazed once found. */
export function pips(districts: readonly District[], found: number): HTMLElement {
  return element('span', 'today-pips', { ariaHidden: 'true' }, ...districts.map((district, i) => {
    const tile = element('i', i < found ? 'stories-tile' : 'stories-tile today-clay');
    if (i < found) tilePicture(tile, district);
    return tile;
  }));
}

const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 19.5 20 12 16 4.5 20Z" fill="currentColor"/></svg>';

interface Presses {
  onWay(): void;
  onCard(): void;
  onStop(): void;
}

/** The clue at the edge of the screen. It folds up to a small button when it is in the way. */
export class ClueStrip {
  readonly element: HTMLElement;
  private readonly tiles = element('span', 'today-tiles');
  private readonly heading = element('b', '');
  private readonly clue = element('p', '');
  private readonly arrow = element('span', 'today-arrow');
  private readonly metres = element('span', '');
  private readonly guide = element('span', 'today-guide', { hidden: true }, this.arrow, this.metres);
  private readonly way: HTMLButtonElement;
  private readonly card: HTMLButtonElement;
  private readonly stop: HTMLButtonElement;
  private readonly fold: HTMLButtonElement;
  private said = '';

  constructor({ onWay, onCard, onStop }: Presses) {
    const button = (textContent: string, onclick: () => void): HTMLButtonElement => element('button', 'today-text', { type: 'button', textContent, onclick });
    this.way = button('Show me the way', onWay);
    this.card = element('button', 'today-see', { type: 'button', textContent: 'See your card', onclick: onCard });
    this.stop = button('Stop', onStop);
    this.stop.title = 'Put this ride away for now';
    this.fold = element('button', 'today-fold', { type: 'button', onclick: () => this.folded(!this.element.classList.contains('today-folded')) }, icon('up'));
    const words = element('div', 'today-words', {}, this.heading, this.clue);
    words.setAttribute('role', 'status');
    this.arrow.innerHTML = ARROW;
    this.element = element(
      'section', 'today-strip', { hidden: true },
      this.tiles, words, this.guide, element('div', 'today-row', {}, this.way, this.card, this.stop), this.fold,
    );
    this.element.setAttribute('aria-label', 'Ride of the day');
    this.folded(false);
  }

  private folded(on: boolean): void {
    this.element.classList.toggle('today-folded', on);
    this.fold.setAttribute('aria-label', on ? 'Show the clue' : 'Fold the clue away');
    this.fold.ariaExpanded = String(!on);
  }

  show(districts: readonly District[], found: number, clue: string | null): void {
    this.tiles.replaceChildren(pips(districts, found));
    const over = clue === null;
    this.heading.textContent = over ? 'All three found' : `Clue ${found + 1} of ${districts.length}`;
    this.clue.textContent = clue ?? 'That was the ride of the day. A new one is here every day.';
    this.card.hidden = !over;
    this.way.hidden = over;
    this.stop.textContent = over ? 'Close' : 'Stop';
    if (over) this.showWay(false);
    this.folded(false);
    this.element.hidden = false;
  }

  hide(): void {
    this.element.hidden = true;
  }

  showWay(on: boolean): void {
    this.guide.hidden = !on;
    this.way.textContent = on ? 'Hide the way' : 'Show me the way';
    this.said = '';
  }

  /** `turn` is in degrees, clockwise from straight ahead. */
  point(metres: number, turn: number): void {
    this.arrow.style.rotate = `${turn}deg`;
    const text = inWords(metres, turn);
    if (text !== this.said) this.metres.textContent = this.said = text;
  }
}
