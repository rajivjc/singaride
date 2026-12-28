/**
 * Berlayer Creek, the mangrove inlet beside Labrador Park: its mud banks, and the railing of the boardwalk along it.
 *
 * Known from the map: the line of the creek and of the boardwalk. From photos of 2023: the grey deck, the railing of
 * steel posts that lean out with two dark timbers, and the mud at low water. Guessed: how wide the creek is, and how
 * often the railing has a post. The outline of the water is in tools/map/places/labrador.json and must match `LEFT` and `RIGHT`.
 *
 * Positions are SVY21 metres, east then north.
 */
import type { Site } from '../generic.ts';
import type { V3 } from '../mesh.ts';
import type { P } from '../shape.ts';
import { dir, inTile, move } from './hill-frame.ts';
import type { Landmark } from './index.ts';
import { groundAt, mix, paint } from './kit.ts';

const MUD = paint('#6f6150');
const WET = paint('#4f4639');
const POST = paint('#a3a6a2');
const TIMBER = paint('#5d5046');

/** The two sides of the water, from the viaduct down to the sea. */
const LEFT: P[] = [[24627.2, 28147.7], [24625.0, 28138.9], [24624.4, 28130.2], [24622.2, 28121.7], [24623.0, 28113.2], [24623.4, 28104.7], [24625.5, 28096.2], [24626.3, 28087.4], [24629.5, 28079.0], [24631.4, 28070.5], [24634.9, 28062.7], [24637.8, 28054.8], [24642.0, 28047.4], [24647.4, 28040.9], [24653.2, 28034.6], [24658.6, 28027.6], [24665.6, 28021.8], [24671.9, 28015.3], [24677.5, 28008.0], [24684.3, 28002.0], [24690.8, 27995.7], [24697.5, 27989.5], [24703.5, 27982.7], [24709.3, 27975.7], [24716.1, 27969.7], [24722.5, 27963.4], [24729.1, 27957.1], [24736.1, 27951.3], [24741.9, 27944.3], [24748.3, 27937.8], [24755.2, 27931.8], [24761.8, 27925.7], [24768.7, 27919.7], [24774.8, 27912.9], [24781.0, 27906.3], [24788.3, 27900.6], [24794.2, 27893.6], [24800.8, 27887.1], [24806.8, 27880.2], [24812.7, 27873.3], [24819.4, 27867.2], [24825.6, 27860.8], [24831.2, 27853.9], [24838.0, 27848.3], [24844.6, 27842.4], [24851.3, 27836.4], [24858.4, 27830.5], [24866.2, 27825.2], [24872.9, 27818.8], [24879.0, 27811.6], [24885.7, 27805.2], [24891.0, 27797.7], [24898.1, 27792.0], [24903.8, 27785.0], [24910.3, 27779.0], [24916.0, 27772.1], [24922.6, 27766.0], [24929.2, 27759.8], [24936.5, 27754.4], [24942.5, 27747.6], [24949.1, 27741.9], [24956.3, 27737.0], [24963.5, 27731.5], [24970.4, 27724.8], [24977.4, 27717.8], [24984.2, 27710.9], [24988.9, 27702.9], [24994.7, 27696.3], [25001.0, 27690.3], [25007.1, 27683.8], [25012.5, 27676.5], [25018.6, 27669.5], [25025.6, 27663.2], [25031.4, 27655.8], [25036.5, 27648.3], [25042.5, 27641.8], [25047.8, 27634.6]];
const RIGHT: P[] = [[24614.4, 28150.0], [24613.1, 28140.9], [24611.4, 28131.7], [24611.5, 28122.2], [24610.5, 28112.7], [24611.7, 28103.2], [24613.0, 28093.9], [24615.1, 28084.8], [24616.8, 28075.7], [24619.5, 28066.7], [24622.6, 28057.7], [24627.4, 28049.4], [24631.9, 28040.9], [24637.6, 28033.3], [24643.3, 28025.7], [24649.5, 28018.9], [24656.3, 28012.7], [24662.0, 28005.6], [24668.5, 27999.3], [24674.8, 27992.7], [24681.0, 27986.1], [24686.9, 27979.2], [24693.6, 27973.0], [24700.6, 27967.1], [24706.9, 27960.5], [24712.7, 27953.4], [24719.6, 27947.4], [24725.5, 27940.5], [24732.3, 27934.4], [24738.9, 27928.2], [24744.9, 27921.4], [24752.0, 27915.6], [24758.3, 27909.1], [24764.7, 27902.7], [24771.0, 27896.2], [24776.8, 27889.2], [24783.1, 27882.9], [24789.2, 27876.3], [24795.5, 27869.8], [24802.3, 27863.8], [24808.1, 27856.7], [24814.1, 27849.7], [24820.1, 27842.6], [24827.5, 27836.7], [24834.3, 27830.4], [24840.9, 27824.1], [24848.2, 27818.8], [24854.3, 27812.4], [24860.8, 27806.4], [24867.0, 27800.2], [24872.8, 27793.6], [24878.9, 27786.9], [24885.4, 27780.4], [24890.7, 27772.7], [24896.9, 27765.9], [24903.6, 27759.5], [24910.7, 27753.6], [24916.9, 27746.9], [24923.3, 27740.5], [24930.7, 27734.9], [24936.8, 27727.7], [24944.8, 27722.5], [24951.0, 27715.9], [24958.2, 27711.4], [24963.0, 27704.8], [24969.1, 27699.0], [24974.1, 27691.5], [24979.4, 27683.8], [24985.3, 27676.4], [24991.8, 27669.8], [24997.7, 27662.9], [25004.2, 27656.7], [25009.4, 27649.7], [25015.3, 27643.1], [25020.1, 27635.3], [25026.1, 27628.2], [25032.5, 27621.5]];
/** The middle of the boardwalk, from the sea up to the station. */
const WALK: P[] = [[25042.9, 27590.3], [25029.7, 27606.2], [24960.6, 27677.2], [24845.3, 27801.9], [24783.2, 27861.5], [24742.8, 27905.6], [24734, 27915.2], [24693.5, 27959.8], [24651.1, 28004.9], [24630.9, 28039], [24608.8, 28082.4], [24599.2, 28177.6], [24598.3, 28226.8]];
/** Where a short way leaves it for a lookout on the creek. */
const GAPS: P[] = [[24783.2, 27861.5], [24960.6, 27677.2]];
/** The two lookouts, each as the line of its railing. */
const LOOKOUTS: P[][] = [
  [[24783.8, 27864.4], [24787.5, 27868.5], [24791.1, 27877.5], [24793.6, 27879.4], [24794.9, 27876.7], [24790.6, 27866.9], [24786.6, 27862.6]],
  [[24961.4, 27680.4], [24964.4, 27684.7], [24959.4, 27686], [24960.3, 27689.8], [24976, 27685.9], [24975, 27682.2], [24967.5, 27684], [24963.4, 27678.4]],
];

