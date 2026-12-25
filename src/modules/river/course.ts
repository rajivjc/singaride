import { CatmullRomCurve3, Vector3 } from 'three';

/** Height of the water in the ground tiles. */
export const WATER = 0.8;

/** Middle of the navigable river in world metres (x, z), from the sea upstream. */
export const COURSE: [number, number][] = [
  [262, -48], [236, -14], [207, 20], [166, 62], [120, 98], [60, 110], [0, 100], [-58, 68], [-98, 10], [-114, -60],
  [-126, -130], [-150, -188], [-172, -211], [-230, -243], [-318, -289], [-380, -306], [-440, -309], [-520, -290],
  [-590, -248], [-640, -226], [-682, -243], [-708, -290], [-721, -350], [-731, -392], [-757, -420], [-800, -434], [-834, -433],
];

export const courseCurve = (): CatmullRomCurve3 =>
  new CatmullRomCurve3(COURSE.map(([x, z]) => new Vector3(x, 0, z)), false, 'centripetal');
