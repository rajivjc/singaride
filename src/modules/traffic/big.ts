import type { BufferGeometry } from 'three';
import { KINDS } from './catalogue.ts';
import { carParts, plain, type Detail } from './cars.ts';
import { Mesher, PICTURE, type Pen, type V3 } from './mesher.ts';

const { wheels, plate, PAINT, GLASS, BLACK, TRIM, SEAM, TYRE, STEEL, HOLLOW, HOUSING, RED_LENS, LENS, CHROME, HEADLAMP, TAIL, BRAKE, AMBER, ALLOY } = carParts;
const PANEL: Pen = { ...PAINT, rough: 0.22, metal: 0.08 };
const BOARD: Pen = { color: '#ffffff', rough: 0.3 };

/** A round lamp in a bright ring, on a face that looks forwards or back. */
function round(m: Mesher, x: number, y: number, z: number, back: boolean, r: number, pen: Pen): void {
  const out = back ? 1 : -1;
  const rings = ([[1.12, 0], [1.12, 0.014], [1, 0.016], [0.96, 0.006], [0.55, 0.012], [0, 0.015]] as const).map(([k, h]) =>
    Array.from({ length: 16 }, (_, i): V3 => [x + Math.cos((i / 16) * Math.PI * 2) * r * k * out, y - Math.sin((i / 16) * Math.PI * 2) * r * k, z + h * out]));
  m.skin(rings, (i) => (i < 2 ? CHROME : i === 2 ? HOUSING : pen), 0.6, true);
}

interface Band { top: number; is: 'skirt' | 'body' | 'window' | 'roof' }

interface BusShape {
  height: number;
  bands: Band[];
  /** Doors on the kerb side: from, to. */
  doors: readonly (readonly [number, number])[];
  /** Where the number and place are shown, on the front. */
  board: readonly [number, number];
  /** Windscreens, bottom and top. */
  screens: readonly (readonly [number, number])[];
  /** Windows on the back. */
  back: readonly (readonly [number, number])[];
}

const SINGLE: BusShape = {
  height: 3.0,
  bands: [
    { top: 0.62, is: 'skirt' }, { top: 0.95, is: 'body' }, { top: 1.2, is: 'body' }, { top: 2.5, is: 'window' }, { top: 2.72, is: 'body' },
    { top: 2.86, is: 'roof' },
  ],
  doors: [[0.42, 1.62], [5.1, 6.4]], board: [2.5, 2.76], screens: [[1.0, 2.44]], back: [[1.62, 2.44]],
};
const DOUBLE: BusShape = {
  height: 4.38,
  bands: [
    { top: 0.62, is: 'skirt' }, { top: 0.95, is: 'body' }, { top: 1.2, is: 'body' }, { top: 2.12, is: 'window' }, { top: 2.62, is: 'body' },
    { top: 2.76, is: 'body' }, { top: 3.86, is: 'window' }, { top: 4.08, is: 'body' }, { top: 4.24, is: 'roof' },
  ],
  doors: [[0.42, 1.62], [5.1, 6.4]], board: [2.24, 2.5], screens: [[1.0, 2.18], [2.72, 3.9]], back: [[2.8, 3.8]],
};
const SILL = 0.32;

