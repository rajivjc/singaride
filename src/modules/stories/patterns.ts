import { AREAS, type Area } from './list.ts';

/**
 * One glazed tile for each district, painted here rather than downloaded. All are the
 * same on their four sides, as the tiles on Peranakan shophouses are, so that a wall
 * of them makes a pattern of its own.
 */
export const CELL = 256;
/** Tiles across and down the sheet. `--stories-sheet` has the same numbers in the styles, here and in the passport. */
export const SHEET = { across: 4, down: 5 } as const;

const ORDER = Object.keys(AREAS) as Area[];
/** Where a district's tile is on the sheet, counted from the top left. */
export const cellOf = (district: Area): { across: number; down: number } => {
  const i = ORDER.indexOf(district);
  return { across: i % SHEET.across, down: Math.floor(i / SHEET.across) };
};

type Pen = CanvasRenderingContext2D;
const CREAM = '#f3ead6';

/** Draws the same thing `times` round the middle, starting `offset` turns of a step in. */
function round(c: Pen, times: number, draw: () => void, offset = 0): void {
  for (let i = 0; i < times; i++) {
    c.save();
    c.rotate(((i + offset) / times) * Math.PI * 2);
    draw();
    c.restore();
  }
}

/** Draws the same thing at each corner, facing the middle. */
function corners(c: Pen, draw: () => void): void {
  round(c, 4, () => {
    c.translate(-128, -128);
    draw();
  });
}

function fill(c: Pen, colour: string, path: () => void): void {
  c.beginPath();
  path();
  c.fillStyle = colour;
  c.fill();
}

const disc = (c: Pen, colour: string, r: number, x = 0, y = 0): void => fill(c, colour, () => c.arc(x, y, r, 0, Math.PI * 2));

/** A petal from `from` to `to` above the middle. `belly` is how far up it is widest. */
function petal(c: Pen, colour: string, from: number, to: number, width: number, belly = 0.5): void {
  const at = -(from + (to - from) * belly);
  fill(c, colour, () => {
    c.moveTo(0, -from);
    c.bezierCurveTo(-width, at + (to - from) * 0.12, -width * 0.8, at - (to - from) * 0.22, 0, -to);
    c.bezierCurveTo(width * 0.8, at - (to - from) * 0.22, width, at + (to - from) * 0.12, 0, -from);
  });
}

function star(c: Pen, colour: string, points: number, outer: number, inner: number, turn = 0): void {
  fill(c, colour, () => {
    for (let i = 0; i < points * 2; i++) {
      const a = (i / (points * 2)) * Math.PI * 2 + turn;
      const r = i % 2 ? inner : outer;
      c.lineTo(Math.sin(a) * r, -Math.cos(a) * r);
    }
  });
}

