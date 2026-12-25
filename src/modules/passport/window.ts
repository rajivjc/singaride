import type { AppContext } from '../../core/module.ts';
import { createDialog } from '../screens/dialog.ts';
import { element } from '../screens/element.ts';
import { kept } from '../ride/keep.ts';
import { ride } from '../ride/progress.ts';
import { dateWords, distance, inWords } from '../ride/words.ts';
import { Found, browserStorage } from '../stories/found.ts';
import { AREAS, STORIES, type Area } from '../stories/list.ts';
import { tilePicture } from '../stories/picture.ts';
import { badge } from './note.ts';
import { wayTo, type Passport } from './passport.ts';
import { PAGE_IDS, STAMPS, stampsOn, type StampPlace } from './places.ts';
import { inkOf, paintStamp } from './stamp.ts';

/** Whether a note comes up for each new stamp. The stamps are given either way. */
export const notes = kept<boolean>('ride-stamp-notes', 1, true, (v) => (typeof v === 'boolean' ? v : null));
/** CSS pixels. */
const STAMP = 128;

/** A page for each part of the city, with a stamp for every place the rider has passed. */
export function createPassportWindow(app: AppContext, passport: Passport, onChange: () => void): { toggle(page?: Area): void } {
  const summary = element('p', 'passport-summary');
  const pages = element('nav', 'passport-pages');
  pages.setAttribute('aria-label', 'Pages');
  const title = element('h3', 'screens-sign screens-brown');
  const progress = element('p', 'passport-progress');
  const grid = element('div', 'passport-stamps');
  const reader = element('p', 'passport-reader');
  reader.setAttribute('role', 'status');
  const stories = element('button', 'passport-stories', { type: 'button', title: 'Read the stories you have found' });
  const show = element('input', '', { type: 'checkbox', onchange: () => {
    notes.set(show.checked);
    onChange();
  } });
  const clear = element('button', 'passport-clear', { type: 'button' });
  const sheet = element(
    'div', 'passport-sheet', {},
    element('div', 'passport-heading', {}, title, progress), grid, reader, stories,
    element('footer', 'passport-foot', {}, element('label', '', {}, show, element('span', '', { textContent: 'Tell me about new stamps while I ride' })), clear),
  );
  const { dialog, open } = createDialog(app, 'passport-window', 'Kopi passport', summary, pages, sheet);

  let current: Area = 'bay';
  let picked: HTMLElement | null = null;

  const read = (place: StampPlace, button: HTMLElement): void => {
    picked?.setAttribute('aria-pressed', 'false');
    picked = button;
    button.setAttribute('aria-pressed', 'true');
    const at = passport.at(place.id);
    reader.replaceChildren(
      element('b', '', { textContent: place.name }), ` ${place.about} `,
      element('span', '', { textContent: at === null ? `It is ${wayTo(app.rider.position, place)}.` : `Stamped on ${dateWords(at)}.` }),
    );
  };

  const stamp = (place: StampPlace): HTMLElement => {
    const inked = passport.at(place.id) !== null;
    const picture = paintStamp(place, Math.round(STAMP * Math.min(devicePixelRatio, 2)), inked);
    picture.setAttribute('aria-hidden', 'true');
    const button: HTMLButtonElement = element('button', inked ? 'passport-stamp' : 'passport-stamp passport-empty', { type: 'button', onclick: () => read(place, button) }, picture, element('span', '', { textContent: place.name }));
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-label', `${place.name}, ${inked ? 'stamped' : 'no stamp yet'}`);
    return button;
  };

  const turnTo = (page: Area): void => {
    current = page;
    picked = null;
    const places = stampsOn(page);
    const count = passport.countOn(page);
    dialog.style.setProperty('--passport-ink', inkOf(page));
    title.textContent = AREAS[page];
    progress.textContent = passport.hasBadge(page) ? 'Every stamp is here, and the badge is yours.' : `${count} of ${places.length} stamps`;
    grid.replaceChildren(...places.map(stamp));
    reader.textContent = count === 0 ? 'Ride past a place to get its stamp. Pick one to see where it is.' : 'Pick a stamp to read about the place, or an empty one to see where it is.';
    // Read again each time, because the stories keep their own list.
    const found = new Found(browserStorage());
    const here = STORIES.filter((s) => s.district === page);
    stories.hidden = here.length === 0;
    stories.replaceChildren(
      element('span', 'passport-tiles', {}, ...here.map(({ id }) => {
        const tile = element('i', found.has(id) ? 'stories-tile' : 'stories-tile stories-clay');
        if (found.has(id)) tilePicture(tile, page);
        return tile;
      })),
      element('span', '', { textContent: `Stories found here: ${here.filter(({ id }) => found.has(id)).length} of ${here.length}` }),
    );
    pages.replaceChildren(...PAGE_IDS.map((id) => {
      const button = element('button', '', { type: 'button', onclick: () => {
        turnTo(id);
        sheet.scrollTop = 0;
        pages.querySelector<HTMLElement>('[aria-current]')?.focus({ preventScroll: true });
      } }, badge(id, passport.hasBadge(id)), element('span', '', {}, element('b', '', { textContent: AREAS[id] }), element('small', '', { textContent: `${passport.countOn(id)} of ${stampsOn(id).length}` })));
      if (id === page) button.setAttribute('aria-current', 'page');
      return button;
    }));
    const tab = pages.querySelector<HTMLElement>('[aria-current]');
    if (tab) pages.scrollTo({ left: tab.offsetLeft - (pages.clientWidth - tab.offsetWidth) / 2 });
  };

  const build = (page: Area): void => {
    const { metres } = ride.lifetime;
    const badges = passport.badges;
    summary.textContent = [
      `${passport.count} of ${STAMPS.length} stamps`, `${badges} of ${PAGE_IDS.length} badges`, `${inWords(distance(metres))} ridden`,
    ].join(', ');
    show.checked = notes.get();
    clear.textContent = 'Start again';
    clear.classList.remove('passport-sure');
    clear.hidden = passport.count === 0 && metres < 10;
    turnTo(page);
  };

  clear.onclick = () => {
    // Nothing brings the stamps back, so it takes a second press.
    if (!clear.classList.contains('passport-sure')) {
      clear.classList.add('passport-sure');
      clear.textContent = 'Clear all stamps and distances?';
      return;
    }
    passport.clear();
    ride.forgetAll();
    onChange();
    build(current);
  };
  stories.onclick = () => {
    dialog.close();
    // The stories listen for this key.
    dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyJ' }));
  };

  /** The page for where the rider is. */
  const nearest = (): Area => {
    const { x, z } = app.rider.position;
    return STAMPS.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a)).page;
  };

  return {
    toggle(page) {
      if (dialog.open) return dialog.close();
      open();
      void document.fonts.load('800 20px Overpass').catch(() => {}).then(() => dialog.open && build(page ?? nearest()));
    },
  };
}
