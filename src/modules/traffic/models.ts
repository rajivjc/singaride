import type { BufferGeometry } from 'three';
import { unflatten, type Flat } from '../../workshop/shapes.ts';
import { bus, lorry, motorbike } from './big.ts';
import { carParts, type Detail } from './cars.ts';
import { KINDS, type KindName } from './catalogue.ts';

export type ModelName = KindName | 'bike';
export type Models = Record<ModelName, Record<Detail, BufferGeometry>>;
export const DETAILS: readonly Detail[] = ['near', 'mid', 'far', 'tiny'];

/** From what src/workshop/ made with `buildModels` in the background. */
export function readModels(flat: Record<string, Flat[]>): Models {
  return Object.fromEntries(Object.entries(flat).map(([name, levels]) => [name, Object.fromEntries(levels.map((g, i) => [DETAILS[i], unflatten(g)]))])) as Models;
}

/** Makes every vehicle at every level of detail. */
export function buildModels(): Models {
  const make = (name: ModelName, detail: Detail): BufferGeometry => {
    if (name === 'bus' || name === 'decker') return bus(name, detail);
    if (name === 'lorry') return lorry(detail);
    if (name === 'motorbike' || name === 'bike') return motorbike(detail, name === 'motorbike');
    return carParts.car(name, detail);
  };
  const names: ModelName[] = [...(Object.keys(KINDS) as KindName[]), 'bike'];
  return Object.fromEntries(names.map((n) => [n, Object.fromEntries(DETAILS.map((d) => [d, make(n, d)]))])) as Models;
}

/** Paint, as sRGB hex and how common it is. Singapore's cars are mostly white, grey and black. */
const CARS: [string, number][] = [['#cfcfcb', 26], ['#17181a', 20], ['#6d7175', 18], ['#a9adb0', 13], ['#24384f', 7], ['#7a1518', 6], ['#3b4146', 5], ['#8a7a63', 2], ['#2d4a3c', 1.5], ['#b8641c', 1]];
export const PAINTS: Record<ModelName, [string, number][]> = {
  hatch: CARS, saloon: CARS, suv: CARS, mpv: CARS,
  taxi: [['#1457a8', 52], ['#c9a800', 14], ['#a8191c', 13], ['#c9cbc9', 9], ['#1a1b1d', 7], ['#b06a14', 5]],
  van: [['#cfcfcb', 78], ['#a9adb0', 14], ['#24384f', 5], ['#8c1a1c', 3]],
  lorry: [['#cfcfcb', 55], ['#2a4c8a', 30], ['#a9adb0', 15]],
  bus: [['#5f8a3a', 88], ['#9c1f24', 7], ['#5b2a72', 5]],
  decker: [['#5f8a3a', 88], ['#9c1f24', 7], ['#5b2a72', 5]],
  motorbike: [['#17181a', 25], ['#0f9d6b', 20], ['#c7417b', 14], ['#1457a8', 14], ['#a8191c', 14], ['#cfcfcb', 13]],
  bike: [['#17181a', 40], ['#a8191c', 20], ['#1457a8', 20], ['#cfcfcb', 20]],
};