export function bus(kind: 'bus' | 'decker', detail: Detail): BufferGeometry {
  const shape = kind === 'bus' ? SINGLE : DOUBLE;
  const { length, width, front, rear } = KINDS[kind];
  const half = width / 2;
  const near = detail === 'near';
  const m = new Mesher();
  const tyre = 0.48;
  const axles = [length / 2 - front, length / 2 + rear];
  const arch = tyre + 0.08;
  const doors = shape.doors;

  const marks = new Set<number>([0, 0.02, 0.07, 0.15, 0.27, length - 0.18, length - 0.08, length - 0.02, length, length - 1.1]);
  for (const [a, b] of doors) marks.add(a).add(b).add((a + b) / 2 - 0.02).add((a + b) / 2 + 0.02).add(a + 0.05).add(b - 0.05);
  const steps = near ? 10 : detail === 'mid' ? 4 : 0;
  for (const a of axles) if (steps) for (let i = 0; i <= steps; i++) marks.add(a - Math.cos((i / steps) * Math.PI) * arch);
  if (steps) for (const a of axles) marks.add(a - arch - 0.004).add(a + arch + 0.004);
  const pillars = [1.9, 3.4, 4.85, 6.6, 8.05, 9.5, 10.75];
  if (!plain(detail)) for (const p of pillars) marks.add(p - 0.035).add(p + 0.035);
  const cuts: number[] = [];
  for (const u of [...marks].sort((a, b) => a - b)) if (!cuts.length || u - cuts[cuts.length - 1]! > 0.003) cuts.push(u);

  const corner = (d: number, r: number): number => (d >= r ? 0 : r - Math.sqrt(r * r - (r - d) ** 2));
  const widthAt = (u: number): number => half - corner(u, 0.27) - corner(length - u, 0.18) * 0.7;
  const bottom = (u: number): number => {
    let y = SILL;
    if (steps) for (const a of axles) if (Math.abs(u - a) < arch) y = Math.max(y, tyre + Math.sqrt(Math.max(0, arch * arch - (u - a) ** 2)));
    return y;
  };
  const wall = shape.bands[shape.bands.length - 1]!.top;
  const rows = cuts.map((u) => {
    const w = widthAt(u);
    const y0 = bottom(u);
    const lean = (y: number): number => (u < 0.27 && y > 1 ? ((y - 1) * 0.055 * (0.27 - u)) / 0.27 : 0);
    const side: V3[] = [[w - 0.02, y0, u - length / 2]];
    for (const { top } of shape.bands) {
      const y = Math.max(top, y0 + (side.length * 0.001));
      side.push([w - Math.max(0, y - 1.2) * 0.012 - (top === wall ? 0.05 : 0), y, u - length / 2 + lean(y)]);
    }
    const z = u - length / 2 + lean(shape.height);
    side.push([w - 0.2, shape.height - 0.04, z], [w * 0.5, shape.height - 0.005, z], [0, shape.height, z]);
    return [...side.map(([x, y, q]): V3 => [-x, y, q]), ...side.slice(0, -1).reverse()];
  });
  const cols = rows[0]!.length;
  m.skin(rows, (i, j) => {
    const u = (cuts[i]! + cuts[i + 1]!) / 2;
    const left = j <= (cols - 2) / 2;
    const k = Math.min(j, cols - 2 - j);
    const band = shape.bands[k];
    if (!band || band.is === 'roof') return PANEL;
    if (left && k <= 3) {
      for (const [a, b] of doors) {
        if (u < a || u > b) continue;
        const frame = u < a + 0.05 || u > b - 0.05 || Math.abs(u - (a + b) / 2) < 0.021;
        return frame ? BLACK : k === 0 ? TRIM : GLASS;
      }
    }
    if (band.is === 'window') {
      if (u > length - 1.1) return k > 4 ? (u > length - 0.2 ? PANEL : GLASS) : kind === 'decker' ? PANEL : u > length - 0.2 ? PANEL : BLACK;
      return pillars.some((p) => Math.abs(u - p) < 0.036) ? BLACK : GLASS;
    }
    if (band.is === 'skirt') return u < 0.2 ? TRIM : PANEL;
    return PANEL;
  }, 0.8);

  // Front and back. The rows follow the outline, so there is no gap at the corners.
  const face = (row: V3[], back: boolean, pen: (x: number, y: number) => Pen): void => {
    const side = row.slice(cols >> 1).reverse();
    const cutsY = [...new Set([SILL, 0.5, 0.74, 0.98, 1.0, ...shape.screens.flat(), ...shape.back.flat(), ...shape.board, wall, shape.height - 0.04, shape.height - 0.005])].sort((a, b) => a - b);
    const reach = (y: number): V3 => {
      for (let i = 1; i < side.length; i++) {
        const [a, b] = [side[i - 1]!, side[i]!];
        if (y <= b[1] + 1e-6) {
          const t = (y - a[1]) / Math.max(1e-6, b[1] - a[1]);
          return [a[0] + (b[0] - a[0]) * t, y, a[2] + (b[2] - a[2]) * t];
        }
      }
      return side[side.length - 1]!;
    };
    const xs = [-1, -0.88, -0.62, -0.2, 0.2, 0.62, 0.88, 1];
    const grid = xs.map((s) => cutsY.map((y): V3 => {
      const [x, , z] = reach(y);
      return [(back ? s : -s) * x, y, z];
    }));
    m.skin(grid, (i, j) => pen(((xs[i]! + xs[i + 1]!) / 2) * (back ? 1 : -1), (cutsY[j]! + cutsY[j + 1]!) / 2));
  };
  const within = (list: readonly (readonly [number, number])[], y: number): boolean => list.some(([a, b]) => y > a && y < b);
  face(rows[0]!, false, (x, y) => {
    if (within(shape.screens, y)) return GLASS;
    if (y > shape.board[0] - 0.08 && y < shape.board[1] + 0.02) return BLACK;
    if (!near && y > 0.5 && y < 0.74 && Math.abs(x) > 0.62) return Math.abs(x) > 0.88 ? AMBER(x) : HEADLAMP;
    if (y < 0.5) return TRIM;
    return PANEL;
  });
  face(rows[rows.length - 1]!, true, (x, y) => {
    if (within(shape.back, y) && Math.abs(x) < 0.88) return GLASS;
    if (!near && y > 0.98 && y < 1.62 && Math.abs(x) > 0.88) return y > 1.3 ? TAIL : AMBER(x);
    if (!near && y > 0.74 && y < 1.0 && Math.abs(x) > 0.88) return BRAKE;
    if (y > 0.5 && y < 1.0 && Math.abs(x) < 0.62) return TRIM;
    if (y < 0.5) return TRIM;
    return PANEL;
  });
  m.use(HOLLOW).quad([-half + 0.15, SILL + 0.02, length / 2 - 0.1], [-half + 0.15, SILL + 0.02, -length / 2 + 0.3], [half - 0.15, SILL + 0.02, -length / 2 + 0.3], [half - 0.15, SILL + 0.02, length / 2 - 0.1]);
  if (steps) {
    for (const a of axles) {
      for (const side of [-1, 1]) {
        const arcs = Array.from({ length: steps + 1 }, (_, i) => {
          const u = a - Math.cos((i / steps) * Math.PI) * arch * 0.999;
          return [u - length / 2, bottom(u)] as const;
        });
        m.skin(arcs.map(([z, y]): V3[] => (side < 0 ? [[side * (half - 0.65), y, z], [side * (half - 0.02), y, z]] : [[side * (half - 0.02), y, z], [side * (half - 0.65), y, z]])), () => HOLLOW, -2);
        const wallRows = arcs.map(([z, y]): V3[] => [[side * (half - 0.64), SILL, z], [side * (half - 0.64), y, z]]);
        m.skin(side < 0 ? wallRows : wallRows.reverse(), () => HOLLOW);
      }
    }
  }
  wheels(m, kind, tyre, 0.28, 'steel', detail, true);

  const nose = -length / 2;
  const lean = (y: number): number => (y - 1) * 0.055;
  if (!plain(detail)) {
    m.use(BOARD);
    const [b0, b1] = shape.board;
    const z = nose - 0.012;
    m.quad([0.88, b0, z + lean(b0)], [-0.88, b0, z + lean(b0)], [-0.88, b1 - 0.04, z + lean(b1)], [0.88, b1 - 0.04, z + lean(b1)], PICTURE.board);
    // The number again by the front door and on the back.
    const y = shape.bands[3]!.top - 0.3;
    const x = -half + (y - 1.2) * 0.012 - 0.012;
    m.quad([x, y, nose + 2.05], [x, y, nose + 2.65], [x, y + 0.2, nose + 2.65], [x, y + 0.2, nose + 2.05], PICTURE.number);
    const yb = kind === 'bus' ? 2.52 : 2.3;
    m.quad([-0.35, yb, length / 2 + 0.012], [0.35, yb, length / 2 + 0.012], [0.35, yb + 0.23, length / 2 + 0.012], [-0.35, yb + 0.23, length / 2 + 0.012], PICTURE.number);
    plate(m, nose - 0.014, 0.42, false);
    plate(m, length / 2 + 0.014, 0.62, true);
    // Mirrors on arms.
    for (const side of [-1, 1]) {
      const top = shape.screens[0]![1];
      m.use(BLACK).tube([[side * (half - 0.22), top, nose + 0.1], [side * (half + 0.02), top + 0.02, nose - 0.18], [side * (half + 0.12), top - 0.12, nose - 0.2]], 0.022, near ? 6 : 4);
      m.box(side * (half + 0.12) - 0.09, top - 0.52, nose - 0.25, side * (half + 0.12) + 0.09, top - 0.1, nose - 0.15, 0.7);
    }
  }
  if (near) {
    for (const [x, tilt] of [[0.55, 0.1], [-0.35, 0.1]] as const) {
      const [y0, y1] = [shape.screens[0]![0] + 0.02, shape.screens[0]![0] + 0.75];
      m.use(BLACK).tube([[x, y0, nose - 0.02], [x - 0.35, y1, nose - 0.02 + lean(y1) - 0.012 + tilt * 0]], 0.012, 4);
    }
    // Panel lines along the skirt, engine louvres and a wheelchair ramp mark by the middle door.
    for (const side of [-1, 1]) {
      const x = side * (half + 0.002);
      m.use(SEAM);
      for (const u of [2.0, 3.45, 4.9, 6.75, 7.9, 9.5, 10.7]) {
        if (axles.some((a) => Math.abs(a - u) < arch)) continue;
        m.box(Math.min(x, x + side * 0.003), SILL + 0.02, u - length / 2 - 0.004, Math.max(x, x + side * 0.003), 1.18, u - length / 2 + 0.004);
      }
      m.use(TRIM);
      for (let i = 0; i < 6; i++) m.box(Math.min(x, x + side * 0.008), 0.62 + i * 0.075, length / 2 - 1.0, Math.max(x, x + side * 0.008), 0.65 + i * 0.075, length / 2 - 0.35);
    }
    const stern = length / 2;
    const flat = (back: boolean, x0: number, y0: number, x1: number, y1: number, pen: Pen, lift: number): void => {
      const z = back ? stern + lift : nose - lift;
      m.use(pen);
      if (back) m.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
      else m.quad([x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z]);
    };
    const frame = (back: boolean, x0: number, y0: number, x1: number, y1: number, w: number, pen: Pen, lift: number): void => {
      flat(back, x0, y0, x1, y0 + w, pen, lift);
      flat(back, x0, y1 - w, x1, y1, pen, lift);
      flat(back, x0, y0 + w, x0 + w, y1 - w, pen, lift);
      flat(back, x1 - w, y0 + w, x1, y1 - w, pen, lift);
    };
    // The back: round lamps in dark pods, the engine door with its vents, a bumper and window rubbers.
    for (const side of [-1, 1]) {
      const x = side * 1.0;
      flat(true, x - 0.095, 0.72, x + 0.095, 1.62, HOUSING, 0.003);
      ([[1.52, TAIL], [1.34, BRAKE], [1.16, AMBER(side)], [0.98, LENS], [0.81, RED_LENS]] as const).forEach(([y, pen]) => round(m, x, y, stern + 0.004, true, 0.07, pen));
      flat(true, side * 0.72 - 0.09, 0.38, side * 0.72 + 0.09, 0.43, RED_LENS, 0.03);
      flat(true, side * 0.95 - 0.1, wall - 0.12, side * 0.95 + 0.1, wall - 0.07, RED_LENS, 0.006);
    }
    m.use(TRIM).box(-1.08, 0.33, stern - 0.05, 1.08, 0.48, stern + 0.025, 0.3);
    frame(true, -0.76, 0.52, 0.76, 1.5, 0.012, SEAM, 0.004);
    for (let i = 0; i < 9; i++) if (i < 1 || i > 3) m.use(TRIM).box(-0.66, 0.56 + i * 0.05, stern + 0.002, 0.66, 0.585 + i * 0.05, stern + 0.014);
    for (const x of [-0.7, 0.62]) flat(true, x, 1.38, x + 0.08, 1.42, HOUSING, 0.01);
    flat(true, -0.33, 0.55, 0.33, 0.69, HOUSING, 0.0135);
    for (const [a, b] of shape.back) frame(true, -0.98, a - 0.03, 0.98, b + 0.03, 0.035, BLACK, 0.006);
    // The front: twin headlamps, an intake and the seam above the bumper.
    for (const side of [-1, 1]) {
      const x = side * 0.76;
      flat(false, x - 0.2, 0.5, x + 0.2, 0.76, HOUSING, 0.004);
      round(m, x - side * 0.1, 0.63, nose - 0.005, false, 0.085, HEADLAMP);
      round(m, x + side * 0.08, 0.63, nose - 0.005, false, 0.06, LENS);
      flat(false, x + side * 0.15, 0.53, x + side * 0.19, 0.73, AMBER(side), 0.01);
      if (side < 0) continue;
      flat(false, -0.45, 0.56, 0.45, 0.72, HOLLOW, 0.004);
      for (let i = 0; i < 3; i++) flat(false, -0.45, 0.585 + i * 0.045, 0.45, 0.605 + i * 0.045, STEEL, 0.012);
    }
    flat(false, -0.96, 0.8, 0.96, 0.808, SEAM, 0.004);
    // Window rubbers and the sliding panes at the top, door handles' rails, and lights along the skirt.
    const windows = shape.bands.flatMap((b, i) => (b.is === 'window' ? [[shape.bands[i - 1]!.top, b.top] as const] : []));
    const at = (y: number): number => half - Math.max(0, y - 1.2) * 0.012;
    for (const side of [-1, 1]) {
      const strip = (u0: number, u1: number, y: number, h: number, pen: Pen, lift: number): void => {
        const [z0, z1] = side < 0 ? [u0 - length / 2, u1 - length / 2] : [u1 - length / 2, u0 - length / 2];
        const [x0, x1] = [side * (at(y) + lift), side * (at(y + h) + lift)];
        m.use(pen);
        m.quad([x0, y, z0], [x0, y, z1], [x1, y + h, z1], [x1, y + h, z0]);
      };
      windows.forEach(([a, b], deck) => {
        const from = side < 0 && !deck ? [[1.7, 5.05], [6.45, length - 1.12]] : [[0.32, length - 1.12]];
        for (const [u0, u1] of from) {
          strip(u0!, u1!, a - 0.012, 0.03, BLACK, 0.006);
          strip(u0!, u1!, b - 0.024, 0.03, BLACK, 0.006);
        }
        for (const [u0, u1] of [[1.95, 3.35], [6.7, 8.0], [8.1, 9.45]] as const) {
          strip(u0, u1, b - 0.42, 0.018, TRIM, 0.005);
          strip((u0 + u1) / 2 - 0.009, (u0 + u1) / 2 + 0.009, b - 0.41, 0.39, TRIM, 0.005);
        }
      });
      for (const u of [2.7, 4.2, 7.3, 9.9]) if (!axles.some((a) => Math.abs(a - u) < arch + 0.1)) strip(u - 0.05, u + 0.05, 0.66, 0.03, AMBER(side), 0.006);
      strip(1.7, 4.95, SILL + 0.005, 0.07, TRIM, 0.004);
    }
  }
  if (kind === 'bus') {
    m.use({ color: '#d5d7d4', rough: 0.6 }).box(-0.85, 2.98, -2.6, 0.85, 3.12, 0.2, 0.5);
  }
  return m.build();
}

