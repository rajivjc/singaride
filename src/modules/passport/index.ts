import { keyOf } from '../../core/keys.ts';
import type { AppModule } from '../../core/module.ts';
import { element, icon } from '../screens/element.ts';
import { extras } from '../screens/extras.ts';
import { letPushesThrough } from '../ride/thumb.ts';
import { additions } from '../ride/window.ts';
import type { District } from '../stories/list.ts';
import { StampNote } from './note.ts';
import { Passport } from './passport.ts';
import { STAMPS } from './places.ts';
import { paintStamp } from './stamp.ts';
import { createThump } from './thump.ts';
import { createPassportWindow, notes } from './window.ts';
import './style.css';

/** Seconds between looks at what is near. */
const LOOK = 0.4;

let update: ((dt: number) => void) | null = null;

/** The kopi passport: a stamp for each landmark and food centre the rider passes, and a badge for each finished page. */
export default {
  id: 'passport',
  // After the stories, whose cards go first.
  order: 265,
  init(app) {
    const passport = new Passport();
    let telling = notes.get();
    let page: District | undefined;
    const book = createPassportWindow(app, passport, () => {
      telling = notes.get();
      note.clear();
      showCount();
    });
    const note = new StampNote(passport, () => {
      note.element.blur();
      note.clear();
      book.toggle(page);
    });
    app.slot('top').append(note.element);
    letPushesThrough(note.element, app.renderer.domElement);
    app.events.on('spawn', () => note.clear());
    const thump = createThump(app.sound);

    const round = (): HTMLButtonElement => {
      const button = element('button', 'screens-round', { type: 'button', title: 'Kopi passport (K)', onclick: () => {
        button.blur();
        book.toggle();
      } }, icon('cup'));
      button.setAttribute('aria-label', 'Kopi passport');
      return button;
    };
    extras.row.append(round());
    additions.stop.append(round());
    additions.buttons.append(element('button', 'screens-quiet', { type: 'button', textContent: 'Kopi passport', onclick: () => book.toggle() }));
    const link = element('button', 'screens-quiet passport-link', { type: 'button', onclick: () => book.toggle() });
    extras.atlas.append(link);
    const showCount = (): void => {
      link.textContent = `Kopi passport: ${passport.count} of ${STAMPS.length} stamps`;
    };
    showCount();

    additions.row = (since) => ({
      label: 'Stamps\ncollected',
      pictures: passport.since(since).map((place) => (pen, size) => {
        const stamp = paintStamp(place, size * 2);
        pen.drawImage(stamp, -size / 2, -size / 2, size, size);
        stamp.width = stamp.height = 0;
      }),
    });

    addEventListener('keydown', (e) => {
      if (keyOf(e) !== 'KeyK' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return;
      if (document.body.classList.contains('screens-opening')) return;
      book.toggle();
    });

    let wait = 0;
    update = (dt) => {
      // During the opening flight and in menus nobody is riding.
      if (app.controlsHeld || app.still) return;
      const story = document.querySelector('.stories-card:not([hidden], .stories-leaving)');
      note.update(dt, story !== null);
      wait -= dt;
      if (wait > 0) return;
      wait = LOOK;
      const fresh = passport.pass(app.rider.position.x, app.rider.position.z);
      if (fresh.length === 0) return;
      showCount();
      if (!telling) return;
      for (const place of fresh) {
        note.add(place, () => {
          page = place.page;
          thump();
        });
      }
      for (const done of new Set(fresh.map((place) => place.page))) if (passport.hasBadge(done)) note.addBadge(done);
    };
  },
  update(dt) {
    update?.(dt);
  },
} satisfies AppModule;
