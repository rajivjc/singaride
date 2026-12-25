import type { BufferGeometry } from 'three';
import { KINDS, type KindName } from './catalogue.ts';
import { BEND, Finish, skinOf, type Skin } from './finish.ts';
import { LIGHT, Mesher, PICTURE, type Pen, type V3 } from './mesher.ts';

export type Detail = 'near' | 'mid' | 'far' | 'tiny';
/** The two levels that leave out plates, mirrors, wheel arches and seams. */
export const plain = (detail: Detail): boolean => detail === 'far' || detail === 'tiny';

const PAINT: Pen = { color: '#ffffff', tint: true, rough: 0.16, metal: 0.15 };
const GLASS: Pen = { color: '#182024', rough: 0.05, metal: 0.12 };
const BLACK: Pen = { color: '#101112', rough: 0.55 };
const TRIM: Pen = { color: '#1b1c1e', rough: 0.75 };
/** The gap between two panels: the paint's own colour, deep in shade. */
const SEAM: Pen = { color: '#77777a', tint: true, rough: 0.9 };
/** Trim in the colour of the car, a little darker than the panel behind it. */
const STRIP: Pen = { color: '#a4a4a6', tint: true, rough: 0.3, metal: 0.1 };
const TYRE: Pen = { color: '#141415', rough: 0.95 };
const ALLOY: Pen = { color: '#bcbfc3', rough: 0.35, metal: 0.8 };
const STEEL: Pen = { color: '#6f7376', rough: 0.5, metal: 0.6 };
const HOLLOW: Pen = { color: '#060607', rough: 1 };
const CHROME: Pen = { color: '#c9ccce', rough: 0.18, metal: 0.95 };
const HEADLAMP: Pen = { color: '#e9eef2', rough: 0.12, light: LIGHT.always };
const LENS: Pen = { color: '#5a6167', rough: 0.07, metal: 0.6 };
const TAIL: Pen = { color: '#b00409', rough: 0.2, light: LIGHT.tail };
const BRAKE: Pen = { color: '#c00309', rough: 0.25, light: LIGHT.brake };
const AMBER = (side: number): Pen => ({ color: '#d8730c', rough: 0.25, light: side < 0 ? LIGHT.left : LIGHT.right });
const RED_LENS: Pen = { color: '#4a0608', rough: 0.08, metal: 0.2 };
const HOUSING: Pen = { color: '#0b0c0e', rough: 0.12, metal: 0.3 };
const PLATE: Pen = { color: '#ffffff', rough: 0.5 };

/** Points of a side view: distance from the nose, and height. */
type Line = readonly (readonly [number, number])[];
const along = (line: Line, u: number): number => {
  if (u <= line[0]![0]) return line[0]![1];
  for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1]!, line[i]!];
    if (u <= b[0]) {
      const t = (u - a[0]) / Math.max(1e-6, b[0] - a[0]);
      return a[1] + (b[1] - a[1]) * t;
    }
  }
  return line[line.length - 1]![1];
};

/** Rounds a side view's corners off over about `r` metres. */
const eased = (line: Line, r: number) => (u: number): number => {
  let sum = 0;
  for (const [d, w] of [[-1, 1], [-0.5, 2], [0, 2], [0.5, 2], [1, 1]] as const) sum += along(line, u + d * r) * w;
  return sum / 8;
};

interface CarShape {
  /** Bonnet, windscreen, roof and tail, as one line. */
  top: Line;
  /** Bottom edge of the side windows, and the shoulder where there are none. */
  belt: Line;
  /** Front and back edges of the windscreen, roof and rear window. */
  cowl: number; roof: number; roofEnd: number; deck: number;
  /** Middles of the pillars between the side windows. */
  pillars: number[];
  /** Where the side glass starts and ends. */
  glass: readonly [number, number];
  /** Door edges. */
  doors: number[];
  sill: number;
  wheel: number;
  /** How far the side leans in for each metre above the belt. */
  lean: number;
  /** Dark plastic around the wheels and sills. */
  clad?: boolean;
  /** Tail lamps: 'wide' ones wrap round the corner, 'tall' ones stand beside the tailgate. */
  lamps: 'wide' | 'tall';
  rim: 'spokes' | 'cover' | 'steel';
  /** Second flank material, such as unpainted bumpers on vans. */
  plain?: boolean;
  /** Vans have metal instead of rear side glass. */
  panel?: number;
}

