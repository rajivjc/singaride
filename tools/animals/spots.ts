/** Finds the spot each home chosen by hand really gets, and says which get none: `node tools/animals/spots.ts` */
import { PLACED_HOMES } from '../../src/modules/animals/homes.ts';
import { besideWall, openGround, shore, SOFT, type Shore } from '../../src/modules/animals/spots.ts';
import { readCity, where } from '../robot/city.ts';

const { world } = await readCity(undefined, { pictures: false });
const map = { ...world, status: () => 'ready' as const };
for (const h of PLACED_HOMES) {
  const spot = h.kind === 'cat' ? besideWall(map, h.x, h.z, h.reach, h.seed) : h.kind === 'otter' || h.kind === 'egret' ? shore(map, h.x, h.z, h.reach, h.seed) : openGround(map, h.x, h.z, h.reach, h.seed, h.kind === 'pigeon' ? 1.6 : 1.2, h.kind === 'pigeon' ? undefined : SOFT);
  if (!spot) console.log(`${h.id}: NOTHING`);
  else console.log(`${h.id}: ${where(spot.x, spot.z)}, ${Math.hypot(spot.x - h.x, spot.z - h.z).toFixed(0)} m away, height ${spot.y.toFixed(1)}${'edge' in spot ? `, ${(spot as Shore).edge.toFixed(1)} m from the water` : ''}`);
}