/** A ten-foot lorry: cab, and a plain metal box. */
export function lorry(detail: Detail): BufferGeometry {
  const { length, width } = KINDS.lorry;
  const m = new Mesher();
  const near = detail === 'near';
  const half = 0.86;
  const z0 = -length / 2;
  const tyre = 0.36;
  const back = 1.66;
  // Side view of the cab: distance from the nose at each height.
  const levels: [number, number, number][] = [[0.42, 0.03, half - 0.02], [0.62, 0, half], [1.12, 0, half], [1.22, 0.03, half], [1.9, 0.3, half - 0.05], [2.02, 0.42, half - 0.1], [2.06, 0.6, half - 0.18]];
  const us = [0, 0.05, 0.14, 0.32, 0.4, 0.98, 1.06, back];
  const rows = us.map((u, i) => {
    const side = levels.map(([y, inset, w]): V3 => {
      const from = inset;
      const d = from + ((back - from) * u) / back;
      const round = i === 0 ? 0.09 : i === 1 ? 0.03 : 0;
      return [w - round, y, z0 + d];
    });
    return [...side.map(([x, y, z]): V3 => [-x, y, z]), [0, 2.08, side[side.length - 1]![2]] as V3, ...[...side].reverse()];
  });
  const cols = rows[0]!.length;
  m.skin(rows, (i, j) => {
    const k = Math.min(j, cols - 2 - j);
    if (k === 0) return TRIM;
    if (k === 3 && i >= 3 && i !== 5 && i < 6) return GLASS;
    if (k === 1 && i <= 1) return AMBER(j < cols / 2 ? -1 : 1);
    return PAINT;
  });
  const xs = [-1, -0.6, 0, 0.6, 1];
  const row = rows[0]!.slice(cols >> 1).reverse();
  m.skin(xs.map((s) => levels.map((_, k): V3 => [-s * row[Math.min(k, row.length - 1)]![0], levels[k]![0], row[Math.min(k, row.length - 1)]![2]])), (i, k) => {
    if (k === 0) return TRIM;
    if (k === 3) return GLASS;
    if (k === 1 && (i === 0 || i === 3)) return PAINT;
    return PAINT;
  });
  const rear = rows[rows.length - 1]!.slice(cols >> 1).reverse();
  m.skin(xs.map((s) => levels.map((_, k): V3 => [s * rear[Math.min(k, rear.length - 1)]![0], levels[k]![0], rear[Math.min(k, rear.length - 1)]![2]])), () => PAINT);
  for (const side of [-1, 1]) {
    const x = side * 0.62;
    if (!near) m.use(HEADLAMP).quad([x + 0.17, 0.68, z0 - 0.008], [x - 0.17, 0.68, z0 - 0.008], [x - 0.17, 0.88, z0 - 0.008], [x + 0.17, 0.88, z0 - 0.008]);
  }
  m.use(HOLLOW).quad([0.4, 0.7, z0 - 0.006], [-0.4, 0.7, z0 - 0.006], [-0.4, 0.98, z0 - 0.006], [0.4, 0.98, z0 - 0.006]);
  // Chassis, box and its doors.
  m.use(TRIM).box(-0.42, 0.5, z0 + 0.7, 0.42, 0.72, length / 2 - 0.1);
  const box0 = z0 + back + 0.08;
  const end = length / 2;
  const w = width / 2;
  m.use({ color: '#b9bdbf', rough: 0.42, metal: 0.35 }).box(-w, 0.86, box0, w, 2.85, end - 0.02);
  m.use(TRIM).box(-w + 0.02, 0.74, box0 + 0.02, w - 0.02, 0.86, end - 0.04);
  wheels(m, 'lorry', tyre, 0.2, 'steel', detail, true);
  if (plain(detail)) return m.build();
  plate(m, z0 - 0.02, 0.52, false);
  plate(m, end - 0.005, 0.66, true, near ? 0 : 0.35);
  for (const side of [-1, 1]) {
    const x = side * (w - 0.16);
    if (near) {
      m.use(HOUSING).box(x - side * 0.12 - 0.24, 0.61, end - 0.06, x - side * 0.12 + 0.24, 0.76, end - 0.02);
      ([[0.05, TAIL], [-0.1, BRAKE], [-0.25, AMBER(side)]] as const).forEach(([d, pen]) => round(m, x + side * d, 0.685, end - 0.02, true, 0.055, pen));
    } else {
      m.use(TAIL).box(x - 0.09, 0.64, end - 0.05, x + 0.09, 0.73, end - 0.01);
      m.use(AMBER(side)).box(x - 0.09 - side * 0.19, 0.64, end - 0.05, x + 0.09 - side * 0.19, 0.73, end - 0.01);
    }
    m.use(BLACK).box(side * 1.0 - 0.07, 1.35, z0 + 0.12, side * 1.0 + 0.07, 1.72, z0 + 0.18, 0.7);
    m.tube([[side * 0.84, 1.6, z0 + 0.3], [side * 1.0, 1.62, z0 + 0.16]], 0.014, 4);
    m.use(TRIM);
    if (near) for (let z = box0 + 0.4; z < end - 0.3; z += 0.42) m.use({ color: '#a7abad', rough: 0.45, metal: 0.35 }).box(Math.min(side * w, side * (w + 0.018)), 0.92, z - 0.02, Math.max(side * w, side * (w + 0.018)), 2.8, z + 0.02);
  }
  if (near) {
    m.use(SEAM).box(-0.008, 0.9, end - 0.021, 0.008, 2.8, end - 0.012);
    // Door frames, hinges and locking bars with their handles, and an underrun bar.
    for (const side of [-1, 1]) {
      m.use({ color: '#9da1a4', rough: 0.5, metal: 0.35 });
      m.box(Math.min(side * w, side * (w - 0.05)), 0.86, end - 0.03, Math.max(side * w, side * (w - 0.05)), 2.85, end - 0.004);
      m.use(STEEL);
      for (const y of [1.05, 1.85, 2.6]) m.box(side * (w - 0.09) - 0.06, y - 0.03, end - 0.02, side * (w - 0.09) + 0.06, y + 0.03, end + 0.004);
      m.box(side * 0.35 - 0.02 - (side > 0 ? 0.2 : 0), 1.3, end - 0.004, side * 0.35 + 0.02 + (side < 0 ? 0.2 : 0), 1.33, end + 0.022);
      for (const y of [0.98, 1.9, 2.72]) m.box(side * 0.35 - 0.035, y - 0.02, end - 0.02, side * 0.35 + 0.035, y + 0.02, end + 0.012);
      // The cab's door, its handle and a step.
      const x = side * (half + 0.003);
      m.use(SEAM);
      for (const z of [z0 + 0.42, z0 + 1.42]) m.box(Math.min(x, x - side * 0.004), 0.68, z - 0.004, Math.max(x, x - side * 0.004), 1.14, z + 0.004);
      m.box(Math.min(x, x - side * 0.004), 0.676, z0 + 0.42, Math.max(x, x - side * 0.004), 0.684, z0 + 1.42);
      m.use(BLACK).box(Math.min(x, x + side * 0.02), 1.0, z0 + 1.2, Math.max(x, x + side * 0.02), 1.03, z0 + 1.36, 0.6);
      m.use(HOUSING).box(side * 0.62 - 0.2, 0.655, z0 - 0.006, side * 0.62 + 0.2, 0.905, z0 + 0.01);
      round(m, side * 0.6, 0.78, z0 - 0.009, false, 0.085, HEADLAMP);
      m.use(AMBER(side)).box(side * 0.76 - 0.03, 0.69, z0 - 0.014, side * 0.76 + 0.03, 0.87, z0);
    }
    m.use(TRIM).box(-0.8, 0.42, end - 0.12, 0.8, 0.52, end - 0.06);
    m.use({ color: '#c4c8ca', rough: 0.4, metal: 0.2 });
    for (const x of [-0.35, 0.35]) m.tube([[x, 0.92, end - 0.005], [x, 2.78, end - 0.005]], 0.014, 5);
    // The speed label that goods vehicles carry on the back.
    const disc = (r: number, z: number, pen: Pen): void => {
      const rim = Array.from({ length: 15 }, (_, i): V3 => [-0.72 + Math.cos((i / 14) * Math.PI * 2) * r, 1.12 + Math.sin((i / 14) * Math.PI * 2) * r, z]);
      m.skin([rim.map((): V3 => [-0.72, 1.12, z]), [...rim]], () => pen);
    };
    disc(0.1, end - 0.013, { color: '#c22018', rough: 0.6 });
    disc(0.075, end - 0.01, { color: '#e8e6dc', rough: 0.6 });
  }
  return m.build();
}

