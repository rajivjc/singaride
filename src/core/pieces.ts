/** A stretch of a picture along one side, drawn by itself. */
export interface Piece {
  /** Where the drawing starts. It may go on past the end of the picture. */
  at: number;
  /** The part of the picture that is kept from it. */
  from: number;
  to: number;
}

/**
 * Cuts `length` pixels into pieces that a canvas of `canvas` pixels can draw. Pieces overlap by
 * twice `margin`, because what stands just outside a drawing, such as the glow of a lamp, is
 * missing at its edges.
 */
export function pieces(length: number, canvas: number, margin: number): Piece[] {
  const all: Piece[] = [];
  const step = Math.max(1, canvas - 2 * margin);
  for (let at = 0, from = 0; from < length; at += step) {
    const to = at + canvas >= length ? length : at + canvas - margin;
    all.push({ at, from, to });
    from = to;
  }
  return all;
}
