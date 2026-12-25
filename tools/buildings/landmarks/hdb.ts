/** Every HDB block, drawn from HDB's own outlines and facts. See tools/hdb/README.md. */
import { contained, makePlans, Near, type Plan } from '../../hdb/plan.ts';
import { drawPlan, setNeighbours } from '../../hdb/draw.ts';
import { drawPlayground } from '../../hdb/playground.ts';
import type { Landmark, Model } from './index.ts';

const { plans, replaces, playgrounds } = await makePlans();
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
      for (const play of playgrounds) {
        if (play.tile === tile) drawPlayground(play, site, (x, z) => over(x, z) || site.city.over(x, z).length > 0);
      }
    },
  })),
  corrections: Object.fromEntries(replaces.map((id) => [id, { hide: true, why: 'Drawn from HDB’s own outline in tools/hdb' }])),
} satisfies Landmark;
