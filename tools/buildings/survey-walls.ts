/** Draws the buildings written down in surveys/. See survey-format.ts for what each word means. */
import { svy21ToWorld, wgs84ToSvy21 } from '../../src/world/grid.ts';
import { Frame } from '../shopfronts/mesh.ts';
import { houseName, lobby, nameBoard, nameLength, shopRow } from '../shopfronts/kit.ts';
import { nearestOn, type Block, type City } from './city.ts';
import { facing, looksOn } from './faces.ts';
import { bareParts, edgesOf, passages, roof, roofHeight, streetsThrough, under, type Edge, type Site } from './generic.ts';
import { hash } from './look.ts';
import type { Paint } from './mesh.ts';
import { Face } from './relief.ts';
import { rooftop } from './rooftops.ts';
import type { P } from './shape.ts';
import type { Building, Design, Edge as PlotEdge, Floor, Paints, Section } from './survey-format.ts';
import { meet, surveyOf } from './surveys.ts';
import { garden, unseen } from './unseen.ts';

/** Walls that turn less than this from one to the next are one front, so a curve is not cut into pieces. */
const TURN = Math.cos((35 * Math.PI) / 180);
/** A step in a front shorter than this doesn't end it. */
const JOG = 3;
/** Above this many storeys the windows of odd floors are flat, because nobody can see how deep they are. */
const DEEP_FLOORS = 7;
/** How many straight pieces make a round arch. */
const ARC = 6;
/** Below this storey, windows get frames and sides in the details, which are drawn near the rider only. */
const FRAMED = 3;
/** From this storey up, nobody sees the tops of sills and ledges, not even from a footbridge. */
const OVERLOOKED = 2;
/** Windows set back at least this far show the colour of their frames on all sides. */
const NICHE = 0.5;
/** A front shorter than this share of the longest one with the same design has its floors only, without sections. */
const CORNER = 0.6;
/** The least that two surfaces may be apart without flickering from afar. */
const APART = 0.03;
/** How far such a surface reaches past the edge of the one behind it. */
const LAP = 0.12;

const DARK: Paint = { facade: 'plain', colour: '#33383b' };
const FINISH = { paint: 'plain', tiles: 'plain', stone: 'plain', concrete: 'plain', brick: 'brick', metal: 'metal' } as const;

interface Storey extends Floor {
  low: number;
  up: number;
  index: number;
}

/** A piece of a front that has one design: an edge, or as much of it as one section covers. */
interface Piece {
  edge: Edge;
  from: number;
  to: number;
  design: Design | Section;
  paints: Paints;
  floors: Floor[];
  ground: boolean;
  first: boolean;
  last: boolean;
  out: number;
  rise: number;
  /** The driveway under this piece. */
  gap?: Gap;
  /** Draws only the storeys below or above this height. */
  upTo?: number;
  above?: number;
}

function designFor(edge: Edge, city: City, designs: Design[]): Design | null {
  for (const design of designs) {
    if (!design.faces) {
      if (looksOn(edge, city, () => true)) return design;
      continue;
    }
    for (const face of [design.faces].flat()) {
      if (facing(edge, city, face)) return design;
    }
  }
  return null;
}

/** Repeats the floors and stretches them so that they end at the roof. */
export function stack(floors: Floor[], ground: number, bottom: number, top: number): Storey[] {
  const all = floors.flatMap((f) => Array.from({ length: f.times ?? 1 }, () => ({ ...f, again: (f.times ?? 1) > 1 })));
  // A part that is much lower than the rest has only the lower floors.
  let sum = 0;
  const kept = all.filter((f) => { const fits = sum + f.height * 0.5 < top - ground; sum += f.height; return fits; });
  const whole = kept.reduce((s, f) => s + f.height, 0);
  const stretchy = kept.some((f) => f.again) ? (f: { again: boolean }): boolean => f.again : (_: unknown, i: number): boolean => i > 0 || kept.length === 1;
  const flexible = kept.filter((f, i) => stretchy(f, i)).reduce((s, f) => s + f.height, 0);
  const k = flexible ? Math.max(0.3, (top - ground - (whole - flexible)) / flexible) : 1;
  let level = ground;
  return kept.map((f, index): Storey => {
    const low = level;
    level += f.height * (stretchy(f, index) ? k : 1);
    return { ...f, low, up: index === kept.length - 1 ? top : level, index };
  }).filter((f) => f.up > bottom + 0.3);
}

/** Cuts a front into sections by their widths. */
function shares(sections: Section[], length: number): [Section, number, number][] {
  const fixed = sections.reduce((s, { wide }) => s + (typeof wide === 'number' ? wide : 0), 0);
  // Too narrow for all the metres asked for: everything shrinks alike.
  const squeeze = fixed > length ? length / fixed : 1;
  const left = Math.max(0, length - fixed);
  const part = (wide: Section['wide']): number => { const [a, b] = String(wide).split('/').map(Number); return (a! / b!) * left; };
  const parts = sections.reduce((s, { wide }) => s + (typeof wide === 'string' ? part(wide) : 0), 0);
  const open = sections.filter(({ wide }) => wide === undefined).length;
  let at = 0;
  const cuts = sections.map((section): [Section, number, number] => {
    const { wide } = section;
    const size = typeof wide === 'number' ? wide * squeeze : typeof wide === 'string' ? part(wide) : Math.max(0, left - parts) / open;
    return [section, at, (at += size)];
  });
  const scale = at > 0 ? length / at : 1;
  return cuts.map(([s, a, b]) => [s, a * scale, b * scale]);
}

const dot = (a: Edge, b: Edge): number => a.nx * b.nx + a.nz * b.nz;

/** Gathers the walls that make one front, going round the building. */
function frontsOf(edges: Edge[], designs: (Design | null)[]): { design: Design; run: number[] }[] {
  const n = edges.length;
  const joined = (i: number): boolean => {
    // Whether wall i goes on from the one before it that isn't a small step.
    const before = (i + n - 1) % n;
    if (designs[i] !== designs[before]) return false;
    return dot(edges[i]!, edges[before]!) > TURN;
  };
  const start = edges.findIndex((_, i) => !joined(i));
  const fronts: { design: Design; run: number[] }[] = [];
  let last = -1;
  for (let k = 0; k < n; k++) {
    const i = (Math.max(0, start) + k) % n;
    const design = designs[i];
    const current = fronts.at(-1);
    if (current && k && edges[i]!.length < JOG && !joined(i)) {
      // A step: the front may go on behind it.
      const next = (i + 1) % n;
      if (designs[next] === current.design && last >= 0 && dot(edges[next]!, edges[last]!) > TURN && dot(edges[i]!, edges[last]!) < TURN) {
        designs[i] = null;
        continue;
      }
    }
    if (!design) { last = -1; continue; }
    if (current && last >= 0 && current.design === design && dot(edges[i]!, edges[last]!) > TURN) current.run.push(i);
    else fronts.push({ design, run: [i] });
    last = i;
  }
  return fronts;
}

/**
 * 'no' for buildings without a survey, or whose entry leaves the drawing to the usual builder.
 * 'open' when the ground floor has a covered walk, so that the outline isn't what stops a bike.
 */
export function surveyed(block: Block, site: Site): 'no' | 'solid' | 'open' {
  const known = surveyOf(block.feature, block.owner);
  const entry = known ?? unseen(block, site.city);
  if (!entry) return 'no';
  if (known && !meet(known.id)) for (const edge of known.edge ?? []) plotEdge(site, edge);
  if (known) {
    if (known.plotWall && block.bottom < block.ground + 0.5) garden(block, site, known.plotWall);
  } else if ('garden' in entry && entry.garden) garden(block, site, entry.design![0]!.wall!);
  if (!entry.design || (known && block.look.kind !== 'block')) return 'no';
  draw(block, site, entry);
  if (block.bottom >= block.ground + 0.5 || !hasWalk(entry.design)) return 'solid';
  // The towers on a podium draw the walls that they share with it.
  if (entry.podium || (block.feature.id !== block.owner.id && hasOpenPodium(block.owner))) return 'open';
  // Where another building hides a wall it isn't drawn, and that one may have a covered walk too.
  const { blockers, city, dx, dz } = site;
  const covered = under(block, site, hasOpenPodium);
  // Unless that is another part of the same building: it has the same walk, drawn along its own outline.
  const sameWalk = (a: P, b: P, nx: number, nz: number): boolean =>
    city.over((a[0] + b[0]) / 2 - nx * 0.35, (a[1] + b[1]) / 2 - nz * 0.35, block).some((o) => o.owner.id === block.owner.id && o.bottom < block.ground + 0.5);
  for (const { a, b, nx, nz, hidden } of edgesOf(block.ring, block, city)) {
    if (hidden > block.ground + 1 && !covered.has(a) && !sameWalk(a, b, nx, nz)) blockers.walls.push([a[0] + dx, a[1] + dz, b[0] + dx, b[1] + dz, block.ground - 0.5, Math.min(hidden, block.top)]);
  }
  return 'open';
}

/** Whether the outline isn't what stops the bike: there is a covered walk, or a part of the front stands out from it. */
const hasWalk = (design: Design[]): boolean =>
  design.some((d) => [d, ...(d.sections ?? [])].some(({ floors }) => floors && ridden(floors[0]!)) || d.sections?.some(({ out }) => Math.abs(out ?? 0) > 0.3));

/** Whether a building has a podium of its own with a covered walk. Towers inside it then don't stop the bike. */
export function hasOpenPodium(owner: { id: string }): boolean {
  const entry = surveyOf(owner, owner);
  return !!entry?.podium && !!entry.design && hasWalk(entry.design);
}

