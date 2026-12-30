import type { AppContext, AppModule } from '../../core/module.ts';
import { steadyView } from '../../core/steady.ts';
import { hub } from '../play/hub.ts';
import { element } from '../screens/element.ts';
import { Bags } from './bags.ts';
import { boost } from './boost.ts';
import { Gauge } from './gauge.ts';
import { BagView } from './look.ts';
import { Rush } from './rush.ts';
import { Sip } from './sip.ts';
import './style.css';

const LAYER = 'traffic';
/** What it is gets told the first few times, for so many seconds. */
const TOLD = 2;
const TELLS = 3.5;
/** Metres from the ground, or from the otter's feet, to the middle of whoever has it. */
const HEART = 1;

let update: ((dt: number) => void) | null = null;

function create(app: AppContext): void {
  const bags = new Bags();
  const view = new BagView();
  const rush = new Rush();
  const gauge = new Gauge();
  const sip = new Sip(app.sound);
  const glow = element('div', 'boost-glow', { hidden: true });
  const note = element('p', 'screens-reminder screens-now', { hidden: true });
  note.setAttribute('role', 'status');
  app.scene.add(view.mesh, rush.mesh);
  app.hud.prepend(glow);
  app.slot('top').append(note);
  app.slot(matchMedia('(pointer: coarse)').matches ? 'top-left' : 'bottom-left').append(gauge.element);

  app.events.on('tile-loaded', (tile) => { if (tile.layer === LAYER) bags.add(tile); });
  app.events.on('tile-unloaded', ({ layer, tx, ty }) => { if (layer === LAYER) bags.remove(tx, ty); });
  app.events.on('spawn', () => boost.stop());

  const told = { kopi: 0, 'near miss': 0 };
  let tells = 0;
  boost.onStart((from) => {
    sip.play(from === 'kopi' ? 1 : 0.6);
    rush.burst();
    // The otter has a line of its own for news.
    if (hub.who === 'otter' || told[from] >= TOLD) return;
    told[from]++;
    tells = TELLS;
    note.textContent = from === 'kopi' ? 'Kopi power! Pedal for a burst of speed.' : 'That was close! A little speed for your nerve.';
    note.hidden = false;
  });

  update = (dt) => {
    bags.now += dt;
    boost.update(dt);
    const { rider } = app;
    const { x, y, z } = rider.position;
    // A photo is of the city.
    const { who } = hub;
    boost.next = null;
    bags.along(who === 'otter' ? boost.way : null);
    const photo = document.body.classList.contains('photo-open');
    if (boost.rests || photo) {
      view.hide();
      bags.forget();
    } else {
      if (who === 'bike') bags.forget();
      else if (dt > 0) bags.follow(dt, x, y, z);
      if (dt > 0 && bags.take(who, x, y, z, Math.abs(rider.speed))) boost.start();
      if (who === 'otter') boost.next = bags.next(x, y, z, Math.sin(rider.heading), -Math.cos(rider.heading));
      view.draw(bags.hanging(who), who, x, z, bags.now, (bag) => bags.grown(bag));
    }
    if (tells > 0 && ((tells -= dt) <= 0 || hub.who === 'otter')) {
      tells = 0;
      note.hidden = true;
    }
    const { level } = boost;
    glow.hidden = level === 0;
    if (level > 0) glow.style.opacity = level.toFixed(2);
    // The otter's camera moves after this, by too little to be seen.
    if (photo) {
      rush.hide();
      gauge.hide();
    } else {
      rush.update(dt, level, rider.position, HEART, app.camera, steadyView.on);
      gauge.update(dt, rider.speed, level > 0 ? boost.left : 0, who === 'otter');
    }
  };
}

/** Bags of kopi along the streets. Whoever passes one is faster for a few seconds, on the bike and as the otter. */
export default {
  id: 'boost',
  // Before the bike and the otter, which read how much there is.
  order: 90,
  init(app) {
    // The practice area has no streets.
    if (!app.params.has('demo')) create(app);
  },
  update(dt) {
    update?.(dt);
  },
} satisfies AppModule;
