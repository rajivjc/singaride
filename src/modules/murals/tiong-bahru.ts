/**
 * The murals in the back lanes of Tiong Bahru. All are our own designs, and none of them
 * shows a scene that a real mural there has. They are 100 units high and about 436 wide.
 */
import { at, blade, blob, disc, down, hibiscus, monstera, oval, randoms, shape, TURN, type C, type Point } from './brush.ts';

const INK = '#33302f';

/** A cloud as streamlined posters of the 1930s draw them: flat below, round above. */
function cloud(c: C, x: number, y: number, s: number, fill: string): void {
  at(c, x, y, 0, s, () => shape(c, fill, () => {
    c.moveTo(-20, 0);
    c.arc(-14, -4, 6, Math.PI * 0.75, Math.PI * 1.7);
    c.arc(-3, -9, 8, Math.PI * 1.05, Math.PI * 1.9);
    c.arc(9, -6, 6, Math.PI * 1.2, Math.PI * 2.05);
    c.arc(17, -2.6, 4, Math.PI * 1.3, Math.PI * 2.4);
    c.lineTo(-20, 0);
    c.closePath();
  }));
}

/** A block of the old flats with a rounded end, 100 long and 40 high, standing on y = 0. */
function flats(c: C, long: number, storeys: number, colours: { wall: string; shade: string; glass: string; top: string }): void {
  const tall = storeys * 11 + 5;
  shape(c, colours.wall, () => {
    c.moveTo(0, 0);
    c.lineTo(0, -tall + 9);
    c.quadraticCurveTo(0, -tall, 9, -tall);
    c.lineTo(long, -tall);
    c.lineTo(long, 0);
    c.closePath();
  });
  shape(c, colours.top, () => {
    c.moveTo(-1.4, -tall + 9);
    c.quadraticCurveTo(-1.4, -tall - 3, 9, -tall - 3);
    c.lineTo(long, -tall - 3);
    c.lineTo(long, -tall);
    c.lineTo(9, -tall);
    c.quadraticCurveTo(0, -tall, 0, -tall + 9);
    c.closePath();
  });
  for (let k = 0; k < storeys; k++) {
    const y = -k * 11 - 9;
    shape(c, colours.glass, () => c.rect(2, y, long - 2, 5));
    for (let x = 8; x < long; x += 6) shape(c, colours.wall, () => c.rect(x, y, 0.9, 5));
    shape(c, colours.shade, () => c.rect(-1.6, y - 1.8, long + 1.6, 1.3));
  }
}

