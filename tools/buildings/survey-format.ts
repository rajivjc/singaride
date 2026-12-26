/**
 * How a real building is written down, so that the builder can draw it. One file for
 * each street, `surveys/<street>.json`, holds a `Street`. surveys.ts reads and checks them.
 *
 * All sizes are metres and all colours are #rrggbb: the paint itself, as it would look on
 * a colour card, not as it looks in shade or full sun. Leave out what you don't know.
 */
import type { Correction } from './city.ts';

export interface Street {
  street: string;
  /** What the street itself looks like: trees, hedges, railings, bus stops, kerbs. For people to read. */
  notes?: string[];
  /** By the first eight characters of the building's id in data/map/buildings. A building may be in one file only. */
  buildings: Record<string, Building>;
}

/** How something is known. `text` is a page that says so without showing it. */
export type Known = 'photo' | 'text' | 'guess';

/** Also takes every field of corrections.json: height, base, floors, hide, ignoreParts, look and so on. */
export interface Building extends Omit<Correction, 'why'> {
  name?: string;
  address?: string;
  /** What it looks like, in one or two sentences, so that somebody else could check it against a photo. */
  front: string;
  /** How each fact is known. Anything left out counts as a guess. */
  known: Partial<Record<'height' | 'storeys' | 'colours' | 'front' | 'ground' | 'sides' | 'roof' | 'edge', Known>>;
  /** Links, each with the month or year of the picture in front: "2026-02 https://...". */
  sources: string[];
  /** A kind of building from types.ts that this one is like. The fields here win over the kind's. */
  like?: string;
  /** Its walls. The first design whose `faces` fits a wall is used. One without `faces` is for all others that face a street. */
  design?: Design[];
  /** Walls that no design fits: `plain` has small windows, `blank` none, `same` repeats the last design. Plain when left out. */
  sides?: 'plain' | 'blank' | 'same';
  /** What shows above the roof edge. */
  top?: Top;
  /** Walls, railings and hedges on the edge of the plot. */
  edge?: Edge[];
  /** A garden wall of this colour, with a hedge or a railing and one gate, wherever there is room before the pavement. For flats; houses get one from `look.home`. */
  plotWall?: string;
}

/**
 * One wall. Give either `floors`, or `sections` side by side with floors of their own.
 * Anything that a section or a floor leaves out is taken from the design.
 */
export interface Design extends Paints {
  /** A street's name, a compass point (north, north-east, ...), "a main road", "a street", "a back lane", or several in a list. */
  faces?: string | string[];
  /** From the ground up. When their heights don't add up to the building's, the ones that repeat are stretched. */
  floors?: Floor[];
  /** From left to right, as seen from outside. */
  sections?: Section[];
}

export interface Paints {
  wall?: string;
  /** Frames, ledges and columns. */
  trim?: string;
  glass?: string;
  finish?: 'paint' | 'tiles' | 'stone' | 'brick' | 'metal' | 'concrete';
  /** From the middle of one window to the next. 4 when left out. */
  bay?: number;
  /** Solid wall at the left and right ends, before the first window. */
  ends?: [number, number];
  /** Upright ribs or columns between the bays, from the floor above the ground floor to the top. */
  ribs?: { wide: number; out: number; colour?: string; every?: number };
}

export interface Section extends Paints {
  /** Metres, or a share of what is left over, such as "1/3". Left out: an equal part of what is left. */
  wide?: number | string;
  floors?: Floor[];
  /** How far it stands out from the wall. Negative stands back. */
  out?: number;
  /** How far it goes up past the roof edge, as stair towers do. */
  rise?: number;
}

export interface Floor extends Omit<Paints, 'ribs'> {
  /** Floor to floor. */
  height: number;
  /** How many storeys in a row look like this. */
  times?: number;
  /**
   * On upper floors:
   *   holes      a window in every bay
   *   strip      one long window from end to end
   *   glass      glass from floor to floor, with thin frames
   *   louvres    slats across, as in front of air-conditioners and corridors
   *   openings   holes without glass, as in car parks and air wells
   *   balconies  a balcony in every bay, with a glass door behind it
   *   blank      wall only
   * On the ground floor:
   *   shops      shop fronts, with invented names
   *   lobby      tall glass with a hall behind it
   *   arcade     round arches with a walkway behind them
   *   columns    a walkway behind square columns, with shops or a lobby at the back
   *   shutters   roller shutters
   *   openings and blank, as above
   */
  kind: 'holes' | 'strip' | 'glass' | 'louvres' | 'openings' | 'balconies' | 'blank' | 'shops' | 'lobby' | 'arcade' | 'columns' | 'shutters';
  /** The window: its width (not for strips), its height, and how high its sill is above the floor. */
  window?: { wide?: number; high?: number; sill?: number };
  /** Panes across and up in one window, or in one bay of glass. */
  panes?: [number, number];
  /** How far the glass is set back. */
  deep?: number;
  /** Round tops. */
  arch?: boolean;
  /** A slab over the windows, against sun and rain, or under them. For balconies, the edge of their floor. On a shophouse with shutters, one at the sill colours the row of tiles over the five-foot way, and `out: 0` leaves that row out. */
  ledge?: { out: number; high?: number; colour?: string; at?: 'top' | 'sill'; /** One slab along the whole row, which is also cheaper to draw than one for each window. */ whole?: boolean };
  /** Wooden shutters or panels beside each window. */
  shutters?: string;
  /** How far this floor and all above it stand out over the one below. */
  over?: number;
  /** Behind columns or an arcade: a hall with glass doors, or a plain wall with a door in it. A hall when left out. */
  back?: 'lobby' | 'wall';
  /** Behind balconies: panels of this colour, such as folding shutters, that hide most of the glass. */
  panels?: string;
  /** Colours for single windows or panels, dealt out by chance, as on chequered fronts. On a `blank` floor each bay is a panel. */
  mix?: string[];
  /** On a `blank` floor with `mix`: cuts every panel from corner to corner into two colours. */
  slant?: boolean;
  /** A canopy over the pavement: how far out. */
  canopy?: number;
  /** A name board, with an invented name: how high the letters are. */
  sign?: number;
}

export interface Top {
  /** The low wall round the roof. */
  parapet?: { high: number; colour?: string };
  /** A slab or moulding that sticks out at the roof edge. */
  cornice?: { out: number; high: number; colour?: string };
  /** A band in another colour round the uppermost metres. */
  band?: { high: number; colour: string };
}

export interface Edge {
  /** `slats` is a fence of flat upright boards or bars, close together. */
  kind: 'wall' | 'railing' | 'hedge' | 'slats' | 'wall and railing' | 'wall and hedge';
  /** Points along it as [latitude, longitude], to five decimals. */
  line: [number, number][];
  high: number;
  colour?: string;
  /** Of the bars, slats, slots and gates. */
  metal?: string;
  /** How high the solid part under a railing, slats or a hedge is. */
  low?: number;
  /** Big leaves in raised stone, one after another along a wall. */
  pattern?: 'leaves';
  /** Openings with bars across, cut into a wall at even distances. */
  slots?: { every: number; wide: number };
  /** Square posts along it, with a flat cap. */
  posts?: { every: number; wide: number; high: number; colour?: string };
  /**
   * Gates: how far along the line in metres, and how wide. `leaf` is what closes it:
   * a `sliding` gate of bars, two `iron` wings, a `solid` door, or an `open` way in.
   */
  gates?: { at: number; wide: number; high?: number; leaf?: 'sliding' | 'iron' | 'solid' | 'open'; colour?: string; posts?: string }[];
}
