import type { Texture, Vector2, WebGLRenderer } from 'three';
import { afterEach, expect, test, vi } from 'vitest';
import { SlowUpload } from '../src/modules/shopfronts/upload.ts';

afterEach(() => vi.unstubAllGlobals());

test('a large picture is sent whole, from the bottom up, and every strip is turned by itself', async () => {
  const picture = { width: 300, height: 150, close: vi.fn() } as unknown as ImageBitmap;
  const cut = vi.fn((_: ImageBitmap, x: number, y: number, width: number, height: number, options: ImageBitmapOptions) =>
    Promise.resolve({ x, y, width, height, turned: options.imageOrientation === 'flipY', close() {} }));
  vi.stubGlobal('createImageBitmap', cut);
  const sent: unknown[] = [];
  const renderer = {
    copyTextureToTexture: (part: Texture, _: Texture, __: null, at: Vector2) => sent.push([at.y, { ...(part.image as object), close: null }]),
  } as unknown as WebGLRenderer;

  const upload = new SlowUpload(picture, 1);
  let done: Texture | null = null;
  for (let i = 0; i < 10 && !done; i++) {
    await Promise.resolve();
    done = upload.step(renderer);
  }
  expect(done).not.toBeNull();
  const strip = (y: number, height: number) => ({ x: 0, y, width: 300, height, turned: true, close: null });
  expect(sent).toEqual([[0, strip(86, 64)], [64, strip(22, 64)], [128, strip(0, 22)]]);
  expect(picture.close).toHaveBeenCalledOnce();
});
