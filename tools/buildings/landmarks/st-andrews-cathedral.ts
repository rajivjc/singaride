/** St Andrew's Cathedral: white Gothic, with a tower and spire over the west door. */
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import type { P, Ring } from '../shape.ts';
import { Face, Frame, around, band, pitched, put, shade, slope, sweep, type Opening } from './civic-district/face.ts';
import type { Landmark } from './index.ts';
import { groundAt, mix, paint } from './kit.ts';

/** Fresh white paint, short of pure white. */
const WHITE = paint('#e3e1da');
const LEDGE = shade(WHITE, 1.02);
const SLATE = paint('#5e5c58', 'tiles');
const LEAD = paint('#8d8f8d');
const FRAME = paint('#55564f');

const lancet = (w: number, sill: number, head: number, more: Partial<Opening> = {}): Opening => ({
  w, sill, head, arch: 'pointed', depth: 0.45, bars: [2, Math.max(3, Math.round((head - sill) / 0.9))], frame: FRAME, border: 0.16, ...more,
});

/** A stepped buttress that ends in a spike. */
function buttress(face: Face, u: number, y: number, high: number, deep: number, wide = 0.95): void {
  const steps: [number, number, number][] = [[0, high * 0.45, deep], [high * 0.45, high * 0.82, deep * 0.72], [high * 0.82, high, deep * 0.45]];
  steps.forEach(([a, b, d], i) => {
    face.box(u - wide / 2, u + wide / 2, y + a, y + b, 0, d, WHITE, undefined, false);
    const next = steps[i + 1]?.[2] ?? 0;
    // A sloping cap sheds the rain.
    const rise = (d - next) * 1.3;
    face.work.mesh.panel(face.at(u - wide / 2, y + b, d + 0.06), face.at(u + wide / 2, y + b, d + 0.06), face.at(u + wide / 2, y + b + rise, next), face.at(u - wide / 2, y + b + rise, next), LEDGE);
    for (const s of [-1, 1]) {
      const [p, q, r] = [face.at(u + (s * wide) / 2, y + b, d), face.at(u + (s * wide) / 2, y + b, next), face.at(u + (s * wide) / 2, y + b + rise, next)];
      const m = face.work.mesh;
      const k = m.vertex(s > 0 ? p : q, [0, 0], WHITE);
      m.vertex(s > 0 ? q : p, [0.2, 0], WHITE);
      m.vertex(r, [0.2, 0.2], WHITE);
      m.triangle(k, k + 1, k + 2);
    }
  });
  pinnacle(face.work, ...face.xz(u, deep * 0.22), y + high, 0.72, 1.5, 2.4, [face.ux, face.uz]);
}

/** A square post with small gables, a slim spire, and a leafy finial. */
function pinnacle(site: Site, x: number, z: number, y: number, wide: number, post: number, spire: number, [ux, uz]: P): void {
  const { mesh } = site;
  mesh.box(x, z, ux, uz, wide, wide, y, y + post, WHITE);
  mesh.box(x, z, ux, uz, wide * 1.25, wide * 1.25, y + post - 0.12, y + post + 0.1, LEDGE, LEDGE, true);
  const h = wide * 0.5;
  const ring: Ring = [[x - ux * h - uz * -h, z - uz * h + ux * h], [x + ux * h - uz * h, z + uz * h + ux * h], [x + ux * h + uz * h, z + uz * h - ux * h], [x - ux * h + uz * h, z - uz * h - ux * h]];
  // Same corners as the box, in the order walls need.
  ring[0] = [x - ux * h - uz * h, z - uz * h + ux * h];
  mesh.pyramid(ring, y + post + 0.1, [x, y + post + spire, z], WHITE);
  put(site, 'finial', 'white', x, y + post + spire - 0.35, z, 0, wide * 1.2);
}

/** Little merlons along the top of a wall. */
function battlements(face: Face, y: number, n = 0): void {
  const count = Math.max(1, Math.round(face.length / 1.5));
  const gap = face.length / count;
  face.slab(0, face.length, y, y + 0.5, n - 0.15, 0.4, WHITE);
  for (let i = 0; i < count; i++) face.slab(gap * (i + 0.2), gap * (i + 0.8), y + 0.5, y + 1.15, n - 0.15, 0.4, WHITE);
}

