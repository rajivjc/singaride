/**
 * Films the launch clip from the app itself, one frame at a time, so it comes out smooth on any
 * machine. Needs `npm run build` first, and Playwright with a Chromium.
 *
 *     node tools/film/film.ts                       every shot in shots.ts, into film/<shot>/
 *     node tools/film/film.ts sands haji            only these
 *     node tools/film/film.ts --every 30 --size 960x540    one small picture a second, to check a route
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import type { App } from '../../src/core/app.ts';
import { svy21ToWorld, wgs84ToSvy21 } from '../../src/world/grid.ts';
import { serve } from '../speed/server.ts';
import { FPS, SHOTS, TIMELINE, type Flight, type Shot } from './shots.ts';

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: 'string', default: 'film' },
    size: { type: 'string', default: '1920x1080' },
    every: { type: 'string', default: '1' },
  },
});
const [width, height] = options.size.split('x').map(Number) as [number, number];
const every = Number(options.every);

interface Page {
  goto(url: string): Promise<unknown>;
  addInitScript(fn: () => void): Promise<void>;
  waitForFunction(fn: () => unknown, arg: null, options: object): Promise<unknown>;
  evaluate<A, R>(fn: (arg: A) => R | Promise<R>, arg: A): Promise<R>;
  close(): Promise<void>;
}
interface Browser {
  newPage(options: object): Promise<Page>;
  close(): Promise<void>;
}
const { chromium } = createRequire(import.meta.url)('playwright') as { chromium: { launch(o: object): Promise<Browser> } };

interface Film {
  /** Moves on by a frame. Gives the picture as a JPEG if it is to be kept. */
  frame(n: number, draw: boolean, keep: boolean): string | null;
}
declare global {
  interface Window {
    film?: Film;
  }
}

const toWorld = ([lat, lon]: [number, number]): [number, number] => {
  const { e, n } = wgs84ToSvy21(lat, lon);
  const { x, z } = svy21ToWorld(e, n);
  return [x, z];
};

/** Runs in the page: loads everything around the shot, then gets the camera or the bike going. */
async function prepare({ shot, seconds, way, route, fps }: { shot: Shot; seconds: number; way: [number, number]; route: [number, number][]; fps: number }): Promise<void> {
  const app = window.app as App;
  const { renderer, camera, rider } = app;
  const { render } = renderer;
  const pause = (): Promise<void> => new Promise((done) => setTimeout(done, 8));
  const mix = (a: readonly number[], b: readonly number[], t: number): [number, number, number] =>
    [0, 1, 2].map((i) => a[i]! + (b[i]! - a[i]!) * t) as [number, number, number];

  // The bike is steered as with a game controller, which can turn a little and pedal a little.
  let steer = 0;
  let pedal = 0;
  const buttons = Array.from({ length: 16 }, () => ({ value: 0 }));
  navigator.getGamepads = () => {
    buttons[7]!.value = pedal;
    // The controller's dead zone.
    const axis = Math.abs(steer) < 0.01 ? 0 : Math.sign(steer) * (0.15 + Math.abs(steer) * 0.85);
    return [{ connected: true, mapping: 'standard', axes: [axis, 0, 0, 0], buttons }] as unknown as Gamepad[];
  };
  const press = (type: string, code: string): void => void dispatchEvent(new KeyboardEvent(type, { code, key: code }));
  let next = 0;
  const steerBike = (): void => {
    if (shot.kind !== 'ride') return;
    const { x, z } = rider.position;
    while (next < route.length - 1 && Math.hypot(route[next]![0] - x, route[next]![1] - z) < 5) next++;
    const to = route[next];
    if (to) {
      const off = Math.atan2(to[0] - x, -(to[1] - z)) - rider.heading;
      steer = Math.max(-0.5, Math.min(0.5, Math.atan2(Math.sin(off), Math.cos(off)) * 0.9));
    }
    pedal = Math.max(0, Math.min(1, (shot.speed - rider.speed) * 0.8 + shot.speed * 0.06));
  };

  let t = 0;
  let flying = false;
  const fly = (to: Flight): void => {
    // The bike moves the camera first in every step. Whatever comes after it reads where the rider
    // is, the light and the water last of all, so that is the moment to move the camera again.
    // The city is loaded around a place ahead of the camera, as if the rider were there.
    const { position } = rider;
    Object.defineProperty(rider, 'position', {
      get() {
        if (!flying) return position;
        const part = Math.min(1, Math.max(0, t / seconds));
        const s = way[0] + (way[1] - way[0]) * (to.settles ? part * (2 - part) : part);
        camera.position.set(...mix(to.from, to.to, s));
        camera.lookAt(...mix(to.lookFrom, to.lookTo, s));
        if (camera.fov !== to.fov) {
          camera.fov = to.fov;
          camera.updateProjectionMatrix();
        }
        const [x, , z] = mix(to.from, to.lookFrom, 0.4);
        position.x = x;
        position.z = z;
        return position;
      },
    });
  };
  if (shot.kind === 'flight') fly(shot);

  // Tiles, people and cars come without drawing, which takes seconds on a machine with no graphics card.
  // Only the city itself is left out: the lamps' light and the open sky are worked out in pictures of their own.
  const skip: typeof render = (scene, view) => {
    if (scene !== app.scene) render.call(renderer, scene, view);
  };
  renderer.render = skip;
  // Time hardly passes meanwhile, or the mynah would land before the film starts.
  let spawned = false;
  app.events.on('spawn', () => (spawned = true));
  for (let quiet = 0, i = 0; quiet < 90 && i < 8000; i++) {
    app.step(0.002);
    await pause();
    flying ||= spawned;
    const { ready, pending } = app.world.streamer.counts;
    quiet = ready > 5 && pending === 0 ? quiet + 1 : 0;
  }
  if (shot.kind === 'ride' && shot.view === 'chase') press('keydown', 'KeyC');
  for (let i = 0; i < shot.before * fps; i++) {
    steerBike();
    app.step(1 / fps);
    await pause();
  }
  // The water finds out which parts of it are in sight from the pictures before.
  renderer.render = render;
  for (let i = 0; i < 4; i++) {
    app.step(0.001);
    await pause();
  }

  let changed = false;
  window.film = {
    frame(n, draw, keep) {
      t = n / fps;
      if (shot.kind === 'flight' && shot.then && !changed && t >= shot.then.at) {
        changed = true;
        void app.time.set(shot.then.time);
      }
      steerBike();
      renderer.render = draw ? render : skip;
      app.step(1 / fps);
      return keep ? renderer.domElement.toDataURL('image/jpeg', 0.95) : null;
    },
  };
}

