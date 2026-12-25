/**
 * The house of Tan Teng Niah on Kerbau Road: a villa of 1900 with every shutter, pillar and
 * board under its eaves painted another colour. Its front stands forward of two wings, with
 * a porch below, and a roofless terrace behind. Judged from photos; sizes are not measured.
 */
import { Place } from '../chinese.ts';
import type { Site } from '../generic.ts';
import type { Mesh, Paint, V3 } from '../mesh.ts';
import { circle, type P } from '../shape.ts';
import type { Landmark } from './index.ts';
import { groundAt, paint, steps } from './kit.ts';

const WHITE = paint('#d3cdc0');
const PINK = paint('#cfa09d');
const ROSE = paint('#a85f68');
const RED = paint('#9e2a25');
const MAROON = paint('#6e2422');
const OCHRE = paint('#b5742f');
const BROWN = paint('#7d5238');
const YELLOW = paint('#d3a72f');
const CREAM = paint('#d6c79a');
const LIME = paint('#8fb04a');
const GREEN = paint('#2f6e55');
const TEAL = paint('#4f938f');
const SKY = paint('#7fa9bf');
const BLUE = paint('#2b71a6');
const NAVY = paint('#2a3650');
const GLAZED = paint('#3d7f70');
const TILES = paint('#a4553a', 'tiles');
const CLAY = paint('#93492f');
const DARK = paint('#25262a');
const pick = <T>(list: readonly T[], n: number): T => list[((n % list.length) + list.length) % list.length]!;

/**
 * The plan, from the middle of the front edge of the roof: u runs to the right as seen from
 * the front, v comes forward. Half the width of the front, half that of the wings, then how
 * far back the front, the porch wall, the wings and the back wall stand.
 */
const [HALF, WING, FRONT, PORCH, JOIN, BACK] = [3.45, 6.65, -0.85, -3.4, -9.3, -20];
/** Heights: the step, the first floor, and the underside of the eaves. */
const [STEP, FLOOR, EAVES] = [0.2, 4.15, 8.05];

const VALANCE = [WHITE, TEAL, PINK, CREAM, SKY, WHITE, ROSE, GREEN];

/** Shutters, frame and panels of each window, by turns. */
const SCHEMES: [frame: Paint, leaf: Paint, panel: Paint, slats: Paint[]][] = [
  [ROSE, PINK, PINK, [NAVY, CREAM, GREEN, WHITE]],
  [GREEN, YELLOW, PINK, [SKY, WHITE, CREAM, TEAL]],
  [YELLOW, SKY, PINK, [MAROON, WHITE, NAVY, CREAM]],
  [BROWN, TEAL, CREAM, [YELLOW, GREEN, CREAM, BLUE]],
  [ROSE, SKY, WHITE, [GREEN, YELLOW, ROSE, WHITE]],
];

