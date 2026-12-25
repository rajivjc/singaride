/**
 * Offers the map data under the credits as a download, which its licence (ODbL) asks for.
 * `npm run build` runs this last. See README.md.
 */
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { crc32, deflateRawSync } from 'node:zlib';
import { SURFACES } from '../../src/world/surfaces.ts';
import type { LayerIndex } from '../../src/world/tilefile.ts';

const TILES = 'public/tiles';
const OUT = 'dist/map-data';
/** Cloudflare takes files of up to 25 MiB. A larger download is split. */
const MOST = 20e6;

type Credit = LayerIndex['attribution'][number];
interface Entry {
  name: string;
  bytes: Uint8Array;
}

/** A .zip with these files in it. The same files always give the same bytes. */
export function zip(entries: Entry[]): Uint8Array<ArrayBuffer> {
  const parts: Uint8Array[] = [];
  const list: Uint8Array[] = [];
  let at = 0;
  for (const { name, bytes } of entries) {
    const path = Buffer.from(name);
    const small = deflateRawSync(bytes, { level: 9 });
    // Version 2.0, names in UTF-8, deflate, midnight on 1 January 1980.
    const about = Buffer.alloc(26);
    about.writeUInt16LE(20, 0);
    about.writeUInt16LE(0x800, 2);
    about.writeUInt16LE(8, 4);
    about.writeUInt16LE(0x21, 8);
    about.writeUInt32LE(crc32(bytes), 10);
    about.writeUInt32LE(small.length, 14);
    about.writeUInt32LE(bytes.length, 18);
    about.writeUInt16LE(path.length, 22);
    parts.push(Buffer.from('PK\x03\x04', 'latin1'), about, path, small);
    const rest = Buffer.alloc(14);
    rest.writeUInt32LE(at, 10);
    list.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), about, rest, path);
    at += 30 + path.length + small.length;
  }
  const size = list.reduce((n, b) => n + b.length, 0);
  const end = Buffer.alloc(22);
  end.write('PK\x05\x06', 'latin1');
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(size, 12);
  end.writeUInt32LE(at, 16);
  return new Uint8Array(Buffer.concat([...parts, ...list, end]));
}

/** In groups that each stay under `most` bytes. */
export function split(entries: Entry[], most: number): Entry[][] {
  const out: Entry[][] = [[]];
  let size = 0;
  for (const e of entries) {
    if (size && size + e.bytes.length > most) {
      out.push([]);
      size = 0;
    }
    out.at(-1)!.push(e);
    size += e.bytes.length;
  }
  return out;
}

const filesIn = (folder: string): string[] => readdirSync(folder, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name).split(sep).join('/')).sort();

const html = (text: string): string => text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);

const LICENCE = 'https://opendatacommons.org/licenses/odbl/1-0/';

const readMe = (credits: Credit[]): string => `Map data of Ride Around Singapore

LICENCE
This database is made available under the Open Database License 1.0:
${LICENCE}
You may share it, change it and build on it. Keep the credits below, and offer
what you make from the data under the same licence.

CREDITS
${credits.map(({ text, url, licence }) => `- ${text}${licence ? ` (${licence})` : ''}${url ? `\n  ${url}` : ''}`).join('\n')}

WHERE THINGS ARE
The map is cut into squares of 256 m. File 120_116 is the square whose
south-west corner is 120 x 256 m east and 116 x 256 m north in SVY21
(EPSG:3414), Singapore's own grid.

WHAT IS IN IT
data/      JSON. The map as it was collected and corrected, before anything was
           drawn from it. Positions are metres east, then south, from the
           square's north-west corner. In data/markings they are centimetres.
           In data/transit, data/trees/placed and data/trees/clearings they are
           SVY21 metres, east then north.
tiles/     The ground, streets, stations and other layers that are kept as
           finished tiles. read-tile.mjs turns one into JSON:
               node read-tile.mjs tiles/ground/120_116.tile > 120_116.json
           Positions are metres east, up and south from the square's north-west
           corner.
           In ground tiles, "height" has 65 x 65 heights 4 m apart, and "surface"
           says what each square metre is, both row by row from the north-west:
           ${SURFACES.map(({ id, name }) => `${id} ${name}`).join(', ').replace(/(.{1,60})(?:, |$)/g, (_, line: string, at: number, all: string) => at + line.length < all.length ? `${line},\n           ` : line)}.

The rest of the city that you see is drawn from these files. Many heights and
details are guesses.
`;

