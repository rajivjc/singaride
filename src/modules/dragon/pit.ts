/** The sand pit, its tiled wall, and what stands on the grass beside it. */
import { Pen, mix } from './pen.ts';
import { BENCH, HORSE, PIT, SIGN, type P, type V3 } from './place.ts';

const TILE = 0.2;
const PALE = '#a9b2b1';
const BLUES = ['#40699a', '#3a5f90', '#4b76a3'];
/** Pale blue tiles with a cloud in them, laid at the corners during repairs. */
const CLOUDS = ['#9db4bd', '#8fabb8', '#a8bcc2'];

const hash = (a: number, b: number): number => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/** The colour of a tile: how far along the wall it is, and its row, 0 at the ground, 1 above, then across the top. */
function colourOf(k: number, row: number, count: number, side: number): string {
  const blue = BLUES[Math.floor(hash(k, side + 4) * 3)]!;
  if (k < 2 || k >= count - 2) return row ? blue : PALE;
  const m = (k - 14 + side * 4 + 90) % 30;
  // Two blue tiles with one between them a row lower; then a block of four.
  if (row ? m === 0 || m === 2 : m === 1) return blue;
  if (m === 14 || m === 15) return blue;
  if (row > 1 && hash(k * 3 + row, side) < (k < 9 || k > count - 9 ? 0.4 : 0.06)) return CLOUDS[Math.floor(hash(k, row) * 3)]!;
  return PALE;
}

export function sandAt(x: number, z: number): number {
  // Trodden down in the middle and by the slides, heaped a little against the wall.
  const edge = Math.max(Math.abs(x) / (PIT.wide / 2), Math.abs(z) / (PIT.long / 2));
  return PIT.sand + 0.025 * Math.sin(x * 1.3 + z * 0.7) * Math.cos(z * 1.1 - x * 0.4) + 0.012 * Math.sin(x * 3.1 - z * 2.3) + 0.03 * Math.max(0, edge - 0.7);
}

export function pit(pen: Pen): void {
  const [w, l] = [PIT.wide / 2, PIT.long / 2];
  const high = PIT.top / 2;
  // Each side runs from one corner to the next, with the outside on its left.
  const corners: P[] = [[-w, l], [-w, -l], [w, -l], [w, l]];
  corners.forEach((a, side) => {
    const b = corners[(side + 1) % 4]!;
    const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const [ux, uz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length];
    const at = (u: number, up: number, deep: number): V3 => [a[0] + ux * u - uz * deep, up, a[1] + uz * u + ux * deep];
    const out: V3 = [uz, 0, -ux];
    const count = Math.round(length / TILE);
    const run = (row: number, draw: (from: number, to: number, colour: string) => void): void => {
      for (let k = 0; k < count;) {
        const colour = colourOf(k, row, count, side);
        let to = k + 1;
        while (to < count && colourOf(to, row, count, side) === colour) to++;
        draw(k, to, colour);
        k = to;
      }
    };
    for (const row of [0, 1]) {
      run(row, (from, to, colour) => pen.quad(
        [at(from * TILE, row * high, 0), at(to * TILE, row * high, 0), at(to * TILE, (row + 1) * high, 0), at(from * TILE, (row + 1) * high, 0)], colour, 'tile', out,
        [[from, row], [to, row], [to, row + 1], [from, row + 1]]));
    }
    // Two tiles across the top. The corners belong to the long sides.
    const skip = side % 2 ? 2 : 0;
    for (const row of [2, 3]) {
      run(row, (from, to, colour) => {
        const [f, t] = [Math.max(from, skip), Math.min(to, count - skip)];
        if (f >= t) return;
        const deep = (row - 2) * TILE;
        pen.quad([at(f * TILE, PIT.top, deep), at(t * TILE, PIT.top, deep), at(t * TILE, PIT.top, deep + TILE), at(f * TILE, PIT.top, deep + TILE)], colour, 'tile', [0, 1, 0],
          [[f, row], [t, row], [t, row + 1], [f, row + 1]]);
      });
    }
    run(1, (from, to, colour) => {
      const [f, t] = [Math.max(from, 2), Math.min(to, count - 2)];
      if (f >= t) return;
      pen.quad([at(f * TILE, PIT.top - high, PIT.wall), at(t * TILE, PIT.top - high, PIT.wall), at(t * TILE, PIT.top, PIT.wall), at(f * TILE, PIT.top, PIT.wall)], colour, 'tile', [-out[0], 0, -out[2]],
        [[f, 0], [t, 0], [t, 1], [f, 1]]);
    });
  });

  const [nx, nz] = [28, 32];
  const [hw, hl] = [w - PIT.wall + 0.01, l - PIT.wall + 0.01];
  const e = 0.05;
  const ids = Array.from({ length: nz + 1 }, (_, j) => Array.from({ length: nx + 1 }, (_, i) => {
    const [x, z] = [mix(-hw, hw, i / nx), mix(-hl, hl, j / nz)];
    const n: V3 = [(sandAt(x - e, z) - sandAt(x + e, z)) / (2 * e), 1, (sandAt(x, z - e) - sandAt(x, z + e)) / (2 * e)];
    const k = Math.hypot(...n);
    return pen.corner([x, sandAt(x, z), z], [n[0] / k, n[1] / k, n[2] / k], [x, z], [0.79, 0.765, 0.71], 'sand');
  }));
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    pen.triangle(ids[j]![i]!, ids[j]![i + 1]!, ids[j + 1]![i + 1]!);
    pen.triangle(ids[j]![i]!, ids[j + 1]![i + 1]!, ids[j + 1]![i]!);
  }
}