const names = positionals.length ? positionals : Object.keys(SHOTS);
const { url, close } = await serve('dist');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  for (const name of names) {
    const shot = SHOTS[name];
    if (!shot) throw new Error(`There is no shot called ${name}. Choose from ${Object.keys(SHOTS).join(', ')}.`);
    const folder = join(options.out, name);
    rmSync(folder, { recursive: true, force: true });
    mkdirSync(folder, { recursive: true });
    const page = await browser.newPage({ viewport: { width, height } });
    // The same shot has the same people, cars and birds each time it is filmed.
    await page.addInitScript(() => {
      let state = 1;
      Math.random = () => {
        state = (state * 48271) % 2147483647;
        return state / 2147483647;
      };
    });
    // A flight still needs a bike somewhere: it waits where the ride usually starts.
    const [lat, lon] = shot.kind === 'ride' ? shot.at : [1.28805, 103.85437];
    const facing = shot.kind === 'ride' ? shot.heading : 168;
    const { seconds, way } = TIMELINE.find((part) => part.name === name)!;
    await page.goto(`${url}?paused&quality=high&at=${lat},${lon}&heading=${facing}&time=${shot.time}`);
    await page.waitForFunction(() => window.app, null, { timeout: 120_000 });
    const began = Date.now();
    await page.evaluate(prepare, { shot, seconds, way, route: shot.kind === 'ride' ? shot.through.map(toWorld) : [], fps: FPS });
    const loaded = Date.now();
    const frames = Math.round(seconds * FPS);
    for (let n = 0; n < frames; n++) {
      // The water mirrors what was there up to three pictures ago, so those are drawn as well.
      const draw = every - 1 - ((n + every - 1) % every) < 4;
      const picture = await page.evaluate(([i, d, k]) => window.film!.frame(i, d, k), [n, draw, n % every === 0] as [number, boolean, boolean]);
      if (picture) writeFileSync(join(folder, `${String(n / every).padStart(4, '0')}.jpg`), Buffer.from(picture.slice(picture.indexOf(',') + 1), 'base64'));
    }
    const { x, z, heading, speed } = await page.evaluate(() => {
      const { position, heading, speed } = window.app!.rider;
      return { x: position.x, z: position.z, heading, speed };
    }, null);
    console.log(`${name}: ready in ${((loaded - began) / 1000).toFixed(0)} s, ${Math.ceil(frames / every)} pictures in ${((Date.now() - loaded) / 1000).toFixed(0)} s. The rider ends at ${x.toFixed(1)}, ${z.toFixed(1)}, facing ${((heading * 180) / Math.PI).toFixed(0)}, at ${speed.toFixed(1)} m/s.`);
    await page.close();
  }
} finally {
  await browser.close();
  close();
}
