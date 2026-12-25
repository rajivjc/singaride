/**
 * The pictures, painted on a canvas when the rider comes near, so there are no
 * image files. All of them are our own designs. Every picture is painted in a space
 * 100 units high, with its width following from the shape of the wall.
 */
type C = CanvasRenderingContext2D;
type Point = [number, number];

function randoms(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TURN = Math.PI * 2;

function shape(c: C, fill: string | CanvasGradient | null, draw: () => void, line?: string, width = 0.6): void {
  c.beginPath();
  draw();
  if (fill) {
    c.fillStyle = fill;
    c.fill();
  }
  if (line) {
    c.strokeStyle = line;
    c.lineWidth = width;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.stroke();
  }
}

const disc = (c: C, x: number, y: number, r: number, fill: string | CanvasGradient, line?: string, width?: number): void =>
  shape(c, fill, () => c.arc(x, y, r, 0, TURN), line, width);

const oval = (c: C, x: number, y: number, rx: number, ry: number, turn: number, fill: string | null, line?: string, width?: number): void =>
  shape(c, fill, () => c.ellipse(x, y, rx, ry, turn, 0, TURN), line, width);

/** A closed curve that passes smoothly between the given points. */
function blob(c: C, points: Point[]): void {
  const n = points.length;
  const mid = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  c.moveTo(...mid(points[n - 1]!, points[0]!));
  points.forEach((p, i) => c.quadraticCurveTo(...p, ...mid(p, points[(i + 1) % n]!)));
  c.closePath();
}

function down(c: C, from: number, to: number, stops: string[]): CanvasGradient {
  const g = c.createLinearGradient(0, from, 0, to);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  return g;
}

const at = (c: C, x: number, y: number, turn: number, scale: number, draw: () => void): void => {
  c.save();
  c.translate(x, y);
  c.rotate(turn);
  c.scale(scale, scale);
  draw();
  c.restore();
};

/** A split leaf, 20 long, growing to the right. */
function monstera(c: C, colour: string, vein: string): void {
  shape(c, colour, () => {
    c.moveTo(0, 0);
    for (const side of [-1, 1]) {
      if (side === 1) c.moveTo(0, 0);
      c.bezierCurveTo(-3, side * 6, 1, side * 11, 5, side * 10.5);
      for (let i = 0; i < 4; i++) {
        const x = 5 + i * 3.6;
        const h = 10.5 - i * i * 0.55;
        c.lineTo(x + 0.6, side * 3.2);
        c.quadraticCurveTo(x + 1.4, side * h * 0.9, x + 2.6, side * (h - 0.6));
        c.quadraticCurveTo(x + 4.4, side * (h - 1.6), x + 4, side * (h - 2.8) * 0.8);
      }
      c.quadraticCurveTo(22, side * 2, 23.5, 0);
      c.closePath();
    }
  });
  shape(c, null, () => {
    c.moveTo(-5, 0);
    c.lineTo(22, 0);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
      c.moveTo(1 + i * 4, 0);
      c.quadraticCurveTo(4 + i * 4, s * 3, 5.5 + i * 3.8, s * (7.6 - i));
    }
  }, vein, 0.35);
}

/** A long leaf with a midrib, 20 long. */
function blade(c: C, colour: string, shade: string): void {
  shape(c, colour, () => {
    c.moveTo(0, 0);
    c.quadraticCurveTo(8, -5, 20, 0);
    c.quadraticCurveTo(8, 5, 0, 0);
  });
  shape(c, shade, () => {
    c.moveTo(0, 0);
    c.quadraticCurveTo(10, 0.3, 20, 0);
    c.quadraticCurveTo(8, 5, 0, 0);
  });
}

/** Five round petals and a long pollen stalk. */
function hibiscus(c: C, petal: string, deep: string): void {
  for (let i = 0; i < 5; i++) {
    at(c, 0, 0, (i / 5) * TURN - 0.3, 1, () => {
      shape(c, petal, () => {
        c.moveTo(0, 0);
        c.bezierCurveTo(1, -5.5, 6, -6, 8.6, -3.2);
        c.bezierCurveTo(10, 0, 8, 3.6, 5.6, 3.8);
        c.bezierCurveTo(3, 3.6, 1, 1.6, 0, 0);
      }, deep, 0.25);
      shape(c, null, () => {
        for (const k of [-2, -0.6, 0.9]) {
          c.moveTo(1.5, k * 0.2);
          c.quadraticCurveTo(4, k * 0.7, 7, k * 1.2);
        }
      }, deep, 0.2);
    });
  }
  disc(c, 0, 0, 1.6, deep);
  shape(c, null, () => {
    c.moveTo(0, 0);
    c.quadraticCurveTo(3, -4, 7, -5.5);
  }, '#f4d27a', 0.8);
  for (let i = 0; i < 7; i++) disc(c, 5 + (i % 4) * 0.9, -4.4 - (i % 3) * 0.9, 0.45, '#e9a63a');
}

