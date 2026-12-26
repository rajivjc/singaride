/**
 * Two places of worship on Ceylon Road, after photographs of August 2023 from the road.
 * The Hindu temple has a pale yellow tower over its door and a grey wall along its side with
 * white figures on coloured panels. The church is pale pink under orange tiles, with a bell
 * turret, porches under tiled roofs of their own and a wing with round-topped windows.
 * Heights and everything that cannot be seen from the road are guesses.
 */
import type { Block } from '../city.ts';
import { ridged, type Site } from '../generic.ts';
import type { Mesh, Paint } from '../mesh.ts';
import { Face } from '../relief.ts';
import { centroid, circle, inset, type P, type Ring } from '../shape.ts';
import { gopuram } from '../worship.ts';
import type { Landmark } from './index.ts';
import { paint } from './kit.ts';

const [TEMPLE, SHRINE, CHURCH, WING] = ['2b1b4415', 'df99c87e', '524354cb', '186e74ca'];
/** Two low pieces that the map adds beside the church, taken for porches. */
const PORCHES = ['1a23c4e7', 'b383a251'];
const GREY = paint('#8b98a5');
const PALE = paint('#c9ced2');
const WHITE = paint('#ece9e4');
const SALMON = paint('#e39a80');
const PANELS = ['#dba6b0', '#d86fa0', '#2f9f94', '#e3b9b0'].map((c) => paint(c));
const PINK = paint('#efdcd8');
const BRICK = paint('#b4553f');
const TILES: Paint = { facade: 'tiles', colour: '#c25f3e' };
const GLASS = paint('#4a6266');
const GREEN = paint('#3f8a78');
const DOOR = paint('#6a3426');

const move = (ring: Ring, { dx, dz }: Site): Ring => ring.map(([x, z]) => [x + dx, z + dz]);

function temple(block: Block, site: Site): void {
  const { mesh, details } = site;
  const ring = move(block.ring, site);
  const y = block.ground;
  const high = 5.6;
  mesh.walls(ring, y, y + high, GREY);
  mesh.floor(ring, y + high, PALE);
  ring.forEach((a, i) => {
    const f = new Face(mesh, a, ring[(i + 1) % ring.length]!);
    if (f.length < 6) return;
    f.block(0, f.length, y, y + 0.7, 0, 0.35, GREY);
    f.block(0, f.length, y + 1.9, y + 2.15, 0, 0.3, PALE);
    f.block(0, f.length, y + 4.5, y + 4.85, 0, 0.45, GREY);
    const n = Math.round(f.length / 2);
    const near = f.on(details);
    for (let k = 0; k < n; k++) {
      const [u0, u1] = [(f.length * k) / n, (f.length * (k + 1)) / n];
      const u = (u0 + u1) / 2;
      f.flat(u0 + 0.2, u1 - 0.2, y + 2.3, y + 4.3, 0.03, PANELS[k % PANELS.length]!);
      near.block(u0 - 0.12, u0 + 0.12, y + 2.15, y + 4.5, 0, 0.22, GREY);
      // A white figure with many arms: a body, a head with a crown, and arms spread wide.
      near.block(u - 0.16, u + 0.16, y + 2.4, y + 3.5, 0.03, 0.2, WHITE);
      near.block(u - 0.1, u + 0.1, y + 3.5, y + 4.05, 0.03, 0.18, WHITE);
      near.block(u - 0.6, u + 0.6, y + 3.1, y + 3.22, 0.03, 0.12, WHITE);
      near.block(u - 0.45, u + 0.45, y + 2.75, y + 2.85, 0.03, 0.12, WHITE);
      near.block(u - 0.35, u + 0.35, y + high, y + high + 0.75, -0.6, -0.1, SALMON);
      if (k % 3 === 1) near.block(u - 0.8, u + 0.8, y + high, y + high + 1.2, -1.2, -0.7, PALE);
    }
  });
  gopuram(mesh, 5758 + site.dx, -2045.1 + site.dz, 0.168, 0.986, 8.6, 6.4, y, 19, 5, {
    base: '#7f8d99', tier: '#ecdca0', roof: '#dfc777', ledge: '#efe6bd', figures: ['#e39a80', '#eec9a0', '#e58f74', '#f0e3b4'],
  });
}

