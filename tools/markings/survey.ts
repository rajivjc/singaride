/** Reads data/markings, LTA's survey of what is painted on the roads, into world metres. */
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { parseTileId, tileOrigin } from '../../src/world/grid.ts';
import { Path } from './line.ts';
import type { Point } from './road.ts';

export interface PaintedLine {
  code: string;
  level: number;
  path: Path;
}

export interface PaintedMark {
  /** LTA's arrow code, or the word itself. */
  code: string;
  level: number;
  at: Point;
  /** Degrees clockwise from north, the way the traffic goes. */
  bearing: number;
}

export interface Crossing {
  signal: boolean;
  a: Point;
  b: Point;
}

export interface Survey {
  lines: PaintedLine[];
  arrows: PaintedMark[];
  words: PaintedMark[];
  crossings: Crossing[];
}

interface File {
  lines: [string, number, ...number[]][];
  arrows: [string, number, number, number, number][];
  words: [string, number, number, number, number][];
  crossings: [number, ...number[]][];
}

export async function readSurvey(folder: string): Promise<Survey> {
  const out: Survey = { lines: [], arrows: [], words: [], crossings: [] };
  for (const name of (await readdir(folder)).filter((f) => f.endsWith('.json')).sort()) {
    const { tx, ty } = parseTileId(name.slice(0, -5));
    const origin = tileOrigin(tx, ty);
    const file = JSON.parse(await readFile(join(folder, name), 'utf8')) as File;
    const points = (v: number[]): Point[] => {
      const p: Point[] = [];
      for (let i = 0; i < v.length; i += 2) p.push([origin.x + v[i]! / 100, origin.z + v[i + 1]! / 100]);
      return p;
    };
    const mark = ([code, level, bearing, ...at]: File['arrows'][number]): PaintedMark => ({ code, level, bearing, at: points(at)[0]! });
    for (const [code, level, ...v] of file.lines) {
      const path = new Path(points(v));
      if (path.points.length > 1) out.lines.push({ code, level, path });
    }
    out.arrows.push(...file.arrows.map(mark));
    out.words.push(...file.words.map(mark));
    for (const [signal, ...v] of file.crossings) {
      const [a, b] = [points(v)[0]!, points(v).at(-1)!];
      // One in LTA's data starts where it ends, and can't be painted.
      if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.5) out.crossings.push({ signal: signal === 1, a, b });
    }
  }
  return out;
}
