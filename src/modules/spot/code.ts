/** A corner of the city to look for: where the picture was taken, and how. World metres, with y up. */
export interface View {
  x: number;
  y: number;
  z: number;
  /** Radians clockwise from north, and above level. */
  heading: number;
  pitch: number;
  /** Degrees from top to bottom of the picture. */
  fov: number;
}

/** Width over height of every picture. */
export const ASPECT = 4 / 3;
const VERSION = 1;
const BYTES = 16;
/** Nothing is built further from the middle of the grid than this. */
const FURTHEST = 32_000;
const HIGHEST = 400;
const TURN = 2 * Math.PI;

/** So that nobody can read the answer in the address, and links stay short. Not a secret. */
export function encode({ x, y, z, heading, pitch, fov }: View): string {
  const data = new DataView(new ArrayBuffer(BYTES));
  data.setUint8(0, VERSION);
  data.setInt32(1, Math.round(x * 10));
  data.setInt32(5, Math.round(z * 10));
  data.setInt16(9, Math.round(y * 10));
  data.setUint16(11, Math.round(((((heading % TURN) + TURN) % TURN) / TURN) * 65535));
  data.setInt16(13, Math.round(pitch * 10_000));
  data.setUint8(15, Math.round(fov * 2));
  return btoa(String.fromCharCode(...new Uint8Array(data.buffer))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
}

/** Null for anything that can't be a view: links come from strangers. */
export function decode(code: string): View | null {
  if (!/^[\w-]{22}$/.test(code)) return null;
  const text = atob(code.replaceAll('-', '+').replaceAll('_', '/'));
  const data = new DataView(Uint8Array.from(text, (c) => c.charCodeAt(0)).buffer);
  if (data.byteLength !== BYTES || data.getUint8(0) !== VERSION) return null;
  const view: View = {
    x: data.getInt32(1) / 10,
    z: data.getInt32(5) / 10,
    y: data.getInt16(9) / 10,
    heading: (data.getUint16(11) / 65535) * TURN,
    pitch: data.getInt16(13) / 10_000,
    fov: data.getUint8(15) / 2,
  };
  const fine = Math.abs(view.x) < FURTHEST && Math.abs(view.z) < FURTHEST && view.y > -20 && view.y < HIGHEST
    && Math.abs(view.pitch) <= 1.55 && view.fov >= 5 && view.fov <= 110;
  return fine ? view : null;
}