function cat(c: C, w: number): void {
  const random = randoms(11);
  c.fillStyle = down(c, 0, 100, ['#1e6f78', '#2b8c86', '#57ab93']);
  c.fillRect(0, 0, w, 100);
  // A low sun with rays.
  const [sx, sy] = [w * 0.3, 34];
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * TURN;
    shape(c, i % 2 ? '#e9a94a' : '#e08a4a', () => {
      c.moveTo(sx, sy);
      c.arc(sx, sy, 34, a, a + TURN / 56);
    });
  }
  disc(c, sx, sy, 24, '#f1c15c');
  disc(c, sx, sy, 20, '#f6d482');
  // Leaves behind.
  for (let i = 0; i < 15; i++) {
    const x = random() * w;
    at(c, x, 104 - random() * 30, -Math.PI / 2 + (random() - 0.5) * 1.5, 1.5 + random(), () => blade(c, ['#1c5a4c', '#23705a', '#174a47'][i % 3]!, '#123f3c'));
  }
  for (const [x, y, t, s, k] of [[2, 62, -0.7, 1.7, 0], [w - 4, 40, -2.5, 1.8, 1], [w - 2, 78, -2.9, 1.7, 0], [6, 92, -0.4, 1.6, 1], [w * 0.8, 14, 2.2, 1.25, 0]] as const) {
    at(c, x, y, t, s, () => monstera(c, k ? '#2f8a5c' : '#3f9e5e', k ? '#1f6a48' : '#287a4a'));
  }

  // A sepia Singapura cat, sitting up, tail round its feet.
  at(c, w * 0.52, 2, 0, 1, () => {
    const [fur, dark, light, ink] = ['#c98f5a', '#8f5a35', '#f0d3a6', '#4a2c1e'];
    shape(c, fur, () => {
      c.moveTo(20, 90);
      c.bezierCurveTo(46, 98, 48, 74, 36, 70);
      c.bezierCurveTo(30, 68, 28, 74, 33, 77);
      c.bezierCurveTo(38, 82, 30, 88, 14, 84);
    }, ink, 0.8);
    shape(c, fur, () => blob(c, [[-14, 46], [0, 40], [15, 46], [23, 68], [25, 88], [14, 95], [-14, 95], [-24, 88], [-22, 66]]), ink, 0.9);
    shape(c, light, () => blob(c, [[-8, 52], [0, 48], [8, 52], [10, 70], [6, 84], [-6, 84], [-10, 70]]));
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) shape(c, dark, () => {
        c.moveTo(s * (20.5 + i * 0.7), 60 + i * 6);
        c.quadraticCurveTo(s * 15, 61 + i * 6, s * 11.5, 65 + i * 6);
        c.quadraticCurveTo(s * 16, 64 + i * 6, s * (21 + i * 0.7), 63 + i * 6);
      });
      shape(c, fur, () => blob(c, [[s * 3, 68], [s * 11, 68], [s * 11.5, 86], [s * 13, 95], [s * 2, 95], [s * 3.5, 84]]), ink, 0.7);
      shape(c, null, () => {
        for (const t of [5.5, 8.4]) {
          c.moveTo(s * t, 91.5);
          c.lineTo(s * t, 95);
        }
      }, ink, 0.6);
      // Ears.
      shape(c, fur, () => {
        c.moveTo(s * 6, 17);
        c.quadraticCurveTo(s * 15, 4, s * 21.5, 3);
        c.quadraticCurveTo(s * 24.5, 14, s * 20, 28);
        c.closePath();
      }, ink, 0.9);
      shape(c, '#e59a86', () => {
        c.moveTo(s * 11, 16);
        c.quadraticCurveTo(s * 16, 8, s * 19.6, 7.4);
        c.quadraticCurveTo(s * 21, 15, s * 18, 23);
        c.closePath();
      });
    }
    shape(c, fur, () => blob(c, [[-10, 13], [0, 11], [10, 13], [22, 24], [21, 40], [10, 51], [0, 53], [-10, 51], [-21, 40], [-22, 24]]), ink, 0.9);
    // Tabby marks on the forehead and cheeks.
    for (const x of [-5, 0, 5]) shape(c, dark, () => {
      c.moveTo(x - 1, 13);
      c.quadraticCurveTo(x * 0.8, 20, x * 0.75, 24);
      c.quadraticCurveTo(x * 0.9 + 1, 19, x + 1.2, 13);
    });
    for (const s of [-1, 1]) for (const y of [36, 40.5]) shape(c, dark, () => {
      c.moveTo(s * 20.5, y - 1);
      c.quadraticCurveTo(s * 15, y, s * 13, y + 2.4);
      c.quadraticCurveTo(s * 16, y + 2, s * 19.6, y + 2.2);
    });
    oval(c, 0, 42.5, 8.4, 6.6, 0, light);
    for (const s of [-1, 1]) {
      shape(c, '#2a1a14', () => {
        c.ellipse(s * 9, 31, 5.9, 5.4, s * -0.12, 0, TURN);
      });
      oval(c, s * 9, 31, 5, 4.6, 0, '#b7c65a');
      oval(c, s * 9, 31, 2.1, 4, 0, '#16100e');
      disc(c, s * 9 + 1.6, 29.2, 1.1, '#fdf8ea');
      shape(c, null, () => {
        for (const k of [-1, 0, 1]) {
          c.moveTo(s * 7, 43 + k);
          c.quadraticCurveTo(s * 17, 41 + k * 2.6, s * 28, 40 + k * 5);
        }
      }, '#fbf1dc', 0.35);
    }
    shape(c, '#c9605a', () => blob(c, [[-2.6, 38], [2.6, 38], [0, 42]]), ink, 0.4);
    shape(c, null, () => {
      c.moveTo(0, 41);
      c.lineTo(0, 43.4);
      c.quadraticCurveTo(-3, 46.6, -6, 44.4);
      c.moveTo(0, 43.4);
      c.quadraticCurveTo(3, 46.6, 6, 44.4);
    }, ink, 0.6);
    // A batik neckerchief.
    shape(c, '#b8413a', () => {
      c.moveTo(-13, 50);
      c.quadraticCurveTo(0, 57, 13, 50);
      c.quadraticCurveTo(9, 60, 0, 67);
      c.quadraticCurveTo(-9, 60, -13, 50);
    }, ink, 0.6);
    for (const [x, y] of [[-6, 55.6], [0, 58], [6, 55.6], [0, 62.6]] as Point[]) {
      for (let i = 0; i < 4; i++) oval(c, x + Math.cos((i * TURN) / 4) * 0.95, y + Math.sin((i * TURN) / 4) * 0.95, 0.9, 0.55, (i * TURN) / 4, '#f5dda0');
    }
  });
  for (const [x, y, s, p] of [[w * 0.1, 80, 1.5, 0], [w * 0.22, 92, 1.15, 1], [w * 0.86, 88, 1.45, 0], [w * 0.95, 60, 1, 1], [w * 0.05, 40, 0.9, 1]] as const) {
    at(c, x, y, x, s, () => hibiscus(c, p ? '#f0b04e' : '#e2574e', p ? '#c8702f' : '#a02f38'));
  }
}

