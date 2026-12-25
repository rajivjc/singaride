"""Cuts LTA's road paint out of its island-wide files, into data/markings/.

    .venv/bin/python tools/markings/extract.py --area marina-bay-civic

Takes the same area options as tools/map/build.py. Each feature is written whole,
in the tile that holds its first point. Positions are centimetres from the tile's
north-west corner, x east and z south.
"""

import argparse
import json
import shutil
import sys
from collections import defaultdict
from pathlib import Path
from urllib.request import Request, urlopen

import numpy as np
import pyogrio
import shapely
from shapely import STRtree

sys.path.append(str(Path(__file__).resolve().parents[1] / "map"))
import config as cfg  # noqa: E402

MONTH = "Sep2026"
# File: (shapefile inside it, columns to read)
LAYERS = {
    "LaneMarking": ("LaneMarking", ["TYP_CD", "LVL_NUM"]),
    "ArrowMarking": ("ArrowMarking", ["TYP_CD", "BEARG_NUM", "LVL_NUM"]),
    "WordMarking": ("WordMarking", ["DESC_TXT", "BEARG_NUM", "LVL_NUM"]),
    "RoadCrossing": ("RoadCrossing", []),
    "TrafficLight": ("TrafficSignalAspect", ["TYP_CD"]),
}
OUT = cfg.ROOT / "data" / "markings"


def read(layer, bounds):
    path = cfg.CACHE / "raw" / "lta" / f"{layer}_{MONTH}.zip"
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        part = path.with_suffix(".part")
        with urlopen(Request(f"{cfg.LTA_FOLDER}/{layer}_{MONTH}.zip", headers={"User-Agent": "map-build"})) as reply, open(part, "wb") as out:
            shutil.copyfileobj(reply, out)
        part.rename(path)
    name, columns = LAYERS[layer]
    source = f"/vsizip/{path}/{layer}_{MONTH}/{name}.shp"
    meta, _, wkb, fields = pyogrio.raw.read(source, bbox=bounds, columns=columns)
    values = dict(zip(meta["fields"], fields))
    return shapely.force_2d(shapely.from_wkb(wkb)), [values[c] for c in columns]


def signalled(crossings, lights, light_kinds):
    """Which crossings have a green man at an end. The others are zebras, unless lines flank them."""
    men = shapely.points(shapely.get_coordinates(lights[np.isin(light_kinds, ("P", "PC"))]))
    if not len(men):
        return np.zeros(len(crossings), bool)
    tree = STRtree(men)
    return np.array([len(tree.query(c, predicate="dwithin", distance=5)) > 0 for c in crossings], bool)


def main():
    options = argparse.ArgumentParser()
    group = options.add_mutually_exclusive_group(required=True)
    group.add_argument("--area", choices=cfg.AREAS)
    group.add_argument("--tiles", help="west,south,east,north in tile numbers")
    args = options.parse_args()
    west, south, east, north = cfg.AREAS[args.area] if args.area else map(int, args.tiles.split(","))
    bounds = tuple(v * cfg.TILE for v in (west, south, east + 1, north + 1))

    tiles = defaultdict(lambda: {"lines": [], "arrows": [], "words": [], "crossings": []})
    seen = set()

    def put(kind, head, shape):
        points = shapely.get_coordinates(shape)
        tx, ty = (points[0] // cfg.TILE).astype(int)
        if not (west <= tx <= east and south <= ty <= north):
            return
        local = np.column_stack([points[:, 0] - tx * cfg.TILE, (ty + 1) * cfg.TILE - points[:, 1]])
        row = [*head, *np.round(local * 100).astype(int).ravel().tolist()]
        # Some features are in the survey twice.
        key = (kind, tx, ty, *row)
        if key not in seen:
            seen.add(key)
            tiles[tx, ty][kind].append(row)

    shapes, (codes, levels) = read("LaneMarking", bounds)
    for shape, code, level in zip(shapes, codes, levels):
        for line in shapely.get_parts(shape):
            if line.length > 0.05:
                put("lines", [code, int(level)], line.simplify(0.01))
    for kind, layer in (("arrows", "ArrowMarking"), ("words", "WordMarking")):
        shapes, (codes, bearings, levels) = read(layer, bounds)
        for shape, code, bearing, level in zip(shapes, codes, bearings, levels):
            if code:
                put(kind, [code, int(level), round(float(bearing), 1)], shape)
    crossings, _ = read("RoadCrossing", bounds)
    lights, (kinds,) = read("TrafficLight", bounds)
    for shape, light in zip(crossings, signalled(crossings, lights, kinds)):
        put("crossings", [int(light)], shape)

    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("*.json"):
        tx, ty = map(int, old.stem.split("_"))
        if west <= tx <= east and south <= ty <= north:
            old.unlink()
    for (tx, ty), kinds in sorted(tiles.items()):
        body = ",\n".join(f'"{k}":[\n' + ",\n".join(json.dumps(r, separators=(",", ":")) for r in sorted(rows, key=str)) + "\n]" for k, rows in kinds.items())
        (OUT / f"{tx}_{ty}.json").write_text("{" + body + "}\n")
    print({k: sum(len(t[k]) for t in tiles.values()) for k in ("lines", "arrows", "words", "crossings")}, f"in {len(tiles)} tiles")


if __name__ == "__main__":
    main()
