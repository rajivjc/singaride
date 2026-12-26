import { element, icon, keyCap, type IconName } from '../screens/element.ts';
import { TIME_LABELS } from '../screens/times.ts';
import type { TimeOfDay } from '../../look/evening.ts';
import type { Push } from './rig.ts';
import type { Shape, Size } from './shapes.ts';
import type { PlaceName } from './sign.ts';

export interface OverlayActions {
  shoot(): void;
  leave(): void;
  link(): void;
  shape(): void;
  sign(): void;
  bike(): void;
  time(): void;
  look(dx: number, dy: number): void;
  zoom(times: number): void;
}

export interface Taken {
  url: string;
  /** What happened to it, or how to get it. */
  note: string;
  /** Null when it has been saved already. */
  save: (() => void) | null;
}

/** Pixels from the middle of the pad for full speed. */
const PAD = 44;
const WHEEL = 0.0016;
const COPY = 'Copy link';
/** Milliseconds for which the buttons say how the copying went. */
const COPIED = 3000;

function control(name: IconName, label: string, key: string, onclick: () => void): HTMLButtonElement {
  const button = element('button', 'screens-round', { type: 'button', title: key ? `${label} (${key})` : label, onclick }, icon(name));
  button.setAttribute('aria-label', label);
  return button;
}

const held = (button: HTMLElement, set: (down: boolean) => void): void => {
  button.addEventListener('pointerdown', (e) => {
    button.setPointerCapture(e.pointerId);
    set(true);
  });
  for (const type of ['pointerup', 'pointercancel'] as const) button.addEventListener(type, () => set(false));
  button.addEventListener('contextmenu', (e) => e.preventDefault());
};

/** Everything on the screen in photo mode. */
export class Overlay {
  readonly element: HTMLElement;
  /** Where the thumbs are pushing. The keys are read elsewhere. */
  readonly push: Push = { right: 0, up: 0, forward: 0, fast: false };
  private readonly frame = element('div', 'photo-frame');
  private readonly plate = element('p', 'photo-sign');
  private readonly flash = element('div', 'photo-flash');
  private readonly card = element('div', 'photo-card', { hidden: true });
  private readonly large = element('div', 'photo-large', { hidden: true });
  /** The card is only there to look at. */
  private saved = false;
  private readonly hint: HTMLElement;
  private readonly shapeButton: HTMLButtonElement;
  private readonly signButton: HTMLButtonElement;
  private readonly bikeButton: HTMLButtonElement;
  private readonly timeButton: HTMLButtonElement;
  private readonly linkButton: HTMLButtonElement;
  private copiedTimer = 0;
  private readonly shutter: HTMLButtonElement;
  private readonly leaveButton: HTMLButtonElement;
  private readonly actions: OverlayActions;

  private readonly touch: boolean;

  constructor(actions: OverlayActions, touch: boolean) {
    this.actions = actions;
    this.touch = touch;
    const catcher = element('div', 'photo-catcher');
    this.listen(catcher);
    this.flash.addEventListener('animationend', () => this.flash.classList.remove('photo-now'));
    this.shapeButton = control('shape', 'Shape of the picture', 'F', actions.shape);
    this.signButton = control('plate', 'Street sign in the picture', 'G', actions.sign);
    this.bikeButton = control('bike', 'Bike in the picture', 'X', actions.bike);
    this.timeButton = control('sun', 'Time of day', 'T', actions.time);
    this.linkButton = control('link', 'Copy a link to this view', 'L', actions.link);
    this.shutter = element('button', 'photo-shutter', { type: 'button', title: 'Take the picture (Space)', onclick: actions.shoot });
    this.shutter.setAttribute('aria-label', 'Take the picture');
    this.leaveButton = element('button', 'photo-leave', { type: 'button', title: 'Back to the ride (Esc)', onclick: actions.leave }, icon('bike'), element('span', ''));
    const kbd = (textContent: string) => element('kbd', '', { textContent });
    this.hint = touch
      ? element('p', 'photo-hint', { textContent: 'Drag to look around and pinch to zoom. The circle moves the camera.' })
      : element('p', 'photo-hint', {}, 'Drag to look ', keyCap('KeyW'), keyCap('KeyA'), keyCap('KeyS'), keyCap('KeyD'), ' move ', keyCap('KeyQ'), keyCap('KeyE'), ' down and up ', kbd('Scroll'), ' zoom ', kbd('Space'), ' take it');
    const bar = element(
      'div', 'photo-bar', {},
      this.shapeButton, this.signButton, this.bikeButton,
      this.shutter,
      this.timeButton, this.linkButton,
      // Keeps the shutter in the middle.
      element('i', ''),
    );
    this.element = element(
      'section', 'photo', { hidden: true },
      catcher, element('div', 'photo-window', {}, this.frame), this.flash,
      touch ? this.thumbs() : null,
      this.hint, this.leaveButton, bar, this.card, this.large,
    );
    // A button keeps the focus after a click, and Space would then press it again instead of taking the picture.
    this.element.addEventListener('click', (e) => {
      if (e.detail > 0) (e.target as Element).closest('button')?.blur();
    });
    this.element.classList.toggle('photo-touch', touch);
    this.element.setAttribute('aria-label', 'Photo mode');
    this.frame.append(this.plate);
  }