function stars(c: C, w: number): void {
  c.fillStyle = '#16314f';
  c.fillRect(0, 0, w, 100);
  const colours = ['#1f5f8a', '#2a86a0', '#3fa79a', '#7cc0a0', '#e6c36a', '#e08a4c', '#c8514a'];
  const random = randoms(5);
  const step = 14.3;
  const tone = (x: number, y: number): string => {
    const t = (x / w) * 0.75 + (y / 100) * 0.35 + (random() - 0.5) * 0.16;
    return colours[Math.max(0, Math.min(colours.length - 1, Math.floor(t * colours.length)))]!;
  };
  /** Two squares, one turned: the eight-pointed star of Islamic tilework. */
  const star = (x: number, y: number, r: number, fill: string): void => shape(c, fill, () => {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * TURN;
      const k = i % 2 ? r * 0.765 : r;
      c.lineTo(x + Math.cos(a) * k, y + Math.sin(a) * k);
    }
    c.closePath();
  });
  for (let j = -1; j < 9; j++) {
    for (let i = -1; i < w / step + 1; i++) {
      const [x, y] = [i * step, j * step];
      // The crosses between the stars.
      const [cx, cy] = [x + step / 2, y + step / 2];
      shape(c, tone(cx, cy), () => {
        const r = step / 2;
        const inner = r * 0.415;
        for (let k = 0; k < 4; k++) {
          const a = (k * TURN) / 4 + TURN / 8;
          const p = (d: number, side: number): Point => [cx + Math.cos(a) * d - Math.sin(a) * side, cy + Math.sin(a) * d + Math.cos(a) * side];
          c.lineTo(...p(inner * 0.95, -inner * 0.95));
          c.lineTo(...p(r * 0.92, -inner * 0.62));
          c.lineTo(...p(r * 1.12, 0));
          c.lineTo(...p(r * 0.92, inner * 0.62));
        }
        c.closePath();
      });
      star(x, y, step * 0.49, '#f3ead0');
      star(x, y, step * 0.44, tone(x, y));
      star(x, y, step * 0.25, '#f3ead0');
      star(x, y, step * 0.21, '#16314f');
      disc(c, x, y, step * 0.07, '#e6c36a');
    }
  }
  // A ribbon of songket cloth sweeps across, and swifts fly out of it.
  const flow = (x: number, k: number): number => 62 - 26 * Math.sin((x / w) * 3.4 - 0.4) + k * (1 + 0.35 * Math.sin((x / w) * 5));
  const ribbon = (from: number, to: number, fill: string): void => shape(c, fill, () => {
    for (let x = -2; x <= w + 2; x += 2) c.lineTo(x, flow(x, from));
    for (let x = w + 2; x >= -2; x -= 2) c.lineTo(x, flow(x, to));
    c.closePath();
  });
  ribbon(-13, 13.6, '#0f2238');
  ribbon(-12, 12, '#8f2437');
  ribbon(-10.6, -9, '#e6c36a');
  ribbon(9, 10.6, '#e6c36a');
  ribbon(-8.4, -7.9, '#e6c36a');
  ribbon(7.9, 8.4, '#e6c36a');
  for (let x = 2; x < w; x += 7) {
    const y = flow(x, 0);
    const slope = Math.atan2(flow(x + 1, 0) - y, 1);
    at(c, x, y, slope, 1, () => {
      for (let i = 0; i < 4; i++) at(c, 0, 0, (i * TURN) / 4 + TURN / 8, 1, () => shape(c, '#e6c36a', () => {
        c.moveTo(0.4, 0);
        c.quadraticCurveTo(1.7, -1.5, 3.4, 0);
        c.quadraticCurveTo(1.7, 1.5, 0.4, 0);
      }));
      for (const s of [-1, 1]) disc(c, 3.5, s * 5, 0.6, '#f0d998');
    });
  }
  for (const [x, y, s, t] of [[0.62, 18, 1.5, -0.3], [0.75, 11, 1.1, -0.45], [0.52, 9, 0.8, -0.2], [0.86, 26, 1.8, -0.35], [0.16, 90, 1.2, -0.5]] as const) {
    at(c, w * x, y, t, s, () => shape(c, '#f7f0dc', () => {
      c.moveTo(9, 0);
      c.quadraticCurveTo(5, -1.7, 2, -1.2);
      c.quadraticCurveTo(-1, -8, -9, -10);
      c.quadraticCurveTo(-4, -4, -3, -0.6);
      c.lineTo(-9, -1.6);
      c.lineTo(-6.6, 0);
      c.lineTo(-9, 1.8);
      c.lineTo(-3, 1);
      c.quadraticCurveTo(-5, 5, -11, 8);
      c.quadraticCurveTo(-1, 7.6, 2, 1.4);
      c.quadraticCurveTo(6, 1.6, 9, 0);
    }, '#0f2238', 0.7));
  }
}

