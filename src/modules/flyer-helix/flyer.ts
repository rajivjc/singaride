import { Draw, along, inset, type Paint } from './draw.ts';
import { parts, type Parts } from './helix.ts';
import { FLYER, LAND, mix, type P, type V3 } from './places.ts';
import { TERMINAL } from './terminal.ts';

/**
 * The Singapore Flyer. From Arup's account of the design: the rim is a flat
 * ladder, 112 cables tie it to the spindle, two 2.85 m columns stand in the
 * terminal's court and four stays, each of six strands, hold them up. The rim's
 * width, the capsule shape and the look of the terminal are judged by eye.
 */
const WHITE = '#d3d3cd';
const STEEL = '#c3c8ca';
const GREY = '#8d9396';
const DARK = '#4a5054';
/** The capsules' smoked glass. */
const GLASS_TINT: Paint = ['#1d2b2e', 0.8];
const CABLE = '#6d7376';

/** Half the distance between the rim's two tubes. */
const HALF_RIM = 2.4;
const RIM_TUBE = 0.43;
const SECTOR = (Math.PI * 2) / FLYER.capsules;

/**
 * One twenty-eighth of the rim, with the frame that carries a capsule. The axle
 * runs along z and the wheel lies in the x-y plane, around its own middle.
 */
export function rimSector(close: boolean): Draw {
  const d = new Draw();
  const at = (turn: number, r: number, z: number): V3 => [Math.cos(turn) * r, Math.sin(turn) * r, z];
  const bends = close ? 6 : 2;
  for (const z of [-HALF_RIM, HALF_RIM]) {
    const path = Array.from({ length: bends + 1 }, (_, i) => at(mix(-SECTOR / 2, SECTOR / 2, i / bends), FLYER.rim, z));
    d.tube(path, RIM_TUBE, close ? 12 : 6, WHITE);
  }
  // Two rungs of the ladder under each capsule, and braces across the long bays between.
  const rung = SECTOR * 0.15;
  const sides = close ? 8 : 4;
  for (const k of [-1, 1]) {
    d.tube([at(k * rung, FLYER.rim, -HALF_RIM), at(k * rung, FLYER.rim, HALF_RIM)], 0.24, sides, WHITE);
    d.tube([at((k * SECTOR) / 2, FLYER.rim, -HALF_RIM), at((k * SECTOR) / 2, FLYER.rim, HALF_RIM)], 0.12, sides, WHITE);
    d.tube([at(k * rung, FLYER.rim, HALF_RIM), at((k * SECTOR) / 2, FLYER.rim, -HALF_RIM)], 0.13, sides, WHITE);
    // The square of lights that glows at night.
    if (close) d.tube([at(k * rung * 0.72, FLYER.rim - 0.1, -1.6), at(k * rung * 0.72, FLYER.rim - 0.1, 1.6)], 0.09, 5, '#e4e4de');
    if (close) d.tube([at(-rung * 0.72, FLYER.rim - 0.1, k * 1.6), at(rung * 0.72, FLYER.rim - 0.1, k * 1.6)], 0.09, 5, '#e4e4de');
  }
  if (!close) return d;
  // Two rings hold the capsule, on arms that reach out from the rim.
  const c = FLYER.capsuleRadius;
  for (const z of [-HALF_RIM, HALF_RIM]) {
    const ring = Array.from({ length: 25 }, (_, i): V3 => {
      const a = (i / 24) * Math.PI * 2;
      return [c + Math.cos(a) * 2.2, Math.sin(a) * 2.2, z];
    });
    d.tube(ring, 0.1, 6, WHITE);
    for (const k of [-1, 1]) {
      d.tube([at(k * 0.027, FLYER.rim + 0.3, z), [c - 1.25, k * 1.8, z]], 0.12, 6, WHITE);
      d.beam(at(k * 0.027, FLYER.rim + 0.1, z), at(k * 0.027, FLYER.rim + 0.55, z), 0.5, 0.6, GREY, [0, 0, 1]);
    }
    // The drive runs on a narrow track inside the rim.
    const track = Array.from({ length: 4 }, (_, i) => at(mix(-SECTOR / 2, SECTOR / 2, i / 3), FLYER.rim - RIM_TUBE - 0.07, z));
    d.tube(track, 0.06, 4, DARK);
  }
  return d;
}