const PAINT: Record<Area, (c: Pen) => void> = {
  /** Waves, with a lotus for the museum on the water. */
  bay(c) {
    corners(c, () => ['#1c5f96', CREAM, '#3f8fbd', CREAM, '#1c5f96'].forEach((colour, i) => disc(c, colour, 88 - i * 17)));
    round(c, 4, () => petal(c, '#3f8fbd', 8, 118, 30, 0.45));
    round(c, 8, () => petal(c, '#1c5f96', 6, 74, 21), 0.5);
    round(c, 8, () => petal(c, '#f0a6ae', 6, 60, 17));
    disc(c, '#f2bd42', 13);
  },
  /** Leaves and an orchid. */
  gardens(c) {
    corners(c, () => {
      disc(c, '#2d6e4c', 60);
      disc(c, CREAM, 45);
      disc(c, '#8ab661', 32);
    });
    round(c, 4, () => {
      petal(c, '#2d6e4c', 20, 126, 32);
      petal(c, '#8ab661', 34, 112, 15);
    });
    round(c, 5, () => petal(c, '#b0478f', 4, 74, 34, 0.6));
    round(c, 5, () => petal(c, '#dd8fc2', 8, 58, 17, 0.6));
    disc(c, '#7c2563', 15);
    disc(c, '#f2bd42', 8);
  },
  /** The floors of the old town halls. */
  civic(c) {
    c.fillStyle = '#d3a45c';
    c.fillRect(-128, -128, 256, 256);
    corners(c, () => {
      fill(c, '#263a5c', () => { c.moveTo(0, 0); c.lineTo(86, 0); c.lineTo(0, 86); });
      fill(c, CREAM, () => { c.moveTo(0, 0); c.lineTo(52, 0); c.lineTo(0, 52); });
    });
    star(c, '#263a5c', 8, 112, 62);
    star(c, CREAM, 8, 90, 52);
    star(c, '#a5472f', 8, 72, 40);
    round(c, 8, () => petal(c, CREAM, 10, 52, 11));
    disc(c, '#263a5c', 13);
  },
  /** Old brick, white plaster and the green of the hill. */
  hill(c) {
    corners(c, () => ['#a63d2c', CREAM, '#a63d2c', CREAM, '#44703c'].forEach((colour, i) => disc(c, colour, 96 - i * 17)));
    round(c, 4, () => petal(c, '#44703c', 10, 122, 25));
    round(c, 4, () => petal(c, '#a63d2c', 8, 86, 36), 0.5);
    round(c, 4, () => petal(c, '#e2a13c', 14, 66, 17), 0.5);
    disc(c, CREAM, 19);
    disc(c, '#44703c', 11);
  },
  /** Eight-pointed stars. */
  glam(c) {
    c.fillStyle = '#0d7f7c';
    c.fillRect(-128, -128, 256, 256);
    corners(c, () => {
      star(c, '#e3ab35', 8, 74, 53, Math.PI / 8);
      star(c, '#123f5e', 8, 56, 40, Math.PI / 8);
      star(c, CREAM, 8, 34, 15, Math.PI / 8);
    });
    star(c, CREAM, 8, 106, 78, Math.PI / 8);
    star(c, '#123f5e', 8, 95, 70, Math.PI / 8);
    star(c, '#e3ab35', 8, 74, 36, Math.PI / 8);
    star(c, '#0d7f7c', 8, 50, 25, Math.PI / 8);
    star(c, CREAM, 8, 27, 12, Math.PI / 8);
  },
  /** The scales of a carp. */
  river(c) {
    const scale = (x: number, y: number, warm: boolean): void => {
      ['#174f57', CREAM, warm ? '#dd6b35' : '#3b8f95', warm ? '#f0a650' : '#8cc4c1'].forEach((colour, i) => disc(c, colour, [32, 28, 24, 13][i]!, x, y));
    };
    for (let row = 9; row >= -1; row--) {
      for (let i = -1; i <= 5; i++) scale(-128 + i * 64 + (row % 2 ? 32 : 0), -128 + row * 32, (i * 3 + row) % 4 === 0);
    }
  },
  /** Sunbursts, from the office buildings of the 1930s. */
  downtown(c) {
    corners(c, () => {
      disc(c, '#2a3138', 124);
      disc(c, '#d8a23a', 114);
      for (let i = 0; i < 7; i++) {
        fill(c, i % 2 ? CREAM : '#2a3138', () => {
          c.moveTo(0, 0);
          c.arc(0, 0, 104, (i / 14) * Math.PI, ((i + 1) / 14) * Math.PI);
        });
      }
      disc(c, '#d8a23a', 44);
      disc(c, '#8f3226', 32);
    });
    star(c, '#8f3226', 4, 46, 13);
    star(c, '#d8a23a', 4, 26, 8);
  },
  /** A peony. */
  chinatown(c) {
    corners(c, () => {
      disc(c, '#3f8f86', 58);
      disc(c, CREAM, 47);
      disc(c, '#d9566b', 34);
      disc(c, '#f2bd42', 13);
    });
    round(c, 4, () => petal(c, '#3f8f86', 40, 126, 24));
    round(c, 8, () => petal(c, '#b52a3e', 8, 86, 32, 0.62), 0.5);
    round(c, 8, () => petal(c, '#e57787', 8, 68, 23, 0.6));
    round(c, 6, () => petal(c, '#f7c4c6', 4, 42, 15, 0.6));
    disc(c, '#f2bd42', 11);
  },
  /** The bends of a running track, round a sun of mosaic chips. */
  toapayoh(c) {
    corners(c, () => ['#12665f', CREAM, '#1f8a7f', CREAM, '#12665f', CREAM, '#e0682f'].forEach((colour, i) => disc(c, colour, 104 - i * 13)));
    round(c, 4, () => petal(c, '#1f8a7f', 30, 124, 17));
    round(c, 16, () => petal(c, '#e0682f', 34, 74, 11, 0.6));
    round(c, 16, () => petal(c, '#f0b13d', 26, 58, 9, 0.6), 0.5);
    disc(c, '#12665f', 28);
    disc(c, CREAM, 21);
    round(c, 6, () => petal(c, '#e0682f', 3, 18, 6));
  },
  /** A marigold on a pattern of dots and petals, as drawn with rice flour before a door. */
  littleindia(c) {
    corners(c, () => {
      disc(c, '#e0791f', 62);
      disc(c, CREAM, 49);
      disc(c, '#c23a7c', 38);
      disc(c, '#f3b52e', 15);
    });
    round(c, 4, () => petal(c, '#1d8a84', 60, 126, 20));
    round(c, 8, () => petal(c, '#c23a7c', 40, 92, 22, 0.6));
    round(c, 8, () => petal(c, CREAM, 52, 78, 8, 0.6));
    round(c, 16, () => petal(c, '#e0791f', 14, 58, 11, 0.7), 0.5);
    round(c, 12, () => petal(c, '#f3b52e', 8, 40, 10, 0.7));
    disc(c, '#a3400f', 12);
  },
  /** Nutmegs, split open to show the red mace, for the orchards that gave the road its name. */
  orchard(c) {
    corners(c, () => ['#e3b94a', CREAM, '#6f8a2e', '#e3b94a'].forEach((colour, i) => disc(c, colour, 64 - i * 14)));
    round(c, 4, () => petal(c, '#4f7a34', 34, 126, 22));
    round(c, 4, () => petal(c, '#8fae4b', 44, 116, 9));
    round(c, 4, () => petal(c, '#e3b94a', 26, 100, 31, 0.62), 0.5);
    round(c, 4, () => petal(c, CREAM, 36, 92, 21, 0.62), 0.5);
    round(c, 4, () => petal(c, '#b8322c', 42, 86, 14, 0.62), 0.5);
    round(c, 4, () => petal(c, '#4a2a1c', 50, 79, 8, 0.6), 0.5);
    disc(c, '#4f7a34', 24);
    disc(c, '#e3b94a', 13);
  },
  /** Curved ledges in bands, as on the flats of the 1930s, round a flower. */
  tiongbahru(c) {
    corners(c, () => ['#8a3b32', CREAM, '#8a3b32', CREAM, '#d98b4a', CREAM, '#2f7f86'].forEach((colour, i) => disc(c, colour, 122 - i * 14)));
    round(c, 4, () => petal(c, '#2f7f86', 20, 126, 13));
    round(c, 4, () => petal(c, '#d98b4a', 12, 64, 19, 0.6), 0.5);
    round(c, 4, () => petal(c, '#f0c27a', 16, 48, 10, 0.6), 0.5);
    disc(c, '#8a3b32', 17);
    disc(c, CREAM, 8);
  },
  /** Orchids, for the garden that breeds them. */
  botanic(c) {
    corners(c, () => ['#5b7f3a', CREAM, '#8fae4b', CREAM, '#e3b94a'].forEach((colour, i) => disc(c, colour, 80 - i * 15)));
    round(c, 4, () => petal(c, '#5b7f3a', 60, 127, 15, 0.45));
    round(c, 5, () => petal(c, '#8d4aa6', 6, 92, 25, 0.6));
    round(c, 5, () => petal(c, '#c58ad0', 14, 80, 13, 0.6));
    for (const side of [0.2, 0.8]) round(c, 1, () => petal(c, '#b03a84', 4, 88, 36, 0.62), side);
    round(c, 3, () => petal(c, '#e6a3c4', 4, 46, 14, 0.6), 0.5);
    disc(c, '#e0a52e', 15);
    disc(c, '#7a2352', 7);
  },
  /** The sun over the beach, with palm leaves and waves at the corners. */
  sentosa(c) {
    corners(c, () => ['#1f7f93', CREAM, '#59b0b5', CREAM, '#1f7f93'].forEach((colour, i) => disc(c, colour, 92 - i * 18)));
    round(c, 4, () => petal(c, '#3f7d4a', 30, 126, 18));
    round(c, 4, () => petal(c, '#8fbf6a', 44, 114, 7));
    star(c, '#e58a2b', 16, 72, 44);
    disc(c, '#f3b84a', 42);
    round(c, 8, () => petal(c, '#d9603b', 10, 40, 9, 0.6));
    disc(c, CREAM, 9);
  },
  /** Forest leaves round a compass, with waves at the corners. */
  labrador(c) {
    corners(c, () => ['#2f6f7d', CREAM, '#7fb0b4', CREAM, '#2f6f7d'].forEach((colour, i) => disc(c, colour, 84 - i * 16)));
    round(c, 8, () => petal(c, '#3f6f3c', 40, 124, 22, 0.45));
    round(c, 8, () => petal(c, '#93b56a', 54, 110, 7, 0.45));
    disc(c, '#a4553a', 56);
    disc(c, CREAM, 47);
    star(c, '#35506a', 4, 45, 11);
    star(c, '#c98f3a', 4, 30, 9, Math.PI / 4);
    disc(c, CREAM, 6);
  },
  /** Black and white, as on the old houses, round a red tiled roof seen from above. */
  sembawang(c) {
    corners(c, () => ['#2f3336', CREAM, '#2f3336', CREAM].forEach((colour, i) => disc(c, colour, 80 - i * 15)));
    round(c, 8, () => petal(c, '#2f3336', 44, 124, 20, 0.45));
    round(c, 8, () => petal(c, CREAM, 58, 108, 7, 0.45));
    disc(c, '#a4553a', 58);
    star(c, '#c67a55', 4, 56, 15);
    star(c, CREAM, 4, 34, 9, Math.PI / 4);
    disc(c, '#5d7a3c', 12);
    disc(c, CREAM, 5);
  },
  /** Roses in pink and green, as on the old terrace houses of Katong. */
  katong(c) {
    corners(c, () => {
      disc(c, '#2f9f94', 78);
      disc(c, CREAM, 64);
      disc(c, '#d86f8f', 48);
      disc(c, '#f3c4cb', 30);
    });
    round(c, 4, () => petal(c, '#2f9f94', 48, 126, 20));
    round(c, 4, () => petal(c, '#e3b94a', 62, 116, 8));
    round(c, 8, () => petal(c, '#4f8a4a', 36, 86, 15, 0.5), 0.5);
    round(c, 6, () => petal(c, '#c23f6c', 4, 64, 27, 0.62));
    round(c, 6, () => petal(c, '#e58aa6', 6, 46, 18, 0.62), 0.5);
    round(c, 5, () => petal(c, '#f7d3d8', 3, 28, 12, 0.6));
    disc(c, '#e3b94a', 8);
  },
  /** The glass roof of Jewel seen from below, with falling water in the middle and leaves around it. */
  changi(c) {
    corners(c, () => ['#6f7fa0', CREAM, '#a9c3d2', CREAM].forEach((colour, i) => disc(c, colour, 66 - i * 14)));
    round(c, 12, () => petal(c, '#4f8a5a', 62, 126, 17, 0.4));
    round(c, 12, () => petal(c, '#9cc27a', 70, 112, 7, 0.4));
    disc(c, '#3f5a78', 84);
    round(c, 12, () => petal(c, '#a9d3dc', 24, 82, 13, 0.55), 0.5);
    round(c, 12, () => petal(c, CREAM, 34, 72, 5, 0.55), 0.5);
    disc(c, '#3f8fa8', 27);
    disc(c, '#d9eef0', 17);
    disc(c, '#3f8fa8', 7);
  },
};

