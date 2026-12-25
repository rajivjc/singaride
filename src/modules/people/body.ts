import { BufferAttribute, BufferGeometry, Color } from 'three';
import { BICYCLE, FIGURE, HEAD_DROP, JOINT, PAINT, PIECES, type JointName, type Paint, type Piece } from './pieces.ts';

type V3 = [number, number, number];
/** Height, half width, half depth, then how far the middle sits forward (-) or back (+). */
type Ring = readonly [y: number, rx: number, rz: number, z?: number];

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const smooth = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const TAU = Math.PI * 2;

/** 0 is for people beside the bike, 3 for specks in the distance. */
export type Detail = 0 | 1 | 2 | 3;
/** The models that hold every piece. Specks have only a few. */
type Whole = Exclude<Detail, 3>;

/**
 * Simpler versions of the nearest model: how far a surface may move in each, in metres, and from how far away
 * it is used. That is less than a pixel on a sharp laptop screen.
 */
export const LIGHTER = [{ allowed: 0.0015, from: 2.5 }, { allowed: 0.003, from: 5 }, { allowed: 0.005, from: 8 }] as const;
/** The same for the second model, which has no other version. */
const SECOND = 0.006;
/** How far a normal may turn, for each metre that a surface may move. Folds are seen by their shading. */
const TURN = 60;
/** Heights at which arms and legs bend. All rows stay there, or skin would show through a bent sleeve. */
const BENDS: Partial<Record<JointName, readonly (readonly [low: number, high: number])[]>> = {
  arm: [[FIGURE.elbow - 0.055, FIGURE.elbow + 0.055], [FIGURE.shoulder - 0.075, FIGURE.shoulder + 0.02]],
  trunk: [[FIGURE.knee - 0.065, FIGURE.knee + 0.065], [FIGURE.hip - 0.1, FIGURE.hip + 0.05]],
};

interface Brush { piece: Piece; paint: Paint; joint: JointName; side: number; tone: string }

/** Collects the surfaces of every piece. Front is -z, up is y, right is x. */
class Sculptor {
  readonly position: number[] = [];
  readonly normal: number[] = [];
  readonly part: number[] = [];
  readonly tone: number[] = [];
  readonly index: number[] = [];
  /** The same corners joined up more simply, for each of LIGHTER. Only the nearest model has these. */
  readonly lighter: number[][] = LIGHTER.map(() => []);
  private brush: Brush = { piece: 'body', paint: 'skin', joint: 'trunk', side: 0, tone: '#fff' };
  private readonly colour = new Color();
  readonly detail: Whole;

  constructor(detail: Whole) {
    this.detail = detail;
  }

  /** `side` is -1 for a left limb, 1 for a right one, and 0 to blend across the body. */
  use(piece: Piece, paint: Paint, joint: JointName = 'trunk', side = 0, tone = '#fff'): this {
    this.brush = { piece, paint, joint, side, tone };
    return this;
  }

  /** A sheet of rows by columns. Neighbouring points share smooth normals. Seen from outside, columns run left to right as rows go up. */
  sheet(rows: V3[][], wrap: boolean, flip = false): this {
    const count = rows[0]!.length;
    const spans = wrap ? count : count - 1;
    const base = this.position.length / 3;
    const normals = rows.map((r) => r.map((): V3 => [0, 0, 0]));
    const tris: [number, number, number][] = [];
    for (let j = 0; j + 1 < rows.length; j++) {
      for (let k = 0; k < spans; k++) {
        const at = [[j, k], [j, (k + 1) % count], [j + 1, (k + 1) % count], [j + 1, k]] as const;
        for (const pick of [[0, 1, 2], [0, 2, 3]] as const) {
          const t = flip ? [pick[0], pick[2], pick[1]] : pick;
          const [a, b, c] = t.map((i) => at[i]!) as [readonly [number, number], readonly [number, number], readonly [number, number]];
          const [p, q, r] = [rows[a[0]]![a[1]]!, rows[b[0]]![b[1]]!, rows[c[0]]![c[1]]!];
          const u = [q[0] - p[0], q[1] - p[1], q[2] - p[2]] as const;
          const v = [r[0] - p[0], r[1] - p[1], r[2] - p[2]] as const;
          const n: V3 = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
          if (Math.hypot(...n) < 1e-10) continue;
          for (const [jj, kk] of [a, b, c]) for (let i = 0; i < 3; i++) normals[jj]![kk]![i]! += n[i]!;
          tris.push([a[0] * count + a[1], b[0] * count + b[1], c[0] * count + c[1]]);
        }
      }
    }
    const { piece, paint, joint, side, tone } = this.brush;
    const { r, g, b } = this.colour.set(tone);
    const drop = joint === 'head' ? HEAD_DROP : 0;
    rows.forEach((row, j) => row.forEach((p, k) => {
      const n = normals[j]![k]!;
      const l = Math.hypot(...n) || 1;
      this.position.push(p[0], p[1] - drop, p[2]);
      this.normal.push(n[0] / l, n[1] / l, n[2] / l);
      // Trunk surfaces below the hips follow the leg on their side of the body.
      const lean = side || 0.98 * (smooth(-0.075, 0.075, p[0]) * 2 - 1);
      this.part.push(JOINT[joint], joint === 'trunk' && side === 0 ? lean : side, PAINT[paint], PIECES[piece]);
      this.tone.push(r, g, b);
    }));
    if (this.detail === 1) this.simplify(rows, base, spans, flip, SECOND, this.index);
    else for (const t of tris) this.index.push(base + t[0], base + t[1], base + t[2]);
    if (this.detail === 0) LIGHTER.forEach(({ allowed }, i) => this.simplify(rows, base, spans, flip, allowed, this.lighter[i]!));
    return this;
  }

  /** Joins up a sheet again without the rows and columns that make little difference. The corners left keep their normals, and so their folds. */
  private simplify(rows: V3[][], base: number, spans: number, flip: boolean, allowed: number, index: number[]): void {
    const count = rows[0]!.length;
    const columns = Array.from({ length: spans + 1 }, (_, k) => k % count);
    const across = columns.map((k) => rows.map((_, j) => j * count + k));
    const along = rows.map((_, j) => columns.map((k) => j * count + k));
    const bends = BENDS[this.brush.joint] ?? [];
    const js = this.needed(along, base, allowed, (j) => bends.some(([low, high]) => rows[j]!.some(([, y]) => y > low && y < high)));
    const ks = this.needed(across, base, allowed);
    const same = (a: number, b: number): boolean => [0, 1, 2].every((i) => Math.abs(this.position[(base + a) * 3 + i]! - this.position[(base + b) * 3 + i]!) < 1e-6);
    for (let j = 0; j + 1 < js.length; j++) {
      for (let k = 0; k + 1 < ks.length; k++) {
        const [low, high] = [js[j]! * count, js[j + 1]! * count];
        const [left, right] = [columns[ks[k]!]!, columns[ks[k + 1]!]!];
        const at = [low + left, low + right, high + right, high + left] as const;
        for (const [a, b, c] of [[at[0], at[1], at[2]], [at[0], at[2], at[3]]] as const) {
          if (same(a, b) || same(b, c) || same(c, a)) continue;
          if (flip) index.push(base + a, base + c, base + b);
          else index.push(base + a, base + b, base + c);
        }
      }
    }
  }

  /** Which of these lines of corners must stay, so that nothing moves by more than `allowed` metres. The first and last always do, and those that `stay`. */
  private needed(lines: number[][], base: number, allowed: number, stay?: (line: number) => boolean): number[] {
    const { position: p, normal: n } = this;
    const [far, turn] = [allowed * allowed, (allowed * TURN) ** 2];
    /** Whether one corner between two others would hardly move or turn if it lay on the line between them. */
    const flat = (a: number, b: number, c: number): boolean => {
      const [x, y, z] = [p[a]!, p[a + 1]!, p[a + 2]!];
      const [dx, dy, dz] = [p[c]! - x, p[c + 1]! - y, p[c + 2]! - z];
      const [ex, ey, ez] = [p[b]! - x, p[b + 1]! - y, p[b + 2]! - z];
      const long = dx * dx + dy * dy + dz * dz;
      const t = long > 0 ? Math.min(1, Math.max(0, (dx * ex + dy * ey + dz * ez) / long)) : 0;
      if ((dx * t - ex) ** 2 + (dy * t - ey) ** 2 + (dz * t - ez) ** 2 > far) return false;
      const bend = (k: number): number => (n[a + k]! + (n[c + k]! - n[a + k]!) * t - n[b + k]!) ** 2;
      return bend(0) + bend(1) + bend(2) <= turn;
    };
    const near = (from: number, to: number): boolean => {
      const [first, last] = [lines[from]!, lines[to]!];
      for (let m = from + 1; m < to; m++) {
        if (stay?.(m)) return false;
        const line = lines[m]!;
        for (let i = 0; i < line.length; i++) if (!flat((first[i]! + base) * 3, (line[i]! + base) * 3, (last[i]! + base) * 3)) return false;
      }
      return true;
    };
    const kept = [0];
    while (kept[kept.length - 1]! < lines.length - 1) {
      const from = kept[kept.length - 1]!;
      let to = from + 1;
      while (to + 1 < lines.length && near(from, to + 1)) to++;
      kept.push(to);
    }
    return kept;
  }