/** A closed helmet with a dark visor, a rubber rim and a stripe over the top in the copy's colour. */
function helmet(m: Mesher, detail: Detail): void {
  const near = detail === 'near';
  if (plain(detail)) {
    m.use({ color: '#e4e3dd', rough: 0.22 }).ball([0, 1.55, 0.03], [0.122, 0.14, 0.15], 6, 4);
    m.use(GLASS).box(-0.1, 1.49, -0.125, 0.1, 1.59, -0.07, 0.9);
    return;
  }
  const [sides, rows] = near ? [24, 14] : [12, 7];
  const shell: Pen = { color: '#e4e3dd', rough: 0.22 };
  /** Goes from the crown down to the neck, narrower at the jaw and longer at the chin and nape. */
  const point = (row: number, side: number, proud: number): V3 => {
    const t = (row / rows) * 2.5;
    const a = (-side / sides) * Math.PI * 2;
    const front = Math.max(0, -Math.sin(a));
    const out = Math.sin(t) * (t > 1.57 ? 1 - 0.1 * (t - 1.57) : 1);
    return [Math.cos(a) * out * (0.122 + proud), 1.55 + Math.cos(t) * 0.138 + (t < 1.57 ? proud : 0) - 0.02 * front * Math.max(0, t - 1.57), 0.03 + Math.sin(a) * (out * (0.15 + proud) + 0.03 * front * Math.max(0, t - 1.57))];
  };
  const grid = (from: number, to: number, a: number, b: number, proud: number): V3[][] =>
    Array.from({ length: to - from + 1 }, (_, r) => Array.from({ length: b - a + 1 }, (_, k) => point(from + r, a + k, proud)));
  const front = sides / 4;
  const stripe = near ? 2 : 1;
  m.skin(grid(0, rows, 0, sides, 0), (r, k) => {
    if (r === rows - 1) return BLACK;
    const aside = Math.min(Math.abs(k + 0.5 - front), Math.abs(k + 0.5 - front * 3));
    return aside < stripe && r > 0 && r < rows * 0.36 ? PAINT : shell;
  }, 0.3);
  const [top, foot, half] = near ? [6, 10, 5] : [3, 5, 3];
  m.skin(grid(top, foot, front - half, front + half, 0.005), (r, k) => (near && (k === 0 || k === half * 2 - 1 || r === 0) ? BLACK : GLASS), 0.3);
}