const AISLE = 7.6;
const NAVE = 15.6;
/** The middle line of the church. */
const M = 5.25;
const HALF = 5.9;
const WIDE = 9.85;

function cathedral(site: Site): void {
  const { mesh } = site;
  const f = new Frame([132.1, 224.7], [142.3, 230.3]);
  const y = groundAt(site, ...f.p(M, -30));

  // Aisles, five bays west of the crossing and two east, with a buttress between windows.
  const aisle = (n0: number, n1: number, bays: number): void => {
    for (const s of [-1, 1]) {
      const [a, b] = [f.p(M + s * WIDE, s > 0 ? n1 : n0), f.p(M + s * WIDE, s > 0 ? n0 : n1)];
      const face = new Face(site, a, b);
      const l = face.length;
      face.row(0, l, bays, y, y + AISLE, WHITE, lancet(1.35, y + 1.7, y + 6.3));
      for (let i = 0; i <= bays; i++) buttress(face, Math.min(l - 0.48, Math.max(0.48, (l * i) / bays)), y, AISLE + 0.4, 1.55);
      sweep(mesh, [a, b], false, band(y + 1.2, 0.25, 0.14), LEDGE);
      battlements(face, y + AISLE);
      // Lean-to roof up to the nave wall.
      const e: P = [face.ux, face.uz];
      slope(mesh, [face.at(0, y + AISLE + 0.2, -0.3), face.at(l, y + AISLE + 0.2, -0.3), face.at(l, y + 10, HALF - WIDE), face.at(0, y + 10, HALF - WIDE)], e, SLATE);
      const upper = new Face(site, f.p(M + s * HALF, s > 0 ? n1 : n0), f.p(M + s * HALF, s > 0 ? n0 : n1));
      // Upper windows in pairs.
      upper.row(0, l, bays * 2, y + 9.8, y + NAVE, WHITE, lancet(0.95, y + 10.8, y + 14.4));
      battlements(upper, y + NAVE);
      sweep(mesh, [f.p(M + s * HALF, s > 0 ? n1 : n0), f.p(M + s * HALF, s > 0 ? n0 : n1)], false, band(y + NAVE - 0.3, 0.35, 0.22), LEDGE);
      for (let i = 1; i < bays; i++) pinnacle(site, ...upper.xz((l * i) / bays, 0.1), y + NAVE - 1.4, 0.55, 2.9, 1.7, [upper.ux, upper.uz]);
      // End walls of the aisle.
      for (const [n, out] of [[n1, 1], [n0, -1]] as const) {
        const [p, q] = [f.p(M + s * HALF, n), f.p(M + s * WIDE, n)];
        const end = out * s > 0 ? new Face(site, p, q) : new Face(site, q, p);
        end.quad(0, end.length, y, y + AISLE + 0.4, 0, WHITE);
      }
    }
  };
  aisle(-37.8, -10.4, 6);
  aisle(-63.8, -47.4, 3);
  pitched(site, f, [M - HALF, M + HALF], [-63.8, -9.8], y + NAVE + 0.2, 6, SLATE, { over: 0.1, hip: [false, false], gable: WHITE });
  new Face(site, f.p(M + HALF, -63.8), f.p(M - HALF, -63.8)).quad(0, HALF * 2, y, y + NAVE + 0.3, 0, WHITE);
  new Face(site, f.p(M - HALF, -10.3), f.p(M + HALF, -10.3)).quad(0, HALF * 2, y, y + NAVE + 0.3, 0, WHITE);

  // Transepts, gabled, with an eight-sided turret at each corner.
  const [t0, t1] = [-47.3, -38];
  for (const s of [-1, 1]) {
    const far = s < 0 ? -26.8 : 35.7;
    const near = M + s * HALF;
    const [a, b] = s > 0 ? [near, far] : [far, near];
    for (const [p, q] of [[f.p(a, t1), f.p(b, t1)], [f.p(b, t0), f.p(a, t0)]] as const) {
      const face = new Face(site, p, q);
      const l = face.length;
      face.row(0, l, 6, y, y + 13.4, WHITE, lancet(1.1, y + 6.4, y + 11.4));
      battlements(face, y + 13.4);
      for (const u of [l * 0.34, l * 0.67]) buttress(face, u, y, 11.6, 1.1);
    }
    const gable = s > 0 ? new Face(site, f.p(far, t1), f.p(far, t0)) : new Face(site, f.p(far, t0), f.p(far, t1));
    const l = gable.length;
    // A door under three tall lancets, and a small round-headed light in the gable.
    gable.bay(0, l, y, y + 5, WHITE, { w: 1.9, sill: y + 0.02, head: y + 3.9, arch: 'pointed', fill: 'door', bars: [2, 4], border: 0.3, depth: 0.6 });
    gable.row(0, l, 3, y + 5, y + 13.4, WHITE, (i) => lancet(1.25, y + 5.9, y + (i === 1 ? 12.6 : 11.4)));
    gable.triangle([0, y + 13.4], [l, y + 13.4], [l / 2, y + 19.4], 0, WHITE);
    gable.rake(-0.2, y + 13.3, l / 2, y + 19.5, 0.4, -0.4, 0.2, LEDGE);
    gable.rake(l / 2, y + 19.5, l + 0.2, y + 13.3, 0.4, -0.4, 0.2, LEDGE);
    rose(gable, l / 2, y + 15.4, 0.8);
    put(site, 'finial', 'white', ...(gable.at(l / 2, y + 19.7, -0.1) as [number, number, number]), 0, 1.6);
    pitched(site, f, [a, b], [t0, t1], y + 13.6, 5.7, SLATE, { over: 0.02, hip: [false, false], gable: WHITE });
    for (const n of [t0, t1]) turret(site, ...f.p(far, n), y, 15.5);
    // Low side rooms in the corners by the crossing.
    for (const [n0, n1] of [[-37.8, -33.7], [-52.6, -47.4]] as const) {
      const [c, d] = s > 0 ? [M + WIDE, 24.7] : [-15, M - WIDE];
      const room = f.rect(c, d, n0, n1);
      around(site, room, (face) => face.row(0, face.length, Math.max(1, Math.round(face.length / 2.6)), y, y + 4.4, WHITE, lancet(0.9, y + 1.3, y + 3.5)));
      sweep(mesh, room, true, band(y + 4.2, 0.4, 0.2), LEDGE);
      mesh.floor(room, y + 4.5, LEAD);
      for (const u of [c + (s > 0 ? 9 : 1.6)]) pinnacle(site, ...f.p(u, n0 < -50 ? n0 - 0.2 : n1 + 0.2), y, 0.9, 4.9, 1.8, f.u);
    }
  }

  apse(site, f, y);
  tower(site, f, y);
}