function palm(c: C, x: number, y: number, tall: number, lean: number, ink: string, leaf: string): void {
  const [tx, ty] = [x + lean, y - tall];
  shape(c, ink, () => {
    c.moveTo(x - 1.3, y);
    c.quadraticCurveTo(x + lean * 0.1, y - tall * 0.5, tx - 0.5, ty);
    c.lineTo(tx + 0.5, ty);
    c.quadraticCurveTo(x + lean * 0.1 + 2, y - tall * 0.5, x + 1.3, y);
  });
  for (let i = 0; i < 11; i++) {
    const a = -Math.PI * 1.12 + (i / 10) * Math.PI * 1.24;
    const long = tall * 0.32 * (0.85 + (i % 3) * 0.12);
    const end: Point = [tx + Math.cos(a) * long, ty + Math.sin(a) * long * 0.7 + long * 0.42];
    const bend: Point = [tx + Math.cos(a) * long * 0.6, ty + Math.sin(a) * long * 0.9];
    shape(c, leaf, () => {
      c.moveTo(tx, ty);
      c.quadraticCurveTo(...bend, ...end);
      for (let k = 8; k >= 0; k--) {
        const t = k / 9;
        const px = (1 - t) ** 2 * tx + 2 * t * (1 - t) * bend[0] + t * t * end[0];
        const py = (1 - t) ** 2 * ty + 2 * t * (1 - t) * bend[1] + t * t * end[1];
        c.lineTo(px + (k % 2 ? 0.3 : 0), py + (k % 2 ? long * 0.2 : long * 0.05) * Math.sin(Math.PI * Math.min(1, t + 0.15)));
      }
      c.closePath();
    });
  }
}

