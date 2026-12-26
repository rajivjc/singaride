/**
 * The marina at Keppel Bay: floating piers with a berth on both sides of every finger, and
 * the yachts tied up there. The piers have the shape they have on the map. Guessed: how many
 * berths are taken, and every boat. The boats are made up and carry no names.
 */
import type { Site } from '../generic.ts';
import type { Paint, V3 } from '../mesh.ts';
import { contains, orient, type P, type Ring } from '../shape.ts';
import { dice } from '../../shopfronts/kit.ts';
import type { Landmark } from './index.ts';
import { mix, paint } from './kit.ts';

/** Height of the sea: WATER_Y in tools/map/config.py. */
const WATER = 0.8;
const DECK = WATER + 0.55;
const PLANKS = paint('#a08a6c', 'metal');
const FLOAT = paint('#8d8f8c');
const PILE = paint('#3c4144', 'metal');
const HULL = paint('#d9dbd8');
const CABIN = paint('#cdd0ce');
const TEAK = paint('#9c7a55');
const PANE = paint('#1f2a31', 'metal');
const STEEL = paint('#b9bfc1', 'metal');
const NAVY = paint('#22344c');
const COVERS = ['#24466b', '#2e5a52', '#8a2f2c', '#c9c2ad'].map((c) => paint(c));

const pairs = (list: string): Ring => list.trim().split(/\s+/).map((p) => p.split(',').map(Number) as P);

