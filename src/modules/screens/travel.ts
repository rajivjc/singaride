import { percent } from '../../core/loading.ts';
import { element, icon } from './element.ts';

/** Milliseconds until it helps to show that something is happening, and until to offer a way out. */
const SOON = 700;
const LONG = 15_000;

export interface WayOut {
  label: string;
  take(): void;
}

/** Covers the view while the rider is moved, with the name of where they are going. */
export class TravelCover {
  readonly element = element('div', 'screens-travel', { hidden: true });
  private readonly sign = element('p', 'screens-sign screens-brown');
  private readonly bike = element('span', 'screens-travel-bike', {}, icon('bike'));
  private readonly words = element('p', 'screens-travel-words');
  private readonly out = element('button', 'screens-quiet', { type: 'button' });
  private timer = 0;

  constructor() {
    this.words.setAttribute('role', 'status');
    this.element.append(element('div', 'screens-travel-panel', {}, this.sign, this.bike, this.words, this.out));
  }

  /** `share` says how much has loaded, from 0 to 1. `wayOut` is offered if it takes long. */
  show(name: string, share: () => number, wayOut: WayOut): void {
    this.sign.textContent = name;
    this.out.textContent = wayOut.label;
    this.out.onclick = () => wayOut.take();
    this.element.hidden = false;
    this.element.classList.remove('screens-leaving');
    const since = performance.now();
    let most = 0;
    const tell = (): void => {
      const waited = performance.now() - since;
      most = Math.max(most, share());
      this.words.textContent = `Loading the streets, ${percent(Math.min(most, 0.99))}${waited > LONG ? '. This is taking a while' : ''}`;
      this.bike.hidden = this.words.hidden = waited < SOON;
      this.out.hidden = waited < LONG;
    };
    clearInterval(this.timer);
    this.timer = window.setInterval(tell, 250);
    tell();
  }

  hide(): void {
    clearInterval(this.timer);
    this.element.classList.add('screens-leaving');
    setTimeout(() => {
      if (this.element.classList.contains('screens-leaving')) this.element.hidden = true;
    }, 450);
  }
}