function kampong(c: C, w: number): void {
  const random = randoms(23);
  c.fillStyle = down(c, 0, 70, ['#1b2350', '#3a3a78', '#8a4f86', '#dd7f6e', '#f2b46c']);
  c.fillRect(0, 0, w, 100);
  for (let i = 0; i < 130; i++) disc(c, random() * w, random() * 38, 0.12 + random() * 0.25, '#f6ecd0');
  // The moon in rings, as a printmaker would cut it.
  for (const [r, colour] of [[21, '#4b4687'], [18, '#675392'], [15, '#a56b93'], [12, '#f4dba0'], [10.6, '#fbeec4']] as const) disc(c, w * 0.7, 27, r, colour);
  for (const [x, y, s] of [[0.14, 20, 1], [0.42, 12, 0.75], [0.9, 47, 0.9], [0.3, 40, 0.7]] as const) {
    at(c, w * x, y, 0, s, () => {
      for (const [dx, dy, r] of [[-9, 0, 3.4], [-4, -2.4, 4.6], [2, -1.4, 5], [8, 0, 3.6]] as const) disc(c, dx, dy, r, '#f3c1a2');
      c.fillStyle = '#f3c1a2';
      c.fillRect(-9, -0.5, 17, 3.9);
    });
  }
  // Far shore, then the water with the moon broken up in it.
  shape(c, '#54336b', () => {
    c.moveTo(0, 70);
    for (let x = 0; x <= w; x += 3) c.lineTo(x, 63 - 3 * Math.sin(x * 0.11) - 2 * Math.sin(x * 0.31));
    c.lineTo(w, 70);
  });
  c.fillStyle = down(c, 68, 100, ['#d9786c', '#6b4684', '#1f2a5c']);
  c.fillRect(0, 68, w, 32);
  for (let i = 0; i < 60; i++) {
    const y = 69 + random() ** 1.3 * 30;
    const near = Math.abs(i % 3) === 0;
    const x = near ? w * 0.7 + (random() - 0.5) * 22 : random() * w;
    oval(c, x, y, 2 + random() * 5, 0.28 + (y - 68) * 0.012, 0, near ? '#fbe6b0' : i % 2 ? '#f0a184' : '#8a5a96');
  }
  // Houses on stilts, with attap roofs and lit windows.
  for (const [x, s] of [[w * 0.24, 1.25], [w * 0.5, 0.8]] as const) {
    at(c, x, 78, 0, s, () => {
      for (let i = 0; i < 6; i++) {
        c.fillStyle = '#1a1838';
        c.fillRect(-15 + i * 6, -11, 0.9, 13);
      }
      c.fillStyle = '#5d3142';
      c.fillRect(-16, -22, 32, 11.5);
      for (let i = 0; i < 16; i++) {
        c.fillStyle = i % 2 ? '#6d3b49' : '#51293b';
        c.fillRect(-16 + i * 2, -22, 1.8, 11.5);
      }
      for (const wx of [-11, -1.6, 8]) {
        c.fillStyle = '#f9cf6e';
        c.fillRect(wx, -19.4, 4, 5.4);
        c.fillStyle = '#51293b';
        c.fillRect(wx + 1.8, -19.4, 0.4, 5.4);
        c.fillRect(wx, -17, 4, 0.4);
      }
      shape(c, '#2a2146', () => {
        c.moveTo(-20, -20.5);
        c.quadraticCurveTo(-12, -28, -9, -35);
        c.lineTo(9, -35);
        c.quadraticCurveTo(12, -28, 20, -20.5);
      });
      shape(c, null, () => {
        for (let i = 1; i < 5; i++) {
          c.moveTo(-9 - i * 2.1, -35 + i * 3);
          c.lineTo(9 + i * 2.1, -35 + i * 3);
        }
      }, '#4a3a68', 0.5);
      shape(c, null, () => {
        c.moveTo(-10, -34);
        c.lineTo(-7.4, -38.5);
        c.moveTo(-7.8, -34);
        c.lineTo(-10.2, -38.5);
      }, '#2a2146', 0.8);
      c.fillStyle = '#2a2146';
      c.fillRect(-19, -11, 38, 1.3);
      for (let i = 0; i < 5; i++) c.fillRect(-1.6 - i * 0.2, -9 + i * 2.2, 4, 0.6);
    });
  }
  // A sampan.
  at(c, w * 0.7, 84, 0, 1.1, () => {
    shape(c, '#161434', () => {
      c.moveTo(-14, -3);
      c.quadraticCurveTo(0, 5, 14, -4);
      c.quadraticCurveTo(9, 4.2, 0, 4.2);
      c.quadraticCurveTo(-9, 4.2, -14, -3);
    });
    shape(c, '#161434', () => blob(c, [[2.4, 1], [2.2, -6], [4, -8.4], [6, -6], [6.4, 1]]));
    shape(c, '#e8b765', () => {
      c.moveTo(-0.4, -8.4);
      c.lineTo(4.1, -11.6);
      c.lineTo(8.6, -8.4);
    });
    shape(c, null, () => {
      c.moveTo(4, -5);
      c.lineTo(14, 6);
    }, '#161434', 0.6);
  });
  palm(c, w * 0.05, 90, 62, 9, '#14132f', '#1d2a4d');
  palm(c, w * 0.41, 80, 34, -4, '#1f1b40', '#2b2f5a');
  palm(c, w * 0.95, 96, 58, -10, '#14132f', '#1d2a4d');
  // A moon kite on a long string.
  at(c, w * 0.42, 27, -0.5, 1.15, () => {
    shape(c, null, () => {
      c.moveTo(0, 6);
      c.quadraticCurveTo(-4, 26, -10, 44);
    }, '#f6ecd0', 0.25);
    shape(c, '#e2574e', () => {
      c.moveTo(0, -8);
      c.quadraticCurveTo(13, -9, 15, -1);
      c.quadraticCurveTo(6, 1, 0, 2);
      c.quadraticCurveTo(-6, 1, -15, -1);
      c.quadraticCurveTo(-13, -9, 0, -8);
    }, '#f6d482', 0.6);
    shape(c, '#f0b04e', () => {
      c.arc(0, 8, 6, Math.PI * 0.08, Math.PI * 0.92);
      c.quadraticCurveTo(0, 8.6, 5.9, 9.4);
    }, '#e2574e', 0.5);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) disc(c, s * (4 + i * 3.2), -4.4 + i * 0.5, 1 - i * 0.12, '#f6d482');
  });
  shape(c, '#14132f', () => {
    c.moveTo(0, 100);
    for (let x = 0; x <= w; x += 1.2) c.lineTo(x, 95 - 3 * Math.sin(x * 0.07 + 2) - (Math.round(x / 1.2) % 2) * (1 + random() * 2.6));
    c.lineTo(w, 100);
  });
}