  open(leaveLabel: string): void {
    this.leaveButton.querySelector('span')!.textContent = leaveLabel;
    this.element.hidden = false;
    this.hint.classList.remove('photo-gone');
    Object.assign(this.push, { right: 0, up: 0, forward: 0 });
  }

  close(): void {
    this.element.hidden = true;
    this.dismiss();
  }

  /** They are on the move: they know how it works, and are done with a picture that is saved. */
  moving(): void {
    this.hint.classList.add('photo-gone');
    if (this.saved) this.dismiss();
  }

  showShape({ name }: Shape, { width, height }: Size): void {
    this.frame.style.width = `${width}px`;
    this.frame.style.height = `${height}px`;
    this.frame.style.setProperty('--photo-unit', `${Math.min(width, height) / 100}px`);
    this.shapeButton.dataset.name = name;
    this.shapeButton.setAttribute('aria-label', `Shape of the picture: ${name}`);
  }

  showSign(place: PlaceName | null, wanted: boolean): void {
    this.plate.hidden = !place || !wanted;
    this.plate.textContent = place?.name ?? '';
    this.plate.classList.toggle('photo-special', place?.special ?? false);
    this.signButton.setAttribute('aria-pressed', String(wanted));
    this.signButton.disabled = !place;
  }

  showBike(shown: boolean): void {
    this.bikeButton.setAttribute('aria-pressed', String(shown));
  }

  /** Says it on the buttons themselves, because that is where people look. */
  showCopied(done: boolean): void {
    const show = (words: string | null): void => {
      const mark = words && done ? icon('check') : null;
      this.linkButton.replaceChildren(mark ?? icon('link'));
      if (words) this.linkButton.dataset.name = words;
      else delete this.linkButton.dataset.name;
      const button = this.card.querySelector('.photo-copy');
      button?.replaceChildren(...(words && done ? [icon('check')] : []), words ?? COPY);
      button?.classList.toggle('photo-done', words !== null && done);
    };
    show(done ? 'Copied' : 'Not copied');
    clearTimeout(this.copiedTimer);
    this.copiedTimer = window.setTimeout(() => show(null), COPIED);
  }

  showTime(time: TimeOfDay): void {
    const { name, icon: picture } = TIME_LABELS[time];
    this.timeButton.replaceChildren(icon(picture));
    this.timeButton.setAttribute('aria-label', `Time of day: ${name}`);
  }

  busy(on: boolean): void {
    this.shutter.disabled = on;
    if (on) this.flash.classList.add('photo-now');
  }

  showTaken({ url, note, save }: Taken): void {
    const picture = element('img', '', { src: url, alt: 'The picture you took', onclick: () => this.enlarge() });
    const close = control('close', 'Close', '', () => this.dismiss());
    this.card.replaceChildren(
      picture,
      element('div', 'photo-card-side', {},
        element('p', '', { textContent: note }),
        element('div', 'photo-card-buttons', {},
          save && element('button', 'photo-save', { type: 'button', textContent: 'Save picture', onclick: save }),
          element('button', 'screens-quiet photo-copy', { type: 'button', textContent: COPY, onclick: this.actions.link }))),
      close,
    );
    this.saved = save === null;
    this.card.hidden = false;
  }

