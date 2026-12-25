/** Two buildings in Toa Payoh that HDB counts among its blocks, but that look like nothing else it built. */
import { lerp, lettering, plain, recess, sidesOf, upright, type Side } from './kit.ts';
import type { Work } from './work.ts';
import type { Paint, V3 } from '../buildings/mesh.ts';
import { circle, rectangle, type P } from '../buildings/shape.ts';

const GLASS = plain('#39444b');

/** A point `along` metres down a side, and `out` metres in front of it. */
const from = (s: Side, along: number, out: number): P => {
  const [x, z] = lerp(s.a, s.b, along / s.length);
  return [x + s.nx * out, z + s.nz * out];
};

/**
 * Block 17A, Lorong 7, January 2023: the gymnastics hall. A round hall of grey concrete, and a low white
 * building round its foot with a red edge, a pink base and a curved row of pillars towards the road.
 */
function gymnastics({ site, ring, holes, base }: Work): void {
  const { mesh, details } = site;
  const [x0, z0] = [Math.min(...ring.map((p) => p[0])), Math.min(...ring.map((p) => p[1]))];
  const [cx, cz, radius, high, low] = [x0 + 15, z0 + 30.2, 15, 14, 5.4];
  const [white, red, pink, grey] = [plain('#e4e4e2'), plain('#b8433d'), plain('#d9a3b5'), plain('#83868a')];
  const sides = sidesOf(ring);
  const round = (s: Side): boolean => [s.a, s.b].every(([x, z]) => Math.abs(Math.hypot(x - cx, z - cz) - radius) < 0.9);
  // The curved front bends inwards, between the hall and the wall by the road.
  const curved = new Set(sides.flatMap((s, i) => {
    const [x, z] = lerp(s.a, s.b, 0.5);
    return x > cx + 10 && z > cz + 10 && s.length < 4 && !round(s) ? [i] : [];
  }));
  const inner = recess(sides, curved, 2.4);
  sides.forEach((s, i) => {
    if (round(s)) return;
    upright(mesh, s.a, s.b, base + low - 0.7, base + low, red);
    if (curved.has(i)) {
      upright(mesh, inner[i]!, inner[(i + 1) % inner.length]!, base, base + low, plain('#70757a'));
      upright(mesh, s.a, s.b, base + 3.9, base + low - 0.7, white);
      // The ends of the covered walk.
      const n = sides.length;
      if (!curved.has((i + n - 1) % n)) upright(mesh, inner[i]!, s.a, base, base + low, white);
      if (!curved.has((i + 1) % n)) upright(mesh, s.b, inner[(i + 1) % n]!, base, base + low, white);
      return;
    }
    // The long wall by the road is pink below.
    const foot = s.length > 14 && s.nx > 0.5 ? base + (s.a[1] > cz ? 2.4 : 0.9) : base;
    if (foot > base) upright(mesh, s.a, s.b, base, foot, pink);
    upright(mesh, s.a, s.b, foot, base + low - 0.7, white);
  });
  const run = [...curved].map((i) => sides[i]!);
  let next = 0;
  for (const s of run) {
    for (; next < s.length; next += 2) mesh.walls(rectangle(...from(s, next, -0.3), s.nz, -s.nx, 0.3, 0.25), base, base + 3.9, white);
    next -= s.length;
  }
  mesh.floor(ring, base + low, { facade: 'roof', colour: '#b7b4ad' }, holes);

  // The hall is a little wider at the top.
  const [foot, top] = [circle(cx, cz, radius, 40), circle(cx, cz, radius + 0.5, 40)];
  mesh.loft(foot, base, top, base + high, grey);
  mesh.floor(top, base + high, { facade: 'roof', colour: '#a9a79f' });
  sidesOf(foot).forEach((s, i) => {
    // Small windows low down, tall ones above them, and a row of middling ones over those.
    for (const [bottom, tall, wide] of [[1.9, 0.8, 0.8], [4.6, 1.9, 0.9], [7.5, 1, 0.8]] as const) {
      if (bottom < low && !facesRoad(s)) continue;
      const lean = 0.07 + ((bottom + tall) / high) * 0.5;
      const m = s.length / 2;
      upright(details, from(s, m - wide / 2, lean), from(s, m + wide / 2, lean), base + bottom, base + bottom + tall, i % 9 === 4 ? plain('#5d676d') : GLASS);
    }
  });
}
/** The low building hides the foot of the hall on the other sides. */
const facesRoad = (s: Side): boolean => s.nx * 0.78 - s.nz * 0.62 > 0.3 || s.nx < -0.3;

/**
 * Block 125A, Lorong 2, January 2023: the town council's office. Two storeys in very pale green, with lime
 * eaves, windows in light blue frames, a grey foot, and a tall gable over the way in.
 */
