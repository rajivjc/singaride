/** Pixels a finger moves before it is a push and not a tap. The same as MEANT in the bike's controls.ts. */
const PUSH = 12;

/**
 * Buttons that come up where the left thumb steers. A tap presses them. A finger that moves on is
 * handed to the ride's own picture, as if it had come down there, and so it steers or looks around.
 */
export function letPushesThrough(buttons: HTMLElement, canvas: HTMLElement): void {
  let down: { id: number; x: number; y: number } | null = null;
  let pushed = false;
  buttons.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch' || down) return;
    down = { id: e.pointerId, x: e.clientX, y: e.clientY };
    pushed = false;
  });
  buttons.addEventListener('pointermove', (e) => {
    if (down?.id !== e.pointerId || Math.hypot(e.clientX - down.x, e.clientY - down.y) < PUSH) return;
    const finger = { pointerId: e.pointerId, pointerType: 'touch', isPrimary: e.isPrimary, buttons: 1, bubbles: true };
    const { x, y } = down;
    down = null;
    pushed = true;
    // The bike's controls take hold of the finger here, so that the rest of its way goes to the canvas.
    canvas.dispatchEvent(new PointerEvent('pointerdown', { ...finger, clientX: x, clientY: y }));
    canvas.dispatchEvent(new PointerEvent('pointermove', { ...finger, clientX: e.clientX, clientY: e.clientY }));
  });
  const letGo = (e: PointerEvent): void => {
    if (down?.id === e.pointerId) down = null;
  };
  // On the window, because a button can go away under the finger.
  for (const type of ['pointerup', 'pointercancel'] as const) addEventListener(type, letGo);
  // Some browsers still call a short push a tap. The keyboard's clicks have no count.
  buttons.addEventListener('click', (e) => {
    if (!pushed || !e.detail) return;
    pushed = false;
    e.preventDefault();
    e.stopPropagation();
  }, { capture: true });
}
