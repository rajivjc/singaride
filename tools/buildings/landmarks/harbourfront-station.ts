/**
 * The entrance of HarbourFront station on the north side of Telok Blangah Road, from street
 * photos: a grey building with a curved front on top of a wall of creepers, a covered walk along
 * the top of that wall with stairs down to the bus stop, a second covered walk at its foot that
 * goes on round two rain trees, and behind it the blue and white back, the ways in and out of
 * the car park, a mound of grass and a mast of floodlights.
 *
 * In life the car park and the station stand on a terrace some three metres above the road. The
 * land here is level, so the terrace is only as deep as the walk on it and falls away behind.
 * Guessed: how deep the building is, its west end, and the height of the mast.
 */
import { lettering } from '../../hdb/kit.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { inset, orient, type P, type Ring } from '../shape.ts';
import { lowest, sides, spot, type Side } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { mix, paint, steps } from './kit.ts';
import { streetBy } from './marina-kit.ts';
import { curve, on, type Curve } from './orchard-kit.ts';
import { railing, sweep } from './sentosa-kit.ts';

const PANELS = paint('#c3c7c8');
const BLUE = paint('#27479a');
const JOINT = paint('#6d7476');
const SLATS = paint('#b4b8b8', 'metal');
const GLASS = paint('#5b6a6e', 'curtain', 'aluminium', 3);
const DARK = paint('#33373a');
const SLAB = paint('#6f7678', 'metal');
const SOFFIT = paint('#a7adae', 'metal');
const CONCRETE = paint('#aaa69b');
/** The lower wall, dark with age. */
const STAINED = paint('#77736a');
/** The thin edge of the walkway roofs. */
const LAMP = paint('#f2e3bd', 'plain', 'lamp');
const EDGE = paint('#c4bba3');
const CREAM = paint('#cbc3ad');
const IVY = paint('#93b870', 'planting', 'moss');
const GRASS = paint('#dfe39a', 'planting', 'olive');
const WHITE = paint('#d9dbd8', 'metal');
const SHEET = paint('#8fa198', 'metal');
const ORANGE = paint('#dd6a1f', 'metal');
const YELLOW = paint('#e0a020', 'metal');
const BLACK = paint('#2c2f31', 'metal');

/** From metres east and north on the national grid to metres in tile 103_107. */
const at = (e: number, n: number): P => [e - 26368, 27648 - n];
const line = (list: readonly (readonly [number, number])[]): P[] => list.map(([e, n]) => at(e, n));

/** The front of the building from west to east, then its back from east to west. */
const FRONT = [[26549, 27619.3], [26554, 27616.8], [26560, 27614.6], [26566, 27612.9], [26573, 27611.8], [26580, 27611.4]] as const;
const BACK = [[26580, 27617.6], [26573, 27618.3], [26562, 27620]] as const;
/** Where the curved front with its long window ends, and where the louvres begin. */
const [SOLID, VENTS] = [26566, 26573];
/** Top of the terrace above the road. */
const TERRACE = 2.7;

/** The face of the wall, a little north of the footpath, with a notch for the stairs. */
const FACE = [[26491, 27627.4], [26515.6, 27617.3], [26515.9, 27618.1], [26525.2, 27614.2], [26524.9, 27613.4], [26534.6, 27609.4], [26546, 27608.7], [26580, 27608]] as const;
const REAR = [[26583, 27611], [26580, 27612.5], [26549, 27620.5], [26537, 27616.8], [26493.4, 27633.2]] as const;

/** The middle of the walk along the top, and of the one at the foot. */
const TOP_WALK = [[26492.6, 27630.2], [26536, 27612.8], [26547, 27613.4]] as const;
const FOOT_WALK = [[26508.5, 27618.3], [26530.1, 27608.8], [26536, 27606.4], [26546.6, 27606.4], [26558.3, 27606.6], [26567.3, 27606.2], [26575.8, 27605.8], [26584.2, 27605], [26592.5, 27604.2]] as const;
const LOOP = [[26596, 27606.4], [26596, 27609.5], [26594.8, 27615], [26592, 27618.2], [26587, 27619.4], [26573.5, 27620.9], [26557, 27624.8]] as const;

