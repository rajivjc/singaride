import { CatmullRomCurve3, Euler, Vector3 } from 'three';
import { boatLoop, drawBumboat, drawPlainBumboat } from './boats.ts';
import { drawCruiser, drawDragonBoat, drawFerry, drawKayak, drawKayakPaddle, drawLaunch, drawPaddles, drawSweeper } from './craft.ts';
import type { Craft, Stroke, Trip } from './fleet.ts';
import type { P } from './pen.ts';

/**
 * Routes over open water, in world metres (x, z). Each lies inside the one before, or in
 * another part of the bay, so boats never meet. tests/bay-boats.test.ts checks that
 * they stay clear of shores, jetties and bridges: change a route, then run it.
 */
export const ROUTES: Record<string, P[]> = {
  // Past the Merlion, along the offices, over to Marina Bay Sands and back by the Esplanade.
  round: [
    [470, -120], [452, -30], [476, 40], [446, 100], [418, 170], [402, 250], [392, 330], [384, 420], [394, 495], [450, 545], [530, 565],
    [606, 520], [668, 480], [694, 400], [690, 300], [728, 232], [800, 200], [838, 130], [848, 50], [830, -10], [768, -50], [706, -118], [600, -128], [520, -142],
  ],
  // The same way about, further out.
  middle: [
    [520, -70], [508, 20], [506, 110], [468, 200], [446, 320], [444, 440], [500, 500], [580, 465], [640, 400], [644, 290], [690, 190], [775, 140], [794, 50], [760, -10], [680, -60], [600, -80],
  ],
  // The patrol's faster lap.
  inner: [[580, -20], [556, 80], [520, 220], [500, 340], [520, 430], [580, 380], [596, 270], [640, 170], [720, 90], [710, 20], [650, -20]],
  // Along the walls of the quiet south end.
  south: [[464, 640], [470, 672], [518, 706], [540, 684], [552, 652], [584, 636], [602, 612], [566, 598], [500, 606]],
  // Between the floating platform and the museum.
  strait: [[890, -26], [960, -30], [1020, -26], [1034, 0], [1016, 22], [960, 6], [900, 10], [878, -6]],
  // Below the Flyer and in front of the Gardens.
  reservoir: [[1290, -70], [1262, 0], [1300, 84], [1420, 126], [1560, 164], [1680, 224], [1740, 190], [1680, 90], [1560, 10], [1440, -50], [1360, -90]],
  gardens: [[1330, -20], [1330, 50], [1430, 84], [1560, 116], [1610, 110], [1540, 40], [1430, 0]],
};

/** Boats tied up at the jetties: x, z and the way the bow points, in degrees from east towards south. */
export const MOORED: [craft: string, x: number, z: number, degrees: number][] = [
  ['bumboat', 628, -153, 180],
  ['cruiser', 640, 550.2, -57],
  // At Changi Point: beside the jetty, two abreast in places, and in a row further down the creek.
  ...([[-13, 9.4], [-1, 9.6], [11, 9.3], [-9, 13.4], [4, 13.3], [-31, 6], [-33, 10], [-45, 7], [-58, 5], [-60, 9.4], [-73, 7]] as P[])
    .map(([u, v], i): [string, number, number, number] => ['ferry', 15199.8 + u * 0.737 + v * 0.676, -11542.6 + u * 0.676 - v * 0.737, (i % 3 ? 42.5 : 222.5) + ((i * 7) % 5) - 2]),
];

export const route = (name: string): CatmullRomCurve3 => new CatmullRomCurve3(ROUTES[name]!.map(([x, z]) => new Vector3(x, 0, z)), true, 'centripetal');

