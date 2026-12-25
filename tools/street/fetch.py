"""Step 1. Downloads LTA's street objects and sorts them into tiles.

    python3 tools/street/fetch.py                          every ground tile there is
    python3 tools/street/fetch.py --tiles 113,111,127,123  only these: west,south,east,north

Writes data/street/<tx>_<ty>.json. Positions are local to the tile, in metres:
x to the east and z to the south of its north-west corner. Bearings are LTA's.
"""

import argparse
import json
import re
import shutil
import urllib.request
import zipfile
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import shapefile

ROOT = Path(__file__).resolve().parents[2]
CACHE = ROOT / ".cache" / "street"
OUT = ROOT / "data" / "street"
SITE = "https://datamall.lta.gov.sg/content/dam/datamall/datasets/Geospatial/"
TILE = 256

AT_GRADE, BELOW, ABOVE = "2", {"7", "8"}, {"9", "10"}


def num(value):
    try:
        return round(float(value), 1)
    except (TypeError, ValueError):
        return 0


def level(record):
    """0 on the ground, 1 on a bridge, None in a tunnel, where nothing is placed."""
    lvl = str(record["LVL_NUM"])
    return None if lvl in BELOW else int(lvl in ABOVE)


# Each reader returns what to keep after the position, or None to leave the object out.
def lamp(r):
    lvl = level(r)
    return None if lvl is None else [lvl]


def signal(r):
    return [num(r["BEARG_NUM"]), r["TYP_CD"]] if r["TYP_CD"] else None


def sign(r):
    lvl = level(r)
    return None if lvl is None else [num(r["BEARG_NUM"]), int(r["TYP_CD"]), r["MOUNT_MTD_"], lvl]


def gantry(r):
    lvl = level(r)
    if lvl is None or r["TYP_CD"] not in {"E", "D"}:
        return None
    height = num(r["MIN_HT_NUM"])
    return [r["TYP_CD"], height / 1000 if height > 100 else height, lvl]


# key: (file on LTA's site, reader)
POINTS = {
    "lamps": ("LampPost_Sep2026", lamp),
    "signals": ("TrafficLight_Sep2026", signal),
    "signs": ("TrafficSign_Nov", sign),
    "stops": ("BusStopLocation_Sep2026", lambda r: [r["BUS_STOP_N"], r["LOC_DESC"]] if r["BUS_STOP_N"] else None),
    "taxis": ("TaxiStand_Sep2026", lambda r: [r["TYPE_CD"], int(num(r["NO_LOTS"]))]),
    "bollards": ("Bollard_Sep2026", lambda r: []),
    "boxes": ("ControlBox_Sep2026", lambda r: []),
    "mirrors": ("ConvexMirror_Sep2026", lambda r: [num(r["BEARG_NUM"])]),
    "exits": ("TrainStationExit", lambda r: [r["stn_name"], r["exit_code"]]),
}
SHAPES = {
    "gantries": ("ERPGantry_Sep2026", gantry),
    "walkways": ("CoveredLinkWay_Sep2026", lambda r: []),
    "railings": ("Railing_Sep2026", lambda r: []),
    "guardrails": ("GuardRail_Sep2026", lambda r: []),
}
FENCES = {"railings", "guardrails"}


def download(name):
    folder = CACHE / name
    if not folder.exists():
        CACHE.mkdir(parents=True, exist_ok=True)
        archive = CACHE / f"{name}.zip"
        part = archive.with_suffix(".part")
        # The site refuses Python's default client name.
        request = urllib.request.Request(f"{SITE}{name}.zip", headers={"User-Agent": "street-data-fetch/1.0"})
        with urllib.request.urlopen(request, timeout=120) as response, part.open("wb") as file:
            shutil.copyfileobj(response, file)
        part.rename(archive)
        with zipfile.ZipFile(archive) as z:
            for entry in z.namelist():
                # Flat names only, so an archive can't write outside its folder.
                base = re.split(r"[\\/]", entry)[-1]
                if Path(base).suffix.lower() in {".shp", ".shx", ".dbf"}:
                    folder.mkdir(parents=True, exist_ok=True)
                    (folder / base).write_bytes(z.read(entry))
    return next(folder.glob("*.shp"))