/** A small motorbike, with its rider or parked on its stand. */
export function motorbike(detail: Detail, ridden: boolean): BufferGeometry {
  const { front, rear } = KINDS.motorbike;
  const m = new Mesher();
  const near = detail === 'near';
  const sides = near ? 20 : detail === 'mid' ? 10 : detail === 'far' ? 8 : 6;
  const few = plain(detail);
  const thin = detail === 'tiny' ? 3 : 4;
  const r = 0.29;
  for (const [z, isFront] of [[-front, true], [rear, false]] as const) {
    m.roll(r, z, true, isFront ? 0.0001 : 0);
    const t = 0.05;
    m.lathe(r, z, [[-t, r * 0.72], [-t, r * 0.92], [0, r], [t, r * 0.92], [t, r * 0.72], [-t, r * 0.72]], sides, (ring) => (ring === 4 ? STEEL : TYRE));
    if (!few) m.lathe(r, z, [[-0.045, 0], [-0.045, 0.06], [0.045, 0.06], [0.045, 0]], 8, () => STEEL);
    m.use(ALLOY);
    for (let i = 0; i < (few ? 0 : 5); i++) {
      const a = (i / 5) * Math.PI * 2;
      m.tube([[0, r, z], [0, r + Math.cos(a) * r * 0.75, z + Math.sin(a) * r * 0.75]], 0.017, 4);
    }
    m.roll();
  }
  // Forks, handlebar, engine, body.
  m.use(STEEL);
  for (const x of [-0.085, 0.085]) m.tube([[x, r, -front], [x, 0.78, -front + 0.2]], 0.02, near ? 6 : thin);
  m.use(BLACK).tube([[-0.34, 0.99, -0.28], [-0.12, 0.98, -0.38], [0.12, 0.98, -0.38], [0.34, 0.99, -0.28]], 0.015, few ? 3 : 6);
  m.use(PAINT).box(-0.13, 0.72, -0.56, 0.13, 0.98, -0.36, 0.8);
  m.use(HEADLAMP).box(-0.08, 0.8, -0.585, 0.08, 0.92, -0.55, 0.6);
  m.use(PAINT).tube([[0, 0.78, -0.42], [0, 0.55, -0.22], [0, 0.5, 0.05], [0, 0.64, 0.35], [0, 0.72, 0.72]], [0.1, 0.12, 0.12, 0.13, 0.06], near ? 10 : few ? thin : 6);
  // The front mudguard.
  m.tube([[0, 0.52, -front - 0.24], [0, 0.63, -front - 0.06], [0, 0.61, -front + 0.14]], [0.05, 0.065, 0.05], few ? thin : 6);
  m.use(STEEL).box(-0.11, 0.24, -0.2, 0.11, 0.48, 0.12, 0.5);
  m.tube([[0.13, 0.26, 0], [0.15, 0.28, 0.3], [0.15, 0.36, 0.78]], [0.025, 0.035, 0.045], few ? thin : 8);
  m.use(BLACK).box(-0.13, 0.74, -0.05, 0.13, 0.82, 0.62, 0.8);
  m.use(TAIL).box(-0.07, 0.7, 0.78, 0.07, 0.77, 0.82);
  if (!few) for (const side of [-1, 1]) {
    m.use(AMBER(side)).box(side * 0.14 - 0.025, 0.69, 0.76, side * 0.14 + 0.025, 0.73, 0.8);
    m.use(BLACK).tube([[side * 0.26, 0.99, -0.31], [side * 0.3, 1.17, -0.33]], 0.007, 4);
    m.box(side * 0.31 - 0.05, 1.15, -0.35, side * 0.31 + 0.05, 1.21, -0.335, 0.6);
  }
  m.use({ color: '#ffffff', rough: 0.5 });
  const pz = 0.86;
  m.quad([-0.11, 0.48, pz], [0.11, 0.48, pz], [0.11, 0.55, pz - 0.02], [-0.11, 0.55, pz - 0.02], PICTURE.rearPlate);
  if (!ridden) {
    m.use(STEEL).tube([[-0.08, 0.3, 0.08], [-0.24, 0.01, 0.12]], 0.013, 4);
    return m.build();
  }
  // The box on the back is the colour of the copy, and so is the vest.
  m.use(PAINT).box(-0.21, 0.85, 0.45, 0.21, 1.25, 0.87, 0.08);
  const s = near ? 8 : few ? thin : 6;
  const cloth: Pen = { color: '#1f2530', rough: 0.9 };
  const skin: Pen = { color: '#8d5f43', rough: 0.7 };
  for (const x of [-1, 1]) {
    m.use(cloth).tube([[x * 0.1, 0.88, 0.2], [x * 0.2, 0.8, -0.2]], [0.1, 0.075], s).tube([[x * 0.2, 0.82, -0.2], [x * 0.2, 0.38, -0.04]], [0.072, 0.05], s);
    m.use(BLACK).box(x * 0.2 - 0.05, 0.27, -0.2, x * 0.2 + 0.05, 0.37, 0.05, 0.6);
    m.use(PAINT).tube([[x * 0.19, 1.34, 0.1], [x * 0.27, 1.14, -0.06]], [0.065, 0.05], s);
    m.use(skin).tube([[x * 0.27, 1.15, -0.05], [x * 0.3, 1.02, -0.28]], [0.045, 0.038], s);
  }
  m.use(PAINT).tube([[0, 0.84, 0.24], [0, 1.08, 0.2], [0, 1.32, 0.1], [0, 1.42, 0.07]], [0.15, 0.165, 0.19, 0.09], near ? 12 : few ? 5 : 8, 0.72);
  m.use(skin).tube([[0, 1.4, 0.07], [0, 1.48, 0.05]], 0.05, s);
  helmet(m, detail);
  return m.build();
}