/** Sunrise over the curved white blocks, and a propeller plane: people once called these the aeroplane flats. */
export function aeroplane(c: C, w: number): void {
  c.fillStyle = down(c, 0, 100, ['#2d6f86', '#6fb0ae', '#f1d9a4', '#efb27a']);
  c.fillRect(0, 0, w, 100);
  const [sx, sy] = [w * 0.4, 78];
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * TURN;
    shape(c, i % 2 ? 'rgba(255,240,200,0.34)' : 'rgba(255,240,200,0.12)', () => {
      c.moveTo(sx, sy);
      c.arc(sx, sy, w, a, a + TURN / 40);
      c.closePath();
    });
  }
  disc(c, sx, sy, 27, '#f3b45c');
  disc(c, sx, sy, 23, '#f8cf7c');
  for (const [x, y, s, f] of [[40, 32, 1.4, '#f6ecd6'], [118, 20, 1, '#e8efe6'], [w - 40, 30, 1.6, '#f6ecd6'], [w - 130, 16, 0.9, '#e8efe6'], [w * 0.55, 44, 1, '#f9e7c2']] as const) cloud(c, x, y, s, f);
  const far = { wall: '#e2d6bd', shade: '#c7b798', glass: '#5b8a90', top: '#a9584a' };
  const near = { wall: '#f4efe2', shade: '#d3cab6', glass: '#2f5866', top: '#8a2f2a' };
  at(c, w * 0.52, 88, 0, 0.8, () => flats(c, 90, 3, far));
  at(c, 158, 88, 0, 0.8, () => {
    c.scale(-1, 1);
    flats(c, 90, 3, far);
  });
  at(c, w - 142, 96, 0, 1.15, () => flats(c, 140, 4, near));
  at(c, 118, 96, 0, 1.15, () => {
    c.scale(-1, 1);
    flats(c, 120, 4, near);
  });
  shape(c, '#3f7a5c', () => c.rect(0, 93, w, 7));
  for (let x = 4, i = 0; x < w; x += 9, i++) disc(c, x, 95, 5 + (i % 3), i % 2 ? '#3f7a5c' : '#2f684f');

  // The plane, from the side, climbing a little.
  at(c, w * 0.44, 36, -0.1, 1.25, () => {
    shape(c, null, () => {
      for (const y of [-3, 1, 5]) {
        c.moveTo(-44 - y * 2, y);
        c.lineTo(-92 + y * 3, y);
      }
    }, 'rgba(250,244,226,0.8)', 1);
    shape(c, '#c94b36', () => {
      c.moveTo(-36, -3);
      c.lineTo(-45, -19);
      c.quadraticCurveTo(-37, -20, -26, -5);
      c.closePath();
    }, INK, 0.7);
    shape(c, '#f2ecdc', () => {
      c.moveTo(-42, -2);
      c.bezierCurveTo(-20, -10, 10, -12, 28, -8);
      c.bezierCurveTo(37, -6, 39, 1, 31, 4);
      c.bezierCurveTo(12, 9, -16, 6, -42, -2);
    }, INK, 0.8);
    shape(c, '#c94b36', () => {
      c.moveTo(-40, -1.4);
      c.bezierCurveTo(-16, 1, 12, 1.5, 36.4, -0.6);
      c.lineTo(35.4, 1.8);
      c.bezierCurveTo(12, 5, -14, 4, -40, -1.4);
    });
    for (let i = 0; i < 7; i++) oval(c, -17 + i * 5.6, -4.6, 1.7, 2, 0, '#2f5866', INK, 0.4);
    shape(c, '#2f5866', () => {
      c.moveTo(24, -8.4);
      c.quadraticCurveTo(31, -7.6, 33, -3.6);
      c.lineTo(26, -4);
      c.closePath();
    }, INK, 0.5);
    shape(c, '#e4dcc6', () => {
      c.moveTo(10, 2);
      c.lineTo(-13, 19);
      c.quadraticCurveTo(-8, 21, -3, 19);
      c.lineTo(20, 3);
      c.closePath();
    }, INK, 0.8);
    oval(c, 10, 9, 8, 3, 0, '#c94b36', INK, 0.7);
    oval(c, 19.5, 9, 0.9, 10, 0, 'rgba(60,56,54,0.4)');
  });
}

/** Little cakes, laid out like floor tiles. */
export function kueh(c: C, w: number): void {
  c.fillStyle = '#efe0c2';
  c.fillRect(0, 0, w, 100);
  const size = 33.4;
  const [teal, yellow, coral, cream, mint, peach] = ['#2f7f73', '#e8c76a', '#d9694f', '#f3ead6', '#7fb39a', '#e59a7a'];
  // Every cake has two colours that it stands out from.
  const grounds = [[teal, mint], [coral, yellow], [mint, cream], [peach, coral], [yellow, peach], [cream, teal]];
  const across = Math.ceil(w / size);
  const kinds = [lapis, pandanWaffle, redTortoise, ondeh, sky, crepe];
  const wide = w / across;
  for (let i = 0; i < across; i++) for (let j = 0; j < 3; j++) {
    const n = (i + j * 2) % 6;
    c.save();
    c.translate(i * wide, j * size - 0.1);
    c.beginPath();
    c.rect(0, 0, wide, size);
    c.clip();
    c.fillStyle = grounds[n]![(i + j) % 2]!;
    c.fillRect(0, 0, wide, size);
    // A quarter ring in each corner joins up with the tiles around it.
    for (const [x, y] of [[0, 0], [wide, 0], [0, size], [wide, size]] as const) {
      disc(c, x, y, 7, '#f3ead6');
      disc(c, x, y, 4.6, '#33605a');
      disc(c, x, y, 2, '#e8c76a');
    }
    c.translate(wide / 2, size / 2);
    kinds[n]!(c);
    c.restore();
  }
}

