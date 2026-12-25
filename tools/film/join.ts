/**
 * Joins the filmed shots into the clip, puts the music under it, and a sign with the address over
 * the end. Needs `node tools/film/film.ts` first, and ffmpeg.
 *
 *     node tools/film/join.ts --music track.wav --out clip.mp4
 */
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { FPS, SIGN, TIMELINE, TOTAL } from './shots.ts';

const { values: options } = parseArgs({
  options: {
    from: { type: 'string', default: 'film' },
    address: { type: 'string', default: 'singaride.com' },
    music: { type: 'string' },
    out: { type: 'string', default: 'clip.mp4' },
  },
});

interface Browser {
  newPage(options: object): Promise<{
    setContent(html: string): Promise<void>;
    evaluate<R>(fn: () => R | Promise<R>): Promise<R>;
    screenshot(options: object): Promise<Buffer>;
  }>;
  close(): Promise<void>;
}
const { chromium } = createRequire(import.meta.url)('playwright') as { chromium: { launch(): Promise<Browser> } };

const probe = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', join(options.from, TIMELINE[0]!.name, '0000.jpg')], { encoding: 'utf8' });
const [width, height] = probe.stdout.trim().split(',').map(Number) as [number, number];

/** A street sign, as in the app, on a clear picture as large as the clip. */
async function drawSign(file: string): Promise<void> {
  const font = readFileSync(new URL('../../src/modules/screens/fonts/overpass.woff2', import.meta.url)).toString('base64');
  const address = options.address.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.setContent(`<style>
      @font-face { font-family: Overpass; src: url(data:font/woff2;base64,${font}); font-weight: 100 900; }
      html { font: 600 ${height / 100}px Overpass; }
      body { margin: 0; height: 100vh; position: relative; color: #fff; }
      main { position: absolute; left: 50%; top: 71%; transform: translate(-50%, -50%); text-align: center; white-space: nowrap;
        background: #00694b; border-radius: 2.4rem; padding: 1rem; box-shadow: 0 .6rem 3rem #0007; }
      div { border: .5rem solid #ffffffe6; border-radius: 1.7rem; padding: 2.4rem 4.4rem 1.8rem; }
      h1 { font-size: 6.4rem; font-weight: 800; line-height: 1; margin: 0 0 1.2rem; }
      p { font-size: 4rem; line-height: 1.1; margin: 0; }
      small { position: absolute; right: 2.4rem; bottom: 1.8rem; font-size: 1.8rem; opacity: .8; }
    </style><main><div><h1>Ride Around Singapore</h1><p>${address}</p></div></main><small>Map data © OpenStreetMap contributors</small>`);
    await page.evaluate(() => document.fonts.ready.then(() => {}));
    writeFileSync(file, await page.screenshot({ omitBackground: true }));
  } finally {
    await browser.close();
  }
}

const sign = join(options.from, 'sign.png');
await drawSign(sign);

const inputs: string[] = [];
const filters: string[] = [];
let picture = '0:v';
TIMELINE.forEach(({ name, start, fade }, i) => {
  inputs.push('-framerate', `${FPS}`, '-i', join(options.from, name, '%04d.jpg'));
  if (i === 0) return;
  filters.push(`[${picture}][${i}:v]xfade=transition=fade:duration=${fade}:offset=${start.toFixed(3)}[v${i}]`);
  picture = `v${i}`;
});
inputs.push('-loop', '1', '-framerate', `${FPS}`, '-t', `${TOTAL}`, '-i', sign);
filters.push(`[${TIMELINE.length}:v]format=rgba,fade=in:st=${TOTAL - SIGN.seconds}:d=${SIGN.fade}:alpha=1[sign]`);
filters.push(`[${picture}][sign]overlay=format=auto:shortest=1,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[v]`);
// A little quieter, because the encoder can push the loudest moments over the top.
const sound = options.music ? ['-map', `${TIMELINE.length + 1}:a`, '-af', 'volume=-1dB', '-ar', '48000', '-c:a', 'aac', '-b:a', '256k'] : [];
if (options.music) inputs.push('-i', options.music);

const { status } = spawnSync('ffmpeg', [
  '-y', '-loglevel', 'error', ...inputs, '-filter_complex', filters.join(';'), '-map', '[v]', ...sound,
  '-c:v', 'libx264', '-preset', 'slow', '-crf', '18', '-maxrate', '18M', '-bufsize', '18M', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
  '-movflags', '+faststart', '-t', `${TOTAL}`, options.out,
], { stdio: 'inherit' });
if (status !== 0) throw new Error('ffmpeg could not join the shots');
console.log(`Wrote ${options.out}: ${TOTAL.toFixed(1)} s, ${width}x${height}.`);
