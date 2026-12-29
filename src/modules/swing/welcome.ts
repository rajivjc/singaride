import { loading, percent } from '../../core/loading.ts';
import { element } from '../screens/element.ts';
import { RUNS, worded, type Dare } from './runs.ts';
import picture from './otter.jpg';
import './style.css';

/** The card in front of the ride, while the city loads. How to play is shown on the way. */
export class Welcome {
  readonly element: HTMLElement;
  private readonly button: HTMLButtonElement;
  private readonly stopWatching: () => void;
  private ready = false;

  constructor(dare: Dare | null, onStart: () => void) {
    this.button = element('button', 'screens-go', { type: 'button', ariaDisabled: 'true' });
    this.button.onclick = () => {
      if (!this.ready) return;
      this.leave();
      onStart();
    };
    this.element = element(
      'section', 'swing-welcome', {},
      element(
        'div', 'swing-card', {},
        element('img', '', { src: picture, alt: 'An otter with a towel for a cape swings down Shenton Way on a pink string' }),
        element('h1', 'screens-sign', { textContent: dare ? 'Can you beat this?' : 'Swing around Singapore' }),
        element('p', '', { textContent: dare
          ? `A friend dares you: ${dare.run.title}.${dare.beat === null ? '' : ` To beat: ${worded(dare.run, dare.beat)}.`}${dare.trail ? ' Their otter flies along.' : ''}`
          : `You are an otter with a ball of string. Race the bus, chase a thief, and show off on the way. ${RUNS.length} missions are waiting.` }),
        this.button,
        element('p', 'swing-small', { textContent: 'The first minute shows you how.' }),
      ),
    );
    this.element.setAttribute('aria-label', 'Swing around Singapore');
    this.stopWatching = loading.watch((share) => {
      if (!this.ready) this.button.textContent = `Loading ${percent(share)}`;
    });
  }

  /** The city is there, so the button works. */
  setReady(): void {
    if (this.ready) return;
    this.ready = true;
    this.stopWatching();
    this.button.ariaDisabled = null;
    this.button.textContent = 'Start swinging';
    this.button.focus({ preventScroll: true });
  }

  private leave(): void {
    this.button.blur();
    this.element.classList.add('swing-leaving');
    this.element.inert = true;
    setTimeout(() => this.element.remove(), 500);
  }
}
