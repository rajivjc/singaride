import { crc32, deflateSync } from 'node:zlib';

const SIGNATURE = Uint8Array.of(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
const MAX_COLOURS = 256;

function chunk(type: string, data: Uint8Array): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

/** Gives every pixel an index into at most 256 colours. Rare colours take the closest common one. */
export function toPalette(rgb: Uint8Array): { palette: Uint8Array; indices: Uint8Array } {
  const counts = new Map<number, number>();
  const keyAt = (i: number): number => (rgb[i]! << 16) | (rgb[i + 1]! << 8) | rgb[i + 2]!;
  for (let i = 0; i < rgb.length; i += 3) counts.set(keyAt(i), (counts.get(keyAt(i)) ?? 0) + 1);
  const common = [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, MAX_COLOURS).map(([key]) => key);

  const lookup = new Map(common.map((key, i) => [key, i]));
  const closest = (key: number): number => {
    let best = 0;
    let bestDistance = Infinity;
    common.forEach((c, i) => {
      const d = ((c >> 16) - (key >> 16)) ** 2 + (((c >> 8) & 255) - ((key >> 8) & 255)) ** 2 + ((c & 255) - (key & 255)) ** 2;
      if (d < bestDistance) [best, bestDistance] = [i, d];
    });
    return best;
  };

  const indices = new Uint8Array(rgb.length / 3);
  for (let i = 0; i < indices.length; i++) {
    const key = keyAt(i * 3);
    let index = lookup.get(key);
    if (index === undefined) lookup.set(key, (index = closest(key)));
    indices[i] = index;
  }
  return { palette: Uint8Array.from(common.flatMap((key) => [key >> 16, (key >> 8) & 255, key & 255])), indices };
}

/** A small PNG file for flat map colours. */
export function encodePng(width: number, height: number, rgb: Uint8Array): Buffer {
  const { palette, indices } = toPalette(rgb);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width, 0);
  header.writeUInt32BE(height, 4);
  header.set([8, 3, 0, 0, 0], 8); // 8 bits a pixel, from a palette
  const rows = Buffer.alloc((width + 1) * height); // each row starts with filter 0
  for (let y = 0; y < height; y++) rows.set(indices.subarray(y * width, (y + 1) * width), y * (width + 1) + 1);
  return Buffer.concat([
    SIGNATURE, chunk('IHDR', header), chunk('PLTE', palette), chunk('IDAT', deflateSync(rows, { level: 9 })), chunk('IEND', new Uint8Array()),
  ]);
}