const SHAPES: Partial<Record<KindName, CarShape>> = {
  saloon: {
    top: [[0, 0.68], [0.1, 0.76], [1.05, 0.96], [1.12, 0.97], [1.98, 1.38], [2.45, 1.45], [2.95, 1.44], [3.35, 1.36], [4.08, 1.08], [4.5, 1.05], [4.62, 0.98]],
    belt: [[0, 0.66], [0.3, 0.78], [1.1, 0.92], [3.6, 0.99], [4.4, 1.02], [4.62, 0.96]],
    cowl: 1.1, roof: 2.02, roofEnd: 3.3, deck: 4.06, pillars: [2.62], glass: [1.5, 3.72], doors: [1.45, 2.62, 3.55],
    sill: 0.2, wheel: 0.33, lean: 0.38, lamps: 'wide', rim: 'spokes',
  },
  taxi: {
    top: [[0, 0.7], [0.1, 0.78], [0.95, 0.98], [1.0, 1.0], [1.86, 1.42], [2.3, 1.48], [2.85, 1.46], [3.5, 1.33], [4.2, 1.1], [4.42, 1.05], [4.5, 0.98]],
    belt: [[0, 0.68], [0.3, 0.8], [1.0, 0.94], [3.6, 1.02], [4.35, 1.04], [4.5, 0.96]],
    cowl: 0.99, roof: 1.9, roofEnd: 3.2, deck: 4.2, pillars: [2.5], glass: [1.4, 3.72], doors: [1.36, 2.5, 3.45],
    sill: 0.2, wheel: 0.325, lean: 0.36, lamps: 'wide', rim: 'cover',
  },
  hatch: {
    top: [[0, 0.7], [0.1, 0.8], [0.85, 0.98], [0.92, 1.0], [1.62, 1.43], [2.1, 1.5], [2.9, 1.48], [3.42, 1.42], [3.78, 1.08], [3.88, 1.02], [3.95, 0.92]],
    belt: [[0, 0.68], [0.3, 0.82], [0.95, 0.94], [3.3, 1.03], [3.8, 1.04], [3.95, 0.92]],
    cowl: 0.9, roof: 1.66, roofEnd: 3.4, deck: 3.78, pillars: [2.2], glass: [1.24, 3.2], doors: [1.24, 2.2, 3.02],
    sill: 0.2, wheel: 0.315, lean: 0.34, lamps: 'tall', rim: 'spokes',
  },
  suv: {
    top: [[0, 0.86], [0.1, 0.96], [1.05, 1.08], [1.14, 1.1], [1.85, 1.57], [2.3, 1.66], [3.4, 1.66], [4.0, 1.58], [4.38, 1.18], [4.5, 1.1], [4.58, 0.98]],
    belt: [[0, 0.82], [0.3, 0.96], [1.1, 1.05], [3.7, 1.14], [4.4, 1.14], [4.58, 0.98]],
    cowl: 1.12, roof: 1.9, roofEnd: 3.98, deck: 4.38, pillars: [2.58, 3.52], glass: [1.45, 4.04], doors: [1.42, 2.58, 3.5],
    sill: 0.27, wheel: 0.365, lean: 0.32, clad: true, lamps: 'wide', rim: 'spokes',
  },
  mpv: {
    top: [[0, 0.78], [0.1, 0.88], [0.7, 1.04], [0.78, 1.06], [1.62, 1.62], [2.1, 1.74], [3.7, 1.74], [4.3, 1.68], [4.54, 1.14], [4.62, 1.06], [4.7, 0.96]],
    belt: [[0, 0.76], [0.3, 0.9], [0.8, 1.0], [4.0, 1.08], [4.56, 1.08], [4.7, 0.96]],
    cowl: 0.76, roof: 1.66, roofEnd: 4.28, deck: 4.54, pillars: [1.62, 2.55, 3.55], glass: [1.12, 4.34], doors: [1.4, 2.55, 3.55],
    sill: 0.2, wheel: 0.33, lean: 0.24, lamps: 'tall', rim: 'spokes',
  },
  van: {
    top: [[0, 0.92], [0.08, 1.02], [0.42, 1.12], [0.5, 1.15], [1.12, 1.82], [1.5, 1.95], [2.4, 1.98], [4.5, 1.97], [4.66, 1.93], [4.72, 1.86]],
    belt: [[0, 0.88], [0.3, 1.0], [0.6, 1.1], [4.72, 1.12]],
    cowl: 0.48, roof: 1.16, roofEnd: 4.72, deck: 4.72, pillars: [1.98], glass: [0.86, 1.9], doors: [0.78, 1.95, 3.05],
    sill: 0.24, wheel: 0.315, lean: 0.13, lamps: 'tall', rim: 'steel', plain: true, panel: 1.98,
  },
};

/** Side-to-side shape: how much of the full width there is at each distance from the nose. */
function planCurve(u: number, length: number): number {
  const front = Math.min(1, u / 0.62);
  const back = Math.min(1, (length - u) / 0.45);
  return 1 - 0.2 * (1 - front) ** 2.4 - 0.13 * (1 - back) ** 2.4;
}

function wheels(m: Mesher, kind: KindName, radius: number, tread: number, rim: CarShape['rim'], detail: Detail, twin = false): void {
  const size = KINDS[kind];
  const sides = detail === 'near' ? 30 : detail === 'mid' ? 12 : detail === 'far' ? 8 : 6;
  const inner = radius * (rim === 'steel' ? 0.6 : 0.7);
  for (const [z, front] of [[-size.front, true], [size.rear, false]] as const) {
    for (const side of [-1, 1]) {
      const wide = twin && !front ? tread * 2 : tread;
      const outer = side * (size.width / 2 - 0.02);
      const [x0, x1] = side < 0 ? [outer, outer + wide] : [outer - wide, outer];
      const middle = (x0 + x1) / 2;
      m.roll(radius, z, true, front ? middle : 0);
      const dish = side * 0.035;
      const face: [number, number][] = [[outer - dish * 1.6, 0], [outer - dish * 1.6, inner * 0.24], [outer - dish, inner * 0.3], [outer - dish * 0.4, inner * 0.9], [outer - dish * 0.2, inner], [outer - dish * 0.4, inner * 1.02], [outer, radius * 0.9], [outer - side * 0.02, radius]];
      const back: [number, number][] = [[outer - side * wide, radius], [outer - side * wide, radius * 0.4]];
      const simple: [number, number][] = [[outer, 0], [outer, inner], [outer, radius], [outer - side * wide, radius]];
      if (detail === 'tiny') simple.pop();
      const outline = plain(detail) ? simple : [...face, ...back];
      if (side > 0) outline.reverse();
      const rings = outline.length - 1;
      m.lathe(radius, z, outline, sides, (ring, slice) => {
        const k = side < 0 ? ring : rings - 1 - ring;
        if (plain(detail)) return k < 1 ? ALLOY : TYRE;
        if (k >= 5) return TYRE;
        if (rim === 'steel') return k === 0 ? TRIM : k === 2 && slice % 4 === 0 ? HOLLOW : STEEL;
        if (rim === 'cover') return k === 2 && slice % 4 === 0 ? TRIM : ALLOY;
        // Gaps between the spokes show the dark behind.
        return k === 2 && slice % (sides >= 24 ? 6 : 3) > (sides >= 24 ? 1 : 0) ? HOLLOW : ALLOY;
      });
      m.roll();
    }
  }
}