function office({ site, ring, holes, base }: Work): void {
  const { mesh, details } = site;
  const [pale, lime, blue, grey] = [plain('#dfead6'), plain('#93c251'), plain('#7fb4d6'), plain('#a3a8a6')];
  const top = base + 7;
  const [east, z0, z1] = [Math.max(...ring.map((p) => p[0])), Math.min(...ring.map((p) => p[1])), Math.max(...ring.map((p) => p[1]))];
  const middle = (z0 + z1) / 2;
  for (const s of sidesOf(ring)) {
    upright(mesh, s.a, s.b, base, base + 1.1, grey);
    upright(mesh, s.a, s.b, base + 1.1, top - 0.55, pale);
    // The eaves stand out a little.
    const [a, b] = [from(s, -0.2, 0.25), from(s, s.length + 0.2, 0.25)];
    upright(mesh, a, b, top - 0.55, top, lime);
    mesh.quad([s.a[0], top - 0.55, s.a[1]], [s.b[0], top - 0.55, s.b[1]], [b[0], top - 0.55, b[1]], [a[0], top - 0.55, a[1]], lime);
    const bays = Math.floor(s.length / 3.1);
    for (let k = 0; k < bays; k++) {
      const m = ((k + 0.5) / bays) * s.length;
      const pane = (half: number, bottom: number, high: number, out: number, paint: Paint): void =>
        upright(details, from(s, m - half, out), from(s, m + half, out), base + bottom, base + high, paint);
      pane(1.05, 3.9, 5.9, 0.04, blue);
      pane(0.8, 4.15, 5.65, 0.07, GLASS);
      pane(0.95, 1.1, 3.1, 0.04, GLASS);
    }
  }
  mesh.floor(ring, top, { facade: 'roof', colour: '#a9a79f' }, holes);

  // The gable over the way in stands on two broad piers.
  const [front, back, half, eaves, ridge] = [east - 2.2, east - 11, 4.6, 7.4, 11.2];
  const [road]: Side[] = sidesOf([[front, middle + half], [front, middle - half], [back, middle - half], [back, middle + half]]);
  const s = road!;
  for (const [d, e] of [[0, 2.4], [s.length - 2.4, s.length]] as const) {
    mesh.walls([from(s, d, 0), from(s, e, 0), from(s, e, -0.4), from(s, d, -0.4)], base, base + 5, pale);
    const edge = d ? d : e;
    upright(mesh, from(s, edge - 0.45, 0.06), from(s, edge, 0.06), base, base + 5, lime);
  }
  upright(mesh, from(s, 2.4, -0.4), from(s, s.length - 2.4, -0.4), base, base + 5, GLASS);
  const m = s.length / 2;
  mesh.wall(from(s, 0, 0), from(s, m, 0), base + 5, base + eaves, pale, { rise: [0, ridge - eaves] });
  mesh.wall(from(s, m, 0), from(s, s.length, 0), base + 5, base + eaves, pale, { rise: [ridge - eaves, 0] });
  const deep = back - front;
  upright(mesh, from(s, 0, deep), from(s, 0, 0), base, base + eaves, pale);
  upright(mesh, from(s, s.length, 0), from(s, s.length, deep), base, base + eaves, pale);
  // Two slopes with a lime edge towards the road.
  const at = (along: number, out: number, y: number): V3 => {
    const [x, z] = from(s, along, out);
    return [x, base + y, z];
  };
  const tiles: Paint = { facade: 'tiles', colour: '#a85a48' };
  mesh.quad(at(-0.5, 0.5, eaves - 0.3), at(m, 0.5, ridge + 0.1), at(m, deep, ridge + 0.1), at(-0.5, deep, eaves - 0.3), tiles, [0, 0, 3, 2]);
  mesh.quad(at(m, 0.5, ridge + 0.1), at(s.length + 0.5, 0.5, eaves - 0.3), at(s.length + 0.5, deep, eaves - 0.3), at(m, deep, ridge + 0.1), tiles, [0, 0, 3, 2]);
  mesh.quad(at(-0.5, 0.52, eaves - 0.9), at(m, 0.52, ridge - 0.5), at(m, 0.52, ridge + 0.1), at(-0.5, 0.52, eaves - 0.3), lime);
  mesh.quad(at(m, 0.52, ridge - 0.5), at(s.length + 0.5, 0.52, eaves - 0.9), at(s.length + 0.5, 0.52, eaves - 0.3), at(m, 0.52, ridge + 0.1), lime);
  const [x, z] = from(s, m, 0);
  lettering(details, 'TOWN COUNCIL', x, z, s, base + 5.7, 0.7, { ...pale, accent: 'charcoal' }, 6);
}

export const ODD: Record<string, (work: Work) => void> = {
  '17A|LOR 7 TOA PAYOH': gymnastics,
  '125A|LOR 2 TOA PAYOH': office,
};
