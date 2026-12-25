import { LOOKS_INSTEAD } from '../bike/controls.ts';
import { element, icon } from './element.ts';

/** The same as STICK_RADIUS in the bike's controls.ts. */
const STICK_RADIUS = 60;

/** The bike listens for keys, so a button on the screen presses one. */
function keyButton(face: Node | string, label: string, code: string): HTMLButtonElement {
  const button = element('button', 'screens-round', { type: 'button' }, face);
  button.setAttribute('aria-label', label);
  const send = (type: 'keydown' | 'keyup') => dispatchEvent(new KeyboardEvent(type, { code }));
  button.addEventListener('pointerdown', (e) => {
    button.setPointerCapture(e.pointerId);
    send('keydown');
  });
  for (const type of ['pointerup', 'pointercancel'] as const) button.addEventListener(type, () => send('keyup'));
  button.addEventListener('contextmenu', (e) => e.preventDefault());
  return button;
}

/** Buttons for the right thumb, and a ring that shows where the left one is steering. */
export function createTouchControls(canvas: HTMLElement): { buttons: HTMLElement; stick: HTMLElement } {
  const buttons = element(
    'div', 'screens-thumb-buttons', {},
    keyButton(icon('view'), 'Change the view', 'KeyC'),
    keyButton(icon('bell'), 'Ring the bell', 'KeyB'),
    keyButton('Brake', 'Brake', 'Space'),
  );

  const knob = element('i', '');
  const stick = element('div', 'screens-stick', {}, knob);
  stick.setAttribute('aria-hidden', 'true');
  let thumb: { id: number; x: number; y: number } | null = null;
  canvas.addEventListener('pointerdown', (e) => {
    if (thumb || e.pointerType !== 'touch' || e.clientX >= innerWidth / 2) return;
    thumb = { id: e.pointerId, x: e.clientX, y: e.clientY };
    stick.style.left = `${e.clientX}px`;
    stick.style.top = `${e.clientY}px`;
    stick.classList.add('screens-held');
  });
  canvas.addEventListener('pointermove', (e) => {
    if (thumb?.id !== e.pointerId) return;
    const dx = e.clientX - thumb.x;
    const dy = e.clientY - thumb.y;
    const far = Math.max(1, Math.hypot(dx, dy) / STICK_RADIUS);
    knob.style.translate = `${dx / far}px ${dy / far}px`;
    // Pushing well past the ring sprints.
    stick.classList.toggle('screens-sprint', -dy / STICK_RADIUS > 1.6);
  });
  const letGo = (id: number): void => {
    if (thumb?.id !== id) return;
    thumb = null;
    knob.style.translate = '';
    stick.removeAttribute('style');
    stick.classList.remove('screens-held', 'screens-sprint');
  };
  for (const type of ['pointerup', 'pointercancel'] as const) canvas.addEventListener(type, (e) => letGo(e.pointerId));
  canvas.addEventListener(LOOKS_INSTEAD, (e) => letGo((e as CustomEvent<number>).detail));
  return { buttons, stick };
}
