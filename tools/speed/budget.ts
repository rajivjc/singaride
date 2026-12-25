/**
 * Checks a place or the tiles against the drawing budget in budget.json, to find out on any
 * computer whether a change is likely to stay smooth. Needs `npm run build` first.
 *
 *     npm run budget                                      every tile
 *     npm run budget -- --tiles 119_136,120_136           some tiles
 *     npm run budget -- --at 1.3343,103.8495              a place, looking four ways
 *     npm run budget -- --at 1.3343,103.8495 --heading 20 --time night
 *
 * Landmarks are checked by `npm run buildings`. See README.md for how far to trust this.
 */
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { svy21ToTile, tileId, wgs84ToSvy21 } from '../../src/world/grid.ts';
import { Packs } from '../../src/world/packs.ts';
import { unpackTile } from '../../src/world/tilefile.ts';
import { countViews, HEADINGS, LAPTOP, SOFTWARE, type Drawn } from './count.ts';
import { serve } from './server.ts';

const { values: options } = parseArgs({
  options: {
    dist: { type: 'string', default: 'dist' },
    at: { type: 'string' },
    tiles: { type: 'string' },
    heading: { type: 'string' },
    time: { type: 'string', default: 'day' },
  },
});

const PACKS = join(options.dist, 'packs');
if (!existsSync(join(PACKS, 'index.json'))) {
  console.error(`There is no map in ${options.dist}, so there is nothing to check. Run the whole of \`npm run build\` first: \`vite build\` alone leaves the map out.`);
  process.exit(1);
}
/** The map as the published app reads it. */
const map = new Packs(PACKS, {
  file: async (path) => new Uint8Array(readFileSync(path)).buffer,
  json: async (path) => JSON.parse(readFileSync(path, 'utf8')) as unknown,
});

/** What to aim for, and the most there may be. */
type Limit = [aim: number, most: number];
const budget = JSON.parse(readFileSync(join(import.meta.dirname, 'budget.json'), 'utf8')) as {
  view: Record<'triangles' | 'draws' | 'redrawTriangles' | 'redrawDraws', Limit>;
  viewParts: Record<string, Drawn>;
  picturesMB: Limit;
  tile: Record<string, { kB: Limit; triangles: Limit }>;
};

/** Above the aim, for a view as a whole. Only a real computer can say whether that is still smooth. */
const time: string[] = [];
/** Above the aim, for a part of something. */
const large: string[] = [];
const over: string[] = [];
const show = (n: number): string => Math.round(n).toLocaleString('en');
function check(what: string, value: number, [aim, most]: Limit, unit: string, above = large): void {
  if (value > most) over.push(`${what}: ${show(value)} ${unit}, at most ${show(most)}`);
  else if (value > aim) above.push(`${what}: ${show(value)} ${unit}, aim ${show(aim)}`);
}

/** Runs in the page before the app. Adds up the pictures handed to the graphics card, and what it draws into. */
function weighPictures(): void {
  const gl = WebGL2RenderingContext.prototype;
  const bytes = new Map<WebGLTexture | null, number>();
  (window as any).pictureBytes = () => [...bytes.values()].reduce((a, b) => a + b, 0);
  /** Bytes for each pixel, by format. Four for those not listed. */
  const each: Record<number, number> = {
    [gl.R8]: 1, [gl.RG8]: 2, [gl.DEPTH_COMPONENT16]: 2, [gl.R16F]: 2, [gl.RGBA16F]: 8, [gl.RGBA32F]: 16,
  };
  const bound: Record<number, number> = {
    [gl.TEXTURE_2D]: gl.TEXTURE_BINDING_2D, [gl.TEXTURE_CUBE_MAP]: gl.TEXTURE_BINDING_CUBE_MAP,
    [gl.TEXTURE_3D]: gl.TEXTURE_BINDING_3D, [gl.TEXTURE_2D_ARRAY]: gl.TEXTURE_BINDING_2D_ARRAY,
  };
  const { texStorage2D, texStorage3D, deleteTexture } = gl;
  const note = (context: WebGL2RenderingContext, target: number, levels: number, format: number, w: number, h: number, layers: (level: number) => number): void => {
    let n = 0;
    for (let i = 0; i < levels; i++) n += Math.max(1, w >> i) * Math.max(1, h >> i) * layers(i) * (each[format] ?? 4);
    bytes.set(context.getParameter(bound[target]!), n);
  };
  gl.texStorage2D = function (target, levels, format, w, h) {
    texStorage2D.call(this, target, levels, format, w, h);
    note(this, target, levels, format, w, h, () => (target === gl.TEXTURE_CUBE_MAP ? 6 : 1));
  };
  gl.texStorage3D = function (target, levels, format, w, h, d) {
    texStorage3D.call(this, target, levels, format, w, h, d);
    note(this, target, levels, format, w, h, (level) => (target === gl.TEXTURE_3D ? Math.max(1, d >> level) : d));
  };
  gl.deleteTexture = function (texture) {
    bytes.delete(texture);
    deleteTexture.call(this, texture);
  };
}