function plate(m: Mesher, z: number, y: number, back: boolean, x = 0): void {
  const [w, h] = [0.26, 0.058];
  m.use(PLATE);
  if (back) m.quad([x - w, y - h, z], [x + w, y - h, z], [x + w, y + h, z], [x - w, y + h, z], PICTURE.rearPlate);
  else m.quad([x + w, y - h, z], [x - w, y - h, z], [x - w, y + h, z], [x + w, y + h, z], PICTURE.frontPlate);
}

/** Head and tail lamps. Distances are metres past the corner, then metres below the shoulder. */
function lamps(on: Finish, shape: CarShape, length: number, belt: (u: number) => number, near: boolean): void {
  const n = near ? 12 : 4;
  const ribs = near ? 0.004 : 0;
  const drop = shape.clad || shape.plain ? 1.3 : 1;
  const head = on.lamp(false, length, belt,
    [[-0.4, 0.085], [-0.37, 0.06], [-0.2, 0.04], [0, 0.03], [0.2, 0.045], [0.34, 0.085], [0.36, 0.1]],
    [[-0.4, 0.1], [-0.36, 0.125], [-0.2, 0.15 * drop], [0, 0.165 * drop], [0.12, 0.16 * drop], [0.28, 0.13], [0.36, 0.11]]);
  head.band(-0.4, 0.36, 0, 1, HOUSING, 0.004, near ? 20 : 7);
  head.band(-0.37, 0.32, 0.8, 0.93, HEADLAMP, 0.008, n);
  if (near) {
    head.band(-0.34, 0.06, 0.1, 0.7, LENS, 0.007, 18, 0.003);
    for (const p of [-0.27, -0.13]) head.disc(p, 0.42, 0.036 * drop, [CHROME, HOUSING, LENS, HEADLAMP]);
  } else head.band(-0.34, 0.02, 0.15, 0.68, LENS, 0.006, 3);
  head.band(0.09, 0.26, 0.2, 0.66, AMBER(1), 0.008, near ? 9 : 2, ribs);

  if (shape.lamps === 'wide') {
    const tail = on.lamp(true, length, belt,
      [[-0.42, 0.1], [-0.39, 0.07], [-0.2, 0.05], [0, 0.04], [0.16, 0.05], [0.27, 0.075], [0.29, 0.09]],
      [[-0.42, 0.115], [-0.38, 0.15], [-0.2, 0.19], [0, 0.215], [0.08, 0.21], [0.2, 0.16], [0.29, 0.1]]);
    tail.band(-0.42, 0.29, 0, 1, RED_LENS, 0.005, near ? 20 : 7);
    tail.band(-0.39, 0.25, 0.74, 0.9, TAIL, 0.01, n);
    tail.band(-0.34, 0.1, 0.4, 0.66, BRAKE, 0.009, near ? 22 : 4, ribs);
    tail.band(-0.15, 0.06, 0.12, 0.32, AMBER(1), 0.009, near ? 12 : 3, ribs);
    tail.band(-0.3, -0.17, 0.14, 0.32, LENS, 0.009, near ? 8 : 1, ribs);
  } else {
    const van = shape.panel !== undefined;
    const tail = van
      ? on.lamp(true, length, belt, [[-0.1, 0.05], [-0.085, 0.025], [0, 0.015], [0.085, 0.025], [0.1, 0.05]], [[-0.1, 0.41], [-0.085, 0.44], [0, 0.45], [0.085, 0.44], [0.1, 0.41]])
      : on.lamp(true, length, belt, [[-0.2, 0.07], [-0.18, 0.045], [0, 0.025], [0.13, 0.035], [0.16, 0.06]], [[-0.2, 0.18], [-0.17, 0.24], [-0.11, 0.36], [-0.08, 0.38], [0.05, 0.38], [0.1, 0.35], [0.16, 0.2]]);
    const [a, b] = van ? [-0.08, 0.08] : [-0.09, 0.09];
    tail.band(van ? -0.1 : -0.2, van ? 0.1 : 0.16, 0, 1, RED_LENS, 0.005, near ? 12 : 4);
    if (!van) tail.band(-0.18, 0.13, 0.82, 0.94, TAIL, 0.01, n);
    else tail.band(a, b, 0.72, 0.96, TAIL, 0.01, near ? 8 : 2, ribs);
    tail.band(a, b, 0.54, van ? 0.69 : 0.77, BRAKE, 0.009, near ? 8 : 2, ribs);
    tail.band(a, b, 0.31, 0.5, AMBER(1), 0.009, near ? 8 : 2, ribs);
    tail.band(a, b, 0.12, 0.27, LENS, 0.009, near ? 8 : 2, ribs);
  }
}

