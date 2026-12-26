/**
 * The colours of the old flats, as photos of 2022 show them: white all over, with maroon copings.
 * Until some years after 2006 the bays were beige, and the ledges and stairs ochre.
 */
import type { Paint } from '../buildings/mesh.ts';

export const plain = (colour: string): Paint => ({ facade: 'plain', colour });
export const WHITE = plain('#d8d4c8');
/** The corner bays: a touch warmer, so that they stand out from the walls beside them. */
export const BAY = plain('#d8d2c3');
/** Ledges, canopies, stairs. */
export const TRIM = plain('#d2cec3');
/** The fins of the stair bays, and the feet of walls and pillars. */
export const FIN = plain('#85847e');
export const FOOT = plain('#93958f');
export const MAROON: Paint = { facade: 'metal', colour: '#6d3833' };
export const BRICK: Paint = { facade: 'brick', colour: '#9d7d66' };
export const ROOF: Paint = { facade: 'roof', colour: '#a19a8f' };
export const FRAME = plain('#4a4540');
export const PALE_FRAME = plain('#c9c8c0');
export const GRILLE = plain('#bfc3c0');
export const CEILING = plain('#c6d0de');
export const STEEL = plain('#a7aaa9');
export const LAMP: Paint = { facade: 'plain', colour: '#e4e1d6', accent: 'lamp' };
export const glass = (n: number): Paint => ({ facade: 'curtain', colour: ['#4e5c60', '#5d6f6c', '#45525a', '#6b7a78'][n % 4]!, accent: 'aluminium', seed: n % 128 });
/** Round posts, and the edge of the flat roofs, of the flats of 1949. */
export const POST = plain('#a9adae');
export const FASCIA: Paint = { facade: 'metal', colour: '#5d6264' };
export const WALKWAY: Paint = { facade: 'roof', colour: '#9b9a94' };
