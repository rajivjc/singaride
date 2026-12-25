import { keyOf } from '../../core/keys.ts';
import type { AppModule } from '../../core/module.ts';
import { element, icon } from '../screens/element.ts';
import { ride } from './progress.ts';
import { letPushesThrough } from './thumb.ts';
import { trip } from './trip.ts';
import { ENOUGH, additions, createRideWindow, offered } from './window.ts';
import { distance, inWords } from './words.ts';
import './style.css';

/** Metres a second, and seconds below it before the rider has stopped. A red light is shorter than a rest. */
const STANDING = 0.3;
const STOPPED = 1.5;

let update: ((dt: number) => void) | null = null;

/** How far, how long and how fast: a card of the ride that the rider can open on stopping. */
export default {
  id: 'ride',
  // After the bike has moved, and after the screens have made their places.
  order: 255,
  init(app) {
    let offering = offered.get();
    const card = createRideWindow(app, () => (offering = offered.get()));
    const words = element('span', '');
    const button = element('button', 'ride-chip', { type: 'button', title: 'Your ride (Y)', onclick: () => {
      button.blur();
      card.toggle();
    } }, icon('bike'), words);
    const { stop } = additions;
    stop.prepend(button);
    app.slot('top').append(stop);
    letPushesThrough(stop, app.renderer.domElement);
    app.events.on('spawn', () => trip.jump());

    addEventListener('keydown', (e) => {
      if (keyOf(e) !== 'KeyY' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return;
      if (document.body.classList.contains('screens-opening')) return;
      card.toggle();
    });

    let stood = 0;
    update = (dt) => {
      // In flights, jumps and menus nobody is riding.
      if (app.controlsHeld || app.still) return;
      trip.update(dt, app.rider);
      ride.update(dt);
      stood = Math.abs(app.rider.speed) < STANDING ? stood + dt : 0;
      const show = offering && stood > STOPPED && ride.metres >= ENOUGH;
      if (show === !stop.hidden) return;
      words.textContent = `Your ride: ${inWords(distance(ride.metres))}`;
      stop.hidden = !show;
    };
  },
  update(dt) {
    update?.(dt);
  },
} satisfies AppModule;
