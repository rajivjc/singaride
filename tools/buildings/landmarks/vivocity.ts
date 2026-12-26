/**
 * The large mall at HarbourFront, known for its white sculpted waves: a curved pod over the
 * way in from the station, swept white decks along the water and a park with a pool on its
 * roof. Checked against photos of the plaza, the roof and the promenade. Guessed: the heights,
 * the front to Telok Blangah Road, and the order of the shops. Shop names are left out.
 */
import { lettering } from '../../hdb/kit.ts';
import { dice } from '../../shopfronts/kit.ts';
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import { contains, inset, orient, tidy, type P, type Ring } from '../shape.ts';
import { lowest, roof, sides, spot, type Side } from './downtown-kit.ts';
import type { Landmark } from './index.ts';
import { LEAVES, ball, mix, paint, steps } from './kit.ts';
import { patch, streetBy } from './marina-kit.ts';
import { curve, driveways, on, run, withDrives, type Curve } from './orchard-kit.ts';
import { CREAM, DECK, PAVING, bush, canopy, fronts, hang, oval, palm, posts, railing, shops, sweep, type Part } from './sentosa-kit.ts';

const TILE = '104_107';
const ID = 'aa383e5e';
const DRUM = '6b2554d3';

const SHELL = paint('#dcdad2');
/** The shells along the road, whiter than the ones by the water. */
const WHITE = paint('#e9e9e6');
/** The open floors of the car park behind them, too dark to see into. */
const DARK = paint('#2b2f31');
const PANELS = paint('#d2cdc1', 'tiles', 'white', 4);
const BLOCK = paint('#c9bda6', 'tiles', 'white', 9);
const GREY = paint('#6e6661', 'brick', 'white', 11);
const MESH = paint('#34383a', 'louvred', 'aluminium', 5);
const GLASS = paint('#4c5f63', 'curtain', 'aluminium', 21);
const GREEN = paint('#7fa844');
const COLUMN = paint('#d8d8d2');
const POOL = paint('#5f9aa3', 'sheer', 'aluminium', 3);
const LAMPS = paint('#f2e3bd', 'plain', 'floodlit');

/** How high each part of the map's outline stands, by its number. The roof park is part 11. */
const TOPS: Record<number, number> = { 0: 5.6, 1: 24, 2: 10.5, 3: 5.6, 4: 5.6, 5: 17.5, 6: 17.5, 7: 11, 8: 20, 9: 17.5, 10: 17.5, 11: 11, 12: 22, 13: 26 };
const ROOMS = ['cloth', 'gallery', 'jewels', 'lounge', 'cloth', 'lobby'] as const;

/**
 * How far the front to the road stands back from the map's outline there. Photos show a path,
 * a hedge with palms and a strip of grass between the shells and the kerb.
 */
const back = (x: number): number => 5.5 * Math.min(1, Math.max(0, (x - 108) / 16), Math.max(0, (281 - x) / 20));

const all = (site: Site): Map<number, Part> => new Map(Object.entries(TOPS).map(([k, top]) => {
  const ring = tidy(site.city.outline(TILE, ID, Number(k)), 0.25);
  return [Number(k), { ring: Number(k) === 13 ? ring.map(([x, z]): P => (z < 105 ? [x, z + back(x)] : [x, z])) : ring, top }];
}));

/**
 * The dark box with the department store and the cinema in it. It fills the corner between the
 * plaza and Harbourfront Walk, where the map has only the outline of the whole mall.
 */
const BOX: Ring = orient([
  [-5.3, 147.2], [73, 141.5], [96.8, 140], [97.8, 143.5], [100.7, 158], [108.8, 167.5], [117.5, 171], [136, 170], [149, 170], [159, 174], [164, 183],
  [163, 244], [40, 244], [36, 214], [22, 216.5], [17.5, 221], [15, 231], [17, 239], [22.5, 247], [25.5, 253], [25, 258], [1.4, 262], [-1.5, 208], [-2.7, 179],
]);
const BOX_TOP = 19.5;
/** The low end of it towards the water, where the ramps of the car park turn. */
const END: Ring = orient([[1.4, 262], [25, 258], [22, 265], [14, 272], [3, 280], [-6, 282.5], [-6, 271], [-3, 269]]);
/** The glass porch between the box and the white pod. */
const PORCH: Ring = orient([[73.5, 127], [96.8, 125.5], [96.8, 141], [73.5, 142]]);
/** The passage of shops between the halves of the mall and the lorry yard at its east end, all indoors. It reaches a little into its neighbours. */
const MIDDLE: Ring = orient(([
  [26776, 27480], [26787, 27476], [26795, 27462], [26798, 27449], [26803, 27443], [26840, 27445], [26848, 27441], [26855, 27434], [26872, 27429], [26900, 27430], [26910, 27434],
  [26911.1, 27422], [26911.3, 27400], [26911.2, 27372], [26886, 27371], [26868, 27384], [26850, 27402], [26842, 27418], [26834, 27426], [26826, 27428], [26800, 27426], [26791, 27430], [26785, 27436], [26782, 27455], [26776, 27457],
] as const).map(([e, n]): P => [e - 26624, 27648 - n]));
const BESIDE: Part[] = [{ ring: MIDDLE, top: 10.6 }, { ring: inset(BOX, -0.8), top: BOX_TOP }, { ring: inset(END, -0.8), top: 11 }, { ring: PORCH, top: 13 }];
const SKIN = paint('#625a57');
const RIPPLE = paint('#403a39');

