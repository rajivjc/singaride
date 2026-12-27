import { keyOf } from '../../core/keys.ts';
import { LOOK_SPEED } from './camera.ts';
import type { BikeInput } from './physics.ts';

export interface ControlActions {
  toggleView(): void;
  reset(): void;
  bell(): void;
  /** Look around: how far to the right and down, in pixels. */
  look(dx: number, dy: number): void;
  /** Look to the front again. */
  lookAhead(): void;
  /** Whether the bike stands still. */
  standing(): boolean;
}

const HELD_KEYS = {
  left: ['KeyA', 'ArrowLeft'],
  right: ['KeyD', 'ArrowRight'],
  pedal: ['KeyW', 'ArrowUp'],
  back: ['KeyS', 'ArrowDown'],
  brake: ['Space'],
  sprint: ['ShiftLeft', 'ShiftRight'],
} as const;
type HeldKey = keyof typeof HELD_KEYS;

const ALL_HELD: readonly string[] = Object.values(HELD_KEYS).flat();
/** How far the thumb travels for full steering or full speed. */
const STICK_RADIUS = 60;
const STICK_DEAD_ZONE = 0.15;
/** Pixels a finger moves before it is clear what it does. Less than this is a tap, if it is quick. */
const MEANT = 12;
const TAP = 350;
/**
 * Sent on the canvas when a finger that could have been the thumb stick looks around instead.
 * The drawing of the stick then goes away. `detail` is the pointer's id.
 */
export const LOOKS_INSTEAD = 'bike-looks-instead';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function deadZone(v: number): number {
  return Math.abs(v) < STICK_DEAD_ZONE
    ? 0
    : (Math.sign(v) * (Math.abs(v) - STICK_DEAD_ZONE)) / (1 - STICK_DEAD_ZONE);
}

/** Keys meant for something else on the page: a text field, an open dialog, a focused button. */
function isForPage(e: KeyboardEvent): boolean {
  if (document.querySelector('dialog[open]')) return true;
  if (!(e.target instanceof HTMLElement)) return false;
  if (e.target.isContentEditable || e.target.matches('input, textarea, select')) return true;
  return keyOf(e) === 'Space' && e.target.matches('button, a');
}

/**
 * Keyboard, mouse, touch and gamepad, merged into one `BikeInput`.
 * On touch screens the left half is a thumb stick and the right half looks around.
 * While the bike stands still, a finger that moves sideways looks around on the left as well.
 */
export class Controls {
  private readonly keys = new Set<string>();
  /** Pressed since the last frame. While pictures come slowly, a quick tap can start and end between two of them. */
  private readonly tapped = new Set<string>();
  private readonly abort = new AbortController();
  private stick: { id: number; x: number; y: number; dx: number; dy: number } | null = null;
  private looking: { id: number; x: number; y: number } | null = null;
  /** On the stick's side of a bike that stands still: steers or looks, depending on where it goes. */
  private undecided: { id: number; x: number; y: number } | null = null;
  private readonly taps = new Map<number, { x: number; y: number; at: number }>();
  private padButtons: boolean[] = [];

  private readonly actions: ControlActions;

  constructor(element: HTMLElement, actions: ControlActions) {
    this.actions = actions;
    const { signal } = this.abort;
    addEventListener('keydown', this.onKeyDown, { signal });
    addEventListener('keyup', (e) => this.keys.delete(keyOf(e)), { signal });
    addEventListener('blur', () => this.release(), { signal });
    element.addEventListener('pointerdown', this.onPointerDown, { signal });
    element.addEventListener('pointermove', this.onPointerMove, { signal });
    element.addEventListener('pointerup', this.onPointerEnd, { signal });
    element.addEventListener('pointercancel', this.onPointerEnd, { signal });
    element.style.touchAction = 'none';
  }

  /** Call once a frame. */
  read(): BikeInput {
    const input: BikeInput = {
      steer: Number(this.held('right')) - Number(this.held('left')),
      pedal: Number(this.held('pedal')),
      brake: Number(this.held('brake')),
      back: this.held('back'),
      sprint: this.held('sprint'),
    };
    if (this.stick) {
      const up = -this.stick.dy / STICK_RADIUS;
      input.steer += deadZone(clamp(this.stick.dx / STICK_RADIUS, -1, 1));
      input.pedal = Math.max(input.pedal, deadZone(clamp(up, 0, 1)));
      input.sprint ||= up > 1.6;
      input.back ||= up < -0.4;
    }
    this.tapped.clear();
    this.readGamepad(input);
    input.steer = clamp(input.steer, -1, 1);
    return input;
  }

  dispose(): void {
    this.abort.abort();
  }

  private held(key: HeldKey): boolean {
    return HELD_KEYS[key].some((code) => this.keys.has(code) || this.tapped.has(code));
  }

  private release(): void {
    this.keys.clear();
    this.tapped.clear();
    this.stick = null;
    this.looking = null;
    this.undecided = null;
    this.taps.clear();
  }