function building(site: Site): void {
  const { mesh, details, blockers } = site;
  const ring = orient(line([...FRONT, ...BACK]));
  const y = lowest(site, ring);
  const [floor, sill, head, band, roof] = [y + 3, y + 3.9, y + 5.7, y + 8, y + 8.7];
  const middle = (s: Side): number => 26368 + (s.a[0] + s.b[0]) / 2;
  for (const s of sides(ring)) {
    const e = middle(s);
    const south = s.n[1] > 0.5;
    const north = s.n[1] < -0.5;
    mesh.wall(s.a, s.b, y - 0.3, floor, north ? GLASS : DARK);
    if (south && e < SOLID) {
      // A sloping rail in front, a long window set back, and a deep white band above it.
      panels(site, s, 0, floor, sill, PANELS);
      mesh.quad(...ledge(s, 0, -0.7, sill), CONCRETE);
      mesh.wall(spot(s, 0, -0.7), spot(s, s.length, -0.7), sill, head + 0.1, GLASS);
      mesh.quad(...ledge(s, -0.7, 0.35, head, true), SOFFIT);
      panels(site, s, 0.35, head, band, PANELS);
      mesh.quad(...ledge(s, 0.35, -1, band), SLAB);
    } else {
      const vents = south && e > VENTS;
      if (vents) mesh.wall(s.a, s.b, floor, band, DARK);
      else panels(site, s, 0, floor, band, north && e < VENTS && e > 26562 ? BLUE : PANELS);
      if (vents) for (let h = floor + 0.1; h < band - 0.1; h += 0.36) {
        const [x, z] = spot(s, s.length / 2, 0.05);
        mesh.box(x, z, s.t[0], s.t[1], s.length, 0.14, h, h + 0.24, SLATS, SLATS, true);
      }
      mesh.quad(...ledge(s, 0, -1, band), SLAB);
    }
  }
  // The ends of the band where it meets the flat part and the west end.
  const front = sides(line(FRONT)).slice(0, -1);
  const [first, last] = [front[0]!, front[2]!];
  for (const [s, u] of [[first, 0], [last, last.length]] as const) for (const flip of [false, true]) {
    const [p, q] = [spot(s, u, -0.7), spot(s, u, 0.35)];
    mesh.wall(...(flip ? [q, p] : [p, q]) as [P, P], u ? head : sill, band, PANELS);
  }
  mesh.walls(inset(ring, 0.9), band, roof, DARK);
  mesh.prism(inset(ring, -1), roof, roof + 0.38, SLAB, paint('#8b9193', 'roof'), true);
  blockers.rings.push({ points: ring, bottom: y - 1, top: roof });

  // A low roof over the way in at the back of the west end.
  const porch = orient(line([[26549, 27620], [26562, 27620.4], [26562, 27623.6], [26549, 27625.4]]));
  mesh.prism(porch, y + 3.2, y + 3.55, WHITE, paint('#8b9193', 'roof'), true);

  // The name on a dark board at the west end of the front and on the east end.
  const board = paint('#24383a', 'metal', 'white');
  const name = (s: Side, u: number, out: number, long: number): void => {
    const [x, z] = spot(s, u, out + 0.07);
    details.box(x, z, s.t[0], s.t[1], long, 0.14, band - 1.25, band - 0.45, board, board, true);
    const [lx, lz] = spot(s, u, out + 0.15);
    lettering(details, 'HARBOURFRONT', lx, lz, { nx: s.n[0], nz: s.n[1] }, band - 1.12, 0.54, board, long - 0.5);
  };
  name(first, first.length * 0.55, 0.35, 4.6);
  const east = sides(ring).find((s) => s.n[0] > 0.8)!;
  name(east, east.length / 2, 0, 4.4);
}

