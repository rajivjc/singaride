/**
 * Says what the built app costs: how much is downloaded before the ride can start,
 * and how much is drawn in the heaviest views, by layer and module. The numbers don't
 * depend on the computer, so they can be compared between two versions. Needs
 * `npm run build` first, and Playwright with a Chromium.
 *
 *     npm run speed -- --save before.json
 *     npm run speed -- --against before.json     also checks the limits for one change
 *
 * It does not measure frames per second. That takes a real graphics card.
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { countViews, HEADINGS, LAPTOP, SOFTWARE, type Drawn } from './count.ts';
import { PLACES } from './places.ts';
import { serve } from './server.ts';

const { values: options } = parseArgs({
  options: {
    dist: { type: 'string', default: 'dist' },
    save: { type: 'string' },
    against: { type: 'string' },
    /** Added to the page address, such as quality=low. */
    query: { type: 'string', default: '' },
  },
});

interface View extends Drawn {
  place: string;
  heading: number;
  by: Record<string, Drawn>;
}

interface Start {
  /** Kilobytes received before the rider is on the ground. What comes in after that isn't waited for. */
  kB: number;
  requests: number;
  /** Seconds until then on each connection. The processor is this computer's, slowed down for the phone. */
  seconds: Record<string, number>;
}

interface Report {
  start: Start;
  surroundingsMB: number;
  downloads: Record<string, number>;
  views: View[];
  /** Megabytes of shapes held in memory, at the worst place. */
  geometryMB: number;
}

const CONNECTIONS = {
  laptop: { megabits: 20, latency: 40, slower: 1 },
  phone: { megabits: 9, latency: 165, slower: 4 },
};

// Playwright isn't a dependency of the app, so it has no types here.
const { chromium } = createRequire(import.meta.url)('playwright');

const server = await serve(options.dist);
const address = (query: string): string => `${server.url}?${[query, options.query].filter(Boolean).join('&')}`;
const browser = await chromium.launch(SOFTWARE);

/** Everything a page receives, by top folder. */
async function received(page: any): Promise<Map<string, number>> {
  const session = await page.context().newCDPSession(page);
  await session.send('Network.enable');
  const urls = new Map<string, string>();
  const bytes = new Map<string, number>();
  session.on('Network.responseReceived', (e: any) => urls.set(e.requestId, e.response.url));
  session.on('Network.loadingFinished', (e: any) => {
    const url = urls.get(e.requestId);
    if (!url?.startsWith(server.url)) return;
    const parts = new URL(url).pathname.slice(1).split('/');
    const name = parts.length > 1 ? parts.slice(0, parts[0] === 'packs' ? 2 : 1).join('/') : 'page';
    bytes.set(name, (bytes.get(name) ?? 0) + e.encodedDataLength);
  });
  return bytes;
}

/** Music goes on arriving for as long as somebody rides, and nothing waits for it. It has a limit of its own. */
const MUSIC = 'music';
const sum = (bytes: Map<string, number>): number => [...bytes].reduce((n, [name, b]) => (name === MUSIC ? n : n + b), 0);

/** All the music for one time of day, in megabytes, at the time that has the most. */
function mostMusic(): { time: string; MB: number } {
  const folder = join(options.dist, MUSIC);
  const times = new Map<string, number>();
  for (const file of existsSync(folder) ? readdirSync(folder) : []) {
    const time = file.split('-')[0]!;
    times.set(time, (times.get(time) ?? 0) + statSync(join(folder, file)).size / 1e6);
  }
  return [...times].map(([time, MB]) => ({ time, MB })).reduce((a, b) => (b.MB > a.MB ? b : a), { time: '', MB: 0 });
}