  private readonly onKeyDown = (e: KeyboardEvent): void => {
    if (e.ctrlKey || e.metaKey || e.altKey || isForPage(e)) return;
    const key = keyOf(e);
    if (ALL_HELD.includes(key)) {
      // Riding off leaves any clicked button, so that Space brakes again.
      if (e.target instanceof HTMLElement) e.target.blur();
      this.keys.add(key);
      if (!e.repeat) this.tapped.add(key);
      // Otherwise Space and the arrows scroll the page.
      e.preventDefault();
    }
    if (e.repeat) return;
    if (key === 'KeyC') this.actions.toggleView();
    // Backspace as well, because on a Colemak keyboard R is where S is on others.
    if (key === 'KeyR' || key === 'Backspace') this.actions.reset();
    if (key === 'KeyB') this.actions.bell();
  };

  private readonly onPointerDown = (e: PointerEvent): void => {
    const element = e.currentTarget as HTMLElement;
    const { left, width } = element.getBoundingClientRect();
    const onStickSide = e.pointerType === 'touch' && e.clientX - left < width / 2;
    if (onStickSide && !this.stick && !this.undecided && !this.looking && this.actions.standing()) {
      this.undecided = { id: e.pointerId, x: e.clientX, y: e.clientY };
    } else if (onStickSide && !this.stick && !this.undecided) {
      this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
    } else if (!onStickSide && !this.looking) {
      this.looking = { id: e.pointerId, x: e.clientX, y: e.clientY };
    } else {
      return;
    }
    this.taps.set(e.pointerId, { x: e.clientX, y: e.clientY, at: e.timeStamp });
    element.setPointerCapture(e.pointerId);
  };

  /** Up or down is for riding, and sideways for looking. */
  private decide(e: PointerEvent, start: { id: number; x: number; y: number }): void {
    const [dx, dy] = [e.clientX - start.x, e.clientY - start.y];
    if (Math.hypot(dx, dy) < MEANT) return;
    this.undecided = null;
    if (Math.abs(dx) > Math.abs(dy) * 1.2 && !this.looking) {
      this.looking = { id: start.id, x: e.clientX, y: e.clientY };
      e.currentTarget?.dispatchEvent(new CustomEvent(LOOKS_INSTEAD, { detail: start.id }));
    } else {
      this.stick = { ...start, dx, dy };
    }
  }

  private readonly onPointerMove = (e: PointerEvent): void => {
    const tap = this.taps.get(e.pointerId);
    if (tap && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) >= MEANT) this.taps.delete(e.pointerId);
    if (this.undecided?.id === e.pointerId) this.decide(e, this.undecided);
    if (this.stick?.id === e.pointerId) {
      this.stick.dx = e.clientX - this.stick.x;
      this.stick.dy = e.clientY - this.stick.y;
    } else if (this.looking?.id === e.pointerId) {
      // On a narrow phone, one sweep across the screen still turns the view half round.
      const { width } = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const gain = e.pointerType === 'touch' ? Math.max(1, Math.PI / LOOK_SPEED / width) : 1;
      // The city follows the hand, as on a map, so the eyes turn the other way. Photo mode does the same.
      this.actions.look((this.looking.x - e.clientX) * gain, (this.looking.y - e.clientY) * gain);
      this.looking.x = e.clientX;
      this.looking.y = e.clientY;
    }
  };

  private readonly onPointerEnd = (e: PointerEvent): void => {
    if (this.stick?.id === e.pointerId) this.stick = null;
    if (this.looking?.id === e.pointerId) this.looking = null;
    if (this.undecided?.id === e.pointerId) this.undecided = null;
    const tap = this.taps.get(e.pointerId);
    this.taps.delete(e.pointerId);
    if (tap && e.type === 'pointerup' && e.timeStamp - tap.at < TAP) this.actions.lookAhead();
  };

  /** Standard layout: left stick steers, triggers pedal and brake, A sprints. */
  private readGamepad(input: BikeInput): void {
    const pad = navigator.getGamepads?.().find((g) => g?.connected && g.mapping === 'standard');
    if (!pad) return;
    const button = (i: number) => pad.buttons[i]?.value ?? 0;
    input.steer += deadZone(pad.axes[0] ?? 0);
    input.pedal = Math.max(input.pedal, button(7));
    input.back ||= button(6) > 0.3;
    input.sprint ||= button(0) > 0.5;
    this.actions.look(deadZone(pad.axes[2] ?? 0) * 12, deadZone(pad.axes[3] ?? 0) * 8);
    const press = (i: number, action: () => void) => {
      const down = button(i) > 0.5;
      if (down && !this.padButtons[i]) action();
      this.padButtons[i] = down;
    };
    press(3, () => this.actions.toggleView());
    press(1, () => this.actions.reset());
    press(2, () => this.actions.bell());
  }
}