/** A wall of large flat panels, some 1.3 m wide and 0.9 m high, with dark joints between them. */
function panels({ mesh, details }: Site, s: Side, out: number, low: number, high: number, p: ReturnType<typeof paint>): void {
  mesh.wall(spot(s, 0, out), spot(s, s.length, out), low, high, p);
  const strip = (a: number, b: number, y0: number, y1: number): void => {
    const [f, t] = [spot(s, a, out + 0.012), spot(s, b, out + 0.012)];
    details.quad([f[0], y0, f[1]], [t[0], y0, t[1]], [t[0], y1, t[1]], [f[0], y1, f[1]], JOINT);
  };
  const [n, m] = [Math.max(1, Math.round(s.length / 1.3)), Math.max(1, Math.round((high - low) / 0.9))];
  for (let i = 1; i < n; i++) strip((s.length * i) / n - 0.014, (s.length * i) / n + 0.014, low, high);
  for (let i = 1; i < m; i++) strip(0, s.length, mix(low, high, i / m) - 0.014, mix(low, high, i / m) + 0.014);
}

/** A level strip along a wall between two distances from it. */
function ledge(s: Side, a: number, b: number, h: number, down = false): [V3, V3, V3, V3] {
  const [near, far] = [Math.max(a, b), Math.min(a, b)];
  const v = (u: number, o: number): V3 => { const [x, z] = spot(s, u, o); return [x, h, z]; };
  const up: [V3, V3, V3, V3] = [v(0, near), v(s.length, near), v(s.length, far), v(0, far)];
  return down ? [up[3], up[2], up[1], up[0]] : up;
}

