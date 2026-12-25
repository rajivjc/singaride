"""The map around a bridge or a station: what the ground is made of, streets and buildings. SVY21 metres."""

import gzip
import json
import struct
from functools import cache
from pathlib import Path

import numpy as np
import shapely

ROOT = Path(__file__).resolve().parents[2]
TILE = 256
ROAD, WATER, NONE = 2, 6, 9
NUMBERS = {"f32": np.float32, "i16": np.int16, "u8": np.uint8, "u16": np.uint16, "u32": np.uint32}


@cache
def tile(tx, ty):
    """A ground tile's surface grid and street lines. See src/world/tilefile.ts for the format."""
    path = ROOT / f"public/tiles/ground/{tx}_{ty}.tile"
    if not path.exists():
        return None
    raw = gzip.decompress(path.read_bytes())
    _, _, size, _ = struct.unpack_from("<4I", raw)
    head = json.loads(raw[16 : 16 + size])
    spec = head["ground"]["surface"]
    kind = NUMBERS[spec["$"]]
    cells = np.frombuffer(raw, kind, spec["n"], 16 + size + spec["at"]).reshape(TILE, TILE)
    lines = []
    for line in (head.get("data") or {}).get("lines", []):
        p = np.array(line["points"]).reshape(-1, 3)
        lines.append({**line, "points": np.c_[p[:, 0] + tx * TILE, (ty + 1) * TILE - p[:, 2], p[:, 1]]})
    return {"surface": cells, "lines": lines}


def tiles_of(shape, reach=0):
    x0, y0, x1, y1 = shape.bounds
    for tx in range(int((x0 - reach) // TILE), int((x1 + reach) // TILE) + 1):
        for ty in range(int((y0 - reach) // TILE), int((y1 + reach) // TILE) + 1):
            yield tx, ty


def surface(points):
    """The surface id under each (easting, northing). 255 where there is no map."""
    points = np.atleast_2d(points)
    out = np.full(len(points), 255, np.uint8)
    tx, ty = (points // TILE).astype(int).T
    for t in set(zip(tx.tolist(), ty.tolist())):
        found = tile(*t)
        if found is None:
            continue
        mine = (tx == t[0]) & (ty == t[1])
        col = np.clip(points[mine, 0] - t[0] * TILE, 0, 255.9).astype(int)
        row = np.clip((t[1] + 1) * TILE - points[mine, 1], 0, 255.9).astype(int)
        out[mine] = found["surface"][row, col]
    return out


def grid(shape, step=0.5):
    """Points spread evenly over a shape."""
    x0, y0, x1, y1 = shape.bounds
    xs, ys = np.meshgrid(np.arange(x0 + step / 2, x1, step), np.arange(y0 + step / 2, y1, step))
    inside = shapely.contains_xy(shape, xs, ys)
    return np.c_[xs[inside], ys[inside]]


def share(shape, *kinds):
    """How much of a shape lies on these surfaces, from 0 to 1."""
    at = grid(shape)
    return float(np.isin(surface(at), kinds).mean()) if len(at) else 0.0


def lines(shape, reach=0):
    """Street lines near a shape, whatever their level."""
    near = shape.buffer(reach) if reach else shape
    for t in tiles_of(shape, reach):
        for line in (tile(*t) or {"lines": []})["lines"]:
            drawn = shapely.linestrings(line["points"][:, :2])
            if near.intersects(drawn):
                yield line, drawn


@cache
def outlines(tx, ty):
    path = ROOT / f"data/map/buildings/{tx}_{ty}.json"
    if not path.exists():
        return []
    out = []
    for b in json.loads(path.read_text()):
        rings = [np.array(p[0]).reshape(-1, 2) for p in b["polygons"]]
        shape = shapely.union_all([shapely.make_valid(shapely.polygons(np.c_[r[:, 0] + tx * TILE, (ty + 1) * TILE - r[:, 1]])) for r in rings])
        out.append((b, shape))
    return out


def buildings(shape, reach=0):
    """Mapped buildings that touch a shape, or come within reach of it."""
    near = shape.buffer(reach) if reach else shape
    # A building is filed under one tile, and can reach into the next.
    for t in tiles_of(shape, reach + 128):
        for b, outline in outlines(*t):
            if near.intersects(outline):
                yield b, outline
