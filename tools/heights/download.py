"""Step 1. Download what the heights are worked out from. About 13 GB, most of it satellite tiles."""

import json
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import Request, urlopen

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "map"))
import config as cfg
from fetch import fetch_overture, raw_path

CACHE = cfg.CACHE.parent / "heights"
YEARS = (2023, 2022)
BUCKET = "https://storage.googleapis.com/open-buildings-temporal-data/v1"
# Singapore in UTM zone 48 north: west, south, east, north.
UTM = (343000, 127000, 400500, 164000)
GOVERNMENT = {
    "planning-areas": "d_2cc750190544007400b2cfd5d7f53209",
    "landed-housing": "d_70a5a4b67d9171dc0db6f6fd259a3215",
    "height-control": "d_0720d955bce304046d173d9e2a309652",
    "land-use": "d_a8c3546b26712e35021f3a681d0353ae",
    "conserved": "d_a328030a7344573a34fd92808cb5713c",
    "hdb-outlines": "d_16b157c52ed637edd6ba1232e026258d",
    "hdb-facts": "d_17f5382f26140b1fdae0ba2ef6239d2f",
}


def save(url, path):
    if path.exists():
        return
    path.parent.mkdir(parents=True, exist_ok=True)
    part = path.with_suffix(".part")
    with urlopen(Request(url, headers={"User-Agent": "map-build"}), timeout=120) as reply, open(part, "wb") as out:
        while block := reply.read(1 << 20):
            out.write(block)
    part.rename(path)


def government(item):
    name, dataset = item
    path = CACHE / f"{name}.data"
    if path.exists():
        return
    ask = f"https://api-open.data.gov.sg/v1/public/api/datasets/{dataset}/poll-download"
    # The site refuses more than a few requests in ten seconds.
    for wait in (5, 10, 20, 40, None):
        try:
            with urlopen(Request(ask, headers={"User-Agent": "map-build"}), timeout=60) as reply:
                url = json.load(reply)["data"]["url"]
            break
        except (OSError, KeyError):
            if wait is None:
                raise
            time.sleep(wait)
    save(url, path)


def satellite(year):
    index = CACHE / f"satellite-{year}.json"
    save(f"{BUCKET}/manifests/31_EPSG_32648_{year}_06_30.json", index)
    west, south, east, north = UTM
    found = []
    for tileset in json.loads(index.read_text())["tilesets"]:
        for source in tileset["sources"]:
            move, size = source["affineTransform"], source["dimensions"]
            x, y = move["translateX"], move["translateY"]
            if x < east and x + size["width"] * move["scaleX"] > west and y > south and y + size["height"] * move["scaleY"] < north:
                found.append((f"{BUCKET}/geotiffs/31{source['uris'][0]}", CACHE / str(year) / f"{int(x)}_{int(y)}.tif"))
    return found


if __name__ == "__main__":
    fetch_overture()
    with ThreadPoolExecutor(2) as pool:
        list(pool.map(government, GOVERNMENT.items()))
    with ThreadPoolExecutor(8) as pool:
        list(pool.map(lambda job: save(*job), [job for year in YEARS for job in satellite(year)]))