/** A window with a round top. */
function arched(f: Face, u: number, wide: number, low: number, high: number, glass: Paint): void {
  const [r, spring] = [wide / 2, high - wide / 2];
  const half = (g: Face, radius: number, out: number, p: Paint): void => {
    g.flat(u - radius, u + radius, low - (radius - r), spring, out, p);
    for (let i = 0; i < 6; i++) {
      const [a, b] = [Math.PI * (1 - i / 6), Math.PI * (1 - (i + 1) / 6)];
      const [ua, ub] = [u + Math.cos(a) * radius, u + Math.cos(b) * radius];
      g.mesh.panel(g.at(ua, spring, out), g.at(ub, spring, out), g.at(ub, spring + Math.sin(b) * radius, out), g.at(ua, spring + Math.sin(a) * radius, out), p);
    }
  };
  half(f, r + 0.14, 0.025, WHITE);
  half(f, r, 0.05, glass);
  for (const t of [-0.33, 0.33]) f.block(u + t * r - 0.025, u + t * r + 0.025, low, spring + r * 0.8, 0.05, 0.09, WHITE);
  for (let y = low + 0.8; y < spring + 0.1; y += 0.8) f.block(u - r, u + r, y - 0.025, y + 0.025, 0.05, 0.09, WHITE);
}

const octagon = (mesh: Mesh, x: number, z: number, y: number): void => {
  mesh.walls(circle(x, z, 1.1, 8), y, y + 2.4, PINK);
  mesh.pyramid(circle(x, z, 1.7, 8), y + 2.3, [x, y + 3.9, z], TILES);
};

function church(block: Block, site: Site): void {
  const { mesh, details, dx, dz } = site;
  const ring = move(block.ring, site);
  const y = block.ground;
  const [eaves, ridge] = [6, 11.4];
  mesh.walls(ring, y, y + eaves, PINK);
  // The long wall on the road, from left to right.
  const f = new Face(mesh, [5689.4 + dx, -2136.8 + dz], [5674.4 + dx, -2158 + dz]);
  const near = f.on(details);
  const w = f.length;
  const wide = 11.7;
  const at = f.a[0] * f.nx + f.a[1] * f.nz;
  ridged(mesh, ring, f.nx, f.nz, [[at - wide, y + eaves], [at - wide / 2, y + ridge], [at, y + eaves]], TILES, PINK, y + eaves);
  // The tiles reach out over the wall, and white copings stand on both gables.
  mesh.quad(f.at(-0.2, y + eaves - 0.55, 0.65), f.at(w + 0.2, y + eaves - 0.55, 0.65), f.at(w + 0.2, y + eaves + 0.05, 0), f.at(-0.2, y + eaves + 0.05, 0), TILES, [0, 0, w / 4, 0.25]);
  for (const u of [0.2, w - 0.2]) for (const s of [0, 1]) {
    const [p, q] = [f.at(u, y + eaves + 0.3, s ? -wide : 0), f.at(u, y + ridge + 0.35, -wide / 2)];
    const over = ([a, b, c]: readonly [number, number, number], side: number): [number, number, number] => [a + f.ux * side, b, c + f.uz * side];
    for (const [k0, k1] of [[-0.2, 0.2], [0.2, -0.2]] as const) mesh.panel(over(p, k0), over(p, k1), over(q, k1), over(q, k0), WHITE);
    for (const k of [-0.2, 0.2]) {
      const [a, b] = [over(p, k), over(q, k)];
      const low = (v: readonly [number, number, number]): [number, number, number] => [v[0], v[1] - 0.5, v[2]];
      mesh.panel(low(a), low(b), b, a, WHITE);
      mesh.panel(low(b), low(a), a, b, WHITE);
    }
    if (!s) details.box(q[0], q[2], f.ux, f.uz, 0.1, 0.1, q[1], q[1] + 1.1, BRICK);
  }
  f.block(0, w, y, y + 0.9, 0, 0.12, BRICK);
  for (const t of [0.24, 0.36, 0.48, 0.6]) arched(near, w * t, 1.5, y + 1.3, y + 5, GLASS);
  // Two porches under roofs of their own. The door is in the right one.
  for (const [u0, u1, open] of [[-1.6, 2.6, false], [w * 0.68, w * 0.88, true]] as const) {
    const [out, top] = [3.4, 3.1];
    f.block(u0, u1, y, y + top, 0, out, PINK);
    const p = (u: number, o: number, h: number): [number, number, number] => f.at(u, y + h, o);
    const [l, r, m] = [u0 - 0.6, u1 + 0.6, (u0 + u1) / 2];
    const peak = p(m, out / 2, 5.4);
    const tri = (a: [number, number, number], b: [number, number, number]): void => mesh.quad(a, b, peak, peak, TILES, [0, 0, 1.2, 0.8]);
    tri(p(l, out + 0.6, top - 0.2), p(r, out + 0.6, top - 0.2));
    tri(p(r, out + 0.6, top - 0.2), p(r, 0, top - 0.2));
    tri(p(l, 0, top - 0.2), p(l, out + 0.6, top - 0.2));
    mesh.panel(p(l, 0, top - 0.2), p(r, 0, top - 0.2), p(r, out + 0.6, top - 0.2), p(l, out + 0.6, top - 0.2), DOOR);
    const front = new Face(details, [f.at(0, 0, out)[0], f.at(0, 0, out)[2]], [f.at(w, 0, out)[0], f.at(w, 0, out)[2]]);
    if (open) arched(front, m, 2.3, y, y + 2.7, DOOR);
    else for (const s of [-1.1, 0, 1.1]) arched(front, m + s, 0.7, y + 1, y + 2.5, GLASS);
  }
  const [tx, tz] = f.spot(w * 0.76, -wide / 2 + 0.6);
  mesh.box(tx, tz, f.ux, f.uz, 2.6, 2.6, y + ridge - 1.4, y + ridge + 0.7, PINK);
  octagon(mesh, tx, tz, y + ridge + 0.7);
}