/** Metres from the north-west corner of tile 100_107. */
const RIM = pairs(
  '121.8,203.5 119.7,203 111.5,208.3 111,207 119.2,201.7 119.6,200.7 114.8,193.7 113.2,193.4 105,199 104.2,197.9 112.5,192.5 112.7,190.9 108,183.8 ' +
  '106.6,183.4 98.3,189.1 97.7,187.8 106.2,182.2 106.4,180.9 102.1,174.5 100.4,173.9 92,179.5 91.3,178.4 99.8,172.7 99.8,171.3 95.2,164.4 93.5,164.3 ' +
  '85.4,169.1 84.6,167.9 93.1,163.2 93.6,161.4 88.9,154.2 87.3,154.1 79,159.8 78.2,158.4 86.8,152.7 87.2,151.5 61,112.3 58.5,112.1 40.2,124.4 37.9,120.5 ' +
  '56.6,108.3 56.8,106.6 49.6,95.7 47.3,95.3 16.9,116 15.1,113.4 45.8,92.8 46.7,91 37.5,78.1 35.5,77.9 -32.7,124.3 -35.3,120 14,87.4 14,85.7 4.3,70.7 ' +
  '-35.5,97.4 -36.9,95.4 2.9,68.6 -4.2,57.5 -43.7,84.1 -45.1,82 -5.6,55.5 -13.1,43.9 -52.8,70.6 -54.2,68.6 -14.4,41.9 -21,31.6 -62.9,58.9 -64.3,56.9 ' +
  '-22.4,29.6 -27.6,21.6 -53.3,38.2 -54.6,36.2 -20.9,14.1 -14.5,23.6 1.3,13.8 2.6,15.9 -17.4,28.2 -9.3,40.4 9.6,27.6 11,29.6 -8,42.4 -0.2,54.2 19.5,40.9 ' +
  '20.9,42.9 1.1,56.2 8.7,67.7 27.5,55.1 28.8,57.1 10.1,69.8 18.3,82.2 20.1,83.1 40.1,69.5 56,93.3 62.1,89.3 48.1,68.1 50.8,66.3 64.8,87.3 70.6,83.5 ' +
  '56.3,62.1 58.3,60.8 72.6,82.3 80.1,77.4 65.6,55.7 68.4,53.9 82.9,75.7 88.9,71.7 74.3,49.7 76.6,48.2 91.4,70.4 98.7,65.7 81.7,40.2 83.9,38.7 100.5,63.6 ' +
  '107.8,58.8 91.6,34.3 93.5,33.1 110.1,58 117.1,53.3 100.4,28.2 103.4,26.3 121.8,53.8 57.8,95.8 75.4,122.2 83.4,117 77.3,107.9 79.4,106.5 85.3,115.5 ' +
  '92.4,110.9 86.3,101.7 87.9,100.7 94,109.9 102.6,104.2 96.2,94.5 98.3,93.1 104.9,103 112.3,98.2 105.6,88.1 107.4,86.9 113.4,96 121.6,90.7 115.9,82 ' +
  '117.6,80.9 123.6,89.8 131.9,84.3 126,75.4 127.8,74.3 133.9,83.6 141.3,78.8 134.9,69.2 137,67.9 143.1,77.3 151.2,72 139.6,54.4 141.3,53.3 153.1,71.1 ' +
  '159,67.3 147.4,49.7 149.7,48.2 171.4,81.1 169.5,82.4 161.3,70 151.9,76.2 160.2,88.7 158.4,89.9 149.7,76.7 140.3,82.8 148.4,95.1 146.4,96.4 138.5,84.6 ' +
  '129.7,90.4 138.2,103.2 136,104.6 127.4,91.6 117.9,97.8 126.4,110.6 124.7,111.8 116.2,98.8 107.5,104.4 116.5,118 114.2,119.4 105.5,106.2 96.3,112.2 ' +
  '104.9,125.2 102.1,127 93.3,113.7 85.6,118.8 94.2,131.8 92.2,133.1 83.6,120.2 77,124.5 111.5,176.1 113.7,176.3 121.2,170.9 121.2,169 111.9,155.2 ' +
  '113.3,154.5 122.5,168.1 124.8,168.9 134.1,162 134.5,160 125.2,146.3 126.3,145.2 135.6,159.2 138,159.8 147.4,153.4 147.8,151.2 138.3,137.7 139.9,136.6 ' +
  '149.3,150.4 151.5,150.9 160.7,144.9 160.8,142.8 151.9,128.7 153,128.2 162.4,142.3 164.5,142.9 174,135.7 174,134 165,120.5 166.7,119.9 175.4,133.1 ' +
  '176.9,133.9 186.1,127.9 186.3,126.3 178.6,114.4 179.8,113.3 187.7,125.7 189.5,126 197.4,120 197.4,118.8 189.6,106.9 190.8,106 198.7,117.8 200.7,118.2 ' +
  '208,113 208.1,110.8 201.3,99.8 203.1,98.2 220.9,125.5 218.9,126.6 211.8,115.9 209.5,115.5 201.8,120.9 201.5,122.3 209.5,132.9 207.6,134.1 200.1,123.2 ' +
  '198.3,122.8 190.8,128 190.6,129.9 198.9,140.7 197.5,142.4 189.4,130.6 187.1,130.2 179.6,135.8 179.7,137.5 187.5,147.8 186,149.3 177.7,138.1 175.7,138 ' +
  '168.8,142.9 168.7,144.5 176.7,155.3 175.3,156.4 167.1,145.3 165.2,144.9 158,149.6 157.7,151.8 165.3,161.9 163.6,163 156.5,152.4 154.4,152 147.3,157.2 ' +
  '147.1,159 154.9,169.7 153.2,170.7 145.4,159.7 143.3,159.4 136.2,164.2 136.2,166.4 142.8,176.2 141.4,177.1 134.8,167.3 133,166.6 125.3,171.5 ' +
  '125.3,173.7 132.6,184.5 131,185.8 123.5,174.8 122.2,174 118.8,175.9 118.6,177.9 146.5,219.1 148.4,219.7 151.1,218.3 151.1,217 145.4,208.5 146.6,207.5 ' +
  '151.8,216.3 153.5,216.6 161.2,211.6 161.3,209.9 153.5,198.2 155,197.3 162.7,209.1 164.5,209.7 172.2,204.2 172,202.6 164.4,191.2 165.9,189.9 ' +
  '173.3,201.7 175.2,202 183,196.7 183.2,195.3 175.1,183.6 176.7,182.4 184.5,194.4 186.3,194.7 194.3,189.3 194.3,188.1 186,176 187.5,175 195.7,187.1 ' +
  '197.4,187.6 205.1,182 205.2,180.5 197.4,169.1 199,168.3 206.3,179.5 208.1,179.9 215.9,175 216.1,173 208.4,162.1 209.8,161.4 217.4,172.5 219.2,172.6 ' +
  '226.1,167.4 226.1,165.9 218.3,154.5 219.4,153.6 227.3,165 229.3,165 236.8,159.3 237.1,157.8 229.2,146 230.4,145.7 238.1,156.9 239.5,157.2 247.9,151.8 ' +
  '247.8,149.8 240.4,139.1 242.3,138.1 261.9,166.3 260.3,167.2 251.2,154.4 249.1,154.1 239.3,161 238.9,163 248.6,175.9 247.3,176.9 237.7,164 236,163.6 ' +
  '226.5,171 226.1,173.2 234.7,185.2 233.5,186 225,173.9 223.3,173.3 213.9,179.6 214,181.4 223.2,193.8 221.5,194.8 212.1,182.2 209.8,182.2 203.3,186.6 ' +
  '203,188.4 210.6,199.6 209,200.5 201.3,189.4 199.8,189.1 192.1,194.5 191.8,195.8 199.5,206.9 198.3,207.9 190.4,196.7 188.5,196.4 180.7,201.7 ' +
  '181.1,203.4 188.8,214.3 187.4,215.3 179.1,204.1 177.6,204 170.7,208.6 170.7,210.3 176.6,218.3 175.6,219 169.5,210.9 167.8,210.6 161.3,215.2 ' +
  '161.2,216.6 166.9,225.1 166,225.7 160.1,217.3 158.3,217.1 151.2,221.7 151,222.8 156.7,230.9 155.5,231.7 150.1,223.5 148.3,223.2 131.8,234.2 ' +
  '131.2,236.3 154,269.2 155.7,270.1 163.7,266.4 164,265.1 159.5,254.9 160.8,254.4 165.3,264.7 166.6,265.3 174.5,261.8 174.8,260.6 170.1,250.4 ' +
  '171.3,249.8 175.8,260.2 177.4,261 185.1,257.1 185.2,255.9 180.8,245.4 182.1,245 186.3,255.4 188.8,255.9 195.7,252.1 196,250.6 191.9,240.8 193.1,240.3 ' +
  '197,250.1 198.7,251 206.6,247.6 206.7,246.3 202.1,236 203.6,235.4 208.3,245.9 209.3,246.3 216.6,243 216.9,241.8 212.1,231.1 213.1,230.5 217.7,241 ' +
  '218.8,241.5 226.6,238.1 227.1,236.3 222.4,226.3 223.6,226 228.2,236.5 229.8,237 237.4,233.6 237.9,232.2 233.4,221.5 234.2,221.2 238.9,232 240.6,232.4 ' +
  '248.3,228.8 248.9,227.3 243.9,216.6 244.9,215.9 250.1,226.8 251,227.5 259.2,224 259.3,223 254.7,212.3 256,211.6 261.1,222.4 262.2,223.1 269.8,219.1 ' +
  '270,218 265.4,206.6 266.3,206.2 271.3,217.7 272.8,217.7 280,214.9 281.1,213.4 276,201.9 277.1,201.3 282,213.1 283.7,213.5 290.7,210 291.1,208.3 ' +
  '286.7,197.2 287.9,196.9 292.2,207.6 294,208.9 301.5,205.8 301.9,204.2 297.5,193.2 298.8,192.5 303.4,203.4 304.9,204.1 312.8,200.7 313.3,198.8 ' +
  '308.8,188.9 310.9,188 317.5,203.6 151.2,277 117.1,228.6 112.3,222.3 126.8,211.8 ',
);
/** Water inside a square of piers. */
const POOL = pairs(
  '124.6,231.6 140.8,221.2 142.1,218.8 124,192.5 122.3,191.9 118.8,195.4 129.5,211.5 133.6,208.8 137.4,214.8 120.8,226.2 ',
);

