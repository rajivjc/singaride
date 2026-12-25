export interface Shape {
  name: string;
  /** Width over height. Null for the shape of the window. */
  aspect: number | null;
}

export const SHAPES: readonly Shape[] = [
  { name: 'Full', aspect: null },
  { name: 'Wide', aspect: 16 / 9 },
  { name: 'Square', aspect: 1 },
  { name: 'Portrait', aspect: 4 / 5 },
  { name: 'Story', aspect: 9 / 16 },
];

export interface Size {
  width: number;
  height: number;
}

/** The largest box of a shape inside a window. */
export function boxIn(window: Size, aspect: number | null): Size {
  const own = window.width / window.height;
  if (aspect === null || Math.abs(aspect - own) < 0.001) return { ...window };
  return aspect > own
    ? { width: window.width, height: window.width / aspect }
    : { width: window.height * aspect, height: window.height };
}

/** Degrees from top to bottom of the box, when the window shows `fov`. */
export function boxFov(fov: number, window: Size, box: Size): number {
  const half = (Math.tan((fov * Math.PI) / 360) * box.height) / window.height;
  return (Math.atan(half) * 360) / Math.PI;
}

/** The size of the saved picture: `longest` pixels along the long side, in whole pixels. */
export function pictureSize(box: Size, longest: number): Size {
  const scale = longest / Math.max(box.width, box.height);
  return { width: Math.round(box.width * scale), height: Math.round(box.height * scale) };
}
