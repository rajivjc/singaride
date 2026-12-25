import { BufferAttribute, BufferGeometry, Color, Vector3 } from 'three';
import { hash, random } from '../trees/random.ts';
import { PlantBuilder } from '../trees/shapes.ts';
import type { Sprite } from '../trees/leaves.ts';
import type { Plant } from './flora.ts';
import {
  BEDS, CLOUD_MIDDLE, DOOR, DOMES, GROUND, KERB, MOUNTAIN, PAVING, RIB, SUMMIT, WALK_STEPS, archFeet, archRibs, inside, mountainBump, mountainRadius, onFloor, onGlass, onWalk, toLine,
  type Dome, type Door, type Point,
} from './layout.ts';
import { withoutSway } from './plants.ts';
import { PAINT, Shape } from './shape.ts';

const FLOOR = GROUND + PAVING;
const STEEL = '#c8cbc8';
/** The arches of the domes are painted white. */
const WHITE = '#dcded9';
const STONE = '#b9b1a3';
type V3 = [number, number, number];

/** The glass skin. The material draws its panes from `uv`. */
export function glass(dome: Dome): BufferGeometry {
  const [nu, nv] = [96, 40];
  // Which way round the triangles go, so that their fronts face outwards.
  const [a, b, c] = [onGlass(dome, 0.45, 0.5), onGlass(dome, 0.46, 0.5), onGlass(dome, 0.45, 0.51)];
  const flip = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) < 0;
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= nu; i++) {
    for (let k = 0; k <= nv; k++) {
      const [x, h, z] = onGlass(dome, i / nu, k / nv);
      position.push(x, GROUND + h, z);
      uv.push((i / nu) * dome.panes[0], (k / nv) * dome.panes[1]);
    }
  }
  const row = nv + 1;
  for (let i = 0; i < nu; i++) {
    for (let k = 0; k < nv; k++) {
      const a = i * row + k;
      if (flip) index.push(a, a + 1, a + row, a + 1, a + row + 1, a + row);
      else index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
    }
  }
  for (const door of dome.doors) {
    // The sides and roof of each porch, in panes of about 1.7 m.
    const { half, height, inside: back, outside } = DOOR;
    const at = (d: number, w: number, y: number): V3 => [door.x + door.out[0] * d - door.out[1] * w, y, door.z + door.out[1] * d + door.out[0] * w];
    const pane = (corners: [V3, V3, V3, V3], across: number, up: number): void => {
      const first = position.length / 3;
      corners.forEach((p, i) => {
        position.push(...p);
        uv.push(i === 1 || i === 2 ? across : 0, i > 1 ? up : 0);
      });
      index.push(first, first + 1, first + 2, first, first + 2, first + 3);
    };
    const [w, top] = [half + 0.15, GROUND + height + 0.3];
    pane([at(-back, w, GROUND), at(outside, w, GROUND), at(outside, w, top), at(-back, w, top)], 4, 2);
    pane([at(outside, -w, GROUND), at(-back, -w, GROUND), at(-back, -w, top), at(outside, -w, top)], 4, 2);
    pane([at(-back, w, top), at(outside, w, top), at(outside, -w, top), at(-back, -w, top)], 4, 5);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Steel arches that stand outside the glass, the struts between them, and the doors. */
export function ribs(dome: Dome, near: boolean): BufferGeometry {
  const s = new Shape();
  const parts = near ? 32 : 18;
  const skin = (u: number, t: number): Vector3 => {
    const [x, h, z] = onGlass(dome, u, t);
    return new Vector3(x, GROUND + h, z);
  };
  // Straight out from the glass.
  const normal = (u: number, t: number): Vector3 => {
    const [e, k] = [0.01, Math.min(0.985, Math.max(0.015, t))];
    const n = skin(u + e, k).sub(skin(u - e, k)).cross(skin(u, k + e).sub(skin(u, k - e))).normalize();
    return n.y < 0 ? n.negate() : n;
  };
  for (const { u, feet } of archRibs(dome)) {
    const at = archFeet(dome, u);
    s.use(WHITE, PAINT.metal);
    const path = Array.from({ length: parts + 1 }, (_, k) => {
      const t = k / parts;
      const p = skin(u, t);
      // The feet stand where layout.ts puts them, and the arch eases over to that from its crest.
      const end = t < 0.5 ? 0 : 1;
      const ease = Math.abs(t * 2 - 1) ** 1.6;
      p.addScaledVector(normal(u, t), (1 - ease) * (RIB.off + 0.9));
      p.x += (feet[end][0] - at[end][0]) * ease;
      p.z += (feet[end][1] - at[end][1]) * ease;
      return p;
    });
    path[0]!.y = path[parts]!.y = GROUND - 0.3;
    s.rod(path, (t) => RIB.radius * (0.72 + 0.28 * Math.sin(t * Math.PI) ** 0.6), near ? 10 : 5);
    if (!near) continue;
    // Short struts that hold the glass to the arch.
    s.use(STEEL, PAINT.metal);
    for (let k = 3; k < parts - 2; k += 2) for (const lean of [-0.007, 0.007]) s.rod([path[k]!, skin(u + lean, k / parts)], 0.07, 4);
  }
  // A concrete upstand all the way round, broken at the doors.
  s.use(STONE);
  for (const line of [dome.land, dome.water]) {
    const step = near ? 1 : 3;
    for (let i = 0; i < line.length - 1; i += step) {
      const [a, b] = [line[i]!, line[Math.min(line.length - 1, i + step)]!];
      if (dome.doors.some((d) => Math.hypot((a[0] + b[0]) / 2 - d.x, (a[1] + b[1]) / 2 - d.z) < DOOR.half + 0.2)) continue;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      s.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (b[0] - a[0]) / l, (b[1] - a[1]) / l, l + 0.25, 0.5, GROUND - 0.1, GROUND + 0.7);
    }
  }
  for (const door of dome.doors) porch(s, door, near);
  return s.geometry();
}