  /** Rings stacked up the y axis around (x, z). `box` above 2 squares the corners off. */
  stack(rings: readonly Ring[], sides: number, x = 0, box = 2, shape?: (p: V3, a: number) => void): this {
    const refined = this.detail === 0 ? refine(rings) : rings;
    const rows = refined.map(([y, rx, rz, z = 0]) => Array.from({ length: sides }, (_, k): V3 => {
      // Starts at the back and goes anticlockwise from above, so faces point outwards.
      const a = (k / sides) * TAU;
      const [s, c] = [Math.sin(a), Math.cos(a)];
      const e = 2 / box;
      const p: V3 = [x + Math.sign(s) * Math.abs(s) ** e * rx, y, z + Math.sign(c) * Math.abs(c) ** e * rz];
      shape?.(p, a);
      return p;
    }));
    return this.sheet(rows, true);
  }

  ball(c: V3, r: V3, sides = 8, rows = 5): this {
    return this.sheet(Array.from({ length: rows + 1 }, (_, j) => {
      const t = (j / rows) * Math.PI;
      return Array.from({ length: sides }, (_, k): V3 => {
        const a = (k / sides) * TAU;
        return [c[0] + Math.sin(a) * Math.sin(t) * r[0], c[1] - Math.cos(t) * r[1], c[2] + Math.cos(a) * Math.sin(t) * r[2]];
      });
    }), true);
  }

  tube(points: readonly V3[], radius: number | readonly number[], sides = 6): this {
    return this.sheet(points.map((p, i) => {
      const from = points[Math.max(0, i - 1)]!;
      const to = points[Math.min(points.length - 1, i + 1)]!;
      const along = unit([to[0] - from[0], to[1] - from[1], to[2] - from[2]]);
      const u = unit(cross(Math.abs(along[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0], along));
      const v = cross(along, u);
      const r = typeof radius === 'number' ? radius : radius[i]!;
      return Array.from({ length: sides }, (_, k): V3 => {
        const [c, s] = [Math.cos((k / sides) * TAU) * r, Math.sin((k / sides) * TAU) * r];
        return [p[0] + u[0] * c + v[0] * s, p[1] + u[1] * c + v[1] * s, p[2] + u[2] * c + v[2] * s];
      });
    }), true);
  }

  /** A box with rounded edges, standing on `y0`. */
  bag(cx: number, y0: number, cz: number, rx: number, height: number, rz: number, sides = 10, soft = 0.03): this {
    const y1 = y0 + height;
    return this.stack([
      [y0, 0.001, 0.001, cz], [y0, rx - soft, rz - soft, cz], [y0 + soft, rx, rz, cz],
      [y1 - soft, rx * 0.97, rz * 0.96, cz], [y1, rx - soft, rz - soft, cz], [y1, 0.001, 0.001, cz],
    ], sides, cx, 5);
  }

  build(): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.position), 3));
    g.setAttribute('normal', new BufferAttribute(Int8Array.from(this.normal, (v) => Math.round(v * 127)), 3, true));
    g.setAttribute('part', new BufferAttribute(new Float32Array(this.part), 4));
    g.setAttribute('tone', new BufferAttribute(Uint8Array.from(this.tone, (v) => Math.round(v * 255)), 3, true));
    g.setIndex(new BufferAttribute(new Uint16Array(this.index), 1));
    if (this.detail === 0) g.userData.lighter = this.lighter.map((l) => Uint16Array.from(l));
    return g;
  }
}

const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v: V3): V3 => {
  const l = Math.hypot(...v) || 1;
  return [v[0] / l, v[1] / l, v[2] / l];
};

/** Adds a ring between each pair, on a curve through them. */
function refine(rings: readonly Ring[]): Ring[] {
  const out: Ring[] = [];
  const at = (i: number, k: number): number => rings[Math.min(rings.length - 1, Math.max(0, i))]![k] ?? 0;
  rings.forEach((ring, i) => {
    out.push(ring);
    if (i + 1 >= rings.length) return;
    const mid = [0, 1, 2, 3].map((k) => (9 * (at(i, k) + at(i + 1, k)) - at(i - 1, k) - at(i + 2, k)) / 16);
    // Hems and shoulders turn sharply. A curve would bulge there.
    const sharp = Math.abs(at(i + 1, 0) - at(i, 0)) < 0.03;
    for (let k = 0; k < 3; k++) {
      const [lo, hi] = [Math.min(at(i, k), at(i + 1, k)), Math.max(at(i, k), at(i + 1, k))];
      if (sharp || k === 0) mid[k] = (lo + hi) / 2;
      else mid[k] = Math.max(0.001, Math.min(hi * 1.06, Math.max(lo * 0.94, mid[k]!)));
    }
    out.push(mid as unknown as Ring);
  });
  return out;
}

// --- The shape of a person, used by the body and by anything that lies on it. ---

const TORSO: Ring[] = [
  [0.84, 0.158, 0.108, 0.012], [0.92, 0.166, 0.116, 0.014], [1.02, 0.15, 0.102, 0.004], [1.12, 0.151, 0.1, -0.002],
  [1.23, 0.166, 0.112, -0.004], [1.31, 0.17, 0.106, 0.004], [1.36, 0.16, 0.092, 0.012], [1.398, 0.134, 0.076, 0.017], [1.428, 0.094, 0.065, 0.018], [1.452, 0.058, 0.057, 0.015],
];
const torsoAt = (y: number): Ring => {
  let i = 0;
  while (i < TORSO.length - 2 && TORSO[i + 1]![0] < y) i++;
  const [a, b] = [TORSO[i]!, TORSO[i + 1]!];
  const t = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0])));
  return [y, mix(a[1], b[1], t), mix(a[2], b[2], t), mix(a[3] ?? 0, b[3] ?? 0, t)];
};
/** A point `off` metres outside the chest or back. `a` is 0 at the back and pi at the front. */
const onTorso = (a: number, y: number, off: number): V3 => {
  const [, rx, rz, z = 0] = torsoAt(y);
  return [Math.sin(a) * (rx + off), y, z + Math.cos(a) * (rz + off)];
};

const LEG: Ring[] = [
  [0.06, 0.036, 0.042, 0.012], [0.12, 0.036, 0.04, 0.012], [0.26, 0.05, 0.056, 0.014], [0.36, 0.052, 0.058, 0.01], [0.44, 0.05, 0.053, 0],
  [0.5, 0.053, 0.057, -0.004], [0.62, 0.066, 0.07, -0.002], [0.78, 0.078, 0.084, 0.004], [0.86, 0.055, 0.065, 0.01],
];
const ARM: Ring[] = [
  [0.875, 0.021, 0.026], [0.95, 0.027, 0.03], [1.06, 0.036, 0.037], [1.125, 0.035, 0.036], [1.18, 0.039, 0.04], [1.27, 0.045, 0.049], [1.33, 0.047, 0.053], [1.362, 0.044, 0.052], [1.384, 0.034, 0.046], [1.4, 0.012, 0.03], [1.405, 0.001, 0.001],
];
/** Legs come together a little towards the feet. */
const legX = (side: number, y: number): number => side * mix(0.072, FIGURE.hipSide, smooth(0.1, 0.9, y));
const armX = (side: number, y: number): number => side * (mix(0.232, 0.17, smooth(0.9, 1.32, y)) - 0.066 * smooth(1.3, 1.425, y));

const HEAD: V3 = [0, 1.592, 0.004];
const SKULL: V3 = [0.076, 0.11, 0.095];
/** On the skull, `tilt` radians down from the crown, `a` round from the back. */
const onSkull = (a: number, tilt: number, off: number): V3 => [
  HEAD[0] + Math.sin(a) * Math.sin(tilt) * (SKULL[0] + off),
  HEAD[1] + Math.cos(tilt) * (SKULL[1] + off),
  HEAD[2] + Math.cos(a) * Math.sin(tilt) * (SKULL[2] + off),
];
/** 1 at the front of the head, 0 at the back. */
const frontness = (a: number): number => (1 - Math.cos(a)) / 2;

/**
 * Hair or cloth over the skull, ending at `edge(a)` radians below the crown, then hanging `drop(a)` metres.
 * `part` is an angle at which `drop` may change at once, so that a lock can end in a clean edge.
 */
