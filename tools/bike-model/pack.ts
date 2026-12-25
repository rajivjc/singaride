import { promisify } from 'node:util';
import { gzip } from 'node:zlib';
import { MeshoptEncoder } from 'meshoptimizer';
import type { ArrayName, Header, PartData } from '../../src/modules/bike/modelfile.ts';

const TRIANGLES = ['index', 'mid', 'seat'] as const;
/** Components of each vertex, in order. */
const VERTEX = { position: 4, normal: 4, tint: 4, finish: 4, skinIndex: 4, skinWeight: 4 } as const;

const bytes = (a: ArrayBufferView): Uint8Array => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);

/** Orders the vertices the way the triangles use them, which packs and draws best. */
function reorder(part: PartData): PartData {
  const index = part.index.slice();
  const [order, used] = MeshoptEncoder.reorderMesh(index, true, true);
  const remap = new Uint32Array(part.position.length / 4).fill(0xffffffff);
  remap.set(order);
  let count = used;
  // A few vertices may only be in the other lists. Those that none use are left out.
  for (const i of [...(part.mid ?? []), ...(part.seat ?? [])]) if (remap[i] === 0xffffffff) remap[i] = count++;
  const move = <T extends Int16Array<ArrayBuffer> | Int8Array<ArrayBuffer> | Uint8Array<ArrayBuffer>>(from: T, size: number): T => {
    const to = new (from.constructor as new (length: number) => T)(count * size);
    remap.forEach((next, old) => {
      if (next !== 0xffffffff) to.set(from.subarray(old * size, old * size + size), next * size);
    });
    return to;
  };
  const list = (old: Uint32Array<ArrayBuffer>): Uint32Array<ArrayBuffer> => {
    const next = old.map((i) => remap[i]!);
    // Best order for drawing; the vertices stay where the full list wants them.
    const own = next.slice();
    const [ownRemap] = MeshoptEncoder.reorderMesh(own, true, true);
    const back = new Uint32Array(ownRemap.length);
    ownRemap.forEach((to, from) => { if (to !== 0xffffffff) back[to] = from; });
    return own.map((i) => back[i]!);
  };
  return {
    scale: part.scale,
    position: move(part.position, 4),
    ...(part.normal && { normal: move(part.normal, 4) }),
    ...(part.tint && { tint: move(part.tint, 4) }),
    ...(part.finish && { finish: move(part.finish, 4) }),
    ...(part.skinIndex && { skinIndex: move(part.skinIndex, 4), skinWeight: move(part.skinWeight!, 4) }),
    index,
    ...(part.mid && { mid: list(part.mid) }),
    ...(part.seat && { seat: list(part.seat) }),
  };
}

export async function packModel(parts: Record<string, PartData>): Promise<Uint8Array<ArrayBuffer>> {
  await MeshoptEncoder.ready;
  const header: Header = { parts: {} };
  const chunks: Uint8Array[] = [];
  let offset = 0;
  for (const [name, original] of Object.entries(parts)) {
    const part = reorder(original);
    const vertices = part.position.length / 4;
    const arrays: Header['parts'][string]['arrays'] = {};
    const add = (key: ArrayName, packed: Uint8Array, ...indices: [number?]) => {
      arrays[key] = [offset, packed.length, ...indices];
      chunks.push(packed);
      offset += packed.length;
    };
    for (const key of Object.keys(VERTEX) as (keyof typeof VERTEX)[]) {
      const values = part[key];
      if (values) add(key, MeshoptEncoder.encodeVertexBuffer(bytes(values), vertices, VERTEX[key] * values.BYTES_PER_ELEMENT));
    }
    for (const key of TRIANGLES) {
      const list = part[key];
      if (list) add(key, MeshoptEncoder.encodeIndexBuffer(bytes(list), list.length, 4), list.length);
    }
    header.parts[name] = { scale: part.scale, vertices, arrays };
  }
  let json = JSON.stringify(header);
  json = json.padEnd(Math.ceil(json.length / 4) * 4);
  const out = new Uint8Array(4 + json.length + offset);
  new DataView(out.buffer).setUint32(0, json.length, true);
  out.set(new TextEncoder().encode(json), 4);
  let at = 4 + json.length;
  for (const chunk of chunks) {
    out.set(chunk, at);
    at += chunk.length;
  }
  return new Uint8Array(await promisify(gzip)(out, { level: 9 }));
}
