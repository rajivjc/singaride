/**
 * Makes the picture that shows when the app's address is posted, from the app itself. Needs
 * `npm run build` first, and Playwright with a Chromium.
 *
 *     node tools/photo/card.ts                    writes public/photo/card.jpg
 *     node tools/photo/card.ts --out try.jpg --at 1.28674,103.85446 --view -2.2,4.2,-1,112,-13.8,40 --time night
 *
 * `view` is metres east, above and south of the rider, then heading, pitch and lens in degrees,
 * as in a link from photo mode.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import type { App } from '../../src/core/app.ts';
import { serve } from '../speed/server.ts';

const { values: options } = parseArgs({
  options: {
    out: { type: 'string', default: 'public/photo/card.jpg' },
    at: { type: 'string', default: '1.28672,103.85451' },
    heading: { type: 'string', default: '105' },
    view: { type: 'string', default: '-5,1.9,-1.6,100,-3,44' },
    time: { type: 'string', default: 'dusk' },
  },
});

const WIDTH = 1200;
const HEIGHT = 630;

interface Browser {
  newPage(options: object): Promise<{
    goto(url: string): Promise<unknown>;
    waitForFunction(fn: () => unknown, arg: null, options: object): Promise<unknown>;
    evaluate<A, R>(fn: (arg: A) => R | Promise<R>, arg: A): Promise<R>;
  }>;
  close(): Promise<void>;
}
const { chromium } = createRequire(import.meta.url)('playwright') as { chromium: { launch(o: object): Promise<Browser> } };

const { url, close } = await serve('dist');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
  await page.goto(`${url}?paused&quality=high&at=${options.at}&heading=${options.heading}&time=${options.time}`);
  await page.waitForFunction(() => window.app, null, { timeout: 60_000 });
  const picture = await page.evaluate(async ({ view, width, height }) => {
    const app = window.app as App;
    const { renderer, camera, rider } = app;
    const pause = (): Promise<void> => new Promise((done) => setTimeout(done, 8));
    // Tiles, people and cars come without drawing, which takes seconds here.
    const { render } = renderer;
    renderer.render = () => {};
    for (let quiet = 0, i = 0; quiet < 90 && i < 4000; i++) {
      app.step(1 / 30);
      await pause();
      const { ready, pending } = app.world.streamer.counts;
      quiet = ready > 5 && pending === 0 ? quiet + 1 : 0;
    }
    renderer.render = render;
    // Photo mode takes over the camera from wherever it is.
    const [east, up, south, heading, pitch, fov] = view as [number, number, number, number, number, number];
    camera.position.copy(rider.position).add({ x: east, y: up, z: south });
    camera.rotation.set((pitch * Math.PI) / 180, (-heading * Math.PI) / 180, 0, 'YXZ');
    camera.fov = fov;
    dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyP' }));
    // The water mirrors things from the second frame.
    for (let i = 0; i < 3; i++) {
      app.step(1 / 30);
      await new Promise((done) => requestAnimationFrame(done));
    }
    const drawn = app.takePicture({ width: width * 2, height: height * 2, fov });

    const canvas = Object.assign(document.createElement('canvas'), { width, height });
    const context = canvas.getContext('2d')!;
    context.imageSmoothingQuality = 'high';
    context.drawImage(drawn, 0, 0, width, height);
    const letters = '800 66px Overpass';
    await document.fonts.load(letters);
    // A street sign, as in the app.
    const lines = ['Ride Around', 'Singapore'];
    context.font = letters;
    const [left, top, pad] = [44, 42, 30];
    const across = Math.max(...lines.map((line) => context.measureText(line).width)) + pad * 2;
    const down = 190;
    context.save();
    context.shadowColor = '#0007';
    context.shadowBlur = 24;
    context.shadowOffsetY = 5;
    context.fillStyle = '#00694b';
    context.beginPath();
    context.roundRect(left, top, across, down, 22);
    context.fill();
    context.restore();
    context.strokeStyle = '#ffffffe6';
    context.lineWidth = 6;
    context.beginPath();
    context.roundRect(left + 9, top + 9, across - 18, down - 18, 15);
    context.stroke();
    context.fillStyle = '#fff';
    lines.forEach((line, i) => context.fillText(line, left + pad, top + 81 + i * 68));
    context.font = '600 15px Overpass';
    context.textAlign = 'right';
    context.shadowColor = '#000a';
    context.shadowBlur = 6;
    context.fillStyle = '#ffffffc0';
    context.fillText('Map data © OpenStreetMap contributors', width - 22, height - 20);
    return canvas.toDataURL('image/jpeg', 0.88);
  }, { view: options.view.split(',').map(Number), width: WIDTH, height: HEIGHT });
  mkdirSync(dirname(options.out), { recursive: true });
  writeFileSync(options.out, Buffer.from(picture.slice(picture.indexOf(',') + 1), 'base64'));
  console.log(`Wrote ${options.out}`);
} finally {
  await browser.close();
  close();
}