interface Finger { tip: P; /** Towards the tip. */ way: P; length: number; width: number }

const dist = (a: P, b: P): number => Math.hypot(a[0] - b[0], a[1] - b[1]);
const way = (a: P, b: P): P => [(b[0] - a[0]) / dist(a, b), (b[1] - a[1]) / dist(a, b)];

/** Narrow ends of the outline between two long sides that run back beside each other. */
const FINGERS: Finger[] = RIM.flatMap((a, i): Finger[] => {
  const [before, b, after] = [-1, 1, 2].map((k) => RIM[(i + k + RIM.length) % RIM.length]!) as [P, P, P];
  const length = Math.min(dist(before, a), dist(b, after));
  if (dist(a, b) > 4.5 || length < 5) return [];
  const [out, back] = [way(before, a), way(b, after)];
  if (out[0] * back[0] + out[1] * back[1] > -0.95) return [];
  return [{ tip: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], way: out, length, width: dist(a, b) }];
});

interface Boat { at: P; /** Towards the bow. */ way: P; length: number; beam: number; sail: boolean; roll: (n: number) => number }

/** Boats that fit beside the fingers without touching a pier or one another. */
function berths(): Boat[] {
  const boats: Boat[] = [];
  const taken: [P, number][] = [];
  FINGERS.forEach((f, i) => {
    for (const hand of [-1, 1]) {
      const roll = dice(`keppel/marina/${i}/${hand}`);
      if (roll(0) < 0.24) continue;
      const sail = f.length < 26 && roll(1) < 0.3;
      const inward = roll(2) < 0.6 ? -1 : 1;
      // A boat that is too wide for its berth gives way to a smaller one.
      for (const share of [1.12, 0.95, 0.8, 0.65]) {
        const length = Math.min(25, f.length * share + (f.length < 14 ? 1.5 : 0)) * (0.92 + roll(3) * 0.1);
        const beam = sail ? 1.5 + length * 0.16 : 1.7 + length * 0.175;
        const off = hand * (f.width / 2 + 0.45 + beam / 2);
        const along = -f.length + 1 + length / 2;
        const at: P = [f.tip[0] + f.way[0] * along - f.way[1] * off, f.tip[1] + f.way[1] * along + f.way[0] * off];
        const spots = [-0.46, -0.23, 0, 0.23, 0.46].map((t): P => [at[0] + f.way[0] * length * t, at[1] + f.way[1] * length * t]);
        const free = spots.every((p) => [-1, 0, 1].every((s) => {
          const q: P = [p[0] - f.way[1] * s * (beam / 2 + 0.15), p[1] + f.way[0] * s * (beam / 2 + 0.15)];
          return !contains(RIM, ...q) || contains(POOL, ...q);
        }) && taken.every(([q, half]) => dist(p, q) > half + beam / 2 + 0.3));
        if (!free) continue;
        for (const p of spots) taken.push([p, beam / 2]);
        boats.push({ at, way: [f.way[0] * inward, f.way[1] * inward], length, beam, sail, roll });
        break;
      }
    }
  });
  return boats;
}