/** White bands that bulge out over the windows below. `y` is where the ceiling meets the wall. */
const lip = (y: number, tall: number, out: number): P[] => [[0, y - 0.1], [out * 0.7, y], [out, y + tall * 0.3], [out * 0.92, y + tall * 0.72], [out * 0.55, y + tall], [-0.3, y + tall + 0.05], [-0.7, y + tall - 0.1]];

function waterfront(site: Site): void {
  const { mesh, details } = site;
  const parts = all(site);
  // The dark box draws its own walls, so the lower floors leave that corner out.
  const list = [...parts.values(), ...BESIDE];
  const y = lowest(site, parts.get(11)!.ring);
  const roll = dice('vivo');

  for (const [k, part] of parts) {
    if ([8, 12, 13].includes(k)) continue;
    const { ring } = part;
    const top = y + part.top;
    const low = part.top < 6;
    if (k !== 11) mesh.floor(ring, top, low || k === 2 ? DECK : PAVING);
    fronts(list, part, 0).forEach((f, i) => {
      const line = curve(f.line, 4.2, f.closed ? 0 : 2);
      if (line.length < 1.5) {
        hang(mesh, line, 0, y + f.foot - (f.foot ? 0 : 0.3), top, SHELL);
        return;
      }
      const key = `vivo/${k}/${i}`;
      const n = line.points.length - 1;
      let from = y + f.foot;
      if (f.foot === 0) {
        shops(site, line.points, y, y + 4.8, key, { rooms: ROOMS, bay: 6.5, names: true });
        hang(mesh, line, 0, y + 4.7, y + 5.4, SHELL);
        sweep(mesh, line, lip(y + 4.8, 1.5, low ? 2.2 : 1.5), SHELL);
        if (line.length > 9) posts(site, line, low ? 1.7 : 1.1, 8, 0.36, y, y + 4.95, COLUMN);
        for (const u of steps(Math.max(1, Math.round(line.length / 3.2)))) {
          const [x, z] = on(line, u, 0.75);
          details.turned(x, z, [[0.01, y + 4.86], [0.16, y + 4.84]], 8, LAMPS);
        }
        from = y + 5.4;
      }
      if (low) {
        railing(site, line, 1.1, top + 0.6);
        return;
      }
      if (k === 11) {
        // Panels with a slit of windows, and planting along the edge of the park.
        hang(mesh, line, 0, from, top, PANELS);
        hang(mesh, line, 0.03, from + 1.4, Math.min(top - 1.4, from + 3.2), GLASS);
        sweep(mesh, line, lip(top - 0.6, 1.5, 0.9), SHELL);
        for (let u = 0.5 / n; u < 1; u += 2.4 / line.length) {
          const [x, z] = on(line, u, -1.9);
          if (roll(Math.round(u * 997) + k) > 0.3) ball(details, [x, top + 0.6, z], [1.25, 0.75, 1.1], LEAVES, u * 9, 6);
        }
        return;
      }
      hang(mesh, line, 0, from, top - 1.6, GLASS);
      if (k === 1) {
        roof(mesh, ring, top, SHELL, { parapet: 0.6, plant: 0 });
        hang(mesh, line, 0.02, top - 1.7, top, SHELL);
        return;
      }
      // The deck one floor up, and then the roof, which swoops up and down along the water.
      if (top - from > 9) {
        sweep(mesh, line, lip(y + 10.6, 1.4, 1.7), SHELL);
        railing(site, line, 1.25, y + 11.7);
      }
      const wave = (u: number): number => Math.sin(u * Math.PI * Math.max(1, Math.round(line.length / 26)) + k) * 0.7 * Math.min(1, u * 8, (1 - u) * 8);
      mesh.sheet(lip(top - 1.9, 2.3, 2.8).map(([o, h]) => steps(n).map((u): V3 => {
        const [x, z] = on(line, u, o + (o > 0 ? wave(u) * 0.8 : 0));
        return [x, h + (o > 0 ? wave(u) : 0), z];
      })), SHELL, [line.length / 4, 1]);
      hang(mesh, line, 0, top - 1.8, top + 0.45, SHELL);
      if (f.foot === 0 && line.length > 14) posts(site, line, 1.9, 13, 0.42, y + 5.8, top - 1.3, COLUMN);
    });
    // Round skylights in the white roofs, and terraces with parasols on the low ones.
    if (k === 5 || k === 6 || k === 9 || k === 10 || k === 4 || k === 0 || k === 3) {
      const xs = ring.map((p) => p[0]);
      const zs = ring.map((p) => p[1]);
      const [ax, bx, az, bz] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
      const gap = low ? 4.6 : 11;
      for (let x = ax + gap * 0.6; x < bx; x += gap) {
        for (let z = az + gap * 0.5; z < bz; z += gap) {
          const at: P = [x + roll(x + z) * 1.2, z + roll(x * 3 + z) * 1.2];
          const room = low ? 1.7 : 4;
          if (![0, 1, 2, 3, 4, 5].every((a) => contains(ring, at[0] + Math.cos(a * 1.047) * room, at[1] + Math.sin(a * 1.047) * room))) continue;
          if (low) {
            details.turned(at[0], at[1], [[0.045, top], [0.045, top + 2.3]], 5, COLUMN);
            details.turned(at[0], at[1], [[1.65, top + 2.15], [0, top + 2.85]], 8, roll(x * 7 + z) > 0.4 ? CREAM : GREEN);
            details.turned(at[0] + 0.05, at[1], [[0.5, top + 0.72], [0.5, top + 0.76], [0, top + 0.76]], 8, DECK);
          } else {
            mesh.turned(...at, [[2.9, top], [2.9, top + 0.8], [2.5, top + 0.9]], 12, SHELL);
            mesh.floor(oval(...at, 2.5, 2.5, 0, 12), top + 0.82, GLASS);
          }
        }
      }
    }
  }

  park(site, parts.get(11)!.ring, y + 11);

  // Discs of bright green over the tables on the promenade.
  for (const [x, z, r] of [[196, 351, 3.4], [203, 352, 2.7], [209, 350.4, 3.1], [150, 349, 2.8], [156, 350.2, 3.3]] as const) {
    canopy(site, oval(x, z, r, r * 0.85), y + 3.5 + (Math.round(x) % 3) * 0.25, 0.16, GREEN, [[x - r * 0.5, z], [x + r * 0.5, z + 0.3]], y);
  }
}

