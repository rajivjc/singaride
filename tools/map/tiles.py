"""Step 3. Turn the network and the map polygons into the contents of each tile.

Every tile is worked out from everything within MARGIN metres of it, then cut at
its edge, so a tile and its neighbour agree along the edge they share.
"""

import json
from collections import defaultdict

import mapbox_earcut
import numpy as np
import shapely
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from shapely import STRtree
from shapely.geometry import LineString, MultiPolygon, Polygon, box
from shapely.ops import substring, unary_union

import beaches
import config as cfg
import estates
import junctions
import kerbs
import places
import verges
from geo import load, name_of
from network import NETWORK, OPEN_SIDED

MARGIN = 48
GRID = 1 / 64  # everything snaps to the step that positions are stored in
SHALLOW = 0.15  # dips smaller than this need no hole in the ground
STRIP = 5.0  # gaps between a street and a building up to this wide are footpath
FORECOURT = 15.0  # and up to this wide, plaza
COURT = 30.0  # bare ground between buildings that are no further apart is plaza too
STOP_PAD = (11.0, 6.0)  # paving at a bus stop: how far along the road, and how deep behind the kerb
OFF_KERB = 3.0  # how far into a road a mapped footway may run and still belong on the pavement
KERB = 0.15
KERB_TOP = 0.125  # just above a footpath, so that the two do not flicker
HEADROOM = 2.0
ROLL_ON = 0.35  # a deck this near the ground is open at the sides
RAIL = 1.1
LANE_ROOM = 0.7  # from the middle of a lane to the side of a raised road
SLAB = 0.6
TUNNEL_ROOM = 4.4
STOREY = 3.5

GRASS = {
    "grass", "meadow", "park", "garden", "pitch", "golf_course", "fairway", "green", "rough", "tee", "driving_range",
    "recreation_ground", "playground", "cemetery", "grave_yard", "wood", "forest", "scrub", "grassland", "village_green",
    "nature_reserve", "shrubbery", "heath", "flowerbed", "farmland", "orchard", "allotments", "greenfield",
}
SAND = {"beach", "sand", "bunker"}
PAVED = {"pedestrian", "plaza", "apron", "runway", "taxiway"}
# Rooftop and garden pools are not places a bike can reach or fall into.
NOT_OPEN_WATER = {"swimming_pool", "fountain", "waterfall", "wastewater", "water_tank"}

S = {}  # shared, read-only, filled by prepare() before the workers start


def parts(geometry, kind="Polygon"):
    """The simple pieces of one type inside any geometry."""
    if hasattr(geometry, "geoms"):
        return [p for g in geometry.geoms for p in parts(g, kind)]
    return [geometry] if geometry.geom_type == kind and not geometry.is_empty else []


def polygonal(geometry):
    return MultiPolygon(parts(geometry))


def prepare(bounds):
    """Load what lies within `bounds` (SVY21) plus the margin."""
    area = box(*bounds).buffer(400, join_style="mitre")

    d = np.load(cfg.CACHE / NETWORK, allow_pickle=True)
    xy, y, a, b = d["xy"], d["y"], d["a"], d["b"]
    x0, y0, x1, y1 = area.bounds
    inside = (xy[:, 0] > x0) & (xy[:, 0] < x1) & (xy[:, 1] > y0) & (xy[:, 1] < y1)
    keep = np.flatnonzero(inside[a] | inside[b])
    a, b = a[keep], b[keep]
    net = {
        "pa": xy[a], "pb": xy[b], "ya": y[a], "yb": y[b], "na": a, "nb": b,
        "width": d["width"][keep], "level": d["level"][keep], "covered": d["covered"][keep], "seg": d["seg"][keep],
    }
    used, net["seg"] = np.unique(net["seg"], return_inverse=True)
    net["info"] = d["segments"][used]
    net["surface"] = net["info"][:, 4][net["seg"]]
    flat = (np.maximum(np.abs(net["ya"]), np.abs(net["yb"])) <= cfg.FLAT) & (net["level"] == 0)
    net["flat"] = flat
    net["line"] = shapely.linestrings(np.stack([net["pa"], net["pb"]], axis=1))

    cover = defaultdict(list)
    for source in ("water", "land_use", "land", "infrastructure"):
        rows, shapes = load(source, ["subtype", "class", "level"])
        for i in STRtree(shapes).query(area, predicate="intersects"):
            row, shape = rows[i], shapes[i]
            if shape.geom_type not in ("Polygon", "MultiPolygon"):
                continue
            cls = row["class"]
            if source == "water":
                if cls in NOT_OPEN_WATER or (row["level"] or 0) != 0:
                    continue
                kind = "water"
            elif cls in GRASS:
                kind = "grass"
            elif cls in SAND:
                kind = "sand"
            elif cls in PAVED:
                kind = "plaza"
            elif cls == "pier":
                kind = "boardwalk"
            else:
                continue
            cover[kind].append(shapely.make_valid(shape))
    S["cover"] = {k: (np.array(v, dtype=object), STRtree(v)) for k, v in cover.items()}

    S["buildings"] = load_buildings("building", area)
    S["building_tree"] = STRtree([f["shape"] for f in S["buildings"]])
    S["parts"] = load_buildings("building_part", area)
    S["part_tree"] = STRtree([f["shape"] for f in S["parts"]])
    guess_heights(S["buildings"])
    attach_parts()
    S["points"] = load_points(area)
    S["town"] = estates.prepare(bounds, area, S["buildings"])
    net = leave_buildings(places.remove_ways(net))
    net = lay_roads(net, bounds)
    S["homes"] = verges.prepare(*load("land_use", ["class"]), area)
    if S["town"]:
        S["town"]["cycling"] = estates.cycling(net, area)
        S["town"]["cycling_tree"] = STRtree(S["town"]["cycling"])
    S["repaint"], S["gaps"], S["ponds"] = places.repaint(net), places.gaps(), places.ponds()
    S["shared"] = places.shared(net)
    S["looks"] = places.looks(net)
    S["net"] = net
    S["net_tree"] = STRtree(net["line"])


def lay_roads(net, bounds):
    """Ground-level road and footpath areas, from LTA's lines where it has them."""
    area = box(*bounds).buffer(200, join_style="mitre").bounds
    lines = {kind: kerbs.load(kind, area) for kind in ("kerb", "footpath", "marking")}
    kerb = kerbs.Pieces(lines["kerb"])
    height = kerbs.kerb_heights(kerb, net)
    roads, share = kerbs.measure(net, kerb, height)
    places.set_ways(net)
    net = junctions.smooth(net)
    room_to_keep_left(net)
    if S["town"]:
        print(f"  {estates.landings(net)} pieces of stairs moved for level landings")
    # Pieces that were evened out down to ground level are now part of the ground.
    short = net["flat"] & (net["surface"] == "road") & (shapely.length(net["line"]) <= junctions.FINE)
    roads = unary_union([roads, *junctions.surfaces(net, np.flatnonzero(short))])
    deck_shapes(net)
    print(f"  {share:.0%} of road length measured to a kerb", flush=True)
    # Kerbs on bridges and in tunnels do not shape the ground.
    off = np.bincount(kerb.owner, np.abs(height) >= kerbs.SAME_LEVEL, len(lines["kerb"]))
    level = off <= np.bincount(kerb.owner, minlength=len(lines["kerb"])) / 2
    roads = kerbs.settle(roads, net, lines["kerb"][level], lines["marking"], unary_union(S["deck_poly"]))
    strips = kerbs.footpaths(kerbs.Pieces(lines["footpath"], 3.0), kerb, roads)
    roads, strips = trim_teeth(shapely.simplify(roads, 0.05)), shapely.simplify(strips, 0.05)

    for w, south, e, n in (cfg.AREAS[a] for a in cfg.EVEN_KERBS):
        homes = box(w * cfg.TILE, south * cfg.TILE, (e + 1) * cfg.TILE, (n + 1) * cfg.TILE)
        if homes.intersects(area_box := box(*area)):
            even = polygonal(trim_teeth(roads.intersection(homes), wide=6.0, most=14.0).simplify(0.2))
            roads = polygonal(unary_union([even, roads.difference(homes)])) if not homes.contains(area_box) else even

    # Kerbs and footpaths on a bridge must not become ground across the water under it.
    spanned = under_bridges(net)
    roads, strips = shapely.difference(roads, spanned), shapely.difference(strips, spanned)
    onto_pavement(net, roads, unary_union([*strips]))
    net["drawn"] = already_paved(net, strips)

    # Kerbed islands: small ones are paved, larger ones are planted.
    islands = [shapely.Polygon(ring) for p in parts(roads) for ring in p.interiors]
    solid = STRtree([b["shape"] for b in S["buildings"]])
    islands = [p for p in islands if p.area < 2500 and not p.intersects(spanned) and len(solid.query(p, predicate="intersects")) == 0]
    paved = [p for p in islands if p.area < 80]
    S["roads"] = {
        "road": in_tiles(roads, bounds),
        "footpath": in_tiles(unary_union([*strips, *paved]), bounds),
        "grass": in_tiles(unary_union([p for p in islands if p.area >= 80]), bounds),
    }
    return net


