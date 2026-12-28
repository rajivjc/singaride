"""Changes to the ground that the agents who build landmarks ask for.

Each file in places/ is a list of requests, so agents never edit the same file:

    {"ways": ["OCBC Skyway"], "do": "remove"}
    {"ways": ["The Helix"], "raised": true, "do": "leave to layer"}
    {"ways": ["c4733c68"], "raised": true, "width": 9.4, "railing": false}
    {"area": [[lat, lon], ...], "from": ["land"], "to": "plaza", "near": "water", "within": 30}

See places/README.md for what each part means.
"""

import json
from pathlib import Path

import numpy as np
import shapely

import config as cfg
from geo import project

FOLDER = Path(__file__).parent / "places"
KEYS = {"ways", "raised", "do", "width", "railing", "area", "from", "to", "near", "within", "circle", "open", "closed", "gap", "along", "slope", "points", "solid", "level", "look", "why"}
LOOKS = {"brick", "greybrick", "road"}  # materials that paving can have without being ridden differently


def requests():
    out = []
    for path in sorted(FOLDER.glob("*.json")):
        for request in json.loads(path.read_text()):
            unknown = set(request) - KEYS
            if unknown:
                raise ValueError(f"{path.name}: {', '.join(sorted(unknown))} is not something a request can say")
            if request.get("to") and request["to"] not in cfg.SURFACES:
                raise ValueError(f"{path.name}: there is no surface called {request['to']}")
            if request.get("look", "brick") not in LOOKS:
                raise ValueError(f"{path.name}: there is no look called {request['look']}")
            out.append(request)
    return out


def spot(points):
    """Latitude and longitude pairs to SVY21."""
    return shapely.get_coordinates(project(shapely.points([[lon, lat] for lat, lon in points])))


def region(request):
    """The area a request covers, in SVY21, or None if it names no area."""
    if "area" in request:
        return shapely.make_valid(shapely.Polygon(spot(request["area"])))
    if "circle" in request:
        lat, lon, radius = request["circle"]
        return shapely.Point(spot([[lat, lon]])[0]).buffer(radius, quad_segs=12)
    return None


def chosen(net, request):
    """Pieces of the ways a request names, by name or by the start of their id."""
    info = net["info"][net["seg"]]
    if "ways" in request:
        names = request["ways"]
        by_segment = np.array([any(s[3] == n or (len(n) >= 6 and str(s[0]).startswith(n)) for n in names) for s in net["info"]])
        pick = by_segment[net["seg"]]
    else:
        pick = np.zeros(len(info), bool)
    if request.get("raised"):
        pick &= net["level"] > 0
    where = region(request)
    if where is not None:
        pick &= shapely.intersects(where, net["line"])
    return pick


def remove_ways(net):
    """Take out ways that are left out altogether, and lay flat those that should be."""
    keep = np.ones(len(net["line"]), bool)
    for request in requests():
        if request.get("do") == "remove":
            keep &= ~chosen(net, request)
        elif request.get("do") == "flatten":
            pick = chosen(net, request)
            low = np.unique(np.r_[net["na"][pick], net["nb"][pick]])
            for y, node in (("ya", "na"), ("yb", "nb")):
                net[y] = np.where(np.isin(net[node], low), 0, net[y])
            net["level"] = np.where(pick, 0, net["level"])
            level = np.maximum(np.abs(net["ya"]), np.abs(net["yb"])) <= cfg.FLAT
            net["flat"] = net["flat"] | (level & (net["level"] == 0))
        elif "slope" in request:
            lat, lon, flat, length, top = request["slope"]
            foot, pick = spot([[lat, lon]])[0], chosen(net, request)
            low = np.unique(np.r_[net["na"][pick], net["nb"][pick]])
            for y, node, at in (("ya", "na", "pa"), ("yb", "nb", "pb")):
                away = np.hypot(*(net[at] - foot).T) - flat
                here = np.isin(net[node], low) & (away < length)
                net[y] = np.where(here, top * np.clip(away / length, 0, 1), net[y])
        elif "points" in request:
            set_points(net, request)
    return {k: v if k == "info" else v[keep] for k, v in net.items()}


