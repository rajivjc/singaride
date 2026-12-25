import { download, savesByHolding } from '../photo/save.ts';
import { element } from '../screens/element.ts';

/** How a picture can leave the page on this device. */
export type Way = 'menu' | 'hold' | 'download';

export function wayFor(touch: boolean, file: File, browser: Pick<Navigator, 'userAgent' | 'maxTouchPoints'> & { canShare?: Navigator['canShare'] } = navigator): Way {
  // The only way into a phone's photo album is the phone's own menu.
  if (touch && browser.canShare?.({ files: [file] })) return 'menu';
  // There a download can open in place of the ride.
  return savesByHolding(browser as Navigator) ? 'hold' : 'download';
}

/** The button that keeps or sends the picture, and a line that says what happened or what to do. */
export function createGiver(touch: boolean): { button: HTMLButtonElement; note: HTMLElement; show(file: File | null): void } {
  const button = element('button', 'screens-go ride-give', { type: 'button' });
  const note = element('p', 'ride-note');
  note.setAttribute('role', 'status');
  let url: string | null = null;
  const save = (file: File): void => {
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(file);
    download(url, file.name);
    note.textContent = 'Saved to your downloads.';
  };
  return {
    button,
    note,
    show(file) {
      const way = file && wayFor(touch, file);
      button.hidden = way === 'hold';
      button.disabled = !file;
      button.textContent = touch && way !== 'download' ? 'Save or share' : 'Save picture';
      note.textContent = way === 'hold' ? 'Touch and hold the picture to keep it or send it.' : '';
      button.onclick = () => {
        if (!file) return;
        if (way !== 'menu') return save(file);
        // Closing the menu without choosing counts as an error.
        navigator.share({ files: [file] }).catch((error: unknown) => {
          if (error instanceof DOMException && error.name === 'AbortError') return;
          if (savesByHolding()) note.textContent = 'Touch and hold the picture to keep it or send it.';
          else save(file);
        });
      };
    },
  };
}