/** The steel frame of a glass porch that carries the way in through the arches. Its panes are part of the dome's glass. */
function porch(s: Shape, door: Door, near: boolean): void {
  const [ux, uz] = door.out;
  const { half, height, inside: back, outside } = DOOR;
  const long = back + outside;
  const [w, top] = [half + 0.15, GROUND + height + 0.3];
  const at = (d: number, k: number): Point => [door.x + ux * d - uz * k, door.z + uz * d + ux * k];
  const middle = (outside - back) / 2;
  s.use(WHITE, PAINT.metal);
  for (const k of [-w, w]) {
    // Posts, with a rail at the ground and a beam along the top.
    for (let i = 0; i <= 4; i++) s.box(...at(-back + (long * i) / 4, k), ux, uz, 0.12, 0.2, GROUND - 0.1, top);
    s.box(...at(middle, k), ux, uz, long, 0.24, GROUND - 0.1, FLOOR + 0.18);
    s.box(...at(middle, k), ux, uz, long + 0.24, 0.26, top - 0.12, top + 0.14, true);
  }
  // Beams across the roof, with a deeper one over each end.
  for (let i = 0; i <= 4; i++) {
    const deep = i % 4 ? 0.08 : 0.3;
    s.box(...at(-back + (long * i) / 4, 0), -uz, ux, w * 2, i % 4 ? 0.12 : 0.24, top - deep, top + 0.1, true);
  }
  if (near) {
    s.use('#ffe9c4', PAINT.glow);
    for (const d of [-back, outside]) s.box(...at(d, 0), -uz, ux, half * 2 - 0.6, 0.08, top - 0.34, top - 0.3, true);
  }
  // Paving out to the path.
  const p = (d: number, w: number, y: number): V3 => [door.x + ux * d - uz * w, y, door.z + uz * d + ux * w];
  const y = FLOOR + 0.006;
  s.use('#a8a196', PAINT.paving).quad(p(-back, half, y), p(door.apron, half, y), p(door.apron, -half, y), p(-back, -half, y));
  for (const k of [-1, 1]) s.quad(p(outside, half * k, GROUND - 0.1), p(door.apron, half * k, GROUND - 0.1), p(door.apron, half * k, y), p(outside, half * k, y), true);
  s.quad(p(door.apron, half, GROUND - 0.1), p(door.apron, -half, GROUND - 0.1), p(door.apron, -half, y), p(door.apron, half, y));
}

/** Paving over the whole floor, as a strip between the two sides of the outline. */
export function floorStrip(dome: Dome, steps = 60): [Point, Point, Point, Point][] {
  return Array.from({ length: steps }, (_, i) => {
    const [a, b] = [i / steps, (i + 1) / steps];
    return [onFloor(dome, a, 0), onFloor(dome, b, 0), onFloor(dome, b, 1), onFloor(dome, a, 1)];
  });
}