/** Timber decks, a wide shallow pool with sculptures, lawns, palms and a playground. */
function park(site: Site, ring: Ring, y: number): void {
  const { mesh, details } = site;
  const pool = oval(104, 262, 27, 13, 0.12, 32);
  const lawn = oval(178, 262, 20, 15, -0.3, 24);
  const play = oval(196, 233, 12, 9, 0.5, 20);
  const small = oval(44, 262, 11, 13, 0, 20);
  mesh.floor(ring, y, PAVING, [pool, lawn, play, small].map((r) => [...r].reverse()));
  mesh.floor(pool, y - 0.08, POOL);
  mesh.floor(lawn, y + 0.02, paint('#6f8a4c', 'planting', 'moss'));
  mesh.floor(small, y + 0.02, paint('#6f8a4c', 'planting', 'moss'));
  mesh.floor(play, y + 0.02, paint('#6fa08a'));
  // The pool's rim leans outwards, and a timber deck crosses it.
  const edge = curve([...pool, pool[0]!], 2, 0);
  sweep(mesh, edge, [[0.9, y], [0.75, y + 0.35], [0, y + 0.3], [-0.1, y - 0.1]], paint('#b9b5aa', 'granite'));
  mesh.box(104, 262, 0.12, 1, 25, 3.2, y - 0.1, y + 0.16, DECK);
  const roll = dice('vivo/park');
  // Bright figures standing on plinths in the water.
  for (const [x, z, colour] of [[88, 258, '#b8402f'], [96, 268, '#d0a03a'], [117, 257, '#2f5f56'], [124, 264, '#b8402f']] as const) {
    mesh.box(x, z, 1, 0, 1.6, 1.6, y - 0.1, y + 1.1, CREAM);
    ball(mesh, [x, y + 1.9, z], [0.8, 0.95, 0.7], paint(colour), 0.4, 8);
    ball(mesh, [x + 0.3, y + 3, z], [0.45, 0.5, 0.42], paint(colour), 0, 6);
  }
  for (const [x, z] of [[78, 250], [84, 245], [120, 245], [128, 249], [134, 270], [80, 276], [94, 280], [116, 279], [160, 246], [164, 281], [196, 272], [58, 250], [34, 252], [46, 280]] as const) palm(site, x, z, y, 6.5 + roll(x) * 2.5, x);
  for (const [x, z] of [[168, 256], [180, 270], [188, 255], [40, 258], [48, 268], [205, 246], [170, 230], [178, 226], [145, 285], [152, 278]] as const) bush(mesh, x, z, y, 2.6 + roll(z) * 1.2, x);
  // A climbing arch, a slide and springy green animals.
  const arch = Array.from({ length: 13 }, (_, i): V3 => { const a = (i / 12) * Math.PI; return [194 + Math.cos(a) * 4.4, y + Math.sin(a) * 3.4, 232]; });
  details.tube(arch, 0.24, 7, paint('#4fa394'));
  details.tube(arch.slice(3, 10).map(([x, h, z]): V3 => [x, h - 0.55, z + 0.05]), 0.16, 6, paint('#d5813a'));
  for (const [x, z] of [[200, 238], [188, 237], [203, 229]] as const) ball(details, [x, y + 1.1, z], [0.9, 0.7, 0.45], paint('#3f9a5c'), x, 8);
  // White trellised walk along the south side.
  for (let i = 0; i < 16; i++) details.box(64 + i * 2.6, 292 - Math.sin(i / 5) * 4, 0.1, 1, 6, 0.12, y + 3.1, y + 3.3, SHELL, SHELL, true);
}

/** Long ripples on dark panels: every second line swings the other way, so that they close into leaves. */
function ripples({ details }: Site, s: Side, y0: number, y1: number): void {
  const n = Math.max(2, Math.round(s.length / 0.95));
  const rows = Math.floor((y1 - y0) / 0.78);
  for (let r = 0; r < rows; r++) {
    const h = y0 + ((r + 0.5) * (y1 - y0)) / rows;
    const at = (i: number, up: number): V3 => {
      const [x, z] = spot(s, (s.length * i) / n, 0.04);
      return [x, h + Math.sin(i * 1.42 + r * 0.5 + (r % 2) * Math.PI) * 0.29 + up, z];
    };
    for (let i = 0; i < n; i++) details.quad(at(i, -0.045), at(i + 1, -0.045), at(i + 1, 0.045), at(i, 0.045), RIPPLE, [0, 0, 0.1, 0.1]);
  }
}