/** The wall of creepers, the walk along its top, and the stairs. */
function terrace(site: Site): void {
  const { mesh, details, blockers } = site;
  const face = line(FACE);
  const rear = line(REAR);
  const ring = orient([...face, ...rear]);
  const y = lowest(site, ring);
  const top = y + TERRACE;
  mesh.floor(ring, top, CONCRETE);
  const wall = sides(face).slice(0, -1);
  for (const s of wall) {
    mesh.wall(s.a, s.b, y - 0.3, top, s.n[1] > 0.5 && 26368 + s.a[0] > 26524 ? IVY : STAINED);
    if (s.n[1] < 0.5) mesh.wall(s.b, s.a, y - 0.3, top, CONCRETE);
  }
  // Down to the level of the car park behind.
  const slope = sides(rear).slice(0, -1);
  const foot = rear.map((p, i): P => {
    const n = [slope[i - 1], slope[i]].filter((s) => s !== undefined).map((s) => s.n);
    const far = i === 1 || i === 2 ? 0.3 : 3.4;
    return [p[0] + (n.reduce((a, b) => a + b[0], 0) / n.length) * far, p[1] + (n.reduce((a, b) => a + b[1], 0) / n.length) * far];
  });
  mesh.sheet([[...foot].reverse(), [...rear].reverse()].map((row, i) => row.map(([x, z]): V3 => [x, i ? top : y - 0.05, z])).reverse(), GRASS, [12, 1], true);
  const ends: [P, P, P][] = [[face.at(-1)!, foot[0]!, rear[0]!], [foot.at(-1)!, face[0]!, rear.at(-1)!]];
  for (const [a, b, c] of ends) for (const [p, q] of [[a, b], [b, a]] as const) {
    // One corner of each end is already at the top.
    const high = (g: P): number => (g === face[0] || g === face.at(-1) ? top : y);
    const i = mesh.vertex([p[0], high(p), p[1]], [0, 0], GRASS);
    mesh.vertex([q[0], high(q), q[1]], [1, 0], GRASS);
    mesh.vertex([c[0], top, c[1]], [0.5, 1], GRASS);
    mesh.triangle(i, i + 1, i + 2);
  }
  mesh.wall(rear.at(-1)!, face[0]!, y - 0.3, top, CONCRETE);
  mesh.wall(face[0]!, rear.at(-1)!, y - 0.3, top, CONCRETE);
  blockers.rings.push({ points: orient([...face, ...foot.map((p, i): P => [mix(p[0], rear[i]![0], 0.25), mix(p[1], rear[i]![1], 0.25)])]), bottom: y - 0.5, top: top + 1 });

  // A white railing along the edge. The creepers over it are in data/trees/placed/harbourfront-station.json.
  const [stairFrom, stairTo] = [wall[1]!, wall[3]!];
  for (const s of wall) {
    if (s === stairFrom || s === stairTo || s === wall[2] || s.length < 1) continue;
    railing(site, curve([spot(s, 0.1, -0.15), spot(s, s.length - 0.1, -0.15)], 4, 0), 0, top, false);
  }
  // Stairs beside the wall, up towards the station.
  const s = sides([stairFrom.a, stairTo.b])[0]!;
  const n = 15;
  const [from, to] = [0.6, s.length - 1.5];
  const [near, far] = [-0.62, 0.92];
  const box = (a: number, b: number, low: number, high: number): void => {
    mesh.prism(orient([spot(s, a, near), spot(s, b, near), spot(s, b, far), spot(s, a, far)]), low, high, CONCRETE);
  };
  for (let i = 0; i < n; i++) box(mix(from, to, i / n), mix(from, to, (i + 1) / n), y - 0.2, y + ((i + 1) / n) * TERRACE);
  box(to, s.length, y - 0.2, top);
  blockers.rings.push({ points: orient([spot(s, from, near), spot(s, s.length, near), spot(s, s.length, far), spot(s, from, far)]), bottom: y - 0.5, top: top + 1 });
  const height = (u: number): number => mix(y, top, Math.max(0, Math.min(1, (u - from) / (to - from))));
  const edge = (h: number): V3[] => [from, to, s.length].map((u) => { const [x, z] = spot(s, u, far - 0.05); return [x, height(u) + h, z]; });
  details.tube(edge(1), 0.04, 5, WHITE);
  details.tube(edge(0.5), 0.025, 4, WHITE);
  for (const t of steps(8)) { const u = mix(from, s.length, t); const [x, z] = spot(s, u, far - 0.05); details.box(x, z, 1, 0, 0.05, 0.05, height(u), height(u) + 1, WHITE); }
  // Its own pale roof, which climbs with it.
  const cover = (h: number): V3[][] => [far + 0.35, near - 0.2].map((o) => [from + 0.4, to - 0.6, s.length + 1.2].map((u, i): V3 => { const [x, z] = spot(s, u, o); return [x, (i === 0 ? y : top) + 2.45 + h, z]; }));
  mesh.sheet(cover(0.1), SHEET, [3, 1]);
  mesh.sheet(cover(0).map((row) => [...row].reverse()), SOFFIT, [3, 1]);
  for (const u of [from + 1, mix(from, to, 0.6), s.length]) { const [x, z] = spot(s, u, far - 0.05); mesh.turned(x, z, [[0.06, height(u) - 0.1], [0.06, mix(y, top, Math.min(1, (u - from - 0.4) / (to - from - 1))) + 2.5]], 6, WHITE); }

  // The roof over the walk along the top: a shallow curve on white posts.
  const c = curve(line(TOP_WALK), 2.4, 2);
  sweep(mesh, c, [[1.7, top + 2.5], [0.8, top + 2.78], [-0.8, top + 2.78], [-1.7, top + 2.5]], SHEET);
  sweep(mesh, c, [[-1.7, top + 2.44], [-0.8, top + 2.68], [0.8, top + 2.68], [1.7, top + 2.44]], SOFFIT);
  for (const o of [1.35, -1.35]) {
    const count = Math.round(c.length / 3.6);
    for (let i = 0; i <= count; i++) {
      const [x, z] = on(c, Math.min(0.995, Math.max(0.005, i / count)), o);
      mesh.turned(x, z, [[0.06, top], [0.06, top + 2.52]], 6, WHITE);
    }
  }
}

/** A flat roof on two rows of white posts. */
function covered(site: Site, c: Curve, y: number, half: number, gap: number, edge = EDGE, tilt = 0): void {
  const { mesh, blockers } = site;
  const [low, high] = [y + 2.45, y + 2.68];
  sweep(mesh, c, [[half, low + tilt], [half, high + tilt], [-half, high], [-half, low]], edge);
  sweep(mesh, c, [[-half, low], [half, low + tilt]], tilt ? CREAM : SOFFIT);
  const n = Math.round(c.length / gap);
  for (let i = 0; i < n; i += 2) {
    const [p, q] = [on(c, (i + 0.4) / n, 0), on(c, (i + 0.6) / n, 0)];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    site.details.box(p[0], p[1], (q[0] - p[0]) / l, (q[1] - p[1]) / l, 1, 0.12, low + tilt / 2 - 0.08, low + tilt / 2 - 0.01, LAMP, LAMP, true);
  }
  for (const o of [half - 0.12, 0.12 - half]) for (let i = 0; i <= n; i++) {
    const p = on(c, Math.min(0.998, Math.max(0.002, i / n)), o);
    if (streetBy(site, p, -0.35)) continue;
    mesh.turned(...p, [[0.05, y - 0.2], [0.05, low + (o > 0 ? tilt : 0) + 0.02]], 6, WHITE);
    blockers.circles.push([...p, 0.07, y - 0.5, low]);
  }
}