def simplify(points, tolerance=0.05):
    """Douglas-Peucker. LTA's curves have a point every few centimetres."""
    if len(points) < 3:
        return points
    (ax, ay), (bx, by) = points[0], points[-1]
    dx, dy = bx - ax, by - ay
    length = (dx * dx + dy * dy) ** 0.5
    far, at = 0, 0
    for i, (x, y) in enumerate(points[1:-1], 1):
        d = abs(dx * (y - ay) - dy * (x - ax)) / length if length > 1e-6 else ((x - ax) ** 2 + (y - ay) ** 2) ** 0.5
        if d > far:
            far, at = d, i
    if far <= tolerance:
        return [points[0], points[-1]]
    return simplify(points[: at + 1], tolerance)[:-1] + simplify(points[at:], tolerance)


def tile_of(e, n):
    return int(e // TILE), int(n // TILE)


def cut(points):
    """Splits a long line into parts that each belong to one tile."""
    parts, current, home = [], [points[0]], None
    for (ax, ay), (bx, by) in zip(points, points[1:]):
        steps = max(1, round(((bx - ax) ** 2 + (by - ay) ** 2) ** 0.5 / 20))
        for i in range(steps):
            p, q = ((ax + (bx - ax) * t / steps, ay + (by - ay) * t / steps) for t in (i, i + 1))
            here = tile_of((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
            if home is not None and here != home:
                parts.append((home, current))
                current = [p]
            home = here
            current.append(q)
    return [*parts, (home, current)]


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--tiles", help="west,south,east,north in tile numbers")
    args = parser.parse_args()

    ids = json.loads((ROOT / "public/tiles/ground/index.json").read_text())["tiles"]
    wanted = {tuple(map(int, i.split("_"))) for i in ids}
    if args.tiles:
        w, s, e, n = map(int, args.tiles.split(","))
        wanted = {(x, y) for x, y in wanted if w <= x <= e and s <= y <= n}
    xs, ys = [x for x, _ in wanted], [y for _, y in wanted]
    bbox = (min(xs) * TILE, min(ys) * TILE, (max(xs) + 1) * TILE, (max(ys) + 1) * TILE)

    sources = {**POINTS, **SHAPES}
    with ThreadPoolExecutor(4) as pool:
        paths = dict(zip(sources, pool.map(lambda s: download(s[0]), sources.values())))

    tiles = defaultdict(lambda: defaultdict(list))
    for key, (_, keep) in sources.items():
        reader = shapefile.Reader(str(paths[key]), encodingErrors="replace")
        for item in reader.iterShapeRecords(bbox=bbox):
            extra = keep(item.record.as_dict())
            points = [(p[0], p[1]) for p in item.shape.points]
            if extra is None or not points:
                continue
            parts = [(tile_of(*points[0]), points)]
            if key in SHAPES:
                starts = [*item.shape.parts, len(points)]
                lines = [simplify(points[a:b]) for a, b in zip(starts, starts[1:])]
                # A polygon's later rings are holes. None of these roofs needs them.
                parts = [(tile_of(*line[0]), line) for line in (lines[:1] if key == "walkways" else lines)]
                if key in FENCES:
                    parts = [part for line in lines if len(line) > 1 for part in cut(line)]
            for (tx, ty), part in parts:
                if (key in SHAPES and len(part) < 2) or (tx, ty) not in wanted:
                    continue
                local = [round(v, 2) for e, n in part for v in (e - tx * TILE, (ty + 1) * TILE - n)]
                tiles[tx, ty][key].append([*local, *extra] if key in POINTS else [local, *extra])

    OUT.mkdir(parents=True, exist_ok=True)
    for tx, ty in wanted:
        path = OUT / f"{tx}_{ty}.json"
        found = tiles.get((tx, ty))
        if not found:
            path.unlink(missing_ok=True)
            continue
        rows = []
        for key in sources:
            unique = sorted({json.dumps(i, ensure_ascii=False, separators=(",", ":")) for i in found.get(key, [])})
            if unique:
                rows.append(f'"{key}":[\n' + ",\n".join(unique) + "\n]")
        path.write_text("{\n" + ",\n".join(rows) + "\n}\n", encoding="utf-8")
    for key in sources:
        print(key, sum(len(t[key]) for t in tiles.values()))


if __name__ == "__main__":
    main()
