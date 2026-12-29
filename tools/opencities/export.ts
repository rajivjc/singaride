/** Writes a landmark as a .glb file for OpenCities: node tools/opencities/export.ts "Lau Pa Sat" out.glb */
import { writeFileSync } from 'node:fs';
import { MODELS, makeModel, type Stone } from '../../src/modules/civic-district/models.ts';
import { svy21ToWgs84, tileOrigin, worldToSvy21 } from '../../src/world/grid.ts';
import type { Site } from '../buildings/generic.ts';
import { Mesh, type Paint, type V3 } from '../buildings/mesh.ts';
import type { P } from '../buildings/shape.ts';
import { LANDMARKS } from './landmarks.ts';

/** A mesh that remembers how each corner was painted. */
class Painted extends Mesh {
  readonly paints: Paint[] = [];
  override vertex(p: V3, uv: P, paint: Paint): number {
    this.paints.push(paint);
    return super.vertex(p, uv, paint);
  }
}

const [name, out] = process.argv.slice(2);
const landmark = LANDMARKS[name ?? ''];
if (!landmark || !out) throw new Error(`Usage: export.ts <${Object.keys(LANDMARKS).join(' | ')}> out.glb`);

const [mesh, details] = [new Painted(), new Painted()];
const copies = new Map<string, number[]>();
const city = { groundAt: () => 0 };
landmark.draw({
  mesh, details, copies, city, dx: 0, dz: 0, blockers: { circles: [], walls: [], rings: [] },
  open: [], standing: [], seats: [], bare: [], glow: [], placed: [], houses: [], fronts: [], shops: [], goods: [],
} as unknown as Site);

// Columns, balusters and other ornament that the ride draws from one shared shape.
for (const [key, list] of copies) {
  const [, model, stone] = /^civic-(.+)-(\w+)$/.exec(key) ?? [];
  if (!model || !MODELS.includes(model)) throw new Error(`No shape for ${key}`);
  const shape = makeModel(model, stone as Stone);
  const [at, colour, index] = [shape.getAttribute('position'), shape.getAttribute('color'), shape.getIndex()!];
  // The red and blue channels also carry a pattern number, in whole steps, and hollows are darker.
  const share = (i: number): string => {
    const hex = [colour.getX(i), colour.getY(i), colour.getZ(i)].map((v) => Math.round((v % 2) * 255));
    return `#${hex.map((v) => Math.min(255, Math.max(0, v)).toString(16).padStart(2, '0')).join('')}`;
  };
  const paints = Array.from({ length: at.count }, (_, i): Paint => ({ facade: 'plain', colour: share(i) }));
  for (let k = 0; k < list.length; k += 5) {
    const [x, y, z, yaw, size] = list.slice(k, k + 5) as [number, number, number, number, number];
    const [c, s] = [Math.cos(yaw) * size, Math.sin(yaw) * size];
    const first = details.position.length / 3;
    for (let i = 0; i < at.count; i++) details.vertex([x + at.getX(i) * c + at.getZ(i) * s, y + at.getY(i) * size, z - at.getX(i) * s + at.getZ(i) * c], [0, 0], paints[i]!);
    for (let i = 0; i < index.count; i++) details.index.push(first + index.getX(i));
  }
}

const NAMES: Partial<Record<Paint['facade'], string>> = {
  tiles: 'roof tile', roof: 'concrete', metal: 'metal', brick: 'brick', shopfront: 'dull', lobby: 'glass', punched: 'glass', curtain: 'glass', greenhouse: 'glass',
};
const nameOf = (p: Paint): string => landmark.material?.(p) ?? (p.accent === 'lamp' ? 'lamp' : NAMES[p.facade] ?? 'paint');