/** A round window with six petals. */
function rose(face: Face, u: number, y: number, r: number): void {
  const { details } = face.work;
  const disc = (cu: number, cy: number, q: number, n: number, p: Paint): void => {
    const c = details.vertex(face.at(cu, cy, n), [0, 0], p);
    for (let i = 0; i <= 14; i++) details.vertex(face.at(cu + Math.cos((i / 7) * Math.PI) * q, cy + Math.sin((i / 7) * Math.PI) * q, n), [0, 0], p);
    for (let i = 1; i <= 14; i++) details.triangle(c, c + i, c + i + 1);
  };
  disc(u, y, r * 1.25, 0.05, LEDGE);
  for (let i = 0; i < 6; i++) disc(u + Math.cos((i / 3) * Math.PI) * r * 0.66, y + Math.sin((i / 3) * Math.PI) * r * 0.66, r * 0.32, 0.1, paint('#40484a'));
  disc(u, y, r * 0.28, 0.1, paint('#40484a'));
}

function turret(site: Site, x: number, z: number, y: number, high: number): void {
  const { mesh } = site;
  mesh.turned(x, z, [[1.1, y], [1.1, y + 1.1], [0.95, y + 1.3], [0.95, y + high - 0.4], [1.15, y + high - 0.2], [1.15, y + high]], 8, WHITE);
  mesh.turned(x, z, [[1.05, y + high], [0.05, y + high + 8]], 8, WHITE);
  put(site, 'finial', 'white', x, y + high + 7.6, z, 0, 1.1);
}

