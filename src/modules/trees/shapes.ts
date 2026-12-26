import { BufferAttribute, BufferGeometry, Color, Vector3 } from 'three';
import { spriteBox, type Sprite } from './leaves.ts';
import { random, type Random } from './random.ts';

const UP = new Vector3(0, 1, 0);
/** Makes up for the bark picture being darker than white. */
const BARK_LIGHT = 1.8;

/** What a limb or leaf turns into in the next simpler model. */
export interface Next {
  points: Vector3[];
  /** Radii of a limb, or the width of a leaf. */
  size: number[];
}

/** `count` values evenly spaced along a line of values. */
function resample<T>(values: T[], count: number, mix: (a: T, b: T, t: number) => T): T[] {
  return Array.from({ length: count }, (_, i) => {
    const at = (i / (count - 1)) * (values.length - 1);
    const k = Math.min(values.length - 2, Math.floor(at));
    return mix(values[k]!, values[k + 1]!, at - k);
  });
}
export const resamplePoints = (points: Vector3[], count: number): Vector3[] => resample(points, count, (a, b, t) => a.clone().lerp(b, t));
export const resampleSizes = (sizes: number[], count: number): number[] => resample(sizes, count, (a, b, t) => a + (b - a) * t);

/**
 * Collects the bark and leaves of one plant into a single mesh.
 *
 * Every corner also has its place in the next simpler model. The material moves it
 * there as the plant gets further away, so nothing jumps when the models change over.
 */
export class PlantBuilder {
  private position: number[] = [];
  private normal: number[] = [];
  private uv: number[] = [];
  private color: number[] = [];
  private index: number[] = [];
  /** How far each corner moves to become the next model. */
  private later: number[] = [];

  private vertex(p: Vector3, n: Vector3, u: number, v: number, c: Color, shade: number): number {
    this.position.push(p.x, p.y, p.z);
    this.normal.push(n.x, n.y, n.z);
    this.uv.push(u, v);
    this.color.push(c.r * shade, c.g * shade, c.b * shade);
    this.later.push(0, 0, 0);
    return this.position.length / 3 - 1;
  }

  /** Says where a corner is in the next model. */
  private becomes(vertex: number, p: Vector3): void {
    [p.x, p.y, p.z].forEach((to, k) => {
      this.later[vertex * 3 + k] = to - this.position[vertex * 3 + k]!;
    });
  }

  /** A bent tube through `points`, one radius per point. `next` has as many points as this. */
  limb(points: Vector3[], radii: number[], sides: number, colour: Color, shade = 1, next?: Next): void {
    const [u0, v0, u1, v1] = spriteBox('bark');
    const along = new Vector3();
    const side = new Vector3();
    const other = new Vector3();
    const n = new Vector3();
    const p = new Vector3();
    let before = -1;
    points.forEach((point, i) => {
      along.subVectors(points[Math.min(i + 1, points.length - 1)]!, points[Math.max(i - 1, 0)]!).normalize();
      side.set(1, 0, 0.01).addScaledVector(along, -along.x).normalize();
      other.crossVectors(along, side);
      const start = this.position.length / 3;
      for (let s = 0; s <= sides; s++) {
        const a = (s / sides) * Math.PI * 2;
        n.copy(side).multiplyScalar(Math.cos(a)).addScaledVector(other, Math.sin(a));
        p.copy(point).addScaledVector(n, radii[i]!);
        const vertex = this.vertex(p, n, u0 + ((u1 - u0) * s) / sides, i % 2 ? v1 : v0, colour, shade * BARK_LIGHT);
        if (next) this.becomes(vertex, p.copy(next.points[i]!).addScaledVector(n, next.size[i]!));
      }
      if (before >= 0) {
        for (let s = 0; s < sides; s++) {
          const [a, b, c, d] = [before + s, before + s + 1, start + s, start + s + 1];
          this.index.push(a, c, b, b, c, d);
        }
      }
      before = start;
    });
  }

  /**
   * A flat picture of leaves. `normal` sets how it catches light, not which way it faces.
   * In the next model it is at `next.centre` and `next.scale` times as large.
   */
  card(centre: Vector3, right: Vector3, up: Vector3, sprite: Sprite, normal: Vector3, colour: Color, shade: number, next?: { centre: Vector3; scale: number }): void {
    const [u0, v0, u1, v1] = spriteBox(sprite);
    const p = new Vector3();
    const at = (x: number, y: number, u: number, v: number): number => {
      const vertex = this.vertex(p.copy(centre).addScaledVector(right, x).addScaledVector(up, y), normal, u, v, colour, shade);
      if (next) this.becomes(vertex, p.copy(next.centre).addScaledVector(right, x * next.scale).addScaledVector(up, y * next.scale));
      return vertex;
    };
    const [a, b, c, d] = [at(-1, -1, u0, v0), at(1, -1, u1, v0), at(1, 1, u1, v1), at(-1, 1, u0, v1)];
    this.index.push(a, b, c, a, c, d);
  }

