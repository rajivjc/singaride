import { CanvasTexture, SRGBColorSpace, type BufferGeometry } from 'three';
import { Shape } from '../../props/shape.ts';
import type { TextStyle } from './catalogue.ts';

const SLOT_WIDTH = 512;
const SLOT_HEIGHT = 64;
const COLUMNS = 2;
const ROWS = 32;
const FONT = '"Helvetica Neue", Arial, sans-serif';

interface Look { back: string; ink: string; height: number; double: boolean; edge?: string; glow?: number; from?: number }
/** Sizes in metres. The width follows the words. A plate is centred, or starts `from` metres beside its pole. */
const LOOKS: Record<TextStyle, Look> = {
  street: { back: '#0d6b45', ink: '#e8e6df', height: 0.24, double: true, edge: '#e8e6df' },
  heritage: { back: '#6b3f22', ink: '#e8e6df', height: 0.24, double: true, edge: '#e8e6df' },
  road: { back: '#0d6b45', ink: '#e8e6df', height: 0.42, double: false, edge: '#e8e6df' },
  gantry: { back: '#0d6b45', ink: '#e8e6df', height: 0.95, double: false, edge: '#e8e6df' },
  stop: { back: '#dcdad3', ink: '#17181a', height: 0.12, double: true, from: 0.05 },
  roof: { back: '#1f2629', ink: '#e8e6df', height: 0.26, double: true },
  exit: { back: '#2b2f31', ink: '#e8e6df', height: 0.42, double: true, glow: 0.4 },
};

/** Writes sign texts on one picture sheet, and reuses the oldest places when it is full. */
export class WordSheet {
  readonly texture: CanvasTexture;
  private readonly c: CanvasRenderingContext2D;
  private readonly slots = new Map<string, { slot: number; width: number; used: number }>();
  private clock = 0;
  /** The last place stays white, for the backs of signs. */
  private free = Array.from({ length: COLUMNS * ROWS - 1 }, (_, i) => i);

  constructor() {
    const canvas = document.createElement('canvas');
    canvas.width = SLOT_WIDTH * COLUMNS;
    canvas.height = SLOT_HEIGHT * ROWS;
    this.c = canvas.getContext('2d')!;
    this.c.fillStyle = '#fff';
    this.c.fillRect(0, 0, canvas.width, canvas.height);
    this.texture = new CanvasTexture(canvas);
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.anisotropy = 8;
  }

  /** Call before asking for the texts of a new round. */
  next(): void {
    this.clock++;
  }

  /** Null when every place is taken by a text of this round. */
  write(style: TextStyle, text: string): { slot: number; model: BufferGeometry | null } | null {
    const key = `${style}/${text}`;
    const known = this.slots.get(key);
    if (known) {
      known.used = this.clock;
      return { slot: known.slot, model: null };
    }
    let slot = this.free.pop();
    if (slot === undefined) {
      const [oldKey, old] = [...this.slots].reduce((a, b) => (b[1].used < a[1].used ? b : a));
      if (old.used === this.clock) return null;
      this.slots.delete(oldKey);
      slot = old.slot;
    }
    const width = this.paint(slot, LOOKS[style], text);
    this.slots.set(key, { slot, width, used: this.clock });
    this.texture.needsUpdate = true;
    return { slot, model: plate(slot, LOOKS[style], width) };
  }

  /** Returns how much of the slot's width is used. */
  private paint(slot: number, look: Look, text: string): number {
    const { c } = this;
    const [x, y] = [(slot % COLUMNS) * SLOT_WIDTH, Math.floor(slot / COLUMNS) * SLOT_HEIGHT];
    const [main, badge] = text.split('|') as [string, string?];
    c.save();
    c.translate(x, y);
    c.font = `700 ${look.edge ? 38 : 40}px ${FONT}`;
    c.textBaseline = 'middle';
    const pad = look.edge ? 20 : 14;
    const badgeWidth = badge ? 52 : 0;
    const width = Math.min(SLOT_WIDTH, Math.ceil(c.measureText(main).width + pad * 2 + badgeWidth));
    c.fillStyle = look.back;
    c.fillRect(0, 0, SLOT_WIDTH, SLOT_HEIGHT);
    if (look.edge) {
      c.strokeStyle = look.edge;
      c.lineWidth = 3;
      c.strokeRect(4, 4, width - 8, SLOT_HEIGHT - 8);
    }
    if (badge) {
      c.fillStyle = '#d9b02a';
      c.fillRect(8, 8, 48, 48);
      c.fillStyle = '#17181a';
      c.textAlign = 'center';
      c.fillText(badge, 32, 34, 44);
      c.textAlign = 'left';
    }
    c.fillStyle = look.ink;
    c.fillText(main, pad + badgeWidth, 34, SLOT_WIDTH - pad * 2 - badgeWidth);
    c.restore();
    return width;
  }
}

/** A flat plate showing one slot, looking towards +z. */
function plate(slot: number, look: Look, width: number): BufferGeometry {
  const [w, h] = [COLUMNS * SLOT_WIDTH, ROWS * SLOT_HEIGHT];
  const [x, y] = [(slot % COLUMNS) * SLOT_WIDTH, Math.floor(slot / COLUMNS) * SLOT_HEIGHT];
  const uv = [(x + 1) / w, 1 - (y + SLOT_HEIGHT - 1) / h, (x + width - 1) / w, 1 - (y + 1) / h] as const;
  const [hx, hy] = [(look.height * width) / SLOT_HEIGHT / 2, look.height / 2];
  const mid = look.from === undefined ? 0 : look.from + hx;
  const [x0, x1] = [mid - hx, mid + hx];
  const z = look.double ? 0.11 : 0.015;
  const thin = look.height < 0.3 ? 0.015 : z;
  const s = new Shape([1 - 0.25 / COLUMNS, 0.5 / ROWS]);
  s.use({ color: '#ffffff', rough: 0.4, glow: look.glow ?? 0 });
  s.quad([x0, -hy, thin], [x1, -hy, thin], [x1, hy, thin], [x0, hy, thin], uv);
  s.use(look.double ? { color: '#ffffff', rough: 0.4, glow: look.glow ?? 0 } : { color: '#8a8f8e', rough: 0.5, metal: 0.4 });
  s.quad([x1, -hy, -thin], [x0, -hy, -thin], [x0, hy, -thin], [x1, hy, -thin], look.double ? uv : undefined);
  return s.build();
}

/** Room for any plate, so that places in the batch can be reused. */
export const blankPlates = (): BufferGeometry[] => Array.from({ length: COLUMNS * ROWS }, (_, i) => plate(i, LOOKS.street, 256));
