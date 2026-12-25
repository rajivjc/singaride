"""Step 1. Download everything Overture Maps and LTA have for Singapore into the cache."""

import os
import shutil
from urllib.parse import urlparse
from urllib.request import Request, urlopen
from zipfile import is_zipfile

import pyarrow.compute as pc
import pyarrow.dataset as ds
import pyarrow.fs as fs
import pyarrow.parquet as pq

import config as cfg

SOURCES = {
    "segment": "transportation",
    "building": "buildings",
    "building_part": "buildings",
    "water": "base",
    "land_use": "base",
    "land": "base",
    "infrastructure": "base",
}


def raw_path(kind):
    return cfg.CACHE / "raw" / cfg.OVERTURE_RELEASE / f"{kind}.parquet"


def lta_path(kind):
    return cfg.CACHE / "raw" / "lta" / f"{cfg.LTA_LAYERS[kind]}.zip"


def bucket():
    options = {"anonymous": True, "region": "us-west-2"}
    proxy = os.environ.get("HTTPS_PROXY")
    if proxy:
        p = urlparse(proxy)
        options["proxy_options"] = {"scheme": p.scheme, "host": p.hostname, "port": p.port}
    if os.environ.get("SSL_CERT_FILE"):
        options["tls_ca_file_path"] = os.environ["SSL_CERT_FILE"]
    return fs.S3FileSystem(**options)


def fetch():
    fetch_overture()
    fetch_lta()


def fetch_lta():
    for kind, name in cfg.LTA_LAYERS.items():
        path = lta_path(kind)
        if path.exists():
            continue
        path.parent.mkdir(parents=True, exist_ok=True)
        part = path.with_suffix(".part")
        # LTA turns away Python's own client name.
        ask = Request(f"{cfg.LTA_FOLDER}/{name}.zip", headers={"User-Agent": "map-build"})
        with urlopen(ask) as reply, open(part, "wb") as out:
            shutil.copyfileobj(reply, out)
        if not is_zipfile(part):
            raise RuntimeError(f"LTA has no {name}.zip. Look up the current name on its static data page and update config.py.")
        part.rename(path)
        print(f"  {name}: {path.stat().st_size / 1e6:.0f} MB", flush=True)


def fetch_overture():
    missing = [k for k in SOURCES if not raw_path(k).exists()]
    if not missing:
        return
    raw_path("x").parent.mkdir(parents=True, exist_ok=True)
    w, s, e, n = cfg.ISLAND
    box = (
        (pc.field("bbox", "xmin") < e)
        & (pc.field("bbox", "xmax") > w)
        & (pc.field("bbox", "ymin") < n)
        & (pc.field("bbox", "ymax") > s)
    )
    s3 = bucket()
    for kind in missing:
        path = f"{cfg.OVERTURE_BUCKET}/release/{cfg.OVERTURE_RELEASE}/theme={SOURCES[kind]}/type={kind}"
        table = ds.dataset(path, filesystem=s3, format="parquet").to_table(filter=box)
        # Write under another name first, so a cut-off download is not mistaken for a good one.
        part = raw_path(kind).with_suffix(".part")
        pq.write_table(table, part)
        part.rename(raw_path(kind))
        print(f"  {kind}: {table.num_rows:,} features", flush=True)


if __name__ == "__main__":
    fetch()
