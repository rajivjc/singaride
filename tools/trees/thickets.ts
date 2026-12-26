/**
 * Plants the loose leaves of the green walls beside Sentosa's roads, and the flowers on the stands of
 * Sentosa Gateway, and the creepers over the covered walk beside it and on the frame on Mount Faber:
 *
 *   node tools/trees/thickets.ts
 *
 * Writes data/trees/placed/green-walls.json. The walls themselves are in
 * tools/buildings/landmarks/green-walls.ts, the stands in sentosa-gateway.ts. Run this again when they or the ground change.
 */
import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { KINDS, type KindId } from '../../src/modules/trees/catalogue.ts';
import { worldToSvy21 } from '../../src/world/grid.ts';
import { City } from '../buildings/city.ts';
import { AREA, noise, stretches, within } from '../buildings/landmarks/green-walls.ts';
import { columns, gardens } from '../buildings/landmarks/keppel-bay-drive.ts';
import { creepers as onFrame } from '../buildings/landmarks/mount-faber-road.ts';
import { creepers } from '../buildings/landmarks/sentosa-boardwalk.ts';
import { POST_HIGH, post, strips } from '../buildings/landmarks/sentosa-medians.ts';
import { stands } from '../buildings/landmarks/sentosa-gateway.ts';
import { allCorrections } from '../buildings/landmarks/index.ts';
import { decide } from '../buildings/look.ts';

const root = join(import.meta.dirname, '../..');
/** Metres between two thickets, which are wider than this and close the gap. */
const APART = 3.1;

