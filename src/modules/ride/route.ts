import { TILE_SIZE, tileOrigin, worldToTile } from '../../world/grid.ts';
import { OVERVIEW_URL, Pictures, loadMapIndex, overviewBounds, type MapIndex } from '../screens/chart.ts';
import type { Box, Pen } from './card.ts';
import type { Line } from './trip.ts';

/** Metres. A shorter ride still shows the streets around it. */
const LEAST = 420;
/** Share of the panel left free on each side of the line. */
const ROOM = 0.13;
/** For a larger area, one coarse picture does. */
const MOST_TILES = 60;
/** Milliseconds. Without a connection the line has to do without its map. */
const LONGEST_WAIT = 6000;

export interface View {
  /** World metres at the panel's top left corner. */
  west: number;
  north: number;
  /** Pixels for each metre. */
  scale: number;
}

/** The part of the map that holds the whole ride, in the middle of the panel. */
export function viewOf(lines: readonly Line[], { width, height }: Pick<Box, 'width' | 'height'>): View {
  let [west, east, north, south] = [Infinity, -Infinity, Infinity, -Infinity];
  for (const line of lines) {
    for (let i = 0; i < line.length; i += 2) {
      [west, east] = [Math.min(west, line[i]!), Math.max(east, line[i]!)];
      [north, south] = [Math.min(north, line[i + 1]!), Math.max(south, line[i + 1]!)];
    }
  }
  if (west > east) [west, east, north, south] = [0, 0, 0, 0];
  const free = 1 - 2 * ROOM;
  const scale = Math.min((width * free) / (east - west || 1), (height * free) / (south - north || 1), Math.min(width, height) / LEAST);
  return { west: (west + east - width / scale) / 2, north: (north + south - height / scale) / 2, scale };
}

/** Moves a view that hangs over the edge of the map back onto it, as far as the ride leaves room. */
export function within(view: View, box: Pick<Box, 'width' | 'height'>, map: { x: number; z: number; width: number; height: number }, lines: readonly Line[]): View {
  const slide = (from: number, long: number, least: number, most: number, start: number, end: number): number => {
    const wanted = long > most - least ? from : Math.min(Math.max(from, least), most - long);
    const spare = long * 0.06;
    return Math.max(Math.min(wanted, start - spare), end + spare - long);
  };
  const all = (i: 0 | 1): number[] => lines.flatMap((line) => line.filter((_, at) => at % 2 === i));
  const [xs, zs] = [all(0), all(1)];
  const range = (values: number[]): [number, number] => values.reduce(([a, b], v) => [Math.min(a, v), Math.max(b, v)], [Infinity, -Infinity]);
  return {
    west: slide(view.west, box.width / view.scale, map.x, map.x + map.width, ...range(xs)),
    north: slide(view.north, box.height / view.scale, map.z, map.z + map.height, ...range(zs)),
    scale: view.scale,
  };
}

/** The line of a ride, with where it began and where it ended. */
export function routeLine(pen: Pen, lines: readonly Line[], view: View, box: Box): void {
  const at = (line: Line, i: number): [number, number] => [box.x + (line[i]! - view.west) * view.scale, box.y + (line[i + 1]! - view.north) * view.scale];
  pen.lineJoin = pen.lineCap = 'round';
  for (const [colour, wide] of [['#ffffff', 19], ['#d7263d', 10]] as const) {
    pen.strokeStyle = colour;
    pen.lineWidth = wide;
    for (const line of lines) {
      pen.beginPath();
      for (let i = 0; i < line.length; i += 2) pen.lineTo(...at(line, i));
      pen.stroke();
    }
  }
  const [first, last] = [lines[0], lines.at(-1)];
  if (!first || !last) return;
  const dot = ([x, y]: [number, number], inside: string): void => {
    for (const [colour, r] of [['#ffffff', 21], ['#1d2b26', 17], [inside, 10]] as const) {
      pen.beginPath();
      pen.arc(x, y, r, 0, Math.PI * 2);
      pen.fillStyle = colour;
      pen.fill();
    }
  };
  dot(at(first, 0), '#ffffff');
  dot(at(last, last.length - 2), '#ffc72c');
}

const inTime = <T>(work: Promise<T>): Promise<T | null> => Promise.race([work.catch(() => null), new Promise<null>((done) => setTimeout(done, LONGEST_WAIT, null))]);

let index: MapIndex | null = null;

/** Paints the streets under a ride, and its line on top. */
export async function drawRoute(pen: Pen, lines: readonly Line[], box: Box): Promise<void> {
  index ??= await inTime(loadMapIndex());
  const view = index ? within(viewOf(lines, box), box, overviewBounds(index), lines) : viewOf(lines, box);
  // Off the map there is no telling land from water.
  pen.fillStyle = '#e6e0d0';
  pen.fillRect(box.x, box.y, box.width, box.height);
  if (index) await drawMap(pen, index, view, box);
  // The streets step back a little, so that the ride stands out.
  pen.fillStyle = '#fbf6ea47';
  pen.fillRect(box.x, box.y, box.width, box.height);
  routeLine(pen, lines, view, box);
}

async function drawMap(pen: Pen, map: MapIndex, { west, north, scale }: View, box: Box): Promise<void> {
  const from = worldToTile(west, north + box.height / scale);
  const to = worldToTile(west + box.width / scale, north);
  pen.imageSmoothingQuality = 'high';
  if ((to.tx - from.tx + 1) * (to.ty - from.ty + 1) > MOST_TILES) {
    const image = Object.assign(new Image(), { src: OVERVIEW_URL });
    const ready = await inTime(image.decode().then(() => true));
    const { x, z, width, height } = overviewBounds(map);
    if (ready) pen.drawImage(image, box.x + (x - west) * scale, box.y + (z - north) * scale, width * scale, height * scale);
    return;
  }
  const pictures = new Pictures(map);
  const wanted: Promise<void>[] = [];
  let over = false;
  for (let tx = from.tx; tx <= to.tx; tx++) {
    for (let ty = from.ty; ty <= to.ty; ty++) {
      const corner = tileOrigin(tx, ty);
      const picture = pictures.at(corner.x + TILE_SIZE / 2, corner.z + TILE_SIZE / 2);
      wanted.push(picture.then((found) => {
        // On whole pixels, so that no hairlines show between them.
        const [left, top] = [Math.floor(box.x + (corner.x - west) * scale), Math.floor(box.y + (corner.z - north) * scale)];
        const side = Math.ceil(TILE_SIZE * scale) + 1;
        if (found && !over) pen.drawImage(found.image, left, top, side, side);
      }));
    }
  }
  await inTime(Promise.all(wanted));
  // One that comes later must not cover the line.
  over = true;
}