/** The spindle's turning part and the cables. Same axes as the rim. */
export function spokes(close: boolean): Draw {
  const d = new Draw();
  const count = 56;
  for (const side of [-1, 1]) {
    for (let i = 0; i < count; i++) {
      const rim = ((i + 0.5) / count) * Math.PI * 2;
      // Pairs lean opposite ways, which stops the rim twisting around the hub.
      const hub = rim + (i % 2 ? 0.55 : -0.55);
      const flange = side * (i % 4 < 2 ? 5.6 : 4.4);
      d.tube([[Math.cos(hub) * 1.95, Math.sin(hub) * 1.95, flange], [Math.cos(rim) * (FLYER.rim - 0.3), Math.sin(rim) * (FLYER.rim - 0.3), side * HALF_RIM]], 0.045, close ? 5 : 3, CABLE);
    }
    for (const z of [4.4, 5.6]) d.tube([[0, 0, side * (z - 0.12)], [0, 0, side * (z + 0.12)]], 2.15, 28, WHITE, true);
  }
  d.tube([[0, 0, -6.4], [0, 0, 6.4]], 1.35, 24, WHITE, true);
  return d;
}

/** One capsule, hanging level. Its long side runs along the axle, z. */
export function capsule(close: boolean): Parts {
  const p = parts();
  const sides = close ? 24 : 10;
  const profile = close ? [-3.5, -3.38, -3.05, -2.5, -1.25, 0, 1.25, 2.5, 3.05, 3.38, 3.5] : [-3.5, -3.1, 0, 3.1, 3.5];
  const radius = (z: number): number => Math.max(0.02, 2 * Math.max(0, 1 - Math.abs(z / 3.5) ** 9) ** 0.42);
  const ring = (z: number, k = 1, from = 0, to = Math.PI * 2, n = sides): V3[] =>
    Array.from({ length: n + 1 }, (_, i): V3 => {
      const a = mix(from, to, i / n);
      return [Math.cos(a) * radius(z) * k, Math.sin(a) * radius(z) * k, z];
    });
  // A dark floor pan closes the bottom.
  const pan: [number, number] = [Math.PI * 1.3, Math.PI * 1.7];
  if (!close) {
    p.glazing.sheet(profile.map((z) => ring(z)), '#26363a');
    p.paint.sheet(profile.map((z) => ring(z, 1.03, ...pan, 5)), DARK);
    return p;
  }
  p.glass.sheet(profile.map((z) => ring(z, 1, pan[1] - Math.PI * 2, pan[0], 20)), GLASS_TINT);
  p.paint.sheet(profile.map((z) => ring(z, 1.012, ...pan, 10)), DARK);
  const sill = Math.sin(pan[0]) * 2;
  const wide = Math.cos(pan[1]) * 2;
  p.paint.quad([-wide, sill, 3.1], [wide, sill, 3.1], [wide, sill, -3.1], [-wide, sill, -3.1], '#5b6063');
  // Window bars, the bench in the middle and the air-conditioner on the roof.
  for (const z of [-2.95, -1.45, 0, 1.45, 2.95]) p.paint.tube(ring(z, 1.012), 0.05, 5, DARK);
  for (const a of [pan[0], pan[1], 0.18, Math.PI - 0.18, 1.1, Math.PI - 1.1]) {
    p.paint.tube(profile.map((z): V3 => [Math.cos(a) * radius(z) * 1.012, Math.sin(a) * radius(z) * 1.012, z]), 0.03, 5, DARK);
  }
  p.paint.beam([0, sill + 0.24, -1.1], [0, sill + 0.24, 1.1], 0.8, 0.46, '#77604a');
  p.paint.beam([0, 1.98, -0.9], [0, 1.98, 0.9], 1.1, 0.3, '#8d9396');
  return p;
}

const [UX, UZ] = [FLYER.ux, FLYER.uz];
/** A place near the wheel: `u` along its plane, `v` along the axle, to the south-east. */
const near = (u: number, v: number, y: number): V3 => [FLYER.x + UX * u - UZ * v, y, FLYER.z + UZ * u + UX * v];