  /** A plain flat shape with corners in order, for soil and stone. */
  slab(corners: Vector3[], normal: Vector3, colour: Color): void {
    const [u0, v0, u1, v1] = spriteBox('bark');
    // Corners all sit in a small patch of the bark picture, which keeps its streaks from showing.
    const at = corners.map((p, i) => this.vertex(p, normal, u0 + (u1 - u0) * (0.4 + 0.02 * (i % 2)), v0 + (v1 - v0) * (0.4 + 0.02 * (i >> 1)), colour, BARK_LIGHT));
    for (let i = 2; i < at.length; i++) this.index.push(at[0]!, at[i - 1]!, at[i]!);
  }

  /** A low stone edge around soil. `ring` goes round the outside, and `inner` is the same ring at the soil. */
  bed(ring: Vector3[], inner: Vector3[], height: number, stone: Color, soil: Color): void {
    const lift = (p: Vector3, y: number): Vector3 => new Vector3(p.x, y, p.z);
    ring.forEach((a, i) => {
      const k = (i + 1) % ring.length;
      const b = ring[k]!;
      const out = new Vector3(b.z - a.z, 0, a.x - b.x).normalize();
      if (out.dot(a) < 0) out.negate();
      this.slab([lift(a, -0.15), lift(b, -0.15), lift(b, height), lift(a, height)], out, stone);
      this.slab([lift(a, height), lift(b, height), lift(inner[k]!, height), lift(inner[i]!, height)], UP, stone);
    });
    this.slab(inner.map((p) => lift(p, height - 0.03)), UP, soil);
  }

  /**
   * A long leaf that bends along `points`, stalk first. It lies level from side
   * to side unless `facing` says which way its flat side looks. `next` has as many
   * points as this.
   */
  frond(points: Vector3[], width: number, sprite: Sprite, colour: Color, shade: number, fold: number, facing = UP, next?: Next): void {
    const [u0, v0, u1, v1] = spriteBox(sprite);
    const across = new Vector3().subVectors(points.at(-1)!, points[0]!).cross(facing);
    if (across.lengthSq() < 1e-6) across.set(1, 0, 0);
    across.normalize();
    const n = new Vector3();
    const p = new Vector3();
    let before = -1;
    points.forEach((point, i) => {
      const t = i / (points.length - 1);
      const along = p.subVectors(points[Math.min(i + 1, points.length - 1)]!, points[Math.max(i - 1, 0)]!).normalize();
      n.crossVectors(across, along).normalize();
      if (n.y < 0) n.negate();
      n.lerp(UP, 0.35).normalize();
      const v = v0 + (v1 - v0) * t;
      const row = [-1, 0, 1].map((s) => {
        const place = (middle: Vector3, wide: number): Vector3 => {
          const q = middle.clone().addScaledVector(across, (s * wide) / 2);
          q.y -= Math.abs(s) * fold * wide;
          return q;
        };
        const vertex = this.vertex(place(point, width), n, u0 + ((u1 - u0) * (s + 1)) / 2, v, colour, shade);
        if (next) this.becomes(vertex, place(next.points[i]!, next.size[i]!));
        return vertex;
      });
      if (before >= 0) {
        for (const s of [0, 1]) this.index.push(before + s, before + s + 1, row[s]!, row[s]!, before + s + 1, row[s + 1]!);
      }
      before = row[0]!;
    });
  }

  /**
   * With `until`, this model is used up to so many metres away, and by then it has
   * turned into the next one.
   */
  geometry(until?: number): BufferGeometry {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.position), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(this.normal), 3));
    g.setAttribute('uv', new BufferAttribute(new Float32Array(this.uv), 2));
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.color), 3));
    if (until !== undefined) {
      const later = new Float32Array((this.later.length / 3) * 4);
      for (let i = 0; i < later.length / 4; i++) later.set([this.later[i * 3]!, this.later[i * 3 + 1]!, this.later[i * 3 + 2]!, until], i * 4);
      g.setAttribute('later', new BufferAttribute(later, 4));
    }
    g.setIndex(new BufferAttribute(new Uint16Array(this.index), 1));
    return g;
  }
}

/** One clump of leaves: an ellipsoid, wider than it is tall. */
export interface Clump {
  at: Vector3;
  radius: number;
  height: number;
}

export interface CrownStyle {
  sprite: Sprite;
  colour: string;
  /** Half the width of one card at full detail. */
  leaf: number;
  /** Cards for the whole crown at full detail. */
  cards: number;
  /** Flowers, on this share of the cards nearest the top. */
  bloom?: { sprite: Sprite; share: number; colour?: string; bright?: number };
  /** Leaves hang down rather than spread out. */
  droop?: number;
  /** For a picture that hangs from its top edge: how wide it is, as a share of its height. */
  hanging?: number;
  /** Makes the leaves this many times lighter, for plants with pale leaves. */
  bright?: number;
}