interface Group { name: string; colour: string; position: number[]; normal: number[]; index: number[]; seen: Map<string, number> }
const groups = new Map<string, Group>();
const [cx, cz] = landmark.centre;
let high = 0;
for (const part of [mesh, details]) {
  const { position: at, index } = part;
  const point = (i: number): V3 => [at[i * 3]!, at[i * 3 + 1]!, at[i * 3 + 2]!];
  const normals = new Float64Array(at.length);
  const faces: [number, number, number][] = [];
  const drawn = new Set<string>();
  for (let i = 0; i < index.length; i += 3) {
    const three = [index[i]!, index[i + 1]!, index[i + 2]!] as [number, number, number];
    const [a, b, c] = three.map(point) as [V3, V3, V3];
    const [u, w] = [[0, 1, 2].map((k) => b[k]! - a[k]!), [0, 1, 2].map((k) => c[k]! - a[k]!)] as [V3, V3];
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    if (Math.hypot(...n) < 1e-7) continue;
    const key = [a, b, c].map((p) => p.map((v) => v.toFixed(3)).join()).sort().join(';');
    if (drawn.has(key)) continue;
    drawn.add(key);
    faces.push(three);
    for (const v of three) for (const k of [0, 1, 2]) normals[v * 3 + k]! += n[k]!;
  }
  for (const face of faces) {
    const paint = part.paints[face[0]]!;
    const label = nameOf(paint);
    const key = `${label} ${paint.colour}`;
    let g = groups.get(key);
    if (!g) groups.set(key, (g = { name: label, colour: paint.colour, position: [], normal: [], index: [], seen: new Map() }));
    for (const v of face) {
      const id = `${part === mesh ? 'm' : 'd'}${v}`;
      let i = g.seen.get(id);
      if (i === undefined) {
        i = g.position.length / 3;
        g.seen.set(id, i);
        const [x, y, z] = point(v);
        const n = [0, 1, 2].map((k) => normals[v * 3 + k]!);
        const l = Math.hypot(...n) || 1;
        g.position.push(x - cx, y, z - cz);
        g.normal.push(...n.map((k) => k / l));
        high = Math.max(high, y);
      }
      g.index.push(i);
    }
  }
}

const chunks: Buffer[] = [];
let offset = 0;
const gltf = {
  asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
  meshes: [{ primitives: [] as object[] }], materials: [] as object[], accessors: [] as object[], bufferViews: [] as object[], buffers: [] as object[],
};
function accessor(list: Float32Array | Uint32Array, vector: boolean): number {
  const bytes = Buffer.from(list.buffer);
  gltf.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length });
  chunks.push(bytes);
  offset += bytes.length;
  const [min, max] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  if (vector) list.forEach((v, i) => { min[i % 3] = Math.min(min[i % 3]!, v); max[i % 3] = Math.max(max[i % 3]!, v); });
  gltf.accessors.push({
    bufferView: gltf.bufferViews.length - 1, componentType: vector ? 5126 : 5125,
    count: vector ? list.length / 3 : list.length, type: vector ? 'VEC3' : 'SCALAR', ...(vector && { min, max }),
  });
  return gltf.accessors.length - 1;
}
const linear = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
let triangles = 0;
for (const g of groups.values()) {
  const c = parseInt(g.colour.slice(1), 16);
  gltf.materials.push({ name: g.name, pbrMetallicRoughness: { baseColorFactor: [c >> 16, (c >> 8) & 255, c & 255].map((v) => linear(v / 255)).concat(1), metallicFactor: 0 } });
  gltf.meshes[0]!.primitives.push({
    attributes: { POSITION: accessor(new Float32Array(g.position), true), NORMAL: accessor(new Float32Array(g.normal), true) },
    indices: accessor(new Uint32Array(g.index), false), material: gltf.materials.length - 1,
  });
  triangles += g.index.length / 3;
}
gltf.buffers.push({ byteLength: offset });
let json = Buffer.from(JSON.stringify(gltf));
json = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, 32)]);
const word = (...values: number[]): Buffer => Buffer.from(new Uint32Array(values).buffer);
writeFileSync(out, Buffer.concat([word(0x46546c67, 2, 28 + json.length + offset, json.length, 0x4e4f534a), json, word(offset, 0x4e4942), ...chunks]));

const [tx, tz] = landmark.tile.split('_').map(Number) as [number, number];
const origin = tileOrigin(tx, tz);
const { e, n } = worldToSvy21(cx + origin.x, cz + origin.z);
const spot = svy21ToWgs84(e, n);
console.log(JSON.stringify({ at: [spot.lat, spot.lon].map((v) => Number(v.toFixed(7))), high: Number(high.toFixed(2)), triangles, materials: groups.size }));
