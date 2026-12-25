/** The terracotta metal skin of Funan. The shops and the glass behind it come from surveys/hill-street.json. */
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import { Face } from '../relief.ts';
import type { P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint, side } from './kit.ts';

const SKIN = ['#b06a55', '#b8735d', '#a9634f', '#bf7c65', '#cb917a', '#d6a78f'];
const PANELS = SKIN.map((colour) => paint(colour, 'metal'));
const SOFFIT = paint('#8a3b27');
const SHADOW = paint('#5a271b');
const GLASS = paint('#64898f', 'curtain');
const CANOPY = paint('#8b908e', 'metal');
const SIGN = paint('#33363b');

/** The skin starts over the shops and rises in courses. */
const [LOW, COURSES, COURSE] = [5.3, 13, 1.285];

/**
 * An opening in the skin over the courses from `a` up to and without `b`, with slanting
 * ends: how far along they are at its bottom and at its top.
 */
interface Cut { a: number; b: number; left: P; right: P; fill?: true; mouth?: true }

/** 0 to 1, always the same for the same numbers. */
const chance = (a: number, b: number): number => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

/** Which shade a spot of the skin has: large, slanting facets that run across the courses, most of them close in colour. */
function shade(u: number, h: number): Paint {
  const [p, q] = [Math.floor((u + h * 0.9) / 5.5), Math.floor((u - h * 1.4) / 7)];
  const n = chance(p, q);
  return PANELS[n < 0.72 ? Math.floor(n * 5.5) : n < 0.88 ? 4 : 5]!;
}

function skin(face: Face, y: number, courses: number, out: number, cuts: Cut[]): void {
  const { mesh, length } = face;
  const point = (u: number, h: number, d: number): V3 => face.at(u, h, d);
  const edge = (c: Cut, end: 'left' | 'right', course: number): number => c[end][0] + ((c[end][1] - c[end][0]) * (course - c.a)) / (c.b - c.a);
  for (let j = 0; j < courses; j++) {
    const [y0, y1] = [y + j * COURSE, y + (j + 1) * COURSE];
    // What is left of this course, as pieces with their ends at the bottom and at the top.
    let from: P = [0, 0];
    const pieces: [P, P][] = [];
    for (const c of cuts.filter((o) => j >= o.a && j < o.b).sort((p, q) => p.left[0] - q.left[0])) {
      pieces.push([from, [edge(c, 'left', j), edge(c, 'left', j + 1)]]);
      from = [edge(c, 'right', j), edge(c, 'right', j + 1)];
      // The sides of the opening.
      const [l, r] = [pieces.at(-1)![1], from];
      if (c.mouth) continue;
      if (!c.fill) {
        mesh.panel(point(l[0], y0, out), point(l[0], y0, 0), point(l[1], y1, 0), point(l[1], y1, out), SOFFIT);
        mesh.panel(point(r[0], y0, 0), point(r[0], y0, out), point(r[1], y1, out), point(r[1], y1, 0), SOFFIT);
        if (j === c.b - 1) mesh.panel(point(l[1], y1, 0), point(r[1], y1, 0), point(r[1], y1, out), point(l[1], y1, out), SOFFIT);
        if (j === c.a && j > 0) mesh.panel(point(l[0], y0, out), point(r[0], y0, out), point(r[0], y0, 0), point(l[0], y0, 0), PANELS[0]!);
      } else mesh.panel(point(l[0], y0, out), point(r[0], y0, out), point(r[1], y1, out), point(l[1], y1, out), SIGN);
    }
    pieces.push([from, [length, length]]);
    pieces.forEach(([l, r]) => {
      const n = Math.max(1, Math.round((r[0] - l[0]) / 1.9));
      const joint = (i: number, up: 0 | 1): number => l[up] + ((r[up] - l[up]) * i) / n;
      for (let i = 0; i < n; i++) {
        const [a0, b0, a1, b1] = [joint(i, 0), joint(i + 1, 0), joint(i, 1), joint(i + 1, 1)];
        // Each course hangs over the one below like a row of tiles. Long runs keep one line, with a small step here and there.
        const run = Math.floor((a0 + chance(j, 3) * 9) / 9);
        const [foot, head] = [out + 0.26 + chance(run, j + 40) * 0.12, out + 0.02];
        const down = y0 - 0.12;
        const corner = (u: number, h: number, d: number): number => mesh.vertex(point(u, h, d), [u / 4, h / 4], shade(u, h - y));
        const [a, b, c, d] = [corner(a0, down, foot), corner(b0, down, foot), corner(b1, y1, head), corner(a1, y1, head)];
        if ((i + j) % 2) { mesh.triangle(a, b, c); mesh.triangle(a, c, d); }
        else { mesh.triangle(a, b, d); mesh.triangle(b, c, d); }
        mesh.panel(point(a0, down, out - 0.05), point(b0, down, out - 0.05), point(b0, down, foot), point(a0, down, foot), SHADOW);
      }
    });
  }
  // Under the skin, over the pavement, and its top.
  mesh.panel(point(0, y, 0), point(length, y, 0), point(length, y, out), point(0, y, out), SOFFIT);
  const top = y + courses * COURSE;
  mesh.panel(point(0, top, out + 0.02), point(length, top, out + 0.02), point(length, top, 0), point(0, top, 0), PANELS[0]!);
  for (const [u, a, b] of [[0, 0, out], [length, out, 0]] as const) mesh.panel(point(u, y, a), point(u, y, b), point(u, top, b), point(u, top, a), PANELS[0]!);
}

