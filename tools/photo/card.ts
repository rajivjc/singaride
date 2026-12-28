/**
 * Makes the picture that shows when the app's address is posted, from the app itself. Needs
 * `npm run build` first, and Playwright with a Chromium.
 *
 *     node tools/photo/card.ts                    writes public/photo/card.jpg
 *     node tools/photo/card.ts --out try.jpg --at 1.28674,103.85446 --view -2.2,4.2,-1,112,-13.8,40 --time night
 *
 *     node tools/photo/card.ts --landmarks                makes every picture in public/photo/places/ again
 *     node tools/photo/card.ts --landmarks esplanade      only this one
 *
 * `view` is metres east, above and south of the rider, then heading, pitch and lens in degrees,
 * as in a link from photo mode.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname } from 'node:path';
import { parseArgs } from 'node:util';
import type { App } from '../../src/core/app.ts';
import { LANDMARKS } from '../../src/modules/photo/landmarks.ts';
import { serve } from '../speed/server.ts';

const { values: options, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: 'string', default: 'public/photo/card.jpg' },
    at: { type: 'string', default: '1.28672,103.85451' },
    heading: { type: 'string', default: '105' },
    view: { type: 'string', default: '-5,1.9,-1.6,100,-3,44' },
    time: { type: 'string', default: 'dusk' },
    landmarks: { type: 'boolean', default: false },
  },
});

/** Where the picture of each landmark is taken from: `at`, `heading` and `view`, as above. */
const VIEWS: Record<string, [at: string, heading: string, view: string]> = {
  'merlion-park': ['1.28674,103.85446', '112', '24,3,9,300,6,44'],
  'marina-bay-sands': ['1.28172,103.85463', '108', '90,4,-5,65,7,34'],
  'gardens-by-the-bay': ['1.28242,103.86293', '95', '0,2,0,95,14,60'],
  'singapore-flyer': ['1.28876,103.86384', '310', '8,2,12,318,27,74'],
  'fort-canning': ['1.29509,103.84761', '264', '0,3.2,0,264,5,50'],
  'labrador-park': ['1.26532,103.80386', '222', '0,2.2,0,222,3,52'],
  sembawang: ['1.45808,103.83473', '12', '0,2.1,0,12,8,58'],
  esplanade: ['1.28896,103.85549', '135', '40,3,80,338,8,42'],
  'pagoda-street': ['1.28348,103.84421', '120', '0,2.2,0,120,5,55'],
  'sultan-mosque': ['1.30147,103.85971', '325', '-37,4,-50,318,16,58'],
  'tan-teng-niah': ['1.30712,103.85113', '275', '0,2.2,0,256,9,58'],
  'orchard-road': ['1.30501,103.83245', '222', '0,2.5,0,200,14,60'],
  'dragon-playground': ['1.33187,103.85421', '45', '5.5,1.8,-4,32,8,52'],
  'old-changi-hospital': ['1.39048,103.98105', '318', '-14,2.2,-17,303,11,60'],
};

interface Card {
  out: string;
  at: string;
  heading: string;
  view: string;
  time: string;
  /** The lines on the street sign. */
  sign: string[];
  /** A smaller line under them. */
  under?: string;
}

/** In two lines if it is long, broken where they are most alike. */
function inLines(name: string): string[] {
  if (name.length < 15) return [name];
  const words = name.split(' ');
  const splits = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')]);
  return splits.sort((a, b) => Math.max(...a.map((l) => l.length)) - Math.max(...b.map((l) => l.length)))[0]!;
}

const cards: Card[] = options.landmarks
  ? LANDMARKS.filter(({ slug }) => !positionals.length || positionals.includes(slug)).map(({ slug, place, time }) => {
      const [at, heading, view] = VIEWS[slug]!;
      return { out: `public/photo/places/${slug}.jpg`, at, heading, view, time, sign: inLines(place.name), under: 'Ride Around Singapore' };
    })
  : [{ ...options, sign: ['Ride Around', 'Singapore'] }];

const WIDTH = 1200;
const HEIGHT = 630;

interface Browser {
  newPage(options: object): Promise<{
    goto(url: string): Promise<unknown>;
    waitForFunction(fn: () => unknown, arg: null, options: object): Promise<unknown>;
    evaluate<A, R>(fn: (arg: A) => R | Promise<R>, arg: A): Promise<R>;
    close(): Promise<void>;
  }>;
  close(): Promise<void>;
}
const { chromium } = createRequire(import.meta.url)('playwright') as { chromium: { launch(o: object): Promise<Browser> } };

const { url, close } = await serve('dist');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  for (const card of cards) await make(card);
} finally {
  await browser.close();
  close();
}

async function make(card: Card): Promise<void> {
  const page = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
  await page.goto(`${url}?paused&quality=high&at=${card.at}&heading=${card.heading}&time=${card.time}`);
  await page.waitForFunction(() => window.app, null, { timeout: 60_000 });
  const picture = await page.evaluate(async ({ view, width, height, sign, under }) => {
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
    context.font = letters;
    const [left, top, pad] = [44, 42, 30];
    const small = '700 27px Overpass';
    let across = Math.max(...sign.map((line) => context.measureText(line).width));
    if (under) {
      await document.fonts.load(small);
      context.font = small;
      across = Math.max(across, context.measureText(under).width);
      context.font = letters;
    }
    across += pad * 2;
    const down = 54 + sign.length * 68 + (under ? 38 : 0);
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
    sign.forEach((line, i) => context.fillText(line, left + pad, top + 81 + i * 68));
    if (under) {
      context.font = small;
      context.fillText(under, left + pad, top + 57 + sign.length * 68);
    }
    context.font = '600 15px Overpass';
    context.textAlign = 'right';
    context.shadowColor = '#000a';
    context.shadowBlur = 6;
    context.fillStyle = '#ffffffc0';
    context.fillText('Map data © OpenStreetMap contributors', width - 22, height - 20);
    return canvas.toDataURL('image/jpeg', 0.88);
  }, { view: card.view.split(',').map(Number), width: WIDTH, height: HEIGHT, sign: card.sign, under: card.under });
  mkdirSync(dirname(card.out), { recursive: true });
  writeFileSync(card.out, Buffer.from(picture.slice(picture.indexOf(',') + 1), 'base64'));
  console.log(`Wrote ${card.out}`);
  await page.close();
}
