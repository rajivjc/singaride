"""The ground in HDB towns, which are lawns with paths through them.

Downtown, bare ground between buildings is paved. Between blocks of flats it is
grass, with a strip of concrete round each block. Paths go straight through the
open ground floors, and covered walkways and cycling paths come from LTA.
"""

import json
from collections import defaultdict

import numpy as np
import pyogrio
import shapely
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from shapely import STRtree
from shapely.geometry import Polygon, box
from shapely.ops import unary_union

import config as cfg
from fetch import lta_path
from geo import load

APRON = 1.8  # concrete round a block of flats
SLIVER = 1.0  # lawns narrower than this are paved instead
WALK_EDGE = 0.3  # paving beyond the roof of a covered walkway
SAME_PATH = 5.0  # a cycling path this close to a mapped one is the same path
SHORTEST = 8.0
GRID = 1 / 64  # as in tiles.py
STAIRS = 0.2  # steeper than any ramp
CYCLE_WIDTH = 2.0  # where LTA gives none
FLATS = {"apartments", "residential", "dormitory"}
TALL = 12.0  # homes at least this high are flats
YARD = 12.0  # in mixed areas, how far the paving round other buildings goes


def in_town(tile, among=cfg.TOWNS):
    return any(w <= tile[0] <= e and s <= tile[1] <= n for w, s, e, n in (cfg.AREAS[a] for a in among))


def lta(kind, bounds, columns=()):
    path = f"/vsizip/{lta_path(kind)}"
    if kind == "linkway":
        path += f"/{cfg.LTA_LAYERS[kind]}/CoveredLinkWay.shp"
    _, _, wkb, fields = pyogrio.raw.read(path, bbox=tuple(bounds), columns=list(columns))
    return shapely.force_2d(shapely.from_wkb(wkb)), fields