/** The strong colour round the edge, so that a tile stands out against white walls and pale paving. */
const BAND: Record<Area, string> = {
  bay: '#174f7d', gardens: '#235c3e', civic: '#263a5c', hill: '#8f3022',
  glam: '#0b5f66', river: '#174f57', downtown: '#8f3226', chinatown: '#a32438', toapayoh: '#0f544e',
  littleindia: '#7a2168', orchard: '#4c5a1c', tiongbahru: '#5a3320', botanic: '#4a2a63', sentosa: '#7d4a10', katong: '#8a2a52', changi: '#33475c', sembawang: '#2b2f38', labrador: '#3c5130',
};
const BAND_WIDE = 17;

/** Paints every district's tile on one sheet. */
export function paintSheet(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = CELL * SHEET.across;
  canvas.height = CELL * SHEET.down;
  const c = canvas.getContext('2d')!;
  for (const district of ORDER) {
    const { across, down } = cellOf(district);
    c.save();
    c.translate(across * CELL, down * CELL);
    c.beginPath();
    c.rect(0, 0, CELL, CELL);
    c.clip();
    c.fillStyle = CREAM;
    c.fillRect(0, 0, CELL, CELL);
    c.translate(CELL / 2, CELL / 2);
    c.scale(CELL / 256, CELL / 256);
    c.save();
    // The pattern keeps its whole shape inside the band.
    c.scale(1 - BAND_WIDE / 128, 1 - BAND_WIDE / 128);
    c.beginPath();
    c.rect(-128, -128, 256, 256);
    c.clip();
    PAINT[district](c);
    c.restore();
    c.strokeStyle = BAND[district];
    c.lineWidth = BAND_WIDE * 2;
    c.strokeRect(-128, -128, 256, 256);
    // Glaze gathers a little darker at the edge.
    const edge = c.createRadialGradient(0, 0, 90, 0, 0, 185);
    edge.addColorStop(0, '#50300000');
    edge.addColorStop(1, '#50300055');
    c.fillStyle = edge;
    c.fillRect(-128, -128, 256, 256);
    c.restore();
  }
  return canvas;
}