/** Into the water at the front as each stroke starts, back, up and forward again. */
const pull: Stroke = {
  draw: drawPaddles(),
  rate: 0.95,
  place: (turn, out) => out.makeTranslation(Math.cos(turn) * 0.24, 0.1 - Math.sin(turn) * 0.16, 0),
};
/** One blade, then the other. */
const rockPaddle: Stroke = {
  draw: drawKayakPaddle(),
  rate: 0.5,
  place: (turn, out) => out.makeRotationFromEuler(new Euler(Math.sin(turn) * 0.5, Math.cos(turn) * 0.45, 0, 'YXZ')).setPosition(0.28, 0.52, 0),
};

const kayak = (colour: string, n: number): Craft => ({ full: drawKayak(true, colour, n), plain: drawKayak(false, colour, n), length: 4.4, beam: 0.8, rock: 1.4, stroke: rockPaddle });

export const crafts = (): Record<string, Craft> => ({
  bumboat: { full: drawBumboat(true), plain: drawPlainBumboat(true), length: 14, beam: 4, rock: 1 },
  'empty-bumboat': { full: drawBumboat(), plain: drawPlainBumboat(), length: 14, beam: 4, rock: 0.6 },
  cruiser: { full: drawCruiser(true), plain: drawCruiser(false), length: 18, beam: 4.6, rock: 0.7 },
  launch: { full: drawLaunch(true), plain: drawLaunch(false), length: 9.4, beam: 2.8, rock: 1.8 },
  ferry: { full: drawFerry(true), plain: drawFerry(false), length: 11, beam: 3.2, rock: 1.1 },
  sweeper: { full: drawSweeper(true), plain: drawSweeper(false), length: 8, beam: 3.4, rock: 1.2 },
  dragon: { full: drawDragonBoat(true), plain: drawDragonBoat(false), length: 12.4, beam: 1.5, rock: 0.9, stroke: pull },
  'yellow-kayak': kayak('#c99a22', 1),
  'red-kayak': kayak('#a8382c', 2),
});

/** What the river's tiles tie up along the quays, and room for how many. */
export const BERTHS = { craft: 'empty-bumboat', most: 40 };

const evenly = (craft: string, route: CatmullRomCurve3, count: number, speed: number, first: number): Trip[] =>
  Array.from({ length: count }, (_, i) => ({ craft, route, speed, start: (first + i / count) % 1 }));

export function trips(): Trip[] {
  const [strait, reservoir] = [route('strait'), route('reservoir')];
  return [
    ...evenly('bumboat', boatLoop(), 9, 2.6, 0.039),
    ...evenly('bumboat', route('round'), 8, 3, 0.1),
    ...evenly('cruiser', route('middle'), 3, 3.4, 0.1),
    ...evenly('launch', route('inner'), 1, 5, 0.1),
    ...evenly('sweeper', route('south'), 1, 0.9, 0.2),
    { craft: 'dragon', route: reservoir, speed: 3.2, start: 0.2 },
    { craft: 'dragon', route: reservoir, speed: 3.2, start: 0.215, aside: 7 },
    ...([[0, 0], [0.012, 4], [0.03, -1.5], [0.04, 3]] as P[]).map(([start, aside], i): Trip => ({ craft: i % 2 ? 'red-kayak' : 'yellow-kayak', route: strait, speed: 1.3, start, aside })),
    ...([[0.4, 0], [0.407, 4.5], [0.418, 1]] as P[]).map(([start, aside], i): Trip => ({ craft: i % 2 ? 'yellow-kayak' : 'red-kayak', route: route('gardens'), speed: 1.4, start, aside })),
    ...MOORED.map(([craft, x, z, degrees]): Trip => {
      const a = (degrees * Math.PI) / 180;
      return { craft, speed: 0, start: 0, route: berth(x, z, Math.cos(a), Math.sin(a)) };
    }),
  ];
}

/** A route that starts where a boat is tied up and points the way it lies. */
const berth = (x: number, z: number, ux: number, uz: number): CatmullRomCurve3 =>
  new CatmullRomCurve3([new Vector3(x, 0, z), new Vector3(x + ux, 0, z + uz)]);