function batik(c: C, w: number): void {
  c.fillStyle = '#f0e2c0';
  c.fillRect(0, 0, w, 100);
  // Two borders of triangles, as on the ends of a sarong.
  for (const [y, s] of [[0, 1], [100, -1]] as const) {
    c.fillStyle = '#7c2430';
    c.fillRect(0, s > 0 ? 0 : 91, w, 9);
    for (let x = 0; x < w; x += 9) {
      shape(c, '#7c2430', () => {
        c.moveTo(x, y + s * 9);
        c.lineTo(x + 4.5, y + s * 23);
        c.lineTo(x + 9, y + s * 9);
      });
      shape(c, '#e2b04e', () => {
        c.moveTo(x + 2, y + s * 10.5);
        c.lineTo(x + 4.5, y + s * 18);
        c.lineTo(x + 7, y + s * 10.5);
      });
      disc(c, x + 4.5, y + s * 4.5, 2, '#f0e2c0');
      disc(c, x + 4.5, y + s * 4.5, 1, '#2f7a78');
    }
  }
  // A climbing stem with flowers on each bend.
  const vine = (x: number): number => 50 + 13 * Math.sin((x / w) * TURN * 3.5);
  shape(c, null, () => {
    for (let x = 0; x <= w; x += 2) c.lineTo(x, vine(x));
  }, '#1f5a5c', 1.8);
  const bends = 14;
  for (let i = 0; i < bends; i++) {
    const x = ((i + 0.5) / bends) * w;
    const y = vine(x);
    const s = i % 2 ? 1 : -1;
    for (const t of [-0.9, -0.2, 0.6]) at(c, x, y, s * (1 + t) + (s < 0 ? 0.4 : -0.4), 0.85, () => blade(c, '#2f7a78', '#1f5a5c'));
    at(c, x, y, i, 1.75, () => hibiscus(c, i % 3 === 1 ? '#e2b04e' : i % 3 ? '#d8655a' : '#b8413a', '#7c2430'));
  }
  const random = randoms(3);
  for (let i = 0; i < 300; i++) disc(c, random() * w, 25 + random() * 50, 0.6, '#7c2430');
}

