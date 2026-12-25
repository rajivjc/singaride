"""Writes land.json: every tile of the island's grid that is at least half land.

    .venv/bin/python tools/map/land.py

The app uses it to colour what lies beyond the areas that are built. Reservoirs and
wide rivers count as water. Land across the border counts as land.
"""

import json

import numpy as np
import shapely
from shapely import STRtree

import config as cfg
from geo import load

SEA = {"ocean", "strait", "bay"}


def main():
    west, south, east, north = cfg.GRID
    x, y = (v.ravel() for v in np.meshgrid(np.arange(west, east + 1), np.arange(south, north + 1)))
    tiles = shapely.box(x * cfg.TILE, y * cfg.TILE, (x + 1) * cfg.TILE, (y + 1) * cfg.TILE)
    area = np.zeros(len(tiles))
    for source, sign in (("land", 1), ("water", -1)):
        rows, shapes = load(source, ["subtype", "class"])
        wanted = [
            shapely.make_valid(s) for r, s in zip(rows, shapes)
            if s.geom_type in ("Polygon", "MultiPolygon") and (r["subtype"] == "land" if sign > 0 else r["class"] not in SEA)
        ]
        grid = STRtree(tiles)
        for shape in wanted:
            shapely.prepare(shape)
            near = grid.query(shape, predicate="intersects")
            whole = shapely.contains_properly(shape, tiles[near])
            area[near[whole]] += sign * cfg.TILE**2
            area[near[~whole]] += sign * shapely.area(shapely.intersection(tiles[near[~whole]], shape))
    land = [f"{a}_{b}" for a, b in zip(x[area >= cfg.TILE**2 / 2], y[area >= cfg.TILE**2 / 2])]
    (cfg.ROOT / "tools/map/land.json").write_text(json.dumps({"tiles": land}, separators=(",", ":")) + "\n")
    print(f"{len(land)} of {len(tiles)} tiles are land")


if __name__ == "__main__":
    main()