const page = (credits: Credit[], files: { name: string; size: number }[]): string => `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="robots" content="noindex" />
    <title>Map data | Ride Around Singapore</title>
    <link rel="icon" href="data:," />
    <style>
      :root { color-scheme: light dark; }
      body { max-width: 38rem; margin: 0 auto; padding: 2rem 1.25rem; font: 1rem/1.6 system-ui, sans-serif; }
      h1 { line-height: 1.2; }
      li { margin: 0.4rem 0; overflow-wrap: anywhere; }
    </style>
  </head>
  <body>
    <h1>Map data</h1>
    <p>The map behind Ride Around Singapore is a database made from open data. It is available under the <a href="${LICENCE}">Open Database License 1.0</a>. You may share it, change it and build on it, if you keep the credits and offer what you make from the data under the same licence.</p>
    <ul>
${files.map(({ name, size }) => `      <li><a href="${name}" download>${name}</a> (${(size / 1e6).toFixed(1)} MB)</li>`).join('\n')}
    </ul>
    <p>README.txt in the download says how to read the files.</p>
    <h2>Credits</h2>
    <ul>
${credits.map(({ text, url, licence }) => `      <li>${url ? `<a href="${html(url)}">${html(text)}</a>` : html(text)}${licence ? ` (${html(licence)})` : ''}</li>`).join('\n')}
    </ul>
    <p><a href="../">Back to the ride</a></p>
  </body>
</html>
`;

export function offerMapData(): void {
  const layers = readdirSync(TILES).sort();
  // Tiles that the build draws from the other files aren't kept in git.
  const drawn = new Set([...readFileSync('.gitignore', 'utf8').matchAll(/^public\/tiles\/([\w-]+)\/$/gm)].map((m) => m[1]));
  const credits = new Map<string, Credit>();
  for (const layer of layers) {
    const { attribution } = JSON.parse(readFileSync(join(TILES, layer, 'index.json'), 'utf8')) as LayerIndex;
    for (const c of attribution) if (!credits.has(c.text)) credits.set(c.text, c);
  }
  const list = [...credits.values()];

  const always: Entry[] = [
    { name: 'README.txt', bytes: Buffer.from(readMe(list)) },
    { name: 'read-tile.mjs', bytes: readFileSync(join(import.meta.dirname, 'read-tile.mjs')) },
  ];
  const kept = [
    ...filesIn('data').filter((f) => f.endsWith('.json')).map((f) => ({ name: f, bytes: readFileSync(f) })),
    ...layers.filter((l) => !drawn.has(l)).flatMap((l) => filesIn(join(TILES, l))).map((f) => ({ name: f.replace(/^public\//, ''), bytes: readFileSync(f) })),
  ];

  rmSync(OUT, { recursive: true, force: true });
  mkdirSync(OUT, { recursive: true });
  const groups = split(kept, MOST);
  const files = groups.map((group, i) => {
    const name = `ride-around-singapore-map-data${groups.length > 1 ? `-${i + 1}` : ''}.zip`;
    const bytes = zip([...always, ...group]);
    writeFileSync(join(OUT, name), bytes);
    return { name, size: bytes.length };
  });
  writeFileSync(join(OUT, 'index.html'), page(list, files));
  console.log(`Map data to download: ${files.map((f) => `${f.name}, ${(f.size / 1e6).toFixed(1)} MB`).join('; ')}`);
}

if (import.meta.main) offerMapData();