/** The dark box: shops under it on the plaza, plain walls with louvres along Harbourfront Walk. */
function store(site: Site): void {
  const { mesh } = site;
  const parts = all(site);
  const y = lowest(site, parts.get(11)!.ring);
  const box: Part = { ring: BOX, top: BOX_TOP };
  const list = [...parts.values(), box, { ring: END, top: 11 }, { ring: PORCH, top: 13 }];
  const top = y + BOX_TOP;
  const drives = driveways(site, BOX, y);
  roof(mesh, BOX, top - 1, SKIN, { parapet: 1, plant: 0 });
  // Cooling plant on the roof, seen only from the flyover.
  for (const [x, z, long, deep] of [[60, 175, 40, 14], [110, 210, 30, 18], [40, 205, 16, 9]] as const) mesh.box(x, z, 1, 0, long, deep, top - 1, top + 2, paint('#a5a8a6', 'metal'), PAVING);
  const under = y + 5.8;
  for (const f of fronts(list, box, 0)) {
    for (const s of sides(f.line).slice(0, -1)) {
      const north = s.n[1] < -0.9 && s.a[1] < 150;
      const west = s.n[0] < -0.9 && s.a[0] < 3;
      if (f.foot > 0 || (!north && !west)) {
        mesh.wall(s.a, s.b, y + Math.max(0, f.foot - 0.4), top, SKIN);
        continue;
      }
      mesh.wall(s.a, s.b, under, top - 1, SKIN);
      ripples(site, s, under + 0.2, top - 0.2);
      if (north) plaza(site, s, y, under);
      else withDrives(site, s, y, under, drives, SKIN, (c) => foot(site, c, y, under));
    }
  }
  // The low end of the building behind the ramps.
  const end: Part = { ring: END, top: 11 };
  mesh.floor(END, y + 11, PAVING);
  for (const f of fronts(list, end, 0)) for (const s of sides(f.line).slice(0, -1)) {
    if (f.foot > 0) mesh.wall(s.a, s.b, y + f.foot, y + 11, PANELS);
    else withDrives(site, s, y, y + 11, driveways(site, END, y), PANELS, (c) => { foot(site, c, y, under); mesh.wall(c.a, c.b, under, y + 11, PANELS); });
  }
  // The corner where it meets the lower floors by the water.
  mesh.wall([-5.6, 282.4], [-7.6, 282.2], y - 0.3, y + 11, PANELS);
  // The glass porch beside the pod.
  mesh.floor(PORCH, y + 13, PAVING);
  for (const f of fronts(list, { ring: PORCH, top: 13 }, 0)) {
    if (f.foot > 0) continue;
    shops(site, f.line, y, y + 4.8, 'vivo/porch', { rooms: ['lobby', 'gallery'], bay: 6 });
    for (const s of sides(f.line).slice(0, -1)) {
      mesh.wall(s.a, s.b, y + 4.8, y + 13, paint('#6f9a94', 'curtain', 'aluminium', 21));
      mesh.box(...spot(s, s.length / 2, 0.6), ...s.t, s.length, 1.4, y + 4.7, y + 5.3, SHELL, SHELL, true);
      mesh.box(...spot(s, s.length / 2, 0.2), ...s.t, s.length, 0.6, y + 12.6, y + 13.5, SHELL, SHELL, true);
    }
  }
}

/** White walls on a dark foot, with wide louvres between white piers. */
function foot({ mesh, details }: Site, s: Side, y: number, top: number): void {
  const n = Math.max(1, Math.round(s.length / 8.6));
  mesh.wall(s.a, s.b, y - 0.3, y + 1.4, paint('#3f4347'));
  mesh.wall(s.a, s.b, y + 1.4, top, WHITE);
  if (s.length < 5) return;
  for (let i = 0; i < n; i++) {
    const [a, b] = [(s.length * i) / n + 0.6, (s.length * (i + 1)) / n - 0.6];
    patch(mesh, s, a, b, y + 1, top - 0.05, 0.05, paint('#4a4745'));
    for (let h = y + 1.15; h < top - 0.3; h += 0.34) patch(details, s, a, b, h, h + 0.17, 0.08, paint('#a49c94', 'metal'));
  }
}