/** Nine thin layers. */
function lapis(c: C): void {
  const layers = ['#d9484a', '#f7efe0', '#e9839a', '#f7efe0', '#5fa05a', '#f7efe0', '#e9839a', '#f7efe0', '#d9484a'];
  at(c, 0, 0, -0.18, 1, () => {
    layers.forEach((colour, i) => shape(c, colour, () => c.rect(-11, 8 - i * 1.9, 22, 1.95)));
    shape(c, '#b93a3c', () => {
      c.moveTo(-11, -7.2);
      c.lineTo(-7, -11);
      c.lineTo(15, -11);
      c.lineTo(11, -7.2);
      c.closePath();
    });
    shape(c, '#8f2c30', () => {
      c.moveTo(11, -7.2);
      c.lineTo(15, -11);
      c.lineTo(15, 5.6);
      c.lineTo(11, 9.9);
      c.closePath();
    });
  });
}

/** A green waffle, folded over. */
function pandanWaffle(c: C): void {
  at(c, 0, 0, 0.2, 1, () => {
    shape(c, '#4f8a3f', () => blob(c, [[-12, -8], [0, -12], [12, -8], [13, 4], [6, 11], [-6, 11], [-13, 4]]), '#33602b', 0.8);
    shape(c, '#8cbf5c', () => blob(c, [[-10, -7], [0, -10], [10, -7], [11, 3], [5, 9], [-5, 9], [-11, 3]]));
    for (let i = -2; i <= 2; i++) for (let j = -2; j <= 1; j++) shape(c, '#6aa348', () => c.rect(i * 4 - 1.4, j * 4 + 0.7, 2.9, 2.9));
  });
}

/** A red cake with a patterned shell, on its leaf. */
function redTortoise(c: C): void {
  at(c, 0, 2, 0, 1, () => {
    oval(c, 0, 1, 14, 10, 0, '#4f8a4a');
    oval(c, 0, 0, 11, 8.4, 0, '#d2422f', '#8f2418', 0.8);
    for (const r of [0.72, 0.45]) oval(c, 0, 0, 11 * r, 8.4 * r, 0, null, '#f0866c', 0.7);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TURN;
      shape(c, null, () => {
        c.moveTo(Math.cos(a) * 5, Math.sin(a) * 3.8);
        c.lineTo(Math.cos(a) * 8, Math.sin(a) * 6);
      }, '#f0866c', 0.7);
    }
  });
}

/** Green balls rolled in coconut, one with its palm sugar running out. */
function ondeh(c: C): void {
  const random = randoms(5);
  for (const [x, y] of [[-6, 5], [6.4, 5.4], [0.2, -5]] as const) {
    disc(c, x, y, 6.6, '#7fb04e', '#4a7230', 0.7);
    for (let i = 0; i < 26; i++) {
      const [a, r] = [random() * TURN, Math.sqrt(random()) * 6];
      at(c, x + Math.cos(a) * r, y + Math.sin(a) * r, random() * 3, 1, () => shape(c, '#fbf6e6', () => c.rect(-0.9, -0.25, 1.8, 0.5)));
    }
  }
  shape(c, '#6b3a1f', () => blob(c, [[5, 3.6], [8.6, 4], [9.6, 9], [12, 12.4], [6, 13], [4.6, 8]]));
}

/** Blue rice under a slice of custard. */
function sky(c: C): void {
  at(c, 0, 0, 0.12, 1, () => {
    shape(c, '#f6efe0', () => c.rect(-11, 0, 22, 9));
    for (const [x, y, r] of [[-7, 4, 2.6], [-1, 6, 3], [5, 3.4, 2.8], [9, 7, 1.9]] as const) disc(c, x, y, r, '#5d7fc4');
    shape(c, '#5f9a4c', () => c.rect(-11, -8, 22, 8.4));
    shape(c, '#86b863', () => c.rect(-11, -8, 22, 2.2));
  });
}

