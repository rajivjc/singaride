/**
 * Works out what can be ridden on and what stops the bike at Gardens by the Bay, and
 * writes it to public/tiles/gardens. What is drawn comes from src/modules/gardens,
 * which uses the same layout, so the two always agree.
 *
 *     npm run gardens
 */
import { writeRideLayer } from './ride-layer.ts';
import { solids } from './solids.ts';

await writeRideLayer('gardens', solids());