/** Shops that stand back under the box, white columns in front of them, and boards on the wall above. */
function plaza(site: Site, s: Side, y: number, under: number): void {
  const { mesh, details } = site;
  const back = 3.8;
  // The wall runs from the pod in the east to the road in the west, where the porch stays open.
  const open = s.length > 40 ? 9 : 0;
  const line: P[] = [spot(s, 0, -back), spot(s, s.length - open, -back)];
  shops(site, line, y, y + 4.6, `vivo/store/${Math.round(s.a[0])}`, { rooms: ['cloth', 'gallery', 'jewels'], bay: 7, names: true, stone: '#4c4a49' });
  mesh.wall(line[0]!, line[1]!, y + 4.6, under, SHELL);
  // The end by the glass porch.
  mesh.wall(spot(s, -0.4, 0.4), spot(s, -0.4, -back - 0.4), y - 0.3, under, SHELL);
  mesh.wall(spot(s, 0.1, -back - 0.4), spot(s, 0.1, 0.4), y - 0.3, under, SHELL);
  if (open) {
    const [a, b, c] = [line[1]!, spot(s, s.length - open, -back - 7), spot(s, s.length - 0.4, -back - 7)];
    mesh.wall(a, b, y - 0.3, under, SHELL);
    mesh.wall(b, c, y - 0.3, under, SHELL);
    patch(mesh, sides([b, c])[0]!, 2.2, 6.4, y, y + 3.2, 0.05, GLASS);
    mesh.floor(orient([spot(s, s.length - open, -back), spot(s, s.length, -back), spot(s, s.length, -back - 7.4), spot(s, s.length - open, -back - 7.4)]), under, SHELL, [], true);
  }
  mesh.floor(orient([s.a, s.b, spot(s, s.length, -back), spot(s, 0, -back)]), under, SHELL, [], true);
  for (let d = s.length - 1.1; d > 0; d -= 9.5) {
    const at = spot(s, d, -1);
    if (!streetBy(site, at, 0.9)) mesh.turned(...at, [[0.5, y - 0.2], [0.5, under]], 14, WHITE);
  }
  if (s.length < 40) return;
  // From the road to the pod: a golden panel, two pictures, and the names.
  const board = (from: number, wide: number, low: number, high: number, p: ReturnType<typeof paint>): void => {
    const at = spot(s, s.length - from - wide / 2, 0.16);
    mesh.box(...at, ...s.t, wide, 0.24, y + low, y + high, p, p, true);
  };
  board(9, 7.4, 8, 17.4, paint('#c79f2b'));
  board(23, 6.6, 8, 17, paint('#dfe0dc'));
  patch(details, s, s.length - 28.9, s.length - 23.7, y + 8.6, y + 16.4, 0.31, paint('#ffffff', 'posters'));
  board(36, 5.4, 8.6, 16.4, paint('#4d9db8'));
  patch(details, s, s.length - 40.9, s.length - 36.5, y + 9.2, y + 15.8, 0.31, paint('#ffffff', 'more-posters'));
  const words = paint('#26282a', 'plain', 'white');
  for (const [name, from, h, size] of [['FASHION', 50, 14.2, 1.5], ['CINEMA', 50.4, 11.4, 1.3], ['LIBRARY', 63, 12.6, 1.2]] as const) {
    const wide = name.length * size * 0.85 + 1;
    const [x, z] = spot(s, s.length - from - wide / 2, 0.2);
    mesh.box(x, z, ...s.t, wide, 0.3, y + h - 0.35, y + h + size + 0.35, words);
    const [fx, fz] = spot(s, s.length - from - wide / 2, 0.37);
    lettering(details, name, fx, fz, { nx: s.n[0], nz: s.n[1] }, y + h, size, words, s.length);
  }
}

/** The white pod over the way in from the plaza, a hollow shell with a glass end. */
function pod(site: Site, c: Curve, y: number): void {
  const { mesh, details } = site;
  const shell: P[] = [[-0.4, 9.2], [1.6, 9], [3.2, 9.7], [4.3, 11.5], [4.5, 14], [3.9, 16.8], [2.4, 19.2], [0, 20.9], [-3.5, 21.9], [-8, 22.2]];
  const n = c.points.length - 1;
  mesh.sheet(shell.map(([o, h]) => steps(n).map((u): V3 => { const [x, z] = on(c, u, o); return [x, y + h, z]; })), SHELL, [c.length / 4, 3]);
  // Seams between its panels.
  const seam = paint('#b9b6ad');
  for (let i = 0; i <= n; i += 2) details.tube(shell.map(([o, h]): V3 => { const [x, z] = on(c, i / n, o + 0.02); return [x, y + h, z]; }), 0.025, 3, seam);
  for (const [o, h] of shell.slice(1, 8)) details.tube(steps(n).map((u): V3 => { const [x, z] = on(c, u, o + 0.02); return [x, y + h, z]; }), 0.02, 3, seam);
  for (const u of [0, 1]) {
    const lip = shell.map(([o, h]): V3 => { const [x, z] = on(c, u, o); return [x, y + h, z]; });
    mesh.tube(lip, 0.32, 6, SHELL);
    // The end, glazed a little way inside.
    const at = (o: number, h: number): V3 => { const [x, z] = on(c, u ? 0.985 : 0.015, o); return [x, y + h, z]; };
    const first = mesh.vertex(at(-4, 14), [0.1, 0.2], GLASS);
    const rim = shell.map(([o, h], i) => mesh.vertex(at(o, h), [i / 5, i / 8], GLASS));
    for (let i = 0; i + 1 < rim.length; i++) u ? mesh.triangle(first, rim[i]!, rim[i + 1]!) : mesh.triangle(first, rim[i + 1]!, rim[i]!);
  }
  const face = sides([on(c, 0.35), on(c, 0.65)])[0]!;
  const [x, z] = on(c, 0.5, 4.7);
  const blue = paint('#dcdad2', 'plain', 'charcoal');
  lettering(mesh, 'WATERFRONT', x, z, { nx: face.n[0], nz: face.n[1] }, y + 12.6, 2.4, blue, 24);
}

