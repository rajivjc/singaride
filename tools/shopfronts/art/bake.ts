/**
 * Paints public/shopfronts/art.webp, every sign, menu and shop interior, and writes
 * tools/shopfronts/widths.ts.
 *
 *     npm install --prefix tools/shopfronts/art
 *     node tools/shopfronts/art/bake.ts
 *
 * `art-half.webp` is the same at half the size, for phones. `node tools/shopfronts/art/bake.ts half`
 * makes only that one, from the `art.webp` that is there.
 *
 * It draws in Chromium, because Tamil needs a browser's text shaping to come out
 * right. Playwright must be installed. The fonts are all under the SIL Open Font
 * License, and only pictures of their letters end up in the app.
 */
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  BOARD_GREY, GAP, ROOMS, SHEET, SIDE_NAMES, SLIM, SMALL, UPRIGHTS, WIDE, backCell, furnitureCell, halfCell, houseCells, sideCell, slimCell, smallCell, uprightCell, wideCell,
} from '../../../src/modules/shopfronts/atlas.ts';
import { HOUSE_WORDS, LANGUAGE, NAMES, TRADES } from '../catalogue.ts';

const here = import.meta.dirname;
const out = join(here, '../../../public/shopfronts/art.webp');
const outHalf = join(here, '../../../public/shopfronts/art-half.webp');
/** How much of its place the lettering of each half takes, for boards that fit their names. */
const widths = join(here, '../widths.ts');

interface Page {
  goto(url: string, options: { timeout: number }): Promise<unknown>;
  evaluate<T>(code: string): Promise<T>;
  on(event: string, fn: (value: unknown) => void): void;
}
interface Playwright { chromium: { launch(): Promise<{ newPage(): Promise<Page>; close(): Promise<void> }> } }
/** Playwright may be installed here or for the whole machine. */
function playwright(): Playwright {
  const require = createRequire(import.meta.url);
  try {
    return require('playwright') as Playwright;
  } catch {
    return require(join(execFileSync('npm', ['root', '-g'], { encoding: 'utf8' }).trim(), 'playwright')) as Playwright;
  }
}

const data = {
  sheet: SHEET, gap: GAP, quality: 0.86, grey: BOARD_GREY, houses: { words: HOUSE_WORDS, areas: houseCells() }, languages: LANGUAGE,
  halves: [...NAMES, ...TRADES], places: [...NAMES, ...TRADES].map((_, i) => halfCell(i)),
  trades: TRADES.slice(0, UPRIGHTS), uprights: TRADES.slice(0, UPRIGHTS).map((_, i) => uprightCell(i)),
  small: SMALL.map((name) => [name, smallCell(name)]),
  slim: SLIM.map((name) => [name, slimCell(name)]),
  wide: WIDE.map((name) => [name, wideCell(name)]),
  rooms: ROOMS.map(({ name }, i) => ({ name, back: backCell(i), furniture: furnitureCell(i) })),
  sides: SIDE_NAMES.map((name) => [name, sideCell(ROOMS.findIndex((r) => r.side === name))]),
};

/** Shrinks a picture as the painting page would, and gives it as WebP. */
async function makeHalf(tab: Page, picture: Buffer): Promise<void> {
  const half = await tab.evaluate<string>(`(async () => {
    const file = await (await fetch('data:image/webp;base64,${picture.toString('base64')}')).blob();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = ${SHEET / 2};
    const context = canvas.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.drawImage(await createImageBitmap(file), 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/webp', ${data.quality});
  })()`);
  const bytes = Buffer.from(half.split(',')[1]!, 'base64');
  await writeFile(outHalf, bytes);
  console.log(`${outHalf}: ${Math.round(bytes.length / 1024)} KB`);
}

if (process.argv[2] === 'half') {
  const browser = await playwright().chromium.launch();
  await makeHalf(await browser.newPage(), await readFile(out));
  await browser.close();
  process.exit();
}

const fonts = join(here, 'node_modules/@fontsource');
const links: string[] = [];
for (const family of await readdir(fonts)) {
  const files = await readdir(join(fonts, family));
  const wanted = files.filter((f) => /^(400|600|700|800|900)\.css$/.test(f));
  links.push(...wanted.map((f) => `<link rel="stylesheet" href="${pathToFileURL(join(fonts, family, f)).href}">`));
}
const paint = await readFile(join(here, 'paint.js'), 'utf8');
const html = `<!doctype html><meta charset="utf-8">${links.join('\n')}<canvas id="sheet"></canvas>
<script type="text/plain" id="source">${paint}</script><script>const data = ${JSON.stringify(data)};</script><script>${paint}</script>`;
const page = join(here, 'sheet.tmp.html');
await writeFile(page, html);
const browser = await playwright().chromium.launch();
try {
  const tab = await browser.newPage();
  tab.on('pageerror', (error) => console.error(error));
  // Painting keeps the page too busy to report that it has loaded.
  await tab.goto(pathToFileURL(page).href, { timeout: 0 });
  const painted = await tab.evaluate<{ picture: string; used: number[]; houses: Record<string, number[]> }>('window.painted');
  const picture = Buffer.from(painted.picture.split(',')[1]!, 'base64');
  await writeFile(out, picture);
  await makeHalf(tab, picture);
  await writeFile(widths, `import type { Cell } from '../../src/modules/shopfronts/atlas.ts';\n\n/** Written by art/bake.ts: how much of its place on the sheet each name and then each trade takes. */\nexport const WIDTHS: readonly number[] = [\n${painted.used.reduce((s, v, i) => `${s}${i % 16 ? ' ' : '  '}${v},${i % 16 === 15 ? '\n' : ''}`, '').trimEnd()}\n];\n\n/** Where each word for the names of office buildings is on the sheet: x, y, width and height. */\nexport const HOUSE_CELLS: Readonly<Record<string, Cell>> = {\n${Object.entries(painted.houses).map(([word, at]) => `  '${word}': [${at.join(', ')}],\n`).join('')}};\n`);
  console.log(`${out}: ${Math.round(picture.length / 1024)} KB`);
} finally {
  await browser.close();
  await rm(page, { force: true });
}