interface Frame {
  length: number; half: number; axles: readonly number[]; arch: number;
  belt: (u: number) => number; bottom: (u: number) => number; top: (u: number) => number;
  /** The tail's lower edge, its height up to the shoulder, and the middle of the number plate. */
  low: number; tall: number; plateY: number;
}

/** What shows from a metre or two away: gaps between panels, handles, window seals, the number plate's recess. */
function panels(m: Mesher, on: Finish, skin: Skin, shape: CarShape, at: Frame): void {
  const { length, half, axles, arch, belt, bottom, top, low, tall, plateY } = at;
  const gap = 0.008;
  const foot = shape.sill + 0.13;
  const [first, last] = [shape.doors[0]!, shape.doors[shape.doors.length - 1]!];
  const [fore, aft] = axles as [number, number];
  const ring = arch + 0.045;
  /** A door's edge drops from the window and follows the wheel arch where that is in the way. */
  const edge = (u: number): [number, number][] => {
    const line: [number, number][] = [[u, belt(u) - 0.002]];
    const over = shape.wheel + Math.sqrt(Math.max(0, ring * ring - (u - aft) ** 2));
    if (Math.abs(u - aft) >= ring || over < foot) return [...line, [u, foot]];
    const start = Math.atan2(over - shape.wheel, aft - u);
    const end = Math.asin(Math.max(-1, Math.min(1, (foot - shape.wheel) / ring)));
    for (let i = 0; i <= 8; i++) {
      const a = start + ((end - start) * i) / 8;
      line.push([aft - Math.cos(a) * ring, shape.wheel + Math.sin(a) * ring]);
    }
    return line;
  };
  for (const u of shape.doors) on.flank(edge(u), gap, SEAM);
  const heel = edge(last)[edge(last).length - 1]![0];
  on.flank([[first, foot], [heel, foot]], gap, SEAM);
  // Window seals, and a rubbing strip low on the doors.
  const [g0, g1] = [shape.glass[0], shape.panel ?? shape.glass[1]];
  on.flank(Array.from({ length: 9 }, (_, i) => { const u = g0 + ((g1 - g0) * i) / 8; return [u, belt(u) + 0.006] as const; }), 0.018, shape.panel || shape.clad ? BLACK : CHROME, 0.004);
  on.flank([[first + 0.05, foot + 0.05], [heel - 0.05, foot + 0.05]], 0.028, shape.clad ? TRIM : STRIP, 0.006);

  // Handles stand on two feet in front of a dark cup.
  shape.doors.slice(1).forEach((u) => {
    const hu = u - 0.2;
    const hy = belt(hu) - 0.12;
    on.flank([[hu - 0.075, hy - 0.004], [hu + 0.05, hy - 0.004]], 0.05, SEAM, 0.003);
    for (const side of [-1, 1]) {
      const points = [[-0.1, 0.004], [-0.09, 0.022], [-0.03, 0.032], [0.04, 0.032], [0.09, 0.022], [0.1, 0.004]].map(([d, lift]): V3 => {
        const [x, y, z] = skin.side(hu + d!, hy, lift!);
        return [x * side, y, z];
      });
      m.use(PAINT).tube(points, 0.0125, 6);
    }
  });

  // The fuel flap, and the bumpers' upper edges as far as the arches.
  const fu = Math.min(aft + 0.12, length - 0.62);
  const fy = belt(fu) - 0.15;
  const r = 0.075;
  on.flank(Array.from({ length: 21 }, (_, i) => {
    const a = (i / 20) * Math.PI * 2;
    const k = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.6;
    return [fu + Math.cos(a) * r * k, fy + Math.sin(a) * r * k] as const;
  }), 0.006, SEAM);
  const shelf = low + tall * (shape.panel ? 0.2 : 0.32);
  const nose = bottom(0) + (belt(0) - bottom(0)) * 0.5;
  const reach = (y: number): number => Math.sqrt(Math.max(0, ring * ring - (y - shape.wheel) ** 2));
  if (!shape.panel) {
    on.flank([[aft + reach(shelf + 0.05), shelf + 0.05], [length - 0.16, shelf + 0.01], ...[...BEND, 0].sort((a, b) => b - a).map((d) => [length - d, shelf] as const)], gap, SEAM);
    on.end(true, [[-skin.edge(true, shelf), shelf], [skin.edge(true, shelf), shelf]], gap, SEAM);
  }
  on.flank([[0.3, belt(0.3) - (shape.clad || shape.plain ? 0.17 : 0.14)], [fore - reach(nose + 0.06), nose + 0.06]], gap, SEAM);

  // The boot lid, or a van's two doors with their hinges.
  if (shape.panel) {
    on.end(true, [[0, 0.56], [0, top(length) - 0.05]], 0.012, SEAM);
    const x = skin.edge(true, 0.9) - 0.115;
    on.end(true, [[x, 0.57], [x, 1.78]], gap, SEAM, true);
    for (const y of [0.68, 1.5]) on.patch(true, x - 0.05, x + 0.03, y, y + 0.05, TRIM, 0.012, true);
    on.patch(true, 0.05, 0.2, 0.94, 0.985, BLACK, 0.012);
    on.patch(true, -0.72, 0.72, 0.5, 0.545, BLACK, 0.02);
  } else {
    const x = skin.edge(true, shelf) - (shape.lamps === 'wide' ? 0.22 : 0.2);
    on.end(true, [[x, shelf], [x + 0.01, belt(length) - (shape.lamps === 'wide' ? 0.19 : 0.1)]], gap, SEAM, true);
    // A bright bar over the plate, with lamps under it.
    on.patch(true, -0.34, 0.34, plateY + 0.088, plateY + 0.112, CHROME, 0.014);
    on.patch(true, -0.33, 0.33, plateY + 0.078, plateY + 0.088, HOUSING, 0.01);
  }
  on.patch(true, -0.31, 0.31, plateY - 0.08, plateY + 0.08, HOUSING, 0.004);
  on.patch(true, half * 0.5, half * 0.5 + 0.17, low + 0.05, low + 0.085, RED_LENS, 0.006, true);

  // Bonnet, windscreen seals and the joints along the roof.
  const bonnet = skin.edge(false, belt(0)) - 0.1;
  on.top([[0.2, bonnet], [shape.cowl - 0.02, bonnet + 0.04]], gap, SEAM);
  if (!shape.panel) {
    on.top([[shape.roof, -half * 0.5], [shape.roof, half * 0.5]], 0.03, BLACK, false);
    on.top([[shape.roof + 0.03, half * 0.52], [shape.roofEnd - 0.03, half * 0.52]], 0.014, TRIM);
    // Aerial.
    const u = shape.roofEnd - 0.16;
    const y = top(u);
const z = u - length / 2;
    m.use(BLACK);
    for (const w of [-1, 1]) {
      const fin: V3[] = [[w * 0.02, y - 0.01, z - 0.1], [w * 0.02, y - 0.02, z + 0.06], [w * 0.004, y + 0.05, z + 0.055], [w * 0.004, y + 0.045, z + 0.02]];
      if (w > 0) fin.reverse();
      m.quad(fin[0]!, fin[1]!, fin[2]!, fin[3]!);
    }
    m.quad([-0.02, y - 0.02, z + 0.06], [0.02, y - 0.02, z + 0.06], [0.004, y + 0.05, z + 0.055], [-0.004, y + 0.05, z + 0.055]);
  }
}

