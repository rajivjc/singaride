/**
 * Reads the .tile files in this download. It needs Node 20 or later and nothing else:
 *
 *     node read-tile.mjs tiles/ground/120_116.tile > 120_116.json
 */
import { readFileSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gunzipSync } from 'node:zlib';

const TYPES = { f32: Float32Array, i16: Int16Array, u16: Uint16Array, u8: Uint8Array, u32: Uint32Array };

export function readTile(file) {
  // A copy, because the numbers must start on a multiple of 4.
  const { buffer } = new Uint8Array(gunzipSync(file));
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== 0x47534152 || view.getUint32(4, true) !== 1) throw new Error('Not a tile from this download');
  const jsonSize = view.getUint32(8, true);

  /** `$` type, `at` byte, `n` numbers. Whole numbers may be divided by a `scale`, and stored as differences (`step`). */
  const numbers = ({ $, at, n, scale = 1, step }) => {
    const stored = new TYPES[$](buffer, 16 + jsonSize + at, n);
    let out = stored;
    if (step) {
      // All x first, then all y, then all z. Each is the difference from the one before.
      out = new TYPES[$](n);
      const items = n / step;
      for (let k = 0; k < step; k++) {
        for (let i = 0; i < items; i++) out[i * step + k] = stored[k * items + i] + (i ? out[(i - 1) * step + k] : 0);
      }
    }
    return Array.from(out, (v) => v * scale);
  };
  const open = (v) => {
    if (Array.isArray(v)) return v.map(open);
    if (typeof v !== 'object' || v === null) return v;
    if ('$' in v && 'at' in v && 'n' in v) return numbers(v);
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, open(x)]));
  };
  const { data, ...rest } = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 16, jsonSize)));
  return { ...open(rest), data };
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.stdout.write(JSON.stringify(readTile(readFileSync(process.argv[2]))));
}