/** A rolled green pancake, cut open. */
function crepe(c: C): void {
  at(c, 0, 0, -0.5, 1, () => {
    shape(c, '#83b552', () => c.roundRect(-13, -5.6, 24, 11.2, 5), '#4f7f33', 0.8);
    shape(c, null, () => {
      for (const y of [-2.4, 1.4]) {
        c.moveTo(-9, y);
        c.lineTo(5, y);
      }
    }, '#5f9340', 0.6);
    oval(c, 10, 0, 3.4, 5.6, 0, '#a5cc72', '#4f7f33', 0.8);
    oval(c, 10, 0, 2.2, 3.9, 0, '#7a4726');
  });
}

/** Cats asleep and awake on two round stairs, among potted plants. */
export function stairCats(c: C, w: number): void {
  c.fillStyle = down(c, 0, 100, ['#f0c9a6', '#f3d7ba', '#eebf9f']);
  c.fillRect(0, 0, w, 100);
  // Wide arches of paler plaster, and the shadow of leaves.
  for (let i = 0; i < 6; i++) shape(c, i % 2 ? 'rgba(255,246,228,0.5)' : 'rgba(219,139,110,0.28)', () => {
    const x = (i + 0.5) * (w / 6);
    c.moveTo(x - 26, 100);
    c.lineTo(x - 26, 40);
    c.arc(x, 40, 26, Math.PI, TURN);
    c.lineTo(x + 26, 100);
    c.closePath();
  });
  for (const x of [w * 0.26, w * 0.72]) roundStair(c, x);
  shape(c, '#b9674c', () => c.rect(0, 92, w, 8));
  shape(c, '#d98a68', () => c.rect(0, 92, w, 1.4));
  const pots: [number, number, string, number][] = [[14, 1, '#3f6f86', 0], [40, 0.8, '#c9563c', 1], [w * 0.4, 1.1, '#e2b04a', 2], [w * 0.47, 0.8, '#3f6f86', 0], [w * 0.55, 1, '#c9563c', 1], [w * 0.88, 1.1, '#3f7a63', 2], [w - 16, 0.9, '#c9563c', 0]];
  for (const [x, s, colour, kind] of pots) at(c, x, 93, 0, s, () => potted(c, colour, kind));
  sleeper(c, w * 0.26 - 3, 31.5, 1, ['#d9893f', '#a85a25', '#f6dfba']);
  sleeper(c, w * 0.72 + 8, 58, 0.85, ['#6d6a6c', '#48464a', '#d8d4cc']);
  sitter(c, w * 0.34, 93, 1.05, ['#f1e8d8', '#c98a4c', '#3b3634']);
  sitter(c, w * 0.8, 93, 0.95, ['#3b3839', '#1f1d1f', '#e7c04f']);
  sleeper(c, w * 0.61, 92.5, 1, ['#c99a68', '#8f5f3a', '#f3e2c2']);
}

/** A stair winding round a post, seen from the side. */
function roundStair(c: C, x: number): void {
  const [white, shade, line] = ['#f7f1e3', '#d6cab2', '#7a5c4c'];
  shape(c, '#c9bda5', () => c.rect(x - 2, 6, 4, 88));
  const turn = 26;
  for (let k = 3; k >= -1; k--) {
    const y = 14 + k * turn;
    // The far half goes behind the post, the near half in front.
    shape(c, shade, () => {
      c.moveTo(x - 17, y + 4);
      c.bezierCurveTo(x - 14, y - 8, x + 14, y - 14, x + 17, y - 9);
      c.lineTo(x + 17, y + 1);
      c.bezierCurveTo(x + 14, y - 4, x - 14, y + 2, x - 17, y + 13);
      c.closePath();
    }, line, 0.5);
    shape(c, '#c9bda5', () => c.rect(x - 2, y - 13, 4, 14));
    shape(c, white, () => {
      c.moveTo(x - 17, y + 4);
      c.bezierCurveTo(x - 13, y + 18, x + 13, y + 24, x + 17, y + turn - 9);
      c.lineTo(x + 17, y + turn + 1);
      c.bezierCurveTo(x + 13, y + 35, x - 13, y + 29, x - 17, y + 13);
      c.closePath();
    }, line, 0.7);
  }
  shape(c, '#8a2f2a', () => c.roundRect(x - 21, 1.5, 42, 4.6, 2), line, 0.6);
}

