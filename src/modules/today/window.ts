import type { AppContext } from '../../core/module.ts';
import { copy, download, savesByHolding } from '../photo/save.ts';
import { createDialog } from '../screens/dialog.ts';
import { element, icon } from '../screens/element.ts';
import { extras } from '../screens/extras.ts';
import type { District } from '../stories/list.ts';
import { distance } from './picture.ts';
import { pips } from './strip.ts';

export interface DayView {
  date: string;
  title: string;
  area: string;
  /** Along the way, from the start to the third spot. */
  metres: number;
  districts: readonly District[];
  found: number;
}

interface Presses {
  /** Goes to the start, or on from the last spot found. */
  onGo(): void;
  onAgain(): void;
  picture(): Promise<{ blob: Blob; name: string }>;
  /** A few lines to send with the picture or without it. */
  text(): string;
}

/** The window with the ride of the day: what it is before the ride, and the card to keep after it. */
export function createWindow(app: AppContext, { onGo, onAgain, picture, text }: Presses) {
  const body = element('div', 'today-window');
  const { dialog, open } = createDialog(app, 'today-dialog', 'Ride of the day', body);
  const go = element('button', 'screens-go', { type: 'button' });
  let ready = '';
  let url = '';
  const forget = (): void => {
    URL.revokeObjectURL(url);
    url = '';
  };
  dialog.addEventListener('close', forget);

  const quiet = (textContent: string, onclick: () => void): HTMLButtonElement => element('button', 'screens-quiet', { type: 'button', textContent, onclick });

  const before = ({ date, title, area, metres, districts, found }: DayView): void => {
    ready = found ? 'Carry on' : 'Take me to the start';
    go.onclick = () => {
      if (!extras.travel) return;
      dialog.close();
      onGo();
    };
    body.replaceChildren(
      element('p', 'today-date', { textContent: date }),
      element('h3', 'screens-sign', { textContent: title }),
      element('p', 'today-area', { textContent: `${area}, about ${distance(metres)}` }),
      element('div', 'today-large', {}, pips(districts, found)),
      element('p', '', { textContent: found ? `You have found ${found} of the three spots.` : 'Follow three clues to three spots, each with a small true story. Take as long as you like: there is no clock and no score, and an arrow can show you the way.' }),
      go,
    );
  };

  const after = (view: DayView): void => {
    const image = element('img', 'today-card', { alt: `Your card: ${view.title}, all three found` });
    const note = element('p', 'today-note');
    note.setAttribute('role', 'status');
    const save = element('button', 'screens-go', { type: 'button', ariaDisabled: 'true', textContent: 'Making your card' });
    const send = quiet('Copy as text', () => void copy(text()).then((done) => {
      send.textContent = done ? 'Copied' : 'That didn’t work';
    }));
    body.replaceChildren(
      image,
      element('div', 'today-buttons', {}, save, send),
      note,
      element('p', 'today-tomorrow', {}, 'A new ride is here every day. ', element('button', 'today-text', { type: 'button', textContent: 'Ride this one again', onclick: () => {
        if (!extras.travel) return;
        dialog.close();
        onAgain();
      } })),
    );
    picture().then(({ blob, name }) => {
      if (!dialog.open || !image.isConnected) return;
      forget();
      image.src = url = URL.createObjectURL(blob);
      const file = new File([blob], name, { type: blob.type });
      const byHand = (): void => {
        // An iPhone may open the picture in place of the ride, so there it is saved with a finger.
        if (savesByHolding()) note.textContent = 'Touch and hold the card to save it.';
        else download(url, name);
      };
      const menu = matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] });
      save.ariaDisabled = null;
      save.textContent = menu ? 'Share or save' : 'Save the card';
      save.onclick = menu ? () => {
        navigator.share({ files: [file], text: text() }).catch((error: unknown) => {
          // Closing the menu without choosing counts as an error.
          if (!(error instanceof DOMException && error.name === 'AbortError')) byHand();
        });
      } : byHand;
    }).catch((error: unknown) => {
      console.error(error);
      save.textContent = 'The card didn’t work';
    });
  };

  return {
    open(view: DayView): void {
      open();
      if (view.found >= view.districts.length) after(view);
      else before(view);
      body.parentElement!.scrollTop = 0;
      this.update();
    },
    /** The way there opens a little later than this window can. */
    update(): void {
      if (!dialog.open || !ready) return;
      const words = extras.travel ? ready : 'The city is still loading';
      if (go.textContent === words) return;
      go.textContent = words;
      go.ariaDisabled = extras.travel ? null : 'true';
    },
  };
}

/** The way in from the start screen. */
export function createEntry(title: string, district: HTMLElement, onclick: () => void): HTMLButtonElement {
  return element(
    'button', 'today-entry', { type: 'button', onclick },
    district, element('span', '', {}, element('small', '', { textContent: 'Ride of the day' }), element('b', '', { textContent: title })), icon('up'),
  );
}