async function start(connection: keyof typeof CONNECTIONS): Promise<{ kB: number; requests: number; seconds: number }> {
  const { megabits, latency, slower } = CONNECTIONS[connection];
  const context = await browser.newContext({ viewport: { width: 64, height: 36 } });
  const page = await context.newPage();
  // Without a graphics card, drawing would take most of the time and hide everything else.
  await page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype;
    gl.drawElements = gl.drawArrays = gl.drawElementsInstanced = gl.drawArraysInstanced = () => {};
  });
  const session = await page.context().newCDPSession(page);
  await session.send('Network.enable');
  await session.send('Network.emulateNetworkConditions', {
    offline: false, latency, downloadThroughput: (megabits * 1e6) / 8, uploadThroughput: (megabits * 1e6) / 8,
  });
  await session.send('Emulation.setCPUThrottlingRate', { rate: slower });
  await page.goto(address(''), { waitUntil: 'commit' });
  const seconds = await page.waitForFunction(
    () => performance.getEntriesByName('ready to draw')[0]?.startTime, null, { timeout: 90_000 },
  ).then((h: any) => h.jsonValue()) / 1000;
  const needed: number[] = await page.evaluate(() => {
    const until = performance.getEntriesByName('ground ready')[0]!.startTime;
    return performance.getEntriesByType('resource')
      .filter((r) => (r as PerformanceResourceTiming).responseEnd <= until)
      // Other packs come in at the same time, some runs more than others, but the ride doesn't wait for them.
      // The same goes for the clouds and sounds, which are half a megabyte each.
      .filter((r) => !/\/packs\/(?!ground\/).*\.pack$|\/look\/clouds[.-]|\/sound\//.test(r.name))
      .map((r) => (r as PerformanceResourceTiming).encodedBodySize);
  });
  const out = { kB: needed.reduce((a, b) => a + b, 0) / 1000, requests: needed.length, seconds };
  await context.close();
  return out;
}

const views: View[] = [];
let geometryMB = 0;
let downloads = new Map<string, number>();
async function count(): Promise<void> {
  const queue = [...PLACES];
  const work = async (): Promise<void> => {
    for (let place = queue.shift(); place; place = queue.shift()) {
      const context = await browser.newContext(LAPTOP);
      const page = await context.newPage();
      page.on('pageerror', (e: Error) => console.error(`${place!.name}: ${e.message}`));
      const bytes = await received(page);
      await page.goto(address(`paused&at=${place.at}`));
      await page.waitForFunction(() => (window as any).app, null, { timeout: 90_000 });
      const result = await page.evaluate(
        `(${countViews.toString()})(${JSON.stringify(place.at.split(',').map(Number))}, ${JSON.stringify(HEADINGS)})`,
      );
      for (const { heading, by } of result.views) {
        const parts = Object.values(by) as Drawn[];
        views.push({
          place: place.name, heading, by,
          triangles: parts.reduce((n, d) => n + d.triangles, 0),
          draws: parts.reduce((n, d) => n + d.draws, 0),
        });
      }
      geometryMB = Math.max(geometryMB, result.bytes / 1e6);
      if (sum(bytes) > sum(downloads)) downloads = bytes;
      await context.close();
    }
  };
  await Promise.all([work(), work(), work()]);
}

const laptop = await start('laptop');
const phone = await start('phone');
await count();
await browser.close();
server.close();

const report: Report = {
  start: { kB: laptop.kB, requests: laptop.requests, seconds: { laptop: laptop.seconds, phone: phone.seconds } },
  surroundingsMB: sum(downloads) / 1e6,
  downloads: Object.fromEntries([...downloads].sort((a, b) => b[1] - a[1])),
  views: views.sort((a, b) => b.triangles - a.triangles),
  geometryMB,
};
if (options.save) writeFileSync(options.save, JSON.stringify(report));

const thousands = (n: number): string => `${Math.round(n / 1000).toLocaleString('en')}k`;
const heaviest = report.views[0]!;
const most = report.views.reduce((a, b) => (b.draws > a.draws ? b : a));

console.log(`Before the ride can start: ${Math.round(report.start.kB)} kB in ${report.start.requests} files`);
console.log(`  about ${laptop.seconds.toFixed(1)} s on a 20 Mbit/s laptop, ${phone.seconds.toFixed(1)} s on a 9 Mbit/s phone, not counting any drawing`);
const music = mostMusic();
console.log(`With everything around the rider, at the largest place: ${report.surroundingsMB.toFixed(1)} MB`);
for (const [name, bytes] of Object.entries(report.downloads)) if (name !== MUSIC) console.log(`  ${name.padEnd(28)} ${Math.round(bytes / 1000)} kB`);
if (music.MB) console.log(`Music, a part at a time during the ride, not counted above: at most ${music.MB.toFixed(1)} MB for one time of day (${music.time})`);
console.log(`Shapes in memory, at the largest place: ${Math.round(report.geometryMB)} MB`);
console.log('Heaviest frame at each place, shadows and reflections included:');
for (const { name } of PLACES) {
  const v = report.views.find((view) => view.place === name)!;
  console.log(`  ${name.padEnd(18)} ${thousands(v.triangles).padStart(7)} triangles ${String(v.draws).padStart(5)} draws, facing ${v.heading}`);
}
console.log(`What the heaviest one (${heaviest.place}) is made of:`);
for (const [name, d] of Object.entries(heaviest.by).sort((a, b) => b[1].triangles - a[1].triangles)) {
  console.log(`  ${name.padEnd(18)} ${thousands(d.triangles).padStart(7)} triangles ${String(d.draws).padStart(5)} draws`);
}