function shell(
  s: Sculptor, sides: number, rows: number, off: number, edge: (a: number) => number,
  drop?: (a: number) => number, hang?: (a: number, t: number, p: V3) => void, rough = 0,
  lift?: (a: number, t: number) => number, part?: number,
): void {
  const angles = Array.from({ length: sides }, (_, k) => (k / sides) * TAU);
  if (part) {
    for (const a of [part, TAU - part]) angles.push(a - 0.004, a + 0.004);
    angles.sort((a, b) => a - b);
  }
  // With so few corners, the flats between them would cut into the head.
  if (s.detail === 2) off += 0.013;
  const cap = Array.from({ length: rows + 1 }, (_, j) => angles.map((a, k): V3 => {
    const t = j / rows;
    const wob = rough ? rough * Math.sin(k * 2.4 + j * 2.9) * Math.sin(t * Math.PI) : 0;
    // Thin at the edge, so it sits on the skin.
    return onSkull(a, edge(a) * t + 0.001, off * (drop ? 1 : 1 - 0.35 * t ** 8) + wob + (lift?.(a, t) ?? 0));
  }));
  if (drop) {
    const steps = s.detail === 0 ? 5 : 2;
    const last = cap[rows]!;
    for (let j = 1; j <= steps; j++) {
      cap.push(last.map((p, k): V3 => {
        const q: V3 = [p[0], p[1] - drop(angles[k]!) * (j / steps), p[2]];
        hang?.(angles[k]!, j / steps, q);
        return q;
      }));
    }
    // The inside of the hair on the far side of the neck and face.
    s.sheet(s.detail === 0 ? cap : cap.slice(rows), true);
  }
  // Rows go downwards here, so faces are turned round.
  s.sheet(cap, true, true);
}

/** A soft bump: 1 in the middle, fading out over `wide` and `high`. */
const bump = (x: number, y: number, cx: number, cy: number, wide: number, high: number): number => Math.exp(-(((x - cx) / wide) ** 2) - ((y - cy) / high) ** 2);

/** How far the face stands out from a plain egg at each spot, in metres. Eyes, brows and lips are painted on: see material.ts. */
function features(px: number, y: number): number {
  const x = Math.abs(px);
  // The nose widens and rises from between the eyes to its tip, then turns under.
  const down = smooth(1.614, 1.567, y);
  const under = smooth(1.5535, 1.5615, y);
  const ridge = Math.exp(-((x / mix(0.0075, 0.0105, down)) ** 2));
  const nose = ridge * mix(0.006, 0.0215, down ** 1.3) * under * (1 - smooth(1.606, 1.636, y));
  const wings = bump(x, y, 0.0118, 1.5635, 0.0055, 0.0062) * 0.0085;
  const brow = bump(x, y, 0.028, 1.6235, 0.02, 0.0085) * 0.0035;
  const socket = bump(x, y, 0.0315, 1.604, 0.0165, 0.0125) * 0.0085;
  const eye = bump(x, y, 0.0315, 1.6015, 0.0105, 0.0065) * 0.0042;
  const cheek = bump(x, y, 0.046, 1.571, 0.018, 0.014) * 0.0035;
  const besideMouth = bump(x, y, 0.034, 1.538, 0.013, 0.016) * 0.0035;
  const mouth = bump(x, y, 0, 1.541, 0.021, 0.012) * 0.004;
  const lips = (bump(x, y, 0, 1.5452, 0.016, 0.0034) * 0.0026 + bump(x, y, 0, 1.535, 0.0135, 0.0042) * 0.0034);
  const belowLip = bump(x, y, 0, 1.522, 0.016, 0.006) * 0.0025;
  const chin = bump(x, y, 0, 1.502, 0.017, 0.012) * 0.0055;
  return nose + wings + brow - socket + eye + cheek - besideMouth + mouth + lips - belowLip + chin;
}

/** The head of someone beside the bike, with most of its corners at the front. */
function addFace(s: Sculptor, egg: readonly Ring[]): void {
  const ys: number[] = [1.482, 1.4835, 1.487, 1.492];
  for (let y = 1.498; y < 1.636; y += 0.0056) ys.push(y);
  ys.push(1.645, 1.658, 1.672, 1.684, 1.693, 1.699, 1.702);
  const angles: number[] = [];
  for (let i = 0; i < 9; i++) angles.push(mix(-2.05, 2.05, i / 9));
  for (let i = 0; i < 31; i++) angles.push(mix(2.05, TAU - 2.05, i / 31));
  const rows = ys.map((y) => {
    let i = 0;
    while (i < egg.length - 2 && egg[i + 1]![0] < y) i++;
    const [a, b] = [egg[i]!, egg[i + 1]!];
    const t = (y - a[0]) / (b[0] - a[0]);
    // Through the middle rings on a curve, so that no edge shows across the cheeks.
    const along = (k: number): number => {
      const [v0, v1, v2, v3] = [egg[Math.max(0, i - 1)]!, a, b, egg[Math.min(egg.length - 1, i + 2)]!].map((r) => r[k] ?? 0) as [number, number, number, number];
      const [y0, y1, y2, y3] = [egg[Math.max(0, i - 1)]![0], a[0], b[0], egg[Math.min(egg.length - 1, i + 2)]![0]];
      const m1 = ((v2 - v0) / (y2 - y0)) * (y2 - y1);
      const m2 = ((v3 - v1) / (y3 - y1)) * (y2 - y1);
      if (i < 3 || i > egg.length - 5) return mix(v1, v2, t);
      return (2 * t ** 3 - 3 * t * t + 1) * v1 + (t ** 3 - 2 * t * t + t) * m1 + (3 * t * t - 2 * t ** 3) * v2 + (t ** 3 - t * t) * m2;
    };
    const [rx, rz, z] = [along(1), along(2), along(3)];
    return angles.map((q): V3 => {
      const e = 2 / 2.15;
      const [sn, c] = [Math.sin(q), Math.cos(q)];
      const p: V3 = [Math.sign(sn) * Math.abs(sn) ** e * rx, y, z + Math.sign(c) * Math.abs(c) ** e * rz];
      const front = smooth(0.25, 0.7, -c);
      // Temples are flatter than an egg.
      p[0] *= 1 - 0.02 * front * bump(0, y, 0, 1.612, 1, 0.03);
      p[2] -= front * features(p[0], y);
      return p;
    });
  });
  s.use('body', 'skin', 'head', 1).sheet(rows, true);
}