function potted(c: C, colour: string, kind: number): void {
  if (kind === 0) for (let i = 0; i < 9; i++) at(c, 0, -10, -Math.PI / 2 + (i - 4) * 0.3, 1.15, () => blade(c, i % 2 ? '#4f8f4a' : '#3a7a44', '#2c6238'));
  if (kind === 1) for (const [t, s] of [[-2.5, 0.8], [-1.9, 1], [-1.3, 1.05], [-0.7, 0.85]] as const) at(c, 0, -10, t, s, () => monstera(c, '#3f8a55', '#276643'));
  if (kind === 2) {
    for (let i = 0; i < 7; i++) at(c, 0, -10, -Math.PI / 2 + (i - 3) * 0.36, 1.2, () => blade(c, '#5a9a4e', '#3f7a3e'));
    for (const [x, y] of [[-8, -27], [5, -32], [13, -22]] as const) at(c, x, y, x, 0.8, () => hibiscus(c, '#ef7d6a', '#b8403a'));
  }
  shape(c, colour, () => {
    c.moveTo(-8, -12);
    c.lineTo(8, -12);
    c.lineTo(6, 0);
    c.lineTo(-6, 0);
    c.closePath();
  }, INK, 0.5);
  shape(c, colour, () => c.rect(-9, -13.6, 18, 3), INK, 0.5);
}

type Fur = readonly [fur: string, dark: string, light: string];

/** A cat curled up asleep, about 26 wide, lying on y. */
function sleeper(c: C, x: number, y: number, s: number, [fur, dark, light]: Fur): void {
  at(c, x, y, 0, s, () => {
    shape(c, fur, () => blob(c, [[-13, -3], [-12, -10], [-3, -14], [8, -12], [14, -5], [13, 0], [0, 0.6], [-11, 0.4]]), INK, 0.7);
    for (let i = 0; i < 4; i++) shape(c, null, () => {
      c.moveTo(-1 + i * 3.4, -13 + i * 0.6);
      c.quadraticCurveTo(1 + i * 3.4, -10, 0.4 + i * 3.6, -7.4);
    }, dark, 1.2);
    shape(c, null, () => {
      c.moveTo(13, -3);
      c.bezierCurveTo(13, 2, 0, 0.6, -5, -1.6);
    }, INK, 4);
    shape(c, null, () => {
      c.moveTo(13, -3);
      c.bezierCurveTo(13, 2, 0, 0.6, -5, -1.6);
    }, fur, 2.8);
    head(c, -10, -6, 0.62, [fur, dark, light], false);
  });
}

/** A cat sitting up, about 26 high, on y. */
function sitter(c: C, x: number, y: number, s: number, coat: Fur): void {
  const [fur, dark, light] = coat;
  at(c, x, y, 0, s, () => {
    shape(c, null, () => {
      c.moveTo(6, -2);
      c.bezierCurveTo(16, 1, 17, -8, 12, -11);
    }, INK, 4);
    shape(c, null, () => {
      c.moveTo(6, -2);
      c.bezierCurveTo(16, 1, 17, -8, 12, -11);
    }, fur, 2.8);
    shape(c, fur, () => blob(c, [[-5, -18], [0, -20], [5, -18], [8, -8], [8, -0.2], [0, 0.4], [-8, -0.2], [-8, -8]]), INK, 0.7);
    shape(c, dark, () => blob(c, [[2, -17], [6, -14], [7, -7], [3, -9]]));
    oval(c, 0, -11, 2.8, 4.6, 0, light);
    head(c, 0, -23, 0.72, coat, true);
  });
}

