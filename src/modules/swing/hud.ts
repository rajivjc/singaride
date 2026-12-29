import type { AppContext } from '../../core/module.ts';
import { element, icon } from '../screens/element.ts';

/** Seconds of standing still after which everything comes back. */
const CALM = 0.8;

export interface HudOn {
  missions: () => void;
  bike: () => void;
  giveUp: () => void;
  /** Films the best swing so far. */
  film: () => void;
}

/** What is going on, for how much of the screen may be covered. */
export interface Scene {
  /** Off the ground and out of the water. */
  flies: boolean;
  still: boolean;
  /** Hasn't done a mission yet. */
  fresh: boolean;
  /** One is on. */
  runs: boolean;
  /** The first minute is showing how. */
  learns: boolean;
  /** There is a swing worth a clip. */
  clip: boolean;
}

const lines = (): SVGSVGElement => {
  const svg = icon('minus');
  svg.querySelector('path')!.setAttribute('d', 'M4.5 7h15M4.5 12h15M4.5 17h15');
  return svg;
};

/**
 * Keeps the view free. While the otter moves there is one line at the top, and on a phone the round
 * buttons of the ride wait behind a single one. The rest stays at the edges.
 */
export class Hud {
  /** Below the menu, while the large button is away. */
  readonly star: HTMLButtonElement;
  open = false;
  private readonly app: AppContext;
  private readonly menu: HTMLButtonElement;
  private readonly giveUp: HTMLButtonElement;
  private readonly film: HTMLButtonElement;
  private stood = 0;
  private release: (() => void) | null = null;

  constructor(app: AppContext, star: SVGSVGElement, on: HudOn) {
    this.app = app;
    this.star = element('button', 'screens-round swing-star', { type: 'button', title: 'Missions', onclick: on.missions }, star, element('span', '', { textContent: 'Missions' }));
    this.star.setAttribute('aria-label', 'Missions');
    this.menu = element('button', 'screens-round swing-menu', { type: 'button', title: 'Menu', onclick: () => this.show(!this.open) }, lines());
    this.menu.setAttribute('aria-label', 'Menu');
    const entry = (label: string, picture: Node, act: () => void): HTMLButtonElement => {
      const button = element('button', 'screens-round', { type: 'button', onclick: act }, picture);
      button.setAttribute('aria-label', label);
      return button;
    };
    this.giveUp = entry('Give up this mission', icon('close'), on.giveUp);
    const play = icon('minus');
    play.querySelector('path')!.setAttribute('d', 'M4 6.5h11v11H4zM15 10.5l5.5-3v9l-5.5-3');
    this.film = entry('Save my best swing as a clip', play, on.film);
    const more = element(
      'div', 'swing-more', {}, entry('Get on the bike', icon('bike'), on.bike), this.giveUp, this.film,
      entry('Credits', icon('link'), () => document.querySelector<HTMLElement>('#credits-open')?.click()),
    );
    app.slot('top-right').append(more, element('div', 'swing-corner', {}, this.star, this.menu));
    // Light and sound can be tried out. Anything else leads away from the menu, and so does a tap beside it.
    addEventListener('click', (e) => {
      if (!this.open || !(e.target instanceof Element) || this.menu.contains(e.target)) return;
      const chosen = e.target.closest('.screens-buttons, .swing-more');
      if (!chosen || (e.target.closest('button') && !e.target.closest('.screens-sound, [aria-label^="Time of day"]'))) this.show(false);
    }, { capture: true });
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape') this.show(false);
    });
  }

  show(on: boolean): void {
    if (on === this.open) return;
    this.open = on;
    document.body.classList.toggle('swing-menu-open', on);
    this.menu.setAttribute('aria-expanded', String(on));
    this.menu.replaceChildren(on ? icon('close') : lines());
    // Nobody falls down while looking for something.
    if (on) this.release = this.app.holdStill();
    else {
      this.release?.();
      this.release = null;
    }
  }

  /** Whether the large button for the missions has room now. */
  update(dt: number, { flies, still, fresh, runs, learns, clip }: Scene): boolean {
    this.stood = still ? this.stood + dt : 0;
    const calm = this.stood > CALM;
    const { classList } = document.body;
    classList.toggle('swing-calm', calm);
    classList.toggle('swing-flies', flies);
    this.giveUp.hidden = !runs;
    this.film.hidden = !clip || runs;
    // In the middle only for whoever doesn't know it yet.
    const large = !runs && fresh && !flies;
    this.star.hidden = runs || large || learns;
    return large;
  }

  rest(): void {
    this.show(false);
    this.stood = 0;
    document.body.classList.remove('swing-calm', 'swing-flies');
  }
}
