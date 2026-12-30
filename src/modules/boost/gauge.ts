import { element } from '../screens/element.ts';
import { LASTS } from './boost.ts';

/** Seconds between two numbers. Faster than that nobody could read them. */
const EVERY = 0.15;
/** Seconds that it stays after a boost, for whoever only sees it then. */
const STAYS = 1.5;

/** How fast one is, and below it how much of the boost is left. Under the small map, out of the way of both thumbs. */
export class Gauge {
  private readonly number = element('b', '');
  private readonly rest = element('i', '');
  readonly element = element('div', 'boost-gauge', { hidden: true }, this.number, element('small', '', { textContent: 'km/h' }), element('span', '', {}, this.rest));
  private wait = 0;
  private stays = 0;

  constructor() {
    // The numbers change all the time, and nobody wants them read out.
    this.element.setAttribute('aria-hidden', 'true');
  }

  /** The otter has it all the time. The bike has a speedometer of its own, so it only comes with a boost. */
  update(dt: number, speed: number, left: number, always: boolean): void {
    this.stays = left > 0 ? STAYS : this.stays - dt;
    const { element: box, number, rest } = this;
    box.hidden = !always && this.stays <= 0;
    if (box.hidden) return;
    box.classList.toggle('boost-on', left > 0);
    rest.style.transform = `scaleX(${Math.min(1, left / LASTS).toFixed(3)})`;
    if ((this.wait -= dt) > 0) return;
    this.wait = EVERY;
    const words = String(Math.round(Math.abs(speed) * 3.6));
    if (number.textContent !== words) number.textContent = words;
  }

  hide(): void {
    this.element.hidden = true;
  }
}
