import { LinearFilter, LinearMipmapLinearFilter, SRGBColorSpace, Texture, Vector2, type WebGLRenderer } from 'three';

/** Rows sent in one frame. The whole sheet at once holds the picture up for a tenth of a second. */
const ROWS = 64;

/** How the sheet is read: with its colours untouched. */
export const AS_PAINTED: ImageBitmapOptions = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };

/**
 * And turned the way up that WebGL wants. Only done to what is sent, never to the whole sheet first:
 * Firefox 153 sends the top of a picture for any part cut out of it, unless that part is turned as well.
 */
const TURNED: ImageBitmapOptions = { ...AS_PAINTED, imageOrientation: 'flipY' };

/** A texture with the settings of the sheet. The picture must be turned already. */
function sheetTexture(image: ImageBitmap, anisotropy: number): Texture {
  const texture = new Texture(image);
  texture.flipY = false;
  texture.colorSpace = SRGBColorSpace;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

/** The whole picture, small enough to send at once. Its colours are right while the sharp one is on its way. */
export async function preview(picture: ImageBitmap): Promise<Texture> {
  return sheetTexture(await createImageBitmap(picture, { ...TURNED, resizeWidth: 512, resizeHeight: 512, resizeQuality: 'medium' }), 1);
}

/** Sends a large picture to the graphics card a strip at a time, one strip a frame. */
export class SlowUpload {
  private picture: ImageBitmap;
  private texture: Texture;
  private row = 0;
  private strip: ImageBitmap | null = null;
  private failed: unknown = null;

  /** Closes the picture when all of it has been sent. */
  constructor(picture: ImageBitmap, anisotropy: number) {
    this.picture = picture;
    // Only the size, so that the first use makes room on the card and sends nothing.
    this.texture = sheetTexture({ width: picture.width, height: picture.height } as unknown as ImageBitmap, anisotropy);
    this.texture.source.dataReady = false;
    // The smaller sizes are made once, after the last strip.
    this.texture.mipmapsAutoUpdate = false;
    this.cut();
  }

  private get rows(): number {
    return Math.min(ROWS, this.picture.height - this.row);
  }

  /** Copied out beforehand, because some browsers read the whole picture to send a part of it. */
  private cut(): void {
    const { width, height } = this.picture;
    // WebGL's first row is the bottom one.
    createImageBitmap(this.picture, 0, height - this.row - this.rows, width, this.rows, TURNED)
      .then((strip) => { this.strip = strip; }, (error: unknown) => { this.failed = error; });
  }

  /** Call once a frame. Gives the texture when all of it has been sent. */
  step(renderer: WebGLRenderer): Texture | null {
    if (this.failed) throw this.failed;
    if (!this.strip) return null;
    const last = this.row + this.rows >= this.picture.height;
    this.texture.mipmapsAutoUpdate = last;
    const part = new Texture(this.strip);
    renderer.copyTextureToTexture(part, this.texture, null, new Vector2(0, this.row));
    this.strip.close();
    this.strip = null;
    if (last) {
      this.picture.close();
      return this.texture;
    }
    this.row += this.rows;
    this.cut();
    return null;
  }
}
