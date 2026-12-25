/**
 * Rides every road and path three times (there, back, and keeping left), then feels
 * its way over the open ground between them. Takes about a minute.
 *
 *     npm run robot -- [--list 20] [--out robot-report.json] [--against older.json] [--tiles folder]
 *
 * `--against` compares with an earlier report and says what was fixed and what is new.
 * `pictures.cjs` takes a picture of each place in a report.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { availableParallelism } from 'node:os';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { TILES, readCity, where } from './city.ts';
import { type Pass, type Trouble, backwards, planRoutes, ride } from './ride.ts';
import { type Touched, touch } from './touch.ts';

/** One place to fix. */
export interface Finding {
  what: string;
  layer: string;
  /** Latitude and longitude, ready for the app's ?at= */
  at: string;
  x: number;
  y: number;
  z: number;
  heading: number;
  /** Bumps for rides, metres of edge or square metres for the ground between them. */
  size: number;
  detail: string;
}

interface Rides {
  troubles: Trouble[];
  ridden: number;
  skipped: number;
}

const MEANING: Record<string, string> = {
  stuck: 'the robot could not get past',
  start: 'no room for a bike on the line',
  snag: 'got past only by backing up and going round',
  fall: 'the bike dropped or jumped between levels',
  knock: 'bumped into something while on the line',
  invisible: 'stops the bike with nothing drawn (metres)',
  hollow: 'a bike can get inside a building that is drawn only from outside (square metres)',
  low: 'drawn much lower than what stops the bike (metres)',
  ghost: 'drawn, but the bike goes through it (square metres)',
  floor: 'the wheels are not on the drawn ground (square metres)',
  shore: 'a water edge or drop with no railing (metres)',
};
const ORDER = Object.keys(MEANING);

/** Gathers trouble from every pass that is really one place. */
export function gather(troubles: Trouble[], reach = 6): Finding[] {
  const found: Finding[] = [];
  const passes = new Map<Finding, Set<string>>();
  for (const t of [...troubles].sort((a, b) => ORDER.indexOf(a.what) - ORDER.indexOf(b.what))) {
    const same = found.find((f) => Math.hypot(f.x - t.x, f.z - t.z) < reach && Math.abs(f.y - t.y) < 2);
    if (same) {
      same.size++;
      passes.get(same)!.add(t.pass);
      continue;
    }
    const { kind, class: cls, name, level } = t.line;
    const line = `${name ?? cls} ${kind}${level ? `, level ${level}` : ''}`;
    const finding = { what: t.what, layer: t.layer, at: where(t.x, t.z), x: t.x, y: t.y, z: t.z, heading: t.heading, size: 1, detail: `${t.cause}, on ${line}` };
    found.push(finding);
    passes.set(finding, new Set([t.pass]));
  }
  for (const f of found) f.detail += ` (${[...passes.get(f)!].join(', ')})`;
  return found;
}

/** Splits an older report into what is gone and what remains, and finds what is new. */
export function compare(older: Finding[], newer: Finding[], reach = 12): { fixed: Finding[]; fresh: Finding[] } {
  const matches = (a: Finding, b: Finding): boolean =>
    a.what === b.what && a.layer === b.layer && Math.hypot(a.x - b.x, a.z - b.z) < reach && Math.abs(a.y - b.y) < 3;
  return {
    fixed: older.filter((a) => !newer.some((b) => matches(a, b))),
    fresh: newer.filter((b) => !older.some((a) => matches(a, b))),
  };
}

async function main(): Promise<void> {
  const { values } = parseArgs({
    options: {
      list: { type: 'string', default: '10' },
      out: { type: 'string' },
      against: { type: 'string' },
      tiles: { type: 'string', default: TILES },
    },
  });
  const riders = Math.max(1, Math.min(6, availableParallelism() - 1));
  const run = <T>(job: object): Promise<T> => new Promise((done, fail) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { tiles: resolve(values.tiles), ...job } });
    worker.once('message', done);
    worker.once('error', fail);
  });
  const [felt, floor, ...rides] = await Promise.all([
    run<Touched>({ job: 'edges' }),
    run<Touched>({ job: 'floor' }),
    ...Array.from({ length: riders }, (_, share) => run<Rides>({ job: 'ride', share, riders })),
  ]);
  const findings: Finding[] = [
    ...gather(rides.flatMap((r) => r.troubles)),
    ...[...felt.spots, ...floor.spots].map(({ x, z, size, ...s }) => ({ ...s, x, z, size: Math.round(size), at: where(x, z) })),
  ].sort((a, b) => ORDER.indexOf(a.what) - ORDER.indexOf(b.what) || b.size - a.size);

  const sum = (of: (r: Rides) => number): string => (rides.reduce((a, r) => a + of(r), 0) / 1000).toFixed(1);
  console.log(`Rode ${sum((r) => r.ridden)} km and had to skip ${sum((r) => r.skipped)} km.`);
  console.log(`Felt over ${(felt.area / 1e6).toFixed(1)} square km of open ground and ${(felt.edge / 1000).toFixed(0)} km of edges.\n`);
  const show = (list: Finding[]): void => {
    for (const what of ORDER) {
      const all = list.filter((f) => f.what === what);
      if (all.length === 0) continue;
      const layers = [...new Set(all.map((f) => f.layer))].map((layer) => `${layer} ${all.filter((f) => f.layer === layer).length}`).join(', ');
      console.log(`${what}: ${all.length} places, ${MEANING[what]}. By layer: ${layers}`);
      for (const f of all.slice(0, Number(values.list))) console.log(`  ${f.at}  height ${f.y.toFixed(1)}  ${f.layer}  size ${f.size}  ${f.detail}`);
    }
  };
  show(findings);
  if (values.against) {
    const { fixed, fresh } = compare(JSON.parse(await readFile(values.against, 'utf8')) as Finding[], findings);
    console.log(`\nCompared with ${values.against}: ${fixed.length} fixed, ${fresh.length} new.`);
    if (fresh.length) console.log('New:');
    show(fresh);
  }
  if (values.out) await writeFile(values.out, JSON.stringify(findings, null, 1));
  process.exitCode = findings.some((f) => f.what === 'stuck' || f.what === 'start') ? 1 : 0;
}

if (!isMainThread) {
  const { tiles, job, share, riders } = workerData as { tiles: string; job: 'edges' | 'floor' | 'ride'; share: number; riders: number };
  if (job !== 'ride') {
    parentPort!.postMessage(touch(await readCity(tiles), job));
  } else {
    const city = await readCity(tiles, { pictures: false });
    const total: Rides = { troubles: [], ridden: 0, skipped: 0 };
    for (const [i, route] of planRoutes(city.lines).entries()) {
      if (i % riders !== share) continue;
      for (const [r, pass] of [[route, 'there'], [backwards(route), 'back'], [route, 'keeping left']] as const satisfies [unknown, Pass][]) {
        const { troubles, ridden, skipped } = ride(city, r, pass);
        total.troubles.push(...troubles);
        total.ridden += ridden;
        total.skipped += skipped;
      }
    }
    parentPort!.postMessage(total);
  }
} else if (import.meta.main) {
  await main();
}