/** The walk below the wall, hung with creepers, and the one round the rain trees. */
function walks(site: Site): void {
  const { blockers } = site;
  const foot = curve(line(FOOT_WALK), 2.2, 2);
  const y = lowest(site, foot.points);
  covered(site, foot, y, 1.55, 3.3);
  // The longer shelter of the bus stop, with its blue edge, joins the bridge to the covered walk.
  covered(site, curve(line([[26489.5, 27625.9], [26508, 27618.5]]), 3, 0), y, 1.6, 4.6, paint('#2f5f9e', 'metal'));
  const loop = curve(line(LOOP), 1.6, 2);
  covered(site, loop, y, 1.4, 2.4, EDGE, 0.42);
  // A rail of steel along the kerb. The loop runs against the clock, so the kerb is on its right.
  railing(site, loop, 1.62, y, false);
  for (let i = 0; i + 1 < loop.points.length; i++) {
    const n = loop.points.length - 1;
    const [a, b] = [on(loop, i / n, 1.62), on(loop, (i + 1) / n, 1.62)];
    blockers.walls.push([...a, ...b, y - 0.5, y + 1.1]);
  }
}

/** What stands at the way into the car park: ticket machines with raised arms, hoops, a sign and a guard's hut. */
function gates(site: Site): void {
  const { mesh, details, blockers } = site;
  const y = lowest(site, [at(26579, 27636), at(26590, 27631.5)]);
  const stand = (e: number, n: number, tall: number, wide: number, p: ReturnType<typeof paint>): P => {
    const [x, z] = at(e, n);
    mesh.box(x, z, 0.93, 0.37, wide, wide * 0.8, y, y + tall, p);
    blockers.circles.push([x, z, wide * 0.6, y - 0.5, y + tall]);
    return [x, z];
  };
  for (const [e, n] of [[26580.5, 27635.6], [26587.4, 27632.6]] as const) {
    const [x, z] = stand(e, n, 1.15, 0.42, ORANGE);
    // The arm stands up, so that nobody is kept out.
    details.tube([[x, y + 1, z], [x + 0.9, y + 2.7, z - 0.4]], 0.045, 4, WHITE);
    for (const t of [0.35, 0.7]) details.tube([t, t + 0.18].map((v): V3 => [x + 0.9 * v, y + 1 + 1.7 * v, z - 0.4 * v]), 0.052, 4, paint('#b8322a', 'metal'));
  }
  for (const [e, n] of [[26583, 27634.5], [26589.6, 27631.6]] as const) {
    const [x, z] = stand(e, n, 0.55, 0.42, paint('#2b5fa6', 'metal'));
    mesh.box(x, z, 0.93, 0.37, 0.42, 0.34, y + 0.55, y + 1.3, ORANGE);
  }
  for (const [e, n] of [[26578.6, 27636.3], [26591.3, 27630.8]] as const) {
    const [x, z] = at(e, n);
    const hoop = steps(8).map((t): V3 => { const a = t * Math.PI; return [x + Math.cos(a) * 0.36, y + 0.65 + Math.sin(a) * 0.36, z + Math.cos(a) * 0.14]; });
    details.tube([[hoop[0]![0], y, hoop[0]![2]], ...hoop, [hoop[8]![0], y, hoop[8]![2]]], 0.06, 6, YELLOW);
    for (const k of [1, 4, 7]) details.tube([hoop[k]!, hoop[k + 1] ?? hoop[k]!], 0.067, 6, BLACK);
    blockers.circles.push([x, z, 0.4, y - 0.5, y + 1]);
  }
  // The blue sign on its post.
  const [sx, sz] = at(26585.2, 27633.6);
  mesh.turned(sx, sz, [[0.05, y], [0.05, y + 3.6]], 6, WHITE);
  const blue = paint('#234a9b', 'metal', 'white');
  details.box(sx, sz, 1, 0, 1.9, 0.06, y + 2.2, y + 3.6, blue);
  for (const side of [1, -1]) {
    lettering(details, 'WAY OUT', sx, sz + side * 0.035, { nx: 0, nz: side }, y + 3.05, 0.32, blue, 1.6);
    lettering(details, 'CAR PARK', sx, sz + side * 0.035, { nx: 0, nz: side }, y + 2.4, 0.32, blue, 1.6);
  }
  blockers.circles.push([sx, sz, 0.12, y - 0.5, y + 3.6]);
  // The white hut with its flat roof, at the back of the station.
  for (const [e, n, long, tall] of [[26563.6, 27627.8, 4.2, 2.7], [26559.4, 27628.4, 3, 2.2]] as const) {
    const [x, z] = at(e, n);
    const hut = orient([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]): P => [x + (u! * long) / 2, z + v! * 1.25 + (u! * long) / 22]));
    mesh.walls(hut, y - 0.2, y + tall, WHITE);
    mesh.prism(inset(hut, -0.3), y + tall, y + tall + 0.15, WHITE, paint('#b9bdbb', 'roof'), true);
    blockers.rings.push({ points: hut, bottom: y - 0.5, top: y + tall });
  }
}

