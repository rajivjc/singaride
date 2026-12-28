import type { Area } from '../stories/list.ts';
import { GLYPHS, type Glyph } from './glyphs.ts';
import type { StampPlace } from './places.ts';

type Pen = CanvasRenderingContext2D;

/** The colour of the ink, and the shape of the edge. */
const INKS: Record<Area, { ink: string; edge: Edge }> = {
  bay: { ink: '#17588c', edge: 'round' },
  gardens: { ink: '#2a6b45', edge: 'petals' },
  civic: { ink: '#a5402b', edge: 'octagon' },
  hill: { ink: '#8a2d3b', edge: 'teeth' },
  glam: { ink: '#0b6e74', edge: 'star' },
  river: { ink: '#22616b', edge: 'petals' },
  downtown: { ink: '#4a3f8c', edge: 'octagon' },
  chinatown: { ink: '#b3263a', edge: 'round' },
  toapayoh: { ink: '#ad4a17', edge: 'teeth' },
  littleindia: { ink: '#8c2578', edge: 'petals' },
  orchard: { ink: '#566318', edge: 'octagon' },
  tiongbahru: { ink: '#6e4122', edge: 'round' },
  botanic: { ink: '#743a8a', edge: 'star' },
  sentosa: { ink: '#8a5f0c', edge: 'teeth' },
  katong: { ink: '#b0355f', edge: 'petals' },
  changi: { ink: '#465a73', edge: 'round' },
  labrador: { ink: '#3f5f2a', edge: 'octagon' },
  sembawang: { ink: '#34383f', edge: 'octagon' },
};
type Edge = 'round' | 'petals' | 'octagon' | 'teeth' | 'star';
export const inkOf = (page: Area): string => INKS[page].ink;

/** The outline, on a stamp that runs from -50 to 50. */
function edgePath(edge: Edge): Path2D {
  const path = new Path2D();
  const points = edge === 'octagon' ? 8 : 180;
  for (let i = 0; i < points; i++) {
    const a = ((i + (edge === 'octagon' ? 0.5 : 0)) / points) * Math.PI * 2;
    const r = {
      round: 47, octagon: 49.5,
      petals: 45.5 + 2.6 * Math.abs(Math.sin(a * 9)),
      teeth: 46.5 + (Math.floor((a / (Math.PI * 2)) * 60) % 2 ? 1.7 : -1),
      star: 45.5 + 3.4 * Math.abs(((a / (Math.PI * 2)) * 16) % 1 - 0.5) * 2,
    }[edge];
    path.lineTo(r * Math.sin(a), -r * Math.cos(a));
  }
  path.closePath();
  return path;
}

/** Capitals along a circle. `top` runs clockwise over the top, otherwise along the bottom. */
function ringText(pen: Pen, text: string, r: number, size: number, most: number, top: boolean): void {
  pen.font = `800 ${size}px Overpass, system-ui, sans-serif`;
  const gap = size * 0.12;
  const wide = [...text].map((c) => pen.measureText(c).width + gap);
  const angle = wide.reduce((sum, w) => sum + w, 0) / r;
  // Long names get smaller letters.
  if (angle > most) return ringText(pen, text, r, size * (most / angle) * 0.995, most, top);
  let a = -angle / 2;
  pen.textAlign = 'center';
  pen.textBaseline = 'alphabetic';
  [...text].forEach((c, i) => {
    a += wide[i]! / r / 2;
    pen.save();
    if (top) {
      pen.rotate(a);
      pen.fillText(c, 0, -r);
    } else {
      pen.rotate(-a);
      pen.fillText(c, 0, r + size * 0.7);
    }
    pen.restore();
    a += wide[i]! / r / 2;
  });
}

/** The same number between 0 and 1 for the same place, each time. */
function luck(id: string, turn: number): number {
  let n = 2166136261 ^ turn;
  for (const c of id) n = Math.imul(n ^ c.charCodeAt(0), 16777619);
  n ^= n >>> 13;
  return ((Math.imul(n, 1274126177) ^ (n >>> 9)) >>> 0) / 4294967296;
}

/** A stamp as it comes off the rubber: one ink, a little crooked, and not quite even. */
export function paintStamp({ id, name, page }: Pick<StampPlace, 'id' | 'name' | 'page'>, pixels: number, inked = true): HTMLCanvasElement {
  const canvas = Object.assign(document.createElement('canvas'), { width: pixels, height: pixels });
  const pen = canvas.getContext('2d')!;
  const { ink, edge } = INKS[page];
  const glyph: Glyph = GLYPHS[id];
  pen.translate(pixels / 2, pixels / 2);
  pen.scale(pixels / 108, pixels / 108);
  if (inked) pen.rotate((luck(id, 1) - 0.5) * 0.36);
  pen.fillStyle = pen.strokeStyle = inked ? ink : '#1d2b26';
  pen.lineJoin = pen.lineCap = 'round';
  pen.lineWidth = 2;
  if (!inked) pen.setLineDash([4, 4]);
  pen.stroke(edgePath(edge));
  pen.setLineDash([]);
  if (inked) {
    pen.lineWidth = 0.9;
    for (const r of [43.4, 31.8]) {
      pen.beginPath();
      pen.arc(0, 0, r, 0, Math.PI * 2);
      pen.stroke();
    }
    ringText(pen, name.toUpperCase(), 34.8, 8, 4.1, true);
    ringText(pen, 'SINGAPORE', 34.8, 5.4, 1.3, false);
  }
  pen.save();
  // Without words around it there is more room for the picture.
  const scale = inked ? 0.8 : 1;
  pen.scale(scale, scale);
  pen.translate(-32, -31);
  pen.lineWidth = 1.9;
  pen.stroke(new Path2D(glyph.line));
  if (glyph.fill) pen.fill(new Path2D(glyph.fill));
  if (glyph.bold) {
    pen.lineWidth = 5.2;
    pen.stroke(new Path2D(glyph.bold));
  }
  pen.restore();
  if (inked) {
    // Where the paper took less ink.
    pen.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 90; i++) {
      pen.globalAlpha = 0.25 + 0.5 * luck(id, i * 4 + 5);
      pen.beginPath();
      pen.arc((luck(id, i * 4 + 2) - 0.5) * 100, (luck(id, i * 4 + 3) - 0.5) * 100, 0.3 + 0.9 * luck(id, i * 4 + 4) ** 2, 0, Math.PI * 2);
      pen.fill();
    }
    const fade = pen.createLinearGradient(-40 + 80 * luck(id, 7), -50, 30 - 60 * luck(id, 8), 50);
    fade.addColorStop(0, '#0000');
    fade.addColorStop(1, '#0004');
    pen.globalAlpha = 1;
    pen.fillStyle = fade;
    pen.fillRect(-54, -54, 108, 108);
  }
  return canvas;
}