function addBody(s: Sculptor): void {
  const { detail } = s;
  const n = [14, 8, 5][detail]!;
  const m = [12, 6, 4][detail]!;
  const few = (rings: Ring[], keep: number[]): Ring[] => (detail === 2 ? keep.map((i) => rings[i]!) : rings);

  // Head: a jaw that narrows to the chin, under a rounder skull.
  const face: Ring[] = [
    [1.482, 0.001, 0.001, -0.05], [1.484, 0.026, 0.024, -0.052], [1.5, 0.045, 0.05, -0.032], [1.53, 0.061, 0.078, -0.008], [1.57, 0.071, 0.091, 0.002], [1.61, 0.0755, 0.095, 0.004],
    [1.65, 0.071, 0.088, 0.004], [1.68, 0.053, 0.067, 0.004], [1.698, 0.024, 0.03, 0.004], [1.702, 0.001, 0.001, 0.004],
  ];
  if (detail === 0) addFace(s, face);
  s.use('body', 'skin', 'head');
  if (detail > 0) s.stack(few(face, [0, 2, 4, 6, 9]), n, 0, 2.15);
  if (detail < 2) {
    s.stack([[1.4, 0.078, 0.07, 0.02], [1.425, 0.063, 0.062, 0.018], [1.455, 0.049, 0.052, 0.013], [1.5, 0.046, 0.05, 0.006], [1.53, 0.044, 0.048, 0.004]], m);
    for (const side of [-1, 1]) s.ball([side * 0.077, 1.59, 0.006], [0.01, 0.028, 0.017], detail ? 4 : 7, detail ? 2 : 4);
  }
  if (detail === 1) {
    // Nose.
    s.sheet([
      [[-0.007, 1.612, -0.086], [0, 1.614, -0.095], [0.007, 1.612, -0.086]].reverse() as V3[],
      [[-0.01, 1.585, -0.087], [0, 1.582, -0.107], [0.01, 1.585, -0.087]].reverse() as V3[],
      [[-0.017, 1.567, -0.086], [0, 1.566, -0.114], [0.017, 1.567, -0.086]].reverse() as V3[],
      [[-0.01, 1.56, -0.085], [0, 1.558, -0.096], [0.01, 1.56, -0.085]].reverse() as V3[],
    ], false, true);
    for (const side of [-1, 1]) {
      s.use('body', 'own', 'head', 0, '#2a201b').ball([side * 0.031, 1.602, -0.083], [0.012, 0.006, 0.008], 4, 2);
      s.use('body', 'hair', 'head').tube([[side * 0.049, 1.621, -0.0785], [side * 0.032, 1.6275, -0.09], [side * 0.014, 1.623, -0.0935]], 0.004, 4);
    }
    // Lips take the skin's colour, a little redder.
    s.use('body', 'skin', 'head', 0, '#d49a90');
    s.tube([[-0.022, 1.54, -0.081], [0, 1.539, -0.092], [0.022, 1.54, -0.081]], [0.002, 0.005, 0.002], 4);
  }

  for (const side of [-1, 1]) {
    // Arms, already turned inwards slightly so that hands face the thighs.
    s.use('body', 'skin', 'arm', side);
    const arm = few(ARM, [0, 2, 5, 8]).map(([y, rx, rz]): Ring => [y, rx, rz, mix(-0.012, 0.01, smooth(0.9, 1.4, y))]);
    s.stack(arm, m, 0, 2, (p) => { p[0] += armX(side, p[1]); });
    const palm: Ring[] = [[0.7, 0.001, 0.001, -0.022], [0.708, 0.011, 0.02, -0.022], [0.76, 0.015, 0.036, -0.02], [0.81, 0.016, 0.04, -0.016], [0.85, 0.018, 0.034, -0.012], [0.885, 0.02, 0.025, -0.01]];
    if (detail > 0) s.stack(few(palm, [0, 2, 5]), detail === 2 ? 4 : 5, side * 0.232, 2.4);
    if (detail === 0) {
      s.stack([[0.783, 0.001, 0.001, -0.017], [0.788, 0.0125, 0.036, -0.017], [0.81, 0.0145, 0.0395, -0.016], [0.845, 0.0165, 0.034, -0.013], [0.875, 0.019, 0.025, -0.01], [0.895, 0.021, 0.026, -0.008]], 10, side * 0.232, 2.5);
      // Fingers curl loosely towards the thigh, the first one least.
      [[-0.045, 0.074, 0.0088], [-0.0265, 0.082, 0.0092], [-0.008, 0.077, 0.0088], [0.0095, 0.06, 0.0076]].forEach(([z, long, r], i) => {
        const curl = 0.012 + i * 0.005;
        const x = side * 0.232;
        s.tube([[x, 0.797, z!], [x - side * curl * 0.25, 0.79 - long! * 0.4, z!], [x - side * curl, 0.79 - long! * 0.75, z! + 0.001], [x - side * curl * 1.7, 0.79 - long!, z! + 0.002], [x - side * curl * 1.75, 0.787 - long!, z! + 0.002]], [r!, r!, r! * 0.95, r! * 0.72, 0.001], 6);
      });
      s.tube([[side * 0.23, 0.862, -0.03], [side * 0.224, 0.835, -0.054], [side * 0.217, 0.808, -0.066], [side * 0.213, 0.784, -0.069], [side * 0.213, 0.78, -0.069]], [0.0125, 0.0125, 0.0105, 0.008, 0.001], 7);
    }
    // Legs and shoes.
    s.use('body', 'skin', 'trunk', side);
    s.stack(few(LEG, [0, 2, 4, 6]), m, 0, 2, (p) => { p[0] += legX(side, p[1]); });
    s.use('body', 'shoes', 'trunk', side);
    const shoe: [number, number, number][] = [[0.066, 0.02, 0.07], [0.05, 0.034, 0.088], [0, 0.036, 0.09], [-0.06, 0.042, 0.066], [-0.12, 0.044, 0.05], [-0.165, 0.036, 0.042], [-0.19, 0.014, 0.03]];
    const steps = detail === 2 ? [shoe[1]!, shoe[3]!, shoe[6]!] : shoe;
    const k = detail === 2 ? 4 : detail === 1 ? 6 : 10;
    const outline = steps.map(([z, w, h]) => Array.from({ length: k }, (_, i): V3 => {
      const a = (i / k) * TAU;
      return [side * 0.074 + Math.sin(a) * w, Math.max(0.004, h * 0.5 + Math.cos(a) * h * 0.52), z];
    }));
    const close = (row: V3[]): V3[] => {
      const c = row.reduce<V3>((q, p) => [q[0] + p[0] / k, q[1] + p[1] / k, q[2] + p[2] / k], [0, 0, 0]);
      return row.map(() => c);
    };
    s.sheet([close(outline[0]!), ...outline, close(outline[outline.length - 1]!)], true, true);
    if (detail === 0) {
      s.use('body', 'own', 'trunk', side, '#d9d4c8');
      const sole = (y: number, grow: number): V3[] => Array.from({ length: 14 }, (_, i): V3 => {
        const a = (i / 14) * TAU;
        const z = -0.062 + Math.cos(a) * (0.13 + grow);
        return [side * 0.074 + Math.sin(a) * (0.043 + grow + (z < -0.05 ? 0.003 : 0)), y, z];
      });
      s.sheet([sole(0.002, 0), sole(0.02, 0.001), sole(0.024, -0.006)], true);
    }
  }
}

/** Sleeves from the shoulder to `end`, a little wider than the arm. */
function sleeves(s: Sculptor, end: number, loose: number, cuff = 0): void {
  const { detail } = s;
  for (const side of [-1, 1]) {
    const rings: Ring[] = [];
    const push = (y: number, extra: number): void => {
      const i = Math.max(0, ARM.findIndex((r) => r[0] >= y));
      const [a, b] = [ARM[Math.max(0, i - 1)]!, ARM[i]!];
      const t = a === b ? 0 : (y - a[0]) / (b[0] - a[0]);
      rings.push([y, mix(a[1], b[1], t) + extra, mix(a[2], b[2], t) + extra, mix(-0.012, 0.01, smooth(0.9, 1.4, y))]);
    };
    push(end + 0.012, loose * 0.35);
    push(end, loose + cuff);
    for (const y of detail === 2 ? [1.125] : [1.0, 1.08, 1.125, 1.18, 1.26, 1.31]) if (y > end + 0.02) push(y, mix(loose, 0.011, smooth(1.2, 1.31, y)));
    push(1.345, 0.009);
    // The top of the sleeve goes in under the shoulder of the shirt.
    rings.push([1.37, 0.048, 0.056, 0.012], [1.393, 0.034, 0.046, 0.014], [1.407, 0.013, 0.03, 0.015], [1.411, 0.001, 0.001, 0.015]);
    const { piece } = (s as unknown as { brush: Brush }).brush;
    s.use(piece, 'top', 'arm', side);
    s.stack(detail === 0 ? closer(rings, 0.02) : rings, [15, 6, 4][detail]!, 0, 2, (p, a) => {
      if (detail === 0) {
        const y = p[1];
        // Cloth hangs from the outside of the arm, bunches above the elbow and dips in at the armpit.
        const low = 1 - smooth(end, end + 0.12, y);
        const crease = 0.0035 * Math.sin(y * 78 + Math.sin(a) * 2.2 + 1) * smooth(1.0, 1.1, y) * (1 - smooth(1.27, 1.33, y));
        const flat = 1 + (crease + 0.003 * low * Math.sin(a * 3 + 1.2)) / Math.max(0.03, Math.hypot(p[0], p[2]));
        p[0] *= flat;
        p[2] *= flat * (1 - 0.13 * smooth(-0.012, -0.05, p[0] * side) * smooth(1.27, 1.34, y));
        if (y < end + 0.004) p[1] += 0.005 * Math.cos(a) * side;
      }
      p[0] += armX(side, p[1]);
    });
  }
}

/** Rings no further than `gap` apart, on the curve through these. */
function closer(rings: readonly Ring[], gap: number): Ring[] {
  let out: Ring[] = [...rings];
  while (out.some((r, i) => i > 0 && Math.abs(r[0] - out[i - 1]![0]) > gap * 1.5) && out.length < 80) {
    const curve = refine(out);
    // Only where they are too far apart.
    out = curve.filter((_, i) => i % 2 === 0 || Math.abs(curve[i + 1]![0] - curve[i - 1]![0]) > gap * 1.5);
  }
  return out;
}

/** How far loose cloth on the body stands out at angle `a` round from the back, in metres. */
function folds(x: number, y: number, a: number, hem: number): number {
  const side = smooth(0.09, 0.17, Math.abs(x));
  const hang = 1 - smooth(hem + 0.03, hem + 0.33, y);
  const drape = 0.0062 * hang * Math.sin(a * 6 + Math.sin(y * 8) * 1.3 + 0.7) + 0.003 * hang * Math.sin(a * 11 - y * 9);
  const pressed = 0.0042 * side * Math.sin(y * 68 - Math.abs(x) * 34 + (x > 0 ? 1.4 : 0)) * smooth(0.97, 1.08, y) * (1 - smooth(1.24, 1.32, y));
  const waist = 0.0036 * Math.sin(y * 58 + Math.sin(a * 2 + 0.6) * 2.1) * bump(0, y, 0, 1.0, 1, 0.075);
  return drape + pressed + waist;
}