/** An arched window with a pair of shutters under a fan of coloured glass. */
function shuttered({ mesh, details }: Site, face: Place, u: number, low: number, wide: number, tall: number, n: number): void {
  const [frame, leaf, panel, slats] = pick(SCHEMES, n);
  const r = wide / 2;
  const spring = low + tall - r;
  const arc = (k: number, v: number, m = 8): V3[] => steps(m).map((t) => face.at(u + Math.cos(Math.PI * t) * r * k, v, spring + Math.sin(Math.PI * t) * r * k));
  const fan = (into: Mesh, k: number, v: number, p: Paint): void => into.sheet([steps(8).map(() => face.at(u, v, spring)), arc(k, v)].reverse(), p);
  // A raised surround of brown and the frame's own colour.
  for (const [k, v, p, into] of [[1.24, 0.03, BROWN, mesh], [1.1, 0.05, frame, details]] as const) {
    face.patch(into, u - r * k, u + r * k, low - (k > 1.2 ? 0.1 : 0.03), spring, v, p);
    fan(into, k, v, p);
  }
  face.patch(mesh, u - r, u + r, low, spring, 0.07, leaf);
  fan(details, 0.98, 0.07, DARK);
  // The fanlight: coloured panes between glazing bars.
  const panes = 6;
  for (let i = 0; i < panes; i++) {
    const at = (t: number, k: number): V3 => {
      const a = Math.PI * ((i + 0.08 + t * 0.84) / panes);
      return face.at(u + Math.cos(a) * r * k, 0.09, spring + 0.03 + Math.sin(a) * r * k);
    };
    details.quad(at(0, 0.3), at(0, 0.88), at(1, 0.88), at(1, 0.3), pick([YELLOW, GREEN, ROSE, SKY], i + n));
  }
  face.box(details, u, 0.09, wide * 1.04, 0.08, spring - 0.05, spring + 0.03, frame);
  // Each leaf: slats above, a carved panel below.
  const rail = low + (spring - low) * 0.42;
  for (const s of [-1, 1]) {
    const [a, b] = [u + s * (r * 0.52) - r * 0.36, u + s * (r * 0.52) + r * 0.36];
    const count = 9;
    for (let i = 0; i < count; i++) {
      const h = rail + 0.1 + ((spring - rail - 0.2) * i) / count;
      const next = (spring - rail - 0.2) / count;
      // Slats lean out at the bottom, so each one catches the light.
      details.quad(face.at(a, 0.12, h), face.at(b, 0.12, h), face.at(b, 0.085, h + next * 0.92), face.at(a, 0.085, h + next * 0.92), pick(slats, i));
    }
    face.patch(details, a, b, low + 0.1, rail - 0.04, 0.09, panel);
    face.patch(details, a + 0.05, b - 0.05, low + 0.17, rail - 0.11, 0.105, pick([WHITE, PINK, CREAM], n + 1));
    face.patch(details, (a + b) / 2 - 0.05, (a + b) / 2 + 0.05, low + 0.25, rail - 0.2, 0.12, pick([ROSE, TEAL, OCHRE], n));
  }
  face.patch(details, u - 0.02, u + 0.02, low, spring, 0.125, pick([BLUE, YELLOW, TEAL], n));
  // Little scrolls run round the outside of the arch, and the sill rests on two brackets.
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI * (i / 12);
    const [x, , z] = face.at(u + Math.cos(a) * r * 1.32, 0.05, 0);
    const y = face.y + spring + Math.sin(a) * r * 1.32;
    details.pyramid(circle(x, z, 0.055, 4), y - 0.05, [x, y + 0.07, z], pick([DARK, GREEN], n));
  }
  face.box(details, u, 0.08, wide * 1.3, 0.16, low - 0.16, low - 0.08, CREAM);
}

/** A pillar against the wall, in upright stripes, with a gilded head and a string of glazed beads if there is room. */
function pilaster({ mesh, details }: Site, face: Place, u: number, wide: number, low: number, high: number, colours: Paint[], beads?: Paint): void {
  const top = high - 0.5;
  face.box(mesh, u, 0.05, wide, 0.14, low, top, colours[0]!);
  const n = colours.length * 2 - 1;
  for (let i = 0; i < n; i++) {
    const [a, b] = [u - wide / 2 + (wide * (i + 0.12)) / n, u - wide / 2 + (wide * (i + 0.88)) / n];
    if (!beads || i === 0 || i === n - 1) face.patch(details, a, b, low + 0.25, top - 0.08, 0.135, pick(colours, i + 1));
  }
  if (beads) {
    face.patch(details, u - wide * 0.27, u + wide * 0.27, low + 0.25, top - 0.08, 0.13, colours[1] ?? CREAM);
    const count = Math.round((top - low - 0.4) / 0.17);
    for (let i = 0; i < count; i++) {
      const h = low + 0.36 + i * 0.17;
      const w = wide * 0.2;
      // One diamond of the string, standing a little out from the pillar.
      const [l, r, up, down, out] = [face.at(u - w, 0.135, h), face.at(u + w, 0.135, h), face.at(u, 0.135, h + 0.085), face.at(u, 0.135, h - 0.085), face.at(u, 0.18, h)];
      for (const [a, b] of [[l, down], [down, r], [r, up], [up, l]] as const) details.quad(a, b, out, out, beads);
    }
  }
  // Foot, and a head of leaves in three steps.
  face.box(details, u, 0.08, wide + 0.06, 0.2, low, low + 0.2, pick([CREAM, PINK, SKY], Math.round(u * 3)));
  for (const [i, [h, more, p]] of ([[0, 0.05, YELLOW], [0.14, 0.13, ROSE], [0.3, 0.2, CREAM]] as const).entries()) {
    face.box(i === 2 ? mesh : details, u, 0.08 + i * 0.02, wide + more, 0.2 + more * 0.7, top + h, top + h + (i === 2 ? 0.2 : 0.13), p);
  }
  for (const s of [-1, 0, 1]) {
    const [x, y, z] = face.at(u + s * wide * 0.42, 0.24, top + 0.2);
    details.pyramid(circle(x, z, 0.075, 4), y - 0.1, [x, y + 0.13, z], pick([GREEN, YELLOW], s + 1));
  }
}

