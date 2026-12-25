/**
 * Where light falls in the centre of Toa Payoh after dark. The mall's lamp posts are built
 * from the same list (tools/buildings/landmarks/toa-payoh-mall.ts). Their places are a guess.
 */
import { Color } from 'three';
import { svy21ToWorld } from '../../world/grid.ts';
import type { Halo } from '../../look/halos.ts';
import type { Pool } from '../../look/lamps.ts';

type Place = [e: number, n: number];

/** Every lamp post of the mall, in SVY21 metres. The two lanterns hang along the way the arm runs. */
export const LAMP_POSTS: Record<'west' | 'east' | 'south', readonly Place[]> = {
  west: [[29610, 35076.15], [29637, 35070.65], [29664, 35076.15], [29691, 35070.65]],
  east: [[29702, 35076.15], [29729, 35070.65], [29756, 35076.15], [29783, 35070.65], [29810, 35076.15], [29837, 35070.65]],
  south: [[29863.25, 35033], [29863.25, 34979], [29868.75, 34952], [29863.25, 34925]],
};
/** Height of the lanterns above the ground, and how far each hangs from its post. */
export const LANTERN = { up: 3.9, out: 0.55 };

const tint = (hex: string, strength: number): Color => new Color(hex).multiplyScalar(strength);
const WARM = tint('#ffcf94', 1.15);
const SHOPS = tint('#ffe2ba', 0.55);
const WHITE = tint('#fff1dc', 0.75);
const COOL = tint('#e6eeff', 1.4);
const LAND = 3.12;

const pool = ([e, n]: Place, radius: number, top: number, colour: Color): Pool => {
  const { x, z } = svy21ToWorld(e, n);
  return { x, z, radius, top: LAND + top, colour };
};
/** From one place to another, `gap` metres apart. */
const row = (a: Place, b: Place, gap: number): Place[] => {
  const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / gap));
  return Array.from({ length: n + 1 }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n]);
};

export const townFloods: readonly Pool[] = [
  ...Object.values(LAMP_POSTS).flat().map((p) => pool(p, 8, 5, WARM)),
  // Downlights under the canopies in front of the shops.
  ...[row([29609, 35078.2], [29852, 35078.2], 13), row([29624, 35068.6], [29848, 35068.6], 13), row([29861, 35046], [29861, 34906], 13), row([29871.2, 35046], [29871.2, 34930], 13)]
    .flat().map((p) => pool(p, 4.5, 3.4, SHOPS)),
  // Under the steel roof of the square, the light reaches the roof itself.
  ...[34946, 34962, 34979, 34996].flatMap((n) => [29753, 29770, 29787, 29803].map((e) => pool([e, n], 10, 18, WHITE))),
  // The bus park, the berths under the crescent, and the walks into the station.
  ...([[29604, 34896], [29630, 34912], [29601, 34922], [29626, 34926]] as Place[]).map((p) => pool(p, 12, 7, COOL)),
  ...([[29582, 34881], [29563, 34880.5], [29543, 34885], [29526, 34894], [29511, 34909], [29502, 34927], [29499, 34946], [29501, 34965], [29508, 34980], [29521, 34994], [29537, 35003]] as Place[]).map((p) => pool(p, 7, 6, WHITE)),
  ...row([29619, 34992], [29738, 34990], 15).map((p) => pool(p, 7, 6, WHITE)),
  pool([29699, 34859], 9, 6, WHITE),
  // The tent, and the library's doors.
  ...([[29909, 35112], [29923, 35112], [29923, 35124], [29909, 35124]] as Place[]).map((p) => pool(p, 7, 9, WARM)),
];

/** The glow of the mall's lanterns. */
export const lanterns: readonly Halo[] = Object.entries(LAMP_POSTS).flatMap(([arm, posts]) => posts.flatMap(([e, n]) => [-1, 1].map((k): Halo => {
  const along = arm === 'south' ? [0, k * LANTERN.out] : [k * LANTERN.out, 0];
  const { x, z } = svy21ToWorld(e + along[0]!, n + along[1]!);
  return { x, y: LAND + LANTERN.up, z, size: 3, colour: tint('#ffcf94', 2) };
})));
