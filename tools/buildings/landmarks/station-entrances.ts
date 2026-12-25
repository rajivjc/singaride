/** Leaves out the mapped station buildings that the transit layer draws, with their stairs and signs. See tools/transit. */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Landmark } from './index.ts';

interface Entrance { id: string; name: string; exit: string }
const entrances = JSON.parse(await readFile(join(import.meta.dirname, '../../../data/transit/entrances.json'), 'utf8')) as Entrance[];

export default {
  corrections: Object.fromEntries(entrances.map(({ id, name, exit }) => [id, { hide: true, why: `${name} station${exit && `, exit ${exit}`}, drawn by the transit layer` }])),
} satisfies Landmark;
