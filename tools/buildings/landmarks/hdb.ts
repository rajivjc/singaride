/** Every HDB block, drawn from HDB's own outlines and facts. See tools/hdb/README.md. */
import { contained, makePlans, Near, type Plan } from '../../hdb/plan.ts';
import { drawPlan, setNeighbours } from '../../hdb/draw.ts';
import { clearing, drawPlayground, unmapped, type Clearing } from '../../hdb/playground.ts';
import { hash } from '../look.ts';
import { centroid } from '../shape.ts';
import type { Landmark, Model } from './index.ts';

const { plans, replaces, playgrounds } = await makePlans();
const placed: Clearing[] = [];
const near = new Near(plans);
const over = (x: number, z: number, except?: Plan): boolean =>
  near.at(x, z).some((p) => p !== except && p !== except?.on && p.kind !== 'pavilion' && contained(p.ring, p.holes, x, z));
setNeighbours((plan, x, z) => over(x, z, plan));

export default {
  models: [...new Set([...plans, ...playgrounds].map((p) => p.tile))].sort().map((tile): Model => ({
    name: `HDB blocks in ${tile}`,
    tile,
    build(site) {
      for (const plan of plans) if (plan.tile === tile) drawPlan(plan, site);
      const solid = (x: number, z: number): boolean => over(x, z) || site.city.over(x, z).length > 0;
      const put = (spot: Clearing | null, seed: string): void => {
        if (!spot) return;
        placed.push(spot);
        drawPlayground(spot, hash(seed), site);
      };
      for (const play of playgrounds) if (play.tile === tile) put(clearing(play, site, solid), play.id);
      // The map misses many, though hardly any home is far from one. So blocks without get one, where there is room.
      for (const { block, kind, on, ring, tile: own } of plans) {
        if (own !== tile || kind !== 'homes' || on || (block.units ?? 0) < 60 || !block.street?.includes('TOA PAYOH')) continue;
        const [x, z] = centroid(ring);
        if ([...placed, ...playgrounds.map((p) => ({ x: p.at[0], z: p.at[1] }))].some((p) => Math.hypot(p.x - x, p.z - z) < 150)) continue;
        put(unmapped(ring, site, solid, hash(block.id)), block.id);
      }
    },
  })),
  corrections: Object.fromEntries(replaces.map((id) => [id, { hide: true, why: 'Drawn from HDB’s own outline in tools/hdb' }])),
} satisfies Landmark;
