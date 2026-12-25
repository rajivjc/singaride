/** Small single-storey buildings that stand alone: verandah bungalows, garden cafés, club houses and brick stores. */
import { nearestOn, type Block } from './city.ts';
import { planter } from './extras.ts';
import { edgesOf, roof, roofHeight, type Edge, type Site } from './generic.ts';
import { pavilionStyle, pick } from './look.ts';
import type { Paint } from './mesh.ts';
import { Face } from './relief.ts';
import { centroid, inset, type P, type Ring } from './shape.ts';

const plain = (colour: string): Paint => ({ facade: 'plain', colour });
const STONE = plain('#b7b2a6');
const WHITE = plain('#d9d6cc');
const BLACK = plain('#34383a');
const TIMBER = plain('#8d6746');
const DARK_TIMBER = plain('#5f4632');
const BRASS = plain('#b89a5a');
const BLIND = plain('#cfc6b2');
/** Clear glass, and glass that mirrors the sky, each with the place of one clean pane in its pattern. */
const CLEAR = { paint: { facade: 'lobby', colour: '#cfd6d8' }, uv: [0.275, 0.05, 0.475, 0.46] } as const;
const MIRROR = { paint: { facade: 'greenhouse', colour: '#8fa6a8' }, uv: [0.03, 0.03, 0.48, 0.48] } as const;
type Glass = typeof CLEAR | typeof MIRROR;
const CURTAIN = plain('#d3c3a2');
const SHUTTERS = ['#4f7a63', '#3f6f7c', '#7a5638', '#5b7488', '#6d7f56'];

function pane(f: Face, u0: number, u1: number, y0: number, y1: number, out: number, glass: Glass = CLEAR): void {
  f.mesh.quad(f.at(u0, y0, out), f.at(u1, y0, out), f.at(u1, y1, out), f.at(u0, y1, out), glass.paint, [...glass.uv]);
}

/** A window or glazed door: panes, a frame, bars, and now and then a blind that is partly down. */
function glazing(f: Face, fine: Face, u0: number, u1: number, y0: number, y1: number, back: number, frame: Paint, across: number, up: number, n: number, glass: Glass = CLEAR): void {
  pane(f, u0, u1, y0, y1, back, glass);
  if (n % 3 === 1) {
    // Curtains, drawn to the sides.
    const w = (u1 - u0) * 0.22;
    fine.flat(u0, u0 + w, y0, y1, back + 0.012, CURTAIN);
    fine.flat(u1 - w, u1, y0, y1, back + 0.012, CURTAIN);
  }
  if (n % 3 === 0) fine.flat(u0 + 0.05, u1 - 0.05, y1 - (y1 - y0) * (0.25 + (n % 4) * 0.12), y1, back + 0.015, BLIND);
  const w = 0.05;
  for (let i = 0; i <= across; i++) {
    const u = u0 + w / 2 + ((u1 - u0 - w) * i) / across;
    fine.flat(u - w / 2, u + w / 2, y0, y1, back + 0.06, frame);
  }
  for (let k = 0; k <= up; k++) {
    const y = y0 + w / 2 + ((y1 - y0 - w) * k) / up;
    fine.flat(u0, u1, y - w / 2, y + w / 2, back + 0.055, frame);
  }
}

/** Double doors with glass above and a panel below, with their frame, handles and step. */
function doors(f: Face, fine: Face, u0: number, u1: number, y0: number, y1: number, back: number, wood: Paint, frame: Paint): void {
  const head = Math.min(y1, y0 + 2.25);
  if (y1 - head > 0.12) glazing(f, fine, u0, u1, head, y1, back, frame, 2, 1, 1);
  f.flat(u0, u1, y0, head, back, frame);
  const m = (u0 + u1) / 2;
  for (const [a, b] of [[u0 + 0.06, m - 0.01], [m + 0.01, u1 - 0.06]] as const) {
    f.flat(a, b, y0 + 0.02, head - 0.06, back + 0.05, wood);
    pane(fine, a + 0.12, b - 0.12, y0 + 1, head - 0.2, back + 0.055);
    fine.flat(a + 0.12, b - 0.12, y0 + 0.2, y0 + 0.8, back + 0.055, frame);
  }
  for (const side of [-1, 1]) fine.block(m + side * 0.09 - 0.015, m + side * 0.09 + 0.015, y0 + 0.9, y0 + 1.25, back + 0.05, back + 0.1, BRASS);
  f.block(u0 - 0.15, u1 + 0.15, y0 - 0.3, y0 + 0.02, 0, 0.5, STONE);
}