/** The mound of mown grass between the car park and the drive. */
function mound(site: Site): void {
  const { mesh, blockers } = site;
  const [cx, cz] = at(26601.5, 27647);
  const y = lowest(site, [[cx, cz]]);
  const [long, deep, high] = [18.5, 6.9, 2.1];
  const ring = (k: number): Ring => orient(steps(28).slice(0, -1).map((t): P => {
    const a = t * Math.PI * 2;
    return [cx + Math.cos(a) * long * k, cz + Math.sin(a) * deep * k + Math.cos(a) * 1.2 * k];
  }));
  const rows = [1, 0.9, 0.72, 0.5, 0.25, 0.02].map((k) => { const r = ring(k); return [...r, r[0]!].map(([x, z]): V3 => [x, y - 0.06 + high * Math.cos((k * Math.PI) / 2) ** 0.8, z]); });
  mesh.sheet(rows, GRASS, [22, 3]);
  blockers.rings.push({ points: ring(0.86), bottom: y - 0.5, top: y + high });
}

/** A lattice mast with a ring of floodlights over the car park. */
function mast(site: Site): void {
  const { mesh, details, blockers } = site;
  const [x, z] = at(26519, 27700);
  const y = lowest(site, [[x, z]]);
  const tall = 30;
  const grey = paint('#9aa1a3', 'metal');
  const half = (t: number): number => mix(0.9, 0.45, t);
  const corner = (i: number, t: number): V3 => [x + [-1, 1, 1, -1][i % 4]! * half(t), y + tall * t, z + [-1, -1, 1, 1][i % 4]! * half(t)];
  for (let i = 0; i < 4; i++) {
    mesh.tube([corner(i, 0), corner(i, 1)], 0.09, 4, grey);
    for (let k = 0; k < 12; k++) details.tube([corner(i + (k % 2), k / 12), corner(i + ((k + 1) % 2), (k + 1) / 12)], 0.04, 3, grey);
  }
  mesh.turned(x, z, [[1.9, y + tall], [1.9, y + tall + 0.12], [0, y + tall + 0.12]], 10, grey);
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    mesh.box(x + Math.cos(a) * 1.9, z + Math.sin(a) * 1.9, -Math.sin(a), Math.cos(a), 0.7, 0.35, y + tall - 0.35, y + tall + 0.45, BLACK, BLACK, true);
  }
  blockers.circles.push([x, z, 1.4, y - 0.5, y + tall]);
}

export default {
  models: [
    { name: 'HarbourFront station', tile: '103_107', build: (site) => { building(site); terrace(site); walks(site); } },
    { name: 'Car park behind HarbourFront station', tile: '103_107', build: (site) => { gates(site); mound(site); mast(site); } },
  ],
  corrections: {
    '39c515a2': { hide: true, why: 'The station entrance, modelled by hand in harbourfront-station.ts' },
    '8b015fc5': { hide: true, why: 'Photos show an open car park here' },
  },
} satisfies Landmark;
