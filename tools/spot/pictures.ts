/**
 * Takes the pictures for "Find this spot" from the app itself. Needs `npm run build` first, and
 * Playwright with a Chromium.
 *
 *     node tools/spot/pictures.ts          every picture in public/spot/, and the sheet for the list
 *     node tools/spot/pictures.ts 3 7      only these, and the sheet
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { App } from '../../src/core/app.ts';
import { ASPECT } from '../../src/modules/spot/code.ts';
import { pictureOf, SHEET, SPOTS, type Spot } from '../../src/modules/spot/spots.ts';
import { svy21ToWgs84, worldToSvy21 } from '../../src/world/grid.ts';
import { serve } from '../speed/server.ts';

const WIDTH = 640;
const HEIGHT = WIDTH / ASPECT;
/** Pixels across one of them on the sheet. */
const SMALL = 280;
const AT_ONCE = 3;

interface Page {
  goto(url: string): Promise<unknown>;
  waitForFunction(fn: () => unknown, arg: null, options: object): Promise<unknown>;
  evaluate<A, R>(fn: (arg: A) => R | Promise<R>, arg: A): Promise<R>;
  close(): Promise<void>;
}
interface Browser {
  newPage(options?: object): Promise<Page>;
  close(): Promise<void>;
}
const { chromium } = createRequire(import.meta.url)('playwright') as { chromium: { launch(o: object): Promise<Browser> } };

const only = process.argv.slice(2).map(Number);
const left = SPOTS.filter(({ id }) => only.length === 0 || only.includes(id));
const save = (path: string, url: string): void => writeFileSync(path, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));
mkdirSync('public/spot', { recursive: true });
const { url, close } = await serve('dist');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    for (let spot = left.shift(); spot; spot = left.shift()) await take(spot);
  }));
  await sheet();
} finally {
  await browser.close();
  close();
}

async function take(spot: Spot): Promise<void> {
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
  const { e, n } = worldToSvy21(spot.x, spot.z);
  const { lat, lon } = svy21ToWgs84(e, n);
  await page.goto(`${url}?paused&quality=high&time=morning&at=${lat},${lon}&heading=${spot.heading}`);
  await page.waitForFunction(() => window.app, null, { timeout: 60_000 });
  const picture = await page.evaluate(async ({ spot, width, height }) => {
    const app = window.app as App;
    const { renderer, camera } = app;
    const { render } = renderer;
    // Tiles, people and cars come without drawing, which takes seconds here.
    renderer.render = () => {};
    for (let quiet = 0, i = 0; quiet < 90 && i < 4000; i++) {
      app.step(1 / 30);
      await new Promise((done) => setTimeout(done, 8));
      const { ready, pending } = app.world.streamer.counts;
      quiet = ready > 5 && pending === 0 ? quiet + 1 : 0;
    }
    renderer.render = render;
    // Photo mode takes over the camera from wherever it is.
    camera.position.set(spot.x, spot.y, spot.z);
    camera.rotation.set((spot.pitch * Math.PI) / 180, (-spot.heading * Math.PI) / 180, 0, 'YXZ');
    camera.fov = spot.fov;
    dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP' }));
    // The water mirrors things from the second frame.
    for (let i = 0; i < 3; i++) {
      app.step(1 / 30);
      await new Promise((done) => requestAnimationFrame(done));
    }
    const drawn = app.takePicture({ width: width * 2, height: height * 2, fov: spot.fov });
    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    const context = canvas.getContext('2d')!;
    context.imageSmoothingQuality = 'high';
    context.drawImage(drawn, 0, 0, width, height);
    return canvas.toDataURL('image/webp', 0.78);
  }, { spot, width: WIDTH, height: HEIGHT });
  save(`public/${pictureOf(spot)}`, picture);
  console.log(`${spot.id} ${spot.name}`);
  await page.close();
}

/** All of them small and in one file, in the order of the list. */
async function sheet(): Promise<void> {
  const page = await browser.newPage();
  const pictures = SPOTS.map((spot) => `data:image/webp;base64,${readFileSync(`public/${pictureOf(spot)}`).toString('base64')}`);
  const drawn = await page.evaluate(async ({ pictures, columns, width, height }) => {
    const canvas = Object.assign(document.createElement('canvas'), { width: columns * width, height: Math.ceil(pictures.length / columns) * height });
    const context = canvas.getContext('2d')!;
    context.imageSmoothingQuality = 'high';
    for (const [i, src] of pictures.entries()) {
      const image = new Image();
      image.src = src;
      await image.decode();
      context.drawImage(image, (i % columns) * width, Math.floor(i / columns) * height, width, height);
    }
    return canvas.toDataURL('image/webp', 0.7);
  }, { pictures, columns: SHEET.columns, width: SMALL, height: SMALL / ASPECT });
  save(`public/${SHEET.url}`, drawn);
  await page.close();
}
