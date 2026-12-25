import type { BufferAttribute, BufferGeometry, Texture } from 'three';

/**
 * Lets go of shapes and pictures once the graphics card has its own copy. three.js keeps
 * both for the life of the page, which on a phone is a good part of all the memory there is.
 * If the graphics card loses its copy, the page starts again. See core/resume.ts.
 */

const emptied = <T extends BufferAttribute['array']>(array: T): T => new (array.constructor as new (n: number) => T)(0);

/** For shapes that never change and that nothing reads again. Set the bounds before this. */
export function freeShape(geometry: BufferGeometry): void {
  if (!geometry.boundingSphere) geometry.computeBoundingSphere();
  for (const attribute of [...Object.values(geometry.attributes), geometry.index] as (BufferAttribute | null)[]) {
    // `count` stays what it was.
    attribute?.onUpload(() => {
      attribute.array = emptied(attribute.array);
    });
  }
}

/** For pictures made or read once. */
export function freePicture(texture: Texture): void {
  texture.onUpdate = () => {
    texture.onUpdate = null;
    const image = texture.image as { data?: unknown; width: number; height: number; depth?: number };
    // The size stays, because it is still asked for.
    texture.source.data = { data: null, width: image.width, height: image.height, depth: image.depth };
    if (image instanceof HTMLCanvasElement) image.width = image.height = 0;
    for (const level of (texture.mipmaps ?? []) as { data: unknown }[]) level.data = null;
  };
}
