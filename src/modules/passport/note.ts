import { element } from '../screens/element.ts';
import { tilePicture } from '../stories/picture.ts';
import { AREAS, type Area } from '../stories/list.ts';
import type { Passport } from './passport.ts';
import { stampsOn, type StampPlace } from './places.ts';
import { paintStamp } from './stamp.ts';

/** Seconds a note stays. */
const STAYS = 5;
const LEAVES = 0.6;
/** Where a story's card and a note would lie on top of each other. */
const LOW = matchMedia('(max-height: 46rem) and (orientation: portrait) and (pointer: coarse), (max-height: 30rem) and (pointer: coarse)');

/** The round tile that stands for a finished page. */
export function badge(page: Area, earned: boolean): HTMLElement {
  const tile = element('i', earned ? 'passport-badge' : 'passport-badge passport-bare');
  if (earned) tilePicture(tile, page);
  return tile;
}

/** Says that there is a new stamp, one at a time, and goes away by itself. */
export class StampNote {
  readonly element: HTMLButtonElement;
  private readonly waiting: (() => void)[] = [];
  private left = 0;
  private readonly passport: Passport;

  constructor(passport: Passport, onOpen: () => void) {
    this.passport = passport;
    this.element = element('button', 'passport-note', { type: 'button', hidden: true, onclick: onOpen });
    this.element.setAttribute('aria-live', 'polite');
  }

  add(place: StampPlace, onShow: () => void): void {
    const { page, name } = place;
    this.waiting.push(() => {
      const picture = paintStamp(place, Math.round(76 * Math.min(devicePixelRatio, 3)));
      this.show(picture, name, `${AREAS[page]}: ${this.passport.countOn(page)} of ${stampsOn(page).length} stamps`);
      onShow();
    });
  }

  addBadge(page: Area): void {
    this.waiting.push(() => this.show(badge(page, true), `${AREAS[page]} badge`, 'You have every stamp on this page'));
  }

  private show(picture: HTMLElement, title: string, text: string): void {
    this.element.replaceChildren(picture, element('span', '', {}, element('b', '', { textContent: title }), element('small', '', { textContent: text })));
    this.element.classList.remove('passport-leaving');
    this.element.hidden = false;
    this.left = STAYS;
  }

  /** For when the notes are switched off, or the rider goes somewhere else. */
  clear(): void {
    this.waiting.length = 0;
    this.left = 0;
    this.element.hidden = true;
  }

  /** `busy` while something else is there to be read. */
  update(dt: number, busy: boolean): void {
    if (this.left > 0) {
      const waits = busy && LOW.matches;
      this.element.classList.toggle('passport-waiting', waits);
      if (waits) return;
      this.left -= dt;
      this.element.classList.toggle('passport-leaving', this.left < LEAVES);
      if (this.left <= 0) this.element.hidden = true;
      return;
    }
    if (!busy) this.waiting.shift()?.();
  }
}
