/** Prints what is inside .tile files: npm run tiles:inspect -- public/tiles/ground/117_117.tile */
import { readFile } from 'node:fs/promises';
import { unpackTile } from '../src/world/tilefile.ts';

const files = process.argv.slice(2);
if (files.length === 0) {
  console.error('Usage: npm run tiles:inspect -- <file.tile> ...');
  process.exit(1);
}

for (const file of files) {
  const bytes = await readFile(file);
  const tile = await unpackTile(new Uint8Array(bytes).buffer);
  console.log(`${file}  ${(bytes.length / 1024).toFixed(1)} KB  ${tile.layer} ${tile.tx}_${tile.ty}`);
  for (const m of tile.meshes ?? []) {
    console.log(`  mesh      ${m.material}: ${m.index.length / 3} triangles, ${m.position.length / 3} vertices`);
  }
  for (const i of tile.instances ?? []) console.log(`  instances ${i.model}: ${i.transform.length / 5}`);
  if (tile.ground) {
    let lo = Infinity;
    let hi = -Infinity;
    for (const h of tile.ground.height) {
      lo = Math.min(lo, h);
      hi = Math.max(hi, h);
    }
    console.log(`  ground    ${lo.toFixed(2)} m to ${hi.toFixed(2)} m`);
  }
  for (const d of tile.decks ?? []) console.log(`  deck      surface ${d.surface}: ${d.index.length / 3} triangles`);
  if (tile.blockers) {
    const { starts, walls, circles } = tile.blockers;
    console.log(`  blockers  ${starts?.length ?? 0} rings, ${(walls?.length ?? 0) / 6} walls, ${(circles?.length ?? 0) / 5} circles`);
  }
  if (tile.data) console.log(`  data      ${Object.keys(tile.data).join(', ')}`);
}