/** Letters of five by seven dots, one number for each row from the top. */
const LETTERS: Record<string, number[]> = {
  A: [14, 17, 17, 31, 17, 17, 17], D: [30, 17, 17, 17, 17, 17, 30], G: [14, 17, 16, 23, 17, 17, 15], H: [17, 17, 17, 31, 17, 17, 17], L: [16, 16, 16, 16, 16, 16, 31], N: [17, 25, 25, 21, 19, 19, 17],
  O: [14, 17, 17, 17, 17, 17, 14], P: [30, 17, 17, 30, 16, 16, 16], R: [30, 17, 17, 30, 20, 18, 17], T: [31, 4, 4, 4, 4, 4, 4], U: [17, 17, 17, 17, 17, 17, 14], Y: [17, 17, 10, 4, 4, 4, 4],
};
function write(text: string, u: number, up: number, dot: number, draw: (u0: number, u1: number, up0: number, up1: number) => void): void {
  [...text].forEach((letter, i) => (LETTERS[letter] ?? []).forEach((row, r) => {
    for (let c = 0; c < 5;) {
      let to = c;
      while (to < 5 && row & (16 >> to)) to++;
      if (to > c) draw(u + (i * 6 + c) * dot, u + (i * 6 + to) * dot, up - (r + 1) * dot, up - r * dot);
      c = Math.max(to, c + 1);
    }
  }));
}

