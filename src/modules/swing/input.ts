import { keyOf } from '../../core/keys.ts';
import { element } from '../screens/element.ts';
import type { Mode } from './physics.ts';

const KEYS = {
  left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], ahead: ['KeyW', 'ArrowUp'], back: ['KeyS', 'ArrowDown'], hold: ['Space'], trick: ['KeyF'],
} as const;
const USED: readonly string[] = Object.values(KEYS).flat();
/** Pixels from the middle of the thumb stick to its edge, as in screens/touch.ts, which draws it. The first few don't count. */
const STICK = 60;
const STILL = 7;

const clamp = (v: number): number => Math.min(1, Math.max(-1, v));

/** What the button does next, in one word. */
const WORDS: Record<Mode, string> = { ground: 'Jump', air: 'Swing', rope: 'Swing', wall: 'Climb', swim: 'Leap' };

/**
 * The left thumb walks and steers, wherever one is. The right one has a single button, to tap for a
 * jump and to hold for everything else, and looks around beside it. Keys and a mouse do the same.
 */
export class SwingControls {
  /** Only there while there is room for a trick. */
  readonly trickButton = element('button', 'swing-trick', { type: 'button', textContent: 'Trick' });
  readonly button = element('button', 'swing-button', { type: 'button', textContent: WORDS.ground });
  private readonly keys = new Set<string>();
  private pressed: number | null = null;
  private stick: { id: number; x: number; y: number; dx: number; dy: number } | null = null;
  private looking: { id: number; x: number; y: number } | null = null;

  constructor(canvas: HTMLElement, active: () => boolean, onLook: (dx: number, dy: number) => void, onTrick: () => void) {
    addEventListener('keydown', (e) => {
      if (!active() || e.ctrlKey || e.metaKey || e.altKey) return;
      const key = keyOf(e);
      if (!USED.includes(key)) return;
      if (key === 'KeyF' && !e.repeat) onTrick();
      this.keys.add(key);
      e.preventDefault();
    });
    addEventListener('keyup', (e) => this.keys.delete(keyOf(e)));
    addEventListener('blur', () => this.clear());
    const { button, trickButton } = this;
    trickButton.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (active()) onTrick();
    });
    trickButton.addEventListener('contextmenu', (e) => e.preventDefault());
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (!active()) return;
      this.press(e.pointerId);
      // A thumb that slides off it still holds on.
      capture(button, e.pointerId);
    });
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
      button.addEventListener(type, (e) => { if (e.pointerId === this.pressed) this.press(null); });
    }
    button.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('pointerdown', (e) => {
      if (!active()) return;
      const at = { id: e.pointerId, x: e.clientX, y: e.clientY };
      if (e.pointerType !== 'touch' || e.clientX >= innerWidth / 2) this.looking ??= at;
      else this.stick ??= { ...at, dx: 0, dy: 0 };
      capture(canvas, e.pointerId);
    });
    canvas.addEventListener('pointermove', (e) => {
      const { stick, looking } = this;
      if (stick?.id === e.pointerId) {
        stick.dx = e.clientX - stick.x;
        stick.dy = e.clientY - stick.y;
      } else if (looking?.id === e.pointerId) {
        onLook(looking.x - e.clientX, looking.y - e.clientY);
        looking.x = e.clientX;
        looking.y = e.clientY;
      }
    });
    const lift = (e: PointerEvent): void => {
      if (this.stick?.id === e.pointerId) this.stick = null;
      if (this.looking?.id === e.pointerId) this.looking = null;
    };
    canvas.addEventListener('pointerup', lift);
    canvas.addEventListener('pointercancel', lift);
    canvas.addEventListener('contextmenu', (e) => {
      if (active()) e.preventDefault();
    });
  }

  clear(): void {
    this.keys.clear();
    this.stick = this.looking = null;
    this.press(null);
  }

  /** Has the button say what it does here. `near` is what it says close to a marked roof. */
  show(mode: Mode, gliding: boolean, riding = false, near: string | null = null): void {
    const word = near ?? (riding ? 'Leap' : gliding ? 'Glide' : WORDS[mode]);
    if (this.button.textContent !== word) this.button.textContent = word;
  }

  get hold(): boolean {
    return this.pressed !== null || this.held('hold');
  }

  /** From -1, left, to 1, right. */
  get aside(): number {
    return clamp(Number(this.held('right')) - Number(this.held('left')) + this.slid('dx'));
  }

  /** From -1, back, to 1, ahead. */
  get ahead(): number {
    return clamp(Number(this.held('ahead')) - Number(this.held('back')) - this.slid('dy'));
  }

  private slid(way: 'dx' | 'dy'): number {
    const { stick } = this;
    if (!stick) return 0;
    const far = Math.hypot(stick.dx, stick.dy);
    return far <= STILL ? 0 : (stick[way] / far) * Math.min(1, (far - STILL) / (STICK - STILL));
  }

  private press(id: number | null): void {
    this.pressed = id;
    this.button.classList.toggle('swing-held', id !== null);
  }

  private held(name: keyof typeof KEYS): boolean {
    return KEYS[name].some((key) => this.keys.has(key));
  }
}

function capture(on: HTMLElement, id: number): void {
  try {
    on.setPointerCapture(id);
  } catch {
    // It has been lifted already.
  }
}
