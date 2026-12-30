import type { AppContext } from '../../core/module.ts';
import { element, icon } from '../screens/element.ts';

/** Seconds of standing still after which everything comes back. */
const CALM = 0.8;

/** What is going on, for how much of the screen may be covered. */
export interface Scene {
  /** Off the ground and out of the water. */
  flies: boolean;
  still: boolean;
  /** There is a swing worth a clip, and no mission on. */
  clip: boolean;
}

/** Keeps the view free while the otter moves. The buttons at the top are the ride's: see modules/play. */
export class Hud {
  private readonly film: HTMLButtonElement;
  private stood = 0;

  /** `film` films the best swing so far. */
  constructor(app: AppContext, film: () => void) {
    const play = icon('minus');
    play.querySelector('path')!.setAttribute('d', 'M4 6.5h11v11H4zM15 10.5l5.5-3v9l-5.5-3');
    this.film = element('button', 'screens-round swing-film', { type: 'button', title: 'Save my best swing as a clip', hidden: true, onclick: film }, play);
    this.film.setAttribute('aria-label', 'Save my best swing as a clip');
    // The computer has no menu.
    const menu = document.body.classList.contains('screens-touch') ? document.querySelector('.play-more') : document.querySelector('.screens-buttons');
    (menu ?? app.slot('top-right')).prepend(this.film);
  }

  update(dt: number, { flies, still, clip }: Scene): void {
    this.stood = still ? this.stood + dt : 0;
    const { classList } = document.body;
    classList.toggle('swing-calm', this.stood > CALM);
    classList.toggle('swing-flies', flies);
    this.film.hidden = !clip;
  }

  rest(): void {
    this.stood = 0;
    this.film.hidden = true;
    document.body.classList.remove('swing-calm', 'swing-flies');
  }
}