/** A bench of brown metal, a horse on a spring, and a heritage sign. */
export function around(pen: Pen): void {
  const brown = '#4f332a';
  {
    const [x, z] = BENCH;
    const at = (u: number, up: number, v: number): V3 => [x + u, up, z + v];
    for (const s of [-0.72, 0.72]) {
      // Arm and legs in one bent bar.
      pen.pipe([at(s, -0.05, 0.27), at(s, 0.6, 0.27), at(s, 0.65, 0.2), at(s, 0.65, -0.2)], 0.028, 6, brown);
      pen.pipe([at(s, -0.05, -0.22), at(s, 0.42, -0.2), at(s, 0.86, -0.3)], 0.028, 6, brown);
      pen.pipe([at(s, 0.4, 0.27), at(s, 0.4, -0.2)], 0.022, 6, brown);
    }
    for (let i = 0; i < 6; i++) pen.box(at(0, 0.41, 0.22 - i * 0.082), 0, [1.46, 0.03, 0.066], '#5b3a2c', 'wood');
    for (let i = 0; i < 4; i++) pen.box(at(0, 0.5 + i * 0.09, -0.215 - i * 0.021), 0, [1.46, 0.068, 0.026], '#5b3a2c', 'wood');
  }
  {
    const [x, z] = HORSE;
    const coil = Array.from({ length: 49 }, (_, i): V3 => [x + Math.cos(i * 0.65) * 0.085, 0.02 + i * 0.0085, z + Math.sin(i * 0.65) * 0.085]);
    pen.pipe(coil, 0.014, 5, '#25282b');
    const horse: P[] = [
      [-0.44, 0.44], [-0.3, 0.46], [-0.2, 0.58], [0.12, 0.57], [0.24, 0.42], [0.36, 0.44], [0.33, 0.6], [0.3, 0.72], [0.36, 0.86], [0.5, 0.83], [0.54, 0.92], [0.42, 1.03], [0.34, 1.11], [0.26, 1.02],
      [0.12, 0.8], [-0.05, 0.74], [-0.24, 0.79], [-0.36, 0.8], [-0.47, 0.68], [-0.42, 0.62], [-0.36, 0.64],
    ];
    const half = 0.055;
    for (const s of [-1, 1]) pen.flat(horse, [], ([u, up]) => [x + u, up, z + s * half], [0, 0, s], '#a5794d', 'paint');
    horse.forEach((p, i) => {
      const q = horse[(i + 1) % horse.length]!;
      const n: V3 = [q[1] - p[1], -(q[0] - p[0]), 0];
      pen.quad([[x + p[0], p[1], z - half], [x + q[0], q[1], z - half], [x + q[0], q[1], z + half], [x + p[0], p[1], z + half]], '#8f6540', 'paint', n);
    });
    pen.pipe([[x + 0.24, 0.92, z - 0.2], [x + 0.24, 0.92, z + 0.2]], 0.016, 6, '#25282b');
    pen.pipe([[x + 0.1, 0.5, z - 0.2], [x + 0.1, 0.5, z + 0.2]], 0.016, 6, '#25282b');
    pen.box([x - 0.08, 0.76, z], 0, [0.26, 0.035, 0.18], '#7a2a25', 'paint');
  }
  {
    // It faces west, towards the path. `u` runs along its front from left to right, from its middle.
    const [x, z] = SIGN;
    pen.box([x, -0.05, z], 0, [0.2, 2.3, 0.72], '#c3c8ca', 'paint');
    pen.box([x, 1.52, z], 0, [0.24, 0.46, 0.76], '#b5441f', 'paint');
    const front = (u0: number, u1: number, up0: number, up1: number, colour: string, deep = 0.102): void =>
      pen.quad([[x - deep, up0, z + u0], [x - deep, up0, z + u1], [x - deep, up1, z + u1], [x - deep, up1, z + u0]], colour, 'paint', [-1, 0, 0]);
    write('TOA PAYOH', -0.25, 2.06, 0.0092, (...q) => front(...q, '#b5441f'));
    write('TOA PAYOH', -0.33, 1.86, 0.0056, (...q) => front(...q, '#dcdedd', 0.122));
    write('DRAGON PLAYGROUND', -0.33, 1.79, 0.0056, (...q) => front(...q, '#dcdedd', 0.122));
    // Pictures, lines of text and a map, too small to read.
    front(-0.31, 0.31, 0.3, 1.47, '#d6d9d8');
    for (const [u0, u1, up0, up1, c] of [[-0.29, -0.16, 1.31, 1.43, '#8d8479'], [-0.14, 0.13, 1.31, 1.43, '#c0a58f'], [0.15, 0.29, 1.29, 1.43, '#a9593a'], [0.15, 0.29, 1.09, 1.26, '#53604a'], [-0.29, 0.29, 0.62, 0.95, '#b7bcba'], [0.05, 0.29, 0.97, 1, '#b5441f']] as const) front(u0, u1, up0, up1, c, 0.104);
    for (let i = 0; i < 13; i++) front(-0.29, 0.12 - (i % 5 === 4 ? 0.2 : (i % 3) * 0.012), 1.275 - i * 0.02, 1.283 - i * 0.02, '#8b8f8f', 0.104);
  }
}