function head(c: C, x: number, y: number, s: number, [fur, dark, light]: Fur, awake: boolean): void {
  at(c, x, y, awake ? 0 : -0.12, s, () => {
    for (const k of [-1, 1]) shape(c, fur, () => {
      c.moveTo(k * 2.5, -7);
      c.lineTo(k * 8.6, -13);
      c.lineTo(k * 9.6, -3);
      c.closePath();
    }, INK, 0.9);
    oval(c, 0, 0, 10, 8.4, 0, fur, INK, 0.9);
    for (const k of [-3, 0, 3]) shape(c, null, () => {
      c.moveTo(k, -8);
      c.lineTo(k * 0.8, -4.6);
    }, dark, 1.2);
    oval(c, 0, 3.4, 4.6, 3.2, 0, light);
    for (const k of [-1, 1]) {
      if (awake) {
        oval(c, k * 4.4, -0.8, 2, 2.3, 0, '#cfd36a', INK, 0.5);
        oval(c, k * 4.4, -0.8, 0.7, 1.9, 0, INK);
      } else shape(c, null, () => c.arc(k * 4.4, -1.4, 2, 0.2, Math.PI - 0.2), INK, 0.8);
      shape(c, null, () => {
        for (const t of [-0.6, 0.8]) {
          c.moveTo(k * 4, 3 + t);
          c.lineTo(k * 12, 2 + t * 3);
        }
      }, INK, 0.35);
    }
    shape(c, '#d9786a', () => blob(c, [[-1.3, 1.4], [1.3, 1.4], [0, 3]]));
  });
}

/** Sunbirds among heliconias and papaya, against a dark green garden. */
export function sunbirds(c: C, w: number): void {
  const random = randoms(23);
  c.fillStyle = down(c, 0, 100, ['#123f47', '#1b5a55', '#236a55']);
  c.fillRect(0, 0, w, 100);
  disc(c, w * 0.52, 50, 41, '#e8b765');
  disc(c, w * 0.52, 50, 37, '#f1cd86');
  for (let i = 0; i < 34; i++) {
    const x = (i / 33) * w;
    at(c, x, 106 - random() * 12, -Math.PI / 2 + (random() - 0.5) * 1.1, 2.3 + random() * 1.5, () => blade(c, ['#1d6a52', '#2a7f58', '#175548'][i % 3]!, '#124a40'));
  }
  for (const [x, y, t, s] of [[10, 20, 0.5, 1.9], [w * 0.3, 8, 1.3, 1.7], [w * 0.73, 6, 1.9, 1.7], [w - 8, 22, 2.6, 2]] as const) at(c, x, y, t, s, () => monstera(c, '#2f8f62', '#1c6a4a'));
  for (const [x, lean, s] of [[w * 0.09, 0.12, 1.1], [w * 0.24, -0.1, 0.95], [w * 0.4, 0.16, 0.9], [w * 0.65, -0.14, 0.95], [w * 0.8, 0.1, 1.1], [w * 0.94, -0.12, 1]] as const) at(c, x, 100, lean, s, () => heliconia(c));
  for (const [x, y, s] of [[w * 0.165, 80, 1.3], [w * 0.335, 88, 1.1], [w * 0.58, 90, 1.2], [w * 0.87, 84, 1.3]] as const) at(c, x, y, x, s, () => hibiscus(c, '#f08a8f', '#b93e55'));
  bird(c, w * 0.17, 40, 1.35, 1, true);
  bird(c, w * 0.52, 47, 1.9, -1, true);
  bird(c, w * 0.72, 38, 1.35, -1, false);
  bird(c, w * 0.34, 32, 1.1, 1, false);
}

/** Red and yellow bracts, one over the other, on a stalk. */
function heliconia(c: C): void {
  shape(c, null, () => {
    c.moveTo(0, 0);
    c.quadraticCurveTo(3, -40, 0, -78);
  }, '#5fa554', 2.2);
  for (let i = 0; i < 6; i++) {
    const k = i % 2 ? 1 : -1;
    at(c, 0.8, -40 - i * 6.4, 0, 1 - i * 0.07, () => shape(c, '#d8402f', () => {
      c.moveTo(0, 3);
      c.quadraticCurveTo(k * 9, 0, k * 17, -9);
      c.quadraticCurveTo(k * 7, -9, 0, -5);
      c.closePath();
    }, '#8f2420', 0.5));
    at(c, 0.8, -40 - i * 6.4, 0, 1 - i * 0.07, () => shape(c, '#f0b83f', () => {
      c.moveTo(k * 9, -5.6);
      c.quadraticCurveTo(k * 14, -8, k * 17, -9);
      c.quadraticCurveTo(k * 13, -5, k * 8, -2.4);
      c.closePath();
    }));
  }
}