function trunk(s: Sculptor, piece: Piece, hem: Ring[], shape: { waist?: number; chest?: number; bust?: number; neck?: boolean } = {}): void {
  const { waist = 0, chest = 0, bust = 0 } = shape;
  const off = 0.012;
  const upper = TORSO.filter(([y]) => y > hem[hem.length - 1]![0] + 0.03).map(([y, rx, rz, z = 0]): Ring => {
    const w = Math.exp(-(((y - 1.06) / 0.09) ** 2)) * waist;
    const c = Math.exp(-(((y - 1.27) / 0.1) ** 2)) * chest;
    return [y, rx + off + w + c, rz + off + w + c * 0.5, z];
  }).filter(([y]) => y < 1.35);
  // Over the shoulders and up to the neck.
  upper.push([1.362, 0.171, 0.108, 0.012], [1.386, 0.15, 0.096, 0.016], [1.404, 0.124, 0.085, 0.018], [1.42, 0.092, 0.074, 0.018], [1.432, 0.071, 0.066, 0.016]);
  const rings = s.detail === 2 ? [hem[hem.length - 1]!, upper[1]!, upper[3]!, upper[upper.length - 4]!, upper[upper.length - 1]!] : [...hem, ...upper];
  if (s.detail < 2) rings.push([1.434, 0.052, 0.05, 0.014]);
  s.use(piece, 'top');
  const near = s.detail === 0;
  const low = Math.min(...hem.map((r) => r[0]));
  const loose = piece === 'singlet' || piece === 'blouse' ? 0.6 : 1;
  s.stack(near ? closer(rings, piece === 'tunic' ? 0.028 : 0.021) : rings, [34, 11, 6][s.detail]!, 0, 2.25, s.detail === 2 ? undefined : (p, a) => {
    const front = Math.max(0, -Math.cos(a));
    if (bust) p[2] -= bust * front * Math.exp(-(((p[1] - 1.235) / 0.062) ** 2)) * (0.75 + 0.25 * Math.min(1, Math.abs(p[0]) / 0.06));
    // Necklines dip at the front.
    p[1] -= 0.018 * front * smooth(1.41, 1.434, p[1]);
    if (!near) return;
    const out = folds(p[0], p[1], a, low) * loose;
    p[0] += Math.sin(a) * out;
    p[2] += Math.cos(a) * out;
    if (p[1] < low + 0.004) p[1] += 0.004 * Math.sin(a * 3 + 1) - 0.004 * front;
  });
  if (!near) return;
  // The inside of the collar, seen behind the neck.
  s.sheet([[1.432, 0.071, 0.066], [1.4, 0.062, 0.058]].map(([y, rx, rz]) => Array.from({ length: 20 }, (_, k): V3 => {
    const a = (k / 20) * TAU;
    return [Math.sin(a) * rx!, y! - 0.018 * Math.max(0, -Math.cos(a)), 0.016 + Math.cos(a) * rz!];
  })), true);
}

function addTops(s: Sculptor): void {
  const near = s.detail === 0;
  trunk(s, 'tee', [[0.885, 0.15, 0.1, 0.012], [0.87, 0.193, 0.144, 0.013], [0.94, 0.187, 0.135, 0.012]], { waist: 0.018, chest: 0.004 });
  sleeves(s, 1.17, 0.017, 0.004);
  if (near) s.use('tee', 'top', 'trunk', 0, '#dcdcdc').stack([[1.422, 0.076, 0.069, 0.016], [1.431, 0.0745, 0.0685, 0.016], [1.44, 0.064, 0.062, 0.015], [1.4395, 0.057, 0.056, 0.015]], 28, 0, 2, (p, a) => { p[1] -= 0.018 * Math.max(0, -Math.cos(a)); });

  trunk(s, 'shirt', [[0.9, 0.15, 0.1, 0.012], [0.91, 0.178, 0.127, 0.012]], { waist: 0.012 });
  sleeves(s, 0.9, 0.012, 0.003);
  if (s.detail < 2) {
    // Collar, open at the front, then the buttons.
    const collar = (y: number, w: number, d: number, gap: number): V3[] => Array.from({ length: near ? 13 : 7 }, (_, i, ) => {
      const a = mix(Math.PI + gap, 3 * Math.PI - gap, i / (near ? 12 : 6));
      return [Math.sin(a) * w, y - 0.016 * frontness(a), 0.012 + Math.cos(a) * d];
    });
    s.use('shirt', 'top', 'trunk', 0, '#e6e6e6');
    s.sheet([collar(1.432, 0.078, 0.071, 0.3), collar(1.478, 0.058, 0.06, 0.16), collar(1.474, 0.054, 0.056, 0.16)], false);
    if (near) for (let y = 1.0; y < 1.42; y += 0.075) s.use('shirt', 'own', 'trunk', 0, '#cfcac0').ball(onTorso(Math.PI, y, 0.0175), [0.0055, 0.0055, 0.003], 5, 2);
    s.use('shirt', 'own', 'trunk', 0, '#2b2320').stack([[0.893, 0.174, 0.123, 0.013], [0.923, 0.174, 0.123, 0.013]], near ? 22 : 11, 0, 2.25);
  }

  trunk(s, 'blouse', [[0.885, 0.15, 0.1, 0.012], [0.875, 0.19, 0.142, 0.013], [0.94, 0.182, 0.131, 0.012]], { waist: -0.006, chest: -0.006, bust: 0.034 });
  sleeves(s, 1.2, 0.013, 0.006);

  trunk(s, 'singlet', [[0.885, 0.15, 0.1, 0.012], [0.875, 0.189, 0.14, 0.013], [0.94, 0.18, 0.13, 0.012]], { bust: 0.012 });

  // Loose and long: baju kurung, kurta or a plain long top.
  trunk(s, 'tunic', [[0.56, 0.17, 0.13, 0.012], [0.545, 0.208, 0.17, 0.012], [0.7, 0.203, 0.158, 0.012], [0.84, 0.196, 0.144, 0.012], [0.94, 0.188, 0.134, 0.01]], { waist: 0.016, bust: 0.022 });
  sleeves(s, 0.91, 0.02, 0.008);
}

function addBottoms(s: Sculptor): void {
  const { detail } = s;
  // As many sides as the legs inside, or their corners would show through.
  const m = [12, 6, 4][detail]!;
  const leg = (piece: Piece, end: number, hem: number, knee: number, thigh: number, tight = false): void => {
    for (const side of [-1, 1]) {
      s.use(piece, 'bottom', 'trunk', side);
      const ys = detail === 2 ? [0.47, 0.85] : [0.2, 0.34, 0.42, 0.47, 0.53, 0.66, 0.78, 0.86, 0.91];
      const wide = (y: number): number => (tight && y < 0.47 ? mix(0.044, 0.061, smooth(0.12, 0.27, y)) : y < 0.47 ? mix(hem, knee, smooth(end, 0.47, y)) : mix(knee, thigh, smooth(0.47, 0.8, y)));
      const rings: Ring[] = [[end + 0.02, wide(end) - 0.014, wide(end) - 0.01, 0.008], [end, wide(end), wide(end) * 1.12, 0.01]];
      for (const y of ys) if (y > end + 0.03) rings.push([y, wide(y), wide(y) * 1.08, mix(0.002, 0.012, smooth(0.5, 0.9, y))]);
      s.stack(detail === 0 ? closer(rings, 0.028) : rings, detail === 0 ? 16 : m, 0, 2.1, (p, a) => {
        if (detail === 0 && !tight) {
          const y = p[1];
          const hang = 0.0045 * Math.sin(a * 4 + y * 7 + side) * (1 - smooth(end, end + 0.3, y));
          // Creases behind the knee fan out and fade towards the front.
          const knees = 0.0034 * Math.sin(y * 70 + a * 2 + Math.cos(a) * 1.5) * bump(0, y, 0, 0.48, 1, 0.065) * (0.25 + 0.75 * smooth(-0.2, 0.9, Math.cos(a)));
          const stack = end < 0.1 ? 0.0036 * Math.sin(y * 80 + a * 2 + Math.sin(a + side) * 1.6) * (1 - smooth(0.1, 0.2, y)) : 0;
          const grow = 1 + (hang + knees + stack) / Math.max(0.03, Math.hypot(p[0], p[2]));
          p[0] *= grow;
          p[2] *= grow;
        }
        p[0] += legX(side, p[1]);
      });
    }
    // Seat and waist, joining the legs.
    s.use(piece, 'bottom');
    const w = thigh - 0.09;
    s.stack([[0.8, 0.03, 0.03, 0.03], [0.82, 0.115 + w, 0.072 + w, 0.03], [0.88, 0.168 + w, 0.108 + w, 0.02], [0.95, 0.166, 0.115, 0.012], [1.0, 0.157, 0.11, 0.006]], [18, 9, 6][detail]!, 0, 2.2);
  };
  leg('trousers', 0.055, 0.066, 0.071, 0.095);
  leg('shorts', 0.45, 0.092, 0.092, 0.1);
  leg('leggings', 0.1, 0.045, 0.062, 0.09, true);
  leg('cropped', 0.27, 0.079, 0.079, 0.097);

  s.use('skirt', 'bottom');
  s.stack([[0.47, 0.16, 0.13, 0.01], [0.455, 0.206, 0.172, 0.01], [0.56, 0.202, 0.165, 0.01], [0.7, 0.196, 0.15, 0.012], [0.84, 0.182, 0.13, 0.014], [0.95, 0.164, 0.114, 0.01], [1.0, 0.156, 0.11, 0.006]], [20, 10, 6][detail]!);
  s.use('longSkirt', 'bottom');
  s.stack([[0.1, 0.15, 0.13, 0.01], [0.085, 0.202, 0.182, 0.01], [0.28, 0.194, 0.17, 0.01], [0.42, 0.19, 0.162, 0.01], [0.52, 0.19, 0.158, 0.01], [0.7, 0.19, 0.148, 0.012], [0.84, 0.181, 0.13, 0.014], [0.95, 0.164, 0.114, 0.01], [1.0, 0.156, 0.11, 0.006]], [20, 10, 6][detail]!);
}