function car(kind: KindName, detail: Detail): BufferGeometry {
  const shape = SHAPES[kind]!;
  const { length, width, front, rear } = KINDS[kind];
  const half = width / 2;
  const m = new Mesher();
  const near = detail === 'near';
  const axles = [length / 2 - front, length / 2 + rear];
  const arch = shape.wheel + 0.055;
  const top = eased(shape.top, 0.07);
  const belt = eased(shape.belt, 0.1);

  // Where to cut the skin: at every edge that has to be sharp, and evenly in between.
  const marks = new Set<number>([0, ...(plain(detail) ? [0.2] : [...BEND, 0.1, 0.22, 0.3, 0.42]), ...(plain(detail) ? [length - 0.2] : [...BEND.map((d) => length - d), length - 0.12, length - 0.3]), length, shape.cowl, shape.roof, shape.roofEnd, shape.deck, ...shape.glass]);
  if (detail !== 'tiny') for (const p of shape.pillars) marks.add(p - 0.045).add(p + 0.045);
  const archSteps = near ? 12 : detail === 'mid' ? 4 : 0;
  for (const a of axles) {
    for (let i = 0; i <= archSteps; i++) marks.add(a - Math.cos((i / Math.max(1, archSteps)) * Math.PI) * arch);
    if (archSteps) marks.add(a - arch - 0.004).add(a + arch + 0.004);
  }
  const gap = near ? 0.2 : detail === 'mid' ? 0.6 : detail === 'far' ? 1.4 : length;
  for (let u = gap; u < length; u += gap) marks.add(u);
  const cuts: number[] = [];
  for (const u of [...marks].sort((a, b) => a - b)) {
    if (u < 0 || u > length) continue;
    const close = cuts.length && u - cuts[cuts.length - 1]! < (near ? 0.003 : 0.02);
    if (!close) cuts.push(u);
  }

  /** The corners themselves are rounded, seen from above. */
  const round = (d: number): number => (plain(detail) || d >= BEND[3] ? 0 : BEND[3] - Math.sqrt(BEND[3] ** 2 - (BEND[3] - d) ** 2));
  const widthAt = (u: number): number => half * planCurve(u, length) - round(u) - round(length - u);
  /** Half the width of the lower body at a height. */
  const flank = (u: number, y: number): number => {
    const t = Math.max(0, Math.min(1, (y - shape.sill) / Math.max(0.1, belt(u) - shape.sill)));
    // Fullest a little below the middle, with a crease under the windows.
    const bulge = t < 0.45 ? 0.055 * ((0.45 - t) / 0.45) ** 2 : t < 0.8 ? 0.012 * ((t - 0.45) / 0.35) : 0.012 + 0.04 * ((t - 0.8) / 0.2) ** 1.5;
    return widthAt(u) - bulge;
  };
  const bottom = (u: number): number => {
    let y = shape.sill;
    if (u < 0.5) y += (0.5 - u) * 0.12;
    if (u > length - 0.5) y += (u - length + 0.5) * 0.2;
    if (archSteps) for (const a of axles) if (Math.abs(u - a) < arch) y = Math.max(y, shape.wheel + Math.sqrt(arch * arch - (u - a) ** 2));
    return y;
  };
  /** Seen from above, the nose and tail bow outwards in the middle. */
  const bow = (u: number, x: number): number => {
    const across = 1 - Math.min(1, Math.abs(x) / half) ** 2;
    if (u < 0.7) return -0.13 * across * (1 - u / 0.7) ** 2;
    if (u > length - 0.5) return 0.07 * across * (1 - (length - u) / 0.5) ** 2;
    return 0;
  };
  const ring = (u: number): V3[] => {
    const z = u - length / 2;
    const b = belt(u);
    const y0 = bottom(u);
    const t = Math.max(top(u), b + 0.012);
    const rise = t - b;
    const cabin = Math.min(1, rise / 0.25);
    const lean = (y: number): number => widthAt(u) - 0.052 - 0.02 * cabin - (y - b) * shape.lean;
    const side: V3[] = [0, 0.16, 0.42, 0.7, 0.86, 1].map((f): V3 => {
      const y = y0 + (b - y0) * f;
      return [flank(u, y), y, z];
    });
    const g0 = b + Math.min(0.02, rise * 0.1);
    const g1 = b + rise * (0.1 + 0.72 * cabin);
    const edge = b + rise * (0.45 + 0.45 * cabin);
    side.push([lean(g0), g0, z], [lean(g1), g1, z], [lean(edge) - 0.015 * cabin, edge, z]);
    const rim = lean(edge) - 0.05 * cabin;
    side.push([rim * 0.88, t - 0.028 * (1 - cabin * 0.4), z], [rim * 0.5, t - 0.006, z], [0, t, z]);
    return kept.map((k): V3 => {
      const [x, y] = side[k]!;
      // The bow fades out up the windscreen side, where the skin is already set back.
      return [x, y, z + bow(u, x)];
    });
  };

  // Far away, half the points round the body will do.
  const kept = detail === 'tiny' ? [0, 5, 6, 8, 9, 11] : plain(detail) ? [0, 3, 5, 6, 7, 8, 9, 11] : Array.from({ length: 12 }, (_, k) => k);
  const rows = cuts.map((u) => {
    const right = ring(u);
    const left = right.map(([x, y, z]): V3 => [-x, y, z]);
    return [...left, ...right.slice(0, -1).reverse()];
  });
  const cols = rows[0]!.length;
  const last = cols - 2;
  const lampTop = (u: number): boolean => u > length - 0.3;
  m.skin(rows, (i, j) => {
    const u = (cuts[i]! + cuts[i + 1]!) / 2;
    const side = j <= last / 2 ? -1 : 1;
    const k = kept[Math.min(j, last - j)]!;
    if (k === 0 && detail !== 'tiny' && (!plain(detail) || shape.clad || shape.plain)) return TRIM;
    if (archSteps && (shape.clad || false) && k <= 1 && axles.some((a) => Math.abs(u - a) < arch + 0.02)) return TRIM;
    if (k <= 1 && detail !== 'tiny' && shape.plain && (u < 0.42 || u > length - 0.3)) return TRIM;
    if (plain(detail) && (k === 3 || k === 4)) {
      if (u < 0.42 && u > 0.03) return u < 0.22 || k === 4 ? LENS : u < 0.3 ? AMBER(side) : PAINT;
      if (shape.lamps === 'wide' && lampTop(u)) return k === 4 ? TAIL : u > length - 0.12 ? BRAKE : AMBER(side);
    }
    if (plain(detail) && shape.lamps === 'tall' && u > length - 0.12 && (k === 3 || k === 4)) return TAIL;
    if (k === 6 && u > shape.glass[0] && u < shape.glass[1] && !(shape.panel && u > shape.panel)) {
      return shape.pillars.some((p) => Math.abs(u - p) < 0.046) ? BLACK : GLASS;
    }
    if (k >= 8) {
      if (u > shape.cowl && u < shape.roof) return GLASS;
      if (u > shape.roofEnd && u < shape.deck && !(shape.panel && u < length - 0.1)) return GLASS;
    }
    return PAINT;
  });

  // Nose and tail share the skin's outline, so there is no gap at the bonnet.
  const bend = Math.max(1, kept.indexOf(5));
  const face = (row: V3[], u: number, pen: (x: number, y: number) => Pen): void => {
    const back = u > 0;
    const side = row.slice(cols >> 1).reverse();
    const levels = near ? 11 : detail === 'tiny' ? 4 : 6;
    const across = near ? 14 : detail === 'tiny' ? 4 : 6;
    const low = side[0]![1];
    const reach = (y: number): number => {
      for (let i = 1; i < side.length; i++) {
        const [a, b] = [side[i - 1]!, side[i]!];
        if (y <= b[1] + 1e-6) return a[0] + ((b[0] - a[0]) * (y - a[1])) / Math.max(1e-6, b[1] - a[1]);
      }
      return side[bend]![0];
    };
    const shoulder = side[bend]!;
    const tall = side[side.length - 1]![1] - shoulder[1] > 0.2;
    const from = tall ? side.length - 4 : bend;
    const lid = (s: number): number => {
      const x = s * side[from]![0];
      for (let i = from + 1; i < side.length; i++) {
        const [a, b] = [side[i - 1]!, side[i]!];
        if (x >= b[0]) return a[1] + ((b[1] - a[1]) * (a[0] - x)) / Math.max(1e-6, a[0] - b[0]);
      }
      return side[side.length - 1]![1];
    };
    // Cut wherever the outline bends, so that the face meets it all the way over.
    const bends = plain(detail) ? [] : side.slice(from + 1, -1).map((p) => p[0] / side[from]![0]);
    const crown = side[from]![1];
    const heights = plain(detail) ? null : [...new Set([...side.slice(0, from + 1).map((p) => p[1]), ...Array.from({ length: levels }, (_, j) => low + ((crown - low) * j) / levels)])].sort((a, b) => a - b).filter((y, i, all) => !i || y - all[i - 1]! > 1e-4);
    const shares = [...Array.from({ length: across + 1 }, (_, i) => (i / across) * 2 - 1), ...bends, ...bends.map((v) => -v)].sort((a, b) => a - b);
    const grid = shares.map((s) => {
      const high = lid(Math.abs(s));
      const column = heights ? [...heights, high] : Array.from({ length: levels + 1 }, (_, j) => low + (high - low) * (j / levels));
      return column.map((y): V3 => {
        const x = (back ? s : -s) * reach(Math.min(y, crown));
        return [x, y, u - length / 2 + bow(u, x)];
      });
    });
    m.skin(grid, (i, j) => {
      const [a, b] = [grid[i]![j]!, grid[i + 1]![j + 1]!];
      return pen((a[0] + b[0]) / 2 / half, tall ? (a[1] + b[1]) / 2 : heights ? ((a[1] + b[1]) / 2 - low) / (crown - low) : (j + 0.5) / levels);
    }, 0.6);
  };
  face(rows[0]!, 0, (x, y) => {
    const at = Math.abs(x);
    if (y < 0.2) return TRIM;
    if (plain(detail) && at > 0.5 && y > 0.62 && y < 0.92) return y > 0.8 ? HEADLAMP : LENS;
    if (plain(detail) && at > 0.56 && y > 0.3 && y < 0.5) return HOLLOW;
    if (plain(detail) && at < 0.42 && y > 0.58 && y < 0.9) return HOLLOW;
    if (plain(detail) && at < 0.5 && y < 0.36) return HOLLOW;
    return shape.plain && y < 0.6 ? TRIM : PAINT;
  });
  face(rows[rows.length - 1]!, length, (x, y) => {
    const at = Math.abs(x);
    if (shape.panel) {
      // A van's doors: y is the height itself.
      if (y > 1.2 && y < 1.7 && at < 0.74) return GLASS;
      if (plain(detail) && y > 0.86 && y < 1.3 && at > 0.8) return y > 1.12 ? TAIL : y > 0.99 ? AMBER(x) : LENS;
      return y < 0.55 ? TRIM : PAINT;
    }
    if (y < 0.2) return TRIM;
    if (!plain(detail)) return PAINT;
    if (shape.lamps === 'wide' && y > 0.63 && y < 0.92 && at > 0.42) return y > 0.8 ? TAIL : BRAKE;
    if (shape.lamps === 'tall' && y > 0.45 && at > (detail === 'tiny' ? 0.5 : 0.68)) return y > 0.72 ? TAIL : y > 0.6 ? AMBER(x) : LENS;
    return PAINT;
  });

  const skin = skinOf(cuts, rows.map((row) => row.slice(cols >> 1).reverse()), length, bow);
  const finish = new Finish(m, skin);
  if (!plain(detail)) lamps(finish, shape, length, belt, near);

  // Underneath, and inside the wheel arches.
  m.use(HOLLOW).quad([-half + 0.12, shape.sill + 0.03, length / 2 - 0.1], [-half + 0.12, shape.sill + 0.03, -length / 2 + 0.1], [half - 0.12, shape.sill + 0.03, -length / 2 + 0.1], [half - 0.12, shape.sill + 0.03, length / 2 - 0.1]);
  if (archSteps) {
    for (const a of axles) {
      for (const side of [-1, 1]) {
        const strip = Array.from({ length: archSteps + 1 }, (_, i) => {
          const u = a - Math.cos((i / archSteps) * Math.PI) * arch * 0.999;
          const y = bottom(u);
          const x = side * flank(u, y);
          const inner = side * (half - 0.36);
          const z = u - length / 2;
          return side < 0 ? [[inner, y, z], [x, y, z]] as V3[] : [[x, y, z], [inner, y, z]] as V3[];
        });
        m.skin(strip, () => HOLLOW, -2);
        const wall = Array.from({ length: archSteps + 1 }, (_, i): V3[] => {
          const u = a - Math.cos((i / archSteps) * Math.PI) * arch;
          const x = side * (half - 0.35);
          return [[x, shape.sill, u - length / 2], [x, bottom(u), u - length / 2]];
        });
        m.skin(side < 0 ? wall : [...wall].reverse(), () => HOLLOW);
      }
    }
  }
  wheels(m, kind, shape.wheel, 0.21, shape.rim, detail);

  const nose = -length / 2 - 0.142;
  const stern = length / 2 + 0.082;
  const noseTall = belt(0) - bottom(0);
  const sternLow = bottom(length);
  const sternTall = belt(length) - sternLow;
  const plateY = kind === 'van' ? 0.72 : shape.lamps === 'tall' ? sternLow + sternTall * 0.42 : sternLow + sternTall * 0.5;
  if (!plain(detail)) {
    plate(m, nose - 0.004, bottom(0) + noseTall * 0.46, false);
    plate(m, stern, plateY, true);
    // Grille between the lamps, a wide intake below it, and a fog lamp in each corner.
    const gw = skin.edge(false, belt(0) - 0.1) - 0.43;
    const [low, tall] = [bottom(0), noseTall];
    finish.patch(false, -gw, gw, low + tall * 0.62, low + tall * 0.92, HOLLOW, 0.004);
    if (near) for (let i = 0; i < 4; i++) finish.patch(false, -gw, gw, low + tall * (0.65 + i * 0.075), low + tall * (0.68 + i * 0.075), i === 3 ? CHROME : STEEL, 0.012);
    finish.patch(false, -half * 0.56, half * 0.56, low + tall * 0.05, low + tall * 0.24, HOLLOW, 0.004);
    finish.patch(false, -half * 0.56, half * 0.56, low + tall * 0.13, low + tall * 0.16, TRIM, 0.01);
    const fog = skin.edge(false, low + tall * 0.25) - 0.12;
    finish.patch(false, fog - 0.09, fog + 0.05, low + tall * 0.13, low + tall * 0.33, HOUSING, 0.004, true);
    finish.patch(false, fog - 0.06, fog + 0.02, low + tall * 0.19, low + tall * 0.28, LENS, 0.009, true);
    // High brake lamp.
    m.use(BRAKE);
    const uh = shape.panel ? length - 0.07 : shape.roofEnd;
    const yh = top(uh) - (shape.panel ? 0 : 0.02);
    m.box(-0.16, yh, uh - length / 2 + 0.01, 0.16, yh + 0.025, uh - length / 2 + 0.045);
    // Mirrors.
    const mu = shape.glass[0] + 0.16;
    for (const side of [-1, 1]) {
      const y = belt(mu) + 0.1;
      const x = side * (flank(mu, belt(mu)) + 0.01);
      m.use(BLACK).box(Math.min(x - side * 0.05, x + side * 0.06), y - 0.05, mu - length / 2 - 0.015, Math.max(x - side * 0.05, x + side * 0.06), y - 0.01, mu - length / 2 + 0.03);
      // A rounded shell, open to the back, with the glass set into it.
      const c: V3 = [x + side * 0.115, y + 0.008, mu - length / 2];
      const shell = ([[0.05, 0.9], [0.045, 1], [0, 1], [-0.045, 0.82], [-0.07, 0.4], [-0.072, 0]] as const).slice(near ? 0 : 1).map(([dz, k]) => Array.from({ length: near ? 14 : 8 }, (_, i): V3 => {
        const a = (i / (near ? 14 : 8)) * Math.PI * 2 + (near ? 0 : Math.PI / 8);
        const soft = (v: number): number => Math.sign(v) * Math.abs(v) ** 0.6;
        return [c[0] + soft(Math.cos(a)) * 0.085 * k, c[1] + soft(Math.sin(a)) * 0.068 * k, c[2] + dz];
      }));
      m.skin(shell, () => PAINT, 0.5, true);
      const glass = shell[0]!;
      m.skin([glass, glass.map((): V3 => [c[0], c[1], c[2] + 0.05])].reverse(), () => LENS, 0.5, true);
    }
  }
  if (near) {
    panels(m, finish, skin, shape, { length, half, axles, arch, belt, bottom, top, low: sternLow, tall: sternTall, plateY });
    // Bonnet edge, wipers and grille bars.
    const w = widthAt(shape.cowl) - 0.12;
    for (const x of [-0.05, 0.42]) {
      const [u0, u1] = [shape.cowl + 0.06, shape.cowl + 0.12];
      m.use(BLACK).tube([[x, top(u0) + 0.016, u0 - length / 2], [x - 0.5, top(u1) + 0.012, u1 - length / 2]], 0.007, 4);
    }
    m.use(TRIM).box(-w, top(shape.cowl) - 0.03, shape.cowl - length / 2 - 0.05, w, top(shape.cowl) - 0.008, shape.cowl - length / 2 + 0.03);
    m.use(STEEL).tube([[-half * 0.55, sternLow + 0.0, stern - 0.2], [-half * 0.55, sternLow + 0.0, stern - 0.02]], 0.028, 8);
    if (shape.clad) {
      for (const x of [-half * 0.66, half * 0.66]) m.use(TRIM).box(x - 0.018, top(shape.roof) + 0.03, shape.roof - length / 2 + 0.2, x + 0.018, top(shape.roof) + 0.06, shape.roofEnd - length / 2 - 0.2, 0.6);
    }
  }
  if (kind === 'taxi') {
    const u = 2.05;
    const y = top(u);
    const z = u - length / 2;
    m.use({ color: '#e8e8e2', rough: 0.4 }).box(-0.3, y - 0.01, z - 0.07, 0.3, y + 0.03, z + 0.07, 0.4);
    const pen: Pen = { color: '#ffffff', rough: 0.35, light: LIGHT.free };
    m.use(pen);
    const [h0, h1] = [y + 0.03, y + 0.16];
    m.quad([0.28, h0, z - 0.055], [-0.28, h0, z - 0.055], [-0.28, h1, z - 0.04], [0.28, h1, z - 0.04], PICTURE.sign);
    m.quad([-0.28, h0, z + 0.055], [0.28, h0, z + 0.055], [0.28, h1, z + 0.04], [-0.28, h1, z + 0.04], PICTURE.sign);
    m.use({ color: '#e8e8e2', rough: 0.4 });
    m.quad([-0.28, h0, z - 0.055], [-0.28, h0, z + 0.055], [-0.28, h1, z + 0.04], [-0.28, h1, z - 0.04]);
    m.quad([0.28, h0, z + 0.055], [0.28, h0, z - 0.055], [0.28, h1, z - 0.04], [0.28, h1, z + 0.04]);
    m.quad([-0.28, h1, z + 0.04], [0.28, h1, z + 0.04], [0.28, h1, z - 0.04], [-0.28, h1, z - 0.04]);
  }
  return m.build();
}

export const carParts = { car, wheels, plate, PAINT, GLASS, BLACK, TRIM, SEAM, TYRE, STEEL, HOLLOW, HOUSING, RED_LENS, HEADLAMP, LENS, TAIL, BRAKE, AMBER, PLATE, ALLOY, CHROME };