/** An olive-backed sunbird, hovering: the male has a blue-black throat. */
function bird(c: C, x: number, y: number, s: number, way: 1 | -1, male: boolean): void {
  at(c, x, y, 0, s, () => {
    c.scale(way, 1);
    c.rotate(-0.42);
    for (const [turn, colour] of [[-2.1, '#5b6a35'], [-1.75, '#6f8040']] as const) at(c, -2, -3, turn, 1, () => shape(c, colour, () => {
      c.moveTo(-3, 0);
      c.quadraticCurveTo(8, -9, 25, -4);
      c.quadraticCurveTo(12, 6, 0, 4);
      c.closePath();
    }, '#36421f', 0.5));
    shape(c, '#39452a', () => {
      c.moveTo(-11, -1.6);
      c.lineTo(-25, 0.6);
      c.lineTo(-24, 5);
      c.lineTo(-10, 3);
      c.closePath();
    }, '#262f1c', 0.4);
    shape(c, '#f2c93c', () => blob(c, [[-13, 0], [-4, -5.4], [7, -6], [13, -4], [12, 3], [2, 7], [-9, 5]]), '#8a6a1c', 0.5);
    shape(c, '#7f9148', () => blob(c, [[-13, -1], [-4, -6], [6, -7.4], [14, -7], [12, -3], [0, -1.6]]));
    disc(c, 13, -4.6, 4.7, '#7f9148');
    if (male) shape(c, '#26376e', () => blob(c, [[11, -5], [17.4, -4.6], [15, 0.6], [9.6, 4], [7, 0]]));
    shape(c, null, () => {
      c.moveTo(17, -5);
      c.quadraticCurveTo(23, -5.4, 27, -0.6);
    }, '#201d1c', 0.95);
    disc(c, 14.4, -5.8, 1, '#17130f');
    disc(c, 14.7, -6.1, 0.35, '#ffffff');
  });
}

/** A family of otters out for a ride, past curved balconies. */
export function otters(c: C, w: number): void {
  c.fillStyle = down(c, 0, 82, ['#bfe0da', '#e7ecd8', '#f6e3bd']);
  c.fillRect(0, 0, w, 100);
  for (let i = 0; i < 5; i++) {
    const x = i * 104 - 34;
    at(c, x, 82, 0, 0.95, () => {
      if (i % 2) {
        c.translate(80, 0);
        c.scale(-1, 1);
      }
      flats(c, 82, 3 + (i % 2), { wall: '#f8f2e2', shade: '#e0cdb0', glass: '#8fbcb8', top: '#cf6a50' });
    });
  }
  for (let x = 0, i = 0; x < w + 8; x += 11, i++) disc(c, x, 82, 6 + (i * 7) % 4, ['#4f9a72', '#3f8a66', '#66aa78'][i % 3]!);
  shape(c, '#4d5f68', () => c.rect(0, 82, w, 18));
  shape(c, '#dfe3da', () => c.rect(0, 82, w, 1.6));
  for (let x = 6; x < w; x += 24) shape(c, '#f0e3b4', () => c.rect(x, 93, 12, 1.4));
  const riders: [number, number, string, string][] = [[0.09, 0.98, '#d9493a', '#f0c84c'], [0.28, 0.8, '#e6a53a', '#3f7f9a'], [0.45, 1.05, '#2f8f86', '#d9493a'], [0.64, 0.72, '#d96f8a', '#3f8a66'], [0.79, 0.76, '#4f79b8', '#e6a53a'], [0.94, 0.66, '#66a04f', '#d96f8a']];
  for (const [t, s, frame, scarf] of riders) at(c, t * w, 90, 0, s, () => rider(c, frame, scarf));
}

