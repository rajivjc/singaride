import type { AppContext } from '../../core/module.ts';
import { createGiver } from '../ride/give.ts';
import { createDialog } from '../screens/dialog.ts';
import { element, icon } from '../screens/element.ts';

const touch = matchMedia('(pointer: coarse)').matches;

/** What is on the screen while the replay is filmed. Everything else hides. */
export class FilmingSign {
  private readonly words = element('span', '');
  readonly element: HTMLElement;

  constructor(cancel: () => void) {
    const out = element('button', '', { type: 'button', title: 'Stop the replay', onclick: cancel }, icon('close'));
    out.setAttribute('aria-label', 'Stop the replay');
    this.element = element('div', 'swing-take', { hidden: true }, element('i', ''), this.words, out);
    this.words.setAttribute('role', 'status');
  }

  /** `left` is null until it rolls. */
  show(left: number | null): void {
    const words = left === null ? 'Getting the replay ready…' : `Filming your best swing: ${Math.ceil(left)}`;
    if (this.words.textContent !== words) this.words.textContent = words;
    this.element.classList.toggle('swing-rolls', left !== null);
    this.element.hidden = false;
    document.body.classList.add('swing-filming');
  }

  hide(): void {
    this.element.hidden = true;
    document.body.classList.remove('swing-filming');
  }
}

/** The finished clip, to be seen, kept and sent. */
export class ClipWindow {
  private readonly body = element('div', 'swing-result swing-clip');
  private readonly window: ReturnType<typeof createDialog>;
  private url: string | null = null;
  private closed: () => void = () => {};

  constructor(app: AppContext) {
    this.window = createDialog(app, 'swing-over', 'Your best swing', this.body);
    let release: (() => void) | null = null;
    // Nobody falls down meanwhile.
    new MutationObserver(() => {
      if (this.window.dialog.open) release ??= app.holdStill();
      else {
        release?.();
        release = null;
      }
    }).observe(this.window.dialog, { attributes: true, attributeFilter: ['open'] });
    this.window.dialog.addEventListener('close', () => {
      this.body.replaceChildren();
      if (this.url) URL.revokeObjectURL(this.url);
      this.url = null;
      this.closed();
    });
  }

  get open(): boolean {
    return this.window.dialog.open;
  }

  /** `closed` is called once it is put away. */
  show(file: File | null, closed: () => void): void {
    this.closed = closed;
    const back = element('button', 'screens-quiet', { type: 'button', textContent: 'Back', onclick: () => this.window.dialog.close() });
    if (file) {
      this.url = URL.createObjectURL(file);
      const video = element('video', '', { src: this.url, controls: true, loop: true, autoplay: true, muted: true, playsInline: true });
      const giver = createGiver(touch);
      giver.show(file);
      if (!giver.button.hidden) giver.button.textContent = touch ? 'Save or share' : 'Save the clip';
      else giver.note.textContent = 'Touch and hold the clip to keep it or send it.';
      this.body.replaceChildren(video, giver.button, giver.note, back);
    } else this.body.replaceChildren(element('p', '', { textContent: 'The clip didn’t work out this time. Your browser may not be able to make one.' }), back);
    this.window.open();
  }
}