function floor(s: Shape, dome: Dome): void {
  s.use('#a59d90', PAINT.paving);
  for (const [a, b, c, d] of floorStrip(dome)) {
    const flat = (p: Point): V3 => [p[0], FLOOR, p[1]];
    const up = (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0]) < 0;
    if (up) s.quad(flat(a), flat(b), flat(c), flat(d));
    else s.quad(flat(d), flat(c), flat(b), flat(a));
  }
}

const centre = (ring: Point[]): Point => [ring.reduce((n, p) => n + p[0], 0) / ring.length, ring.reduce((n, p) => n + p[1], 0) / ring.length];
const pulled = (ring: Point[], by: number): Point[] => {
  const [cx, cz] = centre(ring);
  return ring.map(([x, z]): Point => {
    const l = Math.hypot(x - cx, z - cz);
    return [cx + ((x - cx) * (l - by)) / l, cz + ((z - cz) * (l - by)) / l];
  });
};

const SOIL = { flowers: '#4c3d2b', baobab: '#a3835a', olive: '#8c7a58', desert: '#b09468', palms: '#4c3d2b', cypress: '#6d6a45', border: '#4c3d2b' } as const;

/** Floor, kerbs and soil of the Flower Dome. */
export function flowerGround(): BufferGeometry {
  const s = new Shape();
  floor(s, DOMES[0]);
  for (const { kind, ring } of BEDS) {
    const inner = pulled(ring, 0.38);
    const [cx, cz] = centre(ring);
    const top = FLOOR + KERB;
    ring.forEach((a, i) => {
      const j = (i + 1) % ring.length;
      const [b, c, d] = [ring[j]!, inner[j]!, inner[i]!];
      const turn = (b[0] - a[0]) * (cz - a[1]) - (b[1] - a[1]) * (cx - a[0]) > 0;
      const [p, q, r, t] = turn ? [b, a, d, c] : [a, b, c, d];
      s.use(STONE);
      s.quad([p[0], FLOOR, p[1]], [q[0], FLOOR, q[1]], [q[0], top, q[1]], [p[0], top, p[1]]);
      s.quad([p[0], top, p[1]], [q[0], top, q[1]], [r[0], top, r[1]], [t[0], top, t[1]]);
      s.use(SOIL[kind]);
      const n = [t, r].map((e) => s.vertex(e[0], top - 0.06, e[1], 0, 1, 0));
      s.triangle(n[0]!, n[1]!, s.vertex(cx, top + (kind === 'flowers' || kind === 'border' ? 0.1 : 0.7), cz, 0, 1, 0));
    });
  }
  return s.geometry();
}