function addHeads(s: Sculptor): void {
  const { detail } = s;
  const n = [30, 12, 6][detail]!;
  const rows = [7, 4, 2][detail]!;
  // Higher at the forehead, lower towards the nape.
  const hairline = (front: number, side: number, back: number) => (a: number): number => {
    const f = frontness(a);
    return f > 0.5 ? mix(side, front, smooth(0.66, 0.9, f)) : mix(back, side, smooth(0.05, 0.5, f));
  };
  s.use('shortHair', 'hair', 'head');
  // Fuller on top and swept to one side, with an uneven edge.
  const near = detail === 0;
  const ragged = (edge: (a: number) => number) => (a: number): number => edge(a) + (near ? 0.022 * Math.sin(a * 11 + 1) + 0.02 * Math.sin(a * 19) : 0);
  const swept = (a: number, t: number): number => 0.016 * Math.sin(Math.min(1, t * 1.25) * Math.PI) * (0.55 + 0.45 * Math.sin(a + 0.9)) * (0.4 + 0.6 * frontness(a));
  // Cut short at the sides and nape.
  shell(s, near ? 40 : n, rows, 0.016, ragged(near ? hairline(0.93, 1.6, 2.06) : hairline(1.0, 1.56, 2.08)), undefined, undefined, near ? 0.0012 : 0.002,
    (a, t) => swept(a, t) - (near ? 0.0095 * smooth(0.45, 0.95, t) * (1 - smooth(0.75, 0.95, frontness(a))) : 0));
  s.use('curls', 'hair', 'head');
  shell(s, n, rows, 0.026, hairline(0.95, 1.7, 2.15), undefined, undefined, detail === 2 ? 0 : 0.007);
  s.use('bob', 'hair', 'head');
  const behindFace = (a: number, deep: number): number => deep * (1 - smooth(0.62, 0.67, frontness(a)));
  shell(s, n, rows, 0.017, ragged(hairline(1.02, 1.6, 1.6)), (a) => behindFace(a, 0.115), (a, t, p) => { p[0] *= 1 + 0.12 * t; p[2] += 0.006 * t * Math.cos(a); if (near) p[1] += 0.004 * t * Math.sin(a * 13); }, 0.001, swept);
  s.use('longHair', 'hair', 'head');
  // Full at the sides, with locks that fall past the cheeks and rest on the chest.
  const parting = 2.2;
  const hangs = (a: number): number => (Math.abs(a - Math.PI) > Math.PI - parting ? 1 : 0);
  const beside = (a: number): number => smooth(0.45, 0.7, frontness(a)) * hangs(a);
  shell(s, n + (near ? 6 : 0), rows, 0.021, ragged(hairline(0.88, 1.6, 1.62)), (a) => (0.28 - 0.03 * beside(a)) * hangs(a), (a, t, p) => {
    p[0] *= 1 + mix(0.3 * t + 0.1 * Math.sin(t * Math.PI), 0.16 * t, beside(a));
    p[2] += 0.035 * t * Math.max(0, Math.cos(a)) - 0.05 * t ** 1.4 * beside(a);
    if (near) p[1] += 0.012 * t * Math.sin(a * 9);
  }, 0.001, (a, t) => swept(a, t) + mix(0.005 * t * Math.abs(Math.sin(a)), -0.017 * t ** 3, smooth(0.45, 0.75, frontness(a))), parting);
  s.use('ponytail', 'hair', 'head');
  shell(s, n, rows, 0.013, ragged(hairline(0.9, 1.5, 2.05)), undefined, undefined, 0.001);
  const tail: V3[] = [[0, 1.65, 0.09], [0, 1.655, 0.128], [0, 1.6, 0.152], [0, 1.52, 0.145], [0, 1.44, 0.13]];
  s.tube(detail === 2 ? [tail[0]!, tail[2]!, tail[4]!] : tail, detail === 2 ? [0.02, 0.026, 0.004] : [0.016, 0.026, 0.028, 0.022, 0.003], detail === 0 ? 9 : 5);

  // Tudung: close round the face, then over the shoulders and chest.
  s.use('headscarf', 'accent', 'head');
  const sides = n + (detail === 0 ? 4 : 0);
  shell(s, sides, rows, 0.017, (a) => mix(2.2, 0.92, smooth(0.7, 0.94, frontness(a))), detail === 0 ? (a) => 0.03 * (1 - smooth(0.4, 0.72, frontness(a))) : undefined);
  s.use('headscarf', 'accent', 'trunk', 0.001);
  const fold = detail === 0 ? 0.004 : 0;
  s.stack([
    [1.27, 0.12, 0.09, 0], [1.262, 0.186, 0.152, 0.0], [1.33, 0.212, 0.152, 0.004], [1.39, 0.19, 0.136, 0.012], [1.428, 0.135, 0.108, 0.012], [1.452, 0.08, 0.092, -0.004], [1.496, 0.083, 0.099, 0.002], [1.521, 0.083, 0.1, 0.01], ...(detail === 0 ? [[1.546, 0.081, 0.098, 0.013] as Ring] : []),
  ], sides, 0, 2, (p, a) => {
    p[0] += Math.sin(a * 5 + p[1] * 14) * fold;
    // Pinned under the chin, it falls in soft folds over the chest.
    const soft = fold * 1.4 * Math.sin(a * 9 - p[1] * 30 * Math.sign(p[0])) * (1 - smooth(1.38, 1.44, p[1]));
    p[0] += Math.sin(a) * soft;
    p[2] += Math.cos(a) * soft;
    // Open at the face above the chin.
    if (p[1] > 1.456) p[2] = Math.max(p[2], -0.066 + (p[1] - 1.456) * 0.5);
  });

  // A dastar rises to a point over the forehead. The beard goes with it.
  s.use('turban', 'accent', 'head');
  shell(s, n + 2, rows + 1, 0.03, (a) => mix(1.7, 0.98, smooth(0.35, 1, frontness(a))));
  if (detail < 2) {
    for (let i = 0; i < (detail ? 2 : 4); i++) {
      for (const side of [-1, 1]) {
        s.tube(Array.from({ length: detail ? 5 : 9 }, (_, k): V3 => {
          const a = Math.PI - side * (k / (detail ? 4 : 8)) * 2.7;
          return onSkull(a, mix(0.95 - i * 0.17, 1.55 - i * 0.2, smooth(0, 1, k / (detail ? 4 : 8))), 0.031);
        }), 0.011, 5);
      }
    }
  }
  s.use('turban', 'hair', 'head');
  s.stack([[1.452, 0.001, 0.001, -0.052], [1.46, 0.028, 0.026, -0.05], [1.49, 0.05, 0.053, -0.034], [1.52, 0.063, 0.078, -0.013], [1.545, 0.069, 0.076, 0.004]], n, 0, 2.1, (p, a) => {
    if (p[1] > 1.53) p[2] = Math.max(p[2], -0.071);
    if (p[1] > 1.54) p[1] += 0.035 * (1 - smooth(0.5, 0.8, frontness(a)));
  });

  s.use('cap', 'accent', 'head');
  shell(s, n, rows, 0.017, () => 1.22);
  const brim = (r: number, y: number): V3[] => Array.from({ length: detail === 2 ? 3 : 7 }, (_, i): V3 => {
    const a = Math.PI + mix(-1.05, 1.05, i / (detail === 2 ? 2 : 6));
    return [Math.sin(a) * 0.088, y - 0.01 * Math.sin(a) ** 2, HEAD[2] - 0.05 + Math.cos(a) * (0.05 + r)];
  });
  s.sheet([brim(0, 1.638), brim(0.082, 1.628), brim(0.08, 1.624), brim(0, 1.632)], false, true);

  s.use('sunHat', 'accent', 'head');
  s.stack([[1.632, 0.084, 0.102, 0.004], [1.618, 0.17, 0.188, 0.004], [1.622, 0.172, 0.19, 0.004], [1.645, 0.093, 0.111, 0.004], [1.7, 0.084, 0.1, 0.004], [1.722, 0.06, 0.074, 0.004], [1.726, 0.001, 0.001, 0.004]], n);
  if (detail < 2) s.use('sunHat', 'own', 'head', 0, '#3b322c').stack([[1.648, 0.0935, 0.1115, 0.004], [1.668, 0.0905, 0.108, 0.004]], n);

  s.use('helmet', 'accent', 'head');
  shell(s, n, rows, 0.031, (a) => mix(1.5, 1.12, frontness(a)));
  if (detail === 0) {
    s.use('helmet', 'own', 'head', 0, '#23262a');
    for (const x of [-0.045, 0, 0.045]) s.tube([[x, 1.69, -0.085], [x, 1.727 - Math.abs(x) * 0.25, -0.02], [x, 1.722 - Math.abs(x) * 0.25, 0.05], [x, 1.68, 0.108]], [0.004, 0.0085, 0.0085, 0.004], 5);
  }
  if (detail < 2) s.use('helmet', 'own', 'head', 0, '#23262a').tube([[-0.082, 1.58, -0.005], [-0.055, 1.5, -0.04], [0, 1.476, -0.056], [0.055, 1.5, -0.04], [0.082, 1.58, -0.005]], 0.005, 4);

  if (detail < 2) {
    s.use('glasses', 'own', 'head', 0, '#191b1f');
    for (const side of [-1, 1]) {
      const ring = Array.from({ length: detail ? 5 : 19 }, (_, i): V3 => {
        const a = (i / (detail ? 4 : 18)) * TAU;
        return [side * 0.033 + Math.sin(a) * 0.023, 1.6 + Math.cos(a) * 0.017, -0.1 + Math.abs(Math.sin(a) * 0.004)];
      });
      s.tube(ring, detail ? 0.0022 : 0.0014, detail ? 3 : 5).tube([[side * 0.056, 1.606, -0.097], [side * 0.08, 1.605, 0.0]], detail ? 0.0024 : 0.0015, detail ? 3 : 5);
    }
    s.tube([[-0.011, 1.603, -0.102], [0.011, 1.603, -0.102]], detail ? 0.002 : 0.0014, detail ? 3 : 5);
  }
}

