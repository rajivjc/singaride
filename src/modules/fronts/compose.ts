import type { Front, Rear } from './format.ts';
import type { PartName } from './models.ts';

/** One copy of a part, in the metres of its front: x along the wall, y up, z out. */
export interface Piece {
  part: PartName;
  x: number;
  y: number;
  z: number;
  /** Turn about the upright. */
  turn: number;
  sx: number;
  sy: number;
  sz: number;
  /** sRGB, as 0xrrggbb. */
  colour: number;
}

/** The same choices every time for the same shop. */
function dice(seed: number): () => number {
  let s = (seed * 7919 + 13) | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Rooms behind the windows: mostly dark, some with a drawn curtain. */
const ROOMS = [0x3a4246, 0x3a4246, 0x2f3537, 0x4c4a42, 0xb5a98d, 0x8f8a78];
const GLAZE = [0xe9e2d0, 0xcfe0d6, 0xe8d3c8];
/** Mostly green glazed ones, and some of bare clay. */
const TILES = [0x2f6b52, 0x35735a, 0x2f6b52, 0x3c7a66, 0x9c4f36];
/** How far the paint of the wall itself stands in front of the flat pattern. */
const SKIN = 0.03;
/** A shutter's edge stays clear of its frame, or the two would flicker. */
const HINGE = 0.015;

export function composeFront(front: Front): Piece[] {
  const { width, storey, floors, kind, ornament, body, trim, shutter } = front;
  const next = dice(front.seed);
  const out: Piece[] = [];
  const add = (part: PartName, x: number, y: number, z: number, sx: number, sy: number, sz: number, colour: number, turn = 0): void =>
    void out.push({ part, x, y, z, turn, sx, sy, sz, colour });
  // Everything above the name board. The beam and what hangs from it belong to the shopfront.
  add('slab', 0, 0, 0, width, storey * floors, SKIN, body);

  const side = kind === 'early' ? 0.22 : 0.3;
  const inner = width - side * 2;
  const count = kind === 'deco' ? 1 : Math.max(1, Math.min(kind === 'early' ? 2 : 4, Math.round(inner / (kind === 'early' ? 2.1 : 1.45))));
  const pitch = inner / count;
  const wide = kind === 'deco' ? inner - 0.5 : Math.min(kind === 'early' ? 1.05 : 1.02, pitch * 0.72);
  const glazed = GLAZE[Math.floor(next() * GLAZE.length)]!;
  const tiled = ornament > 1 && next() < 0.55;
  const swags = ornament > 1 && next() < 0.6;
  const vents = ornament > 0 && next() < 0.7;
  const some = kind !== 'deco' && next() < 0.75 ? TILES[Math.floor(next() * TILES.length)]! : null;
  const row = front.tiles === undefined ? some : front.tiles;
  if (row !== null) add('ledge', 0, 0.26, SKIN, width, 0.36, 0.78, row);
  const pillarColour = ornament > 1 ? trim : body;

  for (let f = 0; f < floors; f++) {
    const y = f * storey;
    const last = f === floors - 1;
    const from = f ? 0.2 : 0.42;
    for (const s of [-1, 1]) {
      if (kind === 'early') add('slab', s * (width / 2 - side / 2), y + from, SKIN, side, storey - from, 0.06, body);
      else add('pilaster', s * (width / 2 - side / 2 - 0.03), y + from, SKIN, side * 0.86, storey - from - (last ? 0.24 : 0.02), 0.1, pillarColour);
    }
    if (f) add('course', 0, y - 0.06, SKIN, width, 0.26, 0.2, trim);
    if (last && ornament) {
      add('course', 0, y + storey - 0.26, SKIN, width, 0.26, 0.3, trim);
      const n = Math.round(width / 0.27);
      for (let i = 0; i < n; i++) add('dentil', ((i + 0.5) / n - 0.5) * width, y + storey - 0.36, SKIN, 0.13, 0.11, 0.13, trim);
    }

    if (kind === 'deco') {
      const [low, high] = [y + 0.95, y + 2.75];
      const panes = Math.max(1, Math.round(wide / 1.7));
      for (let i = 0; i < panes; i++) {
        const w = wide / panes;
        add('steel', ((i + 0.5) / panes - 0.5) * wide, low, SKIN, w - 0.08, high - low, 1, shutter);
      }
      add('hood', 0, high + 0.06, SKIN, wide + 0.4, 0.09, 0.55, trim);
      add('hood', 0, low - 0.1, SKIN, wide + 0.2, 0.08, 0.16, trim);
      // Speed lines under the window.
      for (let i = 0; i < 3; i++) if (f || i > 1) add('hood', 0, y + 0.3 + i * 0.16, SKIN, wide, 0.05, 0.05, trim);
      if (next() < 0.4) add('cooler', wide * (next() < 0.5 ? -0.3 : 0.3), high + 0.17, SKIN, 0.9, 0.9, 0.9, 0xd3d1c8);
      continue;
    }

    for (let i = 0; i < count; i++) {
      const x = (i + 0.5 - count / 2) * pitch;
      const sill = y + (kind === 'early' ? 0.95 : 0.62);
      const head = y + (kind === 'late' ? 2.3 : kind === 'transitional' ? 2.32 : 2.5);
      const tall = head - sill;
      add('frame', x, sill, SKIN, wide, tall, 1, trim);
      add('pane', x, sill, SKIN, wide, tall, 1, ROOMS[Math.floor(next() * ROOMS.length)]!);
      add('bars', x, sill, SKIN, wide, tall, 1, trim);
      if (kind === 'late') add('fan', x, head + tall * 0.05, SKIN, wide * 1.06, wide * 1.06, 1, trim);
      if (kind === 'transitional') {
        add('transom', x, head + 0.13, SKIN, wide, 0.42, 1, trim);
        add('hood', x, head + 0.55, SKIN, wide + 0.22, 0.07, 0.13, trim);
        for (const s of [-1, 1]) add('slab', x + s * (wide / 2 + 0.045), head + 0.1, SKIN, 0.09, 0.46, 0.09, trim);
      }
      // Pairs of shutters: closed, ajar, or folded back against the wall.
      const mood = next();
      const back = Math.min(2.95, Math.PI - 0.12);
      const reach = pitch / 2 - wide / 2 > wide * 0.42 ? back : 1.9;
      for (const s of [-1, 1]) {
        const swing = mood < 0.42 ? 0.015 : mood < 0.72 ? reach - next() * 0.35 : 0.35 + next() * 1.1;
        // The right-hand leaf is the left one turned over, so it swings the other way.
        add('leaf', x + s * (wide / 2 - HINGE), sill + 0.01, SKIN + 0.05, -s * (wide / 2 - HINGE - 0.008), tall - 0.02, 1, shutter, s * swing);
      }
      if (tiled && f) add('tiles', x, y + 0.24, SKIN, wide * 1.15, 0.24, 1, glazed);
      if (swags && last && kind === 'late') add('swag', x, y + storey - 0.62, SKIN, pitch * 0.72, 0.24, 1, trim);
      else if (vents) add('vent', x, y + storey - (kind === 'late' ? 0.5 : 0.55), SKIN, 0.55, 0.5, 1, trim);
      if (ornament > 1 && i) add('strip', x - pitch / 2, y + 0.5, SKIN, 0.13, 2.3, 0.07, trim);
    }
  }
  if (next() < 0.35) add('pipe', width / 2 - 0.02, -0.3, SKIN, 1, storey * floors + 0.2, 1, body);
  return out;
}

const TURN = 2.9;

export function composeRear(rear: Rear): Piece[] {
  const piece = { x: 0, y: 0, z: 0, turn: 0, sx: 1, sy: 1, sz: 1, colour: rear.colour };
  if (rear.kind === 'cooler' || rear.kind === 'lantern' || rear.kind === 'bin') return [{ ...piece, part: rear.kind, sx: rear.size, sy: rear.size, sz: rear.size }];
  if (rear.kind === 'pipe') return [{ ...piece, part: 'pipe', sy: rear.size }];
  const turns = Math.max(1, Math.round(rear.size / TURN));
  return Array.from({ length: turns }, (_, i) => ({ ...piece, part: 'stair' as const, y: (i * rear.size) / turns, sy: rear.size / turns }));
}