/** A narrow ledge of green glazed tiles between the floors, over a brown beam. */
function ledge({ mesh, details }: Site, face: Place, long: number, out = 0.62): void {
  face.box(mesh, 0, out / 2 - 0.1, long, out - 0.16, FLOOR - 0.42, FLOOR - 0.2, BROWN);
  const [a, b, c, d] = [face.at(-long / 2 - 0.05, out, FLOOR - 0.12), face.at(long / 2 + 0.05, out, FLOOR - 0.12), face.at(long / 2 + 0.05, 0, FLOOR + 0.22), face.at(-long / 2 - 0.05, 0, FLOOR + 0.22)];
  mesh.panel(a, b, c, d, GLAZED);
  mesh.quad(face.at(-long / 2, out - 0.02, FLOOR - 0.2), face.at(long / 2, out - 0.02, FLOOR - 0.2), b, a, CREAM);
  mesh.quad(face.at(long / 2, 0, FLOOR - 0.2), face.at(-long / 2, 0, FLOOR - 0.2), face.at(-long / 2, out - 0.02, FLOOR - 0.2), face.at(long / 2, out - 0.02, FLOOR - 0.2), BROWN);
  const n = Math.round(long / 0.24);
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) / n - 0.5) * long;
    details.tube([face.at(u, out + 0.03, FLOOR - 0.08), face.at(u, 0.02, FLOOR + 0.27)], 0.058, 5, pick([GLAZED, paint('#357062')], i));
    const [x, y, z] = face.at(u, out + 0.035, FLOOR - 0.08);
    details.quad([x - face.ux * 0.07, y - 0.07, z - face.uz * 0.07], [x + face.ux * 0.07, y - 0.07, z + face.uz * 0.07], [x + face.ux * 0.07, y + 0.06, z + face.uz * 0.07], [x - face.ux * 0.07, y + 0.06, z - face.uz * 0.07], pick([TEAL, GLAZED], i));
  }
}

/** A stretch of upper wall that runs from a to b, seen from its front. Gives the Place in its middle. */
function upper(site: Site, at: Place, a: P, b: P, colour: Paint): { face: Place; long: number } {
  const [p, q] = [at.p(...a), at.p(...b)];
  const long = Math.hypot(q[0] - p[0], q[1] - p[1]);
  const face = new Place((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, at.y, q[0] - p[0], q[1] - p[1]);
  face.patch(site.mesh, -long / 2, long / 2, FLOOR, EAVES, 0, colour);
  // A painted frieze under the eaves, and a moulding at the foot.
  face.patch(site.details, -long / 2, long / 2, EAVES - 0.3, EAVES - 0.12, 0.02, SKY);
  face.box(site.details, 0, 0.05, long, 0.1, EAVES - 0.38, EAVES - 0.3, YELLOW);
  const n = Math.round(long / 0.22);
  for (let i = 0; i < n; i++) {
    const [x, y, z] = face.at(((i + 0.5) / n - 0.5) * long, 0.03, EAVES - 0.12);
    site.details.quad(face.at(((i + 0.1) / n - 0.5) * long, 0.04, EAVES - 0.12), [x, y - 0.14, z], [x, y - 0.14, z], face.at(((i + 0.9) / n - 0.5) * long, 0.04, EAVES - 0.12), pick([CREAM, ROSE], i));
  }
  return { face, long };
}

/** The lower wall under it, with a painted foot. */
function lower({ mesh }: Site, face: Place, long: number, colour: Paint, u0 = -long / 2, u1 = long / 2): void {
  face.patch(mesh, u0, u1, -0.2, 0.45, 0.03, paint('#4c4f52'));
  face.patch(mesh, u0, u1, 0.45, FLOOR, 0, colour);
}

/** One slope of the roof, with rows of tiles running down it. The first two corners are its eaves. */
function slope(mesh: Mesh, points: V3[]): void {
  const [a, b] = [points[0]!, points[1]!];
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]);
  const [ux, uz] = [(b[0] - a[0]) / long, (b[2] - a[2]) / long];
  const ids = points.map((p) => {
    const [dx, dy, dz] = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
    const along = dx * ux + dz * uz;
    return mesh.vertex(p, [along / 2.4, Math.hypot(dx - along * ux, dy, dz - along * uz) / 2.4], TILES);
  });
  for (let i = 1; i + 1 < ids.length; i++) mesh.triangle(ids[0]!, ids[i]!, ids[i + 1]!);
}

