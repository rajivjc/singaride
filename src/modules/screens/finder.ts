import { downloads } from '../../core/download.ts';
import { PLACES, type Place } from './places.ts';

export type SpotKind = 'station' | 'building';

/** `public/screens/map/find.json`, written by tools/screens/find.ts. */
export interface FindIndex {
  /** Street names. */
  names: string[];
  /** Name or -1, 1 for a road, height in metres of a bridge or -1, then x and z in half metres, as steps from the last point. */
  lines: number[][];
  spots: [name: string, x: number, z: number, kind: SpotKind][];
}

export type FoundKind = 'place' | 'street' | SpotKind;
export interface Found {
  kind: FoundKind;
  name: string;
  x: number;
  z: number;
  /** Set for a place. */
  place?: Place;
}

interface Line {
  name: string | null;
  road: boolean;
  y?: number;
  /** x and z in world metres. */
  points: Float32Array;
}

/** A point on a street or path. */
export interface OnLine {
  x: number;
  z: number;
  y?: number;
  name: string | null;
  /** Metres from the point asked about. */
  away: number;
  /** Along the line, one way or the other. */
  heading: number;
}

/** Text along a street, on a stretch that is straight enough. */
export interface StreetLabel {
  name: string;
  x: number;
  z: number;
  /** Radians on the map, never upside down. */
  angle: number;
  /** Metres it may take up. */
  length: number;
  road: boolean;
}

const RANK: Record<FoundKind, number> = { place: 0, station: 1, street: 2, building: 3 };
/** Written either way, in the map data and by people. */
const SHORT: Record<string, string[]> = {
  st: ['street', 'saint'], rd: ['road'], ln: ['lane'], ave: ['avenue'], blvd: ['boulevard'], dr: ['drive'],
  jln: ['jalan'], lor: ['lorong'], sq: ['square'], ctr: ['centre', 'center'], centre: ['center'], center: ['centre'],
};
const SMALL_WORDS = new Set(['the', 'of', 'at', 'and', 'in', 'to']);
const MOST = 12;
/** Metres. A named place or station this close gives its name to a spot. */
const AT = 45;
const NEAR = 90;