function addThings(s: Sculptor): void {
  const { detail } = s;
  const near = detail === 0;
  const n = [14, 8, 4][detail]!;

  s.use('backpack', 'accent').bag(0, 1.0, 0.205, 0.135, 0.4, 0.082, n + 2, 0.035);
  if (detail < 2) {
    s.use('backpack', 'accent', 'trunk', 0, '#b8b8b8').bag(0, 1.03, 0.285, 0.105, 0.2, 0.034, n, 0.02);
    s.use('backpack', 'accent', 'trunk', 0, '#8f8f8f');
    for (const side of [-1, 1]) {
      const strap: V3[] = [[side * 0.09, 1.36, 0.14], [side * 0.105, 1.432, 0.03], [side * 0.112, 1.36, -0.112], [side * 0.125, 1.22, -0.123], [side * 0.165, 1.08, -0.05], [side * 0.13, 1.04, 0.13]];
      if (!near) s.tube(strap, 0.014, 4);
      else {
        // Flat webbing that lies on the shoulder and chest.
        const line: V3[] = [[side * 0.088, 1.33, 0.15], [side * 0.096, 1.386, 0.11], [side * 0.1, 1.413, 0.06], [side * 0.103, 1.419, 0.012], [side * 0.106, 1.403, -0.05], [side * 0.11, 1.37, -0.1], [side * 0.114, 1.3, -0.124], [side * 0.122, 1.22, -0.13], [side * 0.142, 1.14, -0.112], [side * 0.18, 1.08, -0.05], [side * 0.176, 1.05, 0.05], [side * 0.13, 1.04, 0.14]];
        s.sheet(line.map(([x, y, z], i): V3[] => {
          const [b, c] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
          const along = unit([c[0] - b[0], c[1] - b[1], c[2] - b[2]]);
          const across = unit(cross(along, unit([x * 0.6, i < 6 && i > 1 ? 1 : 0.05, z])));
          const out = unit(cross(across, along));
          const at = (u: number, v: number): V3 => [x + across[0] * u + out[0] * v, y + across[1] * u + out[1] * v, z + across[2] * u + out[2] * v];
          return [at(-0.02, 0), at(-0.017, 0.007), at(0.017, 0.007), at(0.02, 0), at(0, -0.006)];
        }), true);
      }
    }
  }

  s.use('tote', 'accent', 'trunk', 0.001).bag(0.225, 0.78, 0.0, 0.042, 0.27, 0.15, n, 0.015);
  if (detail < 2) for (const z of [-0.07, 0.07]) s.tube([[0.225, 1.04, z], [0.215, 1.25, z * 0.7], [0.15, 1.435, z * 0.3]], 0.008, 4);

  if (detail < 2) {
    s.use('lanyard', 'accent');
    for (const side of [-1, 1]) {
      s.tube([[side * 0.066, 1.438, 0.0], onTorso(Math.PI - side * 0.38, 1.35, 0.018), onTorso(Math.PI - side * 0.16, 1.24, 0.02), onTorso(Math.PI, 1.14, 0.022)], 0.005, near ? 4 : 3);
    }
    const [, , z] = onTorso(Math.PI, 1.09, 0.02);
    s.use('lanyard', 'own', 'trunk', 0, '#f1f1ee').bag(0, 1.05, z - 0.004, 0.03, 0.088, 0.004, 8, 0.002);

    s.use('phone', 'own', 'arm', 1, '#15171b').bag(0.214, 0.705, -0.04, 0.006, 0.15, 0.037, 8, 0.004);

    // Over the left shoulder: the loose end of a sari, or a dupatta.
    s.use('drape', 'accent');
    const strips = near ? 5 : 2;
    const path: [number, number, number][] = [
      [Math.PI * 0.55, 0.95, 0.026], [Math.PI * 0.75, 1.02, 0.028], [Math.PI * 0.95, 1.14, 0.038], [Math.PI * 1.1, 1.27, 0.052], [Math.PI * 1.27, 1.37, 0.028],
    ];
    const row = (t: number): V3[] => [
      ...path.map(([a, y, off]) => onTorso(a, y + (t - 0.5) * 0.15, off + 0.004 * Math.sin(t * 9))),
      [-0.105 - 0.05 * (t - 0.5), 1.452 - 0.012 * t, 0.01], [-0.11 - 0.09 * (t - 0.5), 1.38, 0.13], [-0.1 - 0.13 * (t - 0.5), 1.12, 0.15], [-0.095 - 0.15 * (t - 0.5), 0.84, 0.175],
    ];
    const sheet = Array.from({ length: strips + 1 }, (_, i) => row(i / strips));
    s.sheet(sheet, false, true).sheet(sheet, false);
  }

  s.use('shopping', 'accent', 'arm', -1).bag(-0.235, 0.36, -0.02, 0.05, 0.27, 0.13, n, 0.012);
  if (detail < 2) for (const z of [-0.07, 0.03]) s.tube([[-0.235, 0.62, z], [-0.235, 0.76, -0.02]], 0.004, 3);

  // Umbrellas are for the sun as much as the rain. The right hand holds it: see the arm poses.
  const [ux, uz] = [0.205, -0.27];
  const canopy = (r: number, y: number): V3[] => Array.from({ length: detail === 2 ? 6 : 16 }, (_, k): V3 => {
    const a = (k / (detail === 2 ? 6 : 16)) * TAU;
    // Eight ribs, with the cloth dipping between them.
    const rib = detail === 2 || k % 2 === 0 ? 1 : 0.95;
    return [ux + Math.sin(a) * r * rib, y + (rib < 1 ? r * 0.025 : 0), uz + 0.1 + Math.cos(a) * r * rib];
  });
  const dome = [canopy(0.52, 1.83), canopy(0.38, 1.95), canopy(0.2, 2.03), canopy(0.001, 2.065)];
  s.use('umbrella', 'accent').sheet(dome, true).use('umbrella', 'accent', 'trunk', 0, '#9a9a9a').sheet(dome, true, true);
  if (detail < 2) s.use('umbrella', 'own', 'trunk', 0, '#3a3d42').tube([[ux, 1.06, uz], [ux, 1.2, uz], [ux, 2.1, uz + 0.1]], [0.012, 0.007, 0.006], 5);

  s.use('deliveryBox', 'accent').bag(0, 1.0, 0.33, 0.21, 0.42, 0.2, n, 0.02);
}

