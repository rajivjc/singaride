/**
 * Draws the line that the giant lizard strolls along: the middle of Orchard Road, with the traffic.
 *
 *     node tools/swing/stroll.ts    writes src/modules/swing/stroll.json
 *
 * Do it again after the lanes change. It goes by the way of the bus in the race down Orchard Road,
 * so run tools/swing/runs.ts first.
 */
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Bus, spot } from '../../src/modules/swing/bus.ts';
import buses from '../../src/modules/swing/buses.json' with { type: 'json' };
import { Network } from '../../src/modules/traffic/network.ts';
import { ROOT, tiles } from './fly.ts';

/** Metres along the way of the bus: from the corner of Scotts Road to the footbridge after Ngee Ann City, which is too low for it. */
const FROM = 215;
const TO = 826;
/** Metres between two points of the line, and over how many points it is smoothed. */
const STEP = 5;
const SMOOTH = 7;

const net = new Network();
for await (const tile of tiles('traffic', (x, z) => x > -2600 && x < 0 && z > -2600 && z < -700)) net.addLanes(tile);
const bus = new Bus(buses.orchard);
const [at, on] = [spot(), spot()];
/** How far the middle of the road is to the right of the bus, or null at a junction. */
const middle = (s: number): number | null => {
  bus.place(s, at);
  const [sin, cos] = [Math.sin(at.heading), Math.cos(at.heading)];
  const lanes: number[] = [];
  for (const path of net.paths.values()) {
    if (path.turn) continue;
    const q = path.project(at.x, at.z);
    if (q.away > 16) continue;
    path.place(q.s, 0, on);
    const [dx, dz] = [on.x - at.x, on.z - at.z];
    if (Math.abs(dx * sin - dz * cos) < 2 && Math.cos(on.heading - at.heading) > 0.98) lanes.push(dx * cos + dz * sin);
  }
  return lanes.length > 3 ? (Math.min(...lanes) + Math.max(...lanes)) / 2 : null;
};
const found: { s: number; aside: number }[] = [];
for (let s = FROM; s <= TO; s += STEP) {
  const aside = middle(s);
  if (aside !== null) found.push({ s, aside });
}
let line: [number, number, number][] = [];
for (let s = FROM; s <= TO; s += STEP) {
  const next = found.findIndex((one) => one.s >= s);
  const [a, b] = [found[Math.max(0, (next < 0 ? found.length : next) - 1)]!, found[next < 0 ? found.length - 1 : next]!];
  const aside = a.aside + (b.aside - a.aside) * Math.min(1, Math.max(0, (s - a.s) / Math.max(1, b.s - a.s)));
  bus.place(s, at);
  line.push([at.x + Math.cos(at.heading) * aside, at.y, at.z + Math.sin(at.heading) * aside]);
}
for (let again = 0; again < SMOOTH; again++) {
  line = line.map((p, i) => (i === 0 || i === line.length - 1 ? p : (p.map((v, k) => (line[i - 1]![k]! + 2 * v + line[i + 1]![k]!) / 4) as typeof p)));
}
const metres = line.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - line[i]![0], p[2] - line[i]![2]), 0);
await writeFile(join(ROOT, 'src/modules/swing/stroll.json'), `${JSON.stringify({ p: line.flatMap((p) => p.map((v) => Math.round(v * 10))), stops: [] })}\n`);
console.log(`${Math.round(metres)} m, ${line.length} points, from ${line[0]!.map(Math.round).join(' ')} to ${line.at(-1)!.map(Math.round).join(' ')}`);