def trim_teeth(area, wide=2.4, most=3.0):
    """Even out the small teeth and notches that measuring leaves where a road bends.

    Only tiny pieces (`most` square metres) change, so narrow dividers and lanes stay.
    """
    def moved(shape, by):
        return shape.buffer(by, join_style="mitre", mitre_limit=2)
    small = lambda g: [p for p in parts(g) if 0.01 < p.area < most]
    teeth = small(area.difference(moved(moved(area, -wide / 2), wide / 2 + 0.01)))
    # The edges overlap a little, or slivers would stay between the pieces.
    area = area.difference(unary_union([moved(p, 0.01) for p in teeth]))
    notches = small(moved(moved(area, wide / 2), -wide / 2 - 0.01).difference(area))
    return polygonal(unary_union([area, *[moved(p, 0.02) for p in notches]])).simplify(0.05)


def under_bridges(net):
    """Open water beneath and just beside bridges."""
    raised = STRtree(np.array(S["deck_poly"], dtype=object)[net["level"][S["deck_ids"]] > 0])
    shapes, _ = S["cover"].get("water", ([], None))
    out = []
    for water in shapes:
        near = raised.query(water, predicate="intersects")
        if len(near):
            out.append(water.intersection(shapely.union_all(shapely.buffer(raised.geometries[near], 8))))
    # The road or path that leads onto the bridge keeps the ground it stands on.
    out = unary_union(out)
    banks = [i for i in STRtree(net["line"]).query(out, predicate="intersects") if net["flat"][i]] if not out.is_empty else []
    return out.difference(shapely.union_all(shapely.buffer(net["line"][banks], net["width"][banks] / 2, cap_style="square"))) if banks else out


def onto_pavement(net, roads, paving):
    """Move mapped footways that run just inside a road onto the pavement beside it.

    Many of them were drawn along the kerb line or a step into the road, so
    people would walk there and no car could park. Crossings, shared lanes, and
    corners that a road, a stair or a bridge also uses, stay where they are.
    """
    cross = np.isin(net["info"][:, 2], ("crosswalk", "cycle_crossing"))[net["seg"]]
    shared = np.any([places.chosen(net, {"ways": r["along"]}) for r in places.requests() if "along" in r] or [np.zeros(len(cross), bool)], axis=0)
    stay = np.any([places.chosen(net, r) for r in places.requests() if r.get("do") == "stay"] or [np.zeros(len(cross), bool)], axis=0)
    path = net["flat"] & (net["surface"] == "footpath")
    way = net["pb"] - net["pa"]
    size = np.hypot(*way.T)
    pick = np.flatnonzero(path & ~cross & ~shared & ~stay & ~net["covered"] & (size > 3))
    edge = shapely.boundary(roads)
    if not len(pick) or roads.is_empty or paving.is_empty:
        return
    pick = pick[shapely.dwithin(net["line"][pick], edge, OFF_KERB)]
    if not len(pick):
        return
    # Where the kerb is, seen from points along each line.
    share = (np.arange(8) + 0.5) / 8
    at = net["pa"][pick][:, None] + way[pick][:, None] * share[:, None]
    pieces = shapely.get_parts(edge)
    corners, ring = shapely.get_coordinates(pieces, return_index=True)
    same = ring[1:] == ring[:-1]
    sides = STRtree(shapely.linestrings(np.stack([corners[:-1][same], corners[1:][same]], axis=1)))
    dots = shapely.points(at.reshape(-1, 2))
    near = sides.geometries[sides.nearest(dots)]
    foot = shapely.get_coordinates(shapely.line_interpolate_point(near, shapely.line_locate_point(near, dots))).reshape(at.shape)
    shapely.prepare([roads, paving])
    within = shapely.contains(roads, dots).reshape(at.shape[:2])
    left = np.stack([-way[pick][:, 1], way[pick][:, 0]], axis=1) / size[pick][:, None]
    aside = np.einsum("ijk,ik->ij", foot - at, left)  # to the kerb, left of the line
    away = np.hypot(*np.moveaxis(foot - at, 2, 0))
    outward = np.where(within, 1, -1) * np.sign(aside)  # which side the pavement is on
    turn = np.sign(outward.sum(axis=1))
    beside = (np.abs(aside) > 0.8 * away) & (outward == turn[:, None]) & (away < OFF_KERB)
    depth = np.where(within, away, -away)
    along = beside.mean(axis=1) > 0.6
    depth = np.ma.median(np.ma.array(depth, mask=~beside), axis=1).filled(-9)
    step = np.full(len(pick), np.nan)
    ramps = ~net["flat"] & (np.minimum(net["ya"], net["yb"]) < 3.5) & (np.maximum(net["ya"], net["yb"]) > 0)
    ramps = shapely.buffer(net["line"][ramps], net["width"][ramps] / 2 + 0.2, cap_style="flat")
    fences = places.fences()
    fences = np.r_[shapely.buffer(fences, 0.9), shapely.buffer(fences, 0.3)]  # room to ride past, and the fence itself
    homes = STRtree([*S["building_tree"].geometries, *places.solid_shapes(), *ramps, *fences])
    hit = np.zeros(len(pick), bool)
    hit[homes.query(shapely.buffer(net["line"][pick], 0.3), predicate="intersects")[0]] = True
    # The widest place that fits wins. Where LTA drew no pavement, the way brings its own.
    for room, wall, drawn in ((1.0, 0.8, False), (0.5, 0.3, True), (0.7, 0.3, True), (1.0, 0.3, True)):
        new = at + (left * (turn * (depth + room))[:, None])[:, None]
        spots = shapely.points(new.reshape(-1, 2))
        fits = (shapely.contains(paving, spots) if drawn else ~shapely.contains(roads, spots)).reshape(at.shape[:2]).mean(axis=1) > 0.7
        inner = shapely.buffer(shapely.linestrings(new[:, [0, -1]]), wall)
        blocked = np.zeros(len(pick), bool)
        blocked[homes.query(inner, predicate="intersects")[0]] = True
        step = np.where(along & fits & ~(blocked & ~hit) & (depth > 0.1 - room), depth + room, step)
    moved = np.isfinite(step)
    pull = defaultdict(list)
    for i, n, d in zip(pick[moved], (left * turn[:, None])[moved], step[moved]):
        for end in ("na", "nb"):
            pull[net[end][i]].append((n, d))
    held = ~path | stay
    fixed = np.isin(np.arange(max(net["na"].max(), net["nb"].max()) + 1), np.r_[net["na"][held], net["nb"][held]])
    shift = {}
    for node, rows in pull.items():
        move = np.linalg.pinv(np.array([n for n, _ in rows]), rcond=0.35) @ np.array([d for _, d in rows])
        if not fixed[node] and np.hypot(*move) < OFF_KERB + 1:
            shift[node] = move
    # Not into a building, a garden wall or a ramp that the line kept clear of before.
    ends = [np.array([shift.get(k, (0.0, 0.0)) for k in net[end]]) for end in ("na", "nb")]
    touched = np.flatnonzero(np.any(np.hstack(ends) != 0, axis=1))
    if len(touched):
        new = shapely.buffer(shapely.linestrings(np.stack([net["pa"] + ends[0], net["pb"] + ends[1]], axis=1)[touched]), 0.2)
        before = set(map(tuple, homes.query(shapely.buffer(net["line"][touched], 0.2), predicate="intersects").T))
        for i, home in homes.query(new, predicate="intersects").T:
            if (i, home) not in before:
                shift.pop(net["na"][touched[i]], None), shift.pop(net["nb"][touched[i]], None)
    # Where an end has to stay, a short piece leads from it to the line in its new place.
    extra, fresh = [], len(fixed)
    for i, d, n in zip(pick[moved], step[moved], (left * turn[:, None])[moved]):
        unit, lead = way[i] / size[i], min(3.0, size[i] / 8)
        if net["na"][i] not in shift and net["nb"][i] not in shift and size[i] < 8:
            continue
        for end, node, ahead in (("pa", "na", 1), ("pb", "nb", -1)):
            if net[node][i] in shift:
                continue
            old = net[end][i].copy(), net[node][i]
            known = set(homes.query(shapely.buffer(net["line"][i], 0.2), predicate="intersects"))
            # Further along, if a wall stands where the short piece would run.
            for ahead_by in (lead, 2 * lead, 3 * lead):
                spot = old[0] + unit * ahead_by * ahead + n * d
                if not set(homes.query(shapely.buffer(LineString([old[0], spot]), 0.2), predicate="intersects")) - known:
                    break
            else:
                continue
            net[end][i] = spot
            net[node][i] = fresh
            extra.append((i, end, *old, net[end][i].copy(), fresh))
            fresh += 1
    for end, node in (("pa", "na"), ("pb", "nb")):
        net[end] = net[end] + np.array([shift.get(k, (0.0, 0.0)) for k in net[node]])
    if extra:
        first = len(net["na"])
        source = np.array([e[0] for e in extra])
        for k in net:
            if k != "info":
                net[k] = np.concatenate([net[k], net[k][source]])
        for j, (_, end, here, node, there, new) in enumerate(extra, first):
            ends = (("pa", "na", here, node), ("pb", "nb", there, new))
            for (p, n, _, _), (_, _, spot, name) in zip(ends, ends if end == "pa" else ends[::-1]):
                net[p][j], net[n][j] = spot, name
    net["line"] = shapely.linestrings(np.stack([net["pa"], net["pb"]], axis=1))


def already_paved(net, strips):
    """Which mapped footways run along a surveyed one, and so need no strip of their own."""
    near = shapely.union_all(shapely.buffer(strips, 1.5, quad_segs=2))
    shapely.prepare(near)
    out = np.zeros(len(net["line"]), bool)
    paths = np.flatnonzero(net["flat"] & (net["surface"] == "footpath"))
    spots = shapely.line_interpolate_point(net["line"][paths][:, None], np.linspace(0.1, 0.9, 5), normalized=True)
    out[paths] = shapely.intersects(near, spots).mean(axis=1) > 0.75
    return out


