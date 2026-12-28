/**
 * What the plain buildings round Labrador Park look like: the offices and the mall at the end of Alexandra Road,
 * the old power station with its tanks, the substation, and the low white houses of the park.
 *
 * From street photos of April 2023: colours and storeys along Pasir Panjang Road and Alexandra Road. Labrador Tower
 * was still being built then. Its height, 177 m on 34 floors, is the one that the Council on Tall Buildings gives.
 * Guessed: the backs, and all heights that aren't said to be measured on the map.
 */
import type { Landmark } from './index.ts';

type Correction = NonNullable<Landmark['corrections']>[string];
type Look = NonNullable<Correction['look']>;

const flat = { kind: 'block', street: null, roof: 'flat', roofColour: '#9b9a94', green: false, banners: false } satisfies Look;
const same = (ids: string[], correction: Correction): Record<string, Correction> => Object.fromEntries(ids.map((id) => [id, correction]));
const why = 'Seen from the road in photos of 2023';

const WHITE_HALL: Correction = { look: { ...flat, wall: 'ribbon', colour: '#dfe0db', accent: 'charcoal' }, why };
const CREAM_HALL: Correction = { height: 20, floors: 4, look: { ...flat, wall: 'slots', colour: '#d9d3bf', accent: 'charcoal', furniture: false }, why: 'A cream hall with long slots under its roof, for the substation and its stores' };
const BRICK_HALL: Correction = { look: { ...flat, wall: 'brick', colour: '#9a5b48', accent: 'charcoal', furniture: false }, why: 'The old power station is red brick in photos from the road' };
const tank = (colour: string, height: number): Correction => ({ height, look: { ...flat, wall: 'metal', colour, accent: 'aluminium', roofColour: colour, furniture: false }, why: 'An oil tank of the old power station' });
const VILLA: Correction = { look: { kind: 'house', wall: 'colonial', colour: '#e3e0d6', accent: 'charcoal', street: null, roof: 'hip', roofColour: '#8a5342', banners: false, home: true }, why: 'A house of the colonial years: white walls under a broad tiled roof' };
const LOW = (height: number, roofColour = '#8c5b48'): Correction => ({ height, floors: 1, look: { kind: 'block', wall: 'punched', colour: '#d8d4c8', accent: 'timber', street: null, roof: 'hip', roofColour, banners: false }, why: 'A low building among the trees, not a city block' });

export default {
  corrections: {
    ff54c86f: { height: 177, floors: 34, look: { ...flat, kind: 'tower', wall: 'curtain', colour: '#8ea9b1', accent: 'aluminium' }, why: 'Labrador Tower, 34 floors, finished in 2024' },
    '6c998b46': { look: { ...flat, kind: 'tower', wall: 'ribbon', colour: '#e0e3e3', accent: 'blue' }, why: 'White, with bands of light blue glass' },
    ad494d4e: { height: 13, floors: 3, look: { ...flat, wall: 'curtain', colour: '#93b9c2', accent: 'aluminium' }, why: 'The mall has a curved front of blue-green glass' },
    '028c8599': { look: { ...flat, wall: 'slots', colour: '#d6d6d1', accent: 'charcoal' }, why: 'A white building for parking, with long openings' },
    ea796257: { height: 85, look: { ...flat, kind: 'tower', wall: 'strata', colour: '#3f5663', accent: 'charcoal' }, why: 'Dark blue glass behind long louvres' },
    babde18e: { height: 34, look: { ...flat, wall: 'strata', colour: '#3f5663', accent: 'charcoal' }, why: 'Dark blue glass behind long louvres' },
    ...same(['446ecf57', 'aa98051f'], { look: { ...flat, wall: 'ribbon', colour: '#dcdeda', accent: 'charcoal' }, why: 'White, with long bands of windows' }),
    ...same(['a7f5aed4', '0d07b54c', 'b91786b3', '8d51bb89', '54aae123'], CREAM_HALL),
    ...same(['46ed48c3', '802567a1', 'bcfa1538', '7ff7c055', '5882d653', '195c3c6d', '45193946'], BRICK_HALL),
    ...same(['c19ba4ce', 'fa2d16dd', '04d32298'], tank('#5f8d92', 14)),
    ...same(['2ccad505', 'bb246277', 'de4cecaa'], tank('#8f8f8a', 11)),
    '259cbdfe': tank('#c98a2b', 11),
    '3d849e2b': tank('#5f8d92', 11),
    ...same(['fa92e927', '6a6c13bc', 'f5525277', '6b7eabd2', '704f798c', '952e45cd', 'eacbe20c', '25cd9266', 'a9922518', 'e182a0bd', 'f71dd51c'], WHITE_HALL),
    '73df92b5': { height: 9, floors: 2, ...VILLA },
    '6ef73b1f': { height: 9, floors: 2, ...VILLA },
    '9f46350c': LOW(6),
    '012e2fab': LOW(4),
    '5e7249a5': LOW(5.5, '#77736b'),
    '33d1bce6': LOW(5, '#77736b'),
    '6cec1fd4': LOW(4),
    '31c58417': LOW(5, '#77736b'),
    be126122: { height: 9, floors: 2, look: { ...flat, wall: 'ribbon', colour: '#dcdad2', accent: 'charcoal' }, why: 'A white building of two floors by the car park' },
    ...same(['0e99776e', '4f475edd', '0301fdc9', '146c983d', 'e391c435', '954863f6'], { height: 8, floors: 2, look: { kind: 'block', wall: 'arcade', colour: '#e2dfd6', accent: 'charcoal', street: null, roof: 'hip', roofColour: '#c0633d', banners: false }, why: 'The old golf club: white walls under orange tiles in photos of 2019' }),
  },
} satisfies Landmark;
