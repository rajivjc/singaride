import { BufferAttribute, BufferGeometry, type TypedArray } from 'three';

interface FlatAttribute { array: TypedArray; itemSize: number; normalized: boolean }

/** A shape as plain numbers, which can go from one thread to another. */
export interface Flat {
  attributes: Record<string, FlatAttribute>;
  index: FlatAttribute | null;
  /** The people's simpler ways to join the same corners. See LIGHTER in the people's body.ts. */
  lighter?: Uint16Array[];
}

const flat = ({ array, itemSize, normalized }: BufferAttribute): FlatAttribute => ({ array: array as TypedArray, itemSize, normalized });
const full = ({ array, itemSize, normalized }: FlatAttribute): BufferAttribute => new BufferAttribute(array, itemSize, normalized);

export function flatten({ attributes, index, userData }: BufferGeometry): Flat {
  return {
    attributes: Object.fromEntries(Object.entries(attributes).map(([name, a]) => [name, flat(a as BufferAttribute)])),
    index: index && flat(index),
    ...(userData.lighter && { lighter: userData.lighter as Uint16Array[] }),
  };
}

export function unflatten({ attributes, index, lighter }: Flat): BufferGeometry {
  const geometry = new BufferGeometry();
  for (const [name, a] of Object.entries(attributes)) geometry.setAttribute(name, full(a));
  if (index) geometry.setIndex(full(index));
  if (lighter) geometry.userData.lighter = lighter;
  return geometry;
}