/** A city bike, under a rider whose hips are at BICYCLE.hip. */
function addBicycle(s: Sculptor): void {
  const { detail } = s;
  const { crankY, crankZ, crank, wheel: r, rearZ, frontZ, pedalSide, hip } = BICYCLE;
  const near = detail === 0;
  const k = near ? 7 : 4;
  const seat: V3 = [0, 0.78, -0.02];
  const [headTop, headLow, bracket]: V3[] = [[0, 0.86, -0.6], [0, 0.72, -0.645], [0, crankY, crankZ]] as V3[] as [V3, V3, V3];
  s.use('bicycle', 'accent', 'still');
  s.tube([bracket!, seat], 0.017, k).tube([seat, headTop!], 0.016, k).tube([bracket!, headLow!], 0.02, k).tube([headTop!, headLow!], 0.022, k);
  if (detail < 2) {
    for (const x of [-0.05, 0.05]) {
      s.tube([[x * 0.5, crankY, crankZ], [x, r, rearZ]], 0.009, k).tube([[x * 0.3, 0.75, -0.02], [x, r, rearZ]], 0.008, k);
      s.tube([[x, 0.71, -0.65], [x, r, frontZ]], 0.012, k);
    }
  }
  s.use('bicycle', 'own', 'still', 0, '#9a9fa5');
  s.tube([seat, [0, 0.9, 0.01]], 0.013, k).tube([headTop!, [0, 1.0, -0.575]], 0.013, k);
  s.tube([[-0.27, 1.02, -0.52], [-0.12, 1.02, -0.59], [0.12, 1.02, -0.59], [0.27, 1.02, -0.52]], 0.012, k);
  s.use('bicycle', 'own', 'still', 0, '#1b1c1f');
  s.stack([[hip - 0.085, 0.001, 0.001, 0.02], [hip - 0.08, 0.05, 0.12, 0.0], [hip - 0.045, 0.075, 0.13, 0.0], [hip - 0.03, 0.001, 0.001, 0.02]], near ? 12 : 6, 0, 2, (p) => { if (p[2] < 0) p[0] *= Math.max(0.3, 1 + p[2] * 5.4); });
  if (detail < 2) {
    for (const side of [-1, 1]) s.tube([[side * 0.2, 1.02, -0.555], [side * 0.28, 1.02, -0.515]], 0.017, k);
    // Basket and lights.
    s.use('bicycle', 'own', 'still', 0, '#33363a').bag(0, 0.8, -0.79, 0.15, 0.2, 0.11, near ? 12 : 8, 0.02);
    s.use('bicycle', 'own', 'still', 0, '#c5281f').ball([0, 0.72, 0.03], [0.022, 0.03, 0.014], 6, 3);
  }
  const rim = [30, 14, 8][detail]!;
  for (const [joint, z] of [['rearWheel', rearZ], ['frontWheel', frontZ]] as const) {
    const ring = (radius: number, thick: number, color: string): void => {
      s.use('bicycle', 'own', joint, 0, color);
      s.tube(Array.from({ length: rim + 1 }, (_, i): V3 => [0, r + Math.cos((i / rim) * TAU) * radius, z + Math.sin((i / rim) * TAU) * radius]), thick, near ? 6 : 3);
    };
    ring(r - 0.018, 0.018, '#1a1b1d');
    if (detail < 2) ring(r - 0.045, 0.009, '#a9adb2');
    if (near) for (let i = 0; i < 14; i++) s.tube([[i % 2 ? 0.03 : -0.03, r, z], [0, r + Math.cos((i / 14) * TAU) * (r - 0.045), z + Math.sin((i / 14) * TAU) * (r - 0.045)]], 0.0022, 3);
  }
  if (detail === 2) return;
  s.use('bicycle', 'own', 'crank', 0, '#84898f');
  for (const side of [-1, 1]) {
    const x = side * pedalSide;
    s.tube([[x * 0.6, crankY, crankZ], [x * 0.7, crankY, crankZ - side * crank]], 0.011, k);
    s.use('bicycle', 'own', 'crank', 0, '#1b1c1f').ball([x, crankY, crankZ - side * crank], [0.045, 0.02, 0.035], 6, 3).use('bicycle', 'own', 'crank', 0, '#84898f');
  }
  s.tube(Array.from({ length: near ? 17 : 9 }, (_, i, ): V3 => {
    const a = (i / (near ? 16 : 8)) * TAU;
    return [0.045, crankY + Math.cos(a) * 0.075, crankZ + Math.sin(a) * 0.075];
  }), 0.008, 3);
}

/** Someone a few pixels tall: the right colours, shape and stride, in as little as possible. */
function speck(): BufferGeometry {
  const s = new Sculptor(2);
  s.use('body', 'skin', 'head').stack([[1.44, 0.04, 0.045], [1.53, 0.066, 0.085], [1.62, 0.07, 0.09]], 4);
  s.use('body', 'hair', 'head').stack([[1.57, 0.08, 0.1, 0.022], [1.66, 0.084, 0.1, 0.01], [1.712, 0.02, 0.02, 0.004]], 5);
  s.use('body', 'top').stack([[0.88, 0.17, 0.125], [1.1, 0.155, 0.112], [1.33, 0.18, 0.115], [1.44, 0.06, 0.05]], 5);
  for (const side of [-1, 1]) {
    s.use('body', 'top', 'arm', side).stack([[1.12, 0.045, 0.045], [1.39, 0.045, 0.05]], 3, side * 0.19);
    s.use('body', 'skin', 'arm', side).stack([[0.74, 0.02, 0.035], [1.13, 0.036, 0.036]], 3, side * 0.21);
    s.use('body', 'bottom', 'trunk', side).stack([[0.42, 0.075, 0.08], [0.55, 0.078, 0.085], [0.92, 0.09, 0.11]], 4, side * 0.082);
    s.use('trousers', 'bottom', 'trunk', side).stack([[0.03, 0.055, 0.075], [0.47, 0.072, 0.08]], 4, side * 0.076);
    s.use('body', 'skin', 'trunk', side).stack([[0.03, 0.045, 0.07], [0.47, 0.055, 0.06]], 3, side * 0.076);
  }
  s.use('skirt', 'bottom').stack([[0.45, 0.2, 0.17], [0.95, 0.17, 0.12]], 6);
  s.use('longSkirt', 'bottom').stack([[0.08, 0.2, 0.18], [0.95, 0.17, 0.12]], 6);
  s.use('tunic', 'top').stack([[0.55, 0.2, 0.165], [0.95, 0.18, 0.13]], 6);
  s.use('headscarf', 'accent', 'head').stack([[1.3, 0.17, 0.13, 0.01], [1.5, 0.09, 0.1, 0.02], [1.66, 0.09, 0.105, 0.012], [1.72, 0.02, 0.02]], 5);
  s.use('backpack', 'accent').stack([[1.02, 0.13, 0.07, 0.2], [1.38, 0.12, 0.06, 0.19]], 4);
  s.use('deliveryBox', 'accent').stack([[1.0, 0.25, 0.25, 0.33], [1.42, 0.25, 0.25, 0.33], [1.421, 0.001, 0.001, 0.33]], 4);
  s.use('umbrella', 'accent').stack([[1.83, 0.5, 0.5, -0.17], [2.06, 0.001, 0.001, -0.17]], 6, 0.205);
  s.use('umbrella', 'accent', 'trunk', 0, '#9a9a9a').stack([[2.03, 0.001, 0.001, -0.17], [1.83, 0.5, 0.5, -0.17]], 6, 0.205);
  const { wheel: r, frontZ, rearZ, crankY, crankZ } = BICYCLE;
  s.use('bicycle', 'accent', 'still').tube([[0, r, rearZ], [0, crankY, crankZ], [0, 0.8, -0.6], [0, 1, -0.57]], 0.025, 3);
  s.use('bicycle', 'own', 'still', 0, '#1a1b1d');
  for (const z of [rearZ, frontZ]) s.tube(Array.from({ length: 9 }, (_, i): V3 => [0, r + Math.cos((i / 8) * TAU) * (r - 0.02), z + Math.sin((i / 8) * TAU) * (r - 0.02)]), 0.022, 3);
  return s.build();
}

/** The model for one level of detail, holding every piece it can show. The nearest has simpler indexes in `userData.lighter`: see LIGHTER. */
export function sculpt(detail: Detail): BufferGeometry {
  if (detail === 3) return speck();
  const s = new Sculptor(detail);
  addBody(s);
  addTops(s);
  addBottoms(s);
  addHeads(s);
  addThings(s);
  addBicycle(s);
  return s.build();
}
