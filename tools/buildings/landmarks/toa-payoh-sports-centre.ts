/**
 * Toa Payoh Stadium and Sports Hall as they were before they closed for rebuilding: the round hall,
 * the table tennis academy beside it, the grandstand, and what stands around the running track.
 * The track and the pitch themselves are in the `sports` layer: see tools/sports.
 *
 * Positions follow the mapped outlines, shapes and colours follow photographs, heights are estimates.
 */
import { ACADEMY, COURTS, FINISH, HALL, LONG_JUMP, PITCH, STADIUM, STAND, TRACK, TRACK_WIDTH, on, type Plot } from '../../../src/modules/sports/layout.ts';
import { lettering } from '../../hdb/kit.ts';
import { BLUE, CONCRETE, DARK, Frame, GREY, NAVY, PALE, RED, SLATE, SOLAR, STEEL, WORN, YELLOW, arch, fence, inTile, masts } from '../../sports/kit.ts';
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint } from './kit.ts';

const TILE = '117_135';
const to = inTile(TILE);
const HEDGE_GREEN = paint('#3c5a47');
const ROOF_GREEN: Paint = { facade: 'metal', colour: '#93ab84' };
const PANEL = paint('#bdb29a');

/** The ring of the hall is a drum on twelve slanting legs, wider at the top than at the foot. */
function hall(site: Site): void {
  const { mesh, details } = site;
  const [cx, cz] = to(HALL.middle);
  const y = groundAt(site, cx, cz);
  const R = HALL.radius;
  const at = (a: number, r: number, h: number): V3 => [cx + Math.cos(a) * r, y + h, cz - Math.sin(a) * r];
  const SIDES = 72;
  const profile = (p: Paint, points: P[], repeat: P = [1, 1]): void => mesh.turned(cx, cz, points.map(([r, h]): P => [r, y + h]), SIDES, p, repeat);

  // Foyers, set far back in the shade below the drum.
  profile({ facade: 'lobby', colour: '#8f8b80' }, [[21.5, 0], [21.5, 4.2]], [17, 1]);
  mesh.turned(cx, cz, [[21.5, y + 4.2], [28.4, y + 4.5]].map(([r, h]): P => [r!, h!]).reverse().map(([r, h]): P => [r, h]), SIDES, WORN);
  profile(WORN, [[21.5, 4.05], [28.4, 4.35]]);
  // A sloping skirt, a white ring, panels, a strip of windows, and the tall band under the roof.
  profile(PALE, [[27.6, 4.3], [28.9, 5.9], [29.1, 5.9], [29.1, 6.6], [28.5, 6.6]]);
  profile(PANEL, [[28.4, 6.6], [28.4, 10.5]]);
  profile({ facade: 'ribbon', colour: '#53524c', accent: 'charcoal' }, [[28.3, 10.5], [28.3, 11.5]], [20, 0.5]);
  profile(PALE, [[28.4, 11.5], [28.9, 11.5], [28.9, 11.8], [29.3, 13.9], [R, 14], [R, 14.7], [29.5, 14.7], [29.2, 14.3]]);
  // A shallow dome of pale sheet.
  profile({ facade: 'metal', colour: '#bdbbb2' }, [[29.2, 14.3], [22, 15.1], [14, 15.7], [7, 16], [0, 16.1]], [40, 8]);
  // Dark solar panels in a broad ring, with a gap to walk through.
  for (const [a0, a1] of [[0.35, 1.52], [1.62, 2.8]] as P[]) {
    const rows = [[26.5, 14.75], [15.5, 15.75]].map(([r, h]) => Array.from({ length: 13 }, (_, i): V3 => at(a0 + ((a1 - a0) * i) / 12, r!, h!)));
    mesh.sheet(rows, SOLAR, [9, 2]);
  }

  // White posts between the panels.
  const BAYS = 24;
  for (let i = 0; i < BAYS; i++) {
    const a = ((i + 0.5) / BAYS) * Math.PI * 2;
    const [x, , z] = at(a, 28.55, 0);
    mesh.box(x, z, Math.sin(a), Math.cos(a), 0.42, 0.42, y + 6.6, y + 11.6, PALE);
    // Fine joints in each panel.
    for (const t of [0.25, 0.5, 0.75]) {
      const b = ((i + 0.5 + t) / BAYS) * Math.PI * 2;
      const [px, , pz] = at(b, 28.42, 0);
      details.box(px, pz, Math.sin(b), Math.cos(b), 0.05, 0.05, y + 6.6, y + 10.5, WORN);
    }
  }
  // Slanting legs that taper upwards.
  for (let i = 0; i < 12; i++) {
    const a = ((i + 0.25) / 12) * Math.PI * 2;
    const [tx, tz] = [-Math.sin(a), -Math.cos(a)];
    const cut = (r0: number, r1: number, h: number, half: number): V3[] => ([[r0, -half], [r1, -half], [r1, half], [r0, half], [r0, -half]] as P[]).map(([r, s]): V3 => {
      const [x, , z] = at(a, r, h);
      return [x + tx * s, y + h, z + tz * s];
    });
    mesh.sheet([cut(28.6, 32, 0, 0.55), cut(25.4, 28, 4.6, 0.38)], PALE, [1, 1], true);
  }
  // Its name, round the side that faces the road.
  const words = 'TOA PAYOH SPORTS HALL';
  [...words].forEach((letter, i) => {
    const a = Math.PI * 0.56 - ((i - words.length / 2) * 0.62) / 29.1;
    const [x, , z] = at(a, 29.1, 0);
    lettering(details, letter, x, z, { nx: Math.cos(a), nz: -Math.sin(a) }, y + 5.85, 0.82, { ...PALE, accent: 'charcoal' });
  });
  // Flagpoles beside the way in.
  for (let i = 0; i < 9; i++) {
    const [x, z] = to([30012 + i * 2.4, 34757.4 + i * 0.35]);
    mesh.turned(x, z, [[0.06, y], [0.03, y + 10.5]], 6, STEEL);
    details.turned(x, z, [[0.18, y], [0.18, y + 0.12]], 8, CONCRETE);
    if (i % 4 === 1) {
      const flag = (d: number, h: number): V3 => [x + d, y + 8.9 + h - d * 0.12, z + Math.sin(d * 3) * 0.12];
      const cloth = [0, 0.45, 0.9, 1.35, 1.7];
      details.sheet([cloth.map((d) => flag(d, 0)), cloth.map((d) => flag(d, 0.6))], paint('#dcdad3'), [1, 1], true);
      details.sheet([cloth.map((d) => flag(d, 0.6)), cloth.map((d) => flag(d, 1.2))], i === 1 ? RED : BLUE, [1, 1], true);
    }
  }
}