/** The front to Telok Blangah Road and the plaza: the taller half of the building. */
function inland(site: Site): void {
  const { mesh } = site;
  const parts = all(site);
  const list = [...parts.values(), ...BESIDE];
  const y = lowest(site, parts.get(13)!.ring);
  const roll = dice('vivo/inland');

  for (const k of [8, 12, 13]) {
    const part = parts.get(k)!;
    const drives = driveways(site, part.ring, y);
    const top = y + part.top;
    roof(mesh, part.ring, top, k === 13 ? paint('#7d8284', 'metal') : BLOCK, { parapet: 1.2, plant: 3.4, shrink: 9 });
    fronts(list, part, 0).forEach((f, i) => {
      const line = curve(f.line, 2.5, f.closed ? 0 : 1);
      if (line.length < 1.5) {
        hang(mesh, line, 0, y + f.foot - (f.foot ? 0 : 0.3), top, BLOCK);
        return;
      }
      const key = `vivo/in/${k}/${i}`;
      const east = Math.min(...f.line.map(([x]) => x)) > 225;
      if ((k === 13 || k === 12 || east) && f.foot === 0) {
        sides(line.points).slice(0, -1).forEach((s) => withDrives(site, s, y, y + 5.4, drives, DARK, (c) => mesh.wall(c.a, c.b, y - 0.3, y + 5.4, DARK)));
        hang(mesh, line, 0, y + 5.4, top, DARK);
        return;
      }
      if (f.foot > 0) {
        hang(mesh, line, 0, y + f.foot - 0.5, top, k === 13 ? DARK : PANELS);
        return;
      }
      shops(site, line.points, y, y + 4.6, key, { rooms: ROOMS, bay: 7, drives, names: true });
      const mid = Math.min(top - 1, y + 9.4);
      hang(mesh, line, 0, y + 4.6, mid, GLASS);
      hang(mesh, line, 0, mid, top, PANELS);
      // Car park floors behind long louvres.
      if (k !== 8) for (let h = mid + 1.2; h + 2 < top; h += 3.4) hang(mesh, line, 0.06, h, h + 1.7, MESH);
      sweep(mesh, line, lip(y + 4.6, 1.3, 1.6), SHELL);
    });
  }

  wave(site, curve(run(parts.get(13)!.ring, [273, 118], [106, 125]), 2, 3), y, roll, 23.6);
  shelter(site, y);
  const ring = parts.get(8)!.ring;
  pod(site, curve(run(ring, [97.4, 126], [108.6, 167.5]), 2.4, 2), y);
}

/** The bus stop at the kerb: a white slab with crooked skylights over a white wall with cut-outs like stars, and a thin roof over the way to the plaza. */
function shelter(site: Site, y: number): void {
  const { mesh, details } = site;
  const [a, b]: [P, P] = [[168, 85.4], [146, 88.9]];
  const s = sides([a, b])[0]!;
  const roll = dice('vivo/bus');
  const [low, high] = [y + 3.75, y + 4];
  const slab = orient([spot(s, 0, 0.6), spot(s, s.length, 0.6), spot(s, s.length, -4.2), spot(s, 0, -4.2)]);
  const holes = Array.from({ length: 6 }, (_, i): Ring => {
    const [u, v] = [2 + i * 3.5, -0.9 - (i % 2) * 1.3];
    return orient([spot(s, u, v), spot(s, u + 1.3 + roll(i) * 0.5, v + 0.25), spot(s, u + 1.8, v - 0.6 - roll(i + 9) * 0.3), spot(s, u + 0.3, v - 0.7)]);
  });
  const cut = holes.map((h) => [...h].reverse());
  mesh.floor(slab, high, WHITE, cut);
  mesh.floor(slab, low, WHITE, cut, true);
  mesh.walls(slab, low, high, WHITE);
  for (const h of holes) mesh.walls([...h].reverse(), low, high, WHITE);
  const wall: [P, P] = [spot(s, 0.6, -3.6), spot(s, s.length - 1.2, -3.6)];
  const w = sides(wall)[0]!;
  mesh.box((wall[0][0] + wall[1][0]) / 2, (wall[0][1] + wall[1][1]) / 2, w.t[0], w.t[1], w.length, 0.16, y - 0.2, low, WHITE);
  // The cut-outs show the hedge behind.
  const green = paint('#39482f', 'planting', 'moss');
  for (let i = 0; i < 9; i++) {
    const [u, h, size] = [1.4 + i * ((w.length - 2.8) / 8), y + (i % 3 ? 1 + roll(i) * 0.6 : 2.4), 0.35 + roll(i + 20) * 0.45];
    const turn = roll(i + 30) * 2;
    for (const face of [1, -1]) {
      const p = (k: number): V3 => {
        const r = size * (k % 2 ? 0.42 : 1 + (roll(i * 9 + k) - 0.5) * 0.5);
        const [x, z] = spot(w, u + Math.cos(turn + (k * Math.PI) / 5) * r, face * 0.09);
        return [x, h + Math.sin(turn + (k * Math.PI) / 5) * r, z];
      };
      const [cx, cz] = spot(w, u, face * 0.09);
      const middle = details.vertex([cx, h, cz], [0.5, 0.5], green);
      const rim = Array.from({ length: 10 }, (_, k) => details.vertex(p(k), [k / 5, k / 5], green));
      rim.forEach((v, k) => { const next = rim[(k + 1) % 10]!; face > 0 ? details.triangle(middle, v, next) : details.triangle(middle, next, v); });
    }
  }
  const post = (p: P, top: number): void => {
    if (streetBy(site, p, 0.4)) return;
    mesh.turned(...p, [[0.08, y - 0.2], [0.08, top]], 7, WHITE);
    site.blockers.circles.push([p[0], p[1], 0.11, y - 0.5, top]);
  };
  for (let i = 0; i < 5; i++) post(spot(s, 1.2 + i * ((s.length - 2.4) / 4), -0.5), low);
  const [bx, bz] = spot(w, w.length / 2, 0.4);
  mesh.box(bx, bz, w.t[0], w.t[1], w.length - 3, 0.42, y + 0.36, y + 0.45, GREY, GREY, true);
  // On from there to the plaza.
  const way = sides([spot(s, s.length + 0.2, -0.4), [106, 93.2]])[0]!;
  const metal = paint('#8d9295', 'metal');
  const [mx, mz] = spot(way, way.length / 2);
  mesh.box(mx, mz, way.t[0], way.t[1], way.length, 2.6, y + 2.95, y + 3.15, metal, metal, true);
  for (let i = 0; i <= 7; i++) post(spot(way, 0.5 + i * ((way.length - 1) / 7), 0.9), y + 3);
}