/** What grows in the beds of the Flower Dome. */
export function flowerPlants(): Plant[] {
  const out: Plant[] = [];
  BEDS.forEach(({ kind, ring }, n) => {
    const area = pulled(ring, kind === 'border' ? 0.45 : 1);
    const [cx, cz] = centre(ring);
    const reach = Math.max(...ring.map((p) => Math.hypot(p[0] - cx, p[1] - cz)));
    const scatter = (step: number, salt: number, visit: (x: number, z: number, y: number, at: number, pick: number) => void): void => {
      for (let gx = -Math.ceil(reach / step); gx * step < reach; gx++) {
        for (let gz = -Math.ceil(reach / step); gz * step < reach; gz++) {
          const [a, b] = [hash(gx, gz, n, salt), hash(gx, gz, n, salt + 1)];
          const [x, z] = [cx + (gx + 0.2 + a * 0.6) * step, cz + (gz + 0.2 + b * 0.6) * step];
          if (!inside([x, z], area)) continue;
          const d = Math.hypot(x - cx, z - cz) / reach;
          visit(x, z, FLOOR + KERB - 0.05 + (kind === 'flowers' || kind === 'border' ? 0.1 : 0.7) * Math.max(0, 1 - d * 1.3), d, hash(gx, gz, n, salt + 2));
        }
      }
    };
    const add = (what: Plant['kind'], x: number, y: number, z: number, scale: number, pick: number, tint?: string): void =>
      void out.push({ kind: what, x, y, z, scale, turn: pick * 6.283, ...(tint ? { tint } : {}) });
    if (kind === 'flowers') {
      // Ribbons of colour that sweep across the field.
      const RIBBONS = ['#ffffff', '#ff7a8a', '#ffd0e0', '#e86aa0', '#ffb070', '#d9a8ff'];
      scatter(0.95, 1, (x, z, y, _d, pick) => {
        const band = Math.floor(((x - cx) * 0.8 + (z - cz) * 0.6 + Math.sin((x - cx) * 0.22) * 3 + 200) / 2.4);
        const yellow = band % 4 === 3;
        add(yellow ? 'yellowBed' : 'pinkBed', x, y, z, 0.8 + pick * 0.3, pick, yellow ? undefined : RIBBONS[band % RIBBONS.length]);
      });
      return;
    }
    const low = { desert: 'agave', baobab: 'agave', olive: 'bed', palms: 'heliconia', cypress: 'yellowBed', border: n % 3 ? 'pinkBed' : 'heliconia' } as const;
    scatter(kind === 'border' ? 0.95 : kind === 'olive' ? 1.7 : 2.2, 5, (x, z, y, _d, pick) => {
      if (pick < 0.75) add(low[kind], x, y, z, 0.75 + pick * 0.5, pick);
      else add('bed', x, y, z, 0.8 + pick * 0.3, pick);
    });
    const tall = { desert: ['cactus', 4.2], baobab: ['baobab', 9], olive: ['olive', 6], palms: ['palm', 5.5], cypress: ['cypress', 5], border: [n % 2 ? 'cypress' : 'olive', 4.6] } as const;
    const [what, step] = tall[kind];
    scatter(step, 9, (x, z, y, _d, pick) => add(what, x, y - 0.1, z, 0.8 + pick * 0.45, pick));
  });
  return out;
}

const [MX, MZ] = CLOUD_MIDDLE;

