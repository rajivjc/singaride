import { CanvasTexture, SRGBColorSpace } from 'three';
import type { UvRect } from '../../props/shape.ts';

const CELL = 128;
const COLUMNS = 16;
const ROWS = 8;

const RED = '#b5202b';
const BLUE = '#1d4f9c';
const WHITE = '#dcdad3';
const BLACK = '#17181a';
const GREEN = '#0d6b45';
const YELLOW = '#e0aa10';
const FONT = '"Helvetica Neue", Arial, sans-serif';

type Draw = (c: CanvasRenderingContext2D) => void;
export interface Picture {
  /** Metres. */
  width: number;
  height: number;
  /** The same picture on the back. */
  double?: boolean;
  draw: Draw;
}

const circle = (c: CanvasRenderingContext2D, r: number, fill: string): void => {
  c.fillStyle = fill;
  c.beginPath();
  c.arc(64, 64, r, 0, Math.PI * 2);
  c.fill();
};
const line = (c: CanvasRenderingContext2D, colour: string, width: number, ...p: number[]): void => {
  c.strokeStyle = colour;
  c.lineWidth = width;
  c.lineCap = 'butt';
  c.lineJoin = 'miter';
  c.beginPath();
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i]!, p[i + 1]!);
  c.stroke();
};
const poly = (c: CanvasRenderingContext2D, colour: string, ...p: number[]): void => {
  c.fillStyle = colour;
  c.beginPath();
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i]!, p[i + 1]!);
  c.closePath();
  c.fill();
};
const words = (c: CanvasRenderingContext2D, colour: string, size: number, ...lines: string[]): void => {
  c.fillStyle = colour;
  c.font = `700 ${size}px ${FONT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  lines.forEach((t, i) => c.fillText(t, 64, 66 + (i - (lines.length - 1) / 2) * size * 1.08, 116));
};
/** Pointing up. Turned clockwise by `degrees`. */
const arrow = (c: CanvasRenderingContext2D, colour: string, degrees: number, size = 1): void => {
  c.save();
  c.translate(64, 64);
  c.rotate((degrees * Math.PI) / 180);
  c.scale(size, size);
  poly(c, colour, 0, -40, 26, -10, 9, -10, 9, 38, -9, 38, -9, -10, -26, -10);
  c.restore();
};
const bent = (c: CanvasRenderingContext2D, colour: string, right: boolean): void => {
  c.save();
  if (!right) {
    c.translate(128, 0);
    c.scale(-1, 1);
  }
  line(c, colour, 14, 48, 98, 48, 56, 74, 56);
  poly(c, colour, 72, 34, 98, 56, 72, 78);
  c.restore();
};
const person = (c: CanvasRenderingContext2D, colour: string, x = 64, y = 64, s = 1): void => {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.fillStyle = colour;
  c.beginPath();
  c.arc(2, -34, 8, 0, 7);
  c.fill();
  line(c, colour, 11, 1, -24, 0, 6);
  line(c, colour, 7, 0, 4, 12, 20, 16, 38);
  line(c, colour, 7, 0, 4, -6, 22, -16, 38);
  line(c, colour, 6, 0, -20, 14, -6, 20, 4);
  line(c, colour, 6, 0, -20, -12, -8, -14, 6);
  c.restore();
};

const ban = (inside: Draw, slash = true): Draw => (c) => {
  circle(c, 62, RED);
  circle(c, 49, WHITE);
  inside(c);
  if (slash) line(c, RED, 11, 28, 28, 100, 100);
};
const must = (inside: Draw): Draw => (c) => {
  circle(c, 62, WHITE);
  circle(c, 59, BLUE);
  inside(c);
};
const beware = (inside: Draw): Draw => (c) => {
  poly(c, RED, 64, 4, 126, 116, 2, 116);
  poly(c, WHITE, 64, 28, 105, 104, 23, 104);
  inside(c);
};
const panel = (colour: string, inside: Draw): Draw => (c) => {
  c.fillStyle = WHITE;
  c.fillRect(1, 1, 126, 126);
  c.fillStyle = colour;
  c.fillRect(5, 5, 118, 118);
  inside(c);
};
const speed = (n: number): Picture => ({ width: 0.6, height: 0.6, draw: ban((c) => words(c, BLACK, 58, `${n}`), false) });
const disc = (draw: Draw): Picture => ({ width: 0.6, height: 0.6, draw });
const triangle = (inside: Draw): Picture => ({ width: 0.75, height: 0.7, draw: beware(inside) });
const square = (colour: string, inside: Draw, size = 0.6): Picture => ({ width: size, height: size, draw: panel(colour, inside) });
/** Drawn on a square cell, then squashed into shape. */
const plate = (width: number, height: number, background: string, ink: string, ...lines: string[]): Picture => ({
  width, height, draw: panel(background, (c) => {
    c.save();
    const squash = height / width;
    c.translate(64, 64);
    c.scale(squash, 1);
    c.translate(-64, -64);
    c.fillStyle = ink;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const size = Math.min(96 / lines.length, 74);
    c.font = `700 ${size}px ${FONT}`;
    lines.forEach((t, i) => c.fillText(t, 64, 66 + (i - (lines.length - 1) / 2) * size * 1.1, 112 / squash));
    c.restore();
  }),
});

/**
 * Drawn here from the look of Singapore's signs. Numbers are LTA's sign types.
 * Types that are not listed are left out.
 */
export const PICTURES: Record<string, Picture> = {
  1001: disc(ban((c) => bent(c, BLACK, true))),
  1002: disc(ban((c) => bent(c, BLACK, false))),
  1003: disc((c) => {
    circle(c, 62, WHITE);
    circle(c, 60, RED);
    c.fillStyle = WHITE;
    c.fillRect(22, 52, 84, 24);
  }),
  1007: disc(ban((c) => {
    words(c, BLACK, 36, '4.5m');
    poly(c, BLACK, 64, 40, 52, 24, 76, 24);
    poly(c, BLACK, 64, 90, 52, 106, 76, 106);
  }, false)),
  1008: disc((c) => {
    circle(c, 62, RED);
    circle(c, 49, BLUE);
    line(c, RED, 12, 28, 28, 100, 100);
  }),
  1009: disc((c) => {
    circle(c, 62, RED);
    circle(c, 49, BLUE);
    line(c, RED, 12, 28, 28, 100, 100);
    line(c, RED, 12, 100, 28, 28, 100);
  }),
  1014: disc(ban((c) => person(c, BLACK, 64, 64, 0.9))),
  1004: speed(50),
  1017: speed(60),
  1019: speed(70),
  1021: speed(80),
  2006: triangle((c) => bent(c, BLACK, true)),
  2023: triangle((c) => {
    c.strokeStyle = BLACK;
    c.lineWidth = 9;
    c.setLineDash([26, 10]);
    c.beginPath();
    c.arc(64, 80, 17, 0, 7);
    c.stroke();
    c.setLineDash([]);
  }),
  2024: triangle((c) => {
    c.fillStyle = BLACK;
    c.fillRect(52, 44, 24, 56);
    for (const [y, colour] of [[54, RED], [72, YELLOW], [90, GREEN]] as const) {
      c.fillStyle = colour;
      c.beginPath();
      c.arc(64, y, 7, 0, 7);
      c.fill();
    }
  }),
  2025: triangle((c) => person(c, BLACK, 64, 74, 0.62)),
  2026: triangle((c) => {
    person(c, BLACK, 54, 78, 0.5);
    person(c, BLACK, 78, 82, 0.42);
  }),
  2035: plate(0.9, 0.6, WHITE, BLACK, 'REDUCE', 'SPEED', 'NOW'),
  2036: triangle((c) => {
    c.fillStyle = BLACK;
    c.beginPath();
    c.ellipse(64, 96, 28, 24, 0, Math.PI, 0);
    c.fill();
  }),
  2043: plate(0.9, 0.45, WHITE, BLACK, 'SLOW'),
  2053: triangle((c) => person(c, BLACK, 64, 74, 0.62)),
  2054: square(GREEN, (c) => words(c, WHITE, 36, 'ERP', 'AHEAD'), 0.9),
  3002: square(BLUE, (c) => {
    line(c, WHITE, 18, 64, 112, 64, 42);
    line(c, RED, 20, 30, 34, 98, 34);
  }),
  3005: square(BLUE, (c) => {
    poly(c, WHITE, 64, 14, 116, 110, 12, 110);
    person(c, BLACK, 64, 74, 0.72);
  }),
  3006: { width: 0.9, height: 0.36, draw: panel(BLUE, (c) => arrow(c, WHITE, -90, 1.25)) },
  3080: { width: 0.9, height: 0.36, draw: panel(BLUE, (c) => arrow(c, WHITE, 90, 1.25)) },
  3008: square(BLUE, (c) => {
    c.strokeStyle = WHITE;
    c.lineWidth = 14;
    c.beginPath();
    c.moveTo(86, 104);
    c.lineTo(86, 52);
    c.arc(64, 52, 22, 0, Math.PI, true);
    c.lineTo(42, 74);
    c.stroke();
    poly(c, WHITE, 22, 70, 62, 70, 42, 100);
  }),
  3010: square(BLUE, (c) => words(c, WHITE, 38, 'TAXI', 'STAND')),
  3012: square(BLUE, (c) => words(c, WHITE, 104, 'P')),
  3035: square(GREEN, () => {}),
  3073: plate(0.9, 0.6, YELLOW, BLACK, 'CHANGE IN', 'SIGNAL', 'TIMING'),
  3113: { width: 0.6, height: 0.75, draw: panel(YELLOW, (c) => line(c, BLACK, 26, 88, 14, 46, 64, 88, 114)) },
  3115: { width: 0.3, height: 0.9, draw: panel(YELLOW, (c) => { for (let y = -60; y < 128; y += 46) poly(c, BLACK, 4, y, 124, y + 60, 124, y + 82, 4, y + 22); }) },
  3130: plate(0.9, 0.6, YELLOW, BLACK, 'PREPARE', 'TO STOP'),
  3384: plate(0.6, 0.6, BLUE, WHITE, 'DISMOUNT', 'AND PUSH'),
  3439: { width: 0.6, height: 0.6, double: true, draw: panel(BLUE, (c) => {
    poly(c, WHITE, 64, 14, 116, 110, 12, 110);
    person(c, BLACK, 64, 74, 0.72);
  }) },
  4004: plate(0.6, 0.3, WHITE, BLACK, 'EXCEPT', 'AUTHORISED'),
  4006: { width: 0.6, height: 0.25, draw: panel(WHITE, (c) => arrow(c, BLACK, -90, 1.25)) },
  4010: plate(0.6, 0.3, WHITE, BLACK, 'EXCEPT', 'LOADING'),
  4028: { width: 0.6, height: 0.25, draw: panel(WHITE, (c) => {
    line(c, BLACK, 16, 30, 64, 98, 64);
    poly(c, BLACK, 12, 64, 40, 36, 40, 92);
    poly(c, BLACK, 116, 64, 88, 36, 88, 92);
  }) },
  4030: plate(0.6, 0.3, WHITE, BLACK, '7am - 7pm'),
  4083: plate(0.6, 0.25, WHITE, BLACK, 'Mon - Fri'),
  5001: { width: 0.75, height: 0.75, draw: (c) => {
    const corner = (r: number): number[] => Array.from({ length: 8 }, (_, i) => {
      const a = ((i + 0.5) / 8) * Math.PI * 2;
      return [64 + Math.cos(a) * r, 64 + Math.sin(a) * r];
    }).flat();
    poly(c, WHITE, ...corner(67));
    poly(c, RED, ...corner(62));
    words(c, WHITE, 42, 'STOP');
  } },
  5002: { width: 0.75, height: 0.68, draw: (c) => {
    poly(c, RED, 2, 6, 126, 6, 64, 122);
    poly(c, WHITE, 25, 20, 103, 20, 64, 94);
    c.fillStyle = BLACK;
    c.font = `700 17px ${FONT}`;
    c.textAlign = 'center';
    c.fillText('GIVE', 64, 40);
    c.fillText('WAY', 64, 57);
  } },
  5005: disc(must((c) => bent(c, WHITE, false))),
  5006: disc(must((c) => bent(c, WHITE, true))),
  5007: disc(must((c) => arrow(c, WHITE, -135))),
  5011: disc(must((c) => {
    c.save();
    c.translate(-22, 6);
    arrow(c, WHITE, -145, 0.72);
    c.translate(44, 0);
    arrow(c, WHITE, 145, 0.72);
    c.restore();
  })),
  // Not LTA types.
  taxi: { width: 0.7, height: 0.7, double: true, draw: panel(BLUE, (c) => words(c, WHITE, 46, 'TAXI')) },
  'taxi-roof': { width: 0.62, height: 0.16, draw: panel(WHITE, (c) => {
    c.save();
    c.translate(64, 64);
    c.scale(0.42, 1);
    c.translate(-64, -64);
    c.fillStyle = BLACK;
    c.font = `800 92px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('TAXI', 64, 70);
    c.restore();
  }) },
  erp: { width: 1.5, height: 0.7, draw: panel(GREEN, (c) => {
    c.save();
    c.translate(64, 64);
    c.scale(0.55, 1);
    c.translate(-64, -64);
    words(c, WHITE, 76, 'ERP');
    c.restore();
  }) },
  poster: { width: 1.2, height: 1.75, double: true, draw: (c) => {
    // An invented travel poster: sea, hills and a red sun.
    const sky = c.createLinearGradient(0, 0, 0, 128);
    sky.addColorStop(0, '#e9b872');
    sky.addColorStop(0.6, '#d8704f');
    c.fillStyle = sky;
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = '#e8e0c8';
    c.beginPath();
    c.ellipse(84, 46, 20, 14, 0, 0, 7);
    c.fill();
    poly(c, '#2f6f73', 0, 70, 40, 52, 78, 72, 128, 56, 128, 128, 0, 128);
    poly(c, '#17484f', 0, 92, 50, 80, 128, 96, 128, 128, 0, 128);
    c.fillStyle = '#f0e6cf';
    c.font = `800 17px ${FONT}`;
    c.textAlign = 'center';
    c.fillText('RIDE THE BAY', 64, 116, 112);
  } },
  routes: { width: 1.2, height: 1.75, draw: (c) => {
    // A route map: lines, dots and small print.
    c.fillStyle = '#e4e2da';
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = '#2f6e4c';
    c.fillRect(0, 0, 128, 15);
    c.fillStyle = WHITE;
    c.font = `700 9px ${FONT}`;
    c.fillText('BUS SERVICES', 6, 11);
    const colours = ['#b5202b', '#1d4f9c', '#d07a1a', '#6a3d8f'];
    colours.forEach((colour, i) => {
      const y = 26 + i * 17;
      line(c, colour, 2, 8, y, 40 + i * 9, y, 54 + i * 9, y + 8, 120, y + 8);
      for (let x = 10; x < 120; x += 11) {
        c.fillStyle = WHITE;
        c.fillRect(x - 1, y + (x > 47 + i * 9 ? 6.5 : -1.5), 3, 3);
      }
    });
    c.fillStyle = '#6d6e6b';
    for (let y = 98; y < 124; y += 4) for (const x of [6, 47, 88]) c.fillRect(x, y, 20 + ((x * y) % 15), 1.4);
  } },
  timetable: { width: 1.2, height: 0.88, draw: (c) => {
    c.fillStyle = '#e4e2da';
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = '#2f6e4c';
    c.fillRect(0, 0, 128, 18);
    for (let i = 0; i < 4; i++) {
      c.fillStyle = ['#cfdcd2', '#dcd6c4'][i % 2]!;
      c.fillRect(4 + i * 31, 24, 27, 98);
      c.fillStyle = '#4a4c4a';
      for (let y = 30; y < 118; y += 6) c.fillRect(7 + i * 31, y, 12 + ((i * 5 + y) % 9), 2);
    }
  } },
  arrivals: { width: 1.16, height: 0.26, draw: (c) => {
    c.fillStyle = '#080807';
    c.fillRect(0, 0, 128, 128);
    c.save();
    c.scale(0.3, 1);
    c.fillStyle = '#ff9d1c';
    c.font = `700 44px ${FONT}`;
    c.textBaseline = 'middle';
    // Invented services.
    c.fillText('36', 20, 38);
    c.fillText('Arr', 150, 38);
    c.fillText('8 min', 280, 38);
    c.fillText('106', 20, 92);
    c.fillText('4 min', 150, 92);
    c.fillText('13 min', 280, 92);
    c.restore();
  } },
  // Wraps round a bollard.
  chevrons: { width: 0.5, height: 0.3, draw: (c) => {
    c.fillStyle = '#141516';
    c.fillRect(0, 0, 128, 128);
    for (let x = 0; x < 128; x += 32) poly(c, YELLOW, x + 2, 12, x + 14, 12, x + 29, 64, x + 14, 116, x + 2, 116, x + 17, 64);
  } },
  ...Object.fromEntries(['17', '42F', '8', '126', '33A', '71'].map((number, i) => [`tag-${i}`, { width: 0.1, height: 0.2, draw: (c: CanvasRenderingContext2D) => {
    c.fillStyle = '#dcdad3';
    c.fillRect(0, 0, 128, 128);
    c.save();
    c.scale(1, 0.5);
    c.translate(0, 64);
    words(c, BLACK, 66, number);
    c.restore();
    c.fillStyle = '#2a553c';
    c.fillRect(0, 0, 128, 14);
  } }])),
  // Small stickers of the sort people leave on poles, all invented.
  'sticker-0': { width: 0.09, height: 0.09, draw: (c) => {
    circle(c, 64, '#d36a2a');
    circle(c, 40, '#e8d9a8');
    poly(c, '#28434f', 40, 80, 64, 40, 88, 80);
  } },
  'sticker-1': { width: 0.1, height: 0.07, draw: (c) => {
    c.fillStyle = '#2c6f86';
    c.fillRect(0, 0, 128, 128);
    words(c, '#e6e2d4', 44, 'KOPI', 'O KOSONG');
  } },
  'sticker-2': { width: 0.08, height: 0.12, draw: (c) => {
    c.fillStyle = '#cfcabd';
    c.fillRect(0, 0, 128, 128);
    c.fillStyle = '#6f6c66';
    for (let y = 16; y < 88; y += 12) c.fillRect(12, y, 70 + ((y * 7) % 34), 5);
    // Torn at the corner.
    c.fillStyle = '#9b9a94';
    c.fillRect(0, 96, 60, 32);
  } },
  'bus-route': { width: 1.5, height: 0.28, draw: (c) => {
    c.fillStyle = '#0c0c0a';
    c.fillRect(0, 0, 128, 128);
    c.save();
    c.scale(0.4, 1);
    c.fillStyle = '#ffb02e';
    c.font = `700 92px ${FONT}`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('MARINA', 160, 70, 290);
    c.restore();
  } },
};

