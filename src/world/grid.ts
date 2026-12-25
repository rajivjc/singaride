/**
 * The island-wide grid. See docs/interfaces.md, section 1.
 *
 * Three frames, all in metres:
 *   SVY21  E east, N north (EPSG:3414, the frame LTA and SLA data use)
 *   world  x east, y up, z south, origin at the south-west corner of tile 117_117
 *   local  world, but relative to a tile's north-west corner
 */

export const TILE_SIZE = 256;

/** SVY21 position of the world origin. A tile corner, near the Padang. */
export const ORIGIN_E = 117 * TILE_SIZE;
export const ORIGIN_N = 117 * TILE_SIZE;

/**
 * Tile range, inclusive. Covers Tuas to Pulau Tekong and Woodlands to Pulau
 * Senang. Pedra Branca, 35 km further out to sea, is left off.
 */
export const GRID = { minX: 0, maxX: 223, minY: 0, maxY: 199 } as const;

export interface TileCoord {
  tx: number;
  ty: number;
}

export const tileId = (tx: number, ty: number): string => `${tx}_${ty}`;

export function parseTileId(id: string): TileCoord {
  const m = /^(\d+)_(\d+)$/.exec(id);
  if (!m) throw new Error(`Bad tile id "${id}"`);
  return { tx: Number(m[1]), ty: Number(m[2]) };
}

export const inGrid = (tx: number, ty: number): boolean =>
  tx >= GRID.minX && tx <= GRID.maxX && ty >= GRID.minY && ty <= GRID.maxY;

export const svy21ToTile = (e: number, n: number): TileCoord => ({
  tx: Math.floor(e / TILE_SIZE),
  ty: Math.floor(n / TILE_SIZE),
});

export const svy21ToWorld = (e: number, n: number): { x: number; z: number } => ({
  x: e - ORIGIN_E,
  z: ORIGIN_N - n,
});

export const worldToSvy21 = (x: number, z: number): { e: number; n: number } => ({
  e: x + ORIGIN_E,
  n: ORIGIN_N - z,
});

/** World position of a tile's north-west corner, which is its local origin. */
export const tileOrigin = (tx: number, ty: number): { x: number; z: number } =>
  svy21ToWorld(tx * TILE_SIZE, (ty + 1) * TILE_SIZE);

/**
 * Tile under a world position. Tiles are half-open in local coordinates,
 * [0, 256), so a point on a shared edge belongs to the tile east or south of it.
 */
export const worldToTile = (x: number, z: number): TileCoord => ({
  tx: Math.floor(x / TILE_SIZE) + ORIGIN_E / TILE_SIZE,
  ty: ORIGIN_N / TILE_SIZE - 1 - Math.floor(z / TILE_SIZE),
});

// Transverse Mercator on the WGS84 ellipsoid with the SVY21 parameters.
const A = 6378137;
const F = 1 / 298.257223563;
const E2 = F * (2 - F);
const EP2 = E2 / (1 - E2);
const LAT0 = ((1 + 22 / 60) * Math.PI) / 180;
const LON0 = ((103 + 50 / 60) * Math.PI) / 180;
const FALSE_E = 28001.642;
const FALSE_N = 38744.572;

const M0 = 1 - E2 / 4 - (3 * E2 ** 2) / 64 - (5 * E2 ** 3) / 256;

function meridianArc(lat: number): number {
  return (
    A *
    (M0 * lat -
      ((3 * E2) / 8 + (3 * E2 ** 2) / 32 + (45 * E2 ** 3) / 1024) * Math.sin(2 * lat) +
      ((15 * E2 ** 2) / 256 + (45 * E2 ** 3) / 1024) * Math.sin(4 * lat) -
      ((35 * E2 ** 3) / 3072) * Math.sin(6 * lat))
  );
}

const ARC0 = meridianArc(LAT0);

/** WGS84 degrees to SVY21 metres. */
export function wgs84ToSvy21(latDeg: number, lonDeg: number): { e: number; n: number } {
  const lat = (latDeg * Math.PI) / 180;
  const sin = Math.sin(lat);
  const cos = Math.cos(lat);
  const nu = A / Math.sqrt(1 - E2 * sin * sin);
  const t = Math.tan(lat) ** 2;
  const c = EP2 * cos * cos;
  const a = ((lonDeg * Math.PI) / 180 - LON0) * cos;
  return {
    e: FALSE_E + nu * (a + ((1 - t + c) * a ** 3) / 6),
    n:
      FALSE_N +
      meridianArc(lat) -
      ARC0 +
      nu * Math.tan(lat) * (a ** 2 / 2 + ((5 - t + 9 * c + 4 * c * c) * a ** 4) / 24),
  };
}

/** SVY21 metres to WGS84 degrees. */
export function svy21ToWgs84(e: number, n: number): { lat: number; lon: number } {
  // The forward projection is almost linear over Singapore, so a few
  // fixed-point corrections converge to well under a millimetre.
  let lat = LAT0 + (n - FALSE_N) / A;
  let lon = LON0 + (e - FALSE_E) / A;
  for (let i = 0; i < 6; i++) {
    const p = wgs84ToSvy21((lat * 180) / Math.PI, (lon * 180) / Math.PI);
    lat += (n - p.n) / A;
    lon += (e - p.e) / A;
  }
  return { lat: (lat * 180) / Math.PI, lon: (lon * 180) / Math.PI };
}
