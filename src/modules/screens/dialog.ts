import type { AppContext } from '../../core/module.ts';
import { settle } from '../../core/taps.ts';
import { element, icon } from './element.ts';

/** A window over the ride. The bike's controls are held while it is open. */
export function createDialog(app: AppContext, className: string, title: string, ...content: Node[]) {
  const heading = element('h2', '', { textContent: title });
  const close = element('button', 'screens-round', { type: 'button', title: 'Close (Esc)' }, icon('close'));
  close.setAttribute('aria-label', 'Close');
  const dialog = element(
    'dialog', `screens-dialog ${className}`, {},
    element('header', 'screens-dialog-top', {}, heading, close),
    element('div', 'screens-dialog-body', {}, ...content),
  );
  dialog.setAttribute('aria-label', title);
  document.body.append(dialog);

  let release: (() => void) | null = null;
  close.onclick = () => dialog.close();
  dialog.addEventListener('close', () => {
    release?.();
    release = null;
    settle(app.hud);
  });
  // A click on the dimmed ride behind closes the window.
  let outside = false;
  dialog.addEventListener('pointerdown', (e) => {
    outside = e.target === dialog && !dialog.classList.contains('settling');
  });
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog && outside) dialog.close();
  });
  return {
    dialog,
    open() {
      if (dialog.open) return;
      // One window at a time.
      for (const other of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) other.close();
      release = app.holdControls();
      dialog.showModal();
      settle(dialog);
    },
  };
}