/** Whether a bike fits under the front: a walk behind columns, or a deep opening such as a car park's way in. */
const ridden = (f: Floor): boolean => backOf(f) > 1 || (f.kind === 'openings' && (f.deep ?? 0) > 1 && (f.window?.sill ?? 1) < 0.45);

function draw(block: Block, site: Site, entry: Pick<Building, 'design' | 'sides' | 'top'>): void {
  const { mesh, city, dx, dz } = site;
  const { look, ground, bottom } = block;
  const designs = entry.design!;
  const pitched = look.roof !== 'flat';
  const parapet = pitched ? 0 : Math.min(entry.top?.parapet?.high ?? (block.area > 60 ? 0.9 : 0.4), 4);
  const top = Math.max(bottom + 0.3, block.top - roofHeight(block));
  const eaves = top - parapet;
  const base = designs[0]!;
  const paint = (p: Paints, colour = p.wall ?? base.wall ?? look.colour): Paint => ({ facade: FINISH[p.finish ?? base.finish ?? 'paint'], colour, seed: look.seed });
  const wall = paint(base);
  const edges = edgesOf(block.ring, block, city);
  const through = streetsThrough(block, city);
  const openings = passages(block, site, { ...wall, facade: 'plain' }, top, through);
  const at = ([x, z]: P): P => [x + dx, z + dz];
  const chosen = edges.map((e) => (e.hidden < top && e.length > 0.3 ? designFor(e, city, designs) : null));
  const fronts = frontsOf(edges, chosen);
  const onGround = bottom < ground + 0.5;

  // Which section covers which part of which wall.
  const pieces = new Map<number, Piece[]>();
  const long = (run: number[]): number => run.reduce((s, i) => s + edges[i]!.length, 0);
  for (const { design, run } of fronts) {
    const length = long(run);
    const longest = Math.max(...fronts.filter((f) => f.design === design).map((f) => long(f.run)));
    const cuts: [Section | Design, number, number][] = design.sections && !(design.floors && length < longest * CORNER) ? shares(design.sections, length) : [[design, 0, length]];
    let from = 0;
    for (const i of run) {
      const edge = edges[i]!;
      const list = cuts.flatMap(([part, a, b]): Piece[] => {
        const [s, e] = [Math.max(a, from) - from, Math.min(b, from + edge.length) - from];
        if (e - s < 0.05) return [];
        const section = part as Section;
        return [{
          edge, from: s, to: e, design: part, paints: { ...design, ...definite(part) }, floors: part.floors ?? design.floors!, ground: onGround,
          first: s + from <= a + 0.05, last: e + from >= b - 0.05, out: section.out ?? 0, rise: section.rise ?? 0,
        }];
      });
      pieces.set(i, list);
      from += edge.length;
    }
  }

  // How deep the ground floor is set back at each wall, so that two of them meet neatly at a corner.
  const setBack = edges.map((edge, i) => {
    const whole = pieces.get(i);
    const gaps = whole ? openings(edge) : [];
    const list = whole && gaps.length ? around(whole, gaps, edge.length) : whole;
    // No walk where another building stands against the wall, so the next one round the corner ends there.
    return list && onGround ? list.map((p) => (p.gap || edge.hidden > ground + 1 ? 0 : backOf(p.floors[0]!))) : [0];
  });
  const last = fronts.at(-1)?.design ?? base;

  for (const [i, edge] of edges.entries()) {
    const face = new Face(mesh, at(edge.a), at(edge.b));
    if (parapet) mesh.wall(at(edge.b), at(edge.a), eaves, top, wall);
    for (const [from, to] of bareParts(edge, block, city)) face.flat(from, to, bottom, Math.min(edge.hidden, top), 0, { ...wall, facade: 'plain' });
    if (edge.hidden >= top) continue;
    const gaps = openings(edge);
    const whole = pieces.get(i);
    // Beside a driveway the front goes on as it is. Over it, the storeys above stay.
    const list = whole && gaps.length ? around(whole, gaps, edge.length) : whole;
    if (!list) {
      // Sides, small steps, and walls with a driveway through them.
      const own = base;
      const plain = paint(own);
      const from = Math.max(bottom, edge.hidden);
      const clear = gaps.length ? Math.max(...gaps.map((g) => g[3])) : from;
      let t = 0;
      for (const [g0, g1, low, high] of gaps) {
        face.flat(t * edge.length, g0 * edge.length, from, clear, 0, plain);
        face.flat(g0 * edge.length, g1 * edge.length, from, low, 0, plain);
        face.flat(g0 * edge.length, g1 * edge.length, Math.max(from, high), clear, 0, plain);
        t = g1;
      }
      if (gaps.length) face.flat(t * edge.length, edge.length, from, clear, 0, plain);
      const side = entry.sides ?? 'plain';
      const like = side === 'same' ? last.floors ?? last.sections?.at(-1)?.floors : undefined;
      if (like && edge.length > JOG) {
        const floors = stack(like, ground, bottom, eaves).filter((f) => f.up > clear + 0.5);
        const start = Math.max(clear, floors[0]?.low ?? clear);
        face.flat(0, edge.length, clear, start, 0, plain);
        const piece: Piece = { edge, from: 0, to: edge.length, design: last, paints: { ...last, ...own }, floors: like, ground: false, first: true, last: true, out: 0, rise: 0 };
        for (const floor of floors) if (!floor.index) face.flat(0, edge.length, Math.max(clear, floor.low), floor.up, 0, plain);
        storeys(piece, face, floors.filter((f) => f.index));
        face.flat(0, edge.length, eaves, top, 0, plain);
      } else if (side === 'blank' || edge.length < JOG || !!gaps.length || plain.facade !== 'plain') {
        face.flat(0, edge.length, clear, top, 0, plain);
      } else {
        const foot = onGround ? Math.min(top, Math.max(clear, ground + 4)) : clear;
        face.flat(0, edge.length, clear, foot, 0, plain);
        mesh.wall(at(edge.a), at(edge.b), foot, eaves, { ...plain, facade: eaves - foot > 2 ? 'slots' : 'plain' });
        face.flat(0, edge.length, eaves, top, 0, plain);
      }
      continue;
    }
    // From the first storey that is clear of every driveway or footbridge, the wall is in one piece again.
    const highest = Math.max(...gaps.map((g) => g[3]));
    const joined = new Map(whole!.filter((p) => gaps.length && !p.out && !p.rise && list.some((q) => q.gap && q.from >= p.from && q.to <= p.to)).flatMap((p): [Piece, number][] => {
      const clear = stack(p.floors, ground, bottom, eaves).find((f) => f.index && f.low >= Math.max(highest, bottom, edge.hidden) - 0.05);
      return clear ? [[p, clear.low]] : [];
    }));
    for (const [piece, above] of joined) front(site, { ...piece, above }, face, { ground, bottom, eaves, top, left: END, right: END, paint, key: `${block.feature.id.slice(0, 8)}/${i}/above` });
    list.forEach((cut, k) => {
      const upTo = [...joined].find(([p]) => cut.from >= p.from && cut.to <= p.to)?.[1];
      const piece = upTo === undefined ? cut : { ...cut, upTo };
      if (piece.gap) return over(piece, face, { ground, bottom, eaves, top, paint });
      const beside = (step: number): number => {
        const own = setBack[i]!;
        const next = list[k + step];
        // Parts on different planes have back walls on different planes, so each needs its end.
        if (next) return own[k + step]! >= own[k]! - 0.05 && next.out === piece.out ? 0 : END;
        const n = edges.length;
        const j = (i + step + n) % n;
        const other = setBack[j]!.at(step > 0 ? 0 : -1)!;
        const across = pieces.get(j)?.at(step > 0 ? 0 : -1)?.out ?? 0;
        if (own[k]! < 0.05 || other < 0.05 || piece.out || across) return END;
        // Where the two back walls meet, measured along this one from the corner. Round a
        // corner that points outwards neither needs an end.
        const [p, q] = step > 0 ? [edge, edges[j]!] : [edges[j]!, edge];
        const turn = p.nz * q.nx - p.nx * q.nz;
        const along = (other - own[k]! * dot(p, q)) / turn;
        if (Math.abs(turn) < 0.03) return Math.abs(other - own[k]!) < 0.05 ? 0 : END;
        return (turn > 0 || dot(p, q) > TURN) && Math.abs(along) < Math.min(edge.length / 2, 6) ? along : END;
      };
      front(site, piece, face, { ground, bottom, eaves, top, left: beside(-1), right: beside(1), paint, key: `${block.feature.id.slice(0, 8)}/${i}/${k}` });
    });
  }

  const { cornice, band } = entry.top ?? {};
  for (const edge of edges) {
    if (edge.hidden >= top - 0.5 || edge.length < 0.3) continue;
    const face = new Face(mesh, at(edge.a), at(edge.b));
    if (band) face.block(0, edge.length, top - band.high, top - (cornice?.high ?? 0), 0, 0.05, { ...wall, facade: 'plain', colour: band.colour });
    if (cornice) face.block(-cornice.out * 0.6, edge.length + cornice.out * 0.6, top - cornice.high, top, 0, cornice.out, { ...wall, facade: 'plain', colour: cornice.colour ?? base.trim ?? wall.colour });
  }
  if (!onGround) mesh.floor(block.ring.map(at), bottom, wall, block.holes.map((h) => h.map(at)), true);
  for (const hole of block.holes) {
    for (const edge of edgesOf(hole, block, city)) {
      const paintOf: Paint = { ...wall, facade: top - bottom > 6 ? 'slots' : 'plain' };
      const [from, gaps] = [Math.max(bottom, edge.hidden), openings(edge)];
      if (!gaps.length) { mesh.wall(at(edge.a), at(edge.b), from, top, paintOf); continue; }
      // A driveway that comes out in the courtyard.
      const face = new Face(mesh, at(edge.a), at(edge.b));
      const flat: Paint = { ...wall, facade: 'plain' };
      const clear = Math.max(from, ...gaps.map((g) => g[3]));
      let t = 0;
      for (const [g0, g1, low, high] of gaps) {
        face.flat(t * edge.length, g0 * edge.length, from, clear, 0, flat);
        if (low > from) face.flat(g0 * edge.length, g1 * edge.length, from, low, 0, flat);
        face.flat(g0 * edge.length, g1 * edge.length, Math.max(from, high), clear, 0, flat);
        t = g1;
      }
      face.flat(t * edge.length, edge.length, from, clear, 0, flat);
      if (top > clear) mesh.wall(at(edge.a), at(edge.b), clear, top, paintOf);
    }
  }
  if (look.roof === 'hip') hipped(site, block.ring.map(at), top, block.top - top, look.roofColour);
  else roof(block, site, top, parapet);
  if (parapet) rooftop(block, site, edges, parapet);
}

