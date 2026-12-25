import { BufferAttribute, BufferGeometry } from 'three';
import type { ModelPart } from './modelfile.ts';

export interface Placed {
  part: string;
  /** The joint that carries the whole part. Left out for parts that bend, which name their own. */
  joint?: number;
  /** The left hand is the right one, mirrored. */
  mirrored?: boolean;
}

const SIZES = { position: 3, normal: 4, tint: 4, finish: 4, skinIndex: 4, skinWeight: 4 } as const;
type Name = keyof typeof SIZES;

/**
 * Puts every part into one jointed shape, so that the whole bike and rider are
 * a single thing to draw. Each part keeps its own coordinates, and its joint
 * puts it in place. Gives one geometry for each level; they share the vertices.
 */
export function joinParts<L extends keyof ModelPart>(parts: Map<string, ModelPart>, placed: readonly Placed[], levels: readonly L[]): Record<L, BufferGeometry> {
  const pieces = placed.map((p) => {
    const part = parts.get(p.part);
    if (!part) throw new Error(`The bike model has no part called ${p.part}`);
    return { ...p, ...part, attributes: part.full.attributes, count: part.full.attributes.position!.count };
  });
  const total = pieces.reduce((sum, { count }) => sum + count, 0);
  const all = {
    position: new Float32Array(total * 3),
    normal: new Int8Array(total * 4),
    tint: new Uint8Array(total * 4),
    finish: new Uint8Array(total * 4),
    skinIndex: new Uint8Array(total * 4),
    skinWeight: new Uint8Array(total * 4),
  };
  const lists = Object.fromEntries(levels.map((level) => [
    level, new Uint32Array(pieces.reduce((sum, piece) => sum + (piece[level]?.index!.count ?? 0), 0)),
  ])) as Record<L, Uint32Array>;
  const filled = Object.fromEntries(levels.map((level) => [level, 0])) as Record<L, number>;

  let base = 0;
  for (const piece of pieces) {
    const { attributes: own, joint, mirrored, count } = piece;
    for (const name of Object.keys(SIZES) as Name[]) {
      const from = own[name];
      if (from) all[name].set(from.array as Float32Array, base * SIZES[name]);
    }
    if (joint !== undefined) {
      for (let i = base; i < base + count; i++) {
        all.skinIndex[i * 4] = joint;
        all.skinWeight[i * 4] = 255;
      }
    }
    if (mirrored) {
      for (let i = base; i < base + count; i++) {
        all.position[i * 3]! *= -1;
        all.normal[i * 4]! *= -1;
      }
    }
    for (const level of levels) {
      const list = piece[level]?.index!.array;
      if (!list) continue;
      const to = lists[level];
      const start = filled[level];
      for (let i = 0; i < list.length; i++) {
        // A mirrored triangle turns inside out, unless two of its corners change places.
        const k = mirrored ? i - (i % 3) + [0, 2, 1][i % 3]! : i;
        to[start + i] = list[k]! + base;
      }
      filled[level] = start + list.length;
    }
    base += count;
  }

  const attributes = (Object.keys(SIZES) as Name[]).map((name) => (
    [name, new BufferAttribute(all[name], SIZES[name], name !== 'position' && name !== 'skinIndex')] as const));
  return Object.fromEntries(levels.map((level) => {
    const geometry = new BufferGeometry();
    for (const [name, attribute] of attributes) geometry.setAttribute(name, attribute);
    return [level, geometry.setIndex(new BufferAttribute(lists[level], 1))];
  })) as Record<L, BufferGeometry>;
}