async function checkViews(at: string): Promise<void> {
  // An empty place would always pass.
  const [lat, lon] = at.split(',').map(Number) as [number, number];
  const { e, n } = wgs84ToSvy21(lat, lon);
  const { tx, ty } = svy21ToTile(e, n);
  const { tiles } = await map.index('ground');
  if (!tiles.includes(tileId(tx, ty))) {
    over.push(`There is no ground at ${at} in this build (tile ${tileId(tx, ty)})`);
    return;
  }
  const { chromium } = createRequire(import.meta.url)('playwright');
  const server = await serve(options.dist);
  const browser = await chromium.launch(SOFTWARE);
  try {
    const page = await (await browser.newContext(LAPTOP)).newPage();
    page.on('pageerror', (e: Error) => over.push(`Error in the page: ${e.message}`));
    await page.addInitScript(weighPictures);
    await page.goto(`${server.url}?paused&quality=high&time=${options.time}&at=${at}`);
    await page.waitForFunction(() => (window as any).app, null, { timeout: 90_000 });
    const headings = options.heading === undefined ? HEADINGS : [Number(options.heading)];
    const { views } = await page.evaluate(`(${countViews.toString()})(${JSON.stringify([lat, lon])}, ${JSON.stringify(headings)})`);
    for (const { heading, by } of views as { heading: number; by: Record<string, Drawn> }[]) {
      const { 'still-shadows': redraw, ...rest } = by;
      const parts = Object.entries(rest).sort((a, b) => b[1].triangles - a[1].triangles);
      const triangles = parts.reduce((n, [, d]) => n + d.triangles, 0);
      const draws = parts.reduce((n, [, d]) => n + d.draws, 0);
      console.log(`Facing ${heading}: ${show(triangles)} triangles, ${draws} draws. A redraw of the still shadows adds up to ${show(redraw!.triangles)} and ${redraw!.draws}.`);
      console.log(`  most of it: ${parts.slice(0, 6).map(([name, d]) => `${name} ${show(d.triangles)} in ${d.draws}`).join(', ')}`);
      const facing = `Facing ${heading}`;
      check(facing, triangles, budget.view.triangles, 'triangles', time);
      check(facing, draws, budget.view.draws, 'draws', time);
      check(`${facing}, redrawing shadows`, redraw!.triangles, budget.view.redrawTriangles, 'triangles');
      check(`${facing}, redrawing shadows`, redraw!.draws, budget.view.redrawDraws, 'draws');
      for (const [name, limit] of Object.entries(budget.viewParts)) {
        const drawn = rest[name];
        if (!drawn) continue;
        // One part may take more where the others take less, so this never fails by itself.
        check(`${facing}, ${name}`, drawn.triangles, [limit.triangles, Infinity], 'triangles');
        check(`${facing}, ${name}`, drawn.draws, [limit.draws, Infinity], 'draws');
      }
    }
    const pictures = (await page.evaluate(() => (window as any).pictureBytes())) / 1e6;
    console.log(`Pictures in graphics memory: ${show(pictures)} MB`);
    check('Pictures in graphics memory', pictures, budget.picturesMB, 'MB', time);
  } finally {
    await browser.close();
    server.close();
  }
}

async function checkTiles(): Promise<void> {
  const wanted = options.tiles?.split(',');
  const { tiles: ground } = await map.index('ground');
  for (const id of wanted ?? []) if (!ground.includes(id)) over.push(`There is no tile ${id} in this build`);
  for (const [layer, limit] of Object.entries(budget.tile)) {
    const { tiles } = await map.index(layer);
    const ids = tiles.filter((id) => !wanted || wanted.includes(id));
    let [kB, most] = [0, 0];
    for (const id of ids) {
      const file = await map.file(layer, id);
      // Opening the file may empty it.
      const size = file.byteLength / 1000;
      const tile = await unpackTile(file);
      const triangles = (tile.meshes ?? []).reduce((n, m) => n + (m.shadowOnly ? 0 : m.index.length / 3), 0);
      const name = `${layer}/${id}`;
      check(name, size, limit.kB, 'kB');
      check(name, triangles, limit.triangles, 'triangles');
      kB = Math.max(kB, size);
      most = Math.max(most, triangles);
    }
    console.log(`${layer.padEnd(18)} ${ids.length} tiles, largest ${show(kB)} kB, most ${show(most)} triangles`);
  }
}

await (options.at ? checkViews(options.at) : checkTiles());

if (large.length) {
  console.log(`\nAbove the aim, which is fine where there is a reason for it:\n  ${large.slice(0, 20).join('\n  ')}`);
  if (large.length > 20) console.log(`  and ${large.length - 20} more. Name your own with --tiles to see them all.`);
}
if (time.length) console.log(`\nHave this timed on a real computer:\n  ${time.join('\n  ')}`);
if (over.length) console.log(`\nNot within the budget:\n  ${over.join('\n  ')}`);
if (!large.length && !time.length && !over.length) console.log('\nWithin the budget.');
process.exitCode = over.length ? 1 : 0;