/**
 * A tiled roof that slopes up from every wall and is flat in the middle, where nobody
 * on the street can see it. Small bays under it are passed over.
 */
function hipped(site: Site, outline: P[], y: number, rise: number, colour: string): void {
  const { mesh } = site;
  const slope = rise / 0.55;
  const tiles: Paint = { facade: 'tiles', colour };
  const board: Paint = { facade: 'plain', colour: '#cfc9bb' };
  const ring = [...outline];
  for (;;) {
    const n = ring.length;
    if (n <= 4) break;
    // The corner beside a short wall whose loss changes the outline least.
    let [least, which] = [Infinity, -1];
    for (let i = 0; i < n; i++) {
      const [a, p, b] = [ring[(i + n - 1) % n]!, ring[i]!, ring[(i + 1) % n]!];
      const short = Math.min(Math.hypot(p[0] - a[0], p[1] - a[1]), Math.hypot(b[0] - p[0], b[1] - p[1]));
      const area = Math.abs((p[0] - a[0]) * (b[1] - a[1]) - (p[1] - a[1]) * (b[0] - a[0]));
      if (short < slope * 1.4 && area < least) [least, which] = [area, i];
    }
    if (which < 0) break;
    ring.splice(which, 1);
  }
  const n = ring.length;
  const outward = ring.map((p, i): P => { const q = ring[(i + 1) % n]!; const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(p[1] - q[1]) / l, (q[0] - p[0]) / l]; });
  // Which way round the outline runs.
  const turn = Math.sign(ring.reduce((sum, p, i) => { const q = ring[(i + 1) % n]!; return sum + p[1] * q[0] - p[0] * q[1]; }, 0));
  // Moves every corner out (or in, when negative) by the same distance from both its walls.
  const moved = (by: number): P[] => ring.map((p, i) => {
    const [a, b] = [outward[(i + n - 1) % n]!, outward[i]!];
    const k = (turn * by) / Math.max(0.5, 1 + a[0] * b[0] + a[1] * b[1]);
    return [p[0] + (a[0] + b[0]) * k, p[1] + (a[1] + b[1]) * k];
  });
  const [eaves, inner] = [moved(0.7), moved(0.7 - slope)];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const [a, b, c, d] = [eaves[i]!, eaves[j]!, inner[j]!, inner[i]!];
    mesh.panel([a[0], y, a[1]], [b[0], y, b[1]], [c[0], y + rise, c[1]], [d[0], y + rise, d[1]], tiles);
    // Its underside shows from a nook in the walls, which the roof covers.
    mesh.panel([b[0], y, b[1]], [a[0], y, a[1]], [d[0], y + rise, d[1]], [c[0], y + rise, c[1]], board);
    mesh.wall(a, b, y - 0.16, y + 0.02, board);
  }
  mesh.floor(inner, y + rise, tiles);
  mesh.floor(outline, y - 0.02, tiles);
  mesh.floor(outline, y - 0.02, board, [], true);
  mesh.floor(eaves, y - 0.16, board, [], true);
}

type Gap = readonly [from: number, to: number, low: number, high: number];

/** Metres of wall on each side of a driveway. */
const PIER = 2;

/** Cuts the pieces of a wall where a driveway goes through it. */
function around(list: Piece[], gaps: readonly Gap[], length: number): Piece[] {
  return gaps.reduce((all, gap) => all.flatMap((piece): Piece[] => {
    const [a, b] = [Math.max(piece.from, gap[0] * length), Math.min(piece.to, gap[1] * length)];
    if (piece.gap || b - a < 0.05) return [piece];
    // A covered walk ends at a pier, since a driveway that goes in at a slant needs the room behind it.
    const [lowest, ...higher] = piece.floors;
    const pier = backOf(lowest!) > 0 ? PIER : 0;
    const solid = { floors: [{ ...lowest!, kind: 'blank' as const }, ...higher], first: false, last: false };
    return [
      { ...piece, to: a - pier, last: false },
      { ...piece, ...solid, from: Math.max(piece.from, a - pier), to: a },
      { ...piece, from: a, to: b, first: false, last: false, out: 0, rise: 0, gap },
      { ...piece, ...solid, from: b, to: Math.min(piece.to, b + pier) },
      { ...piece, from: b + pier, first: false },
    ].filter((p) => p.to - p.from > 0.05);
  }), list);
}

/** The wall over a driveway, with the storeys that are clear of it. */
function over(piece: Piece, whole: Face, { ground, bottom, eaves, top, paint }: Omit<Place, 'left' | 'right' | 'key'>): void {
  const { edge, paints, gap } = piece;
  const [, , low, high] = gap!;
  const wall = { ...paint(paints), facade: 'plain' as const };
  const face = new Face(whole.mesh, whole.spot(piece.from), whole.spot(piece.to));
  const from = Math.max(bottom, edge.hidden);
  if (low > from) face.flat(0, face.length, from, low, 0, wall);
  const end = piece.upTo ?? top;
  const floors = stack(piece.floors, ground, bottom, eaves).filter((f) => f.index && f.low >= Math.max(high, from) - 0.05 && f.low < end - 0.05);
  face.flat(0, face.length, Math.max(high, from), floors[0]?.low ?? end, 0, wall);
  storeys(piece, face, floors);
  if (floors.length) face.flat(0, face.length, floors.at(-1)!.up, end, 0, wall);
}

const definite = <T extends object>(o: T): Partial<T> => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;

/** How far the back wall of a ground floor stands behind the outline. */
const backOf = (f: Floor): number => (f.kind === 'columns' || f.kind === 'arcade' ? Math.min(f.deep ?? 2.4, 3.5) : f.kind === 'openings' ? 0 : f.kind === 'blank' ? 0 : Math.min(f.deep ?? 0, 3.5));

/** For a covered walk that ends in a wall. */
const END = -Infinity;

interface Place {
  ground: number;
  bottom: number;
  eaves: number;
  top: number;
  /** Where the back wall meets the next one round a corner, 0 when this one goes on, `END` when it needs an end. */
  left: number;
  right: number;
  paint(p: Paints, colour?: string): Paint;
  key: string;
}

function front(site: Site, piece: Piece, whole: Face, place: Place): void {
  const { edge, paints, rise } = piece;
  const { ground, bottom, eaves, top, paint } = place;
  const lift = Math.max(0, rise);
  const wall = paint(paints);
  const roofline = piece.upTo ?? top + lift;
  // Everything below measures from the start of this piece, on its own plane.
  const face = new Face(site.mesh, whole.spot(piece.from, piece.out), whole.spot(piece.to, piece.out));
  const w = face.length;
  const floors = stack(piece.floors, ground, bottom, eaves + lift).filter((f) => f.up > edge.hidden + 0.1 && f.low >= (piece.above ?? -Infinity) - 0.05 && f.low < roofline - 0.05);
  const [lowest] = floors;
  if (!lowest) return face.flat(0, w, Math.max(bottom, edge.hidden), roofline, 0, wall);
  if (piece.out) {
    // The sides of a part that stands out or back.
    const foot = Math.max(bottom, edge.hidden);
    for (const u of [0, w]) {
      const inwards = (u === 0) === piece.out > 0;
      const [a, b] = inwards ? [face.spot(u, -piece.out), face.spot(u)] : [face.spot(u), face.spot(u, -piece.out)];
      if (Math.abs(piece.out) > 0.02) new Face(site.mesh, a, b).flat(0, Math.abs(piece.out), foot, roofline, 0, wall);
    }
    const lid = (y: number, up: boolean): void => {
      const c = [face.at(0, y, 0), face.at(w, y, 0), face.at(w, y, -piece.out), face.at(0, y, -piece.out)] as const;
      if (up === piece.out > 0) site.mesh.panel(c[0], c[1], c[2], c[3], wall); else site.mesh.panel(c[3], c[2], c[1], c[0], wall);
    };
    lid(roofline, true);
  }
  if (lift > 0.3) {
    // A tower that goes on above the roof has sides and a back.
    const deep = Math.min(5, Math.max(2.5, w));
    const back = new Face(site.mesh, face.spot(w, -deep), face.spot(0, -deep));
    back.flat(0, w, top - 1, roofline, 0, wall);
    new Face(site.mesh, face.spot(w), face.spot(w, -deep)).flat(0, deep, top - 1, roofline, 0, wall);
    new Face(site.mesh, face.spot(0, -deep), face.spot(0)).flat(0, deep, top - 1, roofline, 0, wall);
    site.mesh.panel(face.at(0, roofline, 0), face.at(w, roofline, 0), face.at(w, roofline, -deep), face.at(0, roofline, -deep), wall);
  }
  const street = floors.filter((f) => f.index === 0 && piece.ground);
  for (const floor of street) groundFloor(site, piece, face, floor, place);
  storeys(piece, face, floors.slice(street.length), site, place);
  const end = floors.at(-1)!.up;
  face.flat(0, w, end, roofline, 0, wall);
  const { ribs } = paints;
  if (ribs) {
    const bays = baysOf(paints, w);
    const from = floors[0]!.index === 0 && piece.ground ? floors[0]!.up : floors[0]!.low;
    for (let k = 0; k <= bays.n; k += ribs.every ?? 1) {
      const u = Math.max(ribs.wide / 2, Math.min(w - ribs.wide / 2, bays.from + k * bays.wide));
      face.post(u - ribs.wide / 2, u + ribs.wide / 2, from, piece.upTo ?? eaves + lift, 0, ribs.out, paint(paints, ribs.colour ?? paints.trim));
    }
  }
}

