import { loading, percent } from '../../core/loading.ts';
import { element, icon } from '../screens/element.ts';

/** What someone sees who opened a friend's link, from the first moment on: the city stays hidden, as it would give the answer away. */
export class Invite {
  readonly element: HTMLElement;
  private readonly frame = element('div', 'spot-coming', {}, icon('camera'));
  private readonly status = element('p', 'spot-status');
  private readonly bike = element('button', 'screens-go', { type: 'button', textContent: 'Go by bike', disabled: true });
  private readonly otter = element('button', 'screens-go swing-way', { type: 'button', textContent: 'Go as the otter', disabled: true });
  private readonly stopWatching: () => void;

  /** `own` for a picture of ours, and not a friend's. */
  constructor(own: boolean) {
    this.status.setAttribute('role', 'status');
    this.element = element(
      'section', 'spot-invite', {},
      element('div', 'spot-card', {},
        element('h1', 'screens-sign', { textContent: 'Find this spot' }),
        element('p', '', { textContent: own ? 'Somewhere in Singapore. Can you get to where this picture was taken?' : 'A friend picked a corner of Singapore for you. Can you get to where this picture was taken?' }),
        this.frame, this.status,
        element('div', 'spot-row', {}, this.bike, this.otter)),
    );
    this.element.setAttribute('aria-label', 'Find this spot');
    this.stopWatching = loading.watch((share) => {
      this.status.textContent = `Getting the picture ready, ${percent(Math.min(share, 0.99))}`;
    });
  }

  picture(url: string): void {
    this.frame.replaceChildren(element('img', 'spot-large', { src: url, alt: 'The spot to look for' }));
  }

  ready(go: (as: 'bike' | 'otter') => void): void {
    this.stopWatching();
    this.status.textContent = 'You start a few streets away. You can change between bike and otter at any time.';
    this.bike.onclick = () => go('bike');
    this.otter.onclick = () => go('otter');
    this.bike.disabled = this.otter.disabled = false;
  }

  failed(home: () => void, words = 'That corner can’t be shown. The link may be incomplete.'): void {
    this.stopWatching();
    this.status.textContent = words;
    this.otter.hidden = true;
    this.bike.textContent = 'Ride anyway';
    this.bike.disabled = false;
    this.bike.onclick = home;
  }

  leave(): void {
    this.element.remove();
  }
}