/** Offices and training halls beside the round hall. */
function academy(site: Site): void {
  const { mesh, details } = site;
  const y = groundAt(site, ...to([30078, 34712]));
  const ring = (points: (readonly [number, number])[]): P[] => points.map(to);
  const south = ring([[30066, 34697], [30069.5, 34691.6], [30082.1, 34690.2], [30098.8, 34713.9], [30084.4, 34724], [30076, 34712]]);
  mesh.prism(south, y, y + 11, { facade: 'punched', colour: '#d9d8d3', accent: 'charcoal' }, CONCRETE);
  mesh.prism(south, y + 11, y + 11.8, PALE, CONCRETE);
  const north = ring(ACADEMY.slice(3));
  mesh.prism(north, y, y + 6, { facade: 'panels', colour: '#c9c6bb' }, CONCRETE);
  // A curved roof of pale green sheet over the training hall.
  const f = new Frame(site, TILE, { middle: [30074, 34727], along: [Math.cos(2.62), Math.sin(2.62)], long: 34, wide: 26 });
  f.roof(mesh, [-13, 17], arch([-14, 6.4], [13, 7.2], 2.2, 12), ROOF_GREEN);
  // Two training courts under blue roofs.
  for (const court of COURTS) {
    const c = new Frame(site, TILE, court);
    const [l, w] = [court.long / 2, court.wide / 2];
    c.extrude(mesh, [-l - 0.4, l + 0.4], [[-w, 4.5], [0, 5.7], [w, 4.5], [w, 4.35], [0, 5.55], [-w, 4.35]], { facade: 'metal', colour: '#2f74c4' }, null);
    for (const u of [-l + 0.3, -l / 3, l / 3, l - 0.3]) {
      for (const v of [-w + 0.25, w - 0.25]) c.post(mesh, u, v, 0, 4.4, 0.09, PALE);
      for (const s of [-1, 1]) details.tube([c.point(u, s * (w - 0.2), 4.3), c.point(u, 0, 5.45)], 0.06, 5, PALE);
    }
  }
}

const ROWS = { count: 10, deep: 0.8, rise: 0.4, first: 1.1, front: 5.6 };