/** Windows on walls further than this from every road and path are drawn flat, in metres. */
const PASSED = 14;
/** How far such glass stands before its wall. */
const FLAT = 0.03;

/** False when the building is not a simple free-standing one. */
export function pavilion(block: Block, site: Site): boolean {
  const { mesh, details, city, dx, dz } = site;
  const { ring, bottom, ground, top, look } = block;
  if (bottom > ground + 0.3 || top - ground < 3.2 || top - ground > 6.5 || block.holes.length) return false;
  const { style, seed } = pavilionStyle(...centroid(ring));
  const here = (r: Ring): Ring => r.map(([x, z]): P => [x + dx, z + dz]);
  const flat = style === 'cafe';
  const eaves = flat ? ground + Math.min(3.5, top - ground - 0.35) : top - roofHeight(block);
  const edges = edgesOf(ring, block, city);
  const wall: Paint = { facade: look.wall, colour: look.colour, seed: look.seed };
  const shutter = plain(pick(SHUTTERS, seed >>> 4));
  const shade = plain(darker(shutter.colour));
  const wood = style === 'cafe' ? BLACK : seed % 2 ? shutter : TIMBER;

  if (flat) {
    // A thin deep roof on a dark ceiling, with a pale edge.
    mesh.prism(here(inset(ring, -1)), eaves, eaves + 0.3, WHITE, { facade: 'roof', colour: '#a9a79f' });
    mesh.floor(here(inset(ring, -1)), eaves - 0.01, TIMBER, [], true);
  } else roof(block, site, eaves, 0);

  // The way in is on the side that people pass, if that side is wide enough.
  const away = (e: Edge): number => {
    const [x, z] = [(e.a[0] + e.b[0]) / 2 + e.nx, (e.a[1] + e.b[1]) / 2 + e.nz];
    return Math.min(30, ...city.streetsNear(x, z, 30).filter((s) => s.level === 0).map((s) => nearestOn(s, x, z).distance)) - Math.min(e.length, 12);
  };
  const front = edges.filter((e) => e.hidden === -Infinity && e.length > 2.6).sort((a, b) => away(a) - away(b))[0];

  /** Whether anyone passes close enough to see how deep the windows are. */
  const passed = (e: Edge): boolean => {
    const [x, z] = [(e.a[0] + e.b[0]) / 2 + e.nx, (e.a[1] + e.b[1]) / 2 + e.nz];
    const reach = PASSED + e.length / 2;
    return e === front || city.streetsNear(x, z, reach + 4).some((s) => {
      const q = nearestOn(s, x, z);
      return s.level === 0 && q.distance < reach && (q.x - x) * e.nx + (q.z - z) * e.nz > 0;
    });
  };

  edges.forEach((edge, i) => {
    const f = new Face(mesh, ...(here([edge.a, edge.b]) as [P, P]));
    const from = Math.max(bottom, edge.hidden);
    if (from >= eaves) return;
    if (edge.hidden !== -Infinity || f.length < 2.2) {
      f.flat(0, f.length, from, eaves, 0, wall);
      return;
    }
    side(f, f.on(details), i, edge === front, passed(edge));
    if (edge !== front || f.length < 6.5) return;
    // Planters on both sides of the door, where nobody rides.
    for (const t of [-2.3, 2.3]) {
      const u = f.length / 2 + t;
      const [x, z] = f.spot(u, 0.55);
      const [wx, wz] = [x - dx, z - dz];
      if (city.isWater(wx, wz) || city.over(wx, wz, block).length || city.groundAt(wx, wz) < ground - 0.3) continue;
      if (city.streetsNear(wx, wz, 10).some((s) => s.level === 0 && nearestOn(s, wx, wz).distance < s.width / 2 + 1.7)) continue;
      planter(site, x, z, f.ux, f.uz, city.groundAt(wx, wz), 1.7, style === 'cafe' ? plain('#5d6062') : plain('#9a6a50'));
    }
  });
  return true;

  /** One wall with a window in every bay. On the front, the middle bay holds the door. */
  function side(f: Face, fine: Face, i: number, entry: boolean, near: boolean): void {
    const l = f.length;
    const design = { bungalow: { bay: 3.2, wide: 2.2, low: 0.15, high: 2.7 }, cafe: { bay: 2.6, wide: 2.42, low: 0.12, high: 9 }, club: { bay: 3, wide: 1.5, low: 0.85, high: 2.35 }, store: { bay: 3.6, wide: 2, low: 0.95, high: 2.45 } }[style];
    // An odd number of bays on the front, so that the door has one of its own.
    let bays = Math.max(1, Math.round(l / design.bay));
    if (entry && bays % 2 === 0) bays += l / (bays + 1) > 2.1 ? 1 : -1;
    const bay = l / bays;
    const high = Math.min(ground + design.high, eaves - 0.22);
    const wide = style === 'cafe' ? bay - 0.18 : Math.min(design.wide, bay - 0.7);
    const deep = !near ? -FLAT : style === 'bungalow' ? 0.5 : 0.16;
    /** The wall under and over a row of windows is in one piece. */
    let row: [from: number, to: number] | null = null;
    const close = (): void => {
      if (!row) return;
      if (near) {
        f.flat(...row, bottom, ground + design.low, 0, wall);
        f.flat(...row, high, eaves, 0, wall);
      } else f.flat(...row, bottom, eaves, 0, wall);
      row = null;
    };
    for (let k = 0; k < bays; k++) {
      const [from, to] = [k * bay, (k + 1) * bay];
      const n = (seed >>> (k % 9)) + k * 5 + i * 3;
      const isDoor = entry && k === (bays - 1) / 2;
      // Some bays of a café are slatted timber.
      if (style === 'cafe' && !isDoor && (n % 4 === 1 || !entry && n % 4 === 2)) {
        close();
        f.flat(from, to, bottom, eaves, 0, DARK_TIMBER);
        const slats = Math.max(4, Math.round(bay / 0.24));
        for (let q = 0; q < slats; q++) fine.post(from + (bay * (q + 0.2)) / slats, from + (bay * (q + 0.75)) / slats, ground + 0.1, eaves, 0, 0.06, TIMBER);
        continue;
      }
      const low = ground + (isDoor ? 0.08 : design.low);
      const w = isDoor && style !== 'bungalow' && style !== 'cafe' ? Math.min(1.7, bay - 0.5) : wide;
      if (isDoor) {
        close();
        f.flat(from, to, bottom, low, 0, wall);
        f.flat(from, to, high, eaves, 0, wall);
      } else row = [row?.[0] ?? from, to];
      if (near) opening(f, fine, from, to, Math.min(w, bay * 0.86), low, high, deep, style === 'bungalow');
      const [u0, u1] = [(from + to) / 2 - Math.min(w, bay * 0.86) / 2, (from + to) / 2 + Math.min(w, bay * 0.86) / 2];
      if (isDoor) doors(f, fine, u0, u1, low, high, -deep, wood, style === 'cafe' ? BLACK : WHITE);
      else window(f, fine, u0, u1, low, high, -deep, n);
    }
    close();
    // A plinth, and a board under the eaves. The plinth stops at the door.
    const step = entry ? [[0, l / 2 - bay / 2], [l / 2 + bay / 2, l]] : [[0, l]];
    for (const [a, b] of step) {
      f.flat(a!, b!, bottom, ground + 0.12, 0.05, STONE);
      fine.mesh.panel(fine.at(a!, ground + 0.12, 0.05), fine.at(b!, ground + 0.12, 0.05), fine.at(b!, ground + 0.12, 0), fine.at(a!, ground + 0.12, 0), STONE);
    }
    if (!flat) shelf(f, 0, l, eaves - 0.16, eaves, 0.07, WHITE);
    if (entry && style !== 'cafe') for (const t of [-1, 1]) lamp(fine, l / 2 + t * (Math.min(wide, 2.2) / 2 + 0.28), ground + 2);
  }
  function window(f: Face, fine: Face, u0: number, u1: number, low: number, high: number, back: number, n: number): void {
    if (style === 'cafe') return glazing(f, fine, u0, u1, low, high, back, BLACK, 2, 1, 2, MIRROR);
    if (style === 'bungalow') return glazing(f, fine, u0, u1, low, high, back, wood, 4, 3, n);
    if (style === 'store') {
      glazing(f, fine, u0, u1, low, high, back, WHITE, 3, 2, n);
      shelf(f, u0 - 0.2, u1 + 0.2, high, high + 0.2, 0.05, STONE);
      shelf(fine, u0 - 0.1, u1 + 0.1, low - 0.12, low, 0.1, STONE);
      return;
    }
    glazing(f, fine, u0, u1, low, high, back, WHITE, 2, 1, n);
    // Shutters folded back against the wall, and a concrete hood that keeps the sun off.
    const leaf = Math.min(0.62, (u1 - u0) / 2);
    for (const a of [u0 - leaf - 0.03, u1 + 0.03]) {
      f.flat(a, a + leaf, low, high, 0.05, shutter);
      if (back < 0) for (let y = low + 0.14; y < high - 0.16; y += 0.15) fine.flat(a + 0.08, a + leaf - 0.08, y, y + 0.07, 0.056, shade);
    }
    shelf(f, u0 - 0.15, u1 + 0.15, high + 0.08, high + 0.16, 0.55, WHITE);
    const h = (u: number, y: number, o: number) => fine.at(u, y, o);
    const [a, b, y0, y1] = [u0 - 0.15, u1 + 0.15, high + 0.08, high + 0.16];
    fine.mesh.panel(h(a, y1, 0.55), h(b, y1, 0.55), h(b, y1, 0), h(a, y1, 0), WHITE);
    fine.mesh.panel(h(a, y0, 0), h(a, y0, 0.55), h(a, y1, 0.55), h(a, y1, 0), WHITE);
    fine.mesh.panel(h(b, y0, 0.55), h(b, y0, 0), h(b, y1, 0), h(b, y1, 0.55), WHITE);
    shelf(fine, u0 - 0.08, u1 + 0.08, low - 0.08, low, 0.1, WHITE);
  }

  /** The wall beside one door or window. The sides of the hole are among the details. */
  function opening(f: Face, fine: Face, from: number, to: number, w: number, low: number, high: number, deep: number, arch: boolean): void {
    const [u0, u1] = [(from + to) / 2 - w / 2, (from + to) / 2 + w / 2];
    f.flat(from, u0, low, high, 0, wall);
    f.flat(u1, to, low, high, 0, wall);
    const spring = arch ? high - w / 2 : high;
    const p = (u: number, y: number, inside: boolean) => fine.at(u, y, inside ? -deep : 0);
    fine.mesh.panel(p(u0, low, false), p(u1, low, false), p(u1, low, true), p(u0, low, true), wall);
    fine.mesh.panel(p(u0, low, false), p(u0, low, true), p(u0, spring, true), p(u0, spring, false), wall);
    fine.mesh.panel(p(u1, low, true), p(u1, low, false), p(u1, spring, false), p(u1, spring, true), wall);
    const n = arch ? 6 : 1;
    const round = (k: number): P => (arch ? [(u0 + u1) / 2 - Math.cos((Math.PI * k) / n) * (w / 2), spring + Math.sin((Math.PI * k) / n) * (w / 2)] : [k ? u1 : u0, high]);
    for (let k = 0; k < n; k++) {
      const [[ua, ya], [ub, yb]] = [round(k), round(k + 1)];
      if (arch) f.mesh.panel(f.at(ua, ya), f.at(ub, yb), f.at(ub, high), f.at(ua, high), wall);
      fine.mesh.panel(p(ua, ya, true), p(ub, yb, true), p(ub, yb, false), p(ua, ya, false), wall);
    }
  }
}

/** Something thin that stands out from the wall: its front and its underside. */
function shelf(f: Face, u0: number, u1: number, y0: number, y1: number, out: number, paint: Paint): void {
  f.flat(u0, u1, y0, y1, out, paint);
  f.mesh.panel(f.at(u0, y0, 0), f.at(u1, y0, 0), f.at(u1, y0, out), f.at(u0, y0, out), paint);
}

/** The same colour in shade. */
const darker = (colour: string): string => `#${[1, 3, 5].map((i) => Math.round(parseInt(colour.slice(i, i + 2), 16) * 0.55).toString(16).padStart(2, '0')).join('')}`;

/** A small lantern on a bracket. */
function lamp(f: Face, u: number, y: number): void {
  f.block(u - 0.03, u + 0.03, y + 0.26, y + 0.32, 0, 0.2, BLACK);
  f.block(u - 0.07, u + 0.07, y, y + 0.26, 0.09, 0.23, plain('#d9c48c'));
}
