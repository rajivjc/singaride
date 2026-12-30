import { element, icon } from '../screens/element.ts';
import type { Level } from './heat.ts';

const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 19.5 20 12 16 4.5 20Z" fill="currentColor"/></svg>';

/** The picture that is being looked for, small and at the top. A tap opens it, and the cross ends the search. */
export class Chip {
  readonly element: HTMLElement;
  private readonly picture = element('img', '', { alt: '' });
  private readonly word = element('b', '');
  private readonly trend = element('em', '');
  private readonly arrow = element('i', 'spot-arrow');
  private readonly metres = element('span', '');
  private readonly way = element('span', 'spot-way', { hidden: true }, this.arrow, this.metres);
  /** Only what is new, or a screen reader would never stop. */
  private readonly said = element('span', 'spot-said');

  constructor(onTap: () => void, onStop: () => void) {
    this.arrow.innerHTML = ARROW;
    this.said.setAttribute('role', 'status');
    const look = element(
      'button', 'spot-look', { type: 'button', title: 'Look at the picture', onclick: () => {
        look.blur();
        onTap();
      } },
      this.picture, element('span', 'spot-heat', {}, element('small', '', { textContent: 'Find this spot' }), element('span', '', {}, this.word, this.trend), this.way),
    );
    look.setAttribute('aria-label', 'Look at the picture');
    const leave = element('button', 'spot-leave', { type: 'button', title: 'Stop looking', onclick: onStop }, icon('close'));
    leave.setAttribute('aria-label', 'Stop looking');
    this.element = element('div', 'spot-chip', { hidden: true }, look, leave, this.said);
  }

  show(url: string): void {
    this.picture.src = url;
    this.trend.textContent = '';
    this.way.hidden = true;
    this.element.hidden = false;
  }

  hide(): void {
    this.element.hidden = true;
    this.picture.removeAttribute('src');
  }

  heat({ name, colour }: Level): void {
    if (this.word.textContent === name) return;
    this.word.textContent = this.said.textContent = name;
    this.element.style.setProperty('--spot-heat', colour);
  }

  /** What has just changed, or nothing. */
  change(trend: -1 | 0 | 1): void {
    this.trend.textContent = trend > 0 ? '▲ warmer' : trend < 0 ? '▼ colder' : '';
    this.trend.className = trend > 0 ? 'spot-warmer' : 'spot-colder';
  }

  /** `turn` in degrees clockwise from where one looks. */
  point(turn: number, metres: string): void {
    this.way.hidden = false;
    this.arrow.style.rotate = `${turn}deg`;
    if (this.metres.textContent !== metres) this.metres.textContent = metres;
  }
}