const chance = (x: number, z: number, n: number): number => {
  const s = Math.sin(x * 12.9898 + z * 78.233 + n * 37.719) * 43758.5453;
  return s - Math.floor(s);
};
const rows = new Map<string, { name?: string; kind: KindId; scale: number; lift?: number; heading?: number; yellow?: boolean; at: [number, number][] }>();
/** One more thicket off the ground, in steps that keep the file short. */
const crown = (x: number, z: number, up: number, heading: number, kind: KindId): void => {
  const o = worldToSvy21(x, z);
  if (Math.floor(o.e / 256) !== here[0] || Math.floor(o.n / 256) !== here[1]) return;
  const lift = Math.round(up * 2) / 2;
  const key = `${kind} up ${heading} ${lift}`;
  if (!rows.has(key)) rows.set(key, { kind, scale: 0.9, lift, heading, at: [] });
  rows.get(key)!.at.push([Math.round(o.e * 10) / 10, Math.round(o.n * 10) / 10]);
  count++;
};
/** A tall dark tree whose trunk stands inside the wall. */
const tree = (x: number, z: number): void => {
  const o = worldToSvy21(x, z);
  if (Math.floor(o.e / 256) !== here[0] || Math.floor(o.n / 256) !== here[1]) return;
  if (city.blocksNear(x, z, 1.8).length) return;
  const kind: KindId = chance(x, z, 7) < 0.7 ? 'seaApple' : 'angsana';
  const scale = 1 + Math.round(chance(x, z, 8) * 3) / 10;
  const key = `tree ${kind} ${scale}`;
  if (!rows.has(key)) rows.set(key, { name: 'Trees in the green walls', kind, scale, at: [] });
  rows.get(key)!.at.push([Math.round(o.e * 10) / 10, Math.round(o.n * 10) / 10]);
  count++;
};
let here: [number, number] = [0, 0];
const city = new City(await allCorrections(), decide);
const [west, south, east, north]: readonly number[] = AREA;
let count = 0;
for (let tx = west; tx <= east; tx++) for (let ty = south; ty <= north; ty++) {
  if (!existsSync(join(root, `public/tiles/ground/${tx}_${ty}.tile`))) continue;
  await city.open(tx, ty);
  here = [tx, ty];
  // Two bushes on each stand, one on each side of the lamp, hanging over its edges.
  if (tx === 105) for (const { x, y, z, t } of stands(city, tx, ty)) {
    for (const along of [-0.95, 0.95]) {
      const [px, pz] = [x + t[0] * along, z + t[1] * along];
      const scale = 1.2 + Math.round(chance(px, pz, 4) * 4) / 10;
      const lift = Math.max(0, Math.round((y - 0.25 - city.groundAt(px, pz)) * 10) / 10);
      const kind: KindId = chance(px, pz, 5) < 0.8 ? 'bougainvillea' : 'shrub';
      const key = `~${kind} ${scale} ${lift}`;
      if (!rows.has(key)) rows.set(key, { kind, scale, lift, at: [] });
      const { e, n } = worldToSvy21(px, pz);
      rows.get(key)!.at.push([Math.round(e * 10) / 10, Math.round(n * 10) / 10]);
      count++;
    }
  }
  // Dark columns of leaves along Keppel Bay Drive: thickets on four sides of a dark middle.
  if (tx <= 102 && (ty === 107 || ty === 108)) for (const { at: [x, z], t } of columns(city, tx, ty)) {
    if (!within(tx, ty, [x, z])) continue;
    for (const [u, v] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
      const out: [number, number] = [t[0] * u - t[1] * v, t[1] * u + t[0] * v];
      const heading = (Math.round(((Math.atan2(out[0], -out[1]) * 180) / Math.PI - 90) / 10) * 10 + 720) % 360;
      const scale = 0.7 + Math.round(chance(x, z, u + 2 * v + 9) * 2) / 10;
      const key = `keppel ${heading} ${scale}`;
      if (!rows.has(key)) rows.set(key, { name: 'Columns of leaves along Keppel Bay Drive', kind: 'thicket', scale, heading, at: [] });
      const { e, n } = worldToSvy21(x + out[0] * 0.35, z + out[1] * 0.35);
      rows.get(key)!.at.push([Math.round(e * 10) / 10, Math.round(n * 10) / 10]);
      count++;
    }
  }
  if (tx <= 102 && (ty === 107 || ty === 108)) for (const { at: [x, z], kind, scale } of gardens(city, tx, ty)) {
    if (!within(tx, ty, [x, z])) continue;
    const size = Math.round(scale * 10) / 10;
    const key = `keppel garden ${kind} ${size}`;
    if (!rows.has(key)) rows.set(key, { name: 'Gardens along Keppel Bay Drive', kind, scale: size, at: [] });
    const { e, n } = worldToSvy21(x, z);
    rows.get(key)!.at.push([Math.round(e * 10) / 10, Math.round(n * 10) / 10]);
    count++;
  }
  // Creepers on the frame along Mount Faber Road.
  if (ty >= 109 && tx >= 103 && tx <= 104) for (const { at: [x, z], lift, scale, flowers } of onFrame(city, tx, ty)) {
    if (!within(tx, ty, [x, z])) continue;
    const kind: KindId = flowers ? 'bougainvillea' : 'shrub';
    const up = Math.round(lift * 10) / 10;
    const size = Math.round(scale * 10) / 10;
    const key = `faber ${kind} ${size} ${up}`;
    if (!rows.has(key)) rows.set(key, { name: 'Creepers on the frame along Mount Faber Road', kind, scale: size, lift: up, at: [] });
    const { e, n } = worldToSvy21(x, z);
    rows.get(key)!.at.push([Math.round(e * 10) / 10, Math.round(n * 10) / 10]);
    count++;
  }
  // Ivy around the posts between the lanes, on both sides at three heights.
  for (const piece of strips(city, tx, ty)) {
    const { at: [x, z], t } = piece;
    if (!post(piece) || !within(tx, ty, [x, z])) continue;
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? 1 : -1;
      const [px, pz] = [x - t[1] * side * 0.3, z + t[0] * side * 0.3];
      const heading = (Math.round((Math.atan2(t[0] * side, t[1] * side) * 180) / Math.PI / 10) * 10 + 720) % 360;
      const lift = Math.round((0.1 + ((POST_HIGH - 1.1) * Math.floor(i / 2)) / 2) * 10) / 10;
      const key = `post ${heading} ${lift}`;
      if (!rows.has(key)) rows.set(key, { name: 'Ivy posts between the lanes on Sentosa', kind: 'thicket', scale: 0.4, lift, heading, at: [] });
      const { e, n } = worldToSvy21(px, pz);
      rows.get(key)!.at.push([Math.round(e * 10) / 10, Math.round(n * 10) / 10]);
      count++;
    }
  }
  for (const { side, red, deep, line, trees } of stretches(city, tx, ty)) {
    let wait = 1.2;
    let high = 0;
    // On a clipped hedge the leaves stand at its face and end just above it.
    const [before, least, most, apart] = deep === undefined ? [0.75, 0.6, 1.32, APART] : [0.15, 0.4, 1.12, APART * 0.68];
    for (let i = 0; i + 1 < line.length; i++) {
      const [a, b] = [line[i]!, line[i + 1]!];
      const [dx, dz] = [b.at[0] - a.at[0], b.at[1] - a.at[1]];
      const length = Math.hypot(dx, dz);
      let at = wait;
      for (; at < length; at += apart) {
        const t = at / length;
        const [x, z] = [a.at[0] + dx * t + a.out[0] * before, a.at[1] + dz * t + a.out[1] * before];
        if (!within(tx, ty, [x, z])) continue;
        // Steps of a tenth and of ten degrees keep the file short.
        const scale = Math.min(1.3, Math.max(least, Math.round((((a.high + (b.high - a.high) * t) * (1 + (most - 1) * chance(x, z, 1))) / KINDS.thicket.height) * 10) / 10));
        // The leaves are on the right of the heading, and the road has to be there.
        const compass = (Math.atan2(-dx * side, dz * side) * 180) / Math.PI + (chance(x, z, 2) - 0.5) * 30;
        const heading = (Math.round(compass / 10) * 10 + 360) % 360;
        const kind: KindId = noise(x + 400, z, 11) < red ? 'redThicket' : 'thicket';
        const yellow = chance(x, z, 3) < 0.12 || undefined;
        const key = `${kind} ${scale} ${heading} ${yellow ?? ''}`;
        if (!rows.has(key)) rows.set(key, { kind, scale, heading, yellow, at: [] });
        const { e, n } = worldToSvy21(x, z);
        rows.get(key)!.at.push([Math.round(e * 10) / 10, Math.round(n * 10) / 10]);
        count++;
        // The rounded top shows from the road, so every second place has leaves up there too.
        high++;
        const up = a.high + (b.high - a.high) * t;
        if (deep === undefined && high % 2 === 0) crown(x + a.out[0] * 2.1, z + a.out[1] * 2.1, Math.max(0, up * 0.64 - 1.5), heading, kind);
        // Where no wood is mapped behind the wall, trees grow out of the top of it.
        if (trees && high % 5 === 0) tree(x + a.out[0] * 2.6, z + a.out[1] * 2.6);
      }
      wait = at - length;
    }
    // Both ends of a wall can be seen from along the road.
    if (deep === undefined) for (const [end, next] of [[line[0]!, line[1]!], [line.at(-1)!, line.at(-2)!]] as const) {
      const [dx, dz] = [end.at[0] - next.at[0], end.at[1] - next.at[1]];
      const l = Math.hypot(dx, dz) || 1;
      const heading = (Math.round(((Math.atan2(dx, -dz) * 180) / Math.PI - 90) / 10) * 10 + 720) % 360;
      const by = 0.7 + end.thick / 2;
      const [x, z] = [end.at[0] + end.out[0] * by + (dx / l) * 0.2, end.at[1] + end.out[1] * by + (dz / l) * 0.2];
      for (const lift of [0, end.high * 0.45]) crown(x, z, lift, heading, 'thicket');
    }
  }
}
for (const { at: [x, z], out, lift, scale, pot } of creepers(city.outline('105_105', '88c44bf3'))) {
  const compass = (Math.atan2(out[0], -out[1]) * 180) / Math.PI + (chance(x, z, 2) - 0.5) * 40;
  const heading = (Math.round(compass / 10) * 10 - 90 + 720) % 360;
  const kind: KindId = !pot && chance(x, z, 6) < 0.25 ? 'redThicket' : 'thicket';
  const yellow = pot || chance(x, z, 3) < 0.12 || undefined;
  const key = `walk ${kind} ${scale} ${heading} ${yellow ?? ''} ${lift}`;
  const up = Math.round(lift * 10) / 10;
  if (!rows.has(key)) rows.set(key, { name: 'Creepers of the Sentosa Boardwalk', kind, scale, lift: up, heading, yellow, at: [] });
  rows.get(key)!.at.push([Math.round((105 * 256 + x) * 10) / 10, Math.round((106 * 256 - z) * 10) / 10]);
  count++;
}
const lines = [...rows].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, row]) => JSON.stringify({ name: row.kind.includes('hicket') ? 'Green walls beside the roads on Sentosa' : 'Flower stands of Sentosa Gateway', ...row }));
writeFileSync(join(root, 'data/trees/placed/green-walls.json'), `[\n${lines.join(',\n')}\n]\n`);
console.log(`${count} thickets and flowers in ${rows.size} rows`);