/** The white shells go on along Sentosa Gateway, on the part south of the monorail. */
function gateway(site: Site): void {
  const y = lowest(site, all(site).get(13)!.ring);
  const roll = dice('vivo/gateway');
  wave(site, curve([[287.6, 223.5], [287, 217], [290.5, 212], [291.5, 205], [290.6, 194], [286.2, 134]], 2, 3), y, roll, 18.6);
  wave(site, curve([[287.2, 297], [287.6, 287], [287.8, 275], [287.8, 257]], 2, 2), y, dice('vivo/south'), 17.6);
  // Behind the shells it is dark grey, with two ways in for cars between them.
  const { mesh, details } = site;
  const wall = paint('#4b5157', 'metal');
  mesh.floor(MIDDLE, y + 10.6, PAVING);
  // The last shell before the yard is narrow at its foot and swings out to the south.
  const lone = (behind: number): V3[][] => steps(8).map((u) => steps(5).map((v): V3 => [
    289 + Math.sin(u * Math.PI) * 1.1 + Math.sin(v * Math.PI) * 0.5 - behind, y - 0.2 + u * (17.4 + v * 1.2), mix(231.5 + 6.5 * u ** 1.7, 224.6 + 0.8 * Math.sin(u * 3), v),
  ]));
  mesh.sheet(lone(0), WHITE, [2, 4]);
  mesh.sheet(lone(0.2).reverse(), WHITE, [2, 4]);
  const back = sides([[286.8, 299], [286.8, 214]])[0]!;
  mesh.wall(back.a, back.b, y - 2, y + 16.4, wall);
  mesh.wall(spot(back, back.length, -0.3), spot(back, 0, -0.3), y - 2, y + 16.4, wall);
  mesh.box(...spot(back, back.length / 2, -0.15), ...back.t, back.length, 0.3, y + 16.3, y + 16.5, wall, wall, true);
  for (const [from, to] of [[43, 49.5], [51.5, 58.5]] as const) {
    patch(mesh, back, from, to, y, y + 4.4, 0.05, paint('#17191b'));
    for (const h of [4.4, 4.75, 5.1]) mesh.box(...spot(back, (from + to) / 2, 0.12), ...back.t, to - from, 0.24, y + h, y + h + 0.2, paint('#6b7175', 'metal'), undefined, true);
    for (const d of [0.25, 0.5, 0.75]) patch(details, back, mix(from, to, d) - 0.7, mix(from, to, d) + 0.7, y + 3.7, y + 3.8, 0.08, LAMPS);
  }
  mesh.box(...spot(back, 50.5, 1.6), back.n[0], back.n[1], 3, 0.35, y - 0.1, y + 1, wall);
}

/** Metres between the rows of corners in the white shells. */
const STEP = 3.6;

/** A gap in the white shells: the metres it covers along the front, and its lower and upper edge there. */
interface Gap { from: number; to: number; edges(s: number): [number, number] }

/**
 * White shells from the pavement to the roof, as in photos of the road side: tall slots between
 * them that open at the top, arches at the ground, and now and then a rounded hole. Behind
 * them are the dark floors of the car park.
 */
