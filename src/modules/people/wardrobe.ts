/**
 * Shares out clothes over a few draws. A draw sends all its pieces for each of its people, worn or
 * not, so each draw gets pieces that much the same people wear, and only those people are in it.
 * Someone in a shirt and a cap may be in three draws: one for the body, one for shirts, one for caps.
 */

/** A draw fewer is worth sending this many triangles more. */
const WORTH = 1500;

function count(bits: number): number {
  bits -= (bits >>> 1) & 0x55555555;
  bits = (bits & 0x33333333) + ((bits >>> 2) & 0x33333333);
  return Math.imul((bits + (bits >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
}

interface Share {
  /** A bit for each piece. */
  pieces: number;
  triangles: number;
  /** A bit for each person who wears any of the pieces. */
  people: Uint32Array;
  cost: number;
}

/**
 * The pieces for each draw, as masks: every piece that anyone wears is in exactly one of them.
 * `masks` is what each person wears, and `triangles` how many each piece has.
 */
export function shareOut(masks: ArrayLike<number>, triangles: ArrayLike<number>, draws: number): number[] {
  const words = Math.ceil(masks.length / 32);
  const shares: Share[] = [];
  for (let bit = 0; bit < triangles.length; bit++) {
    const people = new Uint32Array(words);
    let n = 0;
    for (let i = 0; i < masks.length; i++) {
      if (((masks[i]! >>> bit) & 1) === 0) continue;
      people[i >>> 5]! |= 1 << (i & 31);
      n++;
    }
    if (n > 0 && triangles[bit]! > 0) shares.push({ pieces: (1 << bit) >>> 0, triangles: triangles[bit]!, people, cost: n * triangles[bit]! });
  }
  /** Triangles that nobody wears, if two shares become one. */
  const waste = (a: Share, b: Share): number => {
    let n = 0;
    for (let w = 0; w < words; w++) n += count(a.people[w]! | b.people[w]!);
    return n * (a.triangles + b.triangles) - a.cost - b.cost;
  };
  const between = shares.map((a, i) => shares.map((b, j) => (j < i ? waste(a, b) : 0)));
  while (shares.length > 1) {
    let [best, x, y] = [Infinity, 0, 0];
    for (let i = 1; i < shares.length; i++) {
      for (let j = 0; j < i; j++) if (between[i]![j]! < best) [best, x, y] = [between[i]![j]!, i, j];
    }
    if (shares.length <= draws && best > WORTH) break;
    const [a, b] = [shares[x]!, shares[y]!];
    shares[y] = {
      pieces: (a.pieces | b.pieces) >>> 0,
      triangles: a.triangles + b.triangles,
      people: a.people.map((bits, w) => bits | b.people[w]!),
      cost: a.cost + b.cost + best,
    };
    shares.splice(x, 1);
    between.splice(x, 1);
    for (const row of between) row.splice(x, 1);
    for (let j = 0; j < shares.length; j++) {
      if (j < y) between[y]![j] = waste(shares[y]!, shares[j]!);
      else if (j > y) between[j]![y] = waste(shares[j]!, shares[y]!);
    }
  }
  return shares.map((s) => s.pieces);
}
