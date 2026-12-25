import { BufferAttribute, BufferGeometry } from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/**
 * The sculpted bike and rider, made by `npm run bike:model`. Gzipped: a u32
 * with the length of the JSON, the JSON padded to 4 bytes, then the arrays,
 * each packed by meshoptimizer.
 *
 * Each part has these attributes, all small integers:
 *   position  i16 x 4, times `scale`; the fourth is unused
 *   normal    i8 x 4; the fourth is unused
 *   tint      u8 x 4: sRGB colour, then how open to the sky it is
 *   finish    u8 x 4: roughness, metalness, pattern, unused
 *   skinIndex, skinWeight  u8 x 4, only on parts that bend
 *
 * The triangle lists share those vertices: `index` is the whole part, `mid` a
 * lighter copy for further away, and `seat` only what the rider can see of it
 * from the saddle, wherever they look.
 *
 * The part called `shade` is different: one coarse copy of the whole bike and
 * rider, jointed all over, that only casts the shadow. It has no colours.
 */
export interface PartData {
  scale: number;
  position: Int16Array<ArrayBuffer>;
  normal?: Int8Array<ArrayBuffer>;
  tint?: Uint8Array<ArrayBuffer>;
  finish?: Uint8Array<ArrayBuffer>;
  skinIndex?: Uint8Array<ArrayBuffer>;
  skinWeight?: Uint8Array<ArrayBuffer>;
  index: Uint32Array<ArrayBuffer>;
  mid?: Uint32Array<ArrayBuffer>;
  seat?: Uint32Array<ArrayBuffer>;
}

export interface ModelPart {
  full: BufferGeometry;
  mid: BufferGeometry;
  seat?: BufferGeometry;
}

export type ArrayName = Exclude<keyof PartData, 'scale'>;
export interface Header {
  parts: Record<string, {
    scale: number;
    vertices: number;
    /** Where each packed array starts, how many bytes it has, and for triangle lists how many indices. */
    arrays: Partial<Record<ArrayName, [offset: number, bytes: number, indices?: number]>>;
  }>;
}

export async function unpackModel(file: Uint8Array<ArrayBuffer>): Promise<Map<string, ModelPart>> {
  const stream = new Blob([file]).stream().pipeThrough(new DecompressionStream('gzip'));
  const [raw] = await Promise.all([new Response(stream).arrayBuffer(), MeshoptDecoder.ready]);
  const jsonLength = new DataView(raw).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 4, jsonLength))) as Header;
  const start = 4 + jsonLength;
  const result = new Map<string, ModelPart>();
  for (const [name, { scale, vertices, arrays }] of Object.entries(header.parts)) {
    const packed = (key: ArrayName) => new Uint8Array(raw, start + arrays[key]![0], arrays[key]![1]);
    const attribute = (key: ArrayName, size: number): ArrayBuffer => {
      const out = new Uint8Array(vertices * size);
      MeshoptDecoder.decodeVertexBuffer(out, vertices, size, packed(key));
      return out.buffer;
    };
    const triangles = (key: ArrayName): BufferAttribute => {
      const count = arrays[key]![2]!;
      const size = vertices < 65536 ? 2 : 4;
      const out = new Uint8Array(count * size);
      MeshoptDecoder.decodeIndexBuffer(out, count, size, packed(key));
      return new BufferAttribute(size === 2 ? new Uint16Array(out.buffer) : new Uint32Array(out.buffer), 1);
    };

    // Whole metres, so that bones, shadows and bounds need no special case.
    const steps = new Int16Array(attribute('position', 8));
    const position = new Float32Array(vertices * 3);
    for (let i = 0; i < vertices; i++) {
      for (let k = 0; k < 3; k++) position[i * 3 + k] = steps[i * 4 + k]! * scale;
    }
    const attributes: Record<string, BufferAttribute> = {
      position: new BufferAttribute(position, 3),
    };
    if (arrays.normal) attributes.normal = new BufferAttribute(new Int8Array(attribute('normal', 4)), 4, true);
    if (arrays.tint) attributes.tint = new BufferAttribute(new Uint8Array(attribute('tint', 4)), 4, true);
    if (arrays.finish) attributes.finish = new BufferAttribute(new Uint8Array(attribute('finish', 4)), 4, true);
    if (arrays.skinIndex) {
      attributes.skinIndex = new BufferAttribute(new Uint8Array(attribute('skinIndex', 4)), 4);
      attributes.skinWeight = new BufferAttribute(new Uint8Array(attribute('skinWeight', 4)), 4, true);
    }
    const detail = (key: ArrayName): BufferGeometry => {
      const geometry = new BufferGeometry();
      for (const [attributeName, values] of Object.entries(attributes)) geometry.setAttribute(attributeName, values);
      return geometry.setIndex(triangles(key));
    };
    const full = detail('index');
    result.set(name, { full, mid: arrays.mid ? detail('mid') : full, ...(arrays.seat && { seat: detail('seat') }) });
  }
  return result;
}