/** The columns, stays and fixed ends of the spindle. */
export function supports(p: Parts, close: boolean): void {
  const { hub, column, columnRadius } = FLYER;
  const sides = close ? 32 : 12;
  for (const side of [-1, 1]) {
    const v = side * column;
    p.paint.tube([near(0, v, LAND - 0.5), near(0, v, hub + 1.2)], columnRadius, sides, WHITE);
    p.paint.tube([near(0, v, hub + 1.2), near(0, v, hub + 1.9), near(0, v, hub + 2.1)], (t) => columnRadius * (1 - t * 0.9), sides, WHITE);
    p.paint.tube([near(0, side * 6.4, hub), near(0, side * 10.9, hub)], 1.75, sides, WHITE, true);
    p.paint.tube([near(0, side * 10.9, hub), near(0, side * 11.4, hub)], 1.2, sides, GREY, true);
    if (close) {
      // Joints in the steel, and the foot.
      for (let y = 14; y < hub; y += 12.6) p.paint.tube([near(0, v, y), near(0, v, y + 0.1)], columnRadius + 0.02, sides, '#b9bab5');
      p.paint.tube([near(0, v, LAND), near(0, v, LAND + 0.8)], columnRadius + 0.45, sides, GREY, true);
    }
    for (const along of [-1, 1]) {
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        const [du, dy] = [Math.cos(a) * 0.6, Math.sin(a) * 0.6];
        p.steel.tube([near(along * 1.5 + du, side * 10.2, hub + dy), near(along * 24 + du, side * 34, LAND + 6 + dy)], 0.05, close ? 5 : 3, CABLE);
      }
    }
  }
}

/** A low rounded bush. `n` varies its size and colour. */
function shrub(d: Draw, x: number, y: number, z: number, n: number, size = 1): void {
  const chance = (k: number): number => {
    const v = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453;
    return v - Math.floor(v);
  };
  const [wide, tall] = [(0.42 + chance(1) * 0.25) * size, (0.45 + chance(2) * 0.6) * size];
  const colour = ['#3f5a2c', '#4d6b35', '#5b7a3a', '#48622f'][Math.floor(chance(3) * 4)]!;
  const rows = [[1, 0], [1.12, 0.4], [0.75, 0.8], [0.05, 1]].map(([r, h], j) => Array.from({ length: 7 }, (_, i): V3 => {
    const a = (i / 6 + j * 0.08) * Math.PI * 2;
    const k = wide * r! * (0.8 + 0.4 * chance(4 + (i % 6)));
    return [x + Math.cos(a) * k, y + tall * h!, z - Math.sin(a) * k];
  }));
  d.sheet(rows, colour);
}

