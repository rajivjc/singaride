/**
 * Tall glass with real depth behind it, for halls that people ride right past: the
 * feet of the downtown towers and the foyers of theatres. It goes in front of a wall
 * that is there already, which still stands in for it from far away.
 */
import type { RoomName } from '../../src/modules/shopfronts/atlas.ts';
import { dice } from '../shopfronts/kit.ts';
import { Frame, type Coat } from '../shopfronts/mesh.ts';
import type { Site } from './generic.ts';
import type { P } from './shape.ts';

export interface Halls {
  /** Decides everything left to chance. */
  key: string;
  /** The rooms from left to right, over and over if there are more bays than names. */
  rooms: readonly RoomName[];
  metal: string;
  /** The piers between the rooms, and the foot of the glass. */
  stone: string;
  /** Metres from pier to pier, more or less. */
  bay?: number;
  /** The colour of the walls inside, 0 to 5. Left out, every room has its own. */
  tint?: number;
  /** How far the rooms go back. */
  deep?: number;
}

/** Glass from a to b, left to right as seen from outside, in tile metres. */
export function halls(site: Site, a: P, b: P, floor: number, under: number, { key, rooms, metal, stone, bay = 9, deep = 9, tint }: Halls): void {
  const far = new Frame(site.shops, a, b);
  const near = far.on(site.goods);
  const long = far.length;
  // Tiles can't hold a room more than 16 m high or wide. Above that comes a band of metal.
  const top = Math.min(under, floor + 15.6);
  if (long < 0.8 || top - floor < 2.4) return;
  const roll = dice(key);
  const dark: Coat = { colour: metal, finish: 'metal' };
  const pier: Coat = { colour: stone, finish: 'gloss' };
  const foot = floor + 0.16;
  const n = Math.max(1, Math.round(long / bay), Math.ceil(long / 15.5));
  if (under - top > 0.05) far.box(0, long, 0.03, 0.2, top, under, dark, { bottom: true });
  // Narrow glass, as on a rounded corner, has no room for piers.
  const half = long / n > 3 ? 0.22 : 0.05;
  for (let i = 0; i <= n; i++) {
    const s = Math.max(half, Math.min(long - half, (long * i) / n));
    far.bar(s, half, 0.03, 0.2, floor - 0.1, top, half > 0.1 ? pier : dark);
  }
  for (let i = 0; i < n; i++) {
    const [l, r] = [(long * i) / n + (i ? half : half * 2), (long * (i + 1)) / n - (i < n - 1 ? half : half * 2)];
    far.mesh.room(far.at(l, 0.06, foot), far.at(r, 0.06, foot), top - foot, rooms[i % rooms.length]!, deep, true, tint ?? Math.floor(roll(i) * 6));
    far.box(l, r, 0.05, 0.16, floor - 0.1, foot, pier);
    const panes = Math.max(1, Math.round((r - l) / 2.2));
    for (let k = 1; k < panes; k++) near.bar(l + ((r - l) * k) / panes, 0.03, 0.06, 0.15, foot, top, dark);
    for (let y = floor + 2.95; y < top - 1; y += 3) far.box(l, r, 0.06, 0.13, y, y + 0.07, dark, { bottom: true });
  }
}