function baysOf(paints: Paints, w: number): { n: number; wide: number; from: number; to: number } {
  let [l, r] = paints.ends ?? [0, 0];
  if (l + r > w * 0.7) { const k = (w * 0.7) / (l + r); l *= k; r *= k; }
  const n = Math.max(1, Math.round((w - l - r) / (paints.bay ?? 4)));
  return { n, wide: (w - l - r) / n, from: l, to: w - r };
}

/** The app shows a dark room through glass, so the pane itself has to be paler than it should look. */
const seenInGlass = (colour: string): string => {
  const n = parseInt(colour.slice(1), 16);
  return `#${[16, 8, 0].map((shift) => Math.round(255 * (((n >> shift) & 255) / 255) ** 0.65).toString(16).padStart(2, '0')).join('')}`;
};

/** The storeys above the ground floor. Those that are alike and follow each other are drawn as one grid. */
function storeys(piece: Piece, face: Face, floors: Storey[], site?: Site, place?: Place): void {
  const kindOf = ({ low, up, index, times, ...rest }: Storey): string => JSON.stringify(rest);
  for (let i = 0; i < floors.length;) {
    const floor = floors[i]!;
    let n = 1;
    if (gridded(floor)) while (floors[i + n] && kindOf(floors[i + n]!) === kindOf(floor)) n++;
    if (gridded(floor)) grid(piece, face, floors.slice(i, i + n), site); else upper(piece, face, floor, site, place);
    i += n;
  }
}

const gridded = (f: Storey): boolean => !f.sign && !f.over
  && (f.kind === 'holes' || f.kind === 'openings' || f.kind === 'balconies' || f.kind === 'strip' || (f.kind === 'glass' && !f.window));

/** The paints of a storey above the ground. */
function coats(piece: Piece, floor: Storey) {
  const own: Paints = { ...piece.paints, ...definite({ wall: floor.wall, trim: floor.trim, glass: floor.glass, finish: floor.finish, bay: floor.bay, ends: floor.ends }) };
  const wall: Paint = { facade: FINISH[own.finish ?? 'paint'], colour: own.wall ?? '#d8d3c5', seed: hash(own.wall ?? '') % 128 };
  const trim: Paint = { facade: 'plain', colour: own.trim ?? wall.colour };
  const tint = own.glass ?? '#5f7482';
  const glass = (colour = tint): Paint => ({ facade: 'curtain', colour: seenInGlass(colour), seed: wall.seed });
  // Deep niches are often painted inside, and the paint shows from the street.
  const niche = (floor.deep ?? 0) >= NICHE && !!floor.trim;
  return { own, wall, trim, tint, glass, niche };
}

/** How different two colours are, from 0 to 765. */
const unlike = (a: string, b: string): number => [1, 3, 5].reduce((sum, i) => sum + Math.abs(parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16)), 0);

/**
 * Storeys with the same row of windows. One sheet of glass stands behind the whole of it, with
 * upright piers before it and a band of wall between one storey and the next. That takes a few
 * surfaces for each row and each column, where a hole for each window would take six for every
 * one. The sides of the holes are among the details, because from afar nobody can see them.
 */
function grid(piece: Piece, face: Face, run: Storey[], site?: Site): void {
  const floor = run[0]!;
  const { own, wall, trim, tint, glass, niche } = coats(piece, floor);
  const { n, wide: bay, from, to } = baysOf(own, face.length);
  const close = site ? face.on(site.details) : null;
  const [bottom, top] = [floor.low, run.at(-1)!.up];
  const pitch = (top - bottom) / run.length;
  const w = face.length;
  const colour = (index: number, i: number): string => floor.mix![hash(`${Math.round(face.a[0] * 4)}/${index}/${i}`) % floor.mix!.length]!;
  const most = floor.mix ? [...floor.mix].sort((a, b) => floor.mix!.filter((c) => c === b).length - floor.mix!.filter((c) => c === a).length)[0]! : tint;
  const { facade, colour: pane } = floor.kind === 'openings' ? DARK : glass(most);
  const behind: Paint = { facade, colour: pane, ...(facade === 'curtain' ? { seed: wall.seed } : {}) };

  if (floor.kind === 'glass') {
    const back = -(floor.deep ?? 0.08);
    const panes: P = floor.panes ?? [Math.max(1, Math.round(bay / 1.4)), 2];
    face.flat(0, from, bottom, top, 0, wall);
    face.flat(to, w, bottom, top, 0, wall);
    sides(face, from, to, bottom, top, -back, wall);
    face.glass(from, to, bottom, top, back, behind, [panes[0] * n, panes[1] * run.length]);
    if (floor.mix && site) for (const f of run) for (let i = 0; i < n; i++) if (unlike(colour(f.index, i), most) > 24) face.glass(from + i * bay, from + (i + 1) * bay, f.low, f.up, back + APART, glass(colour(f.index, i)), panes);
    if (site && floor.ledge) for (const f of run) ledge(face, f.index < FRAMED ? close : null, f, from, to, f.low, f.up, trim);
    if (!own.trim) return;
    // A frame between the bays and one at each floor.
    for (const f of run) face.flat(from, to, f.low, f.low + 0.16, back + APART * 2, trim);
    for (let i = 1; i < n; i++) face.post(from + i * bay - 0.05, from + i * bay + 0.05, bottom, top, back, 0.04, trim);
    return;
  }

  if (floor.kind === 'strip') {
    const deep = floor.deep ?? 0.18;
    const span = ({ low, up: high }: Storey): P => {
      const sill = low + Math.min(floor.window?.sill ?? 0.95, (high - low) * 0.6);
      return [sill, Math.min(high - 0.12, sill + (floor.window?.high ?? (high - low) * 0.5))];
    };
    face.flat(0, from, bottom, top, 0, wall);
    face.flat(to, w, bottom, top, 0, wall);
    let below = bottom;
    for (const f of run) { const [y0, y1] = span(f); face.flat(from, to, below, y0, 0, wall); below = y1; }
    face.flat(from, to, below, top, 0, wall);
    const [y0, y1] = [span(floor)[0], span(run.at(-1)!)[1]];
    const bars: P = [floor.panes ? floor.panes[0] * n : Math.max(1, Math.round((to - from) / 1.4)), floor.panes?.[1] ?? 1];
    sides(face, from, to, y0, y1, deep, wall);
    // Bars run through the middle of the row or evenly to both sides of it.
    const up = (y: number): number => 1 + ((y - (y0 + span(floor)[1]) / 2) / pitch + 0.5) * (bars[1] / 2);
    face.mesh.quad(face.at(from, y0, -deep), face.at(to, y0, -deep), face.at(to, y1, -deep), face.at(from, y1, -deep), behind, [0, up(y0), bars[0] / 4, up(y1)]);
    if (!site) return;
    for (const f of run) {
      const [sill, head] = span(f);
      const near = f.index < FRAMED ? close : null;
      if (deep >= NICHE || near) (near ?? face).mesh.panel(face.at(from, head, -deep), face.at(to, head, -deep), face.at(to, head, 0), face.at(from, head, 0), wall);
      if (near) near.mesh.panel(face.at(from, sill, 0), face.at(to, sill, 0), face.at(to, sill, -deep), face.at(from, sill, -deep), wall);
      if (floor.mix) for (let i = 0; i < n; i++) if (hash(`${Math.round(face.a[0] * 4)}/${f.index}/${i}`) % 3 === 0) face.flat(from + i * bay, from + (i + 1) * bay, sill, head, APART - deep, { facade: 'plain', colour: colour(f.index, i) });
      if (near && own.trim) for (let i = 1; i < n; i++) near.post(from + i * bay - 0.03, from + i * bay + 0.03, sill, head, -deep, 0.02 - deep / 2, trim);
      if (floor.ledge) ledge(face, near, f, from, to, sill, head, trim);
    }
    return;
  }

  const balcony = floor.kind === 'balconies';
  const wide = Math.min(floor.window?.wide ?? bay * (floor.kind === 'holes' ? 0.45 : 0.86), bay * 0.88);
  const deep = balcony ? floor.deep ?? 1.1 : floor.kind === 'openings' ? Math.max(0.5, floor.deep ?? 0.95) : floor.deep ?? 0.18;
  const panes: P = floor.panes ?? (balcony ? [2, 1] : [Math.max(1, Math.round(wide / 1.1)), 1]);
  const span = (f: Storey): P => {
    const tall = f.up - f.low;
    if (balcony) return [f.low + 0.12, Math.min(f.up - 0.15, f.low + (f.window?.high ?? tall * 0.86))];
    const sill = f.low + Math.min(f.window?.sill ?? 0.95, tall * 0.6);
    return [sill, Math.min(f.up - 0.12, sill + (f.window?.high ?? tall * 0.5))];
  };
  const left = (i: number): number => from + (i + 0.5) * bay - wide / 2;
  const side = niche ? trim : wall;

  for (let i = 0; i <= n; i++) face.flat(i ? left(i - 1) + wide : 0, i < n ? left(i) : w, bottom, top, 0, wall);
  const [first, last] = [left(0), left(n - 1) + wide];
  // These stand a little before the piers, so they reach over them, or a gap would show from the side and from below.
  const [start, end] = [first - Math.min(first, LAP), last + Math.min(w - last, LAP)];
  let below = bottom - LAP;
  for (const f of run) { const [y0, y1] = span(f); face.flat(start, end, below, y0, APART, wall); below = y1; }
  face.flat(start, end, below, top, APART, wall);

  // Round heads: the corners that the arch leaves are filled in.
  const arc = (i: number, head: number, k: number): P => {
    const a = Math.PI * (1 - k / ARC);
    return [left(i) + wide / 2 + (Math.cos(a) * wide) / 2, head - wide / 2 + (Math.sin(a) * wide) / 2];
  };
  if (floor.arch) for (const f of run) for (let i = 0; i < n; i++) for (let k = 0; k < ARC; k++) {
    const [head, [ua, ya], [ub, yb]] = [span(f)[1], arc(i, span(f)[1], k), arc(i, span(f)[1], k + 1)];
    face.mesh.panel(face.at(ua, ya, APART), face.at(ub, yb, APART), face.at(ub, head, APART), face.at(ua, head, APART), wall);
  }

  // The glass, with its bars in the middle of the windows or evenly to both sides of it.
  const [sill, head] = span(floor);
  const room = Math.min(deep, first);
  const [g0, g1, y0, y1] = [first - room, last + Math.min(deep, w - last), sill - 0.05, span(run.at(-1)!)[1] + 0.05];
  const across = (u: number): number => 1 + ((u - from) / bay) * (panes[0] / 4);
  const up = (y: number): number => 1 + ((y - (sill + head) / 2) / pitch + 0.5) * (panes[1] / 2);
  face.mesh.quad(face.at(g0, y0, -deep), face.at(g1, y0, -deep), face.at(g1, y1, -deep), face.at(g0, y1, -deep), behind, [across(g0), up(y0), across(g1) - across(g0), up(y1) - up(y0)]);

  // Nobody on a street looks at a wall without a site, so its windows are enough.
  if (!site) return;
  for (const f of run) {
    const [low, high] = span(f);
    const near = close && f.index < FRAMED;
    // The ceiling of a deep opening shows from below, however high up it is.
    if (deep >= NICHE) face.mesh.panel(face.at(first, high, -deep), face.at(last, high, -deep), face.at(last, high, APART), face.at(first, high, APART), side);
    if (floor.ledge?.whole) {
      if (balcony) terrace(face, close, floor, f.low, first - 0.1, last + 0.1, trim);
      else ledge(face, near ? close : null, f, first - 0.15, last + 0.15, low, high, trim);
    }
    for (let i = 0; i < n; i++) {
      const [u0, u1] = [left(i), left(i) + wide];
      const shade = floor.mix ? colour(f.index, i) : most;
      if (floor.mix && unlike(shade, most) > 24) face.glass(u0, u1, low, high, APART - deep, glass(shade), panes);
      if (near) {
        const p = (u: number, y: number, o: number) => face.at(u, y, o);
        if (f.index < OVERLOOKED) close.mesh.panel(p(u0, low, APART), p(u1, low, APART), p(u1, low, -deep), p(u0, low, -deep), side);
        const spring = floor.arch ? high - wide / 2 : high;
        close.mesh.panel(p(u0, low, 0), p(u0, low, -deep), p(u0, spring, -deep), p(u0, spring, 0), side);
        close.mesh.panel(p(u1, low, -deep), p(u1, low, 0), p(u1, spring, 0), p(u1, spring, -deep), side);
        if (floor.arch) for (let k = 0; k < ARC; k++) {
          const [[ua, ya], [ub, yb]] = [arc(i, high, k), arc(i, high, k + 1)];
          close.mesh.panel(p(ua, ya, -deep), p(ub, yb, -deep), p(ub, yb, APART), p(ua, ya, APART), side);
        } else if (deep < NICHE) close.mesh.panel(p(u0, high, -deep), p(u1, high, -deep), p(u1, high, APART), p(u0, high, APART), side);
      }
      if (balcony) { balustrade(face, close, f, i, u0, u1, deep, trim); continue; }
      if (floor.shutters) for (const u of [u0 - wide * 0.42, u1 + 0.04]) face.flat(u, u + wide * 0.38, low, high, 0.07, { facade: 'plain', colour: floor.shutters });
      if (floor.ledge && !floor.ledge.whole) ledge(face, near ? close : null, f, u0 - 0.15, u1 + 0.15, low, high, trim);
      if (near && own.trim && floor.kind === 'holes') {
        // A frame round the opening.
        for (const [a, b, c, d] of [[u0 - 0.07, u0, low, high], [u1, u1 + 0.07, low, high], [u0 - 0.1, u1 + 0.1, low - 0.08, low], [u0 - 0.07, u1 + 0.07, high, high + 0.07]].slice(0, floor.arch ? 3 : 4) as [number, number, number, number][]) close.flat(a, b, c, floor.arch ? Math.min(d, high - wide / 2) : d, 0.065, trim);
      }
    }
  }
}