/** The rounded east end. */
function apse(site: Site, f: Frame, y: number): void {
  const { mesh } = site;
  const points: Ring = Array.from({ length: 8 }, (_, i) => {
    const a = (i / 7) * Math.PI;
    return f.p(M + Math.cos(a) * 5.4, -63.8 - Math.sin(a) * 5.7);
  });
  for (let i = 0; i < 7; i++) {
    const face = new Face(site, points[i]!, points[i + 1]!);
    face.bay(0, face.length, y, y + 13, WHITE, lancet(1.15, y + 2.6, y + 11));
    if (i) buttress(face, 0, y, 11, 1.3, 0.7);
  }
  sweep(mesh, points, false, band(y + 12.8, 0.5, 0.3), LEDGE);
  const [ax, az] = f.p(M, -63.8);
  for (let i = 0; i < 7; i++) {
    const [p, q] = [points[i]!, points[i + 1]!];
    slope(mesh, [[p[0], y + 13.2, p[1]], [q[0], y + 13.2, q[1]], [ax, y + 18.8, az]], [q[0] - p[0], q[1] - p[1]], SLATE);
  }
}

function tower(site: Site, f: Frame, y: number): void {
  const { mesh, details } = site;
  const n = -4.9;
  const h = 5.4;
  const square = (q: number): Ring => f.rect(M - q, M + q, n - q, n + q);
  around(site, square(h), (face, i) => {
    const l = face.length;
    // Rings run front, right, back, left. The back meets the nave.
    face.bay(0, l, y, y + 8, WHITE, i === 2 ? undefined : { w: 3.6, sill: y + 0.02, head: y + 6.6, arch: 'pointed', fill: 'door', bars: [4, 5], border: 0.4, depth: 1.4 });
    face.row(l * 0.12, l * 0.88, 2, y + 8, y + 17.4, WHITE, lancet(1.5, y + 9.4, y + 15.6));
    face.row(l * 0.12, l * 0.88, 2, y + 17.4, y + 26.6, WHITE, { ...lancet(1.7, y + 18.6, y + 25), fill: 'louvres', frame: paint('#8b8d88', 'plain', 'charcoal') });
    for (const [a, b] of [[0, l * 0.12], [l * 0.88, l]] as const) face.quad(a, b, y + 8, y + 26.6, 0, WHITE);
    for (const u of [0.75, l - 0.75]) {
      face.box(u - 0.75, u + 0.75, y, y + 9, 0, 1.5, WHITE, undefined, false);
      face.box(u - 0.7, u + 0.7, y + 9, y + 18, 0, 1, WHITE, undefined, false);
      face.box(u - 0.65, u + 0.65, y + 18, y + 26.6, 0, 0.55, WHITE, undefined, false);
    }
    // A pointed gable over each door.
    if (i !== 2) {
      face.rake(l / 2 - 2.7, y + 5.6, l / 2, y + 9.4, 0.3, 0, 0.5, LEDGE);
      face.rake(l / 2, y + 9.4, l / 2 + 2.7, y + 5.6, 0.3, 0, 0.5, LEDGE);
    }
    battlements(face, y + 27.2, 0.1);
  });
  for (const [h0, t] of [[8, 0.5], [17.2, 0.5]] as const) sweep(mesh, square(h), true, band(y + h0, t, 0.3), LEDGE);
  sweep(mesh, square(h), true, band(y + 26.4, 0.8, 0.45), LEDGE);
  mesh.floor(square(h), y + 27.2, LEAD);
  for (const p of square(h - 0.1)) {
    pinnacle(site, ...p, y + 26.8, 1.5, 4, 5.6, f.u);
    mesh.box(...p, ...f.u, 1.7, 1.7, y + 26.6, y + 28.4, WHITE);
  }
  // More spikes between the corners make a ring round the foot of the spire.
  square(h - 0.1).forEach((p, i, all) => {
    const q = all[(i + 1) % 4]!;
    for (const t of [0.3, 0.7]) pinnacle(site, mix(p[0], q[0], t), mix(p[1], q[1], t), y + 27.4, 0.8, 1.7, 3.2, f.u);
  });
  // The eight-sided spire, 63 m to the tip.
  const [cx, cz] = f.p(M, n);
  const yaw = Math.atan2(f.u[1], f.u[0]) + Math.PI / 8;
  const eight = (r: number): Ring => Array.from({ length: 8 }, (_, i): P => {
    const a = yaw - (i / 8) * Math.PI * 2;
    return [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
  });
  mesh.walls(eight(4.7), y + 27.2, y + 29.4, WHITE);
  const levels: P[] = [[4.75, 29.4], [3.62, 37.6], [2.5, 45.8], [1.35, 54.2], [0.16, 62]];
  for (let i = 0; i + 1 < levels.length; i++) {
    const [[r0, h0], [r1, h1]] = [levels[i]!, levels[i + 1]!];
    mesh.loft(eight(r0), y + h0, eight(r1), y + h1, WHITE);
    if (i) sweep(mesh, eight(r0), true, [[0, y + h0 - 0.2], [0.16, y + h0 - 0.1], [0.16, y + h0 + 0.14], [0, y + h0 + 0.3]], LEDGE);
  }
  for (const [k, p] of eight(4.75).entries()) {
    const tip = eight(0.16)[k]!;
    const at = (t: number): V3 => [mix(p[0], tip[0], t), y + mix(29.4, 62, t), mix(p[1], tip[1], t)];
    mesh.tube([at(0), at(0.5), at(1)], (t) => 0.14 - t * 0.06, 4, LEDGE);
    // Crockets, the small leaves up each edge.
    for (let j = 1; j < 16; j++) details.box(at(j / 17)[0], at(j / 17)[2], 1, 0, 0.3 - j * 0.009, 0.3 - j * 0.009, at(j / 17)[1], at(j / 17)[1] + 0.26, WHITE);
  }
  // Gabled openings low on the spire.
  for (let i = 0; i < 4; i++) {
    const a = Math.atan2(f.u[1], f.u[0]) + (i * Math.PI) / 2;
    const d: P = [Math.cos(a), Math.sin(a)];
    const at = (out: number, side: number): P => [cx + d[0] * out + d[1] * side, cz + d[1] * out - d[0] * side];
    const face = new Face(site, at(4.55, 0.95), at(4.55, -0.95));
    const front = face.nx * d[0] + face.nz * d[1] > 0 ? face : new Face(site, at(4.55, -0.95), at(4.55, 0.95));
    front.bay(0, 1.9, y + 30, y + 33.2, WHITE, { ...lancet(0.9, y + 30.5, y + 32.8), fill: 'louvres', frame: paint('#8b8d88', 'plain', 'charcoal') });
    front.triangle([0, y + 33.2], [1.9, y + 33.2], [0.95, y + 35.6], 0, WHITE);
    front.rake(-0.1, y + 33.1, 0.95, y + 35.6, 0.16, -1.9, 0.12, LEDGE);
    front.rake(0.95, y + 35.6, 2, y + 33.1, 0.16, -1.9, 0.12, LEDGE);
    for (const u of [0, 1.9]) {
      const [p, q] = [front.xz(u, 0), front.xz(u, -1.6)];
      (u ? new Face(site, p, q) : new Face(site, q, p)).quad(0, 1.6, y + 30, y + 33.2, 0, WHITE);
    }
  }
  mesh.turned(cx, cz, [[0.3, y + 61.6], [0.36, y + 62], [0.1, y + 62.3], [0.06, y + 63.6]], 8, LEDGE);
  mesh.box(cx, cz, ...f.u, 0.9, 0.1, y + 62.95, y + 63.1, LEDGE, LEDGE, true);
}

export default {
  models: [{ name: "Saint Andrew's Cathedral", tile: '117_119', build: cathedral }],
  corrections: {
    '555f0f64': { hide: true, ignoreParts: true, why: "St Andrew's Cathedral is modelled by hand" },
    f346c8f6: { hide: true, why: 'A slab on the lawn, mapped 1 m high' },
    '4245a51b': { hide: true, why: 'A slab on the lawn, mapped 1 m high' },
    '0c759b0b': { height: 3.6, look: { kind: 'block', wall: 'lobby', street: null, colour: '#c9c8c0', roof: 'flat' }, why: 'Low glass pavilion in front of the cathedral' },
  },
} satisfies Landmark;
