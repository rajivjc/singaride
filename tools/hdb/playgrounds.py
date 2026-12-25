"""Writes the mapped playgrounds near HDB blocks to data/map/playgrounds/, one file per tile.

    .venv/bin/python tools/hdb/playgrounds.py          # the tiles that have buildings
    .venv/bin/python tools/hdb/playgrounds.py --all    # the whole island

Uses the same Overture release and cache as tools/map.
"""

import json
import sys
from collections import defaultdict
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools/map"))

import pyarrow.compute as pc
import pyarrow.dataset as ds
import pyproj
import shapely

import config as cfg
import fetch

TILE = 256
OUT = ROOT / "data/map/playgrounds"


def rows():
    raw = fetch.raw_path("land_use")
    if raw.exists():
        source = ds.dataset(raw)
    else:
        path = f"{cfg.OVERTURE_BUCKET}/release/{cfg.OVERTURE_RELEASE}/theme=base/type=land_use"
        source = ds.dataset(path, filesystem=fetch.bucket(), format="parquet")
    w, s, e, n = cfg.ISLAND
    inside = (
        (pc.field("bbox", "xmin") < e) & (pc.field("bbox", "xmax") > w)
        & (pc.field("bbox", "ymin") < n) & (pc.field("bbox", "ymax") > s)
        & (pc.field("class") == "playground")
    )
    return source.to_table(filter=inside, columns=["id", "geometry"]).to_pylist()


def main():
    wanted = None if "--all" in sys.argv else {p.stem for p in (ROOT / "data/map/buildings").glob("*.json")}
    to_svy = pyproj.Transformer.from_crs(4326, 3414, always_xy=True)
    tiles = defaultdict(list)
    for row in rows():
        shape = shapely.transform(shapely.from_wkb(row["geometry"]), to_svy.transform, interleaved=False)
        spot = shape.representative_point()
        tx, ty = int(spot.x // TILE), int(spot.y // TILE)
        if wanted is not None and f"{tx}_{ty}" not in wanted:
            continue
        local = lambda x, y: [round(x - tx * TILE, 2), round((ty + 1) * TILE - y, 2)]
        entry = {"id": row["id"], "at": local(spot.x, spot.y)}
        if shape.geom_type == "Polygon":
            entry["outline"] = [v for p in shape.exterior.coords[:-1] for v in local(*p[:2])]
        tiles[f"{tx}_{ty}"].append(entry)
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("*.json"):
        old.unlink()
    for name, entries in tiles.items():
        entries.sort(key=lambda p: p["id"])
        lines = ",\n".join(json.dumps(p, separators=(",", ":")) for p in entries)
        (OUT / f"{name}.json").write_text(f"[\n{lines}\n]\n")
    print(f"{sum(map(len, tiles.values()))} playgrounds in {len(tiles)} tiles")


if __name__ == "__main__":
    main()
