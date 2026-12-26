import { Vector3 } from 'three';
import type { AppModule } from '../../core/module.ts';
import { SUN_DIRECTION } from '../../look/sky.ts';
import { View } from '../../world/view.ts';
import { streetClock } from '../street/clock.ts';
import { BallView } from './ball.ts';
import { People, type Person } from './crowd.ts';
import { PeopleView, SHADOW_REACH } from './draw.ts';
import { workshop } from '../../workshop/index.ts';
import { unflatten } from '../../workshop/shapes.ts';

let people: People | null = null;
let view: PeopleView | null = null;
let football: BallView | null = null;
const facing = new Vector3();
const sight = new View();
const seen: boolean[] = [];
const shown: Person[] = [];
const away: number[] = [];

/** People on foot and on bicycles. They look where they are going, wait at the lights and make way for the rider. */
export default {
  id: 'people',
  // After the bike and the camera, so that everyone is drawn where they are now.
  order: 250,
  async init({ scene, world, events, quality, rider, time }) {
    const crowd = new People(world);
    const drawn = new PeopleView(SUN_DIRECTION);
    people = crowd;
    view = drawn;
    football = new BallView();
    scene.add(drawn.group, football.mesh);
    events.on('tile-loaded', (tile) => crowd.addTile(tile));
    events.on('tile-unloaded', ({ layer, tx, ty }) => crowd.removeTile(layer, tx, ty));
    const suit = (): void => {
      drawn.reach = quality.pick({ low: 0.4, medium: 0.5, high: 1 });
      crowd.thin(quality.pick({ low: 0.45, medium: 0.75, high: 1 }), rider.position.x, rider.position.z);
    };
    suit();
    quality.onChange(suit);
    crowd.setEvening(time.now !== 'morning');
    events.on('time', ({ now }) => crowd.setEvening(now !== 'morning'));
    events.on('spawn', () => crowd.clear());
    drawn.furnish((await workshop.get('people')).map(unflatten));
  },
  update(dt, { rider, camera, still }) {
    if (!people || !view) return;
    people.update(dt, rider, streetClock.now);
    camera.getWorldDirection(facing);
    const { x, y, z } = camera.position;
    football?.show(people.balls(), x, z, dt);
    // Two metres more, for a bicycle and for arms.
    sight.aim(camera, 2);
    shown.length = 0;
    for (const p of people.list) {
      const [dx, dz] = [p.x - x, p.z - z];
      const ahead = dx * facing.x + dz * facing.z;
      // A photo camera can be anywhere, also where someone is standing.
      if (still && Math.hypot(dx, dz) < 0.5 && y < p.y + 2.2) continue;
      // Behind the camera, only those whose shadow could fall into view are drawn.
      if (ahead > -9 && (sight.has(p.x, p.z) || Math.hypot(dx, dz) < SHADOW_REACH)) shown.push(p);
    }
    const from = (p: Person): number => Math.hypot(p.x - x, p.z - z);
    shown.sort((a, b) => from(a) - from(b));
    away.length = 0;
    seen.length = 0;
    for (const p of shown) {
      away.push(from(p));
      seen.push(sight.has(p.x, p.z));
    }
    view.finest = still;
    view.show(shown, away, seen);
  },
} satisfies AppModule;

/** For tests and the console: everyone who is out right now. */
export const everyone = (): readonly Person[] => people?.list ?? [];
