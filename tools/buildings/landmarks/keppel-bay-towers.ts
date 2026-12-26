/**
 * Six glass towers by Keppel Bay that lean and curve to a point like sails, joined in pairs
 * by gardens in the air. Checked against photos from the sea and from Mount Faber. Guessed:
 * which way each one leans, and the bridges' width.
 */
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import { centroid, inset, orient, tidy, type P, type Ring } from '../shape.ts';
import { lobby } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { LEAVES, ball, mix, paint, resample, steps } from './kit.ts';

const TILE = '99_108';
const GLASS = paint('#7f8f98', 'spandrel', 'aluminium', 61);
const SLAB = paint('#c9cecf');
const FRAME = paint('#b7bdbf', 'plain', 'floodlit');
const TERRACE = paint('#a9a69c', 'roof');

interface Sail { id: string; top: number; /** The way its point leans, in degrees clockwise from east on the map. */ lean: number }
const SAILS: Sail[] = [
  { id: 'aaad1433', top: 176, lean: 118 }, { id: 'deec2e9d', top: 104, lean: -40 },
  { id: '2e5673b8', top: 178, lean: 62 }, { id: '055eceb6', top: 98, lean: 200 },
  { id: '0e45ed24', top: 172, lean: 115 }, { id: 'ac13812d', top: 116, lean: 250 },
];
/** Where the glass ends and the open crown begins. */
const CROWN = 0.8;

function tower(site: Site, { id, top, lean }: Sail): void {
  const { mesh, details } = site;
  const outline = tidy(site.city.outline(TILE, id), 1.5);
  const y = lobby(site, outline, { height: 8, back: 1.6, stone: '#c3bba9', doors: 1, square: true });
  const ring = resample(outline, 28);
  const [cx, cz] = centroid(ring);
  const a = (lean / 180) * Math.PI;
  const [ux, uz] = [Math.cos(a), Math.sin(a)];
  const reach = Math.max(...ring.map(([x, z]) => (x - cx) * ux + (z - cz) * uz));
  const H = top - 8;
  /** The outline at a share of the full height: it bows out, then closes on its leading edge. */
  const at = ([x, z]: P, t: number, out = 0): V3 => {
    const u = (x - cx) * ux + (z - cz) * uz;
    const v = -(x - cx) * uz + (z - cz) * ux;
    const k = t < 0.45 ? 0 : ((t - 0.45) / 0.55) ** 1.7;
    const tip = reach * 0.82;
    const bow = Math.sin(t * Math.PI) * 4.6 - t * t * 2;
    const nu = mix(u, tip, k) + bow;
    const nv = v * (1 - 0.62 * k);
    const l = Math.hypot(u, v) || 1;
    const [p, q] = [nu + (u / l) * out, nv + (v / l) * out];
    return [cx + p * ux - q * uz, y + H * t, cz + p * uz + q * ux];
  };
  const levels = Math.round((H * CROWN) / 7);
  const n = ring.length;
  const cells = (i: number): number => Math.max(1, Math.round(Math.hypot(ring[(i + 1) % n]![0] - ring[i]![0], ring[(i + 1) % n]![1] - ring[i]![1]) / 1.5));
  for (let r = 0; r < levels; r++) {
    const [t0, t1] = [(r / levels) * CROWN, ((r + 1) / levels) * CROWN];
    let u = 0;
    for (let i = 0; i < n; i++) {
      const [p, q] = [ring[i]!, ring[(i + 1) % n]!];
      const wide = cells(i) / 4;
      mesh.quad(at(p, t0), at(q, t0), at(q, t1), at(p, t1), GLASS, [u, r, u + wide, r + 1]);
      u = (u + wide) % 1;
    }
    // Two thin floors to each step, and a stronger one every third.
    for (const [t, tall, out] of [[t1, 0.45, 0.35], [(t0 + t1) / 2, 0.3, 0.25]] as const) {
      const into = t === t1 && r % 3 === 2 ? mesh : details;
      const loop = [...ring, ring[0]!];
      into.sheet([[0, 0], [out, 0], [out, tall], [0, tall]].map(([o, h]) => loop.map((p): V3 => { const c = at(p, t, o); return [c[0], c[1] + h!, c[2]]; })), SLAB);
    }
  }
  // Upright ribs from the ground to the tip, carried on past the glass as an open frame.
  const rows = steps(levels).map((s) => s * CROWN);
  for (let i = 0; i < n; i += 2) {
    (i % 4 ? details : mesh).tube(rows.filter((_, r) => r % 2 === 0 || r === levels).map((t) => at(ring[i]!, t, 0.15)), 0.2, 4, SLAB);
    mesh.tube(steps(4).map((s) => at(ring[i]!, mix(CROWN, 0.985, s), 0.1)), 0.24, 4, FRAME);
  }
  for (const s of [0, 0.22, 0.44, 0.66, 0.86, 1]) mesh.tube([...ring.filter((_, i) => i % 2 === 0), ring[0]!].map((p) => at(p, mix(CROWN, 0.985, s), 0.1)), 0.2, 4, FRAME);
  // The roof garden inside the crown.
  const roofRing = orient(ring.map((p): P => { const c = at(p, CROWN); return [c[0], c[2]]; }));
  mesh.floor(roofRing, y + H * CROWN, TERRACE);
  const core = inset(roofRing, 3);
  mesh.prism(core, y + H * CROWN, y + H * (CROWN + 0.05), GLASS, TERRACE);
  resample(inset(roofRing, 1.5), 9).forEach(([x, z], i) => ball(details, [x, y + H * CROWN + 0.9, z], [1.3, 1, 1.3], LEAVES, i, 7));
}

/** The gardens in the air between two towers, seen as short glazed bridges with trees. */
function bridges(site: Site): void {
  const { mesh, details } = site;
  const y = site.city.groundAt(100 - site.dx, 200 - site.dz);
  for (const id of ['0e8c756c', '9bf4e1e9', 'ebf098c7']) {
    const ring: Ring = inset(tidy(site.city.outline(TILE, id, 0), 1), -0.8);
    for (const h of [25.5, 50, 74.5]) {
      mesh.prism(ring, y + h, y + h + 1.2, SLAB, TERRACE, true);
      mesh.walls(ring, y + h + 1.2, y + h + 2.4, paint('#8fa0a5', 'sheer', 'aluminium', 9));
      resample(inset(ring, 2.6), 6).forEach(([x, z], i) => {
        mesh.turned(x, z, [[0.14, y + h + 1.2], [0.1, y + h + 4]], 5, paint('#75614a'));
        ball(i % 2 ? details : mesh, [x, y + h + 4.6, z], [1.9, 1.5, 1.9], LEAVES as Paint, i, 7);
      });
    }
  }

}

const why = 'Modelled by hand in keppel-bay-towers.ts';
export default {
  models: [...SAILS.map((s) => ({ name: `Keppel Bay sail ${s.id}`, tile: TILE, build: (site: Site) => tower(site, s) })), { name: 'Keppel Bay gardens in the air', tile: TILE, build: bridges }],
  corrections: Object.fromEntries([...SAILS.map((s) => s.id), '0e8c756c', '9bf4e1e9', 'ebf098c7'].map((id) => [id, { hide: true, why }])),
} satisfies Landmark;