const tileOf = ([e, n]: P): string => `${Math.floor(e / 256)}_${Math.floor(n / 256)}`;

/** Mud that slopes from the grass into the water, a little rough. */
function banks(tile: string): (site: Site) => void {
  const here = inTile(tile);
  return (site) => {
    for (const [line, turn] of [[LEFT, 1], [RIGHT, -1]] as const) for (let i = 0; i + 1 < line.length; i++) {
      const middle: P = [mix(line[i]![0], line[i + 1]![0], 0.5), mix(line[i]![1], line[i + 1]![1], 0.5)];
      if (tileOf(middle) !== tile) continue;
      const other = line === LEFT ? RIGHT : LEFT;
      const v = (k: number, t: number, y: number): V3 => {
        const [a, b] = [here(line[k]!), here(other[k]!)];
        return [mix(a[0], b[0], t), y, mix(a[1], b[1], t)];
      };
      const rough = (k: number, n: number): number => { const s = Math.sin(k * 12.9 + n * 78.2 + turn) * 43758.5; return s - Math.floor(s); };
      const rows = [(k: number) => v(k, -0.015, 2.99), (k: number) => v(k, 0.1 + rough(k, 1) * 0.05, 1.9 + rough(k, 2) * 0.5), (k: number) => v(k, 0.3 + rough(k, 3) * 0.08, 0.6)];
      for (let r = 0; r < 2; r++) {
        const [a, b, c, d] = [rows[r]!(i), rows[r]!(i + 1), rows[r + 1]!(i + 1), rows[r + 1]!(i)];
        // The left bank falls to the right as you go down the creek, and the right bank to the left.
        site.mesh.panel(...(turn > 0 ? [d, c, b, a] : [c, d, a, b]) as [V3, V3, V3, V3], r ? WET : MUD);
      }
    }
  };
}

/** Steel posts that lean out, with two dark timbers. */
function rail(site: Site, a: P, b: P): void {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (long < 0.3) return;
  const u = dir(a, b);
  const v: P = [-u[1], u[0]];
  const y = groundAt(site, ...move(a, u, long / 2));
  const n = Math.max(1, Math.round(long / 2.2));
  for (let k = 0; k < n; k++) {
    const p = move(a, u, ((k + 0.5) * long) / n);
    const [foot, head] = [p, move(p, v, -0.12)];
    site.details.tube([[foot[0], y - 0.3, foot[1]], [head[0], y + 1.02, head[1]]], 0.045, 4, POST);
  }
  site.mesh.box(...move(a, u, long / 2, v, -0.12), ...u, long + 0.1, 0.2, y + 1.02, y + 1.12, TIMBER, TIMBER, true);
  site.mesh.box(...move(a, u, long / 2, v, -0.07), ...u, long + 0.05, 0.07, y + 0.55, y + 0.7, TIMBER, TIMBER, true);
  site.blockers.walls.push([...a, ...b, y - 0.6, y + 1.1]);
}

function railings(tile: string): (site: Site) => void {
  const here = inTile(tile);
  return (site) => {
    const run = (from: P, to: P, off: number): void => {
      const u = dir(from, to);
      const side: P = [u[1] * off, -u[0] * off];
      const long = Math.hypot(to[0] - from[0], to[1] - from[1]);
      const n = Math.max(1, Math.round(long / 6));
      for (let k = 0; k < n; k++) {
        const [p, q] = [move(from, u, (k * long) / n, side, 1), move(from, u, ((k + 1) * long) / n, side, 1)];
        const m: P = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
        if (tileOf(m) !== tile || (off && GAPS.some((g) => Math.hypot(g[0] - m[0], g[1] - m[1]) < 4.2))) continue;
        rail(site, here(p), here(q));
      }
    };
    // The creek is on the right on the way up from the sea.
    for (let i = 0; i + 1 < WALK.length; i++) run(WALK[i]!, WALK[i + 1]!, 1.38);
    for (const line of LOOKOUTS) for (let i = 0; i + 1 < line.length; i++) run(line[i]!, line[i + 1]!, 0);
  };
}

const TILES = ['95_108', '95_109', '95_110', '96_107', '96_108', '96_109', '96_110', '97_107', '97_108'];

export default {
  models: TILES.flatMap((tile) => [
    { name: `Berlayer Creek, banks in ${tile}`, tile, build: banks(tile) },
    { name: `Berlayer Creek, boardwalk in ${tile}`, tile, build: railings(tile) },
  ]),
} satisfies Landmark;