/** The four sides of a column or a wall, without its top and foot. Its back is among the details. */
function upright(face: Face, close: Face, u0: number, u1: number, y0: number, y1: number, d0: number, d1: number, p: Paint): void {
  face.post(u0, u1, y0, y1, d0, d1, p);
  close.mesh.panel(face.at(u1, y0, d0), face.at(u0, y0, d0), face.at(u0, y1, d0), face.at(u1, y1, d0), p);
}

/** The four sides of an opening `d` deep. */
function sides(face: Face, u0: number, u1: number, y0: number, y1: number, d: number, wall: Paint): void {
  const p = (u: number, y: number, o: number) => face.at(u, y, o);
  face.mesh.panel(p(u0, y0, 0), p(u1, y0, 0), p(u1, y0, -d), p(u0, y0, -d), wall);
  face.mesh.panel(p(u0, y1, -d), p(u1, y1, -d), p(u1, y1, 0), p(u0, y1, 0), wall);
  face.mesh.panel(p(u0, y0, 0), p(u0, y0, -d), p(u0, y1, -d), p(u0, y1, 0), wall);
  face.mesh.panel(p(u1, y0, -d), p(u1, y0, 0), p(u1, y1, 0), p(u1, y1, -d), wall);
}

/** A shelf over or under a window. From the street only its front and its underside show; its ends are among the details. */
function ledge(face: Face, close: Face | null, floor: Storey, u0: number, u1: number, sill: number, head: number, trim: Paint): void {
  const { out, high: thick = 0.12, colour, at: where = 'top' } = floor.ledge!;
  const y = where === 'top' ? head : sill - thick;
  const paint = colour ? { ...trim, colour } : trim;
  slab(face, close, u0, u1, y, y + thick, out, paint);
  if (close && floor.index < OVERLOOKED) close.mesh.panel(face.at(u0, y + thick, out), face.at(u1, y + thick, out), face.at(u1, y + thick, 0), face.at(u0, y + thick, 0), paint);
}

/** The front and the underside of something that sticks out, and its ends among the details. */
function slab(face: Face, close: Face | null, u0: number, u1: number, y0: number, y1: number, out: number, paint: Paint): void {
  const p = (u: number, y: number, o: number) => face.at(u, y, o);
  face.flat(u0, u1, y0, y1, out, paint);
  face.mesh.panel(p(u0, y0, 0), p(u1, y0, 0), p(u1, y0, out), p(u0, y0, out), paint);
  if (!close) return;
  close.mesh.panel(p(u0, y0, 0), p(u0, y0, out), p(u0, y1, out), p(u0, y1, 0), paint);
  close.mesh.panel(p(u1, y0, out), p(u1, y0, 0), p(u1, y1, 0), p(u1, y1, out), paint);
}

/** The floor of a balcony where it sticks out from the wall. The top shows from other balconies and from the air. */
function terrace(face: Face, close: Face | null, floor: Storey, low: number, u0: number, u1: number, trim: Paint): void {
  const { out, high = 0.18, colour } = floor.ledge!;
  const paint = colour ? { ...trim, colour } : trim;
  slab(face, close, u0, u1, low + 0.12 - high, low + 0.12, out, paint);
  close?.mesh.panel(face.at(u0, low + 0.12, out), face.at(u1, low + 0.12, out), face.at(u1, low + 0.12, 0), face.at(u0, low + 0.12, 0), paint);
}

/** What stands in a balcony: its folding panels, the slab where it sticks out, and the railing. */
function balustrade(face: Face, close: Face | null, floor: Storey, i: number, u0: number, u1: number, inside: number, trim: Paint): void {
  const wide = u1 - u0;
  const out = floor.ledge?.out ?? 0;
  if (floor.panels) {
    // Folded open here and there, by chance.
    const leaves = Math.max(2, Math.round(wide / 0.75));
    for (let k = 0; k < leaves; k++) {
      if (hash(`${Math.round(face.a[0] * 4)}/${floor.index}/${i * 40 + k}`) % 5 === 0) continue;
      const u = u0 + 0.08 + ((wide - 0.16) * k) / leaves;
      face.flat(u + 0.03, u + (wide - 0.16) / leaves - 0.03, floor.low + 0.16, Math.min(floor.up - 0.2, floor.low + (floor.window?.high ?? (floor.up - floor.low) * 0.86) - 0.05), APART * 2 - inside, { facade: 'plain', colour: floor.panels });
    }
  }
  if (out && !floor.ledge?.whole) terrace(face, close, floor, floor.low, u0 - 0.1, u1 + 0.1, trim);
  if (!close) return;
  // High up, a rail is a line against the wall.
  if (floor.index < FRAMED) close.block(u0, u1, floor.low + 1.02, floor.low + 1.09, out - 0.08, out - 0.02, trim, true);
  else close.flat(u0, u1, floor.low + 1.02, floor.low + 1.09, out - 0.02, trim);
  const bars = Math.max(2, Math.round(wide / 0.4));
  if (floor.index < FRAMED - 1) for (let k = 0; k <= bars; k++) { const u = u0 + ((u1 - u0) * k) / bars; close.flat(u - 0.012, u + 0.012, floor.low + 0.12, floor.low + 1.02, out - 0.05, trim); }
}