/** Half the beam as a share, and the height of the deck's edge as a share, from the stern to the bow. */
const PLAN = [[-0.5, 0.9, 0.82], [-0.2, 1, 0.84], [0.1, 0.98, 0.9], [0.28, 0.76, 0.96], [0.41, 0.4, 1.03], [0.5, 0.03, 1.1]] as const;

function yacht(site: Site, { at, way: [ux, uz], length, beam, sail, roll }: Boat): void {
  const { mesh, details } = site;
  /** u metres ahead, v to the side, h above the water. */
  const p = (u: number, v: number, h: number): V3 => [at[0] + ux * u - uz * v, WATER + h, at[1] + uz * u + ux * v];
  /** A flat piece that faces away from a point inside the boat. */
  const face = (into: typeof mesh, heart: V3, a: V3, b: V3, c: V3, d: V3, skin: Paint): void => {
    const [e, f] = [[c[0] - a[0], c[1] - a[1], c[2] - a[2]], [d[0] - b[0], d[1] - b[1], d[2] - b[2]]] as [V3, V3];
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    const m = [0, 1, 2].map((k) => (a[k]! + b[k]! + c[k]! + d[k]!) / 4 - heart[k]!);
    if (n[0]! * m[0]! + n[1]! * m[1]! + n[2]! * m[2]! > 0) into.quad(a, b, c, d, skin);
    else into.quad(d, c, b, a, skin);
  };
  const free = sail ? 0.75 + length * 0.03 : 0.9 + length * 0.055;
  const dark = roll(4) < 0.16;
  const skin = dark ? NAVY : HULL;
  const heart = p(0, 0, free * 0.4);
  const half = beam / 2;
  const edge = PLAN.map(([u, wide, tall]) => ({ u: u * length, v: wide * half, h: tall * free }));
  edge.slice(1).forEach((b, i) => {
    const a = edge[i]!;
    // The foot of the bow lies behind its tip.
    const foot = (e: typeof a): number => e.u - Math.max(0, e.u / length) ** 2 * length * 0.22;
    for (const s of [-1, 1]) {
      face(mesh, heart, p(foot(a), a.v * s * 0.86, -0.25), p(foot(b), b.v * s * 0.7, -0.25), p(b.u, b.v * s, b.h), p(a.u, a.v * s, a.h), skin);
      // A line along the side.
      face(details, heart, p(a.u, (a.v + 0.03) * s, a.h * 0.8), p(b.u - 0.06, (b.v + 0.03) * s, b.h * 0.8), p(b.u, (b.v + 0.04) * s, b.h * 0.87), p(a.u, (a.v + 0.04) * s, a.h * 0.87), dark ? HULL : NAVY);
    }
    face(mesh, heart, p(a.u, -a.v, a.h - 0.06), p(b.u, -b.v, b.h - 0.06), p(b.u, b.v, b.h - 0.06), p(a.u, a.v, a.h - 0.06), i === 0 || sail ? TEAK : CABIN);
  });
  const stern = edge[0]!;
  face(mesh, heart, p(stern.u, -stern.v * 0.86, -0.25), p(stern.u, stern.v * 0.86, -0.25), p(stern.u, stern.v, stern.h), p(stern.u, -stern.v, stern.h), skin);

  /** A cabin whose ends lean, with glass from `sill` to `head`. */
  const house = (aft: number, fore: number, foot: number, top: number, wide: number, lean: number, glass: [number, number]): void => {
    const middle = p((aft + fore) / 2, 0, (foot + top) / 2);
    const at4 = (t: number): [number, number, number] => [mix(aft, aft + lean * 0.3, t), mix(fore, fore - lean, t), wide * mix(1, 0.88, t)];
    const ring = (t: number, out = 0): V3[] => {
      const [a, f, w] = at4(t);
      const h = mix(foot, top, t);
      return [p(a - out, -w - out, h), p(f + out, -w * 0.72 - out, h), p(f + out, w * 0.72 + out, h), p(a - out, w + out, h)];
    };
    const [low, high] = [ring(0), ring(1)];
    const [sill, head] = [ring(glass[0], 0.03), ring(glass[1], 0.03)];
    for (let k = 0; k < 4; k++) {
      const n = (k + 1) % 4;
      face(mesh, middle, low[k]!, low[n]!, high[n]!, high[k]!, CABIN);
      face(mesh, middle, sill[k]!, sill[n]!, head[n]!, head[k]!, PANE);
    }
    face(mesh, middle, high[0]!, high[1]!, high[2]!, high[3]!, CABIN);
  };

  if (sail) {
    house(-0.16 * length, 0.2 * length, free * 0.84, free + 0.42, half * 0.62, 1, [0.4, 0.8]);
    const step = 0.08 * length;
    const top = 2.5 + length * 1.25;
    mesh.tube([p(step, 0, free * 0.8), p(step, 0, top)], 0.085, 5, STEEL);
    // The sail lies furled on the boom under its cover.
    mesh.tube([p(step - 0.15, 0, free + 1.15), p(-0.32 * length, 0, free + 1.05)], (t) => mix(0.24, 0.13, t), 6, COVERS[Math.floor(roll(5) * COVERS.length)]!);
    for (const s of [-1, 1]) {
      details.tube([p(step, s * half * 0.5, top * 0.58), p(step, 0, top * 0.585)], 0.03, 4, STEEL);
      details.tube([p(step - 0.2, s * half * 0.95, free), p(step, s * half * 0.5, top * 0.58), p(step, 0, top - 0.3)], 0.014, 3, STEEL);
    }
    details.tube([p(0.49 * length, 0, free * 1.08), p(step, 0, top - 0.1)], 0.045, 5, HULL);
    details.tube([p(-0.49 * length, 0, free * 0.84), p(step, 0, top - 0.05)], 0.014, 3, STEEL);
    details.turned(...([p(-0.36 * length, 0, 0)[0], p(-0.36 * length, 0, 0)[2]] as P), [[0.05, WATER + free * 0.8], [0.05, WATER + free + 0.7], [0.3, WATER + free + 0.72], [0.3, WATER + free + 0.76]], 8, STEEL);
  } else {
    const roof = free + 1.55;
    house(-0.2 * length, 0.27 * length, free * 0.84, roof, half * 0.8, length * 0.13, [0.42, 0.86]);
    // The roof reaches back over the cockpit.
    const cover = (aft: number, fore: number, wide: number, h: number, paint: Paint): void => {
      const c = p((aft + fore) / 2, 0, 0);
      mesh.box(c[0], c[2], ux, uz, fore - aft, wide * 2, WATER + h, WATER + h + 0.1, paint, paint, true);
    };
    cover(-0.36 * length, 0.15 * length, half * 0.8, roof, CABIN);
    if (length > 11.5) {
      // An upper deck with a screen, and a hard top on an arch.
      house(-0.02 * length, 0.12 * length, roof + 0.08, roof + 0.85, half * 0.62, length * 0.05, [0.35, 0.95]);
      if (roll(6) < 0.7) {
        cover(-0.22 * length, 0.07 * length, half * 0.68, roof + 2.05, roll(7) < 0.3 ? NAVY : CABIN);
        for (const s of [-1, 1]) for (const [u, lean] of [[-0.19, 0.5], [0.05, 0.3]] as const) mesh.tube([p(u * length - lean, s * half * 0.66, roof + 0.05), p(u * length, s * half * 0.6, roof + 2.08)], 0.05, 4, STEEL);
      }
    } else details.tube([p(-0.16 * length, -half * 0.7, roof), p(-0.2 * length, -half * 0.5, roof + 0.7), p(-0.2 * length, half * 0.5, roof + 0.7), p(-0.16 * length, half * 0.7, roof)], 0.05, 5, STEEL);
    details.tube([p(-0.1 * length, 0, roof), p(-0.13 * length, 0, roof + (length > 11.5 ? 3.4 : 1.8))], 0.025, 4, STEEL);
  }
  // Rail round the bow, and fenders along the sides.
  const rail = [2, 3, 4].map((i) => edge[i]!);
  const line = [...rail.map((e) => p(e.u, -e.v * 0.93, e.h + 0.62)), p(0.485 * length, 0, free * 1.1 + 0.62), ...[...rail].reverse().map((e) => p(e.u, e.v * 0.93, e.h + 0.62))];
  details.tube(line, 0.022, 4, STEEL);
  for (const [x, y, z] of line) details.tube([[x, y - 0.66, z], [x, y, z]], 0.018, 3, STEEL);
  for (const s of [-1, 1]) for (const u of [-0.3, 0, 0.2]) details.tube([p(u * length, s * (half + 0.1), free * 0.75), p(u * length, s * (half + 0.12), free * 0.25)], 0.11, 6, roll(8) < 0.5 ? NAVY : HULL);
}