const names = Object.keys(PICTURES);
const cell = (i: number): { x: number; y: number } => ({ x: (i % COLUMNS) * CELL, y: Math.floor(i / COLUMNS) * CELL });

/** A plain white spot, in the last cell. */
export const BLANK = [1 - 0.5 / COLUMNS, 0.5 / ROWS] as const;

export function pictureUv(name: string): UvRect {
  const { x, y } = cell(names.indexOf(name));
  const [w, h] = [COLUMNS * CELL, ROWS * CELL];
  const inset = 1;
  return [(x + inset) / w, 1 - (y + CELL - inset) / h, (x + CELL - inset) / w, 1 - (y + inset) / h];
}

export function paintPictures(): CanvasTexture {
  if (names.length >= COLUMNS * ROWS) throw new Error('The picture sheet is full');
  const canvas = document.createElement('canvas');
  canvas.width = COLUMNS * CELL;
  canvas.height = ROWS * CELL;
  const c = canvas.getContext('2d')!;
  names.forEach((name, i) => {
    const { x, y } = cell(i);
    c.save();
    c.beginPath();
    c.rect(x, y, CELL, CELL);
    c.clip();
    c.translate(x, y);
    PICTURES[name]!.draw(c);
    c.restore();
  });
  c.fillStyle = '#fff';
  c.fillRect(canvas.width - CELL, canvas.height - CELL, CELL, CELL);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