/** One storey above the ground floor that is unlike its neighbours. */
function upper(piece: Piece, face: Face, floor: Storey, site?: Site, place?: Place): void {
  const { own, wall, trim, tint, glass, niche } = coats(piece, floor);
  const over = Math.max(0, floor.over ?? 0);
  const low = floor.low;
  const high = floor.up;
  const tall = high - low;
  const w = face.length;
  const { n, wide: bay, from, to } = baysOf(own, w);
  const deep = floor.deep ?? 0.18;
  const close = site ? face.on(site.details) : null;
  const far = floor.index >= DEEP_FLOORS;
  const roll = (i: number): number => hash(`${Math.round(face.a[0] * 4)}/${floor.index}/${i}`);
  const colour = (i: number): string => (floor.mix ? floor.mix[roll(i) % floor.mix.length]! : tint);
  const sill = low + Math.min(floor.window?.sill ?? (floor.kind === 'glass' ? 0 : 0.95), tall * 0.6);
  const head = Math.min(high - (floor.kind === 'glass' ? 0 : 0.12), sill + (floor.window?.high ?? (floor.kind === 'glass' ? tall : tall * 0.5)));
  const across = (wide: number): number => Math.max(1, Math.round(wide / 1.4));

  switch (floor.kind) {
    case 'blank':
      if (floor.ledge) ledge(face, close, floor, 0.05, w - 0.05, sill, head, trim);
      if (!floor.mix) { face.flat(0, w, low, high, 0, wall); break; }
      face.flat(0, from, low, high, 0, wall);
      face.flat(to, w, low, high, 0, wall);
      for (let i = 0; i < n; i++) {
        const [u0, u1] = [from + i * bay, from + (i + 1) * bay];
        if (!floor.slant) { face.flat(u0, u1, low, high, 0, { ...wall, colour: colour(i) }); continue; }
        const { mesh } = face;
        const half = (corners: [number, number][], k: number): void => {
          const [a, b, c] = corners.map(([u, y]) => mesh.vertex(face.at(u, y), [u / 4, y / 4], { ...wall, colour: colour(k) }));
          mesh.triangle(a!, b!, c!);
        };
        half([[u0, low], [u1, low], [u1, high]], i);
        half([[u0, low], [u1, high], [u0, high]], i + 1000);
      }
      break;
    case 'holes': {
      const wide = Math.min(floor.window?.wide ?? bay * 0.45, bay * 0.92);
      const panes: P = floor.panes ?? [Math.max(1, Math.round(wide / 1.1)), 1];
      face.flat(0, from, low, high, 0, wall);
      face.flat(to, w, low, high, 0, wall);
      if (far) face.flat(from, to, low, high, 0, wall);
      else if (!floor.mix) face.storey(low, high, { bays: n, from, to, wide, low: sill, high: head, deep, wall, glass: glass(), panes, ...(niche ? { side: trim } : {}), ...(floor.arch ? { arch: true } : {}) });
      for (let i = 0; i < n; i++) {
        const middle = from + (i + 0.5) * bay;
        const [u0, u1] = [middle - wide / 2, middle + wide / 2];
        if (far) face.glass(u0, u1, sill, head, APART, glass(colour(i)), panes);
        else if (floor.mix) face.storey(low, high, { bays: 1, from: from + i * bay, to: from + (i + 1) * bay, wide, low: sill, high: head, deep, wall, glass: glass(colour(i)), panes, ...(niche ? { side: trim } : {}), ...(floor.arch ? { arch: true } : {}) });
        if (floor.shutters) for (const u of [u0 - wide * 0.42, u1 + 0.04]) face.block(u, u + wide * 0.38, sill, head, 0, 0.05, { facade: 'plain', colour: floor.shutters });
        if (floor.ledge) ledge(face, close, floor, u0 - 0.15, u1 + 0.15, sill, head, trim);
        if (close && own.trim && floor.index < FRAMED) {
          // A frame round the opening, where it can be seen from the street.
          for (const [a, b, y0, y1] of [[u0 - 0.07, u0, sill, head], [u1, u1 + 0.07, sill, head], [u0 - 0.1, u1 + 0.1, sill - 0.08, sill], ...(floor.arch ? [] : [[u0 - 0.07, u1 + 0.07, head, head + 0.07]])] as [number, number, number, number][]) close.flat(a, b, y0, y1, 0.05, trim);
        }
      }
      break;
    }
    case 'strip': {
      recess(from, to, sill, head, deep);
      const pane = floor.panes ? 1 : 0;
      face.glass(from, to, sill, head, -deep, glass(), [pane ? floor.panes![0] * n : across(to - from), floor.panes?.[1] ?? 1]);
      if (floor.mix) for (let i = 0; i < n; i++) if (roll(i) % 3 === 0) face.flat(from + i * bay, from + (i + 1) * bay, sill, head, APART - deep, { facade: 'plain', colour: colour(i) });
      if (close && own.trim && floor.index < FRAMED) for (let i = 1; i < n; i++) close.post(from + i * bay - 0.03, from + i * bay + 0.03, sill, head, -deep, 0.02 - deep / 2, trim);
      if (floor.ledge) ledge(face, close, floor, from, to, sill, head, trim);
      break;
    }
    case 'glass': {
      recess(from, to, sill, head, floor.deep ?? 0.08);
      const back = -(floor.deep ?? 0.08);
      const panes: P = floor.panes ?? [Math.max(1, Math.round(bay / 1.4)), 2];
      if (floor.mix) for (let i = 0; i < n; i++) face.glass(from + i * bay, from + (i + 1) * bay, sill, head, back, glass(colour(i)), panes);
      else face.glass(from, to, sill, head, back, glass(), [panes[0] * n, panes[1]]);
      if (own.trim) {
        // A frame between the bays and one at each floor.
        face.flat(from, to, low, low + 0.16, back + APART, trim);
        for (let i = 1; i < n; i++) {
          if (close && floor.index < FRAMED) face.post(from + i * bay - 0.05, from + i * bay + 0.05, sill, head, back, 0.04, trim);
          else if (!far) face.flat(from + i * bay - 0.05, from + i * bay + 0.05, sill, head, 0.04, trim);
        }
      }
      if (floor.ledge) ledge(face, close, floor, from, to, sill, head, trim);
      break;
    }
    case 'louvres': {
      recess(from, to, sill, head, 0.35);
      face.flat(from, to, sill, head, -0.35, DARK);
      const slats = (on: Face, most: number, out: number): number[] => {
        const count = Math.max(2, Math.min(most, Math.round((head - sill) / 0.32)));
        return Array.from({ length: count }, (_, k): number => {
          const y = sill + ((k + 0.25) / count) * (head - sill);
          const y1 = y + ((head - sill) / count) * 0.55;
          on.flat(from, to, y, y1, out, trim);
          return y1;
        });
      };
      // From afar a few broad ones will do. Close by, finer ones stand in front of them.
      slats(face, 3, close && !far ? -0.3 : -0.05);
      if (!close || far) break;
      close.flat(from, to, sill, head, -0.25, DARK);
      for (const y of slats(close, floor.index < FRAMED ? 9 : 4, -0.05)) close.mesh.panel(face.at(from, y, -0.05), face.at(to, y, -0.05), face.at(to, y, -0.25), face.at(from, y, -0.25), trim);
      break;
    }
    case 'openings': {
      const wide = Math.min(floor.window?.wide ?? bay * 0.86, bay * 0.92);
      face.flat(0, from, low, high, 0, wall);
      face.flat(to, w, low, high, 0, wall);
      face.storey(low, high, { bays: n, from, to, wide, low: sill, high: head, deep: Math.max(0.5, floor.deep ?? 0.95), wall, glass: DARK, ...(floor.arch ? { arch: true } : {}) });
      break;
    }
    case 'balconies': {
      const wide = Math.min(floor.window?.wide ?? bay * 0.86, bay * 0.95);
      face.flat(0, from, low, high, 0, wall);
      face.flat(to, w, low, high, 0, wall);
      const inside = floor.deep ?? 1.1;
      face.storey(low, high, { bays: n, from, to, wide, low: low + 0.12, high: Math.min(high - 0.15, low + (floor.window?.high ?? tall * 0.86)), deep: inside, wall, glass: glass(), panes: floor.panes ?? [2, 1], ...(floor.arch ? { arch: true } : {}) });
      for (let i = 0; i < n; i++) {
        const middle = from + (i + 0.5) * bay;
        const [u0, u1] = [middle - wide / 2, middle + wide / 2];
        balustrade(face, close, floor, i, u0, u1, inside, trim);
      }
      break;
    }
    default:
      face.flat(0, w, low, high, 0, wall);
  }
  if (over && site) {
    face.block(0, w, low, low + 0.3, 0, over, trim);
  }
  if (floor.sign && floor.index && site && place) name(site, face, floor, place, (low + high) / 2 - floor.sign / 2, 0.06);

  /** The wall round a long opening, and the sides of the opening itself. */
  function recess(u0: number, u1: number, y0: number, y1: number, d: number): void {
    face.flat(0, w, low, y0, 0, wall);
    face.flat(0, w, y1, high, 0, wall);
    face.flat(0, u0, y0, y1, 0, wall);
    face.flat(u1, w, y0, y1, 0, wall);
    sides(face, u0, u1, y0, y1, d, wall);
  }
}

