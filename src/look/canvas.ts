/** Something to paint on and read back, also in a worker, where there is no page. Fails where a browser can't do that. */
export function canvasFor(width: number, height: number): CanvasRenderingContext2D {
  const canvas = typeof document === 'undefined' ? new OffscreenCanvas(width, height) : document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('There is no 2D canvas here');
  return context as CanvasRenderingContext2D;
}