function waves(c: C, w: number): void {
  c.fillStyle = down(c, 0, 100, ['#f3cf9a', '#f0b38c', '#e48f7c']);
  c.fillRect(0, 0, w, 100);
  disc(c, w * 0.8, 44, 30, '#e2574e');
  // Rows of overlapping scallops, like fish scales.
  const rows = ['#8fc4bd', '#5aa6ab', '#3a8399', '#28627f', '#1d4666'];
  rows.forEach((colour, j) => {
    const r = 15 + j * 2;
    const base = 58 + j * 13;
    for (let i = -1; i < w / (r * 1.6) + 1; i++) {
      const x = (i + (j % 2) / 2) * r * 1.6;
      const y = base + 9 * Math.sin((x / w) * TURN * 2 + j) * 0.8;
      for (const [k, tint] of [[1, colour], [0.8, '#f3ead0'], [0.72, colour], [0.48, '#f3ead0'], [0.4, colour]] as const) disc(c, x, y + r * 0.6, r * k, tint);
    }
  });
  // Two carp jump over them.
  for (const [x, y, t, s] of [[w * 0.27, 40, -0.35, 1.7], [w * 0.55, 52, 0.3, 1.45]] as const) {
    at(c, x, y, t, s, () => {
      shape(c, '#e2574e', () => {
        c.moveTo(-15, 0);
        c.bezierCurveTo(-22, -4, -25, -12, -31, -11);
        c.bezierCurveTo(-28, -3, -28, 3, -32, 10);
        c.bezierCurveTo(-24, 10, -20, 5, -15, 1.5);
      }, '#5c1d2a', 0.7);
      shape(c, '#e2574e', () => {
        c.moveTo(6, -7);
        c.quadraticCurveTo(-1, -17, -10, -13);
        c.lineTo(-9, -5);
      }, '#5c1d2a', 0.7);
      shape(c, '#f6e7cb', () => blob(c, [[20, 0], [14, -7], [0, -9.5], [-14, -4], [-19, 0], [-14, 4], [0, 8.5], [14, 6]]), '#5c1d2a', 0.8);
      for (let i = 0; i < 5; i++) for (let k = 0; k < 4 - Math.abs(i - 2) * 0.6; k++) {
        shape(c, (i + k) % 3 ? '#ec7d62' : '#e2574e', () => c.arc(5 - i * 4, -4.6 + k * 3.2, 2.3, -Math.PI / 2, Math.PI / 2, true), '#5c1d2a', 0.3);
      }
      disc(c, 14, -1.8, 1.7, '#fdf8ea', '#5c1d2a', 0.4);
      disc(c, 14.3, -1.8, 0.8, '#16100e');
      shape(c, '#ec7d62', () => blob(c, [[6, 4], [2, 13], [-3, 14], [0, 5]]), '#5c1d2a', 0.5);
    });
  }
  const random = randoms(8);
  for (let i = 0; i < 46; i++) disc(c, random() * w * 0.7, 10 + random() * 45, 0.7 + random() * 1.4, '#fdf3dc');
}

