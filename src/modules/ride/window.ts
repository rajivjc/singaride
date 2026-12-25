import type { AppContext } from '../../core/module.ts';
import { createDialog } from '../screens/dialog.ts';
import { element } from '../screens/element.ts';
import { drawCard, toPicture, type CardContent } from './card.ts';
import { createGiver } from './give.ts';
import { kept } from './keep.ts';
import { ride } from './progress.ts';
import { drawRoute } from './route.ts';
import { dateWords, distance, figures, inWords, ridingTime } from './words.ts';

/** Metres. Anything shorter has nothing to show yet. */
export const ENOUGH = 100;

/** What other modules add to the ride card. */
export const additions: {
  /** Small pictures of what was collected since that moment, in milliseconds since 1970. */
  row: ((since: number) => CardContent['row']) | null;
  /** Where another module puts a button of its own, under the card. */
  buttons: HTMLElement;
  /** The same beside the button that shows when the rider stops. */
  stop: HTMLElement;
} = { row: null, buttons: element('span', 'ride-more'), stop: element('div', 'ride-stop', { hidden: true }) };

/** Whether the button that opens the card shows when the rider stops. */
export const offered = kept<boolean>('ride-offer', 1, true, (v) => (typeof v === 'boolean' ? v : null));

/** The ride so far, as a picture to keep or to send. */
export function createRideWindow(app: AppContext, onOffer: () => void): { toggle(): void } {
  const touch = matchMedia('(pointer: coarse)').matches;
  const picture = element('img', 'ride-picture', { hidden: true, draggable: false });
  const words = element('p', 'ride-words');
  words.setAttribute('role', 'status');
  const giver = createGiver(touch);
  const again = element('button', 'screens-quiet', { type: 'button', textContent: 'Start a new ride' });
  const total = element('p', 'ride-total');
  const offer = element('input', '', { type: 'checkbox', onchange: () => {
    offered.set(offer.checked);
    onOffer();
  } });
  const { dialog, open } = createDialog(
    app, 'ride-window', 'Your ride',
    element('div', 'ride-frame', {}, picture, words),
    element(
      'div', 'ride-side', {},
      giver.button, giver.note, element('div', 'ride-buttons', {}, again, additions.buttons), total,
      element('label', 'ride-offer', {}, offer, element('span', '', { textContent: 'Offer this card when I stop' })),
    ),
  );

  let url: string | null = null;
  const forget = (): void => {
    if (url) URL.revokeObjectURL(url);
    url = null;
    picture.removeAttribute('src');
    picture.hidden = true;
  };
  dialog.addEventListener('close', forget);
  /** Goes up with each card, so that one that took long doesn't replace a newer one. */
  let latest = 0;

  const build = async (): Promise<void> => {
    const now = ++latest;
    forget();
    giver.show(null);
    offer.checked = offered.get();
    const { metres, seconds } = ride.lifetime;
    total.textContent = metres < ENOUGH ? '' : `${inWords(distance(metres))} ridden in Singapore so far, in ${inWords(ridingTime(seconds))}.`;
    const sofar = ride.sofar;
    const enough = sofar.metres >= ENOUGH;
    dialog.classList.toggle('ride-empty', !enough);
    if (!enough) {
      words.textContent = 'Ride a little, and your route, distance and average speed will be on a card here.';
      return;
    }
    words.textContent = 'Drawing your ride…';
    try {
      const date = dateWords(ride.startedAt);
      const blob = await toPicture(await drawCard({
        title: 'My ride around Singapore', date, numbers: figures(sofar), row: additions.row?.(ride.startedAt),
        paint: (pen, box) => drawRoute(pen, sofar.lines, box), source: 'Map data © OpenStreetMap contributors',
      }));
      if (now !== latest || !dialog.open) return;
      url = URL.createObjectURL(blob);
      picture.src = url;
      picture.alt = `Your ride: ${figures(sofar).map((f) => `${f.label.toLowerCase()} ${inWords(f)}`).join(', ')}`;
      picture.hidden = false;
      words.textContent = '';
      giver.show(new File([blob], `my-ride-around-singapore-${date.toLowerCase().replaceAll(' ', '-')}.jpg`, { type: blob.type }));
    } catch (error) {
      console.error(error);
      if (now === latest) words.textContent = `The picture could not be made. You rode ${figures(sofar).map(inWords).join(', ')}.`;
    }
  };

  again.onclick = () => {
    ride.begin();
    dialog.close();
  };
  return {
    toggle() {
      if (dialog.open) return dialog.close();
      open();
      void build();
    },
  };
}