function words(text: string): string[] {
  const plain = text.normalize('NFD').replace(/\p{M}/gu, '').replace(/['’]/g, '').toLowerCase();
  return plain.match(/[\p{L}\p{N}]+/gu) ?? [];
}

const begins = (word: string, typed: string): boolean =>
  word.startsWith(typed) || !!SHORT[typed]?.some((long) => word.startsWith(long)) || !!SHORT[word]?.some((long) => long.startsWith(typed));

/** Whether `typed` begins `word` with one letter wrong, missing, extra or swapped. */
export function nearly(typed: string, word: string): boolean {
  if (typed.length < 4) return false;
  let i = 0;
  while (i < typed.length && typed[i] === word[i]) i++;
  if (i === 0) return false;
  const rest = (a: number, b: number): boolean => word.startsWith(typed.slice(i + a), i + b);
  return rest(1, 1) || rest(1, 0) || rest(0, 1) || (typed[i] === word[i + 1] && typed[i + 1] === word[i] && rest(2, 2));
}

interface Entry extends Found {
  words: string[];
  /** "mbs" finds Marina Bay Sands, and "gbtb" Gardens by the Bay. */
  initials: string[];
  about: string[];
}

/** Finds places by name, and the nearest street to a point. */
export class Finder {
  readonly labels: StreetLabel[];
  readonly stations: Found[];
  private readonly lines: Line[];
  private readonly entries: Entry[];

  constructor({ names, lines, spots }: FindIndex) {
    this.lines = lines.map(([name, road, y, ...steps]) => {
      const points = new Float32Array(steps.length);
      let [x, z] = [0, 0];
      for (let i = 0; i < steps.length; i += 2) {
        points[i] = (x += steps[i]!) / 2;
        points[i + 1] = (z += steps[i + 1]!) / 2;
      }
      return { name: names[name!] ?? null, road: road === 1, y: y! < 0 ? undefined : y, points };
    });
    this.labels = this.findLabels();

    const entry = (found: Found, about = ''): Entry => {
      const all = words(found.name);
      return {
        ...found, words: all, about: words(about),
        initials: [all.map((w) => w[0]).join(''), all.filter((w) => !SMALL_WORDS.has(w)).map((w) => w[0]).join('')],
      };
    };
    const taken = new Set(PLACES.map((p) => p.name.toLowerCase()));
    this.entries = PLACES.map((place) => entry({ kind: 'place', name: place.name, x: place.x, z: place.z, place }, place.about));
    for (const [name, x, z, kind] of spots) {
      // The place itself, under its full name.
      if (taken.has(name.toLowerCase()) || PLACES.some((p) => name.startsWith(`${p.name} `) && kind === 'building' && Math.hypot(p.x - x, p.z - z) < 150)) continue;
      this.entries.push(entry({ kind, name: kind === 'station' ? `${name} MRT` : name, x, z }, kind === 'station' ? 'station' : ''));
    }
    this.stations = this.entries.filter((e) => e.kind === 'station');
    for (const name of names) {
      if (taken.has(name.toLowerCase())) continue;
      const middle = this.middleOf(name);
      if (middle) this.entries.push(entry({ kind: 'street', name, ...middle }));
    }
  }

  /** The best matches first. */
  search(query: string): Found[] {
    const typed = words(query);
    if (!typed.length) return [];
    const scored: { entry: Entry; score: number }[] = [];
    for (const entry of this.entries) {
      const has = (among: string[]) => (t: string): boolean => among.some((w) => begins(w, t));
      const score = typed.every(has(entry.words)) ? (begins(entry.words[0]!, typed[0]!) ? 0 : 1)
        : typed.length === 1 && typed[0]!.length > 1 && entry.initials.includes(typed[0]!) ? 1
        : typed.every(has([...entry.words, ...entry.about])) ? 2
        : typed.every((t) => entry.words.some((w) => begins(w, t) || nearly(t, w))) ? 3
        : null;
      if (score !== null) scored.push({ entry, score });
    }
    scored.sort((a, b) => a.score - b.score || RANK[a.entry.kind] - RANK[b.entry.kind] || a.entry.name.length - b.entry.name.length || a.entry.name.localeCompare(b.entry.name));
    return scored.slice(0, MOST).map(({ entry: { kind, name, x, z, place } }) => ({ kind, name, x, z, place }));
  }

  /** The nearest point on a street or path, or on the one street asked for. */
  nearest(x: number, z: number, only?: (line: { name: string | null; road: boolean }) => boolean): OnLine | null {
    let best: OnLine | null = null;
    for (const line of this.lines) {
      if (only && !only(line)) continue;
      const { points: p } = line;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const [ax, az, dx, dz] = [p[i]!, p[i + 1]!, p[i + 2]! - p[i]!, p[i + 3]! - p[i + 1]!];
        const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        const [px, pz] = [ax + dx * t, az + dz * t];
        const away = Math.hypot(px - x, pz - z);
        if (best && away >= best.away) continue;
        best = { x: px, z: pz, y: line.y, name: line.name, away, heading: Math.atan2(dx, -dz) };
      }
    }
    return best;
  }

  /** What people would call this spot. */
  nameOf(x: number, z: number): string {
    let known: Entry | null = null;
    let closest = NEAR;
    for (const entry of this.entries) {
      if (entry.kind !== 'place' && entry.kind !== 'station') continue;
      const away = Math.hypot(entry.x - x, entry.z - z);
      if (away < closest) [known, closest] = [entry, away];
    }
    if (known && closest < AT) return known.name;
    const street = this.nearest(x, z, ({ name }) => name !== null);
    if (street && street.away < 14) return street.name!;
    if (known) return `Near ${known.name}`;
    if (street && street.away < 200) return `Near ${street.name!}`;
    return 'This spot';
  }

  private middleOf(name: string): { x: number; z: number } | null {
    let [sum, x, z] = [0, 0, 0];
    const own = this.lines.filter((l) => l.name === name);
    for (const { points: p } of own) {
      for (let i = 0; i + 3 < p.length; i += 2) {
        const length = Math.hypot(p[i + 2]! - p[i]!, p[i + 3]! - p[i + 1]!);
        sum += length;
        x += ((p[i]! + p[i + 2]!) / 2) * length;
        z += ((p[i + 1]! + p[i + 3]!) / 2) * length;
      }
    }
    return sum > 0 ? this.nearest(x / sum, z / sum, (l) => l.name === name) : null;
  }

  private findLabels(): StreetLabel[] {
    const labels: StreetLabel[] = [];
    for (const { name, road, points: p } of this.lines) {
      if (!name) continue;
      let from = 0;
      let along = 0;
      const add = (to: number): void => {
        const [dx, dz] = [p[to]! - p[from]!, p[to + 1]! - p[from + 1]!];
        const length = Math.hypot(dx, dz);
        if (length < 25) return;
        let angle = Math.atan2(dz, dx);
        if (angle > Math.PI / 2) angle -= Math.PI;
        if (angle <= -Math.PI / 2) angle += Math.PI;
        labels.push({ name, road, length, angle, x: p[from]! + dx / 2, z: p[from + 1]! + dz / 2 });
      };
      for (let i = 0; i + 3 < p.length; i += 2) {
        const step = Math.hypot(p[i + 2]! - p[i]!, p[i + 3]! - p[i + 1]!);
        const chord = Math.hypot(p[i + 2]! - p[from]!, p[i + 3]! - p[from + 1]!);
        if (i > from && chord < (along + step) * 0.99) {
          add(i);
          from = i;
          along = 0;
        }
        along += step;
      }
      add(p.length - 2);
    }
    return labels.sort((a, b) => b.length - a.length);
  }
}

let loading: Promise<Finder> | null = null;

/** Fetched when first wanted. After a failure, the next call tries again. */
export function loadFinder(): Promise<Finder> {
  loading ??= downloads.json('screens/map/find.json').then((index) => new Finder(index as FindIndex), (error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}