/** Cloud Mountain with its floor, pool, walkway and lookout. */
export function cloudGround(near: boolean): BufferGeometry {
  const s = new Shape();
  floor(s, DOMES[1]);

  const rows = near ? 26 : 12;
  const sides = near ? 56 : 28;
  s.use('#4c6a33', PAINT.planted).turned(MX, MZ, Array.from({ length: rows + 1 }, (_, i): [number, number, number] => {
    const h = (i / rows) * (MOUNTAIN.height - 0.35);
    return [mountainRadius(h), FLOOR + h - (i ? 0 : 0.2), 0.7 + 0.3 * (h / MOUNTAIN.height)];
  }), sides, (a, y) => mountainBump(a, y - FLOOR));

  // Rock behind the waterfall.
  const { fall, pool, walk } = MOUNTAIN;
  s.use('#5d574e');
  const rock = (a: number, h: number, out: number): V3 => {
    const r = mountainRadius(h) * mountainBump(a, h) + out;
    return [MX + Math.cos(a) * r, FLOOR + h, MZ + Math.sin(a) * r];
  };
  for (let i = 0; i < 12; i++) {
    for (let k = 0; k < 6; k++) {
      const [h0, h1] = [i, i + 1].map((n) => (n / 12) * 31) as [number, number];
      const [a0, a1] = [k, k + 1].map((n) => fall - 0.3 + n * 0.1) as [number, number];
      const rough = (a: number, h: number): number => 0.12 + 0.35 * hash(Math.round(a * 40), Math.round(h * 9));
      s.quad(rock(a1, h0, rough(a1, h0)), rock(a0, h0, rough(a0, h0)), rock(a0, h1, rough(a0, h1)), rock(a1, h1, rough(a1, h1)));
    }
  }

  // The pool at its foot.
  const arc = 18;
  const ring = (i: number, r: number, y: number): V3 => {
    const a = fall - pool.half + (i / arc) * pool.half * 2;
    return [MX + Math.cos(a) * r, y, MZ + Math.sin(a) * r];
  };
  for (let i = 0; i < arc; i++) {
    const [top, wet] = [FLOOR + KERB, FLOOR + KERB - 0.12];
    s.use(STONE);
    s.quad(ring(i + 1, pool.to, FLOOR), ring(i, pool.to, FLOOR), ring(i, pool.to, top), ring(i + 1, pool.to, top));
    s.quad(ring(i, pool.to, top), ring(i, pool.to - 0.4, top), ring(i + 1, pool.to - 0.4, top), ring(i + 1, pool.to, top));
    s.use('#33473f', PAINT.metal).quad(ring(i, pool.to - 0.4, wet), ring(i, pool.from, wet), ring(i + 1, pool.from, wet), ring(i + 1, pool.to - 0.4, wet));
  }
  s.use(STONE);
  for (const i of [0, arc]) s.quad(ring(i, pool.from, FLOOR), ring(i, pool.to, FLOOR), ring(i, pool.to, FLOOR + KERB), ring(i, pool.from, FLOOR + KERB), true);

  // The walkway: a slim white ribbon with its own edges, held off the mountain by struts.
  const step = near ? 2 : 5;
  const at = (i: number, r: number, up: number): V3 => {
    const { y, a } = onWalk(Math.min(1, i / WALK_STEPS));
    return [MX + Math.cos(a) * r, y + up, MZ + Math.sin(a) * r];
  };
  const [r0, r1] = [walk.radius - walk.half, walk.radius + walk.half];
  for (let i = 0; i < WALK_STEPS; i += step) {
    const j = Math.min(WALK_STEPS, i + step);
    s.use('#a39d92', PAINT.paving).quad(at(i, r1, 0.004), at(i, r0, 0.004), at(j, r0, 0.004), at(j, r1, 0.004));
    s.use('#d0cec6');
    s.quad(at(i, r0, -0.34), at(i, r1, -0.34), at(j, r1, -0.34), at(j, r0, -0.34));
    for (const [r, inner] of [[r0, true], [r1, false]] as const) {
      if (inner && j >= WALK_STEPS - 12) continue;
      s.quad(at(i, r, -0.34), at(j, r, -0.34), at(j, r, 0.5), at(i, r, 0.5), true);
    }
    if (!near) continue;
    s.use(STEEL, PAINT.metal);
    for (const r of [r0, r1]) {
      if (r === r0 && j >= WALK_STEPS - 12) continue;
      s.rod([new Vector3(...at(i, r, walk.rail)), new Vector3(...at(j, r, walk.rail))], 0.035, 4);
      s.rod([new Vector3(...at(i, r, 0.85)), new Vector3(...at(j, r, 0.85))], 0.014, 3);
      if (i % 4 === 0) s.rod([new Vector3(...at(i, r, 0.4)), new Vector3(...at(i, r, walk.rail))], 0.02, 4);
    }
    if (i % 18 === 0 && i > 30) {
      const p = at(i, walk.radius, -0.34);
      const { a, y } = onWalk(i / WALK_STEPS);
      // None in front of the waterfall.
      if (Math.cos(a - fall) > 0.86) continue;
      const h = Math.max(0.5, y - FLOOR - 4.5);
      s.rod([new Vector3(...p), new Vector3(...rock(a, h, -0.5))], 0.12, 6);
    }
  }

  // The lookout on top.
  const { radius, garden, y } = SUMMIT;
  const n = near ? 48 : 24;
  s.use('#a39d92', PAINT.paving).turned(MX, MZ, [[radius, y + 0.002], [0, y + 0.004]], n);
  s.use('#d0cec6').turned(MX, MZ, [[radius - 1.5, y - 1.2, 0.6], [radius, y - 0.35, 0.8], [radius, y]], n);
  s.use(STONE).turned(MX, MZ, [[garden, y], [garden, y + KERB], [garden - 0.35, y + KERB], [garden - 0.35, y + KERB - 0.08]], n);
  s.use('#46552d', PAINT.planted).turned(MX, MZ, [[garden - 0.3, y + KERB - 0.1], [garden * 0.5, y + KERB + 0.7], [0, y + KERB + 1]], n);
  const { rails, bridge } = summit();
  const flat = (p: Point, h: number): V3 => [p[0], y + h, p[1]];
  s.use('#a39d92', PAINT.paving);
  for (const [a, b, c, d] of bridge) s.quad(flat(a, 0.003), flat(b, 0.003), flat(c, 0.003), flat(d, 0.003), true);
  for (const [a, b] of rails) {
    s.use('#d0cec6').quad(flat(a, -0.3), flat(b, -0.3), flat(b, 0.5), flat(a, 0.5), true);
    s.use(STEEL, PAINT.metal).rod([new Vector3(...flat(a, walk.rail)), new Vector3(...flat(b, walk.rail))], 0.035, near ? 4 : 3);
    if (near) s.rod([new Vector3(...flat(a, 0.4)), new Vector3(...flat(a, walk.rail))], 0.02, 4);
  }
  return s.geometry();
}