/** The invented name of a building, and how high its letters' board can be on a wall. */
function named(site: Site, face: Face, floor: Floor, place: Place): { words: ReturnType<typeof houseName>; high: number } {
  const words = houseName(site, place.key.split('/')[0]!, face.a, place.top - place.ground > 40);
  return { words, high: Math.min(floor.sign!, (face.length * 0.8) / nameLength(words, 1)) };
}

/** An invented name over a door or high on a wall. */
function name(site: Site, face: Face, floor: Floor, place: Place, y: number, out: number): void {
  const f = new Frame(site.shops, face.a, face.b);
  const { words, high } = named(site, face, floor, place);
  if (high < 0.15) return;
  const board = floor.trim ?? floor.wall ?? '#d8d3c5';
  nameBoard(f, words, face.length / 2, y, high, out, { colour: board, ink: bright(board) ? 'black' : 'white', finish: 'metal' });
}
const bright = (colour: string): boolean => { const n = parseInt(colour.slice(1), 16); return (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11 > 120; };

/** How far something may reach out over the pavement before it is over a road or another building. */
function room(site: Site, face: Face, most: number, y: number): number {
  let out = most;
  for (const u of [0.3, face.length / 2, face.length - 0.3]) {
    for (let o = 0.6; o <= out; o += 0.3) {
      const [px, pz] = face.spot(u, o);
      const [x, z] = [px - site.dx, pz - site.dz];
      const taken = site.city.over(x, z).some((b) => b.bottom < y && b.top > y - 3)
        || site.city.streetsNear(x, z, 14).some((s) => s.level === 0 && s.kind === 'road' && nearestOn(s, x, z).distance < s.width / 2 + 0.6);
      if (taken) out = Math.min(out, o - 0.6);
    }
  }
  return out;
}

function groundFloor(site: Site, piece: Piece, face: Face, floor: Storey, place: Place): void {
  const { paints } = piece;
  const { mesh } = site;
  const own: Paints = { ...paints, ...definite({ wall: floor.wall, trim: floor.trim, glass: floor.glass, finish: floor.finish, bay: floor.bay, ends: floor.ends }) };
  const wall = place.paint(own);
  const trim: Paint = { facade: 'plain', colour: own.trim ?? wall.colour };
  const w = face.length;
  const [low, high] = [floor.low, floor.up];
  const tall = high - low;
  const foot = Math.min(place.bottom, low) - 0.3;
  const { n, wide: bay, from, to } = baysOf(own, w);
  // The band over shops and doors.
  const head = Math.min(high - 0.12, low + (floor.window?.high ?? Math.min(tall - Math.min(0.9, tall * 0.2), 4.6)));
  const key = place.key;
  const back = backOf(floor);
  const deep = back > 0.05 ? back : 0;
  const plain: Paint = { ...wall, facade: 'plain' };

  if (floor.kind === 'blank' || floor.kind === 'openings' || !['shops', 'lobby', 'arcade', 'columns', 'shutters'].includes(floor.kind)) {
    face.flat(0, w, foot, low, 0, wall);
    upper(piece, face, floor, site, place);
  } else {
    // What stands at the back: from end to end, or up to the next wall's own back.
    const l = place.left === END ? 0 : place.left;
    const r = place.right === END ? w : w - place.right;
    const spans: [number, number][] = floor.kind === 'arcade' || floor.kind === 'columns' ? [[l, r]] : [[Math.max(from, l), Math.min(to, r)]];
    const inner = new Face(mesh, face.spot(0, -deep), face.spot(w, -deep));
    const roofOf = deep ? high - 0.35 : high;
    if (deep) {
      const step = low + 0.1;
      const p = (u: number, y: number, o: number) => face.at(u, y, o);
      mesh.panel(p(l, roofOf, -deep), p(r, roofOf, -deep), p(w, roofOf, 0), p(0, roofOf, 0), { facade: 'plain', colour: '#cfccc2' });
      mesh.panel(p(0, step, 0), p(w, step, 0), p(r, step, -deep), p(l, step, -deep), { facade: 'plain', colour: '#a09d95' });
      face.flat(0, w, foot, step, 0, { facade: 'plain', colour: '#8f8c85' });
      if (floor.kind !== 'arcade') face.flat(0, w, roofOf, high, 0, wall);
      if (place.left === END) new Face(mesh, face.spot(0), face.spot(0, -deep)).flat(0, deep, step, roofOf, 0, wall);
      if (place.right === END) new Face(mesh, face.spot(w, -deep), face.spot(w)).flat(0, deep, step, roofOf, 0, wall);
    }
    const top = Math.min(head, roofOf);
    inner.flat(l, r, foot, roofOf, 0, wall);
    for (const [a, b] of spans) {
      if (b - a < 2.3) continue;
      const bayOf = { key, a: inner.spot(a, 0.02), b: inner.spot(b, 0.02), floor: low + (deep ? 0.1 : 0.02) };
      if (floor.back === 'wall') {
        const doors = Math.max(1, Math.round((b - a) / 12));
        for (let i = 0; i < doors; i++) { const u = a + ((i + 0.5) / doors) * (b - a); inner.flat(u - 0.8, u + 0.8, low, Math.min(top, low + 2.3), APART, { facade: 'plain', colour: own.glass ?? '#4a3b33' }); }
      } else if (floor.kind === 'shutters') {
        for (let i = 0; i < n; i++) {
          const [u0, u1] = [from + i * bay + 0.2, from + (i + 1) * bay - 0.2];
          inner.flat(u0, u1, low, top, APART, { facade: 'metal', colour: own.trim ?? '#8f9496' });
          const shut = inner.on(site.details);
          for (let y = low + 0.3; y < top; y += 0.3) shut.flat(u0, u1, y, y + 0.03, APART * 2, { facade: 'plain', colour: '#6f7476' });
        }
      } else if (floor.kind === 'shops') {
        // The building's own name takes the middle of the wall over the shops.
        const title = floor.sign ? named(site, face, floor, place) : null;
        const half = title && title.high >= 0.15 ? nameLength(title.words, title.high) / 2 + 0.2 : 0;
        shopRow(site, { ...bayOf, head: Math.min(top, low + 3.6), wall: wall.colour, ...(deep || floor.canopy ? { flush: true } : {}) }, undefined, half ? [w / 2 - half - a, w / 2 + half - a] : undefined);
      } else lobby(site, { ...bayOf, head: top, metal: own.trim ?? '#3f4446', named: false });
    }
    if (floor.kind === 'columns') {
      const thick = Math.min(0.7, bay * 0.16);
      for (let i = 0; i <= n; i++) {
        const u = Math.max(thick / 2, Math.min(w - thick / 2, from + i * bay));
        upright(face, face.on(site.details), u - thick / 2, u + thick / 2, foot, roofOf, -thick, 0, trim);
      }
    }
    if (floor.kind === 'arcade') {
      const wide = Math.min(floor.window?.wide ?? bay * 0.72, bay * 0.88);
      face.flat(0, from, low, high, 0, wall);
      face.flat(to, w, low, high, 0, wall);
      face.storey(low, high, { bays: n, from, to, wide, low: low + 0.1, high: Math.min(high - 0.3, low + (floor.window?.high ?? tall * 0.82)), deep: 0.45, wall, glass: null, arch: floor.arch ?? true });
    }
  }
  if (floor.canopy) {
    const out = room(site, face, floor.canopy, high);
    if (out > 0.5) face.block(0, w, high - 0.32, high - 0.08, 0, out, floor.trim || paints.trim ? trim : plain, false);
  }
  if (floor.sign) name(site, face, floor, place, Math.min(high - floor.sign - 0.1, (Math.min(head, high) + high) / 2 - floor.sign / 2), floor.kind === 'shops' ? 0.16 : 0.24);
}

export const LEAVES: Paint = { facade: 'planting', colour: '#55803c', accent: 'planting' };

/** A wall, railing or hedge on the edge of the plot, which stops the bike. */
function plotEdge(site: Site, edge: PlotEdge): void {
  fence(site, edge, edge.line.map(([lat, lon]): P => { const { e, n } = wgs84ToSvy21(lat, lon); const { x, z } = svy21ToWorld(e, n); return [x, z]; }));
}

/** A wall, railing or hedge along a line in world metres. */
export function fence(site: Site, edge: Omit<PlotEdge, 'line'>, points: P[]): void {
  const { city, mesh, details, blockers, dx, dz } = site;
  const line = points.map(([x, z]): P => [x + dx, z + dz]);
  const paving = ([x, z]: P): number => city.pavingAt(x - dx, z - dz);
  let along = 0;
  let nextPost = 0;
  for (let i = 0; i + 1 < line.length; i++) {
    const whole = new Face(mesh, line[i]!, line[i + 1]!);
    const { length } = whole;
    const last = i + 2 === line.length;
    const gates = (edge.gates ?? []).filter((g) => g.at + g.wide > along && g.at < along + length);
    const spans: [number, number][] = [];
    let from = 0;
    for (const g of gates) { spans.push([from, Math.max(from, g.at - along)]); from = Math.min(length, g.at + g.wide - along); }
    spans.push([from, length]);
    // A hedge is thick, so at a bend its lengths reach on until their outer corners meet.
    const lap = (k: number): number => {
      const [p, q, r] = [line[k - 1], line[k], line[k + 1]];
      if (edge.kind !== 'hedge' || !p || !q || !r) return 0;
      const turn = Math.abs(Math.atan2((q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]), (q[0] - p[0]) * (r[0] - q[0]) + (q[1] - p[1]) * (r[1] - q[1])));
      return Math.min(0.4, 0.4 * Math.tan(turn / 2));
    };
    // Short lengths, so that they follow the ground.
    for (const [s, e] of spans) for (let u = s, k = Math.max(1, Math.ceil((e - s) / 12)), size = (e - s) / k; size > 0.2 && u < e - 0.01; u += size) {
      const [a, b] = [whole.spot(u - (u === 0 ? lap(i) : 0)), whole.spot(u + size + (u + size > length - 0.01 ? lap(i + 1) : 0))];
      const y = Math.min(paving(a), paving(b));
      const face = new Face(mesh, a, b);
      barrier(face, face.on(details), edge, y, along + u);
      blockers.walls.push([...a, ...b, y - 0.5, y + Math.max(edge.high, 1)]);
      // The hedge stands behind its wall, so its far side stops the bike too.
      if (edge.kind === 'wall and hedge') blockers.walls.push([...face.spot(0, -0.6), ...face.spot(face.length, -0.6), y - 0.5, y + edge.high]);
    }
    const post = (u: number, wide: number, high: number, colour: string): void => {
      const y = paving(whole.spot(u));
      const [r, paint] = [wide / 2, { facade: 'plain', colour } as Paint];
      whole.block(u - r, u + r, y - 0.3, y + high, -r, r, paint, true);
      whole.block(u - r - 0.06, u + r + 0.06, y + high, y + high + 0.1, -r - 0.06, r + 0.06, paint, true);
      blockers.circles.push([...whole.spot(u), r + 0.1, y - 0.5, y + high]);
    };
    if (edge.posts) for (const { every, wide, high, colour } of [edge.posts]) {
      for (; nextPost <= along + length + (last ? every * 0.4 : -0.01); nextPost += every) {
        const u = Math.min(length, nextPost - along);
        if (gates.every((g) => u < g.at - along - 0.4 || u > g.at + g.wide - along + 0.4)) post(u, wide, high, colour ?? edge.colour ?? '#d6d2c6');
      }
    }
    for (const g of gates) {
      const [u0, u1] = [g.at - along, g.at + g.wide - along];
      const high = g.high ?? edge.high + 0.3;
      for (const u of [u0, u1]) if (u >= 0 && u <= length) post(u, edge.posts?.wide ?? 0.4, edge.posts?.high ?? high, g.posts ?? edge.posts?.colour ?? edge.colour ?? '#d6d2c6');
      if (g.leaf === 'open') continue;
      const face = new Face(mesh, whole.spot(Math.max(0, u0)), whole.spot(Math.min(length, u1)));
      if (face.length < 0.5) continue;
      const y = Math.min(paving(face.a), paving(face.b));
      leaf(face, face.on(details), y, high, g.leaf ?? 'sliding', g.colour ?? edge.metal ?? '#6d7376');
      blockers.walls.push([...face.a, ...face.b, y - 0.5, y + high]);
    }
    along += length;
  }
}