/** One otter on a bicycle, riding to the right, with its wheels on y = 0. */
function rider(c: C, frame: string, scarf: string): void {
  const [fur, dark, light] = ['#8a5f43', '#5f3f2c', '#e9d2b0'];
  // The tail streams behind.
  shape(c, fur, () => {
    c.moveTo(-10, -33);
    c.bezierCurveTo(-22, -28, -30, -36, -38, -33);
    c.bezierCurveTo(-30, -26, -18, -20, -7, -26);
    c.closePath();
  }, dark, 0.7);
  for (const x of [-14, 15]) {
    disc(c, x, -10, 10, 'rgba(240,236,222,0.35)', '#2b2a2a', 1.7);
    shape(c, null, () => {
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI;
        c.moveTo(x + Math.cos(a) * 9, -10 + Math.sin(a) * 9);
        c.lineTo(x - Math.cos(a) * 9, -10 - Math.sin(a) * 9);
      }
    }, 'rgba(90,90,90,0.8)', 0.3);
  }
  const path = (points: Point[], colour: string, width: number): void => shape(c, null, () => points.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))), colour, width);
  path([[-14, -10], [-1, -10], [10, -25], [-7, -25], [-1, -10]], frame, 1.9);
  path([[-14, -10], [-7, -25], [-8, -28]], frame, 1.6);
  path([[15, -10], [9.4, -28], [14, -30]], frame, 1.7);
  shape(c, '#2b2a2a', () => c.ellipse(-8, -28.6, 5, 1.6, 0, 0, TURN));
  // A basket with a loaf and flowers.
  shape(c, '#c99a56', () => c.rect(12, -29, 9, 7), '#7a5426', 0.5);
  shape(c, '#d8a45a', () => c.ellipse(16, -31, 1.6, 5, 0.5, 0, TURN), '#8f6126', 0.4);
  disc(c, 19.4, -31, 1.7, '#e85d58');
  // Body, legs and arms.
  shape(c, fur, () => blob(c, [[-13, -30], [-9, -42], [-1, -51], [7, -52], [7, -42], [1, -31], [-6, -26]]), dark, 0.8);
  shape(c, light, () => blob(c, [[-3, -32], [1, -42], [5, -49], [7, -44], [3, -34]]));
  path([[-6, -29], [4, -21], [0, -10.5]], dark, 5);
  path([[-6, -29], [4, -21], [0, -10.5]], fur, 3.8);
  path([[2, -45], [7, -36], [13, -31]], dark, 4.2);
  path([[2, -45], [7, -36], [13, -31]], fur, 3);
  shape(c, scarf, () => blob(c, [[-3, -51], [7, -54], [9, -50], [0, -47]]), INK, 0.4);
  shape(c, scarf, () => {
    c.moveTo(-1, -51);
    c.quadraticCurveTo(-10, -56, -17, -51);
    c.quadraticCurveTo(-10, -50, -2, -47.6);
    c.closePath();
  }, INK, 0.4);
  // The head, looking ahead.
  disc(c, -0.6, -64.4, 2.2, fur, dark, 0.7);
  shape(c, fur, () => blob(c, [[-3, -60], [2, -67], [10, -66.4], [17, -61], [17, -56.4], [8, -52.6], [0, -53]]), dark, 0.8);
  shape(c, light, () => blob(c, [[8, -58.4], [16.6, -60], [17, -56.6], [9, -53.2], [4, -54]]));
  oval(c, 16.8, -60.6, 1.7, 1.3, 0.3, '#2b2220');
  disc(c, 8.6, -61.6, 1.2, '#201816');
  disc(c, 9, -62, 0.4, '#ffffff');
  shape(c, null, () => {
    c.moveTo(16, -57.4);
    c.quadraticCurveTo(12.6, -54.6, 9.6, -56.4);
    for (const k of [-1, 0.6]) {
      c.moveTo(12, -57.4 + k);
      c.lineTo(5, -56 + k * 2);
    }
  }, dark, 0.45);
}