function roof(site: Site, at: Place): void {
  const { mesh, details } = site;
  const pitch = 0.52;
  const y0 = EAVES + 0.12;
  const [front, wing, near, join, far] = [HALF + 0.95, WING + 0.85, FRONT + 1, JOIN + 0.9, BACK - 0.9];
  const ridge = (join - far) / 2;
  const [h1, h2, mid] = [y0 + front * pitch, y0 + ridge * pitch, (join + far) / 2];
  const q = (u: number, v: number, h: number): V3 => at.at(u, v, h);
  // The front roof runs back until it is lost in the wings' roof.
  const meets = join - front;
  slope(mesh, [q(-front, near, y0), q(front, near, y0), q(0, near - front, h1)]);
  slope(mesh, [q(front, near, y0), q(front, join, y0), q(0, meets, h1), q(0, near - front, h1)]);
  slope(mesh, [q(-front, join, y0), q(-front, near, y0), q(0, near - front, h1), q(0, meets, h1)]);
  slope(mesh, [q(-wing, join, y0), q(wing, join, y0), q(wing - ridge, mid, h2), q(ridge - wing, mid, h2)]);
  slope(mesh, [q(wing, join, y0), q(wing, far, y0), q(wing - ridge, mid, h2)]);
  slope(mesh, [q(wing, far, y0), q(-wing, far, y0), q(ridge - wing, mid, h2), q(wing - ridge, mid, h2)]);
  slope(mesh, [q(-wing, far, y0), q(-wing, join, y0), q(ridge - wing, mid, h2)]);
  for (const line of [
    [q(-front, near, y0), q(0, near - front, h1)], [q(front, near, y0), q(0, near - front, h1)], [q(0, near - front, h1), q(0, meets, h1)],
    [q(wing, join, y0), q(wing - ridge, mid, h2)], [q(-wing, join, y0), q(ridge - wing, mid, h2)], [q(wing, far, y0), q(wing - ridge, mid, h2)],
    [q(-wing, far, y0), q(ridge - wing, mid, h2)], [q(ridge - wing, mid, h2), q(wing - ridge, mid, h2)],
  ]) mesh.tube(line.map(([x, y, z]): V3 => [x, y + 0.04, z]), 0.13, 5, CLAY);
  // Dark blue boards under the eaves, and the fringe of painted ones along their edge.
  const outline: P[] = [[-front, near], [front, near], [front, join], [wing, join], [wing, far], [-wing, far], [-wing, join], [-front, join]];
  mesh.floor(outline.map(([u, v]) => at.p(u, v)), at.y + EAVES, NAVY, [], true);
  let count = 0;
  outline.forEach((a, i) => {
    const b = outline[(i + 1) % outline.length]!;
    const [p, r] = [at.p(...a), at.p(...b)];
    const long = Math.hypot(r[0] - p[0], r[1] - p[1]);
    const face = new Place((p[0] + r[0]) / 2, (p[1] + r[1]) / 2, at.y, r[0] - p[0], r[1] - p[1]);
    face.box(mesh, 0, -0.03, long, 0.06, EAVES - 0.26, y0 + 0.02, CREAM);
    const n = Math.round(long / 0.17);
    for (let k = 0; k < n; k++) {
      const [u0, u1] = [(k / n - 0.5) * long, ((k + 0.9) / n - 0.5) * long];
      const colour = pick(VALANCE, count++);
      face.patch(details, u0, u1, EAVES - 0.3, y0 - 0.03, 0.03, colour);
      details.quad(face.at((u0 + u1) / 2, 0.03, EAVES - 0.42), face.at(u1, 0.03, EAVES - 0.3), face.at(u0, 0.03, EAVES - 0.3), face.at((u0 + u1) / 2, 0.03, EAVES - 0.42), colour);
    }
    // The round ends of the tiles.
    const tiles = Math.round(long / 0.26);
    for (let k = 0; k < tiles; k++) {
      const u = ((k + 0.5) / tiles - 0.5) * long;
      details.tube([face.at(u, 0.09, y0 + 0.03), face.at(u, -0.55, y0 + 0.03 + 0.64 * pitch)], 0.07, 4, CLAY);
    }
  });
}

/** A wall with an arched way through it, from one side to the other. */
function archway({ mesh, details }: Site, face: Place, long: number, middle: number, wide: number, spring: number, outside: Paint, inside: Paint, thick = 0.3): void {
  const r = wide / 2;
  const arc = steps(12).map((t): P => [middle - Math.cos(Math.PI * t) * r, spring + Math.sin(Math.PI * t) * r * 0.92]);
  for (const [v, p] of [[0, outside], [-thick, inside]] as const) {
    const put = (points: V3[][]): void => mesh.sheet(v < 0 ? points.map((row) => [...row].reverse()) : points, p);
    put([[face.at(-long / 2, v, -0.1), face.at(middle - r, v, -0.1)], [face.at(-long / 2, v, FLOOR), face.at(middle - r, v, FLOOR)]]);
    put([[face.at(middle + r, v, -0.1), face.at(long / 2, v, -0.1)], [face.at(middle + r, v, FLOOR), face.at(long / 2, v, FLOOR)]]);
    put([arc.map(([u, h]) => face.at(u, v, h)), arc.map(([u]) => face.at(u, v, FLOOR))]);
  }
  const reveal: P[] = [[middle - r, -0.1], ...arc, [middle + r, -0.1]];
  mesh.sheet([reveal.map(([u, h]) => face.at(u, 0, h)), reveal.map(([u, h]) => face.at(u, -thick, h))], MAROON, [1, 1], true);
  // Bands of colour follow the arch on the inside.
  for (const [i, p] of [YELLOW, DARK, GREEN].entries()) {
    const band = (k: number): V3[] => arc.map(([u, h]) => face.at(middle + (u - middle) * k, -thick - 0.02, spring + (h - spring) * k));
    details.sheet([band(1 + i * 0.09), band(1.08 + i * 0.09)], p, [1, 1], true);
  }
}

