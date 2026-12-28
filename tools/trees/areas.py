"""Step 1. Sorts green areas on the map by how many trees they should have.

    .venv/bin/python tools/trees/areas.py --area marina-bay-civic

Ground tiles only say "grass", which is the same for a football pitch and a park.
This writes data/trees/areas/<tile>.json with the difference. It reads the map
data that tools/map downloads, so it takes the same area options.
"""

import argparse
import json
import sys
from pathlib import Path

import shapely
from shapely import STRtree
from shapely.geometry import box

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "map"))
import config as cfg  # noqa: E402
import fetch  # noqa: E402
from build import tile_range  # noqa: E402
from geo import load, name_of  # noqa: E402
from tiles import parts  # noqa: E402

OUT = cfg.ROOT / "data/trees/areas"

# Later kinds win where areas overlap, so a pitch inside a park stays clear.
KINDS = {
    "campus": {"residential", "religious", "school", "college", "university", "cemetery", "hospital"},
    "lawn": {"grass", "village_green", "recreation_ground", "golf_course"},
    "field": {"meadow", "greenfield", "grassland", "brownfield"},
    "park": {"park", "garden", "nature_reserve", "allotments"},
    "mangrove": {"wetland"},
    "wood": {"wood", "forest", "scrub"},
    "open": {
        "pitch", "playground", "construction", "track", "stadium", "fairway", "green", "tee", "bunker",
        "driving_range", "flowerbed", "farmland",
    },
}
# Places shown as they were before a building site took over: their name on the map now, then what they were.
SHOWN_AS_BEFORE = {"Toa Payoh Town Park (U/C)": ("park", "Toa Payoh Town Park")}
KIND_OF = {cls: kind for kind, classes in KINDS.items() for cls in classes}


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    where = parser.add_mutually_exclusive_group(required=True)
    where.add_argument("--area", choices=cfg.AREAS)
    where.add_argument("--tiles", help="west,south,east,north tile numbers, inclusive")
    where.add_argument("--bbox", help="west,south,east,north in degrees")
    west, south, east, north = tile_range(parser.parse_args())

    fetch.fetch()
    found = []
    for source in ("land_use", "land"):
        rows, shapes = load(source, ["id", "names", "class"])
        for row, shape in zip(rows, shapes):
            kind, row["shown"] = SHOWN_AS_BEFORE.get(name_of(row), (KIND_OF.get(row["class"]), name_of(row)))
            if kind and shape.geom_type in ("Polygon", "MultiPolygon"):
                found.append((row, kind, shapely.make_valid(shape)))
    # Large areas first within a kind, so that a named garden inside a park wins.
    order = list(KINDS)
    found.sort(key=lambda f: (order.index(f[1]), -f[2].area, f[0]["id"]))
    tree = STRtree([f[2] for f in found])

    OUT.mkdir(parents=True, exist_ok=True)
    written = 0
    for ty in range(south, north + 1):
        for tx in range(west, east + 1):
            x0, z0 = tx * cfg.TILE, (ty + 1) * cfg.TILE
            here = box(x0, ty * cfg.TILE, x0 + cfg.TILE, z0)
            lines = []
            for i in sorted(tree.query(here, predicate="intersects")):
                row, kind, shape = found[i]
                cut = shapely.transform(shape.intersection(here), lambda p: (p - [x0, z0]) * [1, -1]).simplify(0.3)
                polygons = [
                    [[round(float(v), 1) for xz in ring.coords[:-1] for v in xz] for ring in (p.exterior, *p.interiors)]
                    for p in parts(cut) if p.area > 1
                ]
                if polygons:
                    area = {"id": row["id"], "kind": kind, "class": row["class"], "polygons": polygons}
                    if row["shown"]:
                        area["name"] = row["shown"]
                    lines.append(json.dumps(area, ensure_ascii=False, separators=(",", ":")))
            path = OUT / f"{tx}_{ty}.json"
            if lines:
                path.write_text("[\n" + ",\n".join(lines) + "\n]\n")
                written += 1
            else:
                path.unlink(missing_ok=True)
    print(f"  {written} tiles with green areas")


if __name__ == "__main__":
    main()