/** Railings round the lookout, and the pieces of the bridge to it. Shared with tools/gardens. */
export function summit(): { rails: [Point, Point][]; bridge: [Point, Point, Point, Point][] } {
  const end = onWalk(1).a;
  // The last few metres of the walkway open onto the bridge.
  const start = onWalk(1 - 10 / WALK_STEPS).a;
  const p = (a: number, r: number): Point => [MX + Math.cos(a) * r, MZ + Math.sin(a) * r];
  const { radius, half } = MOUNTAIN.walk;
  const inner = radius - half;
  const width = inner * (end - start);
  const lean = Math.min(0.3, width / 2 / SUMMIT.radius);
  const mid = (start + end) / 2;
  const [a0, a1] = [mid - lean, mid + lean];
  // Its outer edge follows the bend of the walkway, so that there is no gap between them.
  const parts = 6;
  const bridge = Array.from({ length: parts }, (_, i): [Point, Point, Point, Point] => {
    const [s, e] = [i / parts, (i + 1) / parts];
    const [near, far] = [(t: number) => p(a0 + (a1 - a0) * t, SUMMIT.radius - 0.4), (t: number) => p(start + (end - start) * t, inner + 0.1)];
    return [near(s), near(e), far(e), far(s)];
  });
  const rails: [Point, Point][] = [];
  const round = 40;
  for (let i = 0; i < round; i++) {
    const [a, b] = [i, i + 1].map((k) => a1 + (k / round) * (Math.PI * 2 - lean * 2)) as [number, number];
    rails.push([p(a, SUMMIT.radius), p(b, SUMMIT.radius)]);
  }
  for (const [a, b] of [[p(a0, SUMMIT.radius), p(start, inner)], [p(a1, SUMMIT.radius), p(end, inner)]] as const) {
    for (let k = 0; k < 6; k++) {
      const mix = (t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      rails.push([mix(k / 6), mix((k + 1) / 6)]);
    }
  }
  // The end of the walkway is closed off.
  rails.push([p(end, inner), p(end, radius + half)]);
  return { rails, bridge };
}

/** Falling water, off the top of the mountain into the pool. */
export function waterfall(): BufferGeometry {
  const { fall } = MOUNTAIN;
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  const top = 31;
  const rows = 20;
  // A wide sheet with two narrower ones in front of it.
  for (const [turn, half, out] of [[0, 0.17, 1.1], [-0.1, 0.05, 1.45], [0.09, 0.06, 1.6]] as const) {
    const first = position.length / 3;
    for (let i = 0; i <= rows; i++) {
      const drop = (i / rows) * (top - KERB);
      const h = top - drop;
      for (const k of [-1, -0.33, 0.33, 1]) {
        const a = fall + turn + half * k;
        // It leaves the lip and then falls straight down.
        const r = mountainRadius(top) + 5.4 + out * Math.min(1, Math.sqrt(drop / 6));
        const lip = i === 0 ? -2.4 : 0;
        position.push(MX + Math.cos(a) * (r + lip), FLOOR + h, MZ + Math.sin(a) * (r + lip));
        uv.push((k + 1) / 2, drop);
      }
    }
    for (let i = 0; i < rows; i++) for (let k = 0; k < 3; k++) {
      const a = first + i * 4 + k;
      index.push(a, a + 4, a + 1, a + 1, a + 4, a + 5);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Puffs of mist where the water lands. The material turns each one to face the camera. */
export function mist(): BufferGeometry {
  const { fall, pool } = MOUNTAIN;
  const r = random(19);
  const position: number[] = [];
  const uv: number[] = [];
  const puff: number[] = [];
  const index: number[] = [];
  for (let i = 0; i < 12; i++) {
    const a = fall + (r() - 0.5) * pool.half * 1.5;
    const d = pool.from + 2 + r() * 3.2;
    const size = 1.5 + r() * 1.5;
    const first = position.length / 3;
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]] as const) {
      position.push(MX + Math.cos(a) * d, FLOOR + 0.5 + size * 0.35 + r() * 0.05, MZ + Math.sin(a) * d);
      uv.push(u, v);
      puff.push(size, i * 1.7);
    }
    index.push(first, first + 1, first + 2, first, first + 2, first + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3));
  g.setAttribute('normal', new BufferAttribute(new Float32Array(position.map((_, i) => (i % 3 === 1 ? 1 : 0))), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setAttribute('puff', new BufferAttribute(new Float32Array(puff), 2));
  g.setIndex(index);
  g.computeBoundingSphere();
  g.boundingSphere!.radius += 4;
  return g;
}

/** Ferns, orchids and bromeliads all over the mountain. */
export function mountainLeaves(near: boolean): BufferGeometry {
  const b = new PlantBuilder();
  const r = random(41);
  const LOOKS: [Sprite, string, number][] = [
    ['broad', '#c8dc9a', 0.6], ['feather', '#b9d490', 0.7], ['paddle', '#cfe08a', 0.75], ['broad', '#a8c888', 0.6], ['palm', '#bfe08a', 0.8],
    ['pink', '#ffffff', 0.42], ['broad', '#ff9a90', 0.45], ['feather', '#d8e8a8', 0.6],
  ];
  const [at, out, right, up, normal, tint] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Color()];
  const count = near ? 5200 : 1100;
  for (let i = 0; i < count; i++) {
    const h = ((i + r()) / count) * (MOUNTAIN.height - 0.8);
    const a = r() * Math.PI * 2;
    const off = Math.abs(Math.atan2(Math.sin(a - MOUNTAIN.fall), Math.cos(a - MOUNTAIN.fall)));
    if (off < 0.27 + r() * 0.08 && h < 30.4) continue;
    const [sprite, colour, half] = LOOKS[Math.floor(hash(Math.floor(a * 5), Math.floor(h / 2.4), 3) * LOOKS.length * 0.8 + r() * LOOKS.length * 0.2)]!;
    const size = half * (near ? 1 : 1.9) * (0.7 + r() * 0.7);
    out.set(Math.cos(a), 0, Math.sin(a));
    const far = mountainRadius(h) * mountainBump(a, h) + size * 0.25;
    at.set(MX + out.x * far, FLOOR + h, MZ + out.z * far);
    right.set(-out.z, 0, out.x).applyAxisAngle(out, (r() - 0.5) * 1.4);
    up.set(0, 0.8, 0).addScaledVector(out, 0.4 + r() * 0.5).normalize();
    right.addScaledVector(up, -right.dot(up)).normalize();
    normal.copy(out).addScaledVector(up, 0.5).normalize();
    b.card(at, right.multiplyScalar(size), up.multiplyScalar(size), sprite, normal, tint.set(colour), 0.65 + r() * 0.5);
  }
  return withoutSway(b.geometry());
}

/** Tree ferns and beds round the foot of the mountain, against the glass and on the lookout. */
export function cloudPlants(): Plant[] {
  const out: Plant[] = [];
  const r = random(77);
  for (const { ring, tall } of cloudBeds()) {
    const area = pulled(ring, 0.7);
    const [cx, cz] = centre(ring);
    const reach = Math.max(...ring.map((p) => Math.hypot(p[0] - cx, p[1] - cz)));
    for (let i = 0; i < reach * reach * 3.8; i++) {
      const [x, z] = [cx + (r() * 2 - 1) * reach, cz + (r() * 2 - 1) * reach];
      if (!inside([x, z], area)) continue;
      const pick = r();
      out.push({ kind: pick < 0.5 ? 'bed' : pick < 0.78 ? 'heliconia' : pick < 0.9 || !tall ? 'pinkBed' : 'fern', x, z, y: FLOOR + KERB - 0.08, scale: 0.8 + r() * 0.5, turn: r() * 6.3 });
    }
  }
  for (let i = 0; i < 26; i++) {
    const [a, d] = [r() * 6.283, Math.sqrt(r()) * (SUMMIT.garden - 0.8)];
    out.push({ kind: i % 4 ? 'bed' : 'fern', x: MX + Math.cos(a) * d, z: MZ + Math.sin(a) * d, y: SUMMIT.y + KERB + 0.9 * (1 - d / SUMMIT.garden), scale: 0.7 + r() * 0.4, turn: a });
  }
  return out;
}

/** Beds along the glass of the Cloud Forest, clear of the doors and the walkway. */
export function cloudBeds(): { ring: Point[]; tall: boolean }[] {
  const dome = DOMES[1];
  const beds: { ring: Point[]; tall: boolean }[] = [];
  for (const [u0, u1, v0, v1] of [[0.52, 0.68, 0.045, 0.13], [0.72, 0.85, 0.07, 0.2], [0.24, 0.42, 0.88, 0.955], [0.76, 0.88, 0.72, 0.88]] as const) {
    beds.push({
      tall: true,
      ring: Array.from({ length: 24 }, (_, i): Point => {
        const a = (i / 24) * Math.PI * 2;
        const round = (c: number): number => Math.sign(c) * Math.abs(c) ** 0.6;
        return onFloor(dome, (u0 + u1) / 2 + ((u1 - u0) / 2) * round(Math.cos(a)), (v0 + v1) / 2 + ((v1 - v0) / 2) * round(Math.sin(a)));
      }),
    });
  }
  // A second ring of beds between the walkway and the glass, and planting against the foot of the mountain.
  const turnTo = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const ways = [...dome.doors.map(({ x, z }) => Math.atan2(z - MZ, x - MX)), onWalk(0).a];
  const glassLine = [...dome.land, ...[...dome.water].reverse()];
  const wedge = (middle: number, half: number, r0: number, r1: number): Point[] => {
    const side = (r: number, from: number, to: number): Point[] =>
      Array.from({ length: 9 }, (_, i): Point => {
        const t = i / 8;
        // Rounded corners.
        const pinch = 0.55 * Math.abs(t * 2 - 1) ** 5;
        const a = from + (to - from) * t;
        const far = r + ((r0 + r1) / 2 - r) * pinch;
        return [MX + Math.cos(a) * far, MZ + Math.sin(a) * far];
      });
    return [...side(r1, middle - half, middle + half), ...side(r0, middle + half, middle - half)];
  };
  const steps = 14;
  for (let i = 0; i < steps; i++) {
    const a = MOUNTAIN.fall + ((i + 0.5) / steps) * Math.PI * 2;
    if (ways.some((way) => turnTo(a, way) < 0.36)) continue;
    const ring = wedge(a, 0.165, 26.6, 31.4 + (i % 3) * 0.8);
    const others = beds.filter(({ tall }) => tall);
    if (ring.some((p) => toLine(p, glassLine, true) < 4 || others.some((o) => inside(p, o.ring) || toLine(p, o.ring, true) < 3))) continue;
    beds.push({ ring, tall: i % 2 === 0 });
  }
  for (let i = 0; i < 11; i++) {
    const a = MOUNTAIN.fall + MOUNTAIN.pool.half + 0.3 + (i / 10) * (Math.PI * 2 - MOUNTAIN.pool.half * 2 - 0.6);
    beds.push({ ring: wedge(a, 0.2, 13.4, 17.9 + 0.5 * Math.sin(i * 2.1)), tall: false });
  }
  return beds;
}

/** Kerbs and soil of the Cloud Forest's beds. */
export function cloudKerbs(): BufferGeometry {
  const s = new Shape();
  for (const { ring } of cloudBeds()) {
    const [cx, cz] = centre(ring);
    const inner = pulled(ring, 0.38);
    const top = FLOOR + KERB;
    ring.forEach((a, i) => {
      const j = (i + 1) % ring.length;
      const [b, c, d] = [ring[j]!, inner[j]!, inner[i]!];
      const turn = (b[0] - a[0]) * (cz - a[1]) - (b[1] - a[1]) * (cx - a[0]) > 0;
      const [p, q, r, t] = turn ? [b, a, d, c] : [a, b, c, d];
      s.use(STONE);
      s.quad([p[0], FLOOR, p[1]], [q[0], FLOOR, q[1]], [q[0], top, q[1]], [p[0], top, p[1]]);
      s.quad([p[0], top, p[1]], [q[0], top, q[1]], [r[0], top, r[1]], [t[0], top, t[1]]);
      s.use('#4b3b2a');
      const n = [t, r].map((e) => s.vertex(e[0], top - 0.06, e[1], 0, 1, 0));
      s.triangle(n[0]!, n[1]!, s.vertex(cx, top, cz, 0, 1, 0));
    });
  }
  return s.geometry();
}

