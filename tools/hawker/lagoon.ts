/**
 * The food village by the lagoon in East Coast Park: two long roofs with stalls back to back below their
 * ridges, and small pavilions round them. The outline is mapped. From the road, photos show red tiles behind
 * trees. The rest, with where each stall and table stands, is a fair guess.
 */
import type { Site } from '../buildings/generic.ts';
import type { P, Ring } from '../buildings/shape.ts';
import { signedArea } from '../buildings/shape.ts';
import { UNDER, floor, hallAt, words } from './centres.ts';
import { corner, evenly, fans, posts, tables, tubes, wash } from './fittings.ts';
import { plain, take, type Hall } from './hall.ts';
import { cover, gable, heightAt, truss, type Cover } from './roof.ts';
import { spine } from './stall.ts';

/** Across the halls, towards the car park. The halls run from the road to the sea. */
const FRONT: P = [-0.7687, 0.6396];
const TIMBER = plain('#6a4632');
const POST = plain('#8a6a50');
const FOOT = plain('#a39c8e');
const PAVING = plain('#a77f68');
const TILES = { facade: 'tiles', colour: '#a5493a' } as const;
/** Share of the seats that people may take. */
const BUSY = 0.26;

/** A low plinth, so that no grass comes through the floor. Everything after it stands on top. */
function raised(hall: Hall): Hall {
  const up = 0.12;
  const at = hall.at.moved(0, 0, up);
  const ring = signedArea(hall.ring) > 0 ? [...hall.ring].reverse() : hall.ring;
  hall.site.mesh.walls(ring, at.y - 0.4, at.y, FOOT);
  floor({ ...hall, at }, PAVING);
  return { ...hall, at };
}

/** A square roof with four sides over a few tables. */
function pavilion(hall: Hall, first: number): void {
  const { at, long, deep, site: { mesh } } = hall;
  const [L, D, eaves] = [long / 2, deep / 2, 3.1];
  const own = at.ring(long + 1.4, deep + 1.4);
  const edge: Ring = signedArea(own) > 0 ? [...own].reverse() : own;
  mesh.floor(edge, at.y + eaves, UNDER, [], true);
  mesh.walls(edge, at.y + eaves, at.y + eaves + 0.2, TIMBER);
  mesh.pyramid(edge, at.y + eaves + 0.2, [at.x, at.y + eaves + 0.2 + D * 0.62, at.z], TILES);
  for (const v of [-D + 0.3, D - 0.3]) posts(hall, [-L + 0.3, L - 0.3], v, () => eaves + 0.05, POST, FOOT, 0, 0.26);
  tables(hall, -L + 0.4, L - 0.4, deep > 7 ? [-1.9, 1.9] : [0], first, 2.7);
  tubes(hall, [0], 0, eaves - 0.1);
}

/** `middle` turns metres of the world into those of the tile. */
export function lagoon(site: Site, at: (p: P) => P): void {
  // From the middle of the outline: metres along the halls and across them.
  const spot = (u: number, v: number): P => at([9377 - FRONT[1] * -u + FRONT[0] * v, -2174 - FRONT[0] * u + FRONT[1] * v]);
  const [long, deep] = [41.6, 13.9];
  let n = 0;
  for (const [i, v] of [-6.45, 7.45].entries()) {
    const hall = raised(hallAt(site, `lagoon${i}`, spot(3.2, v), FRONT, long, deep, 'timber', undefined, BUSY));
    const c: Cover = { long, deep, eaves: 3.5, rise: 2.5, out: 0, over: 1.1, mid: 1.6, lift: 0.7, round: false, roof: TILES, under: UNDER, steel: TIMBER, edge: TIMBER };
    const [L, D] = [long / 2, deep / 2];
    cover(site, hall.at, c);
    const us = evenly(-L + 0.4, L - 0.4, 6.8);
    for (const u of us) truss(site.details, hall.at, c, u, 6, 0.06, 3);
    for (const s of [-1, 1]) {
      gable(site, hall.at, c, s * (L - 0.1), 3.3, plain('#b59a78'));
      hall.at.box(site.mesh, s * (L - 0.1), 0, 0.2, deep, 3.05, 3.3, TIMBER, TIMBER, true);
      posts(hall, us, s * (D - 0.25), (at) => heightAt(c, at) - 0.12, POST, FOOT, -s, 0.26);
      // The name hangs at the ends towards the beach and towards the road.
      if (i) continue;
      const end = s < 0 ? hall.at.moved(-L, 0).turned() : hall.at.moved(L, 0).turned().turned().turned();
      end.box(site.mesh, 0, 0.1, 6.6, 0.1, 2.45, 3.02, plain('#7a2f28'));
      words(hall, end, 'LAGOON FOOD VILLAGE', 0, 0.12, 2.55, 0.36, { ...plain('#7a2f28'), accent: 'white' });
    }
    // Ways through halfway, wide enough for a bike.
    const [from, to] = [-L + 2.4, L - 2.4];
    n = spine(hall, 0, from, to, n, { group: 6, gap: 3.4 });
    take(hall, 0, 0, 1.2, D);
    for (const s of [-1, 1]) {
      corner(hall, -L / 2, s * (D - 0.9), -s);
      wash(hall, L / 2, s * (D - 0.9), -s);
      tables(hall, -L + 0.6, L - 0.6, [s * 5.3], i * 40 + (s > 0 ? 3 : 20), 2.55, true);
      fans(hall, evenly(-L + 3, L - 3, 7), s * 5, heightAt(c, 5) - 0.1);
      tubes(hall, evenly(-L + 3, L - 3, 7), s * 4, 3.6);
    }
  }
  for (const [i, [u, v, l, d]] of ([[3.8, -18.4, 9.6, 8.4], [12.5, 17.8, 8, 6], [-26.2, 14, 7.4, 6.4], [-27, 3, 6.8, 6]] as const).entries()) {
    pavilion(raised(hallAt(site, `lagoon-pavilion${i}`, spot(u, v), FRONT, l, d, 'timber', undefined, BUSY)), 70 + i * 7);
  }
}