function wave(site: Site, c: Curve, y: number, roll: (n: number) => number, tall: number): void {
  const { mesh, details } = site;
  const long = c.length;
  const count = Math.round(long / 12.5);
  const pitch = long / count;
  const crests = Array.from({ length: count }, (_, i) => tall + roll(i) * 3.2);
  const crest = (s: number): number => {
    const i = Math.min(count - 1, Math.max(0, Math.floor(s / pitch)));
    return crests[i]! + ((s / pitch - i - 0.5) * (roll(i + 40) - 0.5)) * 3;
  };
  const arch = (at: number, wide: number, tall: number): Gap => ({
    from: at - wide, to: at + wide,
    edges: (s) => [0, tall * Math.max(0, 1 - Math.abs((s - at) / wide) ** 2.4) ** 0.42],
  });
  const gaps: Gap[] = [];
  // Wherever a road or path goes in, there is an arch.
  let open = -1;
  for (let s = 0; s <= long + 0.5; s += 0.5) {
    const across = s <= long && [0.6, 1.6, 2.6].some((o) => streetBy(site, on(c, s / long, o), 1.2));
    if (across && open < 0) open = s;
    if (!across && open >= 0) { gaps.push(arch((open + s) / 2, (s - open) / 2 + 1.4, 6)); open = -1; }
  }
  const clear = (from: number, to: number): boolean => gaps.every((g) => g.to < from - 0.8 || g.from > to + 0.8);
  for (let i = 1; i < count; i++) {
    const at = (i + (roll(i + 520) - 0.5) * 0.45) * pitch;
    const wide = 1.4 + roll(i + 80) ** 1.5 * 2.6;
    const low = 8 + roll(i + 120) * (tall - 15.6);
    const [p, q] = roll(i + 160) < 0.5 ? [2, 5] : [5, 2];
    const high = 4.6 + roll(i + 200) * 1.8;
    const foot = at + (roll(i + 240) - 0.5) * 3;
    const half = 2 + roll(i + 280) * 1.8;
    if (clear(foot - half, foot + half)) gaps.push(arch(foot, half, high));
    gaps.push({ from: at - wide, to: at + wide, edges: (s) => { const x = (s - at) / wide; const top = crest(s); return [low + (top - low) * Math.abs(x) ** (x < 0 ? p! : q!), top + 0.01]; } });
  }
  for (let i = 0; i < count; i++) {
    if (roll(i + 320) < 0.35) continue;
    const at = (i + 0.5 + (roll(i + 360) - 0.5) * 0.25) * pitch;
    const [rx, ry, mid] = [1.1 + roll(i + 400) * 0.7, 1.9 + roll(i + 440) * 1.4, 11.5 + roll(i + 480) * 5];
    gaps.push({ from: at - rx, to: at + rx, edges: (s) => { const k = ry * Math.sqrt(Math.max(0, 1 - ((s - at) / rx) ** 2)); const m = mid + (s - at) * 0.5; return [m - k, m + k]; } });
  }
  const out = (s: number, h: number): number => 1.15 + 0.9 * Math.sin(Math.min(1, h / 24) * Math.PI) + 0.45 * Math.sin(s * 0.42 + h * 0.13) * Math.min(1, h / 5);
  const at = (s: number, h: number, more = 0): V3 => { const [x, z] = on(c, Math.min(1, Math.max(0, s / long)), out(s, h) + more); return [x, y + h, z]; };
  // Between two of these cuts, the same gaps are open all the way.
  const cuts = [...new Set([
    ...steps(Math.round(long / 3)).map((u) => u * long), ...crests.map((_, i) => i * pitch),
    ...gaps.flatMap((g) => steps(9).map((k) => mix(g.from, g.to, 0.5 - Math.cos(k * Math.PI) / 2))),
  ].map((s) => Math.round(Math.min(long, Math.max(0, s)) * 1000) / 1000))].sort((a, b) => a - b).filter((s, i, l) => !i || s - l[i - 1]! > 0.02);
  const rim: [V3, V3][] = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [s0, s1] = [cuts[i]!, cuts[i + 1]!];
    const middle = (s0 + s1) / 2;
    const here = gaps.filter((g) => g.from < middle && g.to > middle).sort((a, b) => a.edges(middle)[0] - b.edges(middle)[0]);
    let below: [number, number] = [-0.3, -0.3];
    // Both sides of a strip are cut at the same heights as the next strip's, so that no light shows between them.
    const white = (up: [number, number]): void => {
      if (up[0] - below[0] < 0.02 && up[1] - below[1] < 0.02) return;
      const [l, r] = ([[s0, below[0], up[0]], [s1, below[1], up[1]]] as const).map(([s, lo, hi]) => {
        const hs = [lo];
        for (let h = Math.ceil((lo + 0.05) / STEP) * STEP; h < hi - 0.05; h += STEP) hs.push(h);
        if (hi > lo) hs.push(hi);
        return hs.map((h): [number, V3, P] => [h, at(s, h), [s / 4, h / 4]]);
      }) as [[number, V3, P][], [number, V3, P][]];
      for (const back of [false, true]) {
        const [li, ri] = [l, r].map((side) => side.map(([, p, uv]) => mesh.vertex(p, uv, WHITE))) as [number[], number[]];
        const face = (a: number, b: number, d: number): void => { back ? mesh.triangle(a, d, b) : mesh.triangle(a, b, d); };
        for (let i = 0, j = 0; i + 1 < l.length || j + 1 < r.length;) {
          const left = j + 1 >= r.length || (i + 1 < l.length && l[i + 1]![0] <= r[j + 1]![0]);
          if (left) { face(li[i]!, ri[j]!, li[i + 1]!); i++; } else { face(li[i]!, ri[j]!, ri[j + 1]!); j++; }
        }
      }
    };
    for (const g of here) {
      const [a, b] = [g.edges(s0), g.edges(s1)];
      white([Math.max(below[0], a[0]), Math.max(below[1], b[0])]);
      if (a[0] > 0) rim.push([at(s0, a[0]), at(s1, b[0])]);
      if (a[1] < crest(s0)) rim.push([at(s0, a[1]), at(s1, b[1])]);
      below = [a[1], b[1]];
    }
    const top: [number, number] = [crest(s0), crest(s1)];
    if (below[0] < top[0] - 0.05) { white(top); rim.push([at(s0, top[0]), at(s1, top[1])]); }
  }
  // The shells are as thick as an arm is long, seen at their edges.
  for (const [a, b] of rim) {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    if (l < 0.03) continue;
    details.tube([a, b], 0.13, 4, WHITE);
  }
  // The floors of the car park, in front of the plain wall behind.
  for (let h = 5.4; h < tall - 2.6; h += 3.2) {
    hang(mesh, c, 0.12, y + h, y + h + 2.1, paint('#2e3234'));
    hang(mesh, c, 0.3, y + h + 2.1, y + h + 3.2, paint('#6b7175'));
  }
}

export default {
  models: [
    { name: 'VivoCity by the water', tile: TILE, build: waterfront },
    { name: 'VivoCity by the plaza', tile: TILE, build: store },
    { name: 'VivoCity by the road', tile: TILE, build: inland },
    { name: 'VivoCity by the gateway', tile: TILE, build: gateway },
  ],
  corrections: {
    [ID]: { hide: true, why: 'Modelled by hand in vivocity.ts' },
    [DRUM]: { hide: true, why: 'Modelled by hand in vivocity.ts, as part of the mall' },
    ee544d2e: { hide: true, why: 'HarbourFront MRT station is underground' },
  },
} satisfies Landmark;