/** The painted scroll above a door or window: a landscape between rolled ends. */
function plaque(mesh: Mesh, face: Place, u: number, h: number, wide: number): void {
  const row = (low: number, v: number): V3[] => steps(6).map((t) => face.at(u + (t - 0.5) * wide, v, h + low + Math.sin(Math.PI * t) * 0.13));
  mesh.sheet([row(-0.24, 0.05), row(0.24, 0.05)], CREAM);
  mesh.sheet([row(-0.17, 0.065), row(0.17, 0.065)], paint('#8fa6a0'));
  mesh.sheet([row(-0.17, 0.08), row(-0.04, 0.08)], paint('#5d7a5a'));
  for (const s of [-1, 1]) {
    face.box(mesh, u + s * wide * 0.5, 0.06, 0.12, 0.1, h - 0.28, h + 0.24, BLUE);
    face.box(mesh, u + s * wide * 0.5, 0.06, 0.16, 0.13, h + 0.18, h + 0.27, CREAM);
  }
}

/** The way in: two broad pillars, a red wall set back between them, and ochre doors and shutters. */
function porch(site: Site, at: Place): void {
  const { mesh, details } = site;
  at.box(mesh, 0, (FRONT + PORCH) / 2, HALF * 2, FRONT - PORCH, -0.1, STEP, paint('#8d5b45'));
  at.box(mesh, 0, FRONT + 0.2, HALF * 2 + 0.2, 0.5, -0.1, STEP - 0.08, paint('#6d6f70'));
  const back = at.moved(0, PORCH);
  back.patch(mesh, -HALF, HALF, STEP, FLOOR - 0.1, 0, RED);
  // The double door, and a shuttered window on each side.
  for (const [u, w, low, high] of [[0, 1.42, STEP, 2.95], [-2.05, 1.36, 1.02, 2.85], [2.05, 1.36, 1.02, 2.85]] as const) {
    back.box(mesh, u, 0.04, w + 0.24, 0.1, low, high + 0.12, OCHRE);
    back.patch(mesh, u - w / 2, u + w / 2, low, high, 0.1, paint('#c0843c'));
    for (const s of [-1, 1]) {
      const [a, b] = [u + s * w * 0.25 - w * 0.19, u + s * w * 0.25 + w * 0.19];
      const cut = low + (high - low) * 0.46;
      for (const [h0, h1] of [[low + 0.12, cut - 0.05], [cut + 0.05, high - 0.12]] as const) {
        back.patch(details, a, b, h0, h1, 0.115, OCHRE);
        back.patch(details, a + 0.05, b - 0.05, h0 + 0.05, h1 - 0.05, 0.13, paint('#c98f48'));
        // A gilded carving in the middle of each panel.
        const [m, c] = [(a + b) / 2, (h0 + h1) / 2];
        details.quad(back.at(m - 0.07, 0.145, c), back.at(m, 0.145, c - 0.22), back.at(m + 0.07, 0.145, c), back.at(m, 0.145, c + 0.22), YELLOW);
      }
    }
    back.patch(details, u - 0.015, u + 0.015, low, high, 0.13, BROWN);
    if (u) plaque(details, back, u, 3.4, 1.15);
  }
  const [rx, ry, rz] = back.at(0.09, 0.16, 1.55);
  details.turned(rx, rz, [[0.02, ry - 0.08], [0.06, ry], [0.02, ry + 0.08]], 6, paint('#b98f3a', 'gold'));
  // The ceiling of ochre boards on beams, and a long tube lamp.
  mesh.floor(at.moved(0, (FRONT + PORCH) / 2).ring(HALF * 2, FRONT - PORCH), at.y + FLOOR - 0.12, OCHRE, [], true);
  for (let i = 0; i < 8; i++) {
    const u = ((i + 0.5) / 8 - 0.5) * (HALF * 2 - 0.3);
    at.box(details, u, (FRONT + PORCH) / 2, 0.13, FRONT - PORCH, FLOOR - 0.34, FLOOR - 0.12, paint('#a5682b'));
    at.box(details, u, PORCH + 0.12, 0.15, 0.24, FLOOR - 0.6, FLOOR - 0.34, paint('#3c2c22'));
  }
  at.box(details, 0, (FRONT + PORCH) / 2, 1.3, 0.09, FLOOR - 0.46, FLOOR - 0.38, paint('#d9d9d2', 'plain', 'lamp'));

  // Corner pillars, each side another colour.
  const front = at.moved(0, FRONT);
  for (const [s, face, foot] of [[-1, SKY, YELLOW], [1, YELLOW, NAVY]] as const) {
    const u = s * (HALF - 0.36);
    at.box(mesh, u, FRONT - 0.36, 0.72, 0.72, -0.1, FLOOR - 0.35, face);
    front.box(details, u, -0.34, 0.8, 0.8, -0.1, 0.75, foot);
    front.box(details, u, -0.34, 0.84, 0.84, 0.75, 0.86, RED);
    front.patch(details, u - 0.24, u + 0.24, 1, FLOOR - 1.05, 0.02, s < 0 ? BLUE : CREAM);
    front.box(details, u, -0.3, 0.84, 0.82, FLOOR - 0.85, FLOOR - 0.7, ROSE);
    front.box(details, u, -0.28, 0.92, 0.9, FLOOR - 0.7, FLOOR - 0.55, CREAM);
    // A scrolled bracket reaches into the opening from each pillar.
    const line = steps(6).map((t): P => [HALF - 0.72 - Math.sin((t * Math.PI) / 2) * 0.95, FLOOR - 1.25 + (1 - Math.cos((t * Math.PI) / 2)) * 0.82]);
    for (const [v, p] of [[-0.1, TEAL], [-0.2, ROSE]] as const) details.tube(line.map(([x, h]) => front.at(s * x, v, h)), 0.075, 5, p);
    details.sheet([line.map(([x, h]) => front.at(s * x, -0.15, h)), line.map(([x]) => front.at(s * x, -0.15, FLOOR - 0.36))], YELLOW, [1, 1], true);
  }
  front.box(mesh, 0, -0.2, HALF * 2 - 1.4, 0.3, FLOOR - 0.45, FLOOR - 0.12, BROWN);
  // The side walls of the porch, with a wide arch in each.
  for (const s of [-1, 1]) {
    const ends: [P, P] = s < 0 ? [[-HALF, PORCH - 0.3], [-HALF, FRONT - 0.7]] : [[HALF, FRONT - 0.7], [HALF, PORCH - 0.3]];
    const [a, b] = [at.p(...ends[0]), at.p(...ends[1])];
    const face = new Place((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, at.y, b[0] - a[0], b[1] - a[1]);
    archway(site, face, Math.hypot(b[0] - a[0], b[1] - a[1]), 0, 1.75, 2.05, s < 0 ? BLUE : LIME, RED);
  }
}

/** The upper floor all round, with its fifteen arched windows. */
function windows(site: Site, at: Place): void {
  const [low, tall] = [FLOOR + 0.42, 2.75];
  const top = EAVES - 0.32;
  // The front: three windows between strings of beads, under the main eaves.
  const front = upper(site, at, [-HALF, FRONT], [HALF, FRONT], PINK);
  [-1.72, 0, 1.72].forEach((u, i) => shuttered(site, front.face, u, low, 1, tall, i));
  [-0.86, 0.86].forEach((u, i) => pilaster(site, front.face, u, 0.4, FLOOR + 0.22, top, [CREAM, SKY, PINK], i ? BLUE : ROSE));
  [-2.52, 2.52].forEach((u) => pilaster(site, front.face, u, 0.36, FLOOR + 0.22, top, [CREAM, SKY], TEAL));
  [-3.1, 3.1].forEach((u, i) => pilaster(site, front.face, u, 0.62, FLOOR + 0.22, top, i ? [GREEN, PINK, CREAM, SKY] : [ROSE, CREAM, TEAL, PINK]));
  ledge(site, front.face, front.long + 0.25);

  for (const s of [-1, 1]) {
    const [a, b]: [P, P] = [[s * HALF, JOIN], [s * HALF, FRONT]];
    const side = upper(site, at, s < 0 ? a : b, s < 0 ? b : a, WHITE);
    // The three nearest the wing stand close together, and the fourth apart from them.
    [-3.35, -1.65, 0.05, 2.55].forEach((u, i) => shuttered(site, side.face, -s * u, low, 1, tall, i + 3));
    pilaster(site, side.face, -s * 3.9, 0.6, FLOOR + 0.05, top, [CREAM, ROSE, TEAL, WHITE]);
    lower(site, side.face, side.long, s < 0 ? BLUE : LIME, s < 0 ? -side.long / 2 : -side.long / 2 + (FRONT - PORCH) + 0.3, s < 0 ? side.long / 2 - (FRONT - PORCH) - 0.3 : side.long / 2);
    for (const [h, tallness, p] of [[FLOOR - 0.12, 0.1, CREAM], [FLOOR - 0.02, 0.1, ROSE], [FLOOR + 0.08, 0.07, YELLOW]] as const) side.face.box(site.details, 0, 0.05, side.long, 0.12, h, h + tallness, p);

    // The front of the wing: one window and a door, in a frame of blue studs.
    const wing = upper(site, at, s < 0 ? [-WING, JOIN] : [HALF, JOIN], s < 0 ? [-HALF, JOIN] : [WING, JOIN], TEAL);
    shuttered(site, wing.face, 0, low, 1, tall, s < 0 ? 0 : 4);
    for (const u of [-1, 1]) pilaster(site, wing.face, u * 0.98, 0.34, FLOOR + 0.22, top, [YELLOW, BLUE], u * s < 0 ? NAVY : BLUE);
    pilaster(site, wing.face, s * 1.38, 0.4, FLOOR + 0.22, top, [CREAM, SKY, ROSE]);
    ledge(site, wing.face, wing.long, 0.5);
    lower(site, wing.face, wing.long, s < 0 ? LIME : YELLOW);
    wing.face.box(site.mesh, 0, 0.04, 1.5, 0.1, 0, 2.75, s < 0 ? YELLOW : ROSE);
    wing.face.patch(site.mesh, -0.62, 0.62, 0.05, 2.6, 0.1, s < 0 ? OCHRE : GREEN);
    for (const u of [-0.31, 0.31]) for (const [h0, h1] of [[0.25, 1.2], [1.35, 2.45]] as const) wing.face.patch(site.details, u - 0.24, u + 0.24, h0, h1, 0.12, paint('#c0843c'));

    // Along the side of the wing every bay has its own colours, from the eaves to the ground.
    const flank = upper(site, at, s < 0 ? [-WING, BACK + 2] : [WING, JOIN], s < 0 ? [-WING, JOIN] : [WING, BACK + 2], WHITE);
    const bays = 4;
    const step = flank.long / bays;
    for (let i = 0; i < bays; i++) {
      const u = (i + 0.5) * step - flank.long / 2;
      shuttered(site, flank.face, u, low, 0.98, tall, i * 2 + (s < 0 ? 1 : 2));
      lower(site, flank.face, flank.long, pick([RED, YELLOW, GREEN, SKY], i + (s < 0 ? 0 : 1)), u - step / 2, u + step / 2);
      if (i) pilaster(site, flank.face, u - step / 2, 0.36, FLOOR + 0.1, top, pick([[GREEN, YELLOW], [ROSE, SKY], [BLUE, CREAM]], i));
      // A small barred window with a painted border.
      flank.face.patch(site.mesh, u - 0.52, u + 0.52, 1.25, 2.75, 0.03, pick([CREAM, BLUE, YELLOW, ROSE], i));
      flank.face.patch(site.mesh, u - 0.4, u + 0.4, 1.36, 2.64, 0.05, DARK);
      for (let k = 0; k < 6; k++) flank.face.patch(site.details, u - 0.35 + k * 0.13, u - 0.325 + k * 0.13, 1.36, 2.64, 0.07, WHITE);
      flank.face.box(site.details, u - step / 2 + 0.12, 0.05, 0.22, 0.12, 0.45, FLOOR - 0.1, pick([BLUE, GREEN, ROSE, YELLOW], i));
    }
    flank.face.box(site.details, 0, 0.05, flank.long, 0.12, FLOOR - 0.1, FLOOR + 0.06, CREAM);
  }
}

/** The back: a white wall behind an open gallery, and a terrace on pillars over the yard. */
function rear(site: Site, at: Place): void {
  const { mesh, details } = site;
  const wall = new Place(...at.p(0, BACK + 2), at.y, -at.ux, -at.uz);
  wall.patch(mesh, -WING, WING, -0.2, EAVES, 0, WHITE);
  for (const [u, low] of [[-4.6, 0], [-1.4, 0], [2.4, 0], [4.9, 0], [-3.6, FLOOR], [0.8, FLOOR], [4, FLOOR]] as const) {
    wall.patch(mesh, u - 0.6, u + 0.6, low + 0.02, low + 2.5, 0.03, pick([YELLOW, ROSE, SKY], Math.round(u)));
    wall.patch(mesh, u - 0.48, u + 0.48, low + 0.02, low + 2.38, 0.05, pick([GREEN, BROWN, MAROON], Math.round(u * 2)));
  }
  at.box(mesh, 0, BACK + 1, WING * 2, 2, FLOOR - 0.25, FLOOR, GREEN);
  const far = -24.1;
  const [from, to] = [-WING, 0.9];
  const [middle, long] = [(from + to) / 2, to - from];
  at.box(mesh, middle, (BACK + far) / 2, long, BACK - far, FLOOR - 0.25, FLOOR, YELLOW, paint('#a9826c'));
  at.box(mesh, middle, (BACK + far) / 2, long + 0.2, BACK - far + 0.1, FLOOR - 0.42, FLOOR - 0.25, GREEN);
  // Pillars of the gallery above and below, and of the terrace.
  for (const u of [-WING + 0.25, -2.2, 2.2, WING - 0.25]) {
    at.box(mesh, u, BACK + 0.2, 0.42, 0.42, -0.1, FLOOR - 0.25, SKY);
    at.box(mesh, u, BACK + 0.2, 0.38, 0.38, FLOOR, EAVES, SKY);
    for (const h of [0, FLOOR]) at.box(details, u, BACK + 0.2, 0.5, 0.5, h + 0.02, h + 0.35, BLUE);
    at.box(details, u, BACK + 0.2, 0.54, 0.54, EAVES - 0.5, EAVES - 0.3, YELLOW);
  }
  for (const u of [from + 0.3, middle, to - 0.3]) {
    at.box(mesh, u, far + 0.35, 0.46, 0.46, -0.1, FLOOR - 0.42, SKY);
    at.box(details, u, far + 0.35, 0.58, 0.58, FLOOR - 0.75, FLOOR - 0.6, YELLOW);
    at.box(details, u, far + 0.35, 0.54, 0.54, -0.1, 0.4, BLUE);
  }
  // The parapet, with a pierced panel between every pair of posts.
  const rail = (a: P, b: P, n0: number): void => {
    const [p, q] = [at.p(...a), at.p(...b)];
    const length = Math.hypot(q[0] - p[0], q[1] - p[1]);
    const face = new Place((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, at.y + FLOOR, q[0] - p[0], q[1] - p[1]);
    face.box(mesh, 0, 0, length, 0.16, 0, 0.95, BLUE);
    face.box(mesh, 0, 0, length + 0.1, 0.26, 0.95, 1.06, CREAM);
    const n = Math.max(1, Math.round(length / 1.25));
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) / n - 0.5) * length;
      for (const v of [0.1, -0.1]) {
        const w = (length / n) * 0.4;
        const quad = (k: number, out: number, p: Paint): void => (v > 0
          ? face.patch(details, u - w * k, u + w * k, 0.48 - 0.32 * k, 0.48 + 0.32 * k, v + out, p)
          : new Place(...face.p(0, 0), face.y, -face.ux, -face.uz).patch(details, -u - w * k, -u + w * k, 0.48 - 0.32 * k, 0.48 + 0.32 * k, -v + out, p));
        quad(1, 0, pick([PINK, CREAM, SKY], i + n0));
        quad(0.62, 0.015, pick([TEAL, ROSE, GREEN], i + n0));
      }
    }
  };
  rail([to, far + 0.1], [from, far + 0.1], 0);
  rail([from + 0.1, far], [from + 0.1, BACK], 1);
  rail([to - 0.1, BACK], [to - 0.1, far], 2);
  rail([WING, BACK + 0.2], [to, BACK + 0.2], 1);
  // An outdoor stair climbs behind the pillars.
  for (let i = 0; i < 14; i++) at.box(mesh, WING - 1 - i * 0.29, BACK + 0.95, 0.32, 1.1, (i * FLOOR) / 14, ((i + 1) * FLOOR) / 14, paint('#8a8580'));
}

function house(site: Site): void {
  // The middle of the front edge of the roof, in metres from the tile's corner.
  const [x, z]: P = [17.32, 91.74];
  const at = new Place(x, z, groundAt(site, x, z) + 0.12, -0.796, -0.605);
  windows(site, at);
  porch(site, at);
  rear(site, at);
  roof(site, at);
}

export default {
  models: [{ name: 'House of Tan Teng Niah', tile: '117_125', build: house }],
  corrections: {
    '3f4afac9': { hide: true, why: 'The house of Tan Teng Niah is modelled by hand' },
    da56a283: { height: 3.4, why: 'A low shelter behind the house of Tan Teng Niah; its height was a guess' },
  },
} satisfies Landmark;