/** Piers, piles, lamps and boats that stand between two lines from north to south. */
function part(site: Site, from: number, to: number, piers: boolean): void {
  const { mesh, details } = site;
  const [ox, oz] = [site.dx + 100 * 256 - 29952, site.dz + 29952 - 108 * 256];
  const move = (ring: Ring): Ring => ring.map(([x, z]) => [x + ox, z + oz]);
  if (piers) {
    const [rim, pool] = [orient(move(RIM)), orient(move(POOL))];
    mesh.floor(rim, DECK, PLANKS, [pool]);
    mesh.walls(rim, WATER - 0.4, DECK, FLOAT);
    mesh.walls([...pool].reverse(), WATER - 0.4, DECK, FLOAT);
  }
  const mine = (x: number): boolean => x >= from && x < to;
  for (const f of FINGERS) {
    if (!mine(f.tip[0])) continue;
    const [x, z] = [f.tip[0] - f.way[0] * 0.5 + ox, f.tip[1] - f.way[1] * 0.5 + oz];
    // The piers rise and fall with the tide along steel piles.
    mesh.turned(x, z, [[0.2, WATER - 0.6], [0.2, WATER + 3.1], [0.02, WATER + 3.35]], 7, PILE);
    // Power, water and a small light for each berth, at the foot of the finger.
    const [bx, bz] = [f.tip[0] - f.way[0] * (f.length - 0.6) + ox, f.tip[1] - f.way[1] * (f.length - 0.6) + oz];
    details.box(bx, bz, ...f.way, 0.26, 0.26, DECK, DECK + 0.95, HULL);
    details.box(bx, bz, ...f.way, 0.3, 0.3, DECK + 0.95, DECK + 1.12, paint('#f0e2bf', 'plain', 'lamp'));
  }
  for (const boat of berths()) {
    const at: P = [boat.at[0] + ox, boat.at[1] + oz];
    if (mine(boat.at[0])) yacht(site, { ...boat, at });
  }
}

export default {
  models: [
    { name: 'Keppel Bay marina, west', tile: '99_107', build: (site) => part(site, -1e3, 60, false) },
    { name: 'Keppel Bay marina', tile: '100_107', build: (site) => part(site, 60, 165, true) },
    { name: 'Keppel Bay marina, east', tile: '101_107', build: (site) => part(site, 165, 1e3, false) },
  ],
  corrections: {},
} satisfies Landmark;
