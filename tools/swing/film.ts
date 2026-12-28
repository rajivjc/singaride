/**
 * Films the swinging try-out from the app itself, one frame at a time. Needs `npm run build`
 * first, and Playwright with a Chromium.
 *
 *     node tools/swing/film.ts                                  every shot, into film/<shot>/
 *     node tools/swing/film.ts gap --every 15 --size 960x540    two small pictures a second, to check a route
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { serve } from '../speed/server.ts';
import { svy21ToWgs84, worldToSvy21 } from '../../src/world/grid.ts';
import type { App } from '../../src/core/app.ts';
import { FPS, SHOTS, type Shot } from './shots.ts';

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: 'string', default: 'film' },
    size: { type: 'string', default: '1920x1080' },
    every: { type: 'string', default: '1' },
    time: { type: 'string' },
    /** Only these frames, as from-to, so that several machines or pages can share a shot. */
    frames: { type: 'string' },
  },
});
const [width, height] = options.size.split('x').map(Number) as [number, number];
const every = Number(options.every);

interface Page {
  goto(url: string): Promise<unknown>;
  on(event: 'pageerror', fn: (e: Error) => void): void;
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

interface SwingFilm {
  frame(draw: boolean, keep: boolean): Promise<string | null>;
  /** What happened, for the sound: seconds, what, and the speed at every frame. */
  log: { events: [number, string][]; speeds: number[] };
}
declare global {
  interface Window {
    swingFilm?: SwingFilm;
  }
}

/** Runs in the page: loads everything around the shot, then lets the otter go. */
async function prepare({ shot, fps }: { shot: Shot; fps: number }): Promise<void> {
  const app = window.app as App;
  const swing = window.swing!;
  const { renderer, camera } = app;
  const { render } = renderer;
  const pause = (ms = 8): Promise<void> => new Promise((done) => setTimeout(done, ms));
  const skip: typeof render = (scene, view) => {
    if (scene !== app.scene) render.call(renderer, scene, view);
  };
  renderer.render = skip;
  const [x, y, z] = shot.at;
  const heading = (shot.heading * Math.PI) / 180;
  const put = (): void => {
    swing.place(x, y, z, heading);
    if (shot.velocity) {
      swing.physics.velocity.set(...shot.velocity);
      swing.physics.mode = 'air';
    }
  };
  for (let quiet = 0, i = 0; quiet < 90 && i < 8000; i++) {
    app.step(0.002);
    swing.start();
    put();
    await pause();
    const { ready, pending } = app.world.streamer.counts;
    quiet = ready > 5 && pending === 0 && swing.prepare() === 0 ? quiet + 1 : 0;
  }
  // The street gets going, and the otter stands still meanwhile.
  for (let i = 0; i < 60; i++) {
    app.step(1 / fps);
    put();
    await pause();
  }
  swing.otter.reset();
  put();
  const { Pilot } = swing;
  swing.pilot = new Pilot(shot.through, shot.end);
  const log: SwingFilm['log'] = { events: [], speeds: [] };
  let n = 0;
  const { onHappening } = swing.physics;
  swing.physics.onHappening = (what) => {
    onHappening(what);
    log.events.push([n / fps, what]);
  };
  // After the otter has moved, whoever reads where the rider is gets the view of the film.
  if (shot.camera) {
    const { from, to, seconds, fov, lift } = shot.camera;
    const { update } = swing.view;
    swing.view.update = (dt, physics, floor) => {
      update.call(swing.view, dt, physics, floor);
      const t = Math.min(1, n / fps / seconds);
      const s = t * t * (3 - 2 * t);
      const [turn, up, away] = [0, 1, 2].map((k) => from[k]! + (to[k]! - from[k]!) * s) as [number, number, number];
      const a = heading + (turn * Math.PI) / 180;
      const p = swing.physics.position;
      const at = { x: p.x, y: p.y + lift, z: p.z };
      camera.position.set(at.x + Math.sin(a) * away, at.y + up, at.z - Math.cos(a) * away);
      camera.lookAt(at.x, at.y, at.z);
      camera.fov = fov;
      camera.updateProjectionMatrix();
    };
  }
  window.swingFilm = {
    log,
    async frame(draw, keep) {
      renderer.render = draw ? render : skip;
      app.step(1 / fps);
      n++;
      log.speeds.push(swing.physics.mode === 'ground' ? 0 : swing.physics.speed);
      const picture = keep ? renderer.domElement.toDataURL('image/jpeg', 0.95) : null;
      await pause(draw ? 2 : 6);
      return picture;
    },
  };
}

const names = positionals.length ? positionals : Object.keys(SHOTS);
const { url, close } = await serve('dist');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  await Promise.all(names.map(async (name) => {
    const shot = SHOTS[name];
    if (!shot) throw new Error(`There is no shot called ${name}. Choose from ${Object.keys(SHOTS).join(', ')}.`);
    const folder = join(options.out, name);
    if (!options.frames) rmSync(folder, { recursive: true, force: true });
    mkdirSync(folder, { recursive: true });
    const page = await browser.newPage({ viewport: { width, height } });
    page.on('pageerror', (e) => console.error(name, e));
    // The same shot has the same people and cars each time it is filmed.
    await page.addInitScript(() => {
      let state = 1;
      Math.random = () => {
        state = (state * 48271) % 2147483647;
        return state / 2147483647;
      };
    });
    const { e, n } = worldToSvy21(shot.at[0], shot.at[2]);
    const { lat, lon } = svy21ToWgs84(e, n);
    await page.goto(`${url}?paused&swing&quality=high&at=${lat},${lon}&heading=${shot.heading}&time=${options.time ?? shot.time}`);
    await page.waitForFunction(() => window.app && window.swing, null, { timeout: 120_000 });
    const began = Date.now();
    await page.evaluate(prepare, { shot, fps: FPS });
    const loaded = Date.now();
    const all = Math.round(shot.seconds * FPS);
    const [from, to] = options.frames ? options.frames.split('-').map(Number) as [number, number] : [0, all];
    for (let i = 0; i < Math.min(all, to); i++) {
      const kept = i >= from && i % every === 0;
      // The water mirrors what was there up to three pictures ago, so those are drawn as well.
      const draw = i >= from - 4 && every - 1 - ((i + every - 1) % every) < 4;
      const picture = await page.evaluate(([d, k]) => window.swingFilm!.frame(d, k), [draw, kept] as [boolean, boolean]);
      if (picture) writeFileSync(join(folder, `${String(i / every).padStart(4, '0')}.jpg`), Buffer.from(picture.slice(picture.indexOf(',') + 1), 'base64'));
    }
    const log = await page.evaluate(() => window.swingFilm!.log, null);
    writeFileSync(join(folder, 'log.json'), JSON.stringify(log));
    console.log(`${name}: ready in ${((loaded - began) / 1000).toFixed(0)} s, filmed in ${((Date.now() - loaded) / 1000).toFixed(0)} s.`, log.events.map(([t, what]) => `${t.toFixed(1)} ${what}`).join(', '));
    await page.close();
  }));
} finally {
  await browser.close();
  close();
}