function grandstand(site: Site): void {
  const { mesh, details } = site;
  const f = new Frame(site, TILE, STAND);
  const half = STAND.long / 2;
  const top = ROWS.first + ROWS.count * ROWS.rise;
  const back = ROWS.front - ROWS.count * ROWS.deep;
  const parts: P[] = [[-half, -12.5], [-10.5, 10.5], [12.5, half]];
  for (let r = 0; r < ROWS.count; r++) {
    const y = ROWS.first + r * ROWS.rise;
    const v = ROWS.front - r * ROWS.deep;
    f.block(mesh, [-half, half], [v - ROWS.deep, v], [r ? y : 0, y + ROWS.rise], CONCRETE, WORN, false);
    for (const [i, [u0, u1]] of parts.entries()) {
      if (i === 1) {
        // Blue seats, each by itself, in the middle block.
        for (let u = u0 + 0.3; u < u1 - 0.2; u += 0.55) {
          if (Math.abs(u) < 0.6) continue;
          f.block(details, [u - 0.21, u + 0.21], [v - 0.5, v - 0.08], [y + ROWS.rise + 0.3, y + ROWS.rise + 0.35], BLUE, BLUE, false);
          f.block(details, [u - 0.21, u + 0.21], [v - 0.54, v - 0.5], [y + ROWS.rise + 0.3, y + ROWS.rise + 0.62], NAVY, NAVY, false);
        }
      } else {
        f.block(details, [u0 + 0.7, u1 - 0.7], [v - 0.4, v - 0.02], [y + ROWS.rise, y + ROWS.rise + 0.05], PALE);
      }
    }
    for (const u of [-half + 0.6, -28, -11.5, 0, 11.5, 28, half - 0.6]) {
      f.block(details, [u - 0.5, u + 0.5], [v - ROWS.deep * 0.55, v + 0.04], [y + ROWS.rise / 2, y + ROWS.rise + 0.03], paint('#c7b23c'));
    }
  }
  for (const u of [-half - 0.15, half + 0.15]) {
    for (let r = 0; r < ROWS.count; r += 2) {
      const v = ROWS.front - r * ROWS.deep;
      f.block(mesh, [u - 0.15, u + 0.15], [v - ROWS.deep * 2, v], [0, ROWS.first + (r + 2) * ROWS.rise + 0.7], PALE);
    }
  }
  // Rooms below the seats, and the walkway along the back.
  f.block(mesh, [-half, half], [-5.6, back], [0, top], { facade: 'breeze', colour: '#cfccc2' }, CONCRETE, false);
  for (const h of [0.55, 1.05]) f.block(details, [-half, half], [-5.6, -5.54], [top + h, top + h + 0.05], STEEL);
  for (let u = -half; u <= half; u += 1.9) f.block(details, [u - 0.025, u + 0.025], [-5.6, -5.55], [top, top + 1.1], STEEL);
  // Columns at the back carry long beams and a thin roof that rises towards the field.
  const roof = (v: number): number => 8.5 + (v + 6.4) * 0.09;
  for (let i = 0; i <= 14; i++) {
    const u = -half + 1 + (i * (STAND.long - 2)) / 14;
    f.block(mesh, [u - 0.17, u + 0.17], [-3.2, -2.75], [top, roof(-3)], PALE);
    f.extrude(details, [u - 0.09, u + 0.09], [[-6.3, roof(-6.3) - 0.22], [-3, roof(-3)], [5.6, roof(5.6)], [5.6, roof(5.6) - 0.14], [-3, roof(-3) - 0.65]], PALE);
  }
  f.roof(mesh, [-half - 0.8, half + 0.8], [[-6.5, roof(-6.5)], [6, roof(6)]], PALE, PALE, 0.2);
  f.roof(mesh, [-half + 1, half - 1], [[-5.9, roof(-5.9) + 0.26], [5.2, roof(5.2) + 0.26]], SOLAR, SLATE, 0.05);
  // Its name, towards the car park.
  f.block(mesh, [-12, 12], [-5.85, -5.6], [top - 1.3, top - 0.1], NAVY);
  const [lx, lz] = f.at(0, -5.85);
  lettering(details, 'TOA PAYOH STADIUM', lx, lz, { nx: -f.right[0], nz: -f.right[1] }, f.y + top - 1.15, 0.9, { ...NAVY, accent: 'white' });
}

