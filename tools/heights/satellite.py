"""Step 2. Read the satellite heights inside every building outline."""

import sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import pyarrow.parquet as pq
import rasterio
import shapely
from pyproj import Transformer
from rasterio.features import rasterize
from rasterio.transform import Affine

from download import CACHE, YEARS, raw_path

COLUMNS = ("size", "mean", "p25", "p50", "p75", "p90", "max", "presence", "count")


def outlines():
    shapes = shapely.from_wkb(pq.read_table(raw_path("building"), columns=["geometry"])["geometry"].to_numpy(zero_copy_only=False))
    to_utm = Transformer.from_crs(4326, 32648, always_xy=True)
    return shapely.transform(shapes, lambda at: np.column_stack(to_utm.transform(at[:, 0], at[:, 1])))


def read_tile(path):
    shapes = outlines()
    box = shapely.bounds(shapes)
    with rasterio.open(path) as tile:
        west, south, east, north = tile.bounds
        here = np.flatnonzero((box[:, 2] > west) & (box[:, 0] < east) & (box[:, 3] > south) & (box[:, 1] < north))
        if not len(here):
            return np.empty((0, 1 + len(COLUMNS)))
        # One sample a metre is plenty: the pictures show about 4 m.
        n = tile.width // 2
        label = rasterize(((shapes[i], k + 1) for k, i in enumerate(here)), out_shape=(n, n), transform=Affine(1, 0, west, 0, -1, north), dtype="int32").ravel()
        at = np.flatnonzero(label)
        label = label[at]
        count, height, presence = (np.maximum(tile.read(band, out_shape=(n, n)).ravel()[at], 0) for band in (1, 2, 3))
    order = np.lexsort((height, label))
    label, height, presence, count = label[order], height[order], presence[order], count[order]
    start = np.r_[0, np.flatnonzero(np.diff(label)) + 1]
    size = np.diff(np.r_[start, len(label)])
    share = lambda f: height[start + np.minimum((size * f).astype(int), size - 1)]
    mean = lambda band: np.add.reduceat(band, start) / size
    return np.column_stack([here[label[start] - 1], size, mean(height), share(0.25), share(0.5), share(0.75), share(0.9), share(1), mean(presence), mean(count)])


def read_year(year):
    """One row per building, in the map's order. An outline on two tiles takes the tile with more of it."""
    out = np.full((pq.read_metadata(raw_path("building")).num_rows, len(COLUMNS)), np.nan)
    tiles = sorted((CACHE / str(year)).glob("*.tif"), key=lambda p: p.stat().st_size, reverse=True)
    # Each tile takes about 3 GB of memory.
    with ProcessPoolExecutor(3) as pool:
        for rows in pool.map(read_tile, tiles):
            index = rows[:, 0].astype(int)
            better = ~(rows[:, 1] <= out[index, 0])
            out[index[better]] = rows[better, 1:]
    return out


if __name__ == "__main__":
    for year in YEARS:
        np.save(CACHE / f"satellite-{year}.npy", read_year(year))
        print(f"  {year} done", file=sys.stderr)
