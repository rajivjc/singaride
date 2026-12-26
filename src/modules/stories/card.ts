import { element, icon } from '../screens/element.ts';
import type { Next } from './again.ts';
import { DISTRICTS, type Story } from './list.ts';
import { tilePicture } from './picture.ts';

/** Seconds a card stays: time to notice it, and then to read at an easy pace while riding. */
export const readingTime = (text: string): number => 4 + text.split(/\s+/).length * 0.42;

/** The story just found, on a small card at the edge of the screen. */
export class StoryCard {
  readonly element: HTMLElement;
  private readonly tile = element('span', 'stories-tile');
  private readonly title = element('h3', 'screens-sign screens-brown');
  private readonly text = element('p', '');
  private readonly more: HTMLButtonElement;
  private readonly next = element('button', 'stories-next', { type: 'button', hidden: true });
  private left = 0;
  /** After a tap a phone goes on as if a pointer were there, and the card would never leave. */
  private readonly pointer = matchMedia('(hover: hover)').matches;

  constructor(onMore: () => void) {
    this.more = element('button', 'stories-more', { type: 'button', onclick: onMore });
    const close = element('button', 'stories-close', { type: 'button', onclick: () => this.hide() }, icon('close'));
    close.setAttribute('aria-label', 'Close the story');
    this.element = element(
      'section', 'stories-card', { hidden: true },
      this.tile, element('div', 'stories-words', {}, this.title, this.text, this.next, this.more), close,
    );
    this.element.setAttribute('role', 'status');
  }

  show(story: Story, count: number, of: number): void {
    tilePicture(this.tile, story.district);
    this.title.textContent = story.title;
    this.text.textContent = story.text;
    this.more.replaceChildren(element('span', '', { textContent: DISTRICTS[story.district] }), element('span', '', { textContent: `${count} of ${of} found` }));
    this.next.hidden = true;
    this.left = readingTime(story.text);
    this.element.hidden = false;
    this.element.classList.remove('stories-leaving');
    // Starts the arrival again, when one story follows close on another.
    for (const animation of this.element.getAnimations()) {
      animation.cancel();
      animation.play();
    }
  }

  /** A button on the card that is showing, for what comes after this story. */
  offer({ words, onclick }: Next): void {
    this.next.textContent = words;
    this.next.onclick = () => {
      this.hide();
      onclick();
    };
    this.next.hidden = false;
  }

  hide(): void {
    this.left = 0;
    this.element.hidden = true;
  }

  /** Counts down only while the ride goes on, and not under the pointer. */
  update(dt: number): void {
    if (this.left <= 0 || (this.pointer && this.element.matches(':hover, :focus-within'))) return;
    this.left -= dt;
    if (this.left <= 0) this.element.classList.add('stories-leaving');
  }
}
