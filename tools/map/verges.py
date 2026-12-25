"""Grass where homes stand back from the street: strips along the kerb, and the gardens behind the plot line.

LTA surveys one line for most footpaths, at the back. All from the kerb to that line used to be paved.
Photos of quiet streets show a strip of turf with trees by the kerb, and a narrow path behind it.
"""

import numpy as np
import shapely
from shapely import STRtree
from shapely.geometry import LineString, Polygon, box
from shapely.ops import unary_union

HOMES = {"residential"}  # classes of land use whose plots have gardens
PATH = 1.5  # what stays paved at the back of a strip
TURF = 0.7  # narrower strips of grass than this are not worth having
ACROSS = 7.0  # from a plot, over the footpath and the turf, to its kerb
APRON = 1.4  # paving round a building
GAP = 3.0  # narrower ground between two buildings is a paved passage
BEHIND = 7.0  # a second path no further than this behind a strip does for both
STUB = 3.4  # half the width that tells a drive's mouth from a road
DRIVE = 28.0  # furthest that a drive is followed into a plot


def parts(geometry):
    return [p for p in shapely.get_parts(geometry) if p.geom_type == "Polygon" and not p.is_empty] if geometry is not None else []


def clean(shape, smallest):
    """Whole pieces with simple outlines, which can be cut along the fine grid that the tiles use."""
    pieces = [shapely.make_valid(p.simplify(0.05)) for p in parts(shape) if p.area > smallest]
    return unary_union([q for p in pieces for q in parts(shapely.set_precision(p, 0.01))])


def opened(shape, wide):
    """Without the parts that are narrower than `wide`."""
    shape = unary_union(parts(shape))
    grown = shape.buffer(-wide / 2, join_style="mitre").buffer(wide / 2 + 0.01, join_style="mitre")
    # Sharp corners can make the grown outline cross itself.
    return shapely.make_valid(grown).intersection(shape)


def prepare(rows, shapes, area):
    """The plots of homes in an area, from the map's land use."""
    found = [i for i in STRtree(shapes).query(area, predicate="intersects") if rows[i]["class"] in HOMES]
    return shapely.make_valid(unary_union([shapes[i] for i in found if shapes[i].geom_type in ("Polygon", "MultiPolygon")]))


def drives(road, plots, buildings):
    """From each mouth in the kerb that ends at a plot, a drive straight on to the building behind."""
    out = []
    wide = road.buffer(-STUB, quad_segs=2).buffer(STUB + 0.3, quad_segs=2)
    for mouth in parts(road.difference(wide)):
        if not 4 < mouth.area < 90 or mouth.distance(plots) > 1.5:
            continue
        shared = mouth.buffer(0.1).intersection(wide)
        if shared.is_empty:
            continue
        start, end = np.array(shared.centroid.coords[0]), np.array(mouth.centroid.coords[0])
        length = np.hypot(*(end - start))
        if length < 0.4:
            continue
        way = (end - start) / length
        # As wide as the mouth is at its far end, where the rounded corners are over.
        spots = shapely.get_coordinates(mouth.exterior)
        ahead = (spots - end) @ way
        back = spots[ahead > ahead.max() - 0.8]
        aside = (back - end) @ np.array([-way[1], way[0]])
        half, middle = max(np.ptp(aside) / 2, 1.5), (aside.max() + aside.min()) / 2
        foot = end + np.array([-way[1], way[0]]) * middle
        line = LineString([foot, foot + way * (ahead.max() + DRIVE)])
        stop = line.intersection(buildings)
        if not stop.is_empty:
            line = LineString([foot, foot + way * max(stop.distance(shapely.Point(foot)), 0.5)])
        out.append(line.buffer(min(half, 4.0), cap_style="flat"))
    return unary_union(out) if out else Polygon()


def lay(ground, plots, buildings, crossings, tile, repaint):
    """Repaints the ground of one tile, all in its own metres. Runs before the bare ground is paved."""
    around = box(-12, -12, tile + 12, tile + 12)
    plots = plots.intersection(around)
    road = ground.get("road", Polygon()).intersection(around)
    if plots.is_empty:
        return
    keep = [drives(road, plots, buildings), *[c.buffer(3) for c in crossings]]
    keep = unary_union(keep)

    beside = plots.buffer(ACROSS, quad_segs=2)
    if not road.is_empty:
        turf = []
        strips = parts(ground.get("footpath", Polygon()).intersection(around))
        for strip in strips:
            if strip.distance(road) > 0.3 or not strip.intersects(beside):
                continue
            # Where the map has another path right behind, this strip is only the verge.
            others = unary_union([s for s in strips if s is not strip and s.distance(strip) < BEHIND])
            if strip.intersection(others.buffer(BEHIND, quad_segs=2)).area > 0.8 * strip.area:
                turf.append(strip.intersection(beside))
                continue
            # Else the path keeps to the back, by the plots.
            back = strip.boundary.difference(road.buffer(0.35, quad_segs=2))
            turf.append(strip.intersection(beside).difference(back.buffer(PATH, quad_segs=2)))
        # Ground that the survey leaves between the kerb and a path of its own.
        path = ground.get("footpath", Polygon())
        between = unary_union([road, path]).buffer(2.5, join_style="mitre").buffer(-2.5, join_style="mitre")
        turf.append(ground["land"].intersection(between).intersection(beside).intersection(road.buffer(5)))
        turf = opened(unary_union(turf).difference(unary_union([keep, buildings.buffer(PATH + 1.5, quad_segs=2)])), TURF)
        turf = clean(turf, 3)
        if not turf.is_empty:
            repaint(ground, turf, {"footpath", "land"}, "grass")

    garden = plots.difference(unary_union([keep, buildings.buffer(APRON, join_style="mitre", mitre_limit=2)]))
    passages = buildings.buffer(GAP / 2 + APRON, quad_segs=2).buffer(-GAP / 2 - APRON, quad_segs=2)
    garden = opened(garden.difference(passages).intersection(ground["land"]), 1.0)
    garden = clean(garden, 6)
    if not garden.is_empty:
        repaint(ground, garden, {"land"}, "grass")
