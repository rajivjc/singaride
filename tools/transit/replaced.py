"""Step 3. Tells the map build which footbridges it should leave to us, and where stairs go down.

    python3 tools/transit/replaced.py

OpenStreetMap has most of these bridges too, a few metres off and without stairs or columns.
Writes tools/map/places/transit.json, which tools/map/build.py reads. Needs the map build's
cache, so run that once first, with its requirements installed. See tools/map/README.md.
"""

import json
import sys
from pathlib import Path

import numpy as np
import shapely
import shapely.ops
from pyproj import Transformer

import area

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data" / "transit"
OUT = ROOT / "tools" / "map" / "places" / "transit.json"
#: The two surveys disagree by up to this much, in metres.
APART = 9
SOLID = ["land", "grass", "road", "footpath", "cyclepath", "plaza", "boardwalk", "sand"]
TO_DEGREES = Transformer.from_crs(3414, 4326, always_xy=True)


def degrees(points):
    """Pairs of latitude and longitude, to about 1 cm."""
    lon, lat = TO_DEGREES.transform(*np.asarray(points).T)
    return np.round(np.c_[lat, lon], 7).tolist()


def pairs(flat):
    return np.array(flat).reshape(-1, 2)


def footprint(plan):
    stairs = [shapely.linestrings(pairs(s["path"])).buffer(s["width"] / 2) for s in plan["stairs"]]
    return shapely.union_all([shapely.polygons(pairs(plan["deck"])), *stairs])


def bridges():
    net = np.load(ROOT / ".cache" / "map" / "network.npz", allow_pickle=True)
    a, b, level, seg, info = (net[k] for k in ("a", "b", "level", "seg", "segments"))
    line = shapely.linestrings(np.stack([net["xy"][a], net["xy"][b]], 1))
    size = shapely.length(line)
    tree = shapely.STRtree(line)
    whole = np.bincount(seg, size)
    steps = np.array([row[1] == "steps" for row in info])
    paths = np.array([row[4] in ("footpath", "cyclepath") for row in info])
    taken, high = np.zeros(len(seg), bool), set()
    for plan in json.loads((DATA / "plan.json").read_text()):
        near = footprint(plan).buffer(APART, quad_segs=2)
        hit = tree.query(near, "intersects")
        hit = hit[paths[seg[hit]]]
        length = shapely.length(shapely.intersection(line[hit], near))
        share = {s: length[seg[hit] == s].sum() / whole[s] for s in np.unique(seg[hit])}
        raised = {s for s in share if not steps[s] and (level[hit][seg[hit] == s] > 0).any()}
        # Mapped through a building or on to the next bridge: only the part near ours goes.
        part = {s for s in raised if 0.15 < share[s] < 0.6}
        gone = {s for s in raised - part if share[s] >= 0.6}
        loose = np.isin(seg, list(gone)) | (np.isin(seg, list(part)) & np.isin(np.arange(len(seg)), hit))
        ends = np.unique(np.r_[a[loose & (level > 0)], b[loose & (level > 0)]])
        # Stairs go with the bridge they lead to.
        meets = np.unique(seg[np.isin(a, ends) | np.isin(b, ends)])
        gone |= {s for s in share if steps[s] and share[s] > 0.45} | {s for s in meets if steps[s]}
        taken |= loose | np.isin(seg, list(gone))
        off = loose | np.isin(seg, list(gone))
        high |= {n for n in np.r_[a[off], b[off]].tolist() if net["y"][n] > 0.1}
        name = f"Overhead bridge {plan['id']}, drawn by the transit layer"
        if gone:
            yield {"ways": sorted(str(info[s][0])[:8] for s in gone), "do": "remove", "why": name}
        if part:
            hull = shapely.simplify(near, 1.5)
            yield {"ways": sorted(str(info[s][0])[:8] for s in part), "raised": True, "area": degrees(shapely.get_coordinates(hull.exterior)[:-1]), "do": "remove", "why": name}


    yield from fallen(net, taken, high)


def fallen(net, taken, high):
    """Paths on the ground that sloped up to meet a bridge that is gone now. They lie flat again."""
    a, b, level, y, seg, info = (net[k] for k in ("a", "b", "level", "y", "seg", "segments"))
    held = set(np.r_[a[(level > 0) & ~taken], b[(level > 0) & ~taken]].tolist())
    slope = np.flatnonzero((level == 0) & ~taken & (np.maximum(y[a], y[b]) > 0.1))
    ways, front = set(), high - held
    while front:
        hit = slope[np.isin(a[slope], list(front)) | np.isin(b[slope], list(front))]
        slope = np.setdiff1d(slope, hit)
        ways |= set(seg[hit].tolist())
        front = set(np.r_[a[hit], b[hit]].tolist()) - held - front if len(hit) else set()
    if ways:
        yield {"ways": sorted(str(info[s][0])[:8] for s in ways), "do": "flatten", "why": "These sloped up to a mapped bridge that the transit layer replaces"}