function lowPorch(block: Block, { mesh, dx, dz }: Site): void {
  const ring = move(block.ring, { dx, dz } as Site);
  const y = block.ground;
  const [cx, cz] = centroid(ring);
  mesh.walls(ring, y, y + 3.1, PINK);
  const eaves = inset(ring, -0.4);
  mesh.floor(eaves, y + 2.95, DOOR, [], true);
  mesh.pyramid(eaves, y + 3, [cx, y + 4.8, cz], TILES);
}

function wing(block: Block, site: Site): void {
  const { mesh, details } = site;
  const ring = move(block.ring, site);
  const y = block.ground;
  mesh.walls(ring, y, y + 7, PINK);
  const edge = inset(ring, -0.7);
  mesh.floor(edge, y + 6.9, paint('#cdb8a8'), [], true);
  mesh.walls(edge, y + 6.9, y + 7.2, BRICK);
  const top = inset(ring, 2.2);
  edge.forEach((a, i) => {
    const j = (i + 1) % edge.length;
    const [b, c, d] = [edge[j]!, top[j]!, top[i]!];
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
    mesh.quad([a[0], y + 7.2, a[1]], [b[0], y + 7.2, b[1]], [c[0], y + 8.6, c[1]], [d[0], y + 8.6, d[1]], TILES, [0, 0, long / 4, 0.8]);
  });
  mesh.floor(top, y + 8.6, paint('#b98a70'));
  ring.forEach((a, i) => {
    const b: P = ring[(i + 1) % ring.length]!;
    const f = new Face(details, a, b);
    if (f.length < 5) return;
    new Face(mesh, a, b).block(0, f.length, y + 3.55, y + 3.75, 0, 0.12, WHITE);
    const n = Math.floor(f.length / 1.9);
    for (let k = 0; k < n; k++) arched(f, (f.length * (k + 0.5)) / n, 0.95, y + 4.5, y + 6.2, GREEN);
    const m = Math.floor(f.length / 3.4);
    for (let k = 0; k < m; k++) arched(f, (f.length * (k + 0.5)) / m, 1.5, y + 0.6, y + 2.9, GLASS);
  });
}

function draw(block: Block, site: Site): boolean {
  const id = block.owner.id.slice(0, 8);
  if (id === TEMPLE) temple(block, site);
  else if (id === CHURCH) church(block, site);
  else if (id === WING) wing(block, site);
  else if (PORCHES.includes(id)) lowPorch(block, site);
  else return false;
  return true;
}

export default {
  draw,
  corrections: {
    [TEMPLE!]: { height: 6, look: { kind: 'block', wall: 'plain', roof: 'flat', street: null, colour: '#8b98a5' } },
    [SHRINE!]: { height: 5, look: { kind: 'block', wall: 'punched', roof: 'flat', street: null, colour: '#dfe3e0' } },
    [CHURCH!]: { height: 11, look: { kind: 'block', wall: 'plain', roof: 'flat', street: null, colour: '#efdcd8' } },
    [WING!]: { height: 8, look: { kind: 'block', wall: 'plain', roof: 'flat', street: null, colour: '#efdcd8' } },
    ...Object.fromEntries(PORCHES.map((id) => [id, { height: 4.8, look: { kind: 'block', wall: 'plain', roof: 'flat', street: null, colour: '#efdcd8' } }])),
  },
} satisfies Landmark;
