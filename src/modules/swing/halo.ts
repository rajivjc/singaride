import { CanvasTexture, SRGBColorSpace } from 'three';

/** A soft round light, for what has to be seen from afar. */
export function haloPicture(core = '#ffe9b8', edge = '#ffd98a'): CanvasTexture {
  const canvas = Object.assign(document.createElement('canvas'), { width: 64, height: 64 });
  const pen = canvas.getContext('2d')!;
  const soft = pen.createRadialGradient(32, 32, 0, 32, 32, 32);
  soft.addColorStop(0, `${core}ff`);
  soft.addColorStop(0.45, `${edge}90`);
  soft.addColorStop(1, `${edge}00`);
  pen.fillStyle = soft;
  pen.fillRect(0, 0, 64, 64);
  const picture = new CanvasTexture(canvas);
  picture.colorSpace = SRGBColorSpace;
  return picture;
}