// Each part of the app where it takes the most separate draws, however few triangles are in them.
const parts = new Map<string, { draws: number; view: View }>();
for (const view of report.views) {
  for (const [name, { draws }] of Object.entries(view.by)) {
    if (name !== 'still-shadows' && draws > (parts.get(name)?.draws ?? 0)) parts.set(name, { draws, view });
  }
}
console.log('Most draws of each part, reflections included:');
for (const [name, { draws, view }] of [...parts].sort((a, b) => b[1].draws - a[1].draws).filter(([, p]) => p.draws >= 10)) {
  console.log(`  ${name.padEnd(22)} ${String(draws).padStart(4)}, at ${view.place}, facing ${view.heading}`);
}

const limits = JSON.parse(readFileSync(join(import.meta.dirname, 'limits.json'), 'utf8'));
const over: string[] = [];
const check = (what: string, value: number, limit: number, unit: string): void => {
  if (value > limit) over.push(`${what}: ${Math.round(value * 10) / 10} ${unit}, limit ${limit}`);
};
check('Download before the ride', report.start.kB, limits.app.toRideKB, 'kB');
check('Download around the rider', report.surroundingsMB, limits.app.surroundingsMB, 'MB');
check(`Music for one time of day (${music.time})`, music.MB, limits.app.musicMB, 'MB');
check(`Triangles at ${heaviest.place}`, heaviest.triangles, limits.app.heaviestTriangles, '');
check(`Draws at ${most.place}`, most.draws, limits.app.heaviestDraws, '');
for (const [name, { draws, view }] of parts) {
  check(`Draws of "${name}" at ${view.place}`, draws, limits.parts[name] ?? limits.parts.other, '');
}

if (options.against) {
  const before: Report = JSON.parse(readFileSync(options.against, 'utf8'));
  const signed = (n: number, digits = 0): string => `${n >= 0 ? '+' : ''}${n.toFixed(digits)}`;
  // The same view in both, where this change adds the most.
  const changes = report.views.flatMap((view) => {
    const old = before.views.find((v) => v.place === view.place && v.heading === view.heading);
    return old ? [{ view, old, triangles: view.triangles - old.triangles, draws: view.draws - old.draws }] : [];
  });
  const worst = changes.reduce((a, b) => (b.triangles > a.triangles ? b : a));
  const mostDraws = changes.reduce((a, b) => (b.draws > a.draws ? b : a));
  const toRide = report.start.kB - before.start.kB;
  const around = report.surroundingsMB - before.surroundingsMB;
  console.log(`\nCompared with ${options.against}:`);
  console.log(`  before the ride ${signed(toRide)} kB, around the rider ${signed(around, 2)} MB, shapes in memory ${signed(report.geometryMB - before.geometryMB)} MB`);
  console.log(`  most added in one view: ${signed(worst.triangles / 1000)}k triangles, ${signed(worst.draws)} draws (${worst.view.place}, facing ${worst.view.heading})`);
  for (const name of new Set([...Object.keys(worst.view.by), ...Object.keys(worst.old.by)])) {
    const now = worst.view.by[name] ?? { triangles: 0, draws: 0 };
    const then = worst.old.by[name] ?? { triangles: 0, draws: 0 };
    if (now.triangles === then.triangles && now.draws === then.draws) continue;
    console.log(`    ${name.padEnd(18)} ${signed((now.triangles - then.triangles) / 1000)}k triangles, ${signed(now.draws - then.draws)} draws`);
  }
  check('Added before the ride', toRide, limits.change.toRideKB, 'kB');
  check('Added around the rider', around, limits.change.surroundingsMB, 'MB');
  check(`Triangles added at ${worst.view.place}`, worst.triangles, limits.change.heaviestTriangles, '');
  check(`Draws added at ${mostDraws.view.place}`, mostDraws.draws, limits.change.heaviestDraws, '');
}

console.log(over.length ? `\nOver the limits:\n${over.map((o) => `  ${o}`).join('\n')}` : '\nWithin the limits.');
process.exitCode = over.length ? 1 : 0;
