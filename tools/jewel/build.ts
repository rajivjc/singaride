/**
 * Works out what can be ridden on and what stops the bike in Jewel, and writes it to
 * public/tiles/jewel. What is drawn comes from src/modules/jewel, which uses the same
 * layout, so the two always agree.
 *
 *     npm run jewel
 */
import { writeRideLayer } from '../gardens/ride-layer.ts';
import { solids } from './solids.ts';

await writeRideLayer('jewel', solids());
