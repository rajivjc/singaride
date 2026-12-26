import type { AppModule } from '../../core/module.ts';
import { keyOf } from '../../core/keys.ts';
import { svy21ToWorld, wgs84ToSvy21 } from '../../world/grid.ts';
import { element, icon } from '../screens/element.ts';
import { extras } from '../screens/extras.ts';
import { marks } from '../screens/marks.ts';
import { again } from './again.ts';
import { StoryCard } from './card.ts';
import { createChime } from './chime.ts';
import { Found, browserStorage } from './found.ts';
import { STORIES } from './list.ts';
import { paintSheet } from './patterns.ts';
import { shareSheet } from './picture.ts';
import { StoryTiles, type Spot } from './tiles.ts';
import { createWall } from './wall.ts';
import './style.css';

/** Metres. Far enough to see the tile go down while still riding towards it. */
const REACH = 8;

let update: ((dt: number) => void) | null = null;

/** Small true stories about the spot you are at. Each waits on a patterned tile beside the path. */
export default {
  id: 'stories',
  // After the screens, which have the buttons, and the camera.
  order: 260,
  init(app) {
    const found = new Found(browserStorage());
    const spots: Spot[] = STORIES.map(({ id, district, lat, lon, turn, y }) => {
      const { e, n } = wgs84ToSvy21(lat, lon);
      return { ...svy21ToWorld(e, n), y, turn: (turn * Math.PI) / 180, district, found: found.has(id) };
    });
    const sheet = paintSheet();
    shareSheet(sheet);
    const tiles = new StoryTiles(spots, sheet, app.renderer);
    app.scene.add(tiles.group);

    const wall = createWall(app, found);
    const card = new StoryCard(wall.toggle);
    const touch = matchMedia('(pointer: coarse)').matches;
    if (touch) app.hud.append(card.element);
    else app.slot('bottom-right').append(card.element);
    // It is about the spot that was just left.
    app.events.on('spawn', () => card.hide());
    const chime = createChime(app.sound);

    let last = '';
    app.events.on('spawn', () => { last = ''; });
    again.show = (id, next) => {
      const i = STORIES.findIndex((s) => s.id === id);
      if (i < 0) return;
      if (id === last && !card.element.hidden) return next && card.offer(next);
      last = id;
      if (!found.has(id)) {
        tiles.find(i);
        found.add(id);
        show();
      }
      card.show(STORIES[i]!, found.count, STORIES.length);
      if (next) card.offer(next);
      chime();
    };

    const count = element('span', 'stories-count');
    const button = element('button', 'screens-round stories-button', { type: 'button', title: 'Stories found (J)', onclick: wall.toggle }, icon('tile'), count);
    extras.row.append(button);
    const link = element('button', 'screens-quiet', { type: 'button', onclick: wall.toggle });
    extras.atlas.append(link);

    const show = (): void => {
      count.textContent = String(found.count);
      count.hidden = found.count === 0;
      button.setAttribute('aria-label', `Stories found: ${found.count} of ${STORIES.length}`);
      link.textContent = `Stories found: ${found.count} of ${STORIES.length}`;
      marks.set(STORIES.map(({ id, title }, i) => {
        const { x, z } = spots[i]!;
        return found.has(id) ? { x, z, kind: 'tile', name: title } : { x, z, kind: 'diamond' };
      }));
    };
    show();

    addEventListener('keydown', (e) => {
      if (keyOf(e) !== 'KeyJ' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.body.classList.contains('screens-opening')) return;
      wall.toggle();
    });

    update = (dt) => {
      const { x, y, z } = app.rider.position;
      tiles.update(dt, x, z, app.world);
      // During the opening flight and in menus nobody is riding.
      if (app.controlsHeld) return;
      card.update(dt);
      const i = tiles.waitingNear(x, y, z, REACH);
      if (i < 0) return;
      again.show(STORIES[i]!.id);
    };
  },
  update(dt) {
    update?.(dt);
  },
} satisfies AppModule;
