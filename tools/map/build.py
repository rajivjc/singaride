"""Builds map tiles for any part of the island.

    python tools/map/build.py --area marina-bay-civic
    python tools/map/build.py --tiles 113,111,127,123
    python tools/map/build.py --bbox 103.84,1.27,103.87,1.30

See tools/map/README.md.
"""

import argparse
import json
import subprocess
from multiprocessing import get_context

import numpy as np
import shapely

import config as cfg
import fetch
import network
import tiles
from geo import project


SEA_TILES = 3  # how far out from land to make tiles that are only water


def tile_range(args):
    if args.area:
        return cfg.AREAS[args.area]
    if args.tiles:
        return tuple(int(v) for v in args.tiles.split(","))
    w, s, e, n = (float(v) for v in args.bbox.split(","))
    corners = shapely.get_coordinates(project(shapely.points([[w, s], [e, s], [e, n], [w, n]])))
    (x0, y0), (x1, y1) = np.floor(corners.min(axis=0) / cfg.TILE), np.floor(corners.max(axis=0) / cfg.TILE)
    return int(x0), int(y0), int(x1), int(y1)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    where = parser.add_mutually_exclusive_group(required=True)
    where.add_argument("--area", choices=cfg.AREAS)
    where.add_argument("--tiles", help="west,south,east,north tile numbers, inclusive")
    where.add_argument("--bbox", help="west,south,east,north in degrees")
    parser.add_argument("--jobs", type=int, default=4)
    parser.add_argument("--solve", action="store_true", help="work out road heights again, after changing network.py or config.py")
    args = parser.parse_args()

    print("1. Map data", flush=True)
    fetch.fetch()
    print("2. Road heights", flush=True)
    if args.solve or not (cfg.CACHE / network.NETWORK).exists():
        network.solve()

    west, south, east, north = tile_range(args)
    gx0, gy0, gx1, gy1 = cfg.GRID
    wanted = [
        (tx, ty)
        for ty in range(max(south, gy0), min(north, gy1) + 1)
        for tx in range(max(west, gx0), min(east, gx1) + 1)
    ]
    print(f"3. {len(wanted)} tiles", flush=True)
    tiles.prepare((west * cfg.TILE, south * cfg.TILE, (east + 1) * cfg.TILE, (north + 1) * cfg.TILE))
    # Forked workers share what prepare() loaded.
    with get_context("fork").Pool(args.jobs) as pool:
        done = list(pool.imap_unordered(tiles.write_tile, wanted, chunksize=2))
    # Water near land is kept. Further out, the app draws its own sea.
    land = np.array([tile for tile, sea in done if not sea]).reshape(-1, 2)
    near = {tile for tile, _ in done if len(land) and np.abs(land - tile).max(axis=1).min() <= SEA_TILES}
    made = [f"{x}_{y}" for x, y in near]
    empty = [f"{x}_{y}" for x, y in wanted if (x, y) not in near]
    print(f"4. Packing {len(made)} tiles, leaving out {len(empty)} of open sea", flush=True)
    request = cfg.CACHE / "pack.json"
    request.write_text(json.dumps({"made": sorted(made), "empty": empty, "release": cfg.OVERTURE_RELEASE, "accessed": cfg.LTA_ACCESSED}))
    subprocess.run(["node", str(cfg.ROOT / "tools/map/pack.ts"), str(request)], check=True)


if __name__ == "__main__":
    main()