/**
 * The entrance on Hill Street, cut deep into the skin: floors that step back on both
 * sides, bands of glass between them, a red ceiling that slopes down to a dark hall,
 * and a wide grey canopy hung on rods.
 */
function mouth(face: Face, m: number, y: number, out: number): void {
  const { mesh } = face;
  const p = (u: number, course: number, d: number): V3 => face.at(m + u, y + course * COURSE, d);
  const edge = (j: number): number => (j < 5 ? 4.4 + 0.1 * j : 4.8 + (j - 5) * 0.5);
  const floors: [number, number, Paint, number][] = [[0, 2, PANELS[1]!, 0], [2, 3.4, GLASS, 0.5], [3.4, 5, PANELS[0]!, 0.15], [5, 6.4, PANELS[2]!, 0.15], [6.4, 7.4, GLASS, 0.6]];
  for (const s of [-1, 1]) {
    const wall = (u0: number, d0: number, u1: number, d1: number, c0: number, c1: number, paint: Paint): void => {
      const [a, b] = s > 0 ? [[u0, d0], [u1, d1]] as const : [[u1, d1], [u0, d0]] as const;
      mesh.panel(p(s * a[0], c0, a[1]), p(s * b[0], c0, b[1]), p(s * b[0], c1, b[1]), p(s * a[0], c1, a[1]), paint);
    };
    for (const [c0, c1, paint, back] of floors) {
      const [near, far] = [edge(c0) + 0.3 + back, 2.6 + back];
      wall(far, 0.1, near, out, c0, c1, paint);
      // The edge of each floor, which shows where the glass stands back.
      if (back) mesh.sheet([[p(s * (far - back), c0, 0.1), p(s * (near - back), c0, out)], [p(s * far, c0, 0.1), p(s * near, c0, out)]], SOFFIT, [1, 1], true);
    }
    wall(3.2, 0.1, 7.2, out, 7.4, 9, SOFFIT);
  }
  // The hall at the back, and the ceiling.
  face.glass(m - 3.4, m + 3.4, y, y + 7.6 * COURSE, 0.09, paint('#46595d', 'curtain'), [4, 6]);
  for (let i = 0; i < 6; i++) {
    const [a, b] = [i / 3 - 1, (i + 1) / 3 - 1];
    mesh.panel(p(a * 3.6, 6.3, 0.1), p(b * 3.6, 6.3, 0.1), p(b * 7.2, 9, out), p(a * 7.2, 9, out), i % 2 ? SOFFIT : paint('#96432d'));
  }
  // Dark shop glass at the ground, a little back from the skin.
  face.glass(m - 27, m + 8, y - LOW + 0.45, y - 0.7, 0.08, paint('#3a4649', 'curtain'), [24, 2]);
  face.block(m - 27, m + 8, y - LOW - 0.1, y - LOW + 0.45, 0, 0.12, SIGN);
  face.block(m - 27, m + 8, y - 0.7, y, 0, 0.12, SIGN);
  for (let u = m - 27; u <= m + 8.1; u += 5.8) face.block(u - 0.12, u + 0.3, y - LOW, y, 0, 0.25, SIGN);
  // The canopy.
  const [deep, h0, h1] = [out + 2, 2.6, 0.15];
  for (const [low, flip] of [[0, false], [0.14, true]] as const) {
    const [a, b, c, d] = [face.at(m - 6.4, y + h1 - low, deep), face.at(m + 6.4, y + h1 - low, deep), face.at(m + 2.8, y + h0 - low, 0.2), face.at(m - 2.8, y + h0 - low, 0.2)];
    if (flip) mesh.panel(b, a, d, c, paint('#5f6463'));
    else mesh.panel(a, b, c, d, CANOPY);
  }
  face.block(m - 6.4, m + 6.4, y - 0.1, y + 0.2, deep - 0.1, deep + 0.06, paint('#4a4f50'));
  for (const s of [-1, 1]) mesh.tube([face.at(m + s * 5.6, y + 0.25, deep - 0.3), face.at(m + s * 4.6, y + 5.2 * COURSE, out - 0.4)], 0.05, 4, CANOPY);
}

