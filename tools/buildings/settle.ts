/**
 * Keeps walls from flickering. Positions in a tile are rounded to 1/64 m, so a panel two
 * centimetres in front of a wall can end up in the same place as the wall. Here the one
 * that belongs in front steps forward until it stays there.
 *
 * Far away the graphics card can't tell even 20 cm apart. So each surface that lies on
 * another one is marked, and the building material draws it a little nearer to the eye.
 */
import { COLOUR_STEP, ON_TOP } from '../../src/modules/buildings/facades.ts';
import { Outlines, crossed, dot, pairs, paintOf, sub, type Triangle, type V } from './flicker.ts';

/** The least two surfaces should be apart once rounded, in metres. */
const APART = 0.012;
/** Nothing moves further than this. */
const MOST = 0.12;
const ROUNDS = 6;
/** How far in front of another a surface still needs the mark, in metres. */
const REACH = 0.3;
/** Smaller triangles than this are too small to see from far away, in square metres. */
const SEEN = 0.15;
/** Marks fit in the tile up to this many layers. */
const LAYERS = 3;

/** The numbers of one mesh. The corners' paint is three numbers each, like their position. */
export interface Raw { position: number[] | Float64Array; colour: number[] | Float64Array; index: number[] | Uint32Array }

interface Piece { mesh: Raw; corners: number[]; faces: number[]; area: number; n: V; flat: boolean; out: number; layer: number }

export function settle(meshes: Raw[]): void {
  const pieces: Piece[] = [];
  const faces: { piece: number; mesh: Raw; corners: [number, number, number] }[] = [];
  for (const mesh of meshes) {
    const { index } = mesh;
    // Triangles that share corners are one surface.
    const parent = Int32Array.from({ length: mesh.position.length / 3 }, (_, i) => i);
    const root = (i: number): number => {
      while (parent[i] !== i) i = parent[i] = parent[parent[i]!]!;
      return i;
    };
    for (let i = 0; i < index.length; i += 3) {
      parent[root(index[i + 1]!)] = root(index[i]!);
      parent[root(index[i + 2]!)] = root(index[i]!);
    }
    const ids = new Map<number, number>();
    for (let i = 0; i < parent.length; i++) {
      const r = root(i);
      if (!ids.has(r)) {
        ids.set(r, pieces.length);
        pieces.push({ mesh, corners: [], faces: [], area: 0, n: [0, 0, 0], flat: true, out: 0, layer: 0 });
      }
      pieces[ids.get(r)!]!.corners.push(i);
    }
    for (let i = 0; i < index.length; i += 3) {
      faces.push({ piece: ids.get(root(index[i]!))!, mesh, corners: [index[i]!, index[i + 1]!, index[i + 2]!] });
    }
  }
  const paints = faces.map(({ mesh, corners }) => paintOf(mesh.colour, corners[0] * 3));
  const read = (i: number, round: boolean): Triangle & { piece: number } => {
    const { piece, mesh, corners } = faces[i]!;
    const { position } = mesh;
    const near = (v: number): number => (round ? Math.round(v * 64) / 64 : v);
    const p = corners.map((c) => [near(position[c * 3]!), near(position[c * 3 + 1]!), near(position[c * 3 + 2]!)] as V) as [V, V, V];
    const n = crossed(sub(p[1], p[0]), sub(p[2], p[0]));
    const l = Math.hypot(...n) || 1;
    return { p, n: [n[0] / l, n[1] / l, n[2] / l], area: l / 2, paint: paints[i]!, layer: '', piece };
  };
  const all = faces.map((_, i) => read(i, true));
  const outlines = new Outlines(all);
  faces.forEach((face, i) => {
    const t = read(i, false);
    if (!(t.area > 0)) return;
    const piece = pieces[face.piece]!;
    piece.faces.push(i);
    if (piece.area && dot(piece.n, t.n) < 0.99) piece.flat = false;
    if (t.area > piece.area) piece.n = t.n;
    piece.area += t.area;
  });

  // Which of two surfaces belongs in front never changes, or they would take turns.
  const order = new Map<number, number>();
  let moved: Set<number> | undefined;
  const differ = (a: number, b: number): boolean => all[a]!.piece !== all[b]!.piece && all[a]!.paint !== all[b]!.paint;
  const on: [front: number, back: number][] = [];
  for (const { a, b, least, most, big } of pairs(all, REACH, (c, d) => all[c]!.area > SEEN && all[d]!.area > SEEN && differ(c, d), undefined, SEEN, outlines)) {
    const [bigger, smaller] = big === a ? [all[a]!.piece, all[b]!.piece] : [all[b]!.piece, all[a]!.piece];
    const gap = (least + most) / 2;
    const front = Math.abs(gap) > 0.04 ? (gap > 0 ? smaller : bigger) : inFront(Math.min(bigger, smaller), Math.max(bigger, smaller));
    if (front >= 0) on.push([front, front === bigger ? smaller : bigger]);
  }
  for (let round = 0; round < LAYERS; round++) {
    for (const [front, back] of on) pieces[front]!.layer = Math.max(pieces[front]!.layer, Math.min(LAYERS, pieces[back]!.layer + 1));
  }
  for (let round = 0; round < ROUNDS; round++) {
    const close = pairs(all, APART, differ, moved, 0, outlines);
    const step = new Map<number, number>();
    for (const { a, b, least, most, big } of close) {
      const [p, q] = [all[a]!.piece, all[b]!.piece];
      const [low, high] = p < q ? [p, q] : [q, p];
      const key = low * pieces.length + high;
      let front = order.get(key);
      if (front === undefined) {
        front = inFront(low, high);
        if (front < 0) continue;
        order.set(key, front);
      }
      // How far the one in front stands clear at the closest point.
      const clear = all[big]!.piece === front ? -most : least;
      if (clear < APART) step.set(front, Math.max(step.get(front) ?? 0, Math.max(1 / 64, APART - clear)));
    }
    if (!step.size) break;
    moved = new Set();
    for (const [id, by] of step) {
      const piece = pieces[id]!;
      const go = Math.min(by, MOST - piece.out);
      if (go <= 0) continue;
      piece.out += go;
      const { position } = piece.mesh;
      for (const c of piece.corners) for (let k = 0; k < 3; k++) position[c * 3 + k]! += piece.n[k]! * go;
      for (const i of piece.faces) {
        outlines.set(i, (all[i] = read(i, true)));
        moved.add(i);
      }
    }
  }

  for (const { mesh, corners, layer } of pieces) {
    if (layer) for (const c of corners) mesh.colour[c * 3 + 2]! += COLOUR_STEP * ON_TOP * layer;
  }

  function inFront(a: number, b: number): number {
    const [p, q] = [pieces[a]!, pieces[b]!];
    if (!p.flat || !q.flat) return p.flat ? a : q.flat ? b : -1;
    const corner = (s: Piece): V => [0, 1, 2].map((k) => s.mesh.position[s.corners[0]! * 3 + k]!) as V;
    const [big, small] = p.area > q.area ? [p, q] : [q, p];
    const gap = dot(sub(corner(small), corner(big)), big.n);
    // Drawn apart on purpose, if only by a little. Otherwise the smaller one is the detail.
    if (Math.abs(gap) > 0.002 && Math.abs(gap) < 0.04 && dot(p.n, q.n) > 0.99999) return (gap > 0) === (small === p) ? a : b;
    if (Math.abs(p.area - q.area) < 0.01 * big.area) return b;
    return small === p ? a : b;
  }
}