/** Low steps on the far side of the track. */
function farSteps(site: Site): void {
  const f = new Frame(site, TILE, { ...STAND, middle: on(TRACK as Plot, -20, 63.5), long: 29.6, wide: 4 });
  for (let r = 0; r < 5; r++) f.block(site.mesh, [-14.8, 14.8], [-2 + r * 0.8, -1.2 + r * 0.8], [0, 0.4 + r * 0.38], CONCRETE, WORN, false);
  for (const u of [-14.5, 0, 14.5]) site.details.tube([f.point(u, -2, 1.3), f.point(u, 1.6, 2.95)], 0.025, 5, STEEL);
}

/** Goals, corner flags, benches, the high jump, hurdles waiting on the grass, and the scoreboard. */
function furniture(site: Site): void {
  const { mesh, details } = site;
  const f = new Frame(site, TILE, PITCH);
  const [l, w] = [PITCH.long / 2, PITCH.wide / 2];
  const NET = paint('#c9ccc8');
  for (const end of [-1, 1]) {
    const u = end * l;
    for (const v of [-3.66, 3.66]) {
      mesh.tube([f.point(u, v, 0), f.point(u, v, 2.44)], 0.06, 8, PALE);
      details.tube([f.point(u, v, 2.44), f.point(u + end * 0.9, v, 2.44), f.point(u + end * 2, v, 0.05), f.point(u, v, 0.05)], 0.03, 5, PALE);
    }
    mesh.tube([f.point(u, -3.66, 2.44), f.point(u, 3.66, 2.44)], 0.06, 8, PALE);
    // The net stops a bike, but only from the side it hangs on.
    const net = [f.at(u, -3.66), f.at(u + end * 2, -3.66), f.at(u + end * 2, 3.66), f.at(u, 3.66)];
    net.slice(1).forEach((q, i) => site.blockers.walls.push([...net[i]!, ...q, f.y - 1, f.y + 2.4]));
    // It is drawn as thin threads that show from both sides.
    const drape: P[] = [[0, 2.44], [0.9, 2.44], [1.45, 1.25], [2, 0.05]];
    const thread = (a: V3, b: V3, c: V3, d: V3): void => {
      details.quad(a, b, c, d, NET);
      details.quad(b, a, d, c, NET);
    };
    for (let v = -3.6; v <= 3.61; v += 0.3) {
      drape.slice(1).forEach(([d, h], i) => {
        const [d0, h0] = drape[i]!;
        thread(f.point(u + end * d0, v - 0.006, h0), f.point(u + end * d0, v + 0.006, h0), f.point(u + end * d, v + 0.006, h), f.point(u + end * d, v - 0.006, h));
      });
    }
    for (let t = 0.1; t < 1; t += 0.1) {
      const [d, h] = t < 0.25 ? [t * 3.6, 2.44] : [0.9 + ((t - 0.25) / 0.75) * 1.1, 2.44 - ((t - 0.25) / 0.75) * 2.4];
      thread(f.point(u + end * d, -3.66, h - 0.006), f.point(u + end * d, 3.66, h - 0.006), f.point(u + end * d, 3.66, h + 0.006), f.point(u + end * d, -3.66, h + 0.006));
    }
    for (const v of [-w, w]) {
      details.tube([f.point(u, v, 0), f.point(u, v, 1.5)], 0.015, 5, YELLOW);
      details.sheet([[f.point(u, v, 1.2), f.point(u - end * 0.36, v, 1.24)], [f.point(u, v, 1.5), f.point(u - end * 0.36, v, 1.46)]], RED, [1, 1], true);
    }
  }
  const t = new Frame(site, TILE, TRACK as Plot);
  const inner = -(TRACK.inner + TRACK_WIDTH);
  // Shelters for the two teams, on the grass in front of the stand.
  for (const u of [-13, 9]) {
    const v = inner - 2.1;
    t.block(mesh, [u - 3, u + 3], [v - 0.5, v - 0.42], [0, 2], { facade: 'plain', colour: '#c3d0d6' });
    t.extrude(mesh, [u - 3, u + 3], [[v - 0.5, 2], [v + 0.5, 2.15], [v + 0.5, 2.1], [v - 0.5, 1.94]], PALE);
    for (const s of [-3, 3]) t.block(mesh, [u + s - 0.03, u + s + 0.03], [v - 0.5, v + 0.35], [0, 2.05], { facade: 'plain', colour: '#c3d0d6' });
    t.block(details, [u - 2.8, u + 2.8], [v - 0.4, v], [0.4, 0.46], BLUE);
  }
  // High jump inside the northern bend: a mat, two stands and the bar.
  t.block(mesh, [63.8, 67], [-3, 3], [0.05, 0.75], NAVY, BLUE);
  for (const v of [-2.05, 2.05]) {
    t.post(mesh, 63.4, v, 0, 2.3, 0.03, PALE, 6);
    t.block(details, [63.15, 63.65], [v - 0.25, v + 0.25], [0, 0.05], GREY);
  }
  details.tube([t.point(63.4, -2, 1.55), t.point(63.4, 2, 1.55)], 0.016, 6, RED);
  // Hurdles in a row beside the back straight.
  for (let i = 0; i < 7; i++) {
    const [u, v] = [-30 + i * 1.6, TRACK.inner + TRACK_WIDTH + 2.6];
    for (const s of [-0.58, 0.58]) details.tube([t.point(u + s, v + 0.6, 0.03), t.point(u + s, v, 0.03), t.point(u + s, v, 0.95)], 0.018, 5, STEEL);
    details.quad(t.point(u + 0.6, v, 0.88), t.point(u - 0.6, v, 0.88), t.point(u - 0.6, v, 0.98), t.point(u + 0.6, v, 0.98), PALE);
    details.quad(t.point(u - 0.6, v, 0.88), t.point(u + 0.6, v, 0.88), t.point(u + 0.6, v, 0.98), t.point(u - 0.6, v, 0.98), PALE);
  }
  // The judges' steps at the finish, and the board at the northern end.
  for (let r = 0; r < 6; r++) t.block(mesh, [FINISH - 0.6, FINISH + 0.6], [inner - 1.4 - r * 0.45, inner - 0.95 - r * 0.45], [r * 0.36 + 0.3, r * 0.36 + 0.36], RED, RED, true);
  for (const u of [FINISH - 0.6, FINISH + 0.6]) details.tube([t.point(u, inner - 0.95, 0), t.point(u, inner - 3.6, 2.2), t.point(u, inner - 3.6, 0)], 0.03, 5, STEEL);
  for (const v of [-11, -5]) t.post(mesh, 92, v, 0, 5.6, 0.13, GREY);
  t.block(mesh, [91.75, 92.1], [-12.5, -3.5], [2.4, 5.8], DARK);
  const [bx, bz] = t.at(91.75, -8);
  const face = { nx: -t.along[0], nz: -t.along[1] };
  lettering(details, 'HOME 2 - 1 AWAY', bx, bz, face, t.y + 3.1, 0.85, { ...DARK, accent: 'ochre' }, 8.2);
  lettering(details, 'TOA PAYOH', bx, bz, face, t.y + 4.7, 0.8, { ...DARK, accent: 'white' });
  // Boards along the long jump pit.
  const j = new Frame(site, TILE, LONG_JUMP);
  for (const s of [-1.6, 1.6]) j.block(details, [LONG_JUMP.long / 2 + 0.6, LONG_JUMP.long / 2 + 0.9 + LONG_JUMP.pit], [s - 0.06, s + 0.06], [0, 0.06], CONCRETE);
}

export default {
  models: [{
    name: 'Toa Payoh Stadium and Sports Hall', tile: TILE,
    build(site) {
      hall(site);
      academy(site);
      grandstand(site);
      farSteps(site);
      furniture(site);
      masts(site, TILE, true);
      fence(site, TILE, [...STADIUM.slice(1), STADIUM[0]!], {
        height: 1.9, p: HEDGE_GREEN,
        gates: [{ at: [30157.4, 34810.3], wide: 9 }, { at: [30240, 34824], wide: 8 }, { at: [30101, 34707], wide: 9 }],
      });
    },
  }],
  corrections: Object.fromEntries([
    '275c7f9d', '31f937ec', '9027f71d', 'a46a4028', 'c4b793c6', 'f901a731', 'de68683e', '7e25bed2', '886bbd34', '474cdffe', '4f440b71', '6fec2d28',
    '4fdcef98', '363b5059', '54fd1c04', '25bfdb89', '9be79473', '6b9ff61e', '9f41e97b', 'a8b3eb00', 'd24838c4', '31ec556e', 'd513d191', '7d264ed9', '9b54a2c2',
  ].map((id) => [id, { hide: true, why: 'Modelled by hand, or part of the building site that replaced the stadium' }])),
} satisfies Landmark;