/** The terminal under the wheel: three open storeys stepping back around a planted court. */
export function terminal(p: Parts, close: boolean): void {
  const ring = (o: P[], y: number): V3[] => [...o, o[0]!].map(([x, z]) => [x, y, z]);
  TERMINAL.forEach(({ bottom, top, outer, court }, level) => {
    const low = LAND + bottom;
    const high = LAND + top;
    // The floor above sticks out as a sunshade with a rounded white edge.
    p.paint.block(outer, high - 0.75, high - 0.15, WHITE, level === 2 ? '#a8aaa4' : '#9d958a', [court]);
    // Lamps make the underside glow a warm yellow.
    p.paint.floor(outer, high - 0.76, '#b9a878', [court]);
    if (close) for (const o of [outer, court]) p.paint.tube(ring(o, high - 0.45), 0.32, 8, WHITE);
    for (const [line, inwards] of [[inset(outer, WALL_INSET), false], [inset(court, -2.2), true]] as const) {
      p.glazing.walls(line, low - (level ? 0.15 : 0), high - 0.75, level ? '#5a6460' : '#4d5753', inwards);
      if (!close) continue;
      // Bars between the panes, a band at each floor and one at door height.
      for (const { x, z, dx, dz } of along(line, 2.4)) p.paint.beam([x, low, z], [x, high - 0.75, z], 0.09, 0.2, WHITE, [-dz, 0, dx]);
      for (const y of [low + 0.12, low + 3, high - 1.7]) {
        line.forEach((a, i) => {
          const b = line[(i + 1) % line.length]!;
          p.paint.beam([a[0], y, a[1]], [b[0], y, b[1]], 0.18, y < low + 1 ? 0.3 : 0.1, y < low + 1 ? DARK : WHITE);
        });
      }
    }
    if (level === 0) {
      for (const [x, z] of COLUMNS) p.paint.tube([[x, low, z], [x, high - 0.7, z]], 0.3, close ? 14 : 6, WHITE);
    }
    if (level < 2) {
      // A glass rail around the terrace above.
      const rail = inset(outer, 0.45);
      p.glass.sheet([ring(rail, high - 0.1), ring(rail, high + 1)], ['#cfe0de', 0.2]);
      p.steel.tube(ring(rail, high + 1), 0.035, close ? 6 : 3, STEEL);
      if (close) {
        for (const [a, b] of planters(outer)) p.paint.beam([a[0], high + 0.1, a[1]], [b[0], high + 0.1, b[1]], 0.7, 0.5, '#b7b1a5');
      }
    }
  });
  // The roof: machine rooms, and the gantry where people step into the capsules.
  const roof = LAND + TERMINAL[2]!.top - 0.15;
  const across = (u: number, v: number): P => {
    const [x, , z] = near(u, v, 0);
    return [x, z];
  };
  const box = (u: number, v: number, du: number, dv: number, bottom: number, height: number, side: Paint, cap: Paint): void =>
    p.paint.block([across(u - du, v - dv), across(u + du, v - dv), across(u + du, v + dv), across(u - du, v + dv)], bottom, bottom + height, side, cap);
  box(30, 28.5, 5, 2.6, roof, 2.4, '#b9bbb6', '#9fa19c');
  box(-24, -29, 6, 2.2, roof, 2, '#b9bbb6', '#9fa19c');
  const deckTop = LAND + 14.4;
  for (const v of [-7.4, 7.4]) box(0, v, 17, 1.9, deckTop - 0.5, 0.5, WHITE, '#8b8a84');
  for (const v of [-9.2, 9.2]) {
    const line = [-17, -8.5, 0, 8.5, 17].map((u) => near(u, v, deckTop + 1.1));
    p.steel.tube(line, 0.04, 4, STEEL);
    p.glass.sheet([line.map(([x, y, z]): V3 => [x, y - 1, z]), line], ['#cfe0de', 0.2]);
  }
  for (const u of [-14, 0, 14]) for (const v of [-7.4, 7.4]) {
    if (u || Math.abs(v) > 10) p.paint.tube([near(u, v, LAND), near(u, v, deckTop - 0.5)], 0.35, close ? 12 : 6, WHITE);
  }
}

/** Bushes on the terraces, and the garden in the court. */
export function garden(p: Parts, close: boolean): void {
  const bed = inset(TERMINAL[0]!.court, 3);
  p.paint.block(bed, LAND, LAND + 0.6, '#a9a59b', '#4a5a34');
  if (!close) return;
  let n = 0;
  for (let ring = 1; ring < 5; ring++) {
    for (const { x, z } of along(inset(bed, ring * 1.7 - 0.6), 1.9)) shrub(p.paint, x, LAND + 0.5, z, n++, 1.6 + ring * 0.35);
  }
  for (const { outer, top } of TERMINAL.slice(0, 2)) {
    planters(outer).forEach(([a, b]) => {
      const shrubs = Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.85);
      for (let k = 0; k < shrubs; k++) {
        const t = (k + 0.5) / shrubs;
        shrub(p.paint, mix(a[0], b[0], t), LAND + top + 0.3, mix(a[1], b[1], t), n++, 1.1);
      }
    });
  }
}

/** Planters stand against the terrace rail, with a gap after every second one. */
const planters = (outer: P[]): [P, P][] => {
  const line = inset(outer, 1.25);
  return line.map((a, i): [P, P] => [a, line[(i + 1) % line.length]!]).filter((_, i) => i % 3 !== 2);
};

const WALL_INSET = 2.6;
/** The foot of the ground floor's walls, which is what stops the bike. */
export const TERMINAL_WALL = inset(TERMINAL[0]!.outer, WALL_INSET);
/** Columns under the edge of the first floor. */
export const COLUMNS: P[] = along(inset(TERMINAL[0]!.outer, 0.9), 7.8).map(({ x, z }) => [x, z]);