/** 0 is nearest. Further models have fewer, bigger cards that cover the same crown. */
export type Detail = 0 | 1 | 2 | 3;
const SHARE = [1, 0.3, 0.09, 0.028] as const;

/** How many cards each clump has at a level of detail. Big clumps get more. */
function shareOut(clumps: Clump[], cards: number, detail: Detail): number[] {
  const area = clumps.reduce((sum, c) => sum + c.radius ** 2, 0);
  const total = Math.max(clumps.length, Math.round(cards * SHARE[detail]));
  let owed = 0;
  return clumps.map((c) => {
    owed += (total * c.radius ** 2) / area;
    const n = Math.floor(owed + 1e-6);
    owed -= n;
    return n;
  });
}

/**
 * Every level of detail deals out the same cards in the same order, and simpler
 * ones stop sooner. So a simpler crown is the same crown with fewer, bigger cards.
 */
export function addCrown(b: PlantBuilder, r: Random, clumps: Clump[], style: CrownStyle, detail: Detail): void {
  const colour = new Color(style.colour).multiplyScalar(style.bright ?? 1);
  const petals = new Color(style.bloom?.colour ?? '#ffffff').multiplyScalar(style.bloom?.bright ?? 1);
  const middle = new Vector3();
  let low = Infinity;
  let high = -Infinity;
  for (const c of clumps) {
    middle.add(c.at);
    low = Math.min(low, c.at.y - c.height);
    high = Math.max(high, c.at.y + c.height);
  }
  middle.divideScalar(clumps.length);
  middle.y = low;

  const levels = ([0, 1, 2, 3] as const).map((level) => {
    const counts = shareOut(clumps, style.cards, level);
    return { counts, size: style.leaf * Math.sqrt(style.cards / counts.reduce((a, n) => a + n, 0)) ** 0.8 };
  });
  const [full, here, next] = [levels[0]!, levels[detail]!, levels[detail + 1]];
  const [out, crown, normal, right, up] = Array.from({ length: 5 }, () => new Vector3()) as [Vector3, Vector3, Vector3, Vector3, Vector3];

  clumps.forEach((clump, c) => {
    const own = random(Math.floor(r() * 2 ** 31));
    for (let i = 0; i < here.counts[c]!; i++) {
      const a = own() * Math.PI * 2;
      // Fewer on the underside, where a real crown is hollow.
      const y = -0.45 + 1.45 * own() ** 0.8;
      const flat = Math.sqrt(Math.max(0, 1 - y * y));
      out.set(Math.cos(a) * flat, y, Math.sin(a) * flat);
      const depth = 0.72 + 0.28 * own();
      /** Bigger cards sit deeper, so that the crown stays as wide. */
      const place = (size: number): Vector3 =>
        new Vector3(out.x * clump.radius, out.y * clump.height, out.z * clump.radius)
          .multiplyScalar(depth * Math.max(0.25, 1 - (size * 0.45) / clump.radius)).add(clump.at);
      const p = place(here.size);

      // Light and shade come from the full crown, so they are the same at every level.
      const at = place(full.size);
      crown.subVectors(at, middle).normalize();
      normal.copy(out).multiplyScalar(0.75).addScaledVector(crown, 0.6).addScaledVector(UP, 0.35).normalize();
      // The card itself faces roughly outwards, at a random tilt.
      up.set(own() - 0.5, own() - 0.5, own() - 0.5).multiplyScalar(1.5).add(out).normalize();
      right.set(own() - 0.5, own() - 0.5, own() - 0.5).cross(up).normalize();
      up.cross(right);
      if (style.droop) up.addScaledVector(UP, -style.droop * Math.sign(up.y || 1)).normalize();
      if (style.hanging && up.y < 0) up.negate();
      const scale = here.size * (0.8 + own() * 0.4);
      right.multiplyScalar(scale * (style.hanging ?? 1));
      up.multiplyScalar(scale);

      const height = (at.y - low) / Math.max(0.1, high - low);
      const shade = (0.5 + 0.5 * Math.min(1, height * 1.15)) * (0.72 + 0.28 * Math.max(0, out.y * 0.5 + 0.5)) * (0.9 + own() * 0.2);
      const flowers = own() < (style.bloom?.share ?? 0) && y > 0;
      // A card that the next model leaves out shrinks to nothing.
      const kept = next && i < next.counts[c]!;
      b.card(p, right, up, flowers ? style.bloom!.sprite : style.sprite, normal, flowers ? petals : colour, shade * 1.25,
        next && (kept ? { centre: place(next.size), scale: next.size / here.size } : { centre: p, scale: 0 }));
    }
  });
}