def in_tiles(shape, bounds):
    """A large shape cut along the grid, so that each tile only handles what is near it."""
    x0, y0, x1, y1 = (int(v // cfg.TILE) for v in bounds)
    pieces = np.array(parts(shapely.make_valid(shape)), dtype=object)
    tree = STRtree(pieces)
    out = {}
    for tx in range(x0 - 1, x1 + 2):
        for ty in range(y0 - 1, y1 + 2):
            cell = box(tx * cfg.TILE, ty * cfg.TILE, (tx + 1) * cfg.TILE, (ty + 1) * cfg.TILE)
            piece = polygonal(shapely.union_all(shapely.intersection(pieces[tree.query(cell, predicate="intersects")], cell)))
            if not piece.is_empty:
                out[tx, ty] = piece
    return out


def solids(building):
    """The parts of a building that stop a bike at ground level."""
    if building["class"] not in OPEN_SIDED:
        return [building] if building["base"] < 2.5 else []
    # Some whole developments are mapped as one roof, with real towers under it.
    return [p for p in building["parts"] if p["base"] < 2.5 and p["height"] > 12]


def dead_ends(net, passages, solid):
    """Passages inside buildings that can be reached from one side only, or not at all."""
    middle = shapely.line_interpolate_point(net["line"][passages], 0.5, normalized=True)
    indoors = passages[np.unique(STRtree(solid).query(middle, predicate="within")[0])]
    size = max(net["na"].max(), net["nb"].max()) + 1
    links = coo_matrix((np.ones(len(indoors)), (net["na"][indoors], net["nb"][indoors])), shape=(size, size))
    group = connected_components(links, directed=False)[1]
    outside = np.ones(len(net["line"]), bool)
    outside[indoors] = False
    reached = np.unique(np.r_[net["na"][outside], net["nb"][outside]])
    doors = np.bincount(group[reached], minlength=group.max() + 1)
    return indoors[doors[group[net["na"][indoors]]] < 2]


def leave_buildings(net):
    """Drop the parts of small ground-level ways that run inside buildings.

    These are corridors and car parks that nobody tagged as indoors. Main roads
    and tagged passages stay, and the building is opened up for them instead.
    Passages that lead nowhere go too, and so do all those through a building
    that its landmark keeps closed.
    """
    main = np.array([c in cfg.MAIN_ROADS for c in net["info"][:, 1]])[net["seg"]]
    opened = tuple(places.open_buildings())
    through = S["town"]["open"] if S.get("town") else set()
    solid = [p["shape"] for b in S["buildings"] if b["id"] not in through and not (opened and b["id"].startswith(opened)) for p in solids(b)]
    solid += places.solid_shapes()
    minor = np.flatnonzero(net["flat"] & ~net["covered"] & ~main)
    pairs = STRtree(solid).query(net["line"][minor], predicate="intersects")
    touching = defaultdict(list)
    for m, home in pairs.T:
        touching[minor[m]].append(solid[home])
    passages = np.flatnonzero(net["flat"] & net["covered"] & ~main)
    shut = tuple(places.closed_buildings())
    closed = places.solid_shapes() + [p["shape"] for b in S["buildings"] if shut and b["id"].startswith(shut) for p in solids(b)]
    if closed:
        for m, home in STRtree(closed).query(net["line"][passages], predicate="intersects").T:
            touching[passages[m]].append(closed[home])
    if S.get("town"):
        for i, flight in estates.under_stairs(net):
            touching[i].append(flight)
    for i in dead_ends(net, passages, solid):
        touching[i].append(net["line"][i].buffer(0.1))
    source, ends = [], []
    for i in range(len(net["line"])):
        if i not in touching:
            source.append(i), ends.append((net["pa"][i], net["pb"][i]))
            continue
        for piece in parts(net["line"][i].difference(unary_union(touching[i])), "LineString"):
            if piece.length > 0.5:
                source.append(i), ends.append((np.array(piece.coords[0]), np.array(piece.coords[-1])))
    out = {k: (v if k == "info" else v[source]) for k, v in net.items()}
    out["pa"], out["pb"] = np.array([e[0] for e in ends]), np.array([e[1] for e in ends])
    out["line"] = shapely.linestrings(np.stack([out["pa"], out["pb"]], axis=1))
    # An end that was cut off no longer meets the ways it used to.
    fresh = max(net["na"].max(), net["nb"].max()) + 1 + np.arange(2 * len(source)).reshape(-1, 2)
    for column, (end, node) in enumerate((("pa", "na"), ("pb", "nb"))):
        cut = np.any(np.abs(out[end] - net[end][source]) > 1e-6, axis=1)
        out[node] = np.where(cut, fresh[:, column], out[node])
    return out


# --- Bridges, ramps and tunnels ---------------------------------------------


def room_to_keep_left(net):
    """Make the foot of a ramp wide enough on both sides of its line for a lane.

    Where the line is far from the middle, whoever keeps left misses the ramp and ends up under it.
    Higher up the road goes back to its measured width.
    """
    ramp = ~net["flat"] & (net["surface"] == "road") & (net["level"] >= 0)
    for end, y in ((0, "ya"), (2, "yb")):
        foot = np.clip((3 - net[y]) / 1.5, 0, 1)
        for a, b in ((end, end + 1), (end + 1, end)):
            # A quarter of the whole width, and LANE_ROOM for the bike.
            least = (net["reach"][:, b] / 4 + LANE_ROOM) * 4 / 3
            more = np.maximum(np.minimum(least, net["reach"][:, b]) - net["reach"][:, a], 0)
            net["reach"][:, a] += np.where(ramp, more * foot, 0)
    net["width"] = np.where(ramp, np.maximum(net["width"], net["reach"].sum(axis=1) / 2), net["width"])


def deck_shapes(net):
    """Four corners for every piece that is off the ground, joined where roads continue."""
    deck = np.flatnonzero(~net["flat"])
    ends = defaultdict(list)
    for i in deck:
        d = net["pb"][i] - net["pa"][i]
        d = d / max(np.hypot(*d), 1e-9)
        ends[net["na"][i]].append((i, 0, d))
        ends[net["nb"][i]].append((i, 1, -d))

    def sides(i, end, forward):
        """Distance to the left and right edges, for someone going forwards or backwards through a piece."""
        left, right = net["reach"][i][2 * end : 2 * end + 2]
        return (left, right) if forward else (right, left)

    # At each node, pair the two pieces of one surface that run on most directly.
    across, longer = {}, {}
    slope = (net["yb"] - net["ya"]) / np.maximum(shapely.length(net["line"]), 1e-9)
    for meeting in ends.values():
        options = []
        for u in range(len(meeting)):
            for v in range(u + 1, len(meeting)):
                i, _, di = meeting[u]
                j, _, dj = meeting[v]
                if net["surface"][i] == net["surface"][j]:
                    options.append((float(di @ dj), u, v))
        taken = set()
        for dot, u, v in sorted(options):
            if dot > -0.5 or u in taken or v in taken:
                continue
            taken |= {u, v}
            (i, ei, di), (j, ej, dj) = meeting[u], meeting[v]
            run = dj - di
            run /= np.hypot(*run)
            stretch = 1 / max(abs(run @ di), 0.5)
            normal = np.array([-run[1], run[0]]) * stretch
            # `run` leaves piece i, so it goes forwards through i if this is i's far end.
            forward_i, forward_j = ei == 1, ej == 0
            left, right = (np.array(sides(i, ei, forward_i)) + sides(j, ej, forward_j)) / 2
            for k, e, forward in ((i, ei, forward_i), (j, ej, forward_j)):
                across[k, e] = (normal * left, -normal * right) if forward else (-normal * right, normal * left)
        # A sharp turn leaves a notch at the outer corner, so both pieces run on to fill it.
        if len(meeting) == 2 and not taken and options:
            for (i, e, _), (j, f, _) in (meeting, meeting[::-1]):
                more = max(net["reach"][j][2 * f : 2 * f + 2].min() - 0.1, 0)
                # Not on a steep corner, where it would stand out as a step.
                if more * max(abs(slope[i]), abs(slope[j])) < 0.22:
                    longer[i, e] = more
    corners = {}
    for i in deck:
        d = net["pb"][i] - net["pa"][i]
        d = d / max(np.hypot(*d), 1e-9)
        square = np.array([-d[1], d[0]])
        (al, ar), (bl, br) = (across.get((i, e), (square * net["reach"][i][2 * e], -square * net["reach"][i][2 * e + 1])) for e in (0, 1))
        a, b = net["pa"][i] - d * longer.get((i, 0), 0), net["pb"][i] + d * longer.get((i, 1), 0)
        corners[i] = np.array([a + al, a + ar, b + br, b + bl])  # left, right, right, left
    heights = unfold(corners, {
        i: np.repeat([net["ya"][i] - slope[i] * longer.get((i, 0), 0), net["yb"][i] + slope[i] * longer.get((i, 1), 0)], 2) for i in deck
    }, net)
    poly = np.array([shapely.make_valid(Polygon(corners[i])) for i in deck], dtype=object)
    # A crossing is paint on the road, not a raised strip of its own.
    crossing = np.isin(net["info"][:, 2], ("crosswalk", "cycle_crossing"))[net["seg"][deck]]
    road = net["surface"][deck] == "road"
    c, r = STRtree(poly[road]).query(poly, predicate="intersects")
    height = (net["ya"][deck] + net["yb"][deck]) / 2
    alike = crossing[c] & (np.abs(height[c] - height[road][r]) < 1)
    beneath = defaultdict(list)
    for k, n in zip(c[alike], r[alike]):
        beneath[k].append(poly[road][n])
    # One that is only partly on the road stays, or it would leave a hole at the roadside.
    on_road = np.zeros(len(deck), bool)
    for k, roads in beneath.items():
        on_road[k] = poly[k].intersection(unary_union(roads)).area > 0.95 * poly[k].area
    keep = ~(crossing & on_road) & ~net["elsewhere"][deck]
    S["corners"], S["heights"] = corners, heights
    S["deck_ids"] = deck[keep]
    S["deck_poly"] = list(poly[keep])
    S["deck_tree"] = STRtree(S["deck_poly"])


def unfold(corners, heights, net):
    """Where the inside of a tight bend runs backwards, its corners become one point at one height.

    Otherwise the pieces fold over each other, and there is a slit in the road between them.
    Changes `corners`, and returns the height of each corner.
    """
    for _ in range(8):
        parent = {}

        def root(k):
            while parent.setdefault(k, k) != k:
                k = parent[k]
            return k

        name = lambda i, c: (net["surface"][i], *np.round(corners[i][c], 3), round(float(heights[i][c]), 3))
        folded = False
        for i, c in corners.items():
            along = net["pb"][i] - net["pa"][i]
            for s, e in ((0, 3), (1, 2)):
                if (c[e] - c[s]) @ along < -1e-6 and abs(heights[i][e] - heights[i][s]) < 0.5:
                    parent[root(name(i, s))] = root(name(i, e))
                    folded = True
        if not folded:
            break
        groups = defaultdict(list)
        for k in list(parent):
            groups[root(k)].append(k)
        pivot = {k: np.mean([m[1:] for m in members], axis=0) for members in groups.values() for k in members}
        for i in corners:
            for c in range(4):
                at = pivot.get(name(i, c))
                if at is not None:
                    corners[i][c], heights[i][c] = at[:2], at[2]
    return heights


class Mesh:
    """Triangles in tile-local axes, x east, y up, z south, wound to face up or outwards."""

    def __init__(self, sharp=False):
        """`sharp` keeps faces apart, because the app smooths normals across shared corners."""
        self.xyz, self.index, self.seen = [], [], {}
        self.sharp, self.face = sharp, 0

    def vertex(self, x, y, z):
        key = (round(x / GRID), round(y / GRID), round(z / GRID), self.face)
        if key not in self.seen:
            self.seen[key] = len(self.seen)
            self.xyz += [key[0] * GRID, key[1] * GRID, key[2] * GRID]
        return self.seen[key]

    def triangle(self, p, q, r):
        i = [self.vertex(*p), self.vertex(*q), self.vertex(*r)]
        if len(set(i)) == 3:
            self.index += i

    def flat(self, polygon, y):
        self.face += self.sharp
        for tri in triangulate(polygon):
            self.triangle(*[(x, y, z) for x, z in tri])

    def drape(self, polygon, height):
        """The same over sloping ground, where `height` gives the height at a point."""
        self.face += self.sharp
        for tri in triangulate(polygon):
            self.triangle(*[(x, height(x, z), z) for x, z in tri])

    def fence(self, a, b, bottom, top):
        """An upright strip along a to b, facing left as you walk it. Heights are (at a, at b)."""
        self.face += self.sharp
        p, q = (a[0], bottom[0], a[1]), (b[0], bottom[1], b[1])
        r, s = (b[0], top[1], b[1]), (a[0], top[0], a[1])
        self.triangle(p, s, r)
        self.triangle(p, r, q)

    def out(self, material):
        return {"material": material, "position": self.xyz, "index": self.index}


def triangulate(polygon):
    """Triangles of a local (x, z) polygon, wound to face up."""
    rings = [np.asarray(r.coords)[:-1] for r in (polygon.exterior, *polygon.interiors)]
    points = np.concatenate(rings)
    index = mapbox_earcut.triangulate_float64(points, np.cumsum([len(r) for r in rings]).astype(np.uint32))
    tri = points[index.reshape(-1, 3)]
    u, v = tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]
    up = u[:, 1] * v[:, 0] - u[:, 0] * v[:, 1]
    tri[up < 0] = tri[up < 0][:, ::-1]
    return tri[up != 0].tolist()


def outline(shape, turn):
    """Edges of a local shape, apart from those along the tile's own edge.

    With `turn` 1 the shape is on the right of each edge, and with -1 on the left.
    """
    for polygon in parts(shape):
        polygon = shapely.geometry.polygon.orient(polygon, turn)
        for ring in (polygon.exterior, *polygon.interiors):
            for a, b in zip(ring.coords, ring.coords[1:]):
                if not any(a[k] == b[k] and a[k] in (0, cfg.TILE) for k in (0, 1)):
                    yield a, b


def clip_triangle(tri):
    """Cut an (x, y, z) triangle to the tile and return triangles."""
    poly = [tuple(p) for p in tri]
    for axis, limit, sign in ((0, 0, 1), (0, cfg.TILE, -1), (2, 0, 1), (2, cfg.TILE, -1)):
        out = []
        for p, q in zip(poly, poly[1:] + poly[:1]):
            dp, dq = sign * (p[axis] - limit), sign * (q[axis] - limit)
            if dp >= 0:
                out.append(p)
            if dp * dq < 0:
                t = dp / (dp - dq)
                out.append(tuple(p[k] + (q[k] - p[k]) * t for k in range(3)))
        poly = out
        if len(poly) < 3:
            return []
    return [(poly[0], poly[i], poly[i + 1]) for i in range(1, len(poly) - 1)]


# --- Buildings ----------------------------------------------------------------


def load_buildings(kind, area):
    columns = ["id", "names", "class", "height", "min_height", "num_floors", "level", "is_underground",
               "roof_shape", "roof_height", "facade_color", "roof_color"]
    if kind == "building_part":
        columns.remove("class")
    rows, shapes = load(kind, columns)
    out = []
    for i in STRtree(shapes).query(area, predicate="intersects"):
        r, shape = rows[i], polygonal(shapely.make_valid(shapes[i]))
        if r["is_underground"] or (r["level"] or 0) < 0 or shape.area < 4:
            continue
        floors = r["num_floors"]
        height, source = r["height"], "measured"
        if height is None and floors:
            height, source = floors * STOREY + 1, "floors"
        out.append({
            "id": r["id"], "name": name_of(r), "class": r.get("class"), "shape": shape, "base": r["min_height"] or 0,
            "height": height, "heightSource": source if height else "guess", "floors": floors,
            "roofShape": r["roof_shape"], "roofHeight": r["roof_height"], "wallColour": r["facade_color"],
            "roofColour": r["roof_color"], "parts": [],
        })
    return out


def guess_heights(buildings):
    """Fill gaps from the five nearest known buildings of about the same footprint."""
    at = np.array([[*b["shape"].centroid.coords[0], 60 * np.log2(b["shape"].area)] for b in buildings])
    known = np.array([b["height"] is not None and b["class"] not in OPEN_SIDED for b in buildings])
    heights = np.array([b["height"] or 0 for b in buildings], float)
    for i, b in enumerate(buildings):
        if b["height"] is not None:
            continue
        if b["class"] in OPEN_SIDED:
            b["height"] = 4.0
            continue
        near = np.argsort(np.linalg.norm(at[known] - at[i], axis=1))[:5]
        b["height"] = round(float(np.median(heights[known][near])), 1) if len(near) else 10.0


def attach_parts():
    for part in S["parts"]:
        spot = part["shape"].representative_point()
        owners = [S["buildings"][i] for i in S["building_tree"].query(spot, predicate="intersects")]
        owner = max(owners, key=lambda b: b["shape"].area, default=None)
        if owner is None:
            continue
        if part["height"] is None:
            part["height"] = owner["height"]
        if part["height"] > part["base"]:
            owner["parts"].append(part)


POINTS = {
    "tree": "trees", "traffic_signals": "street", "bus_stop": "street", "bench": "street", "bollard": "street",
    "fire_hydrant": "street", "waste_basket": "street", "post_box": "street", "fountain": "street",
    "artwork": "street", "viewpoint": "street", "bicycle_parking": "street", "bicycle_rental": "street",
    "drinking_water": "street", "street_lamp": "street", "tree_row": "trees",
}


def load_points(area):
    out = []
    for source in ("land", "infrastructure"):
        rows, shapes = load(source, ["id", "names", "class", "height"] if source == "infrastructure" else ["id", "names", "class"])
        for i in STRtree(shapes).query(area, predicate="intersects"):
            row, shape = rows[i], shapes[i]
            kind = POINTS.get(row["class"])
            if kind and shape.geom_type in ("Point", "LineString"):
                out.append({"file": kind, "id": row["id"], "class": row["class"], "name": name_of(row),
                            "height": row.get("height"), "shape": shape})
    return out


# --- One tile -------------------------------------------------------------------


def make_tile(tile, coarser=0.0):
    out = draw_tile(tile, coarser)
    # A few dense tiles are drawn once more with calmer outlines, a few centimetres off.
    if coarser < 0.7 and sum(len(m["index"]) for m in out["meshes"]) / 3 > cfg.MOST_TRIANGLES:
        return make_tile(tile, coarser + 0.1)
    return out


def calmer(ground, edge, by):
    """The same surfaces with fewer corners. Their shared edges move together, and the tile's own edge stays."""
    inside = {k: polygonal(shapely.intersection(g, edge, grid_size=GRID)) for k, g in ground.items()}
    lines = shapely.union_all([g.boundary for g in inside.values()], grid_size=GRID)
    faces = np.array(shapely.get_parts(shapely.polygonize(shapely.get_parts(lines))), dtype=object)
    spots = shapely.point_on_surface(faces)
    calm = shapely.coverage_simplify(faces, by, simplify_boundary=False)
    out = {}
    for kind, shape in inside.items():
        shapely.prepare(shape)
        within = polygonal(shapely.union_all(calm[shapely.intersects(shape, spots)], grid_size=GRID))
        out[kind] = polygonal(shapely.union_all([within, shapely.difference(ground[kind], edge, grid_size=GRID)], grid_size=GRID))
    return out


def draw_tile(tile, coarser):
    tx, ty = tile
    west, north = tx * cfg.TILE, (ty + 1) * cfg.TILE
    edge = box(0, 0, cfg.TILE, cfg.TILE)
    around = box(-MARGIN, -MARGIN, cfg.TILE + MARGIN, cfg.TILE + MARGIN)
    around_svy = box(west - MARGIN, north - cfg.TILE - MARGIN, west + cfg.TILE + MARGIN, north + MARGIN)

    def local(g):
        """SVY21 to this tile's x and z."""
        return shapely.transform(g, lambda p: np.column_stack([p[:, 0] - west, north - p[:, 1]]))

    net = S["net"]
    near = np.sort(S["net_tree"].query(around_svy.buffer(12), predicate="intersects"))
    # Ground-level roads and paths, as areas.
    lines = defaultdict(list)
    for i in near:
        if net["flat"][i] and net["surface"][i] != "road" and not net["drawn"][i]:
            lines[net["surface"][i], net["width"][i]].append(net["line"][i])
    areas = defaultdict(list)
    for (surface, width), group in lines.items():
        areas[surface].append(local(unary_union(group)).buffer(width / 2, quad_segs=3))
    for kind, cells in S["roads"].items():
        for beside in ((tx + i, ty + j) for i in (-1, 0, 1) for j in (-1, 0, 1)):
            if beside in cells:
                areas[kind].append(polygonal(local(cells[beside]).intersection(around)))
    for kind, (shapes, tree) in S["cover"].items():
        for i in tree.query(around_svy, predicate="intersects"):
            areas[kind].append(polygonal(shapely.make_valid(local(shapes[i]).intersection(around))))

    town = S["town"]
    if town:
        areas["footpath"] += [local(town["walks"][i]) for i in town["walk_tree"].query(around_svy, predicate="intersects")]
        areas["cyclepath"] += [local(town["cycling"][i]) for i in town["cycling_tree"].query(around_svy, predicate="intersects")]

    # Open ramps down to tunnels are holes in the ground.
    decks = [k for k in S["deck_tree"].query(around_svy.buffer(12), predicate="intersects")]
    holes, low, mouths = [], [], []
    for k in decks:
        i = S["deck_ids"][k]
        lo = min(net["ya"][i], net["yb"][i])
        if net["level"][i] == 0 and lo < -SHALLOW:
            # The ground reaches a little under the top of the ramp, or a wheel finds a gap there.
            c = shapely.get_coordinates(local(shapely.points(S["corners"][i])))
            tops = [LineString(c[j]) for j, y in (([0, 1], net["ya"][i]), ([3, 2], net["yb"][i])) if abs(y) < 0.1]
            mouths += tops
            holes.append(local(S["deck_poly"][k]).difference(shapely.union_all(shapely.buffer(tops, 0.2))) if tops else local(S["deck_poly"][k]))
        if -1.5 < lo < 1.5:
            low.append(local(S["deck_poly"][k]))
    if holes:
        # A road that passes over a ramp at ground level keeps a strip to ride on.
        kept = [c for c, i in zip(*corridors(near, local, 1.5)) if net["flat"][i]]
        areas["none"] = [unary_union(holes).difference(unary_union(kept))]

    # Lay surfaces down in order of importance. Each keeps what the ones before it left.
    left = around
    ground = {}
    for kind in ("none", "road", "cyclepath", "footpath", "plaza", "boardwalk", "water", "sand", "grass"):
        if not areas[kind]:
            continue
        shape = polygonal(shapely.set_precision(unary_union(areas[kind]), GRID))
        ground[kind] = polygonal(shapely.intersection(shape, left, grid_size=GRID))
        left = polygonal(shapely.difference(left, shape, grid_size=GRID))
    ground["land"] = polygonal(left)
    # Turf by the kerb waits until the gaps along buildings are paved, or it would change how they are.
    turf = [r for r in after_paving(S["repaint"]) if r[0].intersects(around_svy)]
    for area, old, new, near_what, within in S["repaint"]:
        if not area.intersects(around_svy) or is_turf((area, old, new)):
            continue
        area = local(area)
        if near_what:
            area = area.intersection(ground.get(near_what, Polygon()).buffer(within, quad_segs=3))
        repaint(ground, area, old, new)
    buildings = near_buildings(around_svy, local)
    blocks = [local(town["shapes"][i]) for i in town["tree"].query(around_svy, predicate="intersects")] if town else []
    subclass = net["info"][:, 2][net["seg"][near]]
    crossings = [local(net["line"][i]).buffer(net["width"][i] / 2) for i, s in zip(near, subclass) if s in ("crosswalk", "cycle_crossing")]
    verges.lay(ground, local(S["homes"].intersection(around_svy.buffer(20))), unary_union([buildings, *blocks]), crossings, cfg.TILE, repaint)
    pave_gaps(ground, buildings)
    for area, old, new, near_what, within in turf:
        beside = local(area)
        if near_what:
            beside = beside.intersection(ground.get(near_what, Polygon()).buffer(within, quad_segs=3))
        if new == "grass":  # paved where people step off the kerb to cross
            beside = beside.difference(unary_union([c.buffer(1) for c in crossings]))
        repaint(ground, beside, old, new)
    if town:
        yards = [local(town["yards"][i]) for i in town["yard_tree"].query(around_svy, predicate="intersects")]
        estates.lay_lawns(ground, unary_union(blocks), repaint, unary_union(yards))
    if not town or town["yards"]:
        grass_edges(ground)
    pave_stops(ground, bus_stops(tile))
    if coarser:
        ground = calmer(ground, edge, coarser)

    sea = not decks and {k for k, g in ground.items() if g.intersects(edge.buffer(-0.1))} <= {"water"}

    ponds = [(local(area), level) for area, level in S["ponds"] if area.intersects(around_svy)]

    def water_level(shape):
        """The sea and the rivers are at one height. A pond may be higher."""
        inside = shape.representative_point()
        return next((level for area, level in ponds if area.contains(inside)), cfg.WATER_Y)

    # The height grid is coarser than the surfaces, so any sample beside land
    # stays at land height. Otherwise paths along the shore would sag.
    water = ground.get("water", Polygon())
    height = np.full((65, 65), cfg.LAND_Y)
    gx, gz = np.meshgrid(np.arange(65) * 4.0, np.arange(65) * 4.0)
    for pool in parts(water):
        deep = pool.buffer(-6)
        if not deep.is_empty:
            height[shapely.intersects_xy(deep, gx, gz)] = water_level(pool)
    beach = beaches.slope(ground, buildings, height)
    slopes_down = [c for c in beaches.cells(height) if c.distance(ground["sand"]) < beaches.WADE] if beach else []
    sloping = unary_union(slopes_down)

    looks = [(look, local(area)) for look, area in S["looks"] if area.intersects(around_svy)]
    meshes = defaultdict(Mesh)
    meshes["wall"], meshes["kerb"] = Mesh(sharp=True), Mesh(sharp=True)
    surface = np.zeros((cfg.TILE, cfg.TILE), np.uint8)
    cx, cz = np.meshgrid(np.arange(cfg.TILE) + 0.5, np.arange(cfg.TILE) + 0.5)
    for kind, shape in ground.items():
        ident, rise = cfg.SURFACES[kind]
        shapely.prepare(shape)
        surface[shapely.contains_xy(shape, cx, cz)] = ident
        if kind == "none":
            continue
        if beach and kind != "water":
            wet = beaches.under_water(ground, height) if kind == "sand" else Polygon()
            for square in slopes_down:
                for polygon in parts(shapely.intersection(shape.union(wet), square, grid_size=GRID)):
                    meshes[kind].drape(polygon, lambda x, z: beaches.at(height, x, z) + rise)
            shape = shape.difference(sloping)
        # Brick is only a look: what lies under it stays footpath or plaza for riding, walking and planting.
        for look, area in looks if kind in ("footpath", "plaza") else ():
            for polygon in parts(shapely.intersection(shape, shapely.intersection(area, edge), grid_size=GRID)):
                if polygon.area > 0.05:
                    meshes[look].flat(polygon, cfg.LAND_Y + rise)
            shape = polygonal(shapely.difference(shape, area, grid_size=GRID))
        for polygon in parts(shapely.intersection(shape, edge, grid_size=GRID)):
            if polygon.area > 0.05:
                meshes[kind].flat(polygon, water_level(polygon) if kind == "water" else cfg.LAND_Y + rise)

    # The bike looks up the ground in whole square metres. One that a ramp starts in
    # keeps its ground, or there is nothing under the wheel just before the ramp.
    if mouths:
        gaps = surface == cfg.SURFACES["none"][0]
        cells = shapely.box(cx[gaps] - 0.5, cz[gaps] - 0.5, cx[gaps] + 0.5, cz[gaps] + 0.5)
        surface[gaps] = np.where(shapely.intersects(cells, shapely.union_all(mouths)), cfg.SURFACES["road"][0], surface[gaps])

    walls = []

    # Kerbs, where a raised surface stands above its surroundings.
    raised = [g for k, g in ground.items() if cfg.SURFACES[k][1] > 0]
    if raised:
        kerbs = shapely.intersection(shapely.union_all(raised, grid_size=GRID), edge, grid_size=GRID)
        road_edge = ground["road"].boundary if "road" in ground else Polygon()
        for a, b in outline(kerbs, 1):
            if road_edge.distance(shapely.Point((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)) > GRID:
                meshes["wall"].fence(a, b, (cfg.LAND_Y,) * 2, (cfg.LAND_Y + 0.12,) * 2)
    # Nor does a stone stand across the mouth of a lane that is paved like the walkways.
    crossings += [local(g) for g in S["shared"] if g.intersects(around_svy)]
    slopes = [local(S["deck_poly"][k]) for k in decks if net["surface"][S["deck_ids"][k]] == "road" and net["level"][S["deck_ids"][k]] == 0]
    add_kerbs(meshes["kerb"], ground, crossings, slopes, edge)

    # Shorelines: a visible quay face, and a wall for the bike.
    if not water.is_empty:
        for pool in parts(shapely.intersection(water, edge, grid_size=GRID)):
            for a, b in outline(pool, -1):
                if beach and sloping.distance(LineString([a, b])) < GRID:
                    steps = max(1, int(np.ceil(np.hypot(b[0] - a[0], b[1] - a[1]) / 2)))
                    line = np.linspace(a, b, steps + 1)
                    tops = [beaches.at(height, *p) for p in line]
                    for k in range(steps):
                        if max(tops[k], tops[k + 1]) > cfg.WATER_Y + 0.6:
                            meshes["wall"].fence(line[k], line[k + 1], (min(tops[k], tops[k + 1], cfg.WATER_Y),) * 2, (tops[k], tops[k + 1]))
                    continue
                meshes["wall"].fence(a, b, (water_level(pool),) * 2, (cfg.LAND_Y,) * 2)
        shore = water.boundary.intersection(edge.buffer(-1e-3))
        landings = low + [local(g) for g in S["gaps"] if g.intersects(around_svy)]
        open_shore = shore.difference(unary_union(landings)) if landings else shore
        for line in parts(open_shore, "LineString"):
            line = line.simplify(0.15)
            for a, b in zip(line.coords, line.coords[1:]):
                walls.append([*a, *b, cfg.WATER_Y, cfg.LAND_Y + RAIL])

    deck_out, ends = add_decks(decks, local, edge, ground, walls, near, meshes)
    # The path that a dead end stops runs right up to its wall, so those walls are never opened.
    walls = open_up(walls, near, local) + ends

    return {
        "tx": tx, "ty": ty, "sea": sea, "meshes": [m.out(k) for k, m in meshes.items() if m.index], "height": height.ravel().tolist(), "surface": surface.ravel().tolist(),
        "decks": deck_out,
        "walls": [round(float(v), 3) for w in walls for v in w],
        "lines": street_lines(near, west, north), "features": features(tile, local),
    }


def is_turf(request):
    """Whether a request lays grass where there is pavement."""
    return request[2] == "grass" and "footpath" in request[1]


def after_paving(requests):
    """Requests that lay turf over pavement, and those listed after one that change part of that turf again."""
    return [r for i, r in enumerate(requests) if is_turf(r) or "grass" in r[1] and any(is_turf(t) and t[0].intersects(r[0]) for t in requests[:i])]


def repaint(ground, area, old, new):
    """Turn part of some surfaces into another one."""
    moved = []
    for kind in old & set(ground):
        if kind == new:
            continue
        moved.append(polygonal(shapely.intersection(ground[kind], area, grid_size=GRID)))
        ground[kind] = polygonal(shapely.difference(ground[kind], area, grid_size=GRID))
    ground[new] = polygonal(shapely.union_all([ground.get(new, Polygon()), *moved], grid_size=GRID))


def near_buildings(around, local):
    found = S["building_tree"].query(around, predicate="intersects")
    flats = S["town"]["flats"] if S.get("town") else set()
    return unary_union([local(S["buildings"][i]["shape"]) for i in found if S["buildings"][i]["class"] not in OPEN_SIDED and S["buildings"][i]["id"] not in flats])


def pave_gaps(ground, buildings):
    """Bare ground between a street and the buildings along it is paved, not lawn.

    Narrow strips become footpath. Wider forecourts, and bare plots that are
    mostly close to buildings, become plaza. Mapped grass and parks stay.
    """
    streets = unary_union([ground[k] for k in ("road", "footpath", "plaza") if k in ground])
    if streets.is_empty or buildings.is_empty:
        return
    both = unary_union([streets, buildings])
    for width, surface in ((STRIP, "footpath"), (FORECOURT, "plaza")):
        # What a disc as wide as the gap cannot get into.
        closed = both.buffer(width / 2, join_style="mitre", mitre_limit=1.5).buffer(-width / 2, join_style="mitre", mitre_limit=1.5)
        strips = [p for p in parts(closed.difference(both).buffer(-0.02)) if p.area > 0.3]
        beside = [p.simplify(0.1).buffer(0.05, join_style="mitre") for p in strips if p.distance(buildings) < 0.1 and p.distance(streets) < 0.1]
        if beside:
            repaint(ground, unary_union(beside), {"land"}, surface)
    between = buildings.buffer(COURT / 2, quad_segs=2).buffer(-COURT / 2, quad_segs=2)
    # Floors count too, because some shops can be looked into.
    between = polygonal(between.union(buildings)).simplify(0.2)
    if between.intersection(ground["land"]).area > 1:
        repaint(ground, between, {"land"}, "plaza")
    close = buildings.buffer(FORECOURT, quad_segs=2)
    shapely.prepare(close)
    plots = [p for p in parts(shapely.difference(ground["land"], buildings)) if p.area < 4000]
    plots = [p.buffer(0.05, join_style="mitre") for p in plots if p.intersection(close).area > 0.7 * p.area]
    if plots:
        repaint(ground, unary_union(plots), {"land"}, "plaza")


def grass_edges(ground, wide=4.0):
    """A narrow strip of bare ground along a lawn is part of the lawn.

    Lawns are mapped a little short of the path beside them, which left a dull stripe.
    """
    lawn = ground.get("grass")
    if lawn is None or lawn.is_empty:
        return
    land = ground["land"]
    open_ground = land.buffer(-wide / 2, quad_segs=2).buffer(wide / 2 + 0.05, quad_segs=2)
    strips = [p for p in parts(land.difference(open_ground)) if p.area > 0.5 and p.buffer(0.05).intersection(lawn.boundary).length > 0.35 * p.length / 2]
    if strips:
        repaint(ground, unary_union([p.buffer(0.02, join_style="mitre") for p in strips]), {"land"}, "grass")


def bus_stops(tile):
    """LTA's bus stops in and just around a tile, in its own metres. The street layer sorts them into files."""
    out = []
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            path = cfg.ROOT / "data" / "street" / f"{tile[0] + i}_{tile[1] + j}.json"
            if path.exists():
                out += [(x + i * cfg.TILE, z - j * cfg.TILE) for x, z, *_ in json.loads(path.read_text()).get("stops", [])]
    return out


def pave_stops(ground, stops):
    """A pad from the kerb to the back of the shelter, so that nobody waits on grass."""
    if not stops or "road" not in ground:
        return
    along, deep = STOP_PAD
    pads = [shapely.Point(p).buffer(along, quad_segs=4).intersection(ground["road"].buffer(deep, join_style="mitre", mitre_limit=2)) for p in stops]
    repaint(ground, polygonal(unary_union(pads)), {"land", "grass"}, "footpath")


def add_kerbs(mesh, ground, crossings, slopes, edge):
    """A pale stone edge beside every road, lowered to nothing at crossings.

    Where a road starts to slope it is drawn by `add_decks`, over bare land.
    That is still the same road, so no stone goes across it.
    """
    road = ground.get("road")
    if road is None or road.is_empty:
        return
    beside = unary_union([g for k, g in ground.items() if k not in ("road", "none", "water")])
    band = polygonal(shapely.intersection(road.buffer(KERB, join_style="mitre", mitre_limit=2), polygonal(beside), grid_size=GRID))
    if crossings or slopes:
        band = shapely.difference(band, unary_union([*crossings, *slopes]), grid_size=GRID)
    band = shapely.intersection(polygonal(band), edge, grid_size=GRID)
    raised = unary_union([g for k, g in ground.items() if cfg.SURFACES[k][1] > 0])
    shapely.prepare(raised)
    top = cfg.LAND_Y + KERB_TOP
    for polygon in parts(band):
        if polygon.area < 0.02:
            continue
        mesh.flat(polygon, top)
        sides = list(outline(polygon, 1))
        if sides:
            # No face is needed against a footpath of the same height.
            out = [((a[0] + b[0]) / 2, (a[1] + b[1]) / 2) for a, b in sides]
            step = [(b[1] - a[1], a[0] - b[0]) for a, b in sides]
            size = [max(np.hypot(*s), 1e-9) for s in step]
            hidden = shapely.contains_xy(raised, *np.array([(o[0] + s[0] / n * 0.05, o[1] + s[1] / n * 0.05) for o, s, n in zip(out, step, size)]).T)
            for (a, b), covered in zip(sides, hidden):
                if not covered:
                    mesh.fence(a, b, (cfg.LAND_Y,) * 2, (top,) * 2)


def corridors(pieces, local, reach, cap="flat"):
    """The strip down the middle of each way that must stay clear, and which piece it is."""
    net = S["net"]
    half = np.minimum(net["width"][pieces] / 2 - 0.15, reach)
    return shapely.buffer(local(net["line"][pieces]), half, cap_style=cap), pieces


def open_up(walls, pieces, local):
    """Cut gaps in walls wherever a road or path runs through them at that height.

    Above a rider's head the wall stays, because it is the railing of what is up there.
    """
    if len(walls) == 0 or len(pieces) == 0:
        return walls
    net = S["net"]
    strips, _ = corridors(pieces, local, 1.2, "square")
    lines = shapely.linestrings(np.array([w[:4] for w in walls], float).reshape(-1, 2, 2))
    gaps, heads = defaultdict(list), defaultdict(list)
    for w, p in STRtree(strips).query(lines, predicate="intersects").T:
        i = pieces[p]
        spot = local(net["line"][i]).project(lines[w].centroid, normalized=True)
        y = cfg.LAND_Y + net["ya"][i] + (net["yb"][i] - net["ya"][i]) * spot
        if walls[w][4] - 1.2 < y < walls[w][5] - 0.3:
            gaps[w].append(strips[p])
            heads[w].append(y + HEADROOM + 0.3)
    out = []
    for w, wall in enumerate(walls):
        if w not in gaps:
            out.append(wall)
            continue
        gap = unary_union(gaps[w])
        for line in parts(lines[w].difference(gap), "LineString"):
            out.append([*line.coords[0], *line.coords[-1], *wall[4:]])
        head = min(heads[w])
        if len(wall) == 6 and wall[5] - RAIL > head:
            higher = [g for g, h in zip(gaps[w], heads[w]) if h > head + 0.5]
            for line in parts(lines[w].intersection(gap).difference(unary_union(higher)), "LineString"):
                out.append([*line.coords[0], *line.coords[-1], head, wall[5]])
    return out


def add_decks(decks, local, edge, ground, walls, near, meshes):
    """Bridge, ramp and tunnel floors, with railings, sides and tunnel linings."""
    net = S["net"]
    concrete, ride, closed = meshes["wall"], defaultdict(Mesh), []
    inside = lambda xz: all(0.2 < v < cfg.TILE - 0.2 for v in xz)
    dry = unary_union([g for k, g in ground.items() if k not in ("water", "none")])
    shapes = {k: local(S["deck_poly"][k]) for k in decks}
    tree = STRtree([shapes[k] for k in decks])
    for k in decks:
        i = S["deck_ids"][k]
        surface, level = net["surface"][i], net["level"][i]
        rise = cfg.SURFACES[surface][1]
        ya, yb = cfg.LAND_Y + net["ya"][i], cfg.LAND_Y + net["yb"][i]
        c = shapely.get_coordinates(local(shapely.points(S["corners"][i])))
        high = cfg.LAND_Y + S["heights"][i]
        quad = [(*c[n], high[n]) for n in range(4)]
        quad = [(x, y + rise, z) for x, z, y in quad]
        whole = [clipped for t in ((0, 1, 2), (0, 2, 3)) for clipped in clip_triangle([quad[n] for n in t])]
        if not whole:
            continue
        for tri in whole:
            p, q, r = np.array(tri)
            if (q - p)[2] * (r - p)[0] - (q - p)[0] * (r - p)[2] < 0:
                tri = tri[::-1]
            meshes[surface].triangle(*tri)
            ride[surface].triangle(*tri)
            concrete.face += 1
            if level > 0 or (level == 0 and min(y for _, y, _ in tri) > cfg.LAND_Y + SLAB):
                under = [(x, y - SLAB, z) for x, y, z in tri[::-1]]
                concrete.triangle(*under)
            elif level < 0:
                roof = [(x, min(y + TUNNEL_ROOM, cfg.LAND_Y - 0.3), z) for x, y, z in tri[::-1]]
                concrete.triangle(*roof)

        # A ramp comes down until nobody fits under it. The space below is closed from there on.
        across = low_end(c, net["ya"][i], net["yb"][i]) if level >= 0 else None
        for line in parts(across.intersection(dry).intersection(edge), "LineString") if across else ():
            p, q = line.coords[0], line.coords[-1]
            if line.length > 0.1:
                walls.append([*p, *q, cfg.LAND_Y, cfg.LAND_Y + HEADROOM])
                for u, v in ((p, q), (q, p)):
                    concrete.fence(u, v, (cfg.LAND_Y,) * 2, (cfg.LAND_Y + HEADROOM + rise,) * 2)

        # Sides, except where another deck at about the same height carries on.
        middle = (ya + yb) / 2
        beside, neighbours = [], []
        for other in tree.query(shapes[k], predicate="intersects"):
            o = decks[other]
            if o != k:
                j = S["deck_ids"][o]
                if abs(cfg.LAND_Y + (net["ya"][j] + net["yb"][j]) / 2 - middle) < 1.2:
                    beside.append(shapes[o].buffer(0.05))
                    if net["level"][j] == level:
                        neighbours.append((beside[-1], j))
        beside = unary_union(beside) if beside else Polygon()
        for left, (s, e) in ((True, (0, 3)), (False, (1, 2))):
            side = LineString([c[s], c[e]])
            if side.length < 0.01:
                continue
            ya, yb = high[s], high[e]
            # Where it is low enough to roll on and off, the side is open.
            low = low_part(side, ya - cfg.LAND_Y, yb - cfg.LAND_Y)
            shore = dry.intersection(low.buffer(0.3, cap_style="flat")) if low else None
            joined = beside.union(shore) if low else beside
            if level == 0:
                skirt(concrete, side.intersection(edge), (ya + rise, yb + rise), neighbours, shore, local, side)
            for line in parts(side.difference(joined).intersection(edge), "LineString"):
                if line.length < 0.1:
                    continue
                # The next piece trims a little off each end. Put it back, or light shows through.
                p, q = (min((tuple(c[s]), tuple(c[e]), xz), key=lambda o: (np.hypot(o[0] - xz[0], o[1] - xz[1]) > 0.12, o == xz))
                        if inside(xz) else xz for xz in (line.coords[0], line.coords[-1]))
                if p == q:
                    continue
                at = lambda xz: ya + (yb - ya) * side.project(shapely.Point(xz)) / side.length
                hp, hq = at(p) + rise, at(q) + rise
                lo, hi = min(hp, hq), max(hp, hq)
                if level > 0:
                    for (u, v), (hu, hv), low in split_low(p, q, hp - rise, hq - rise):
                        walls.append([*u, *v, min(hu, hv) + rise - SLAB, max(hu, hv) + rise + RAIL])
                        # Too low to ride under, so the side goes down to the ground and stops a bike there too.
                        for part in parts(LineString([u, v]).intersection(dry), "LineString") if low else ():
                            closed.append([*part.coords[0], *part.coords[-1], cfg.LAND_Y, max(hu, hv) + rise - SLAB, (u, v, hu + rise - SLAB, hv + rise - SLAB, c.mean(axis=0))])
                    bottom, upper = (hp - SLAB, hq - SLAB), (hp + 0.3, hq + 0.3)
                elif level < 0:
                    ceiling = min(lo + TUNNEL_ROOM, cfg.LAND_Y - 0.3)
                    walls.append([*p, *q, lo, ceiling])
                    bottom, upper = (hp, hq), (min(hp + TUNNEL_ROOM, cfg.LAND_Y - 0.3), min(hq + TUNNEL_ROOM, cfg.LAND_Y - 0.3))
                elif middle > cfg.LAND_Y:
                    walls.append([*p, *q, cfg.LAND_Y, hi + RAIL])
                    bottom, upper = (cfg.LAND_Y,) * 2, (hp + 0.3, hq + 0.3)
                else:
                    walls.append([*p, *q, lo, cfg.LAND_Y + RAIL])
                    bottom, upper = (hp, hq), (cfg.LAND_Y + 0.3,) * 2
                if level >= 0 and not net["bare"][i]:
                    foot = (hp, hq) if middle > cfg.LAND_Y or level > 0 else (cfg.LAND_Y,) * 2
                    add_railing(meshes["railing"], p, q, foot)
                concrete.fence(p, q, bottom, upper)
                concrete.fence(q, p, bottom[::-1], upper[::-1])

    # A path that runs through keeps its gap, in what is drawn as well.
    # They stand just proud of the deck's side and reach a little up it, or its lower edge shows as a dotted line.
    for x, z, u, v, foot, top, (start, end, first, last, middle) in open_up(closed, near, local):
        height = lambda xz: first + (last - first) * np.hypot(xz[0] - start[0], xz[1] - start[1]) / np.hypot(end[0] - start[0], end[1] - start[1])
        if np.hypot(u - x, v - z) < 0.1:
            continue
        walls.append([x, z, u, v, foot, top])
        out = np.array([z - v, u - x]) / np.hypot(u - x, v - z) * 0.015
        out *= np.sign(out @ (np.array([x, z]) - middle)) or 1
        for a, b in (((x, z), (u, v)), ((u, v), (x, z))):
            concrete.fence(a + out, b + out, (foot,) * 2, (height(a) + 0.02, height(b) + 0.02))

    ends = []
    for k, end in dead_end_walls(net, decks):
        i = S["deck_ids"][k]
        c = shapely.get_coordinates(local(shapely.points(S["corners"][i])))
        top = cfg.LAND_Y + (net["yb"] if end else net["ya"])[i] + cfg.SURFACES[net["surface"][i]][1]
        for line in parts(LineString(c[[3, 2]] if end else c[[0, 1]]).intersection(edge), "LineString"):
            p, q = line.coords[0], line.coords[-1]
            # Too low to ride under, so nobody gets in below it either.
            foot = cfg.LAND_Y if top - SLAB < cfg.LAND_Y + HEADROOM else top - SLAB
            ends.append([*p, *q, foot, top + RAIL])
            if not net["bare"][i]:
                add_railing(meshes["railing"], p, q, (top, top))
            for u, v in ((p, q), (q, p)):
                concrete.fence(u, v, (foot,) * 2, (top + 0.3,) * 2)

    return [{"surface": cfg.SURFACES[k][0], "position": m.xyz, "index": m.index} for k, m in ride.items() if m.index], ends


def low_end(corners, a, b):
    """The line across a sloping deck where the room under it falls to HEADROOM, given its heights at both ends."""
    top = HEADROOM + SLAB
    if (a < top) == (b < top):
        return None
    t = (top - a) / (b - a)
    return LineString([corners[0] + (corners[3] - corners[0]) * t, corners[1] + (corners[2] - corners[1]) * t])


def split_low(p, q, a, b):
    """A deck's side from p to q at heights a and b, cut where the room under it falls to HEADROOM.

    Gives (ends, heights, whether nobody fits underneath) for each stretch.
    """
    top = cfg.LAND_Y + HEADROOM + SLAB
    if (a < top) == (b < top):
        return [((p, q), (a, b), a < top)]
    t = (top - a) / (b - a)
    m = (p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)
    return [((p, m), (a, top), a < top), ((m, q), (top, b), b < top)]


def low_part(side, a, b):
    """The stretch of a deck's side that is within ROLL_ON of the ground, given its heights at both ends."""
    if abs(b - a) < 1e-6:
        return side if abs(a) < ROLL_ON else None
    t = sorted(np.clip([(h - a) / (b - a) for h in (-ROLL_ON, ROLL_ON)], 0, 1))
    return substring(side, *t, normalized=True) if (t[1] - t[0]) * side.length > 0.05 else None


def dead_end_walls(net, decks):
    """Ends of raised ways that lead nowhere, as (deck, which end). They need a railing, or a bike rides off."""
    node = np.r_[net["na"], net["nb"]]
    lone = np.bincount(node) == 1
    out = []
    for k in decks:
        i = S["deck_ids"][k]
        for end, (n, y, at) in enumerate(((net["na"][i], net["ya"][i], net["pa"][i]), (net["nb"][i], net["yb"][i], net["pb"][i]))):
            if net["level"][i] < 0 or not lone[n] or y < 2 * ROLL_ON:
                continue
            around = [S["deck_ids"][o] for o in S["deck_tree"].query(shapely.Point(at).buffer(0.3), predicate="intersects") if o != k]
            if not any(min(net["ya"][j], net["yb"][j]) - 1 < y < max(net["ya"][j], net["yb"][j]) + 1 for j in around):
                out.append((k, end))
    return out


def skirt(mesh, line, height, neighbours, dry, local, side):
    """Close the small drops a bike can roll over, from a deck's side to the deck or the ground beside it."""
    net = S["net"]
    own = lambda xz: height[0] + (height[1] - height[0]) * side.project(shapely.Point(xz), normalized=True)
    beside = []
    for shape, j in neighbours:
        axis, rise = local(net["line"][j]), cfg.SURFACES[net["surface"][j]][1]
        beside.append((shape, lambda xz, a=axis, j=j, r=rise: cfg.LAND_Y + r + net["ya"][j] + (net["yb"][j] - net["ya"][j]) * a.project(shapely.Point(xz), normalized=True)))
    for shape, other in beside:
        for part in parts(line.intersection(shape), "LineString"):
            p, q = part.coords[0], part.coords[-1]
            # The higher of the two closes the drop.
            low, high = (min(own(p), other(p)), min(own(q), other(q))), (own(p), own(q))
            if max(high[0] - low[0], high[1] - low[1]) > 0.03:
                mesh.fence(p, q, low, high)
                mesh.fence(q, p, low[::-1], high[::-1])
    if dry is None:
        return
    for part in parts(line.intersection(dry.buffer(0.05)), "LineString"):
        p, q = part.coords[0], part.coords[-1]
        low, high = [[f(own(xz), cfg.LAND_Y) for xz in (p, q)] for f in (min, max)]
        if max(high[0] - low[0], high[1] - low[1]) > 0.03:
            mesh.fence(p, q, low, high)
            mesh.fence(q, p, low[::-1], high[::-1])


def add_railing(mesh, p, q, foot):
    """Two rails and a post every two metres, as high as the wall that stops the bike."""
    for low, high in ((0.62, 0.68), (RAIL - 0.08, RAIL)):
        mesh.fence(p, q, (foot[0] + low, foot[1] + low), (foot[0] + high, foot[1] + high))
    p, q = np.array(p), np.array(q)
    length = np.hypot(*(q - p))
    n = max(1, round(length / 2))
    for i in range(n):
        t = i / n
        half = min(0.03 / length, 0.5)
        a, b = p + (q - p) * t, p + (q - p) * min(t + 2 * half, 1)
        y = foot[0] + (foot[1] - foot[0]) * t
        mesh.fence(tuple(a), tuple(b), (y, y), (y + RAIL - 0.08,) * 2)


def street_lines(near, west, north):
    """Centrelines, joined up again and cut at the tile edge."""
    net = S["net"]
    runs, last = [], None
    for i in near:
        key = (net["seg"][i], net["level"][i])
        a, b = (*net["pa"][i], net["ya"][i]), (*net["pb"][i], net["yb"][i])
        cut = clip_line(a, b, west, north)
        if cut is None:
            continue
        p, q = cut
        if last and last["key"] == key and np.allclose(last["points"][-1], p, atol=1e-6):
            last["points"].append(q)
            last["width"] = min(last["width"], float(net["width"][i]))
        else:
            last = {"key": key, "points": [p, q], "width": float(net["width"][i])}
            runs.append(last)
    out = []
    for run in runs:
        ident, cls, sub, name, surface, _, oneway = net["info"][run["key"][0]]
        kind = "crossing" if sub in ("crosswalk", "cycle_crossing") else "steps" if cls == "steps" else surface
        rise = cfg.SURFACES[surface][1]
        line = {"id": ident, "kind": kind, "class": cls, "width": round(run["width"], 1),
                "oneway": bool(oneway), "level": int(run["key"][1]),
                "points": [round(float(v), 2) for x, z, y in run["points"] for v in (x, cfg.LAND_Y + y + rise, z)]}
        if name:
            line["name"] = name
        if sub:
            line["subclass"] = sub
        out.append(line)
    return out


def clip_line(a, b, west, north):
    p = np.array([a[0] - west, north - a[1], a[2]])
    q = np.array([b[0] - west, north - b[1], b[2]])
    t0, t1 = 0.0, 1.0
    for axis in (0, 1):
        d = q[axis] - p[axis]
        if abs(d) < 1e-9:
            if not 0 <= p[axis] <= cfg.TILE:
                return None
            continue
        u, v = sorted(((0 - p[axis]) / d, (cfg.TILE - p[axis]) / d))
        t0, t1 = max(t0, u), min(t1, v)
    if t1 - t0 < 1e-9:
        return None
    return p + (q - p) * t0, p + (q - p) * t1


def owned(shape, tile):
    spot = shape.representative_point()
    return (int(spot.x // cfg.TILE), int(spot.y // cfg.TILE)) == tile


def features(tile, local):
    """Source features for the agents who build detailed layers."""
    tx, ty = tile
    here = box(tx * cfg.TILE, ty * cfg.TILE, (tx + 1) * cfg.TILE, (ty + 1) * cfg.TILE)

    def rings(shape):
        return [[[round(v, 2) for xz in r.coords[:-1] for v in xz] for r in (p.exterior, *p.interiors)] for p in local(shape).geoms]

    def describe(b):
        f = {k: v for k, v in b.items() if k not in ("shape", "parts") and v is not None}
        f["polygons"] = rings(b["shape"])
        if b["parts"]:
            f["parts"] = [describe(p) for p in b["parts"]]
        return f

    out = defaultdict(list)
    for i in S["building_tree"].query(here, predicate="intersects"):
        if owned(S["buildings"][i]["shape"], tile):
            out["buildings"].append(describe(S["buildings"][i]))
    for p in S["points"]:
        if owned(p["shape"], tile):
            f = {k: v for k, v in p.items() if k not in ("shape", "file") and v is not None}
            f["points"] = [round(v, 2) for v in shapely.get_coordinates(local(p["shape"])).ravel().tolist()]
            out[p["file"]].append(f)
    return {k: sorted(v, key=lambda f: f["id"]) for k, v in out.items()}


def write_tile(tile):
    """Save one tile for pack.ts, and say whether it is nothing but water."""
    path = cfg.CACHE / "tiles" / f"{tile[0]}_{tile[1]}.json"
    content = make_tile(tile)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(content, separators=(",", ":")))
    return tile, content["sea"]
