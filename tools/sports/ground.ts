/** Writes what the sports centre asks of the ground: `node tools/sports/ground.ts`. */
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { GROUND } from '../../src/modules/sports/layout.ts';
import { svy21ToWgs84 } from '../../src/world/grid.ts';

const lines = GROUND.map(({ outline, from, to, why }) => {
  const area = outline.map(([e, n]) => {
    const { lat, lon } = svy21ToWgs84(e, n);
    return [Number(lat.toFixed(7)), Number(lon.toFixed(7))];
  });
  return `  ${JSON.stringify({ area, from, to, why })}`;
});
await writeFile(join(import.meta.dirname, '../map/places/toa-payoh-sports.json'), `[\n${lines.join(',\n')}\n]\n`);