def hdb_blocks(area):
    """HDB's own outlines, and whether each has an open ground floor."""
    x0, y0, x1, y1 = (int(v // cfg.TILE) for v in area.bounds)
    out = []
    for tx in range(x0, x1 + 1):
        for ty in range(y0, y1 + 1):
            path = cfg.ROOT / f"data/map/hdb/{tx}_{ty}.json"
            if not in_town((tx, ty)) or not path.exists():
                continue
            corner = np.array([tx * cfg.TILE, (ty + 1) * cfg.TILE])
            for block in json.loads(path.read_text()):
                for rings in block["polygons"]:
                    rings = [corner + np.reshape(r, (-1, 2)) * [1, -1] for r in rings]
                    out.append((shapely.make_valid(Polygon(rings[0], rings[1:])), block.get("ground")))
    return out


def prepare(bounds, area, buildings):
    """What the town adds, or nothing for tiles that lie elsewhere."""
    west, south, east, north = (int(v // cfg.TILE) for v in bounds)
    if not in_town((west, south)):
        return None
    blocks = hdb_blocks(area)
    open_floor = shapely.union_all([s for s, g in blocks if g == "open"])
    flats = [s for s, g in blocks if g != "shops"]
    shops = shapely.union_all([s for s, g in blocks if g == "shops"])
    through = set()
    shapely.prepare(open_floor)
    every = shapely.union_all(flats)
    shapely.prepare(every)
    is_flats = set()
    for b in buildings:
        shape = b["shape"]
        if shape.intersects(open_floor) and shape.intersection(open_floor).area > 0.5 * shape.area:
            through.add(b["id"])
        if shape.intersects(every) and shape.intersection(every).area > 0.5 * shape.area:
            is_flats.add(b["id"])
        elif b["class"] in FLATS and (b["height"] or 0) >= TALL and shape.intersection(shops).area < 0.3 * shape.area:
            is_flats.add(b["id"])
            flats.append(shape)
    yards = []
    if in_town((west, south), cfg.MIXED):
        gardens = garden_homes(buildings, area) - is_flats
        flats += [b["shape"] for b in buildings if b["id"] in gardens]
        is_flats |= gardens
        home = STRtree(flats)
        for b in buildings:
            if b["id"] in is_flats or b["base"] > 2.5:
                continue
            yard = b["shape"].buffer(YARD, join_style="mitre", mitre_limit=2)
            near = home.query(yard, predicate="intersects")
            if len(near):
                lawn = shapely.union_all([flats[i].buffer(YARD) for i in near])
                yard = yard.difference(lawn).union(b["shape"].buffer(APRON, join_style="mitre", mitre_limit=2))
            yards.append(yard)
        # Factories, warehouses and the port have concrete between their buildings.
        rows, shapes = load("land_use", ["class"])
        yards += [shapely.make_valid(shapes[i]) for i in STRtree(shapes).query(area, predicate="intersects")
                  if rows[i]["class"] == "industrial" and shapes[i].geom_type in ("Polygon", "MultiPolygon")]
    floors = flats + [s for s, g in blocks if g == "shops"]
    walks, _ = lta("linkway", area.bounds)
    walks = [w.buffer(WALK_EDGE, join_style="mitre") for w in shapely.make_valid(walks) if w.area > 1]
    return {"open": through, "flats": is_flats, "shapes": floors, "tree": STRtree(floors), "walks": walks, "walk_tree": STRtree(walks),
            "yards": yards, "yard_tree": STRtree(yards)}


def garden_homes(buildings, area):
    """Houses and condominium blocks that stand on their own, or in twos, on land mapped as homes.

    Terraces and shophouses stand in longer rows, and are paved all round.
    """
    rows, shapes = load("land_use", ["class"])
    homes = [shapely.make_valid(shapes[i]) for i in STRtree(shapes).query(area, predicate="intersects")
             if rows[i]["class"] == "residential" and shapes[i].geom_type in ("Polygon", "MultiPolygon")]
    if not homes or not buildings:
        return set()
    outlines = [b["shape"] for b in buildings]
    i, j = STRtree(outlines).query(outlines, predicate="dwithin", distance=0.4)
    row = connected_components(coo_matrix((np.ones(len(i)), (i, j)), shape=(len(outlines),) * 2), directed=False)[1]
    alone = np.bincount(row)[row] <= 2
    inside = np.zeros(len(outlines), bool)
    inside[STRtree(shapely.centroid(outlines)).query(homes, predicate="contains")[1]] = True
    return {b["id"] for b, yes in zip(buildings, alone & inside) if yes}


def cycling(net, area):
    """LTA's cycling paths that the map does not have, as strips."""
    lines, (widths,) = lta("cycling", area.bounds, ["WIDTH"])
    known = net["line"][(net["surface"] == "cyclepath") & net["flat"]]
    known = shapely.union_all(shapely.buffer(known, SAME_PATH, quad_segs=2))
    out = []
    for line, width in zip(lines, widths):
        rest = shapely.line_merge(line.difference(known))
        out += [p.buffer((width or CYCLE_WIDTH) / 2, cap_style="flat", join_style="round", quad_segs=3) for p in shapely.get_parts(rest) if p.length >= SHORTEST]
    return out


def lay_lawns(ground, blocks, repaint, yards):
    """Concrete under and round each block, and grass on the bare ground that is left.

    `yards` is the ground round other buildings in mixed areas, which stays paved.
    """
    if not blocks.is_empty:
        repaint(ground, blocks, {"land", "grass"}, "plaza")
        repaint(ground, blocks.buffer(APRON, join_style="mitre", mitre_limit=2), {"land"}, "footpath")
    land = ground["land"]
    if land.is_empty:
        return
    land = shapely.make_valid(land)
    wide = land.buffer(-SLIVER / 2, join_style="mitre").buffer(SLIVER / 2 + 0.02, join_style="mitre")
    wide = shapely.set_precision(shapely.make_valid(wide), GRID)
    slivers = shapely.difference(shapely.set_precision(land, GRID), wide)
    paved = [ground[k] for k in ("footpath", "plaza") if k in ground]
    if paved and not slivers.is_empty:
        beside = shapely.union_all(paved).buffer(0.05)
        slivers = [p for p in shapely.get_parts(slivers) if p.area > 0.05 and p.intersects(beside)]
        if slivers:
            repaint(ground, unary_union(slivers).buffer(0.02), {"land"}, "footpath")
    west, north, east, south = land.bounds
    yards = yards.buffer(4, quad_segs=3).buffer(-8, quad_segs=3).buffer(4, quad_segs=3)
    repaint(ground, box(west - 1, north - 1, east + 1, south + 1).difference(yards), {"land"}, "grass")


def landings(net):
    """A level landing where stairs turn a corner onto a footbridge, as wide as the stairs.

    Without one a bike has no room to turn. The stairs below get a little steeper.
    """
    path = np.flatnonzero((net["surface"] != "road") & ~net["flat"])
    length = shapely.length(net["line"])
    slope = np.abs(net["yb"] - net["ya"]) / np.maximum(length, 1e-9)
    ends = defaultdict(list)
    for i in path:
        ends[net["na"][i]].append(i)
        ends[net["nb"][i]].append(i)

    def away(i, node):
        """Which way piece i leads from a node, its next node, and the height there."""
        ahead = net["na"][i] == node
        way = (net["pb"][i] - net["pa"][i]) * (1 if ahead else -1)
        return way / max(np.hypot(*way), 1e-9), net["nb" if ahead else "na"][i], net["yb" if ahead else "ya"][i]

    moved = {}
    for node, pair in ends.items():
        if len(pair) != 2:
            continue
        steep, level = sorted(pair, key=lambda i: -slope[i])
        if slope[steep] < STAIRS or slope[level] > 0.1 or away(steep, node)[0] @ away(level, node)[0] < -0.5:
            continue
        top = net["ya" if net["na"][steep] == node else "yb"][steep]
        # Down to the foot of the flight.
        run, at, i, y = [], node, steep, top
        while True:
            _, below, y_below = away(i, at)
            if y_below > y - 0.02 or slope[i] < STAIRS / 2:
                break
            run.append((below, length[i], y_below))
            onward = [j for j in ends[below] if j != i and net["seg"][j] == net["seg"][i]]
            if len(onward) != 1:
                break
            at, i, y = below, onward[0], y_below
        down = np.cumsum([r[1] for r in run])
        if len(run) < 3 or down[-1] < 3 * down[0]:
            continue
        foot = run[-1][2]
        for (below, _, _), gone in zip(run, down):
            moved[below] = top - (top - foot) * (gone - down[0]) / (down[-1] - down[0])
    for y, node in (("ya", "na"), ("yb", "nb")):
        net[y] = np.array([moved.get(n, h) for n, h in zip(net[node], net[y])])
    return len(moved)


def under_stairs(net):
    """Ground-level paths mapped along the same line as a flight of stairs, and the strip to cut out.

    A bike on such a path was carried up the stairs.
    """
    path = np.flatnonzero(net["flat"] & (net["surface"] != "road"))
    slope = np.abs(net["yb"] - net["ya"]) / np.maximum(shapely.length(net["line"]), 1e-9)
    stairs = np.flatnonzero(~net["flat"] & (net["level"] >= 0) & (net["surface"] != "road") & (slope > STAIRS))
    way = net["pb"] - net["pa"]
    way = way / np.maximum(np.hypot(*way.T), 1e-9)[:, None]
    for p, s in STRtree(net["line"][stairs]).query(net["line"][path], predicate="dwithin", distance=1.2).T:
        i, j = path[p], stairs[s]
        flight = net["line"][j].buffer(1.25, cap_style="flat")
        if abs(way[i] @ way[j]) > 0.94 and net["line"][i].intersection(flight).length > 1.5:
            yield i, flight
