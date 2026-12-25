"""Projection and loading helpers."""

import numpy as np
import pyarrow.parquet as pq
import shapely
from pyproj import Transformer

from fetch import raw_path

_to_svy21 = Transformer.from_crs("EPSG:4326", "EPSG:3414", always_xy=True)


def project(geometries):
    """WGS84 degrees to SVY21 metres."""

    def move(xy):
        e, n = _to_svy21.transform(xy[:, 0], xy[:, 1])
        return np.column_stack([e, n])

    return shapely.transform(geometries, move)


def load(kind, columns):
    """Rows of one Overture type as dicts, and their geometries in SVY21."""
    table = pq.read_table(raw_path(kind), columns=[*columns, "geometry"])
    geometries = shapely.from_wkb(table["geometry"].to_numpy(zero_copy_only=False))
    rows = table.select(columns).to_pylist()
    return rows, project(geometries)


def name_of(row):
    return (row.get("names") or {}).get("primary")