function funan(site: Site): void {
  const { mesh } = site;
  const near = (x: number, z: number): P => [x + site.dx, z + site.dz];
  const front = (part: number, a: P, b: P): [Face, number] => {
    const face = new Face(mesh, ...side(site.city.outline('116_118', 'ee85d0d6', part), near(...a), near(...b)));
    return [face, groundAt(site, ...face.spot(face.length / 2)) + LOW];
  };

  // Hill Street, with the wide mouth of the entrance a little past the middle.
  const [hill, y] = front(3, [-148, -528], [-181, -470]);
  const m = 38.5;
  const out = 2.4;
  skin(hill, y, COURSES, out, [
    { a: 0, b: 5, left: [m - 4.6, m - 4.2], right: [m + 4.6, m + 5.4], mouth: true },
    { a: 5, b: 9, left: [m - 4.2, m - 6.5], right: [m + 5.4, m + 7], mouth: true },
    { a: 3, b: 5, left: [m - 13.6, m - 10.4], right: [m - 5.6, m - 5.6] },
    { a: 7, b: 9, left: [m - 15, m - 11.6], right: [m - 7, m - 7] },
    { a: 7, b: 9, left: [m + 7.5, m + 7.5], right: [m + 19.4, m + 15.6] },
    { a: 2, b: 4, left: [m + 9, m + 9.6], right: [m + 19.4, m + 22] },
    { a: 4, b: 7, left: [m - 28, m - 30], right: [m - 20.5, m - 16.6], fill: true },
    { a: 8, b: 10, left: [m - 34, m - 30.6], right: [m - 24.4, m - 22] },
  ]);
  mouth(hill, m, y, out);

  // The lane beside the shopping centre next door.
  const [lane, h] = front(3, [-95, -500], [-148, -528]);
  skin(lane, h, COURSES, 0.7, [
    { a: 6, b: 8, left: [lane.length - 24, lane.length - 21], right: [lane.length - 9, lane.length - 11] },
    { a: 2, b: 4, left: [8, 11], right: [22, 19] },
  ]);
  // North Bridge Road: a belt over the shops, with glass above it.
  const [bridge, b] = front(2, [-50, -442], [-13, -504]);
  skin(bridge, b, 5, 0.9, [{ a: 1, b: 3, left: [12, 15], right: [30, 26] }, { a: 2, b: 4, left: [40, 43], right: [58, 55] }]);
  const [corner, c] = front(2, [-13, -504], [-25, -517]);
  skin(corner, c, 5, 0.9, []);
}

export default {
  models: [{ name: 'Funan', tile: '116_118', build: funan }],
} satisfies Landmark;