  /** Fills the screen with the picture, so that a finger held on it brings up the phone's own menu. */
  enlarge(): void {
    const src = this.card.querySelector('img')?.src;
    if (!src) return;
    const back = element('button', 'photo-leave', { type: 'button', textContent: 'Done', onclick: () => {
      this.large.hidden = true;
      this.large.replaceChildren();
    } });
    this.large.replaceChildren(
      element('p', '', { textContent: this.touch ? 'Touch and hold the picture to keep it or send it.' : 'The picture you took' }),
      element('img', '', { src, alt: 'The picture you took' }),
      back,
    );
    this.large.hidden = false;
  }

  dismiss(): void {
    for (const part of [this.card, this.large]) {
      part.hidden = true;
      part.replaceChildren();
    }
  }

  /** One finger or the mouse looks around, two fingers zoom. */
  private listen(catcher: HTMLElement): void {
    const fingers = new Map<number, { x: number; y: number }>();
    const spread = (): number => {
      const [a, b] = [...fingers.values()];
      return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
    };
    catcher.addEventListener('pointerdown', (e) => {
      if (fingers.size === 2) return;
      catcher.setPointerCapture(e.pointerId);
      fingers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });
    catcher.addEventListener('pointermove', (e) => {
      const finger = fingers.get(e.pointerId);
      if (!finger) return;
      const before = spread();
      const [dx, dy] = [e.clientX - finger.x, e.clientY - finger.y];
      Object.assign(finger, { x: e.clientX, y: e.clientY });
      // What is in the picture follows the hand, as it does while riding.
      if (fingers.size === 1) this.actions.look(-dx, -dy);
      else if (before > 0) this.actions.zoom(spread() / before);
    });
    for (const type of ['pointerup', 'pointercancel'] as const) catcher.addEventListener(type, (e) => fingers.delete(e.pointerId));
    catcher.addEventListener('wheel', (e) => {
      e.preventDefault();
      // A pinch on a trackpad arrives as small steps with Ctrl held. Some mice count in lines.
      const step = e.deltaY * (e.deltaMode === 1 ? 30 : 1) * (e.ctrlKey ? 6 : 1);
      this.actions.zoom(Math.exp(-Math.max(-120, Math.min(120, step)) * WHEEL));
    }, { passive: false });
  }

  private thumbs(): HTMLElement {
    const knob = element('i', '');
    const pad = element('div', 'photo-pad', {}, knob);
    pad.setAttribute('aria-label', 'Move the camera');
    const follow = (e: PointerEvent): void => {
      const { left, top, width, height } = pad.getBoundingClientRect();
      const [dx, dy] = [e.clientX - left - width / 2, e.clientY - top - height / 2];
      const far = Math.max(PAD, Math.hypot(dx, dy));
      this.push.right = dx / far;
      this.push.forward = -dy / far;
      // Pushing well past the pad goes faster, as it does on the bike.
      this.push.fast = far > PAD * 2;
      knob.style.translate = `${(dx / far) * PAD}px ${(dy / far) * PAD}px`;
    };
    held(pad, (down) => {
      if (down) return;
      Object.assign(this.push, { right: 0, forward: 0, fast: false });
      knob.style.translate = '';
    });
    pad.addEventListener('pointerdown', follow);
    pad.addEventListener('pointermove', (e) => {
      if (pad.hasPointerCapture(e.pointerId)) follow(e);
    });
    const [up, down] = [control('up', 'Move up', '', () => {}), control('down', 'Move down', '', () => {})];
    held(up, (on) => void (this.push.up = on ? 1 : 0));
    held(down, (on) => void (this.push.up = on ? -1 : 0));
    return element('div', 'photo-thumbs', {}, pad, element('div', 'photo-lift', {}, up, down));
  }
}