/** Bars between two heights, seen from both sides. */
function bars(face: Face, y0: number, y1: number, every: number, wide: number, p: Paint): void {
  const other = new Face(face.mesh, face.b, face.a);
  const n = Math.max(1, Math.round(face.length / every));
  for (let k = 0; k < n; k++) {
    const u = ((k + 0.5) / n) * face.length;
    face.flat(u - wide / 2, u + wide / 2, y0, y1, 0.01, p);
    other.flat(face.length - u - wide / 2, face.length - u + wide / 2, y0, y1, 0.01, p);
  }
}

function leaf(face: Face, close: Face, y: number, high: number, kind: 'sliding' | 'iron' | 'solid', colour: string): void {
  const l = face.length;
  const p: Paint = { facade: 'plain', colour };
  if (kind === 'solid') return face.block(0.2, l - 0.2, y + 0.06, y + high - 0.1, -0.03, 0.03, p, true);
  const wings = kind === 'iron' ? [[0.2, l / 2 - 0.02], [l / 2 + 0.02, l - 0.2]] as const : [[0.2, l - 0.2]] as const;
  for (const [a, b] of wings) {
    for (const h of kind === 'iron' ? [0.12, high * 0.45, high - 0.25] : [0.08, high - 0.2]) face.block(a, b, y + h, y + h + 0.07, -0.025, 0.025, p, true);
    for (const u of [a, b - 0.06]) face.block(u, u + 0.06, y + 0.08, y + high - 0.12, -0.03, 0.03, p, true);
    const wing = new Face(kind === 'iron' ? close.mesh : face.mesh, face.spot(a), face.spot(b));
    bars(wing, y + 0.12, y + high - (kind === 'iron' ? 0.1 : 0.16), kind === 'iron' ? 0.13 : 0.16, kind === 'iron' ? 0.024 : 0.06, p);
  }
}

/** One leaf lying at a slant, `long` metres from stalk to tip, made of pale blades with a darker rim. */
function leafOn(face: Face, u: number, y: number, long: number, high: number): void {
  const rim: Paint = { facade: 'plain', colour: '#84776a' };
  const blade: Paint = { facade: 'plain', colour: '#dcd6c8' };
  // A point along the middle rib, and how far the leaf reaches above and below it there.
  const rib = (t: number): P => [u + t * long, y + high * (0.12 + 0.68 * t)];
  const reach = (t: number): number => high * 0.42 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.04)) ** 0.8;
  const quad = (a: P, b: P, c: P, d: P, out: number, p: Paint): void => face.mesh.panel(face.at(a[0], a[1], out), face.at(b[0], b[1], out), face.at(c[0], c[1], out), face.at(d[0], d[1], out), p);
  const n = 9;
  const inside = (v: number): number => Math.max(y, Math.min(y + high, v));
  for (let k = 0; k < n; k++) {
    const [s, e] = [k / n, (k + 1) / n];
    for (const side of [1, -1]) {
      const corner = (t: number, off: number): P => { const [a, b] = rib(t); return [a, inside(b + side * off)]; };
      const at = (t0: number, t1: number, from: number, to: number, out: number, p: Paint): void => {
        const [a, b, c, d] = [corner(t0, from), corner(t1, from), corner(t1, reach(t1) * to), corner(t0, reach(t0) * to)];
        if (side > 0) quad(a, b, c, d, out, p); else quad(d, c, b, a, out, p);
      };
      at(s, e, 0, 1.12, 0.13, rim);
      at(s + 0.22 / n, e - 0.06 / n, 0.05, 0.93, 0.16, blade);
    }
  }
}

/** `along` is how far from the start of the whole line this piece begins. */
function barrier(face: Face, close: Face, edge: Omit<PlotEdge, 'line'>, y: number, along: number): void {
  const { kind, high, colour } = edge;
  const l = face.length;
  const paint: Paint = { facade: 'plain', colour: colour ?? '#d6d2c6' };
  const steel: Paint = { facade: 'plain', colour: edge.metal ?? ((kind === 'railing' || kind === 'slats') && colour ? colour : '#4a4f52') };
  const solid = (y0: number, y1: number, half: number, p: Paint, u0 = 0, u1 = l): void => {
    upright(face, face, u0, u1, y0, y1, -half, half, p);
    face.mesh.panel(face.at(u0, y1, half), face.at(u1, y1, half), face.at(u1, y1, -half), face.at(u0, y1, -half), p);
  };
  const rails = (y0: number, y1: number): void => {
    for (const h of [y0 + 0.12, y1 - 0.06]) solid(h, h + 0.05, 0.025, steel);
    bars(close, y0, y1, 0.14, 0.022, steel);
    bars(face, y0, y1, 1.96, 0.07, steel);
  };
  switch (kind) {
    case 'wall': {
      const { slots } = edge;
      const wall = (u0: number, u1: number): void => { solid(y - 0.3, y + high, 0.11, paint, u0, u1); if (!slots) solid(y + high, y + high + 0.07, 0.16, paint, u0, u1); };
      if (!slots) {
        wall(0, l);
        if (edge.pattern === 'leaves') for (const side of [face, new Face(face.mesh, face.b, face.a)]) for (let u = 0.3; u + 4.4 < l; u += 4.9) leafOn(side, u, y + 0.15, 4.4, high - 0.3);
        break;
      }
      let from = 0;
      for (let k = Math.floor(along / slots.every); k * slots.every < along + l; k++) {
        const [s, e] = [k * slots.every + slots.every - slots.wide - along, (k + 1) * slots.every - along];
        const [u0, u1] = [Math.max(0, s), Math.min(l, e)];
        if (u1 - u0 < 0.1) continue;
        if (u0 > from) wall(from, u0);
        from = u1;
        solid(y - 0.3, y + (edge.low ?? 0.3), 0.09, paint, u0, u1);
        const rungs = Math.round((high - (edge.low ?? 0.3)) / 0.22);
        for (let r = 0; r < rungs; r++) { const h = y + (edge.low ?? 0.3) + 0.06 + r * 0.22; solid(h, h + 0.09, 0.02, steel, u0, u1); }
      }
      if (from < l) wall(from, l);
      break;
    }
    case 'hedge': solid(y - 0.1, y + high, 0.4, { ...LEAVES, ...(colour ? { colour } : {}) }); break;
    case 'railing': rails(y, y + high); break;
    case 'slats': {
      const low = edge.low ?? 0.4;
      solid(y - 0.3, y + low, 0.1, paint);
      solid(y + high - 0.3, y + high - 0.24, 0.02, steel);
      bars(face, y + low, y + high, 0.26, 0.15, steel);
      break;
    }
    case 'wall and railing': { const low = edge.low ?? Math.min(0.8, high * 0.45); solid(y - 0.3, y + low, 0.11, paint); rails(y + low, y + high); break; }
    case 'wall and hedge': { const low = edge.low ?? Math.min(1, high * 0.5); solid(y - 0.3, y + low, 0.11, paint); face.block(0, l, y + low - 0.1, y + high, -0.6, -0.12, LEAVES, true); break; }
  }
}
