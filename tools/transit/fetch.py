"""Step 1. Downloads LTA's overhead bridges and station codes.

    python3 tools/transit/fetch.py                          every ground tile there is
    python3 tools/transit/fetch.py --tiles 113,111,127,123  only these: west,south,east,north

Writes data/transit/bridges.json and data/transit/stations.json. Positions are SVY21
metres. Station exits come from data/street, which tools/street/fetch.py writes.
"""

import argparse
import json
import sys
from pathlib import Path

import shapefile
import xlrd

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools/street"))
import fetch as street  # noqa: E402

OUT = ROOT / "data" / "transit"
BRIDGES = "PedestrainOverheadbridge_UnderPass_Sep2026"
CODES = "Train Station Codes and Chinese Names"
# PO is a pedestrian overhead bridge. Park bridges, footbridges over water and underpasses have other codes.
KIND = "PO"

# LTA's list dates from January 2025. The Circle Line was closed into a loop on 12 July 2026.
RENAMED = {"CE1": "CC34", "CE2": "CC33"}
ADDED = {"Keppel": "CC30", "Cantonment": "CC31", "Prince Edward Road": "CC32", "Marina South": "TE21"}


def bridges(wanted):
    reader = shapefile.Reader(str(street.download(BRIDGES)), encodingErrors="replace")
    out = []
    for item in reader.iterShapeRecords():
        record = item.record.as_dict()
        points = [(p[0], p[1]) for p in item.shape.points]
        if record["TYP_CD"] != KIND or len(points) < 4:
            continue
        if street.tile_of(*points[0]) not in wanted:
            continue
        end = item.shape.parts[1] if len(item.shape.parts) > 1 else len(points)
        ring = street.simplify(points[:end], 0.04)
        # LTA's own numbers are missing or repeated, so the place is the name.
        x, y = (sum(p[i] for p in ring[:-1]) / (len(ring) - 1) for i in (0, 1))
        out.append({
            "id": f"{x:.0f}_{y:.0f}",
            "roof": record["SHLTR_IND"].upper() in {"Y", "1"},
            "lift": record["LIFT_IND"].upper() == "Y",
            "clearance": street.num(record["MIN_HT_NUM"]),
            "ring": [round(v, 2) for p in ring[:-1] for v in p],
        })
    return sorted(out, key=lambda b: b["id"])


def stations():
    archive = street.CACHE / "codes.xls"
    if not archive.exists():
        import io
        import urllib.parse
        import urllib.request
        import zipfile

        street.CACHE.mkdir(parents=True, exist_ok=True)
        request = urllib.request.Request(f"{street.SITE}{urllib.parse.quote(CODES)}.zip", headers={"User-Agent": "street-data-fetch/1.0"})
        with urllib.request.urlopen(request, timeout=120) as response, zipfile.ZipFile(io.BytesIO(response.read())) as z:
            archive.write_bytes(z.read(next(n for n in z.namelist() if n.endswith(".xls"))))
    sheet = xlrd.open_workbook(str(archive)).sheet_by_index(0)
    out = {}
    for i in range(1, sheet.nrows):
        code, name = (str(v).strip() for v in sheet.row_values(i)[:2])
        out.setdefault(name, []).append(RENAMED.get(code, code))
    for name, code in ADDED.items():
        if code not in out.setdefault(name, []):
            out[name].append(code)
    return dict(sorted(out.items()))


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--tiles", help="west,south,east,north in tile numbers")
    args = parser.parse_args()
    ids = json.loads((ROOT / "public/tiles/ground/index.json").read_text())["tiles"]
    wanted = {tuple(map(int, i.split("_"))) for i in ids}
    if args.tiles:
        w, s, e, n = map(int, args.tiles.split(","))
        wanted = {(x, y) for x, y in wanted if w <= x <= e and s <= y <= n}
    OUT.mkdir(parents=True, exist_ok=True)
    found = bridges(wanted)
    rows = ",\n".join(json.dumps(b, separators=(",", ":")) for b in found)
    (OUT / "bridges.json").write_text(f"[\n{rows}\n]\n")
    codes = stations()
    rows = ",\n".join(f"{json.dumps(k)}:{json.dumps(v)}" for k, v in codes.items())
    (OUT / "stations.json").write_text(f"{{\n{rows}\n}}\n")
    print(f"{len(found)} bridges, {len(codes)} stations")


if __name__ == "__main__":
    main()