function bicycles(c: C, w: number): void {
  c.fillStyle = '#f2e6cc';
  c.fillRect(0, 0, w, 100);
  // Stripes stream out behind each rider.
  const stripes = ['#c8514a', '#e08a4c', '#e6c36a', '#3fa79a', '#2a6f8f', '#59437a'];
  stripes.forEach((colour, i) => shape(c, colour, () => {
    const line = (x: number): number => 30 + i * 7 + 11 * Math.sin((x / w) * TURN * 1.5 + 0.6) * (1 - (0.25 * x) / w);
    for (let x = 0; x <= w; x += 2) c.lineTo(x, line(x));
    for (let x = w; x >= 0; x -= 2) c.lineTo(x, line(x) + 7.2);
  }));
  c.fillStyle = '#23303f';
  c.fillRect(0, 93, w, 7);
  const ink = '#23303f';
  const riders = ['#f2e6cc', '#e6c36a', '#e2574e', '#7cc0a0'];
  for (let i = 0; i < 4; i++) {
    at(c, w * (0.14 + i * 0.245), 77, -0.02, 1.02 - (i % 2) * 0.1, () => {
      for (const x of [-17, 17]) {
        disc(c, x, 0, 14.5, 'rgba(242,230,204,0.55)', ink, 2);
        shape(c, null, () => {
          for (let k = 0; k < 12; k++) {
            c.moveTo(x, 0);
            c.lineTo(x + Math.cos((k * TURN) / 12 + i) * 13.6, Math.sin((k * TURN) / 12 + i) * 13.6);
          }
        }, ink, 0.35);
        disc(c, x, 0, 1.6, ink);
      }
      shape(c, null, () => {
        c.moveTo(-17, 0);
        c.lineTo(-7, -19);
        c.lineTo(11, -20);
        c.lineTo(-2, 0);
        c.lineTo(-17, 0);
        c.moveTo(-2, 0);
        c.lineTo(-8.4, -24);
        c.moveTo(17, 0);
        c.lineTo(10, -26);
        c.lineTo(15, -28);
      }, riders[(i + 2) % 4]!, 2.6);
      oval(c, -9, -25, 5, 1.6, 0, ink);
      // The rider: a leg, a leaning body, an arm and a helmet.
      const shirt = riders[i]!;
      shape(c, null, () => {
        c.moveTo(-8, -27);
        c.quadraticCurveTo(6, -21, 1, -11);
        c.lineTo(-1, 3);
        c.lineTo(3.4, 4);
      }, ink, 4.6);
      shape(c, shirt, () => blob(c, [[-13, -27], [-10, -40], [0, -52], [7, -49], [3, -38], [-4, -25]]), ink, 1);
      shape(c, null, () => {
        c.moveTo(3, -46);
        c.quadraticCurveTo(6, -34, 14, -29);
      }, '#9a6040', 3.2);
      disc(c, 8, -57, 6, '#9a6040');
      shape(c, stripes[(i * 2 + 3) % 6]!, () => {
        c.moveTo(0.4, -58);
        c.bezierCurveTo(0, -69, 15, -69, 16, -58.6);
        c.closePath();
      }, ink, 0.9);
    });
  }
}

const PICTURES: Record<string, (c: C, w: number) => void> = {
  'mural-cat': cat,
  'mural-stars': stars,
  'mural-kampong': kampong,
  'mural-batik': batik,
  'mural-waves': waves,
  'mural-bicycles': bicycles,
};

/** Rain streaks, rubbed patches and the grain of the plaster. */
function age(c: C, w: number, seed: number): void {
  const random = randoms(seed);
  for (let i = 0; i < 34; i++) {
    const x = random() * w;
    c.fillStyle = `rgba(40,34,28,${0.02 + random() * 0.05})`;
    c.fillRect(x, 0, 0.3 + random() * 1.6, 12 + random() * 60);
  }
  for (let i = 0; i < 1500; i++) {
    c.fillStyle = random() < 0.5 ? 'rgba(255,248,230,0.10)' : 'rgba(30,24,20,0.09)';
    c.fillRect(random() * w, random() * 100, 0.2 + random() * 0.7, 0.2 + random() * 0.5);
  }
  // Paint flakes away near the ground.
  for (let i = 0; i < 40; i++) {
    c.fillStyle = 'rgba(214,204,184,0.75)';
    c.beginPath();
    c.ellipse(random() * w, 100 - random() ** 3 * 9, 0.3 + random() * 1.3, 0.2 + random() * 0.7, random() * 3, 0, TURN);
    c.fill();
  }
}

export function paintMural(id: string, [width, height]: [number, number]): HTMLCanvasElement {
  const picture = PICTURES[id];
  if (!picture) throw new Error(`No picture called "${id}"`);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const c = canvas.getContext('2d')!;
  c.scale(height / 100, height / 100);
  const w = (width / height) * 100;
  picture(c, w);
  age(c, w, id.length * 7);
  return canvas;
}