#: Entrances with a mapped path that comes out of the door and then runs along the wall.
ALONG = {"8a6b0f5d"}


def solids():
    """Paths stop where stairs stand on them, and at the walls of the stations."""
    for plan in json.loads((DATA / "plan.json").read_text()):
        for s in plan["stairs"]:
            foot = shapely.linestrings(pairs(s["path"])).buffer(s["width"] / 2 + 0.4, cap_style="flat", join_style="mitre")
            yield {"solid": degrees(shapely.get_coordinates(foot.exterior)[:-1]), "why": f"Stairs of overhead bridge {plan['id']}"}
    entrances = json.loads((DATA / "entrances.json").read_text())
    for e in entrances:
        # Paths stop a little before the wall, where a bike still has room to turn.
        room = 1.2 if e["id"] in ALONG else 0.5
        wall = shapely.Polygon(pairs(e["ring"])).buffer(room, join_style="mitre").exterior
        yield {"solid": degrees(shapely.get_coordinates(wall)[:-1]), "why": f"Walls of {e['name']} station, exit {e['exit'] or '?'}"}
    yield {"closed": [e["id"] for e in entrances], "why": "Station entrances, drawn by the transit layer"}


def holes():
    """The stairs of each station entrance go down through the ground."""
    for e in json.loads((DATA / "entrances.json").read_text()):
        door, way = np.array(e["door"]), np.array(e["way"])
        across = np.array([-way[1], way[0]])
        back, run, wide = e["stairs"]
        # A little wider than the stairs. The floor of the hall covers the rim.
        corners = [(back - 0.1, -1), (back + run + 0.1, -1), (back + run + 0.1, 1), (back - 0.1, 1)]
        ring = [door - way * u + across * side * (wide / 2 + 0.1) for u, side in corners]
        yield {"area": degrees(ring), "from": SOLID, "to": "none", "why": f"Stairs down to {e['name']} station, exit {e['exit'] or '?'}"}


def forecourts():
    """Paving before every door that has grass there, joined to the nearest path or street."""
    net = np.load(ROOT / ".cache" / "map" / "network.npz", allow_pickle=True)
    line = shapely.linestrings(np.stack([net["xy"][net["a"]], net["xy"][net["b"]]], 1))
    flat = (net["level"] == 0) & (np.maximum(net["y"][net["a"]], net["y"][net["b"]]) < 0.1)
    line = line[flat]
    tree = shapely.STRtree(line)
    for e in json.loads((DATA / "entrances.json").read_text()):
        door, way = np.array(e["door"]), np.array(e["way"])
        across = np.array([-way[1], way[0]])
        half = min(e["wide"], e["stairs"][2] + 2) / 2
        apron = shapely.Polygon([door + way * u + across * v for u, v in ((-0.3, -half), (4, -half), (4, half), (-0.3, half))])
        # Look from the front of the paving, so that the way there never cuts back through the station.
        start = door + way * 2.4
        front = shapely.Polygon([start + way * u + across * v for u, v in ((0, -45), (45, -45), (45, 45), (0, 45))])
        walls = shapely.union_all([outline for _, outline in area.buildings(front)])
        ways = [shapely.LineString([start, shapely.get_coordinates(shapely.ops.nearest_points(shapely.Point(start), line[i].intersection(front))[1])[0]]) for i in tree.query(front, "intersects")]
        ways = [w for w in ways if not w.buffer(1).intersects(walls)]
        walk = min(ways, key=lambda w: w.length, default=None)
        shape = apron if walk is None else apron.union(walk.buffer(1.6, cap_style="square"))
        yield {"area": degrees(shapely.get_coordinates(shapely.simplify(shape, 0.05).exterior)[:-1]), "from": ["land", "grass"], "to": "plaza", "why": f"Forecourt of {e['name']} station, exit {e['exit'] or '?'}"}


def main():
    # The holes come last, so that nothing paves them over.
    requests = [*bridges(), *solids(), *forecourts(), *holes()]
    rows = ",\n".join("  " + json.dumps(r) for r in requests)
    OUT.write_text(f"[\n{rows}\n]\n")
    print(f"{len(requests)} requests in {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    sys.exit(main())