def set_points(net, request):
    """Give single points of the ways a height, and move those that also name a new place."""
    pick = chosen(net, request)
    ids = np.r_[net["na"][pick], net["nb"][pick]]
    at = np.r_[net["pa"][pick], net["pb"][pick]]
    for lat, lon, height, *to in request["points"]:
        here = spot([[lat, lon]])[0]
        away = np.hypot(*(at - here).T)
        if not len(away) or away.min() > 50:
            continue  # it lies in an area that isn't being built now
        if away.min() > 1.5:
            raise ValueError(f"{request['ways']}: no point within 1.5 m of {lat}, {lon}")
        node = ids[away.argmin()]
        for y, n, p in (("ya", "na", "pa"), ("yb", "nb", "pb")):
            net[y] = np.where(net[n] == node, height, net[y])
            if to:
                net[p] = np.where((net[n] == node)[:, None], spot([to])[0], net[p])
    net["line"] = shapely.linestrings(np.stack([net["pa"], net["pb"]], axis=1))
    net["flat"] = (np.maximum(np.abs(net["ya"]), np.abs(net["yb"])) <= cfg.FLAT) & (net["level"] == 0)


def set_ways(net):
    """Widths, and which decks and railings another layer draws instead."""
    net["elsewhere"] = np.zeros(len(net["line"]), bool)
    net["bare"] = np.zeros(len(net["line"]), bool)
    for request in requests():
        pick = chosen(net, request)
        if "width" in request:
            left, right = request["width"] if isinstance(request["width"], list) else [request["width"] / 2] * 2
            net["reach"][pick] = [left, right, left, right]
            net["width"] = np.where(pick, left + right, net["width"])
        if request.get("do") == "leave to layer":
            net["elsewhere"] |= pick
        if request.get("railing") is False:
            net["bare"] |= pick


def open_buildings():
    """Ids, or the start of them, of buildings that streets run through."""
    return [i for request in requests() for i in request.get("open", [])]


def closed_buildings():
    """Ids, or the start of them, of buildings with no way through, whatever the map says."""
    return [i for request in requests() for i in request.get("closed", [])]


def crossed(net, along, area):
    """The other roads that a paved lane runs into. Its line ends in their middle, but the paving stops at their edge."""
    others = np.flatnonzero(~along & (net["surface"] == "road") & net["flat"])
    others = others[shapely.intersects(net["line"][others], area)]
    reach = np.maximum(net["width"][others] / 2, net["reach"][others].max(axis=1))
    return shapely.union_all(shapely.buffer(net["line"][others], reach, cap_style="flat"))


def solid_shapes():
    """Things that stand on a path, such as stairs up to a bridge. The path stops there."""
    return [shapely.make_valid(shapely.Polygon(spot(r["solid"]))) for r in requests() if "solid" in r]


def fences():
    """Walls, railings and hedges round the houses that were surveyed from photos."""
    folder = cfg.ROOT / "tools" / "buildings" / "surveys"
    lines = [e["line"] for path in sorted(folder.glob("*.json")) for b in json.loads(path.read_text())["buildings"].values() for e in b.get("edge") or []]
    return project([shapely.LineString([(lon, lat) for lat, lon in line]) for line in lines if len(line) > 1])


def ponds():
    """Water that lies higher than the sea: (area, height)."""
    return [(region(r), r["level"]) for r in requests() if "level" in r]


def repaint(net):
    """Areas whose surface changes: (area, surfaces to change, new surface, near what, within how far)."""
    out = []
    for r in requests():
        if "to" not in r:
            continue
        area = region(r)
        if "along" in r:
            along = chosen(net, {"ways": r["along"]})
            area = shapely.union_all(shapely.buffer(net["line"][along], r["within"], quad_segs=3))
            if "road" in r.get("from", []):
                # Scraps left between two crossing roads are not part of the lane.
                left = shapely.get_parts(area.difference(crossed(net, along, area)))
                area = shapely.union_all(left[shapely.area(left) > 50])
        out.append((area, set(r.get("from", ["land"])), r["to"], r.get("near"), r.get("within", 0)))
    return out


def looks(net):
    """Paving that only looks different: (material, where)."""
    out = []
    for r in requests():
        if "look" in r:
            along = chosen(net, {"ways": r["along"]}) if "along" in r else None
            out.append((r["look"], region(r) if along is None else shapely.union_all(shapely.buffer(net["line"][along], r["within"], quad_segs=3))))
    return out


def shared(net):
    """Lanes whose road was turned into paving, which bikes ride into from the street."""
    lanes = [r["along"] for r in requests() if "along" in r and "road" in r.get("from", [])]
    return [shapely.buffer(line, 1.5) for names in lanes for line in net["line"][chosen(net, {"ways": names})]]


def gaps():
    """Openings in shoreline walls, where another layer's ramp or steps meet the ground."""
    return [shapely.Point(spot([r["gap"][:2]])[0]).buffer(r["gap"][2]) for r in requests() if "gap" in r]
